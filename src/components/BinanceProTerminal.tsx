import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Calculator,
  Flame,
  Layers,
  RefreshCw,
} from 'lucide-react';

interface DepthLevel {
  price: number;
  qty: number;
  total: number;
  notional: number;
}

interface MarketDepthResponse {
  ok: boolean;
  symbol: string;
  env: 'testnet' | 'live';
  bestBid: number;
  bestAsk: number;
  midPrice: number;
  spreadUsd: number;
  spreadBps: number;
  bidVolTotal: number;
  askVolTotal: number;
  imbalancePct: number;
  bids: DepthLevel[];
  asks: DepthLevel[];
}

interface TapeTrade {
  id: number | string;
  price: number;
  qty: number;
  quoteQty: number;
  time: number;
  side: 'BUY' | 'SELL';
  isWhale: boolean;
}

interface RecentTradesResponse {
  ok: boolean;
  symbol: string;
  env: 'testnet' | 'live';
  buyVol: number;
  sellVol: number;
  whaleCount: number;
  trades: TapeTrade[];
}

interface BinanceProTerminalProps {
  env: 'testnet' | 'live';
  symbol: string;
  idrPerUsd: number;
  usdtFree: number;
  livePrice?: number | null;
  onSelectPrice: (price: number, suggestedSide?: 'BUY' | 'SELL') => void;
  onApplyPositionSize?: (usdtAmount: number, entryPrice: number) => void;
}

function formatPrice(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '0';
  if (val >= 1000) return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (val >= 1) return val.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 4 });
  return val.toLocaleString('en-US', { minimumFractionDigits: 5, maximumFractionDigits: 6 });
}

export const BinanceProTerminal: React.FC<BinanceProTerminalProps> = ({
  env,
  symbol,
  idrPerUsd,
  usdtFree,
  livePrice,
  onSelectPrice,
  onApplyPositionSize,
}) => {
  const [rightTab, setRightTab] = useState<'tape' | 'calc'>('tape');
  const [depth, setDepth] = useState<MarketDepthResponse | null>(null);
  const [tape, setTape] = useState<RecentTradesResponse | null>(null);
  const [depthError, setDepthError] = useState<string | null>(null);
  const [isPolling, setIsPolling] = useState(false);

  // Position Size & Risk-Reward Calculator state
  const [calcCapital, setCalcCapital] = useState<string>(() =>
    usdtFree >= 10 ? usdtFree.toFixed(2) : '100',
  );
  const [calcRiskPct, setCalcRiskPct] = useState<string>('1.5');
  const [calcEntry, setCalcEntry] = useState<string>('');
  const [calcStop, setCalcStop] = useState<string>('');
  const [calcTarget, setCalcTarget] = useState<string>('');

  useEffect(() => {
    if (usdtFree >= 10 && Number(calcCapital) === 100) {
      setCalcCapital(usdtFree.toFixed(2));
    }
  }, [usdtFree, calcCapital]);

  const fetchMarketData = useCallback(async () => {
    setIsPolling(true);
    try {
      const [depthRes, tradesRes] = await Promise.all([
        fetch(
          `/api/binance/market-depth?env=${encodeURIComponent(env)}&symbol=${encodeURIComponent(symbol)}&limit=10`,
          { cache: 'no-store' },
        ),
        fetch(
          `/api/binance/recent-trades?env=${encodeURIComponent(env)}&symbol=${encodeURIComponent(symbol)}&limit=24`,
          { cache: 'no-store' },
        ),
      ]);
      if (depthRes.ok) {
        const d = (await depthRes.json()) as MarketDepthResponse;
        if (d?.ok) {
          setDepth(d);
          setDepthError(null);
        }
      } else {
        setDepthError('Order book sementara belum tersedia.');
      }
      if (tradesRes.ok) {
        const t = (await tradesRes.json()) as RecentTradesResponse;
        if (t?.ok) setTape(t);
      }
    } catch {
      setDepthError('Gagal memuat data market depth Binance.');
    } finally {
      setIsPolling(false);
    }
  }, [env, symbol]);

  useEffect(() => {
    void fetchMarketData();
    const timer = window.setInterval(() => {
      void fetchMarketData();
    }, 3500);
    return () => window.clearInterval(timer);
  }, [fetchMarketData]);

  // Seed default entry/SL/TP when symbol price loads
  useEffect(() => {
    const refPrice = depth?.midPrice || livePrice || 0;
    if (refPrice > 0 && !calcEntry) {
      setCalcEntry(refPrice.toFixed(refPrice >= 100 ? 2 : 4));
      setCalcStop((refPrice * 0.98).toFixed(refPrice >= 100 ? 2 : 4));
      setCalcTarget((refPrice * 1.05).toFixed(refPrice >= 100 ? 2 : 4));
    }
  }, [depth?.midPrice, livePrice, calcEntry]);

  // Reset calc inputs on pair switch
  useEffect(() => {
    setCalcEntry('');
    setCalcStop('');
    setCalcTarget('');
  }, [symbol]);

  const maxBidTotal = useMemo(
    () => (depth?.bids?.length ? depth.bids[depth.bids.length - 1].total : 1) || 1,
    [depth],
  );
  const maxAskTotal = useMemo(
    () => (depth?.asks?.length ? depth.asks[depth.asks.length - 1].total : 1) || 1,
    [depth],
  );
  const tapeTotalVol = (tape?.buyVol || 0) + (tape?.sellVol || 0);
  const tapeBuyPct = tapeTotalVol > 0 ? ((tape?.buyVol || 0) / tapeTotalVol) * 100 : 50;

  const calcResult = useMemo(() => {
    const cap = Math.max(0, Number(calcCapital) || 0);
    const riskPct = Math.max(0.1, Math.min(25, Number(calcRiskPct) || 1));
    const entry = Number(calcEntry) || 0;
    const stop = Number(calcStop) || 0;
    const target = Number(calcTarget) || 0;
    if (cap <= 0 || entry <= 0 || stop <= 0 || Math.abs(entry - stop) <= 0) {
      return null;
    }
    const riskUsd = cap * (riskPct / 100);
    const riskPerUnit = Math.abs(entry - stop);
    const rewardPerUnit = target > 0 ? Math.abs(target - entry) : 0;
    const qty = riskUsd / riskPerUnit;
    const positionUsdt = qty * entry;
    const rewardUsd = rewardPerUnit * qty;
    const rrRatio = riskPerUnit > 0 && rewardPerUnit > 0 ? rewardPerUnit / riskPerUnit : 0;
    const breakevenWinRate = rrRatio > 0 ? (1 / (1 + rrRatio)) * 100 : 0;
    const isLong = stop < entry;
    return {
      isLong,
      riskUsd,
      qty,
      positionUsdt,
      positionIdr: positionUsdt * idrPerUsd,
      rewardUsd,
      rrRatio,
      breakevenWinRate,
      leverageNeeded: cap > 0 ? positionUsdt / cap : 0,
    };
  }, [calcCapital, calcRiskPct, calcEntry, calcStop, calcTarget, idrPerUsd]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Level 2 Order Book */}
      <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <h4 className="font-bold text-slate-900 dark:text-slate-100">
              Order Book Level 2 · {symbol}
            </h4>
            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-500 uppercase">
              {env}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void fetchMarketData()}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${isPolling ? 'animate-spin text-emerald-500' : ''}`} />
            <span>Live 3.5s</span>
          </button>
        </div>

        {/* Buy / Sell Imbalance Bar */}
        {depth && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                BID {depth.imbalancePct.toFixed(1)}% ({depth.bidVolTotal.toFixed(3)})
              </span>
              <span className="text-slate-500">
                Spread ${formatPrice(depth.spreadUsd)} ({depth.spreadBps.toFixed(2)} bps)
              </span>
              <span className="text-rose-600 dark:text-rose-400 font-semibold">
                ASK {(100 - depth.imbalancePct).toFixed(1)}% ({depth.askVolTotal.toFixed(3)})
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-rose-500/30 overflow-hidden flex">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${Math.max(2, Math.min(98, depth.imbalancePct))}%` }}
              />
            </div>
          </div>
        )}

        {depthError && !depth ? (
          <div className="py-8 text-center text-[11px] text-slate-500">{depthError}</div>
        ) : !depth ? (
          <div className="py-8 flex items-center justify-center gap-2 text-[11px] text-slate-500">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>Memuat kedalaman order book...</span>
          </div>
        ) : (
          <div className="space-y-1.5 font-mono tabular-nums text-[11px]">
            <div className="grid grid-cols-3 text-[10px] text-slate-400 px-1.5 pb-1 border-b border-slate-100 dark:border-slate-800">
              <span>Harga (USDT)</span>
              <span className="text-right">Jumlah</span>
              <span className="text-right">Total Kumulatif</span>
            </div>

            {/* Asks (reversed so lowest ask sits right above spread) */}
            <div className="space-y-0.5">
              {[...depth.asks].reverse().map((row, idx) => {
                const widthPct = Math.min(100, (row.total / maxAskTotal) * 100);
                return (
                  <button
                    key={`ask-${idx}-${row.price}`}
                    type="button"
                    onClick={() => onSelectPrice(row.price, 'BUY')}
                    title="Klik untuk isi Harga Limit"
                    className="relative w-full grid grid-cols-3 px-1.5 py-0.5 rounded hover:bg-rose-500/15 transition-colors cursor-pointer text-left overflow-hidden"
                  >
                    <span
                      className="pointer-events-none absolute inset-y-0 right-0 bg-rose-500/15 dark:bg-rose-500/20"
                      style={{ width: `${widthPct}%` }}
                    />
                    <span className="relative text-rose-600 dark:text-rose-400 font-semibold">
                      {formatPrice(row.price)}
                    </span>
                    <span className="relative text-right text-slate-700 dark:text-slate-300">
                      {row.qty.toFixed(4)}
                    </span>
                    <span className="relative text-right text-slate-500">
                      {row.total.toFixed(3)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Mid Price Ticker Row */}
            <div className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                ${formatPrice(depth.midPrice)}
              </span>
              <span className="text-[10px] text-slate-500">
                Spread ${formatPrice(depth.spreadUsd)} ({depth.spreadBps.toFixed(2)} bps)
              </span>
              <span className="text-[10px] text-sky-600 dark:text-sky-400">
                Klik harga → Limit
              </span>
            </div>

            {/* Bids */}
            <div className="space-y-0.5">
              {depth.bids.map((row, idx) => {
                const widthPct = Math.min(100, (row.total / maxBidTotal) * 100);
                return (
                  <button
                    key={`bid-${idx}-${row.price}`}
                    type="button"
                    onClick={() => onSelectPrice(row.price, 'SELL')}
                    title="Klik untuk isi Harga Limit"
                    className="relative w-full grid grid-cols-3 px-1.5 py-0.5 rounded hover:bg-emerald-500/15 transition-colors cursor-pointer text-left overflow-hidden"
                  >
                    <span
                      className="pointer-events-none absolute inset-y-0 right-0 bg-emerald-500/15 dark:bg-emerald-500/20"
                      style={{ width: `${widthPct}%` }}
                    />
                    <span className="relative text-emerald-600 dark:text-emerald-400 font-semibold">
                      {formatPrice(row.price)}
                    </span>
                    <span className="relative text-right text-slate-700 dark:text-slate-300">
                      {row.qty.toFixed(4)}
                    </span>
                    <span className="relative text-right text-slate-500">
                      {row.total.toFixed(3)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Right Column: Live Time & Sales Tape | Position Size & Risk-Reward Calc */}
      <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 p-4 space-y-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-[11px]">
            <button
              type="button"
              onClick={() => setRightTab('tape')}
              className={`px-3 py-1.5 font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                rightTab === 'tape'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Time &amp; Sales</span>
            </button>
            <button
              type="button"
              onClick={() => setRightTab('calc')}
              className={`px-3 py-1.5 font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                rightTab === 'calc'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Kalkulator Risiko</span>
            </button>
          </div>
          {rightTab === 'tape' && tape && tape.whaleCount > 0 && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 dark:text-amber-400">
              <Flame className="w-3 h-3" />
              <span>{tape.whaleCount} Whale (≥$10k)</span>
            </span>
          )}
        </div>

        {rightTab === 'tape' ? (
          <>
            {tape && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    Taker Buy ${tape.buyVol.toLocaleString('en-US', { maximumFractionDigits: 0 })} ({tapeBuyPct.toFixed(0)}%)
                  </span>
                  <span className="text-rose-600 dark:text-rose-400 font-semibold">
                    Taker Sell ${tape.sellVol.toLocaleString('en-US', { maximumFractionDigits: 0 })} ({(100 - tapeBuyPct).toFixed(0)}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-rose-500/30 overflow-hidden flex">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${Math.max(2, Math.min(98, tapeBuyPct))}%` }}
                  />
                </div>
              </div>
            )}

            <div className="font-mono tabular-nums text-[11px]">
              <div className="grid grid-cols-4 text-[10px] text-slate-400 px-1.5 pb-1 border-b border-slate-100 dark:border-slate-800">
                <span>Harga</span>
                <span className="text-right">Qty</span>
                <span className="text-right">Nilai ($)</span>
                <span className="text-right">Waktu</span>
              </div>
              <div className="max-h-[300px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-900">
                {!tape ? (
                  <div className="py-8 text-center text-slate-500">Memuat pita transaksi...</div>
                ) : (
                  tape.trades.map((t) => (
                    <div
                      key={String(t.id)}
                      onClick={() => onSelectPrice(t.price, t.side)}
                      className={`grid grid-cols-4 items-center px-1.5 py-1 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900/70 ${
                        t.isWhale ? 'bg-amber-500/10' : ''
                      }`}
                    >
                      <span
                        className={`font-semibold ${
                          t.side === 'BUY'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatPrice(t.price)}
                      </span>
                      <span className="text-right text-slate-700 dark:text-slate-300">
                        {t.qty.toFixed(4)}
                      </span>
                      <span className="text-right flex items-center justify-end gap-1 text-slate-600 dark:text-slate-400">
                        {t.isWhale && <Flame className="w-3 h-3 text-amber-500 shrink-0" />}
                        <span>
                          ${t.quoteQty.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                        </span>
                      </span>
                      <span className="text-right text-slate-400">
                        {new Date(t.time).toLocaleTimeString('id-ID', {
                          hour12: false,
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Modal Akun (USDT)</label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={calcCapital}
                  onChange={(e) => setCalcCapital(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Risiko / Trade (%)</label>
                <input
                  type="number"
                  min="0.1"
                  max="25"
                  step="0.1"
                  value={calcRiskPct}
                  onChange={(e) => setCalcRiskPct(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Harga Entry</label>
                <input
                  type="number"
                  step="any"
                  value={calcEntry}
                  onChange={(e) => setCalcEntry(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Stop Loss (SL)</label>
                <input
                  type="number"
                  step="any"
                  value={calcStop}
                  onChange={(e) => setCalcStop(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 font-mono text-rose-600 dark:text-rose-400"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] text-slate-500 mb-1">Take Profit (TP)</label>
                <input
                  type="number"
                  step="any"
                  value={calcTarget}
                  onChange={(e) => setCalcTarget(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 font-mono text-emerald-600 dark:text-emerald-400"
                />
              </div>
            </div>

            {calcResult ? (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-3 space-y-2 font-mono tabular-nums text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Arah Setup</span>
                  <span className={`font-bold ${calcResult.isLong ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {calcResult.isLong ? 'LONG (BUY)' : 'SHORT (SELL)'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Ukuran Posisi Ideal</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    ${calcResult.positionUsdt.toFixed(2)} USDT
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Kuantitas Aset</span>
                  <span className="text-slate-800 dark:text-slate-200">{calcResult.qty.toFixed(6)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Risiko Maks / Target Profit</span>
                  <span>
                    <span className="text-rose-600 dark:text-rose-400">-${calcResult.riskUsd.toFixed(2)}</span>
                    {' / '}
                    <span className="text-emerald-600 dark:text-emerald-400">+${calcResult.rewardUsd.toFixed(2)}</span>
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500">R:R Ratio · Min. Win Rate</span>
                  <span className="font-bold text-indigo-600 dark:text-indigo-400">
                    1:{calcResult.rrRatio.toFixed(2)} · {calcResult.breakevenWinRate.toFixed(1)}%
                  </span>
                </div>
                {calcResult.leverageNeeded > 1 && (
                  <p className="text-[10px] text-amber-600 dark:text-amber-400 font-sans pt-0.5">
                    Catatan: Posisi melebihi saldo spot ({calcResult.leverageNeeded.toFixed(2)}x). Untuk spot tanpa leverage, sesuaikan nominal ke ≤ modal.
                  </p>
                )}
                {onApplyPositionSize && (
                  <button
                    type="button"
                    onClick={() =>
                      onApplyPositionSize(
                        Math.max(5, Math.min(Number(calcCapital) || 100, calcResult.positionUsdt)),
                        Number(calcEntry) || 0,
                      )
                    }
                    className="w-full mt-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white py-1.5 font-sans text-[11px] font-semibold cursor-pointer"
                  >
                    Terapkan ke Form Order Spot
                  </button>
                )}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-[11px] text-slate-500">
                Masukkan Modal, Harga Entry, dan Stop Loss yang berbeda untuk menghitung ukuran posisi optimal.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
