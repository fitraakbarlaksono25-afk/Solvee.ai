import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  Loader2,
  OctagonX,
  Play,
  ShieldAlert,
  Square,
} from 'lucide-react';
import { getCurrentUserAuthHeaders } from '../lib/firebase';

interface AutoBotPosition {
  id: string;
  symbol: string;
  entryPrice: number;
  livePrice: number;
  qty: number;
  quoteSpentUsdt: number;
  stopLossPrice: number;
  takeProfitPrice: number;
  unrealizedUsdt: number;
  unrealizedPct: number;
  reason: string;
}

interface AutoBotLog {
  id: string;
  ts: string;
  level: 'INFO' | 'BUY' | 'SELL' | 'RISK' | 'ERROR';
  message: string;
}

interface AutoBotState {
  enabled: boolean;
  busy: boolean;
  strategy: 'carry_tight_spread' | 'mean_reversion' | 'momentum_breakout';
  intervalSec: number;
  orderSizeUsdt: number;
  maxOpenPositions: number;
  stopLossPct: number;
  takeProfitPct: number;
  maxTotalLossUsdt: number;
  maxSpreadBps: number;
  cumulativeRealizedPnlUsdt: number;
  tradesCount: number;
  winsCount: number;
  lossesCount: number;
  winRatePct: number;
  lastCycleAt: string | null;
  lastSummary: string;
  killSwitchTriggered: boolean;
  killSwitchReason: string | null;
  openPositions: AutoBotPosition[];
  logs: AutoBotLog[];
}

interface BinanceAutoBotCardProps {
  env: 'testnet' | 'live';
  maxOrderUsdt: number;
  onLog?: (title: string, detail: string) => void;
}

const BINANCE_FETCH_HEADERS = { 'X-Requested-With': 'BullScope' };

export const BinanceAutoBotCard: React.FC<BinanceAutoBotCardProps> = ({
  env,
  maxOrderUsdt,
  onLog,
}) => {
  const [strategy, setStrategy] = useState<
    'carry_tight_spread' | 'mean_reversion' | 'momentum_breakout'
  >('carry_tight_spread');
  const [orderSizeUsdt, setOrderSizeUsdt] = useState<number>(Math.min(10, Math.max(5, maxOrderUsdt)));
  const [maxOpenPositions, setMaxOpenPositions] = useState<number>(2);
  const [stopLossPct, setStopLossPct] = useState<number>(1.5);
  const [takeProfitPct, setTakeProfitPct] = useState<number>(2.5);
  const [maxTotalLossUsdt, setMaxTotalLossUsdt] = useState<number>(10);
  const [intervalSec, setIntervalSec] = useState<number>(20);
  const [maxSpreadBps, setMaxSpreadBps] = useState<number>(4);

  const [state, setState] = useState<AutoBotState | null>(null);
  const [isBusyAction, setIsBusyAction] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchState = useCallback(async () => {
    try {
      const authHeaders = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/binance/auto-bot/state', {
        credentials: 'include',
        cache: 'no-store',
        headers: { ...authHeaders },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.autoBot) setState(data.autoBot as AutoBotState);
    } catch {
      // ignore transient poll errors
    }
  }, []);

  useEffect(() => {
    void fetchState();
    const timer = window.setInterval(() => {
      void fetchState();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [fetchState]);

  const handleStart = async () => {
    setErrorMsg(null);
    setIsBusyAction(true);
    try {
      const authHeaders = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/binance/auto-bot/start', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...BINANCE_FETCH_HEADERS,
          ...authHeaders,
        },
        body: JSON.stringify({
          strategy,
          orderSizeUsdt,
          maxOpenPositions,
          stopLossPct,
          takeProfitPct,
          maxTotalLossUsdt,
          intervalSec,
          maxSpreadBps,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setErrorMsg(data?.error || 'Gagal menjalankan Auto-Bot.');
        return;
      }
      setState(data.autoBot as AutoBotState);
      onLog?.(
        `Auto-Bot Binance ${env === 'testnet' ? 'Testnet' : 'Live'} Aktif`,
        `Strategi ${strategy} · $${orderSizeUsdt}/posisi · TP +${takeProfitPct}% / SL -${stopLossPct}%.`,
      );
    } catch {
      setErrorMsg('Gagal menghubungi server Auto-Bot.');
    } finally {
      setIsBusyAction(false);
    }
  };

  const handleStop = async () => {
    setErrorMsg(null);
    setIsBusyAction(true);
    try {
      const authHeaders = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/binance/auto-bot/stop', {
        method: 'POST',
        credentials: 'include',
        headers: { ...BINANCE_FETCH_HEADERS, ...authHeaders },
      });
      const data = await res.json();
      if (res.ok && data?.autoBot) {
        setState(data.autoBot as AutoBotState);
        onLog?.('Auto-Bot Binance Dihentikan', 'Loop pemindaian & entry otomatis dimatikan.');
      }
    } finally {
      setIsBusyAction(false);
    }
  };

  const handleCloseAll = async () => {
    setErrorMsg(null);
    setIsBusyAction(true);
    try {
      const authHeaders = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/binance/auto-bot/close-all', {
        method: 'POST',
        credentials: 'include',
        headers: { ...BINANCE_FETCH_HEADERS, ...authHeaders },
      });
      const data = await res.json();
      if (res.ok && data?.autoBot) {
        setState(data.autoBot as AutoBotState);
        onLog?.(
          'Tutup Darurat Auto-Bot',
          `${data.closedCount ?? 0} posisi terbuka berhasil dijual ke USDT.`,
        );
      }
    } finally {
      setIsBusyAction(false);
    }
  };

  const isRunning = Boolean(state?.enabled);

  return (
    <div className="rounded-xl border border-emerald-300 dark:border-emerald-800/70 bg-white dark:bg-slate-900 p-4 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Bot className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span className="text-slate-900 dark:text-slate-100">
              Auto-Bot Server-Side ({env === 'testnet' ? 'Testnet' : 'LIVE'})
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span
              className={
                state?.killSwitchTriggered
                  ? 'text-rose-600 dark:text-rose-400'
                  : isRunning
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
              }
            >
              {state?.killSwitchTriggered
                ? 'Kill-Switch Aktif'
                : isRunning
                  ? 'Sedang Berjalan di Server'
                  : 'Siap Dijalankan'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {state?.lastSummary ||
              'Atur profil risiko di bawah lalu tekan Mulai—server otomatis memindai sinyal, membuka posisi, dan menjaga TP/SL hingga Anda hentikan atau batas rugi tercapai.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isRunning ? (
            <button
              type="button"
              onClick={() => void handleStart()}
              disabled={isBusyAction}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              {isBusyAction ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              <span>Jalankan Bot Otomatis</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleStop()}
              disabled={isBusyAction}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Hentikan Bot</span>
            </button>
          )}
          {(state?.openPositions?.length ?? 0) > 0 && (
            <button
              type="button"
              onClick={() => void handleCloseAll()}
              disabled={isBusyAction}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              <OctagonX className="w-3.5 h-3.5" />
              <span>Tutup Semua</span>
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* User Controls Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
        <div className="col-span-2 sm:col-span-2">
          <label className="block text-[10px] uppercase tracking-wide text-slate-400 mb-1">
            Strategi Otomatis
          </label>
          <select
            value={strategy}
            disabled={isRunning}
            onChange={(e) =>
              setStrategy(
                e.target.value as 'carry_tight_spread' | 'mean_reversion' | 'momentum_breakout',
              )
            }
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-slate-900 dark:text-slate-100 disabled:opacity-60"
          >
            <option value="carry_tight_spread">Spread Ketat + Carry</option>
            <option value="mean_reversion">Pantulan RSI Jenuh Jual</option>
            <option value="momentum_breakout">Momentum EMA9/21</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] uppercase tracking-wide text-slate-400 mb-1">
            Modal/Posisi ($)
          </label>
          <input
            type="number"
            min={5}
            max={maxOrderUsdt}
            disabled={isRunning}
            value={orderSizeUsdt}
            onChange={(e) => setOrderSizeUsdt(Math.max(5, Math.min(maxOrderUsdt, Number(e.target.value) || 5)))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums disabled:opacity-60"
          />
        </div>
        <div>
          <label className="block text-[10px] uppercase tracking-wide text-slate-400 mb-1">
            Take Profit (%)
          </label>
          <input
            type="number"
            min={0.5}
            max={50}
            step={0.1}
            disabled={isRunning}
            value={takeProfitPct}
            onChange={(e) => setTakeProfitPct(Math.max(0.5, Number(e.target.value) || 2.5))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums disabled:opacity-60"
          />
        </div>
        <div>
          <label className="block text-[10px] uppercase tracking-wide text-slate-400 mb-1">
            Stop Loss (%)
          </label>
          <input
            type="number"
            min={0.3}
            max={25}
            step={0.1}
            disabled={isRunning}
            value={stopLossPct}
            onChange={(e) => setStopLossPct(Math.max(0.3, Number(e.target.value) || 1.5))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums disabled:opacity-60"
          />
        </div>
        <div>
          <label className="block text-[10px] uppercase tracking-wide text-slate-400 mb-1">
            Batas Rugi ($)
          </label>
          <input
            type="number"
            min={1}
            disabled={isRunning}
            value={maxTotalLossUsdt}
            onChange={(e) => setMaxTotalLossUsdt(Math.max(1, Number(e.target.value) || 10))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums disabled:opacity-60"
          />
        </div>
        <div>
          <label className="block text-[10px] uppercase tracking-wide text-slate-400 mb-1">
            Scan (dtk)
          </label>
          <input
            type="number"
            min={10}
            max={120}
            disabled={isRunning}
            value={intervalSec}
            onChange={(e) => setIntervalSec(Math.max(10, Math.min(120, Number(e.target.value) || 20)))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums disabled:opacity-60"
          />
        </div>
      </div>

      {/* Live Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
        <div>
          <div className="text-[10px] uppercase tracking-wide text-slate-400">PnL Realisasi</div>
          <div
            className={`mt-0.5 font-mono tabular-nums font-bold ${
              (state?.cumulativeRealizedPnlUsdt ?? 0) >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {(state?.cumulativeRealizedPnlUsdt ?? 0) >= 0 ? '+' : ''}$
            {(state?.cumulativeRealizedPnlUsdt ?? 0).toFixed(2)}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wide text-slate-400">Winrate Aktual</div>
          <div className="mt-0.5 font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
            {state ? `${state.winRatePct.toFixed(1)}% (${state.winsCount}/${state.tradesCount})` : '0% (0/0)'}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wide text-slate-400">Posisi Terbuka</div>
          <div className="mt-0.5 font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
            {state?.openPositions.length ?? 0} / {state?.maxOpenPositions ?? maxOpenPositions}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wide text-slate-400">Siklus Terakhir</div>
          <div className="mt-0.5 font-mono tabular-nums font-semibold text-slate-600 dark:text-slate-300">
            {state?.lastCycleAt
              ? new Date(state.lastCycleAt).toLocaleTimeString('id-ID')
              : 'Belum berjalan'}
          </div>
        </div>
      </div>

      {/* Extra tuning row */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
        <label className="inline-flex items-center gap-1.5">
          <span>Maks. posisi bersamaan:</span>
          <input
            type="number"
            min={1}
            max={5}
            disabled={isRunning}
            value={maxOpenPositions}
            onChange={(e) => setMaxOpenPositions(Math.max(1, Math.min(5, Number(e.target.value) || 2)))}
            className="w-12 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-1.5 py-0.5 font-mono text-center"
          />
        </label>
        <label className="inline-flex items-center gap-1.5">
          <span>Maks. spread masuk (bps):</span>
          <input
            type="number"
            min={0.5}
            max={30}
            step={0.5}
            disabled={isRunning}
            value={maxSpreadBps}
            onChange={(e) => setMaxSpreadBps(Math.max(0.5, Math.min(30, Number(e.target.value) || 4)))}
            className="w-14 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-1.5 py-0.5 font-mono text-center"
          />
        </label>
      </div>

      {/* Open Positions Table */}
      {(state?.openPositions?.length ?? 0) > 0 && (
        <div className="overflow-x-auto border-t border-slate-100 dark:border-slate-800 pt-3">
          <table className="w-full text-xs text-left">
            <thead className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-1.5 pr-3 font-semibold">Pair</th>
                <th className="py-1.5 px-2 font-semibold text-right">Qty</th>
                <th className="py-1.5 px-2 font-semibold text-right">Entry</th>
                <th className="py-1.5 px-2 font-semibold text-right">Live</th>
                <th className="py-1.5 px-2 font-semibold text-right">SL / TP</th>
                <th className="py-1.5 pl-2 font-semibold text-right">Floating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {state!.openPositions.map((pos) => (
                <tr key={pos.id}>
                  <td className="py-2 pr-3 font-mono font-bold text-slate-900 dark:text-slate-100">
                    {pos.symbol}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {pos.qty}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {pos.entryPrice.toFixed(pos.entryPrice < 1 ? 5 : 2)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {pos.livePrice.toFixed(pos.livePrice < 1 ? 5 : 2)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums text-[11px] text-slate-500">
                    {pos.stopLossPrice.toFixed(pos.entryPrice < 1 ? 5 : 2)} /{' '}
                    {pos.takeProfitPrice.toFixed(pos.entryPrice < 1 ? 5 : 2)}
                  </td>
                  <td
                    className={`py-2 pl-2 text-right font-mono tabular-nums font-bold ${
                      pos.unrealizedUsdt >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {pos.unrealizedUsdt >= 0 ? '+' : ''}${pos.unrealizedUsdt.toFixed(2)} (
                    {pos.unrealizedPct >= 0 ? '+' : ''}
                    {pos.unrealizedPct.toFixed(2)}%)
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Server Logs */}
      {(state?.logs?.length ?? 0) > 0 && (
        <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <Activity className="w-3.5 h-3.5" />
            <span>Log Aktivitas Server Auto-Bot</span>
          </div>
          <div className="max-h-36 overflow-y-auto space-y-1 text-[11px] font-mono">
            {state!.logs.slice(0, 12).map((log) => (
              <div key={log.id} className="flex gap-2 leading-snug text-slate-600 dark:text-slate-300">
                <span className="text-slate-400 shrink-0 tabular-nums">
                  {new Date(log.ts).toLocaleTimeString('id-ID')}
                </span>
                <span
                  className={`font-bold shrink-0 ${
                    log.level === 'BUY'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : log.level === 'SELL'
                        ? 'text-sky-600 dark:text-sky-400'
                        : log.level === 'RISK' || log.level === 'ERROR'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-500'
                  }`}
                >
                  [{log.level}]
                </span>
                <span>{log.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
