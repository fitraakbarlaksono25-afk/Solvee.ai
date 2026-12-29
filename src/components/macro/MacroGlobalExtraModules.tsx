import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Compass,
  Globe,
  Percent,
  Sliders,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import type { MacroComparisonRow, MacroCountrySnapshot } from '../../types/macro';
import { WORLD_REGION_BY_CODE, type WorldRegionGroup } from '../../data/macroCountries';
import type { MacroComputedAnalytics } from '../../utils/macroAnalytics';

type RankMetricKey =
  | 'realRatePct'
  | 'gdpGrowthPct'
  | 'inflationPct'
  | 'debtToGdpPct'
  | 'policyRatePct'
  | 'bond10yPct';

const REGION_META: Record<WorldRegionGroup, { id: string; en: string }> = {
  SEA: { id: 'Asia Tenggara', en: 'Southeast Asia' },
  ASIA: { id: 'Asia', en: 'Asia' },
  EUR: { id: 'Eropa & Asia Tengah', en: 'Europe & Central Asia' },
  AMER: { id: 'Amerika', en: 'Americas' },
  MENA: { id: 'Timur Tengah & Afrika Utara', en: 'MENA' },
  AFR: { id: 'Afrika Sub-Sahara', en: 'Sub-Saharan Africa' },
  OCE: { id: 'Oseania & Pasifik', en: 'Oceania & Pacific' },
  OTHER: { id: 'Global / Lainnya', en: 'Global / Other' },
};

const REGION_FILTERS: Array<{ id: 'all' | WorldRegionGroup; idLabel: string; enLabel: string }> = [
  { id: 'all', idLabel: 'Semua Dunia', enLabel: 'All World' },
  { id: 'SEA', idLabel: 'Asia Tenggara', enLabel: 'Southeast Asia' },
  { id: 'ASIA', idLabel: 'Asia', enLabel: 'Asia' },
  { id: 'EUR', idLabel: 'Eropa & Asia Tengah', enLabel: 'Europe & Central Asia' },
  { id: 'AMER', idLabel: 'Amerika', enLabel: 'Americas' },
  { id: 'MENA', idLabel: 'Timur Tengah & Afrika Utara', enLabel: 'MENA' },
  { id: 'AFR', idLabel: 'Afrika Sub-Sahara', enLabel: 'Sub-Saharan Africa' },
  { id: 'OCE', idLabel: 'Oseania & Pasifik', enLabel: 'Oceania & Pacific' },
];

/**
 * Global Leaderboard across all 217 countries (Real Yield, Growth, Low Inflation, Low Debt, Policy Rate, 10Y Yield)
 */
export const GlobalMacroLeaderboard: React.FC<{
  comparison: MacroComparisonRow[];
  selectedCode: string;
  onSelectCountry: (code: string) => void;
  isEn: boolean;
}> = ({ comparison, selectedCode, onSelectCountry, isEn }) => {
  const [metric, setMetric] = useState<RankMetricKey>('realRatePct');
  const [region, setRegion] = useState<'all' | WorldRegionGroup>('all');
  const [mode, setMode] = useState<'top' | 'bottom'>('top');

  const metricMeta: Record<RankMetricKey, { label: string; suffix: string; ascBest?: boolean }> = {
    realRatePct: { label: isEn ? 'Real Policy Yield' : 'Real Yield', suffix: '%' },
    gdpGrowthPct: { label: isEn ? 'GDP Growth' : 'Pertumbuhan PDB', suffix: '%' },
    inflationPct: { label: isEn ? 'Inflation (Low Best)' : 'Inflasi', suffix: '%', ascBest: true },
    debtToGdpPct: { label: isEn ? 'Debt / GDP' : 'Utang / PDB', suffix: '%', ascBest: true },
    policyRatePct: { label: isEn ? 'Policy Rate' : 'Suku Bunga', suffix: '%' },
    bond10yPct: { label: isEn ? '10Y Bond Yield' : 'Yield Obligasi 10Y', suffix: '%' },
  };

  const ranked = useMemo(() => {
    const filtered = comparison.filter((row) => {
      if (region === 'all') return true;
      return WORLD_REGION_BY_CODE[row.code] === region;
    });

    const meta = metricMeta[metric];
    const sorted = [...filtered].sort((a, b) => {
      const av = Number(a[metric]);
      const bv = Number(b[metric]);
      if (!Number.isFinite(av)) return 1;
      if (!Number.isFinite(bv)) return -1;
      if (mode === 'top') {
        return meta.ascBest ? av - bv : bv - av;
      }
      return meta.ascBest ? bv - av : av - bv;
    });
    return sorted.slice(0, 10);
  }, [comparison, region, metric, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const maxAbs = Math.max(0.5, ...ranked.map((r) => Math.abs(Number(r[metric]) || 0)));

  return (
    <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" />
            <span>
              {isEn ? `Global Macro Leaderboard (${comparison.length} Countries)` : `Peringkat Makro Dunia (${comparison.length} Negara)`}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {isEn
              ? 'Click any country to inspect its full monetary, fiscal & demographic profile.'
              : 'Klik negara mana saja untuk membuka profil lengkap moneter, fiskal & demografi.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={metric}
            onChange={(e) => setMetric(e.target.value as RankMetricKey)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white font-medium"
          >
            {(Object.keys(metricMeta) as RankMetricKey[]).map((k) => (
              <option key={k} value={k}>
                {metricMeta[k].label}
              </option>
            ))}
          </select>

          <select
            value={region}
            onChange={(e) => setRegion(e.target.value as 'all' | WorldRegionGroup)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white font-medium"
          >
            {REGION_FILTERS.map((rf) => (
              <option key={rf.id} value={rf.id}>
                {isEn ? rf.enLabel : rf.idLabel}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-lg border border-slate-200 dark:border-zinc-800 overflow-hidden font-semibold">
            <button
              type="button"
              onClick={() => setMode('top')}
              className={`px-2.5 py-1.5 cursor-pointer ${
                mode === 'top' ? 'bg-emerald-600 text-white' : 'bg-slate-50 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400'
              }`}
            >
              Top 10
            </button>
            <button
              type="button"
              onClick={() => setMode('bottom')}
              className={`px-2.5 py-1.5 cursor-pointer ${
                mode === 'bottom' ? 'bg-rose-600 text-white' : 'bg-slate-50 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400'
              }`}
            >
              Bottom 10
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {ranked.map((row, idx) => {
          const val = Number(row[metric]) || 0;
          const pctW = Math.min(100, Math.max(4, (Math.abs(val) / maxAbs) * 100));
          const isSelected = row.code === selectedCode;
          const barColor =
            val >= 0
              ? metricMeta[metric].ascBest && metric !== 'gdpGrowthPct'
                ? 'bg-amber-500'
                : 'bg-emerald-500'
              : 'bg-rose-500';
          return (
            <button
              key={row.code}
              type="button"
              onClick={() => onSelectCountry(row.code)}
              className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer space-y-1.5 ${
                isSelected
                  ? 'border-emerald-500 bg-emerald-500/10'
                  : 'border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/50 hover:border-emerald-500/50'
              }`}
            >
              <div className="flex items-center justify-between text-xs gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-[10px] font-bold text-slate-400 w-5">#{idx + 1}</span>
                  <span>{row.flag}</span>
                  <span className="font-semibold text-slate-900 dark:text-white truncate">
                    {isEn ? row.nameEn : row.nameId}
                  </span>
                </div>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                  {val > 0 && metric === 'realRatePct' ? '+' : ''}
                  {val.toFixed(2)}
                  {metricMeta[metric].suffix}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-zinc-800 overflow-hidden">
                <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pctW}%` }} />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};

/**
 * Regional Macro Cycle & Monetary Stance Aggregator computed across all 217 countries
 */
export const RegionalMacroSummaryPanel: React.FC<{
  comparison: MacroComparisonRow[];
  isEn: boolean;
}> = ({ comparison, isEn }) => {
  const summaries = useMemo(() => {
    const groups = new Map<WorldRegionGroup, MacroComparisonRow[]>();
    for (const row of comparison) {
      const rawRegion: WorldRegionGroup = WORLD_REGION_BY_CODE[row.code] || 'OTHER';
      const list = groups.get(rawRegion) || [];
      list.push(row);
      groups.set(rawRegion, list);
    }

    return Array.from(groups.entries())
      .map(([regionKey, rows]) => {
        const meta = REGION_META[regionKey] || REGION_META.OTHER;
        const avg = (fn: (r: MacroComparisonRow) => number) =>
          rows.reduce((sum, r) => sum + (Number.isFinite(fn(r)) ? fn(r) : 0), 0) / Math.max(1, rows.length);
        const dovish = rows.filter((r) => r.policyStance === 'dovish').length;
        const neutral = rows.filter((r) => r.policyStance === 'neutral').length;
        const hawkish = rows.filter((r) => r.policyStance === 'hawkish').length;
        return {
          regionKey,
          regionName: isEn ? meta.en : meta.id,
          count: rows.length,
          avgRate: avg((r) => r.policyRatePct),
          avgInfl: avg((r) => r.inflationPct),
          avgReal: avg((r) => r.realRatePct),
          avgGdp: avg((r) => r.gdpGrowthPct),
          avgDebt: avg((r) => r.debtToGdpPct),
          dovish,
          neutral,
          hawkish,
        };
      })
      .sort((a, b) => b.count - a.count);
  }, [comparison, isEn]);

  return (
    <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-emerald-500" />
            <span>
              {isEn ? 'Regional Monetary Cycle & Macro Averages' : 'Siklus Moneter & Rata-Rata Makro per Kawasan'}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {isEn
              ? 'Aggregated across all available countries in each continent/region.'
              : 'Agregasi otomatis dari seluruh negara yang tersedia pada tiap kawasan.'}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-zinc-800">
        <table className="w-full text-xs font-mono tabular-nums text-left">
          <thead className="bg-slate-50 dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 text-slate-500 font-sans">
            <tr>
              <th className="py-2.5 px-3 font-semibold">{isEn ? 'Region' : 'Kawasan'}</th>
              <th className="py-2.5 px-3 text-right">{isEn ? 'Countries' : 'Negara'}</th>
              <th className="py-2.5 px-3 text-right">{isEn ? 'Avg Rate' : 'Rata Bunga'}</th>
              <th className="py-2.5 px-3 text-right">{isEn ? 'Avg CPI' : 'Rata Inflasi'}</th>
              <th className="py-2.5 px-3 text-right">{isEn ? 'Real Yield' : 'Real Yield'}</th>
              <th className="py-2.5 px-3 text-right">{isEn ? 'GDP YoY' : 'PDB YoY'}</th>
              <th className="py-2.5 px-3 text-right">{isEn ? 'Debt/GDP' : 'Utang/PDB'}</th>
              <th className="py-2.5 px-3 w-40">{isEn ? 'Policy Mix (D/N/H)' : 'Siklus (Dov/Net/Hawk)'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
            {summaries.map((s) => {
              const dPct = (s.dovish / s.count) * 100;
              const nPct = (s.neutral / s.count) * 100;
              const hPct = (s.hawkish / s.count) * 100;
              return (
                <tr key={s.regionKey} className="hover:bg-slate-50/60 dark:hover:bg-zinc-900/40">
                  <td className="py-2.5 px-3 font-sans font-semibold text-slate-900 dark:text-white">{s.regionName}</td>
                  <td className="py-2.5 px-3 text-right text-slate-500">{s.count}</td>
                  <td className="py-2.5 px-3 text-right">{s.avgRate.toFixed(2)}%</td>
                  <td className="py-2.5 px-3 text-right text-amber-600 dark:text-amber-400">{s.avgInfl.toFixed(2)}%</td>
                  <td className={`py-2.5 px-3 text-right font-bold ${s.avgReal >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                    {s.avgReal >= 0 ? '+' : ''}{s.avgReal.toFixed(2)}%
                  </td>
                  <td className="py-2.5 px-3 text-right">{s.avgGdp.toFixed(2)}%</td>
                  <td className="py-2.5 px-3 text-right">{s.avgDebt.toFixed(0)}%</td>
                  <td className="py-2.5 px-3">
                    <div className="h-2 rounded-full overflow-hidden flex bg-slate-200 dark:bg-zinc-800">
                      <div className="bg-emerald-500 h-full" style={{ width: `${dPct}%` }} title={`Dovish: ${s.dovish}`} />
                      <div className="bg-amber-400 h-full" style={{ width: `${nPct}%` }} title={`Neutral: ${s.neutral}`} />
                      <div className="bg-rose-500 h-full" style={{ width: `${hPct}%` }} title={`Hawkish: ${s.hawkish}`} />
                    </div>
                    <div className="flex justify-between text-[9px] text-slate-500 mt-0.5">
                      <span>{s.dovish}D</span>
                      <span>{s.neutral}N</span>
                      <span>{s.hawkish}H</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};

/**
 * Asset-Class Allocation Playbook Matrix based on selected country's live Macro Regime + Carry Simulator
 */
export const MacroAssetPlaybookPanel: React.FC<{
  snapshot: MacroCountrySnapshot;
  analytics: MacroComputedAnalytics;
  comparison: MacroComparisonRow[];
  isEn: boolean;
}> = ({ snapshot, analytics, comparison, isEn }) => {
  const [peerCode, setPeerCode] = useState<string>(() => (snapshot.code === 'US' ? 'ID' : 'US'));
  const [amountUsd, setAmountUsd] = useState<number>(10000);
  const [horizonYears, setHorizonYears] = useState<number>(5);

  const peer = useMemo(
    () => comparison.find((r) => r.code === peerCode) || comparison.find((r) => r.code !== snapshot.code) || comparison[0],
    [comparison, peerCode, snapshot.code],
  );

  const sortedPeers = useMemo(
    () => [...comparison].sort((a, b) => (isEn ? a.nameEn : a.nameId).localeCompare(isEn ? b.nameEn : b.nameId)),
    [comparison, isEn],
  );

  const realDiff = peer
    ? analytics.realRatePct - peer.realRatePct
    : 0;
  const nominalCarry = peer
    ? snapshot.metrics.policyRatePct - peer.policyRatePct
    : 0;
  const homeRealEnd = amountUsd * (1 + analytics.realRatePct / 100) ** horizonYears;
  const peerRealEnd = peer
    ? amountUsd * (1 + peer.realRatePct / 100) ** horizonYears
    : amountUsd;

  const regimeId = analytics.regime;
  const matrix = useMemo(() => {
    const toneClass = (t: 'overweight' | 'neutral' | 'underweight') =>
      t === 'overweight'
        ? { label: isEn ? 'Constructive' : 'Konstruktif', cls: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30' }
        : t === 'underweight'
        ? { label: isEn ? 'Defensive' : 'Defensif', cls: 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/30' }
        : { label: isEn ? 'Selective' : 'Selektif', cls: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/30' };

    if (regimeId === 'goldilocks') {
      return [
        { asset: isEn ? 'Domestic Equities' : 'Saham Domestik', ...toneClass('overweight'), note: isEn ? 'Growth solid with contained inflation supports earnings multiples.' : 'Pertumbuhan solid + inflasi jinak menopang valuasi laba.' },
        { asset: isEn ? 'Gov. Bonds (10Y)' : 'Obligasi Negara (10Y)', ...toneClass('overweight'), note: isEn ? 'Benign CPI lowers term-premium pressure.' : 'Inflasi terkendali meredam tekanan kenaikan yield.' },
        { asset: isEn ? 'Gold & Commodities' : 'Emas & Komoditas', ...toneClass('neutral'), note: isEn ? 'Acts as portfolio hedge rather than primary driver.' : 'Lebih cocok sebagai lindung nilai dibanding pendorong utama.' },
        { asset: isEn ? 'Crypto / Risk Assets' : 'Kripto / Aset Berisiko', ...toneClass('overweight'), note: isEn ? 'Supportive liquidity & easing bias favor high-beta.' : 'Bias likuiditas & pelonggaran cenderung kondusif untuk risk-on.' },
      ];
    }
    if (regimeId === 'reflation') {
      return [
        { asset: isEn ? 'Domestic Equities' : 'Saham Domestik', ...toneClass('overweight'), note: isEn ? 'Favor cyclicals, banks & commodity producers.' : 'Cenderung unggul pada sektor siklikal, perbankan & komoditas.' },
        { asset: isEn ? 'Gov. Bonds (10Y)' : 'Obligasi Negara (10Y)', ...toneClass('underweight'), note: isEn ? 'Rising nominal growth & CPI pressure long duration.' : 'Kenaikan inflasi & pertumbuhan menekan obligasi tenor panjang.' },
        { asset: isEn ? 'Gold & Commodities' : 'Emas & Komoditas', ...toneClass('overweight'), note: isEn ? 'Direct beneficiaries of nominal demand expansion.' : 'Diuntungkan langsung oleh ekspansi permintaan & harga riil.' },
        { asset: isEn ? 'Crypto / Risk Assets' : 'Kripto / Aset Berisiko', ...toneClass('neutral'), note: isEn ? 'Selective; watch central bank tightening risk.' : 'Selektif; pantau risiko suku bunga bertahan tinggi.' },
      ];
    }
    if (regimeId === 'stagflation') {
      return [
        { asset: isEn ? 'Domestic Equities' : 'Saham Domestik', ...toneClass('underweight'), note: isEn ? 'Margin compression + high discount rates weigh on multiples.' : 'Tekanan margin & bunga tinggi membatasi valuasi saham.' },
        { asset: isEn ? 'Gov. Bonds (10Y)' : 'Obligasi Negara (10Y)', ...toneClass('neutral'), note: isEn ? 'Prefer short-duration or inflation-linked bills.' : 'Fokus tenor pendek atau instrumen lindung inflasi (TIPS/SBN pendek).' },
        { asset: isEn ? 'Gold & Commodities' : 'Emas & Komoditas', ...toneClass('overweight'), note: isEn ? 'Traditional real-asset hedge against sticky inflation.' : 'Aset riil klasik penahan daya beli saat inflasi membandel.' },
        { asset: isEn ? 'Crypto / Risk Assets' : 'Kripto / Aset Berisiko', ...toneClass('underweight'), note: isEn ? 'Tight real liquidity creates elevated drawdown risk.' : 'Likuiditas ketat meningkatkan volatilitas & risiko koreksi.' },
      ];
    }
    return [
      { asset: isEn ? 'Domestic Equities' : 'Saham Domestik', ...toneClass('neutral'), note: isEn ? 'Lean defensive: healthcare, utilities & quality cash cows.' : 'Utamakan defensif: konsumer primer, kesehatan & dividen stabil.' },
      { asset: isEn ? 'Gov. Bonds (10Y)' : 'Obligasi Negara (10Y)', ...toneClass('overweight'), note: isEn ? 'Slowing growth typically increases demand for duration.' : 'Perlambatan ekonomi mendorong minat pada obligasi berkualitas.' },
      { asset: isEn ? 'Gold & Commodities' : 'Emas & Komoditas', ...toneClass('overweight'), note: isEn ? 'Gold tends to hedge easing cycles & growth uncertainty.' : 'Emas kuat saat ketidakpastian pertumbuhan & potensi cut rate.' },
      { asset: isEn ? 'Crypto / Risk Assets' : 'Kripto / Aset Berisiko', ...toneClass('neutral'), note: isEn ? 'Wait for clear liquidity inflection before aggressive sizing.' : 'Tunggu konfirmasi ekspansi likuiditas M2 sebelum agresif.' },
    ];
  }, [regimeId, isEn]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Compass className="w-4 h-4 text-emerald-500" />
              <span>{isEn ? `Cross-Asset Regime Playbook — ${snapshot.nameEn}` : `Implikasi Kelas Aset — ${snapshot.nameId}`}</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {isEn ? `Current regime: ${analytics.regimeLabelEn}` : `Rezim saat ini: ${analytics.regimeLabelId}`}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {matrix.map((row) => (
            <div key={row.asset} className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/50 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">{row.asset}</span>
                <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${row.cls}`}>{row.label}</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-zinc-300 leading-relaxed">{row.note}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-sky-500" />
            <span>{isEn ? 'Real Carry & Purchasing Power Sim' : 'Simulator Real Carry & Daya Beli'}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {isEn ? 'Compare inflation-adjusted yield compounding between two economies.' : 'Bandingkan pertumbuhan daya beli riil (setelah inflasi) antar 2 negara.'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs">
          <label className="space-y-1">
            <span className="text-[10px] text-slate-500">{isEn ? 'Peer' : 'Pembanding'}</span>
            <select
              value={peerCode}
              onChange={(e) => setPeerCode(e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-slate-900 dark:text-white font-mono"
            >
              {sortedPeers.map((r) => (
                <option key={r.code} value={r.code}>{r.code} — {(isEn ? r.nameEn : r.nameId).slice(0, 14)}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-500">Modal ($)</span>
            <input
              type="number"
              value={amountUsd}
              onChange={(e) => setAmountUsd(Math.max(100, Number(e.target.value) || 0))}
              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-500">{isEn ? 'Years' : 'Tenor (Th)'}</span>
            <input
              type="number"
              min={1}
              max={20}
              value={horizonYears}
              onChange={(e) => setHorizonYears(Math.min(20, Math.max(1, Number(e.target.value) || 1)))}
              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 font-mono"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs font-mono tabular-nums">
          <div className="rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-3">
            <div className="font-sans text-[10px] text-slate-500 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-emerald-500" />
              {isEn ? 'Nominal Rate Spread' : 'Selisih Bunga Nominal'}
            </div>
            <div className={`text-sm font-bold ${nominalCarry >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
              {nominalCarry >= 0 ? '+' : ''}{nominalCarry.toFixed(2)}%
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-3">
            <div className="font-sans text-[10px] text-slate-500 flex items-center gap-1">
              <BarChart3 className="w-3 h-3 text-sky-500" />
              {isEn ? 'Real Yield Spread' : 'Selisih Real Yield'}
            </div>
            <div className={`text-sm font-bold ${realDiff >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
              {realDiff >= 0 ? '+' : ''}{realDiff.toFixed(2)}%
            </div>
          </div>
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-3">
            <div className="font-sans text-[10px] text-emerald-700 dark:text-emerald-300 truncate">{snapshot.flag} {isEn ? snapshot.nameEn : snapshot.nameId} ({horizonYears}{isEn ? 'Y' : 'T'})</div>
            <div className="text-sm font-bold text-emerald-700 dark:text-emerald-300">${Math.round(homeRealEnd).toLocaleString('en-US')}</div>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-3">
            <div className="font-sans text-[10px] text-slate-500 truncate">{peer?.flag} {peer ? (isEn ? peer.nameEn : peer.nameId) : ''} ({horizonYears}{isEn ? 'Y' : 'T'})</div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">${Math.round(peerRealEnd).toLocaleString('en-US')}</div>
          </div>
        </div>
      </section>
    </div>
  );
};

/**
 * Global Recession & Stagflation Risk Radar across all countries
 */
export const RecessionStagflationRadar: React.FC<{
  comparison: MacroComparisonRow[];
  selectedCode: string;
  onSelectCountry: (code: string) => void;
  isEn: boolean;
}> = ({ comparison, selectedCode, onSelectCountry, isEn }) => {
  const [filterTier, setFilterTier] = useState<'all' | 'high' | 'medium' | 'low'>('all');

  const scored = useMemo(() => {
    return comparison
      .map((row) => {
        // Composite 0–100 macro pressure score (higher = higher stagflation/recession risk)
        const inflRisk = Math.min(30, Math.max(0, (row.inflationPct - 2) * 3.2));
        const gdpRisk = Math.min(25, Math.max(0, (2.5 - row.gdpGrowthPct) * 6.5));
        const unempRisk = Math.min(20, Math.max(0, (row.unemploymentPct - 3.5) * 2.1));
        const debtRisk = Math.min(15, Math.max(0, (row.debtToGdpPct - 50) * 0.18));
        const rateRisk = Math.min(10, Math.max(0, (row.realRatePct - 1.5) * 2.2));
        const score = Math.round(Math.min(100, inflRisk + gdpRisk + unempRisk + debtRisk + rateRisk));
        const tier: 'high' | 'medium' | 'low' = score >= 58 ? 'high' : score >= 36 ? 'medium' : 'low';
        return { row, score, tier, inflRisk, gdpRisk, unempRisk, debtRisk };
      })
      .sort((a, b) => b.score - a.score);
  }, [comparison]);

  const counts = useMemo(
    () => ({
      high: scored.filter((x) => x.tier === 'high').length,
      medium: scored.filter((x) => x.tier === 'medium').length,
      low: scored.filter((x) => x.tier === 'low').length,
    }),
    [scored],
  );

  const visible = useMemo(() => {
    const base = filterTier === 'all' ? scored : scored.filter((x) => x.tier === filterTier);
    return base.slice(0, 12);
  }, [scored, filterTier]);

  return (
    <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-500" />
            <span>{isEn ? 'Global Recession & Stagflation Risk Radar' : 'Radar Risiko Resesi & Stagflasi Global'}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {isEn
              ? 'Composite pressure index (0–100) from Inflation, GDP momentum, Unemployment, Debt/GDP & Tightness.'
              : 'Skor tekanan komposit (0–100) dari Inflasi, perlambatan PDB, Pengangguran, Utang/PDB & Suku Bunga Riil.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs">
          {(
            [
              ['all', isEn ? `All (${scored.length})` : `Semua (${scored.length})`],
              ['high', isEn ? `High Risk (${counts.high})` : `Tinggi (${counts.high})`],
              ['medium', isEn ? `Watch (${counts.medium})` : `Waspada (${counts.medium})`],
              ['low', isEn ? `Resilient (${counts.low})` : `Terkendali (${counts.low})`],
            ] as Array<['all' | 'high' | 'medium' | 'low', string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilterTier(id)}
              className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                filterTier === id
                  ? id === 'high'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : id === 'medium'
                      ? 'bg-amber-500 text-white border-amber-500'
                      : id === 'low'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-slate-900 dark:border-white'
                  : 'bg-slate-50 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-zinc-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {visible.map(({ row, score, tier }) => {
          const isSelected = row.code === selectedCode;
          const barCls = tier === 'high' ? 'bg-rose-500' : tier === 'medium' ? 'bg-amber-400' : 'bg-emerald-500';
          const badgeCls =
            tier === 'high'
              ? 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/30'
              : tier === 'medium'
                ? 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/30'
                : 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
          return (
            <button
              key={row.code}
              type="button"
              onClick={() => onSelectCountry(row.code)}
              className={`text-left p-3 rounded-lg border transition-colors cursor-pointer space-y-2 ${
                isSelected
                  ? 'border-emerald-500 bg-emerald-500/10'
                  : 'border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/50 hover:border-emerald-500/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span>{row.flag}</span>
                  <span className="font-semibold text-slate-900 dark:text-white truncate">
                    {isEn ? row.nameEn : row.nameId}
                  </span>
                </div>
                <span className={`px-2 py-0.5 rounded border font-mono text-[11px] font-bold ${badgeCls}`}>
                  {score}/100
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-zinc-800 overflow-hidden">
                <div className={`h-full rounded-full ${barCls}`} style={{ width: `${score}%` }} />
              </div>
              <div className="grid grid-cols-3 gap-1 text-[10px] font-mono text-slate-500 dark:text-zinc-400">
                <span>CPI: <strong className="text-slate-800 dark:text-zinc-200">{row.inflationPct.toFixed(1)}%</strong></span>
                <span>PDB: <strong className="text-slate-800 dark:text-zinc-200">{row.gdpGrowthPct.toFixed(1)}%</strong></span>
                <span>U%: <strong className="text-slate-800 dark:text-zinc-200">{row.unemploymentPct.toFixed(1)}%</strong></span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};

/**
 * FX Carry Trade & Real Yield Spread Screener across currencies
 */
export const FxCarryScreenerMatrix: React.FC<{
  comparison: MacroComparisonRow[];
  defaultBaseCode?: string;
  onSelectCountry: (code: string) => void;
  isEn: boolean;
}> = ({ comparison, defaultBaseCode = 'US', onSelectCountry, isEn }) => {
  const [baseCode, setBaseCode] = useState<string>(defaultBaseCode);
  const [maxInflation, setMaxInflation] = useState<number>(10);

  const baseRow = useMemo(
    () => comparison.find((r) => r.code === baseCode) || comparison.find((r) => r.code === 'US') || comparison[0],
    [comparison, baseCode],
  );

  const rows = useMemo(() => {
    if (!baseRow) return [];
    return comparison
      .filter((r) => r.code !== baseRow.code && r.inflationPct <= maxInflation)
      .map((r) => {
        const nomCarry = r.policyRatePct - baseRow.policyRatePct;
        const realSpread = r.realRatePct - baseRow.realRatePct;
        const inflGap = r.inflationPct - baseRow.inflationPct;
        const carryScore = realSpread * 1.4 + nomCarry * 0.5 - Math.max(0, r.debtToGdpPct - 90) * 0.02;
        return { r, nomCarry, realSpread, inflGap, carryScore };
      })
      .sort((a, b) => b.carryScore - a.carryScore)
      .slice(0, 12);
  }, [comparison, baseRow, maxInflation]);

  const sortedOptions = useMemo(
    () => [...comparison].sort((a, b) => (isEn ? a.nameEn : a.nameId).localeCompare(isEn ? b.nameEn : b.nameId)),
    [comparison, isEn],
  );

  return (
    <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Percent className="w-4 h-4 text-sky-500" />
            <span>{isEn ? 'FX Carry & Real Yield Screener' : 'Screener FX Carry Trade & Selisih Real Yield'}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {isEn
              ? 'Rank countries by yield differential vs your selected funding currency.'
              : 'Urutkan negara dengan imbal hasil riil & carry terbaik dibanding mata uang pendanaan.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1.5">
            <span className="text-slate-500">{isEn ? 'Funding' : 'Basis'}:</span>
            <select
              value={baseRow?.code || 'US'}
              onChange={(e) => setBaseCode(e.target.value)}
              className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 font-mono"
            >
              {sortedOptions.map((c) => (
                <option key={c.code} value={c.code}>{c.code} ({c.currencyCode}) — {c.policyRatePct.toFixed(2)}%</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            <span className="text-slate-500">Max CPI:</span>
            <select
              value={maxInflation}
              onChange={(e) => setMaxInflation(Number(e.target.value))}
              className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 font-mono"
            >
              <option value={5}>≤ 5%</option>
              <option value={10}>≤ 10%</option>
              <option value={20}>≤ 20%</option>
              <option value={999}>{isEn ? 'No Limit' : 'Bebas'}</option>
            </select>
          </label>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-zinc-800">
        <table className="w-full text-xs font-mono tabular-nums text-left">
          <thead className="bg-slate-50 dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 text-slate-500 font-sans">
            <tr>
              <th className="py-2.5 px-3">{isEn ? 'Pair vs Base' : 'Pasangan vs Basis'}</th>
              <th className="py-2.5 px-3 text-right">{isEn ? 'Policy Rate' : 'Suku Bunga'}</th>
              <th className="py-2.5 px-3 text-right">{isEn ? 'Nominal Spread' : 'Carry Nominal'}</th>
              <th className="py-2.5 px-3 text-right">{isEn ? 'Real Spread' : 'Selisih Real Yield'}</th>
              <th className="py-2.5 px-3 text-right">CPI Gap</th>
              <th className="py-2.5 px-3 text-right">Debt/GDP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
            {rows.map(({ r, nomCarry, realSpread, inflGap }) => (
              <tr
                key={r.code}
                onClick={() => onSelectCountry(r.code)}
                className="hover:bg-slate-50/70 dark:hover:bg-zinc-900/50 cursor-pointer"
              >
                <td className="py-2 px-3 font-sans">
                  <div className="flex items-center gap-2">
                    <span>{r.flag}</span>
                    <span className="font-semibold text-slate-900 dark:text-white">{r.currencyCode}/{baseRow?.currencyCode}</span>
                    <span className="text-[11px] text-slate-500 truncate max-w-[130px]">{isEn ? r.nameEn : r.nameId}</span>
                  </div>
                </td>
                <td className="py-2 px-3 text-right">{r.policyRatePct.toFixed(2)}%</td>
                <td className={`py-2 px-3 text-right font-semibold ${nomCarry >= 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                  {nomCarry >= 0 ? '+' : ''}{nomCarry.toFixed(2)}%
                </td>
                <td className={`py-2 px-3 text-right font-bold ${realSpread >= 0 ? 'text-sky-600 dark:text-sky-400' : 'text-rose-500'}`}>
                  {realSpread >= 0 ? '+' : ''}{realSpread.toFixed(2)}%
                </td>
                <td className={`py-2 px-3 text-right ${inflGap <= 1 ? 'text-emerald-600' : 'text-amber-500'}`}>
                  {inflGap >= 0 ? '+' : ''}{inflGap.toFixed(1)}%
                </td>
                <td className="py-2 px-3 text-right text-slate-600 dark:text-zinc-300">{r.debtToGdpPct.toFixed(0)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

/**
 * Macro Shock & Cross-Asset Rotation Simulator
 */
export const MacroShockSimulator: React.FC<{
  snapshot: MacroCountrySnapshot;
  isEn: boolean;
}> = ({ snapshot, isEn }) => {
  const [inflShock, setInflShock] = useState<number>(0);
  const [rateShockBps, setRateShockBps] = useState<number>(0);
  const [gdpShock, setGdpShock] = useState<number>(0);

  const rateShockPct = rateShockBps / 100;
  const assets = useMemo(() => {
    const score = (v: number) => Math.max(-100, Math.min(100, Math.round(v)));
    return [
      {
        name: isEn ? 'Growth Equities / Tech' : 'Saham Growth / Teknologi',
        impact: score(gdpShock * 18 - rateShockPct * 22 - inflShock * 9),
      },
      {
        name: isEn ? 'Value / Banking Stocks' : 'Saham Value / Perbankan',
        impact: score(gdpShock * 15 + rateShockPct * 8 - inflShock * 4),
      },
      {
        name: isEn ? 'Long-Duration Bonds (10Y+)' : 'Obligasi Tenor Panjang (10Y+)',
        impact: score(-rateShockPct * 28 - inflShock * 14 - gdpShock * 8),
      },
      {
        name: isEn ? 'Short T-Bills / Cash Yield' : 'Kas / Obligasi Pendek',
        impact: score(rateShockPct * 24 - inflShock * 8),
      },
      {
        name: isEn ? 'Gold & Precious Metals' : 'Emas & Logam Mulia',
        impact: score(inflShock * 16 - rateShockPct * 16 - gdpShock * 5),
      },
      {
        name: isEn ? 'Energy & Commodities' : 'Energi & Komoditas',
        impact: score(inflShock * 22 + gdpShock * 16 - rateShockPct * 6),
      },
      {
        name: isEn ? 'Crypto / High-Beta' : 'Kripto / Aset High-Beta',
        impact: score(gdpShock * 16 - rateShockPct * 26 - inflShock * 7),
      },
      {
        name: `${snapshot.currencyCode} (${isEn ? 'Domestic FX' : 'Mata Uang'})`,
        impact: score(rateShockPct * 22 - inflShock * 12 + gdpShock * 8),
      },
    ];
  }, [inflShock, rateShockPct, gdpShock, snapshot.currencyCode, isEn]);

  return (
    <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Sliders className="w-4 h-4 text-indigo-500" />
            <span>{isEn ? `Macro Shock Simulator — ${snapshot.nameEn}` : `Simulator Guncangan Makro & Rotasi Aset — ${snapshot.nameId}`}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {isEn
              ? 'Stress-test inflation, policy rate & GDP surprises to preview directional cross-asset pressure.'
              : 'Geser skenario kejutan inflasi, suku bunga & PDB untuk melihat tekanan rotasi lintas aset.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setInflShock(0);
            setRateShockBps(0);
            setGdpShock(0);
          }}
          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-800 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-zinc-900 cursor-pointer"
        >
          Reset
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <label className="p-3 rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-1.5">
          <div className="flex justify-between font-semibold">
            <span>{isEn ? 'Inflation Surprise' : 'Kejutan Inflasi'}</span>
            <span className="font-mono text-amber-600 dark:text-amber-400">{inflShock >= 0 ? '+' : ''}{inflShock.toFixed(1)}%</span>
          </div>
          <input type="range" min={-3} max={5} step={0.5} value={inflShock} onChange={(e) => setInflShock(Number(e.target.value))} className="w-full accent-amber-500" />
        </label>
        <label className="p-3 rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-1.5">
          <div className="flex justify-between font-semibold">
            <span>{isEn ? 'Policy Rate Shock' : 'Kejutan Suku Bunga'}</span>
            <span className="font-mono text-sky-600 dark:text-sky-400">{rateShockBps >= 0 ? '+' : ''}{rateShockBps} bps</span>
          </div>
          <input type="range" min={-300} max={300} step={25} value={rateShockBps} onChange={(e) => setRateShockBps(Number(e.target.value))} className="w-full accent-sky-500" />
        </label>
        <label className="p-3 rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-1.5">
          <div className="flex justify-between font-semibold">
            <span>{isEn ? 'GDP Growth Shock' : 'Kejutan Pertumbuhan PDB'}</span>
            <span className="font-mono text-emerald-600 dark:text-emerald-400">{gdpShock >= 0 ? '+' : ''}{gdpShock.toFixed(1)}%</span>
          </div>
          <input type="range" min={-4} max={4} step={0.5} value={gdpShock} onChange={(e) => setGdpShock(Number(e.target.value))} className="w-full accent-emerald-500" />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        {assets.map((a) => {
          const isPos = a.impact > 6;
          const isNeg = a.impact < -6;
          const w = Math.min(50, Math.abs(a.impact) / 2);
          return (
            <div key={a.name} className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/50 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900 dark:text-white truncate">{a.name}</span>
                <span className={`font-mono font-bold ${isPos ? 'text-emerald-600' : isNeg ? 'text-rose-500' : 'text-slate-500'}`}>
                  {a.impact > 0 ? '+' : ''}{a.impact}
                </span>
              </div>
              <div className="relative h-2 rounded-full bg-slate-200 dark:bg-zinc-800 overflow-hidden">
                <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-400 dark:bg-zinc-600" />
                {a.impact >= 0 ? (
                  <div className="absolute top-0 bottom-0 left-1/2 bg-emerald-500 rounded-r" style={{ width: `${w}%` }} />
                ) : (
                  <div className="absolute top-0 bottom-0 bg-rose-500 rounded-l" style={{ left: `${50 - w}%`, width: `${w}%` }} />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

