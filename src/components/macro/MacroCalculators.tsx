import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  PieChart,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type { MacroCountrySnapshot } from '../../types/macro';
import {
  computeMacroAnalytics,
  computePortfolioAllocation,
  type RiskProfile,
} from '../../utils/macroAnalytics';

type CalcTab = 'purchasing' | 'allocation' | 'stress';

function fmtLocalCurrency(amount: number, symbol: string, currencyCode: string): string {
  if (!Number.isFinite(amount)) return '—';
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded);
  if (currencyCode === 'IDR') {
    if (abs >= 1e9) return `${symbol} ${(rounded / 1e9).toFixed(2)} M`;
    if (abs >= 1e6) return `${symbol} ${(rounded / 1e6).toFixed(1)} jt`;
  }
  if (abs >= 1e9) return `${symbol}${(rounded / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${symbol}${(rounded / 1e6).toFixed(2)}M`;
  return `${symbol}${rounded.toLocaleString('en-US')}`;
}

export const MacroDecisionLab: React.FC<{
  snapshot: MacroCountrySnapshot;
  onSendScenarioToAi: (prompt: string) => void;
  isEn: boolean;
}> = ({ snapshot, onSendScenarioToAi, isEn }) => {
  const m = snapshot.metrics;
  const analytics = useMemo(() => computeMacroAnalytics(snapshot), [snapshot]);

  const [tab, setTab] = useState<CalcTab>('purchasing');

  // Tab 1: Purchasing Power & CPI Simulator
  const defaultAmount = snapshot.currencyCode === 'IDR' ? 100000000 : snapshot.currencyCode === 'JPY' ? 1000000 : 10000;
  const [principal, setPrincipal] = useState<number>(defaultAmount);
  const [years, setYears] = useState<number>(10);
  const [customInf, setCustomInf] = useState<number>(m.inflationPct);
  const [expectedReturn, setExpectedReturn] = useState<number>(Number(m.bond10yPct.toFixed(1)));

  // Tab 2: Macro-Aware Portfolio Allocator
  const [riskProfile, setRiskProfile] = useState<RiskProfile>('moderate');

  // Tab 3: Stress Test Simulator
  const [rateShockBps, setRateShockBps] = useState<number>(0);
  const [infShockPct, setInfShockPct] = useState<number>(0);
  const [m2ShockPct, setM2ShockPct] = useState<number>(0);

  // Sync defaults cleanly when country changes
  useEffect(() => {
    setPrincipal(snapshot.currencyCode === 'IDR' ? 100000000 : snapshot.currencyCode === 'JPY' ? 1000000 : 10000);
    setCustomInf(Number(m.inflationPct.toFixed(2)));
    setExpectedReturn(Number(m.bond10yPct.toFixed(1)));
    setRateShockBps(0);
    setInfShockPct(0);
    setM2ShockPct(0);
  }, [snapshot.code, snapshot.currencyCode, m.inflationPct, m.bond10yPct]);

  // Purchasing power series
  const ppSeries = useMemo(() => {
    const inf = Math.max(0, customInf) / 100;
    const ret = Math.max(0, expectedReturn) / 100;
    const pts = [];
    for (let y = 0; y <= years; y++) {
      const cashReal = principal / Math.pow(1 + inf, y);
      const investNominal = principal * Math.pow(1 + ret, y);
      const investReal = investNominal / Math.pow(1 + inf, y);
      pts.push({ y, cashReal, investNominal, investReal });
    }
    return pts;
  }, [principal, years, customInf, expectedReturn]);

  const finalPt = ppSeries[ppSeries.length - 1];
  const purchasingLostPct = principal > 0 ? ((principal - finalPt.cashReal) / principal) * 100 : 0;
  const equiv2019 = m.cpiIndex > 0 ? principal * (100 / m.cpiIndex) : principal;

  // Portfolio allocation
  const allocation = useMemo(
    () => computePortfolioAllocation(snapshot, riskProfile),
    [snapshot, riskProfile],
  );
  const blendedNominal = useMemo(
    () => Number(allocation.reduce((acc, s) => acc + (s.weightPct / 100) * s.expectedNominalPct, 0).toFixed(2)),
    [allocation],
  );
  const blendedReal = Number((blendedNominal - m.inflationPct).toFixed(2));

  // Stress test impacts
  const stressImpacts = useMemo(() => {
    const rShift = rateShockBps / 100; // in %
    const estPolicy = Number((m.policyRatePct + rShift).toFixed(2));
    const estInf = Number(Math.max(0, m.inflationPct + infShockPct + m2ShockPct * 0.18 - rShift * 0.15).toFixed(2));
    const estGdp = Number((m.gdpGrowthPct - rShift * 0.35 - infShockPct * 0.22 + m2ShockPct * 0.15).toFixed(2));
    const est10y = Number(Math.max(0.2, m.bond10yPct + rShift * 0.55 + infShockPct * 0.45).toFixed(2));
    const estReal = Number((estPolicy - estInf).toFixed(2));

    const fxScore = rShift * 22 - infShockPct * 18 - m2ShockPct * 10;
    const eqScore = m2ShockPct * 14 - rShift * 18 - infShockPct * 12;
    const bondScore = -rShift * 26 - infShockPct * 20;
    const goldScore = infShockPct * 24 + m2ShockPct * 16 - rShift * 12;

    const dirLabel = (score: number) => {
      if (score >= 18) return { txt: isEn ? 'Strongly Bullish' : 'Sangat Positif', cls: 'text-emerald-600 dark:text-emerald-400' };
      if (score >= 5) return { txt: isEn ? 'Moderately Bullish' : 'Cenderung Positif', cls: 'text-emerald-600 dark:text-emerald-400' };
      if (score <= -18) return { txt: isEn ? 'Heavy Pressure' : 'Tekanan Berat', cls: 'text-rose-600 dark:text-rose-400' };
      if (score <= -5) return { txt: isEn ? 'Moderately Bearish' : 'Cenderung Tertekan', cls: 'text-rose-600 dark:text-rose-400' };
      return { txt: isEn ? 'Neutral / Mixed' : 'Netral / Campuran', cls: 'text-amber-600 dark:text-amber-400' };
    };

    return {
      estPolicy,
      estInf,
      estGdp,
      est10y,
      estReal,
      assets: [
        { name: isEn ? `Currency (${snapshot.currencyCode})` : `Mata Uang (${snapshot.currencyCode})`, ...dirLabel(fxScore) },
        { name: isEn ? 'Equities / Growth' : 'Saham / Ekuitas', ...dirLabel(eqScore) },
        { name: isEn ? '10Y Sovereign Bonds' : 'Obligasi Negara 10Y', ...dirLabel(bondScore) },
        { name: isEn ? 'Gold & Real Assets' : 'Emas & Aset Riil', ...dirLabel(goldScore) },
      ],
    };
  }, [m, rateShockBps, infShockPct, m2ShockPct, snapshot.currencyCode, isEn]);

  // SVG chart helper for purchasing power tab
  const cw = 520;
  const ch = 190;
  const cPadL = 56;
  const cPadR = 16;
  const cPadT = 16;
  const cPadB = 26;
  const cInnerW = cw - cPadL - cPadR;
  const cInnerH = ch - cPadT - cPadB;
  const maxY = Math.max(principal * 1.1, ...ppSeries.map((p) => Math.max(p.investNominal, p.investReal, p.cashReal)));
  const xOf = (idx: number) => cPadL + (idx / Math.max(1, ppSeries.length - 1)) * cInnerW;
  const yOf = (val: number) => cPadT + cInnerH - (val / Math.max(1, maxY)) * cInnerH;

  const nominalPath = ppSeries.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(p.investNominal).toFixed(1)}`).join(' ');
  const realPath = ppSeries.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(p.investReal).toFixed(1)}`).join(' ');
  const cashPath = ppSeries.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(p.cashReal).toFixed(1)}`).join(' ');

  return (
    <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
      {/* Header + Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-5 border-b border-slate-200 dark:border-zinc-800">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {isEn ? 'Macro Decision & Simulation Lab' : 'Laboratorium Simulasi & Keputusan Makro'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            {isEn
              ? `Test inflation erosion, portfolio tilts, and rate shocks using ${snapshot.nameEn}'s live metrics.`
              : `Uji erosi inflasi, simulasi portofolio, dan guncangan suku bunga menggunakan data ${snapshot.nameId}.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-zinc-900 p-1">
          {(
            [
              ['purchasing', isEn ? 'CPI & Purchasing Power' : 'Daya Beli & CPI', Calculator],
              ['allocation', isEn ? 'Asset Allocation' : 'Alokasi Aset', PieChart],
              ['stress', isEn ? 'Stress Test' : 'Stress Test', SlidersHorizontal],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Tab Body */}
      <div className="p-5">
        {tab === 'purchasing' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Inputs */}
            <div className="lg:col-span-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                  {isEn ? `Initial Amount (${snapshot.currencyCode})` : `Nilai Modal / Tabungan (${snapshot.currencyCode})`}
                </label>
                <input
                  type="number"
                  min={100}
                  value={principal}
                  onChange={(e) => setPrincipal(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600 dark:text-zinc-300">{isEn ? 'Time Horizon' : 'Jangka Waktu'}</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {years} {isEn ? 'years' : 'tahun'}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={25}
                  value={years}
                  onChange={(e) => setYears(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-600 dark:text-zinc-300">
                    {isEn ? 'Inflation (%/yr)' : 'Asumsi Inflasi (%/th)'}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={30}
                    value={customInf}
                    onChange={(e) => setCustomInf(Math.max(0, Math.min(30, Number(e.target.value) || 0)))}
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-600 dark:text-zinc-300">
                    {isEn ? 'Investment Yield (%)' : 'Return Investasi (%)'}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={40}
                    value={expectedReturn}
                    onChange={(e) => setExpectedReturn(Math.max(0, Math.min(40, Number(e.target.value) || 0)))}
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/40 p-3.5 text-xs space-y-1.5">
                <p className="text-slate-600 dark:text-zinc-300">
                  {isEn
                    ? `Historical CPI check: ${fmtLocalCurrency(principal, snapshot.currencySymbol, snapshot.currencyCode)} today buys roughly what ${fmtLocalCurrency(equiv2019, snapshot.currencySymbol, snapshot.currencyCode)} bought in 2019 (CPI ${m.cpiIndex.toFixed(1)}).`
                    : `Cek CPI historis: ${fmtLocalCurrency(principal, snapshot.currencySymbol, snapshot.currencyCode)} hari ini kira-kira setara daya beli ${fmtLocalCurrency(equiv2019, snapshot.currencySymbol, snapshot.currencyCode)} pada tahun 2019 (CPI ${m.cpiIndex.toFixed(1)}).`}
                </p>
              </div>
            </div>

            {/* Outputs & Curve */}
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-lg border border-slate-200 dark:border-zinc-800 p-3">
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {isEn ? 'Idle Cash Real Value' : 'Nilai Riil Uang Diam'}
                  </p>
                  <p className="mt-1 font-mono text-base font-bold tabular-nums text-rose-600 dark:text-rose-400">
                    {fmtLocalCurrency(finalPt.cashReal, snapshot.currencySymbol, snapshot.currencyCode)}
                  </p>
                  <p className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-zinc-400">
                    −{purchasingLostPct.toFixed(1)}% {isEn ? 'power lost' : 'daya beli hilang'}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-zinc-800 p-3">
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {isEn ? 'Invested (Real Value)' : 'Investasi (Nilai Riil)'}
                  </p>
                  <p className="mt-1 font-mono text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {fmtLocalCurrency(finalPt.investReal, snapshot.currencySymbol, snapshot.currencyCode)}
                  </p>
                  <p className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-zinc-400">
                    {isEn ? 'Net real spread' : 'Selisih riil'}: {(expectedReturn - customInf) >= 0 ? '+' : ''}
                    {(expectedReturn - customInf).toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-zinc-800 p-3">
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {isEn ? 'Invested (Nominal)' : 'Investasi (Nominal)'}
                  </p>
                  <p className="mt-1 font-mono text-base font-bold tabular-nums text-sky-600 dark:text-sky-400">
                    {fmtLocalCurrency(finalPt.investNominal, snapshot.currencySymbol, snapshot.currencyCode)}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-zinc-400">
                    {isEn ? `After ${years}y` : `Setelah ${years} th`}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600 dark:text-zinc-300">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-xs bg-sky-500" />
                    {isEn ? 'Invested Nominal' : 'Nominal Investasi'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-xs bg-emerald-500" />
                    {isEn ? 'Invested Real (CPI-Adj)' : 'Nilai Riil Investasi'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-xs bg-rose-500" />
                    {isEn ? 'Idle Cash Real' : 'Nilai Riil Kas Diam'}
                  </span>
                </div>
                <svg viewBox={`0 0 ${cw} ${ch}`} className="w-full h-auto">
                  {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
                    const v = maxY * t;
                    const y = yOf(v);
                    return (
                      <g key={i}>
                        <line
                          x1={cPadL}
                          y1={y}
                          x2={cw - cPadR}
                          y2={y}
                          stroke="currentColor"
                          className="text-slate-200 dark:text-zinc-800"
                          strokeDasharray="3 4"
                        />
                        <text x={cPadL - 6} y={y + 3.5} textAnchor="end" className="fill-slate-400 dark:fill-zinc-500 font-mono text-[9px]">
                          {fmtLocalCurrency(v, snapshot.currencySymbol, snapshot.currencyCode)}
                        </text>
                      </g>
                    );
                  })}
                  <path d={nominalPath} fill="none" stroke="#0ea5e9" strokeWidth="2.2" />
                  <path d={realPath} fill="none" stroke="#10b981" strokeWidth="2.2" />
                  <path d={cashPath} fill="none" stroke="#f43f5e" strokeWidth="2" strokeDasharray="5 3" />
                  <text x={cPadL} y={ch - 6} className="fill-slate-500 dark:fill-zinc-400 font-mono text-[10px]">
                    {isEn ? 'Now' : 'Kini'}
                  </text>
                  <text x={cw - cPadR} y={ch - 6} textAnchor="end" className="fill-slate-500 dark:fill-zinc-400 font-mono text-[10px]">
                    +{years}{isEn ? 'y' : ' th'}
                  </text>
                </svg>
              </div>
            </div>
          </div>
        )}

        {tab === 'allocation' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    ['conservative', isEn ? 'Conservative' : 'Konservatif'],
                    ['moderate', isEn ? 'Moderate' : 'Moderat'],
                    ['aggressive', isEn ? 'Aggressive' : 'Agresif'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setRiskProfile(id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                      riskProfile === id
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                        : 'border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
                <span className="text-slate-600 dark:text-zinc-300">
                  {isEn ? 'Est. Nominal' : 'Est. Nominal'}:{' '}
                  <strong className="text-slate-900 dark:text-white">{blendedNominal.toFixed(2)}%</strong>
                </span>
                <span className="text-slate-600 dark:text-zinc-300">
                  {isEn ? 'Est. Real' : 'Est. Riil'}:{' '}
                  <strong className={blendedReal >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                    {blendedReal >= 0 ? '+' : ''}
                    {blendedReal.toFixed(2)}%
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onSendScenarioToAi(
                      isEn
                        ? `Critique this ${riskProfile} macro-tilted allocation for ${snapshot.nameEn}: ${allocation.map((s) => `${s.labelEn} ${s.weightPct}%`).join(', ')}. Expected nominal return ${blendedNominal}%, inflation ${m.inflationPct}%, real policy rate ${analytics.realRatePct}%. What adjustments should I consider?`
                        : `Evaluasi alokasi profil ${riskProfile} berbasis makro untuk ${snapshot.nameId}: ${allocation.map((s) => `${s.labelId} ${s.weightPct}%`).join(', ')}. Estimasi return nominal ${blendedNominal}%, inflasi ${m.inflationPct}%, suku bunga riil ${analytics.realRatePct}%. Apa risiko dan penyesuaian yang disarankan?`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-sans font-medium cursor-pointer transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Review via AI' : 'Uji via AI'}</span>
                </button>
              </div>
            </div>

            {/* Stacked Allocation Bar */}
            <div className="h-5 w-full flex overflow-hidden rounded-lg">
              {allocation.map((s) => (
                <div
                  key={s.id}
                  style={{ width: `${s.weightPct}%`, backgroundColor: s.color }}
                  className="h-full transition-all duration-300"
                  title={`${isEn ? s.labelEn : s.labelId}: ${s.weightPct}%`}
                />
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {allocation.map((s) => (
                <div key={s.id} className="rounded-lg border border-slate-200 dark:border-zinc-800 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                      <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: s.color }} />
                      {isEn ? s.labelEn : s.labelId}
                    </span>
                    <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                      {s.weightPct}%
                    </span>
                  </div>
                  <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-zinc-400">
                    {isEn ? 'Indicative yield' : 'Indikasi return'}: ~{s.expectedNominalPct.toFixed(1)}% / {isEn ? 'yr' : 'th'}
                  </p>
                  <p className="text-[11px] leading-relaxed text-slate-600 dark:text-zinc-300">
                    {isEn ? s.rationaleEn : s.rationaleId}
                  </p>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-slate-500 dark:text-zinc-500">
              {isEn
                ? 'Educational macro-weighted illustration only — not licensed financial advice.'
                : 'Ilustrasi edukatif berbasis kondisi makro — bukan nasihat investasi berlisensi.'}
            </p>
          </div>
        )}

        {tab === 'stress' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Presets & Sliders */}
            <div className="lg:col-span-6 space-y-4">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { label: isEn ? 'Rate Cut Cycle' : 'Siklus Pangkas Bunga', r: -125, i: -0.6, m2: 2.5 },
                    { label: isEn ? 'Oil / Inflation Shock' : 'Lonjakan Inflasi / Energi', r: 100, i: 2.8, m2: -1.5 },
                    { label: isEn ? 'Liquidity Boom' : 'Ledakan Likuiditas M2', r: -75, i: 0.9, m2: 5.5 },
                    { label: isEn ? 'Reset Baseline' : 'Reset Awal', r: 0, i: 0, m2: 0 },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setRateShockBps(p.r);
                      setInfShockPct(p.i);
                      setM2ShockPct(p.m2);
                    }}
                    className="rounded-lg border border-slate-200 dark:border-zinc-800 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="space-y-3.5">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 dark:text-zinc-300">{isEn ? 'Policy Rate Shock' : 'Guncangan Suku Bunga'}</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {rateShockBps > 0 ? '+' : ''}
                      {rateShockBps} bps
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-250}
                    max={300}
                    step={25}
                    value={rateShockBps}
                    onChange={(e) => setRateShockBps(Number(e.target.value))}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 dark:text-zinc-300">{isEn ? 'Inflation Shock' : 'Guncangan Inflasi (CPI)'}</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {infShockPct > 0 ? '+' : ''}
                      {infShockPct.toFixed(1)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-2}
                    max={5}
                    step={0.1}
                    value={infShockPct}
                    onChange={(e) => setInfShockPct(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 dark:text-zinc-300">{isEn ? 'M2 Liquidity Impulse' : 'Impuls Likuiditas M2'}</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {m2ShockPct > 0 ? '+' : ''}
                      {m2ShockPct.toFixed(1)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-5}
                    max={8}
                    step={0.5}
                    value={m2ShockPct}
                    onChange={(e) => setM2ShockPct(Number(e.target.value))}
                    className="w-full accent-sky-500 cursor-pointer"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onSendScenarioToAi(
                    isEn
                      ? `Run a decision analysis for this stress-test on ${snapshot.nameEn}: Policy rate shock ${rateShockBps >= 0 ? '+' : ''}${rateShockBps} bps (to ${stressImpacts.estPolicy}%), inflation shock ${infShockPct >= 0 ? '+' : ''}${infShockPct}% (est. ${stressImpacts.estInf}%), M2 impulse ${m2ShockPct >= 0 ? '+' : ''}${m2ShockPct}%. Est GDP shifts to ${stressImpacts.estGdp}%, 10Y yield to ${stressImpacts.est10y}%. What concrete moves protect capital & cash flow?`
                      : `Analisis skenario stress test untuk ${snapshot.nameId}: guncangan suku bunga ${rateShockBps >= 0 ? '+' : ''}${rateShockBps} bps (menjadi ${stressImpacts.estPolicy}%), kejutan inflasi ${infShockPct >= 0 ? '+' : ''}${infShockPct}% (est. ${stressImpacts.estInf}%), impuls M2 ${m2ShockPct >= 0 ? '+' : ''}${m2ShockPct}%. Estimasi PDB menjadi ${stressImpacts.estGdp}% dan obligasi 10Y menjadi ${stressImpacts.est10y}%. Langkah konkret apa untuk mengamankan modal dan arus kas?`,
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isEn ? 'Analyze Scenario via AI' : 'Analisis Skenario via AI'}</span>
              </button>
            </div>

            {/* Simulated Outputs */}
            <div className="lg:col-span-6 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-lg border border-slate-200 dark:border-zinc-800 p-3">
                  <p className="text-[10px] text-slate-500 dark:text-zinc-400">{isEn ? 'Est. Policy' : 'Est. Bunga'}</p>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">{stressImpacts.estPolicy.toFixed(2)}%</p>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-zinc-800 p-3">
                  <p className="text-[10px] text-slate-500 dark:text-zinc-400">{isEn ? 'Est. CPI YoY' : 'Est. Inflasi'}</p>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-amber-600 dark:text-amber-400">{stressImpacts.estInf.toFixed(2)}%</p>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-zinc-800 p-3">
                  <p className="text-[10px] text-slate-500 dark:text-zinc-400">{isEn ? 'Est. GDP' : 'Est. PDB'}</p>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{stressImpacts.estGdp.toFixed(2)}%</p>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-zinc-800 p-3">
                  <p className="text-[10px] text-slate-500 dark:text-zinc-400">{isEn ? 'Est. 10Y' : 'Est. 10Y'}</p>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-sky-600 dark:text-sky-400">{stressImpacts.est10y.toFixed(2)}%</p>
                </div>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-zinc-800/80 rounded-lg border border-slate-200 dark:border-zinc-800">
                {stressImpacts.assets.map((row) => (
                  <div key={row.name} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                    <span className="font-medium text-slate-800 dark:text-zinc-200">{row.name}</span>
                    <span className={`font-semibold ${row.cls}`}>{row.txt}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
