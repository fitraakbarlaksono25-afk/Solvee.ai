import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Info,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';

interface TriangularLeg {
  step: number;
  symbol: string;
  side: 'BUY' | 'SELL';
  price: number;
  label: string;
}

interface TriangularOpportunity {
  id: string;
  pathLabel: string;
  direction: 'forward' | 'reverse';
  grossSpreadPct: number;
  totalFeePct: number;
  netProfitPct: number;
  estimatedNetUsdt: number;
  profitable: boolean;
  readiness: 'LAYAK' | 'TERGERUS_FEE' | 'DI_BAWAH_MIN';
  legs: TriangularLeg[];
}

interface FundingArbitrageItem {
  symbol: string;
  spotPrice: number;
  markPrice: number;
  basisPct: number;
  fundingRate8hPct: number;
  annualizedAprPct: number;
  roundTripFeePct: number;
  breakEvenDays: number | null;
  net30DayYieldPct: number;
  est30DayUsdt: number;
  directionLabel: string;
  isPositiveCarry: boolean;
  nextFundingTime: number;
}

interface SpreadMonitorItem {
  symbol: string;
  bid: number;
  ask: number;
  spreadBps: number;
  quality: 'Sangat Ketat' | 'Ketat' | 'Lebar';
}

interface ArbScanPayload {
  updatedAt: string;
  sourceOk: boolean;
  spotPairsIndexed: number;
  futuresPairsIndexed: number;
  triangular: TriangularOpportunity[];
  profitableTriangularCount: number;
  fundingArbitrage: FundingArbitrageItem[];
  spreadMonitor: SpreadMonitorItem[];
  error?: string;
}

interface BinanceArbitrageRadarProps {
  idrPerUsd?: number;
  onSelectPair?: (symbol: string, capitalUsdt: number) => void;
}

type ArbTab = 'triangular' | 'funding' | 'spread';
type FeePreset = '0.10' | '0.075' | '0.02';

export const BinanceArbitrageRadar: React.FC<BinanceArbitrageRadarProps> = ({
  onSelectPair,
}) => {
  const [subTab, setSubTab] = useState<ArbTab>('funding');
  const [capitalUsdt, setCapitalUsdt] = useState<number>(100);
  const [spotFeePct, setSpotFeePct] = useState<FeePreset>('0.075');
  const [futuresFeePct, setFuturesFeePct] = useState<number>(0.05);
  const [onlyNetPositive, setOnlyNetPositive] = useState<boolean>(false);
  const [autoScan, setAutoScan] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [scanData, setScanData] = useState<ArbScanPayload | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runScan = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams({
        capitalUsdt: String(Math.max(1, capitalUsdt || 100)),
        spotFeePct,
        futuresFeePct: String(futuresFeePct),
      });
      const res = await fetch(`/api/binance/arbitrage-scan?${qs.toString()}`, {
        cache: 'no-store',
      });
      const data = (await res.json()) as ArbScanPayload;
      if (!res.ok || !data?.sourceOk) {
        setErrorMsg(data?.error || 'Data live orderbook Binance sementara tidak tersedia.');
        return;
      }
      setScanData(data);
    } catch {
      setErrorMsg('Gagal memindai spread live Binance.');
    } finally {
      setIsLoading(false);
    }
  }, [capitalUsdt, spotFeePct, futuresFeePct]);

  useEffect(() => {
    void runScan();
  }, [runScan]);

  useEffect(() => {
    if (!autoScan) return;
    const timer = window.setInterval(() => {
      void runScan();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [autoScan, runScan]);

  const visibleTriangular = useMemo(() => {
    const list = scanData?.triangular || [];
    return onlyNetPositive ? list.filter((item) => item.netProfitPct > 0) : list;
  }, [scanData, onlyNetPositive]);

  const visibleFunding = useMemo(() => {
    const list = scanData?.fundingArbitrage || [];
    return onlyNetPositive ? list.filter((item) => item.net30DayYieldPct > 0 && item.isPositiveCarry) : list;
  }, [scanData, onlyNetPositive]);

  const bestTri = scanData?.triangular?.[0];
  const bestFunding = useMemo(
    () => (scanData?.fundingArbitrage || []).find((f) => f.isPositiveCarry) || scanData?.fundingArbitrage?.[0],
    [scanData],
  );

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            <span>Radar Arbitrase &amp; Margin Live Binance</span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {scanData
                ? `${scanData.spotPairsIndexed} Pair Spot · ${scanData.futuresPairsIndexed} Kontrak Perp`
                : 'Memuat orderbook live...'}
            </span>
          </div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50">
            Pemindai Spread Segitiga, Funding Rate Carry &amp; Kedalaman Bid/Ask
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAutoScan((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              autoScan
                ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            {autoScan ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{autoScan ? 'Auto-Scan 5d Aktif' : 'Auto-Scan Live'}</span>
          </button>
          <button
            type="button"
            onClick={() => void runScan()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:opacity-90 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Pindai Sekarang</span>
          </button>
        </div>
      </div>

      {/* Honest Expectation Note */}
      <div className="flex items-start gap-2 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/25 px-3 py-2 text-[11px] leading-relaxed text-amber-900 dark:text-amber-200">
        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
        <span>
          <strong>Realita Winrate:</strong> Tidak ada AI atau bot yang bisa menjamin winrate di atas 90% di pasar uang asli karena biaya, latensi, dan slippage. Sebagai pendekatan paling disiplin, radar ini memakai harga <strong>ask/bid asli</strong> dan langsung memotong <strong>biaya 3-leg Spot / round-trip Futures</strong> agar Anda hanya melihat peluang yang secara matematis lolos biaya.
        </span>
      </div>

      {/* User-Controlled Parameters */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs pt-1">
        <div className="md:col-span-4 space-y-1">
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Modal Simulasi / Eksekusi (USDT)
          </label>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={1}
              step="any"
              value={capitalUsdt}
              onChange={(e) => setCapitalUsdt(Math.max(1, Number(e.target.value) || 1))}
              className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
            {[
              { label: '$10', val: 10 },
              { label: '$25', val: 25 },
              { label: '$100', val: 100 },
              { label: '$500', val: 500 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setCapitalUsdt(p.val)}
                className={`px-2 py-1.5 rounded border font-mono text-[10px] cursor-pointer ${
                  Math.abs(capitalUsdt - p.val) < 0.05
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="md:col-span-3 space-y-1">
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Fee Spot per Leg
          </label>
          <select
            value={spotFeePct}
            onChange={(e) => setSpotFeePct(e.target.value as FeePreset)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono text-slate-900 dark:text-slate-100"
          >
            <option value="0.10">0.100% (Taker Standar)</option>
            <option value="0.075">0.075% (Diskon BNB 25%)</option>
            <option value="0.02">0.020% (Maker / VIP)</option>
          </select>
        </div>

        <div className="md:col-span-2 space-y-1">
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Fee Futures (%)
          </label>
          <input
            type="number"
            min={0}
            max={0.2}
            step={0.01}
            value={futuresFeePct}
            onChange={(e) => setFuturesFeePct(Math.max(0, Math.min(0.2, Number(e.target.value) || 0)))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="md:col-span-3 flex items-end pb-1">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyNetPositive}
              onChange={(e) => setOnlyNetPositive(e.target.checked)}
              className="accent-emerald-600"
            />
            <span>Hanya peluang bersih &gt; 0%</span>
          </label>
        </div>
      </div>

      {/* Live Snapshot Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
        <div>
          <div className="text-[10px] uppercase tracking-wide text-slate-400">Best Funding Carry (APR)</div>
          <div className="mt-0.5 font-mono tabular-nums text-sm font-bold text-emerald-700 dark:text-emerald-400">
            {bestFunding ? `${bestFunding.symbol} · ${bestFunding.annualizedAprPct.toFixed(1)}%` : '—'}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wide text-slate-400">Best Triangular Net</div>
          <div
            className={`mt-0.5 font-mono tabular-nums text-sm font-bold ${
              bestTri && bestTri.netProfitPct > 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            {bestTri ? `${bestTri.netProfitPct >= 0 ? '+' : ''}${bestTri.netProfitPct.toFixed(3)}%` : '—'}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wide text-slate-400">Segitiga Lolos Fee</div>
          <div className="mt-0.5 font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100">
            {scanData ? `${scanData.profitableTriangularCount} / ${scanData.triangular.length}` : '—'}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wide text-slate-400">Status Sinkron</div>
          <div className="mt-0.5 font-mono tabular-nums text-sm font-semibold text-slate-600 dark:text-slate-300">
            {scanData?.updatedAt
              ? new Date(scanData.updatedAt).toLocaleTimeString('id-ID')
              : 'Menunggu'}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="text-xs text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2">
          {errorMsg}
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        {(
          [
            { id: 'funding', label: 'Cash & Carry (Funding Rate)', icon: ShieldCheck },
            { id: 'triangular', label: 'Arbitrase Segitiga (Spot)', icon: TrendingUp },
            { id: 'spread', label: 'Kualitas Spread Orderbook', icon: Activity },
          ] as Array<{ id: ArbTab; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 whitespace-nowrap cursor-pointer ${
                subTab === t.id
                  ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Funding-Rate Delta-Neutral Carry */}
      {subTab === 'funding' && (
        <div className="space-y-2">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Strategi arbitrase paling realistis untuk trader non-HFT: <strong>Long Spot + Short Perpetual Futures</strong> nominal seimbang (delta-neutral) untuk mengumpulkan pembayaran funding tiap 8 jam. Perhatikan biaya buka-tutup (round-trip) dan hari balik modal (BEP).
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Pair</th>
                  <th className="py-2 px-2 font-semibold text-right">Funding 8j</th>
                  <th className="py-2 px-2 font-semibold text-right">APR Indikatif</th>
                  <th className="py-2 px-2 font-semibold text-right">Basis Mark/Spot</th>
                  <th className="py-2 px-2 font-semibold text-right">BEP Fee</th>
                  <th className="py-2 px-2 font-semibold text-right">Est. 30h Bersih</th>
                  <th className="py-2 pl-2 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleFunding.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500 dark:text-slate-400">
                      Belum ada pair funding carry positif yang melewati filter fee saat ini.
                    </td>
                  </tr>
                ) : (
                  visibleFunding.map((row) => (
                    <tr key={row.symbol} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-3">
                        <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          {row.symbol}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {row.isPositiveCarry ? 'Long Spot + Short Perp' : 'Pantau / Negatif'}
                        </div>
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-mono tabular-nums font-semibold ${
                          row.fundingRate8hPct > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {row.fundingRate8hPct > 0 ? '+' : ''}
                        {row.fundingRate8hPct.toFixed(4)}%
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-mono tabular-nums font-bold ${
                          row.annualizedAprPct >= 10
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {row.annualizedAprPct > 0 ? '+' : ''}
                        {row.annualizedAprPct.toFixed(2)}%
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {row.basisPct > 0 ? '+' : ''}
                        {row.basisPct.toFixed(3)}%
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {row.breakEvenDays !== null ? `${row.breakEvenDays.toFixed(1)}h` : '—'}
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-mono tabular-nums font-semibold ${
                          row.est30DayUsdt > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500'
                        }`}
                      >
                        {row.est30DayUsdt > 0 ? '+' : ''}${row.est30DayUsdt.toFixed(2)}
                      </td>
                      <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                        {onSelectPair && (
                          <button
                            type="button"
                            onClick={() => onSelectPair(row.symbol, capitalUsdt)}
                            className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            Pakai <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Triangular Spot Arbitrage */}
      {subTab === 'triangular' && (
        <div className="space-y-2">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Menghitung jalur 3 transaksi Spot Binance memakai harga <strong>ask/bid asli</strong> dan memotong fee 3 kali beruntun. Pada pasar normal, mayoritas jalur bernilai negatif setelah fee karena kompetisi robot HFT—itulah mengapa transparansi biaya wajib ditampilkan.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Jalur 3-Leg</th>
                  <th className="py-2 px-2 font-semibold text-right">Spread Kotor</th>
                  <th className="py-2 px-2 font-semibold text-right">Fee 3-Leg</th>
                  <th className="py-2 px-2 font-semibold text-right">Net Profit (%)</th>
                  <th className="py-2 px-2 font-semibold text-right">Est. Bersih</th>
                  <th className="py-2 pl-2 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleTriangular.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500 dark:text-slate-400">
                      Saat ini belum ada jalur segitiga Spot yang bersih &gt; 0% setelah biaya {spotFeePct}%/leg (normal di pasar efisien). Matikan filter untuk melihat seluruh spread live.
                    </td>
                  </tr>
                ) : (
                  visibleTriangular.map((tri) => (
                    <tr key={tri.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-3">
                        <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          {tri.pathLabel}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          {tri.legs.map((l) => l.label).join(' → ')}
                        </div>
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-mono tabular-nums ${
                          tri.grossSpreadPct > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500'
                        }`}
                      >
                        {tri.grossSpreadPct > 0 ? '+' : ''}
                        {tri.grossSpreadPct.toFixed(4)}%
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-500">
                        -{tri.totalFeePct.toFixed(3)}%
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-mono tabular-nums font-bold ${
                          tri.netProfitPct > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {tri.netProfitPct > 0 ? '+' : ''}
                        {tri.netProfitPct.toFixed(4)}%
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-mono tabular-nums font-semibold ${
                          tri.estimatedNetUsdt > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500'
                        }`}
                      >
                        {tri.estimatedNetUsdt > 0 ? '+' : ''}${tri.estimatedNetUsdt.toFixed(4)}
                      </td>
                      <td className="py-2.5 pl-2 text-right whitespace-nowrap text-[11px] font-semibold">
                        {tri.readiness === 'LAYAK' ? (
                          <button
                            type="button"
                            onClick={() => onSelectPair?.(tri.legs[0].symbol, capitalUsdt)}
                            className="text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            Layak · Cek Leg-1
                          </button>
                        ) : tri.readiness === 'DI_BAWAH_MIN' ? (
                          <span className="text-amber-600 dark:text-amber-400">Di Bawah Min $5</span>
                        ) : (
                          <span className="text-slate-400">Tergerus Fee</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Spread Quality Monitor */}
      {subTab === 'spread' && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2 pr-3 font-semibold">Pair Spot</th>
                <th className="py-2 px-3 font-semibold text-right">Bid Terbaik</th>
                <th className="py-2 px-3 font-semibold text-right">Ask Terbaik</th>
                <th className="py-2 px-3 font-semibold text-right">Spread (bps)</th>
                <th className="py-2 pl-3 font-semibold text-right">Likuiditas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(scanData?.spreadMonitor || []).map((row) => (
                <tr key={row.symbol} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2 pr-3 font-mono font-bold text-slate-900 dark:text-slate-100">
                    {row.symbol}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {row.bid.toLocaleString('en-US', { maximumFractionDigits: row.bid < 1 ? 5 : 2 })}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-rose-700 dark:text-rose-400">
                    {row.ask.toLocaleString('en-US', { maximumFractionDigits: row.ask < 1 ? 5 : 2 })}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {row.spreadBps.toFixed(2)} bps
                  </td>
                  <td
                    className={`py-2 pl-3 text-right font-semibold ${
                      row.quality === 'Sangat Ketat'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : row.quality === 'Ketat'
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {row.quality}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
