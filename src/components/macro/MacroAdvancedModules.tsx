import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Calendar,
  Compass,
  Scale,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { MacroComparisonRow, MacroCountrySnapshot } from '../../types/macro';
import {
  buildDemographicProjection,
  classifyRegime,
  computeMacroAnalytics,
  getMacroCalendar,
  getRegimeMeta,
  type MacroComputedAnalytics,
} from '../../utils/macroAnalytics';

function fmtSigned(v: number, digits = 2, suffix = '%'): string {
  const s = v > 0 ? '+' : '';
  return `${s}${v.toFixed(digits)}${suffix}`;
}

// 1) Composite Macro Health Score, Taylor Rule, Yield Curve & Misery Index Strip
export const MacroIntelligenceScorecard: React.FC<{
  snapshot: MacroCountrySnapshot;
  analytics: MacroComputedAnalytics;
  isEn: boolean;
}> = ({ snapshot, analytics, isEn }) => {
  const m = snapshot.metrics;
  const regimeMeta = getRegimeMeta(analytics.regime);
  const taylorAhead = analytics.taylorGapBps >= 0;

  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3.5">
      {/* Health Score */}
      <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            {isEn ? 'Macro Health Score' : 'Skor Kesehatan Makro'}
          </span>
          <Activity className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {analytics.macroHealthScore}
          </span>
          <span className="font-mono text-xs text-slate-400 dark:text-zinc-500">/100</span>
          <span className="ml-auto rounded-md bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
            {analytics.macroHealthGrade}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${analytics.macroHealthScore}%` }}
          />
        </div>
      </div>

      {/* Economic Regime */}
      <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            {isEn ? 'Economic Regime' : 'Rezim Ekonomi'}
          </span>
          <Compass className="w-3.5 h-3.5" style={{ color: regimeMeta.color }} />
        </div>
        <p className="text-sm font-semibold leading-snug" style={{ color: regimeMeta.color }}>
          {isEn ? analytics.regimeLabelEn : analytics.regimeLabelId}
        </p>
        <p className="text-[11px] leading-snug text-slate-500 dark:text-zinc-400 line-clamp-2">
          {isEn ? analytics.regimeSummaryEn : analytics.regimeSummaryId}
        </p>
      </div>

      {/* Taylor Rule Implied Rate */}
      <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            {isEn ? 'Taylor Rule Implied' : 'Model Taylor Rule'}
          </span>
          <Scale className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {analytics.taylorRuleRatePct.toFixed(2)}%
          </span>
        </div>
        <p className={`text-[11px] font-mono tabular-nums ${taylorAhead ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
          {taylorAhead ? '+' : ''}
          {analytics.taylorGapBps} bps{' '}
          <span className="font-sans text-slate-500 dark:text-zinc-400">
            {isEn ? (taylorAhead ? 'tighter vs rule' : 'looser vs rule') : taylorAhead ? 'lebih ketat dari model' : 'lebih longgar dari model'}
          </span>
        </p>
      </div>

      {/* Term Spread (Yield Curve) */}
      <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            {isEn ? 'Curve Spread (10Y−Rate)' : 'Spread Kurva (10Y−Bunga)'}
          </span>
          <TrendingUp className={`w-3.5 h-3.5 ${analytics.isCurveInverted ? 'text-rose-500' : 'text-emerald-500'}`} />
        </div>
        <div className="flex items-baseline gap-2">
          <span
            className={`font-mono text-2xl font-bold tabular-nums ${
              analytics.isCurveInverted ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'
            }`}
          >
            {fmtSigned(analytics.termSpreadPct)}
          </span>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-zinc-400">
          {analytics.isCurveInverted
            ? isEn
              ? 'Inverted curve — slowdown watch'
              : 'Kurva terbalik — waspada perlambatan'
            : isEn
            ? `Real 10Y: ${fmtSigned(analytics.realBond10yPct)} · Carry vs US ${analytics.carryVsUs10yBps >= 0 ? '+' : ''}${analytics.carryVsUs10yBps} bps`
            : `Real 10Y: ${fmtSigned(analytics.realBond10yPct)} · vs US ${analytics.carryVsUs10yBps >= 0 ? '+' : ''}${analytics.carryVsUs10yBps} bps`}
        </p>
      </div>

      {/* Misery Index */}
      <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            {isEn ? 'Misery Index' : 'Indeks Misery'}
          </span>
          <span className="font-mono text-[10px] text-slate-400 dark:text-zinc-500">Inf + Unemp</span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {analytics.miseryIndex.toFixed(1)}
          </span>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-zinc-400">
          {isEn
            ? `${m.inflationPct.toFixed(1)}% CPI + ${m.unemploymentPct.toFixed(1)}% jobless`
            : `${m.inflationPct.toFixed(1)}% inflasi + ${m.unemploymentPct.toFixed(1)}% pengangguran`}
        </p>
      </div>
    </section>
  );
};

// 2) Global Growth vs Inflation Quadrant Scatter Map + Real Carry Bars
const FLAGSHIP_CODES = new Set(['ID', 'US', 'JP', 'CN', 'SG', 'DE', 'GB', 'IN', 'MY', 'KR', 'AU', 'BR', 'TH', 'SA']);

export const GlobalRegimeQuadrant: React.FC<{
  comparison: MacroComparisonRow[];
  selectedCode: string;
  onSelectCountry: (code: string) => void;
  isEn: boolean;
}> = ({ comparison, selectedCode, onSelectCountry, isEn }) => {
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [scope, setScope] = useState<'major' | 'all'>('major');

  const plotted = useMemo(() => {
    if (scope === 'all') return comparison;
    return comparison.filter((r) => FLAGSHIP_CODES.has(r.code) || r.code === selectedCode);
  }, [comparison, scope, selectedCode]);

  const w = 640;
  const h = 300;
  const padL = 48;
  const padR = 24;
  const padT = 24;
  const padB = 38;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const infMin = scope === 'all' ? -1 : 0;
  const infMax =
    scope === 'all'
      ? 14
      : Math.max(6.5, Math.min(20, ...plotted.map((r) => r.inflationPct + 0.6)));
  const gdpMin =
    scope === 'all'
      ? -4
      : Math.min(-0.5, Math.max(-10, ...plotted.map((r) => r.gdpGrowthPct - 0.6)));
  const gdpMax =
    scope === 'all'
      ? 10
      : Math.max(7.2, Math.min(18, ...plotted.map((r) => r.gdpGrowthPct + 0.6)));

  const xSplit = 3.0;
  const ySplit = 2.2;

  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const xOf = (inf: number) =>
    padL + ((clamp(inf, infMin, infMax) - infMin) / Math.max(1, infMax - infMin)) * innerW;
  const yOf = (gdp: number) =>
    padT + innerH - ((clamp(gdp, gdpMin, gdpMax) - gdpMin) / Math.max(1, gdpMax - gdpMin)) * innerH;

  const activeRow = useMemo(() => {
    const target = hoveredCode || selectedCode;
    return comparison.find((r) => r.code === target) || comparison[0];
  }, [comparison, hoveredCode, selectedCode]);

  const carrySorted = useMemo(
    () => [...comparison].sort((a, b) => b.realRatePct - a.realRatePct),
    [comparison],
  );
  const maxAbsCarry = Math.max(4, Math.min(25, ...carrySorted.slice(0, 12).map((r) => Math.abs(r.realRatePct))));

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Scatter Quadrant */}
      <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {isEn ? 'Global Economic Regime Quadrant' : 'Peta Kuadran Rezim Ekonomi Global'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {isEn
                ? 'Inflation (X) vs GDP Growth (Y). Click any country bubble to inspect.'
                : 'Inflasi (X) vs Pertumbuhan PDB (Y). Klik titik negara untuk berpindah.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 dark:bg-zinc-900 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setScope('major')}
                className={`px-2 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                  scope === 'major'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-800 dark:text-white'
                    : 'text-slate-600 dark:text-zinc-400'
                }`}
              >
                {isEn ? 'Major' : 'Utama'}
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`px-2 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                  scope === 'all'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-800 dark:text-white'
                    : 'text-slate-600 dark:text-zinc-400'
                }`}
              >
                {isEn ? `All (${comparison.length})` : `Semua (${comparison.length})`}
              </button>
            </div>
            {activeRow && (
              <div className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900 px-3 py-1.5 text-xs font-mono tabular-nums">
                <span className="font-sans font-semibold text-slate-900 dark:text-white mr-2">
                  {activeRow.flag} {isEn ? activeRow.nameEn : activeRow.nameId}
                </span>
                <span className="text-amber-600 dark:text-amber-400 mr-2">CPI {activeRow.inflationPct.toFixed(1)}%</span>
                <span className="text-emerald-600 dark:text-emerald-400">GDP {fmtSigned(activeRow.gdpGrowthPct, 1)}</span>
              </div>
            )}
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto min-w-[460px] select-none">
            {/* Quadrant Tints */}
            {/* Top-left: Goldilocks */}
            <rect
              x={padL}
              y={padT}
              width={Math.max(0, xOf(xSplit) - padL)}
              height={Math.max(0, yOf(ySplit) - padT)}
              fill="#10b981"
              fillOpacity="0.06"
            />
            {/* Top-right: Reflation */}
            <rect
              x={xOf(xSplit)}
              y={padT}
              width={Math.max(0, w - padR - xOf(xSplit))}
              height={Math.max(0, yOf(ySplit) - padT)}
              fill="#f59e0b"
              fillOpacity="0.07"
            />
            {/* Bottom-left: Slowdown */}
            <rect
              x={padL}
              y={yOf(ySplit)}
              width={Math.max(0, xOf(xSplit) - padL)}
              height={Math.max(0, padT + innerH - yOf(ySplit))}
              fill="#0ea5e9"
              fillOpacity="0.06"
            />
            {/* Bottom-right: Stagflation */}
            <rect
              x={xOf(xSplit)}
              y={yOf(ySplit)}
              width={Math.max(0, w - padR - xOf(xSplit))}
              height={Math.max(0, padT + innerH - yOf(ySplit))}
              fill="#f43f5e"
              fillOpacity="0.07"
            />

            {/* Split crosshairs */}
            <line
              x1={xOf(xSplit)}
              y1={padT}
              x2={xOf(xSplit)}
              y2={padT + innerH}
              stroke="currentColor"
              className="text-slate-300 dark:text-zinc-700"
              strokeDasharray="4 4"
            />
            <line
              x1={padL}
              y1={yOf(ySplit)}
              x2={w - padR}
              y2={yOf(ySplit)}
              stroke="currentColor"
              className="text-slate-300 dark:text-zinc-700"
              strokeDasharray="4 4"
            />

            {/* Quadrant labels */}
            <text x={padL + 8} y={padT + 15} className="fill-emerald-700 dark:fill-emerald-400 text-[10px] font-semibold">
              GOLDILOCKS
            </text>
            <text x={w - padR - 8} y={padT + 15} textAnchor="end" className="fill-amber-700 dark:fill-amber-400 text-[10px] font-semibold">
              {isEn ? 'REFLATION' : 'REFLASI'}
            </text>
            <text x={padL + 8} y={padT + innerH - 8} className="fill-sky-700 dark:fill-sky-400 text-[10px] font-semibold">
              {isEn ? 'DISINFLATION' : 'PERLAMBATAN'}
            </text>
            <text x={w - padR - 8} y={padT + innerH - 8} textAnchor="end" className="fill-rose-700 dark:fill-rose-400 text-[10px] font-semibold">
              STAGFLASI
            </text>

            {/* Outer border */}
            <rect
              x={padL}
              y={padT}
              width={innerW}
              height={innerH}
              fill="none"
              stroke="currentColor"
              className="text-slate-200 dark:text-zinc-800"
            />

            {/* Axis labels */}
            <text x={padL + innerW / 2} y={h - 8} textAnchor="middle" className="fill-slate-500 dark:fill-zinc-400 text-[10px]">
              {isEn ? 'Headline Inflation YoY (%)' : 'Inflasi Tahunan YoY (%)'}
            </text>
            <text
              x={14}
              y={padT + innerH / 2}
              textAnchor="middle"
              transform={`rotate(-90 14 ${padT + innerH / 2})`}
              className="fill-slate-500 dark:fill-zinc-400 text-[10px]"
            >
              {isEn ? 'GDP Growth YoY (%)' : 'Pertumbuhan PDB (%)'}
            </text>

            {/* Bubbles */}
            {plotted.map((row) => {
              const regime = classifyRegime(row.gdpGrowthPct, row.inflationPct);
              const meta = getRegimeMeta(regime);
              const cx = xOf(row.inflationPct);
              const cy = yOf(row.gdpGrowthPct);
              const isSelected = row.code === selectedCode;
              const isHovered = row.code === hoveredCode;
              const showLabel = scope === 'major' || isSelected || isHovered;
              return (
                <g
                  key={row.code}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredCode(row.code)}
                  onMouseLeave={() => setHoveredCode(null)}
                  onClick={() => onSelectCountry(row.code)}
                >
                  {(isSelected || isHovered) && (
                    <circle cx={cx} cy={cy} r={13} fill={meta.color} fillOpacity="0.22" />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 8.5 : isHovered ? 7.5 : scope === 'all' ? 3.8 : 6}
                    fill={meta.color}
                    fillOpacity={scope === 'all' && !isSelected && !isHovered ? 0.72 : 1}
                    stroke={isSelected ? '#0f172a' : '#ffffff'}
                    strokeWidth={isSelected ? 2 : scope === 'all' ? 0.75 : 1.5}
                  />
                  {showLabel && (
                    <text
                      x={cx}
                      y={cy - 10}
                      textAnchor="middle"
                      className={`font-mono text-[10px] ${
                        isSelected || isHovered
                          ? 'fill-slate-900 dark:fill-white font-bold'
                          : 'fill-slate-600 dark:fill-zinc-300 font-medium'
                      }`}
                    >
                      {row.code}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Real Policy Rate / Carry Leaderboard */}
      <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 flex flex-col gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {isEn ? 'Real Interest Rate Carry Ranking' : 'Peringkat Suku Bunga Riil (Carry)'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {isEn
              ? `Policy rate minus inflation across all ${comparison.length} economies.`
              : `Selisih suku bunga acuan dikurangi inflasi di ${comparison.length} negara.`}
          </p>
        </div>
        <div className="space-y-2 max-h-[268px] overflow-y-auto pr-1">
          {carrySorted.map((row) => {
            const isSel = row.code === selectedCode;
            const pos = row.realRatePct >= 0;
            const widthPct = Math.min(100, (Math.abs(row.realRatePct) / maxAbsCarry) * 100);
            return (
              <button
                key={row.code}
                type="button"
                onClick={() => onSelectCountry(row.code)}
                className={`w-full flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs transition-colors cursor-pointer ${
                  isSel
                    ? 'bg-emerald-50 dark:bg-emerald-950/30'
                    : 'hover:bg-slate-50 dark:hover:bg-zinc-900'
                }`}
              >
                <span className="w-28 text-left truncate text-slate-800 dark:text-zinc-200 font-medium">
                  <span className="mr-1.5" aria-hidden="true">{row.flag}</span>
                  {isEn ? row.nameEn : row.nameId}
                </span>
                <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${pos ? 'bg-emerald-500' : 'bg-rose-500'}`}
                    style={{ width: `${Math.max(4, widthPct)}%` }}
                  />
                </div>
                <span
                  className={`w-14 text-right font-mono font-semibold tabular-nums ${
                    pos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {fmtSigned(row.realRatePct)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

// 3) Side-by-Side Head-to-Head Country Comparator
type CompareSeries = 'policyRatePct' | 'inflationPct' | 'm2GrowthPct' | 'gdpGrowthPct' | 'cpiIndex';

export const CountryHeadToHeadComparator: React.FC<{
  primary: MacroCountrySnapshot;
  countries: MacroCountrySnapshot[];
  compareCode: string;
  onChangeCompareCode: (code: string) => void;
  onAskAiCompare: (peer: MacroCountrySnapshot) => void;
  isEn: boolean;
}> = ({ primary, countries, compareCode, onChangeCompareCode, onAskAiCompare, isEn }) => {
  const [series, setSeries] = useState<CompareSeries>('policyRatePct');

  const peer = useMemo(() => {
    const found = countries.find((c) => c.code === compareCode);
    if (found && found.code !== primary.code) return found;
    return countries.find((c) => c.code !== primary.code) || primary;
  }, [countries, compareCode, primary]);

  const a1 = useMemo(() => computeMacroAnalytics(primary), [primary]);
  const a2 = useMemo(() => computeMacroAnalytics(peer), [peer]);

  const chartSeriesMeta: Record<CompareSeries, { label: string; suffix: string }> = {
    policyRatePct: { label: isEn ? 'Policy Rate' : 'Suku Bunga', suffix: '%' },
    inflationPct: { label: isEn ? 'Inflation' : 'Inflasi', suffix: '%' },
    m2GrowthPct: { label: 'M2 YoY', suffix: '%' },
    gdpGrowthPct: { label: isEn ? 'GDP Growth' : 'PDB YoY', suffix: '%' },
    cpiIndex: { label: 'CPI (2019=100)', suffix: '' },
  };

  // Overlay SVG chart
  const w = 600;
  const h = 210;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const vals = [
    ...primary.history.map((pt) => pt[series]),
    ...peer.history.map((pt) => pt[series]),
  ];
  const minV = Math.min(...vals, series === 'cpiIndex' ? 98 : 0);
  const maxV = Math.max(...vals, series === 'cpiIndex' ? 110 : 4);
  const span = Math.max(1, maxV - minV);
  const yMin = minV - span * 0.1;
  const yMax = maxV + span * 0.12;
  const ySpan = Math.max(1, yMax - yMin);

  const xOf = (i: number, len: number) => padL + (len <= 1 ? innerW / 2 : (i / (len - 1)) * innerW);
  const yOf = (v: number) => padT + innerH - ((v - yMin) / ySpan) * innerH;

  const lineA = primary.history
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i, primary.history.length).toFixed(1)} ${yOf(pt[series]).toFixed(1)}`)
    .join(' ');
  const lineB = peer.history
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i, peer.history.length).toFixed(1)} ${yOf(pt[series]).toFixed(1)}`)
    .join(' ');

  const metricsRows = [
    {
      label: isEn ? 'Policy Rate' : 'Suku Bunga Acuan',
      v1: primary.metrics.policyRatePct,
      v2: peer.metrics.policyRatePct,
      fmt: (v: number) => `${v.toFixed(2)}%`,
    },
    {
      label: isEn ? 'Inflation YoY' : 'Inflasi YoY',
      v1: primary.metrics.inflationPct,
      v2: peer.metrics.inflationPct,
      fmt: (v: number) => `${v.toFixed(2)}%`,
    },
    {
      label: 'Real Interest Rate',
      v1: a1.realRatePct,
      v2: a2.realRatePct,
      fmt: (v: number) => fmtSigned(v),
    },
    {
      label: 'M2 Growth YoY',
      v1: primary.metrics.m2GrowthYoyPct,
      v2: peer.metrics.m2GrowthYoyPct,
      fmt: (v: number) => fmtSigned(v),
    },
    {
      label: isEn ? 'GDP Growth YoY' : 'Pertumbuhan PDB',
      v1: primary.metrics.gdpGrowthPct,
      v2: peer.metrics.gdpGrowthPct,
      fmt: (v: number) => fmtSigned(v),
    },
    {
      label: isEn ? '10Y Bond Yield' : 'Obligasi 10Y',
      v1: primary.metrics.bond10yPct,
      v2: peer.metrics.bond10yPct,
      fmt: (v: number) => `${v.toFixed(2)}%`,
    },
    {
      label: isEn ? 'Debt / GDP' : 'Utang / PDB',
      v1: primary.metrics.debtToGdpPct,
      v2: peer.metrics.debtToGdpPct,
      fmt: (v: number) => `${v.toFixed(1)}%`,
    },
    {
      label: isEn ? 'Median Age' : 'Usia Median',
      v1: primary.demographics.medianAge,
      v2: peer.demographics.medianAge,
      fmt: (v: number) => `${v.toFixed(1)} ${isEn ? 'y' : 'th'}`,
    },
    {
      label: isEn ? 'Working Age (15–64)' : 'Usia Produktif',
      v1: primary.demographics.workingAgePct,
      v2: peer.demographics.workingAgePct,
      fmt: (v: number) => `${v.toFixed(1)}%`,
    },
  ];

  return (
    <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {isEn ? 'Head-to-Head Country Comparator' : 'Perbandingan Langsung Antar Negara'}
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {isEn
              ? `Compare ${primary.nameEn} side by side against any peer economy.`
              : `Bandingkan ${primary.nameId} berdampingan dengan negara pembanding mana pun.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-zinc-300">
            {primary.flag} {primary.code} <span className="text-slate-400 mx-1">vs</span>
          </span>
          <select
            value={peer.code}
            onChange={(e) => onChangeCompareCode(e.target.value)}
            aria-label={isEn ? 'Compare country' : 'Negara pembanding'}
            className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          >
            {countries
              .filter((c) => c.code !== primary.code)
              .map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {isEn ? c.nameEn : c.nameId} ({c.currencyCode})
                </option>
              ))}
          </select>
          <button
            type="button"
            onClick={() => onAskAiCompare(peer)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isEn ? 'AI Compare' : 'Analisis AI'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Overlay Trend Chart */}
        <div className="lg:col-span-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-zinc-200">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                {primary.flag} {isEn ? primary.nameEn : primary.nameId}
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-zinc-200">
                <span className="h-2.5 w-2.5 rounded-xs bg-sky-500" />
                {peer.flag} {isEn ? peer.nameEn : peer.nameId}
              </span>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-zinc-900 p-0.5">
              {(Object.keys(chartSeriesMeta) as CompareSeries[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSeries(k)}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                    series === k
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-800 dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white'
                  }`}
                >
                  {chartSeriesMeta[k].label}
                </button>
              ))}
            </div>
          </div>

          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto">
            {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
              const v = yMin + ySpan * t;
              const y = yOf(v);
              return (
                <g key={i}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={w - padR}
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-zinc-800"
                    strokeDasharray="3 4"
                  />
                  <text
                    x={padL - 6}
                    y={y + 3.5}
                    textAnchor="end"
                    className="fill-slate-400 dark:fill-zinc-500 font-mono text-[10px] tabular-nums"
                  >
                    {v.toFixed(series === 'cpiIndex' ? 0 : 1)}
                    {chartSeriesMeta[series].suffix}
                  </text>
                </g>
              );
            })}
            <path d={lineA} fill="none" stroke="#10b981" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <path d={lineB} fill="none" stroke="#0ea5e9" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="5 3" />
            {primary.history.map((pt, i) => (
              <text
                key={pt.year}
                x={xOf(i, primary.history.length)}
                y={h - 8}
                textAnchor="middle"
                className="fill-slate-500 dark:fill-zinc-400 font-mono text-[10px]"
              >
                {pt.year}
              </text>
            ))}
          </svg>
        </div>

        {/* Delta Table */}
        <div className="lg:col-span-6 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-zinc-800 text-[11px] text-slate-500 dark:text-zinc-400">
                <th className="py-2 pr-2 font-medium">{isEn ? 'Indicator' : 'Indikator'}</th>
                <th className="py-2 px-2 text-right font-medium text-emerald-700 dark:text-emerald-400">
                  {primary.flag} {primary.code}
                </th>
                <th className="py-2 px-2 text-right font-medium text-sky-700 dark:text-sky-400">
                  {peer.flag} {peer.code}
                </th>
                <th className="py-2 pl-2 text-right font-medium">{isEn ? 'Gap' : 'Selisih'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
              {metricsRows.map((r) => {
                const diff = r.v1 - r.v2;
                return (
                  <tr key={r.label}>
                    <td className="py-2 pr-2 text-slate-600 dark:text-zinc-300">{r.label}</td>
                    <td className="py-2 px-2 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {r.fmt(r.v1)}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-zinc-300">
                      {r.fmt(r.v2)}
                    </td>
                    <td className="py-2 pl-2 text-right font-mono tabular-nums text-slate-500 dark:text-zinc-400">
                      {diff > 0 ? '+' : ''}
                      {diff.toFixed(r.label.includes('Age') || r.label.includes('Usia') || r.label.includes('Debt') || r.label.includes('Utang') || r.label.includes('Working') || r.label.includes('Produktif') ? 1 : 2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

// 4) Demographic Projection (2025–2050)
export const DemographicProjectionPanel: React.FC<{
  snapshot: MacroCountrySnapshot;
  analytics: MacroComputedAnalytics;
  isEn: boolean;
}> = ({ snapshot, analytics, isEn }) => {
  const projection = useMemo(() => buildDemographicProjection(snapshot), [snapshot]);
  const first = projection[0];
  const last = projection[projection.length - 1];

  return (
    <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {isEn ? 'Long-Horizon Demographic Projection (2025–2050)' : 'Proyeksi Struktur Demografi (2025–2050)'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            {isEn
              ? 'Illustrative cohort drift calibrated from current fertility & population growth.'
              : 'Simulasi pergeseran struktur umur dari tingkat fertilitas dan pertumbuhan penduduk saat ini.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
          <span className="text-slate-600 dark:text-zinc-300">
            {isEn ? 'Aging' : 'Status'}:{' '}
            <strong className="font-sans text-slate-900 dark:text-white">
              {isEn ? analytics.agingPressureLabelEn : analytics.agingPressureLabelId}
            </strong>
          </span>
          <span className="text-emerald-600 dark:text-emerald-400">
            {analytics.estimatedDividendYearsLeft > 0
              ? isEn
                ? `~${analytics.estimatedDividendYearsLeft}y dividend left`
                : `~${analytics.estimatedDividendYearsLeft} th sisa bonus`
              : isEn
              ? 'Post-dividend phase'
              : 'Fase pasca-bonus'}
          </span>
        </div>
      </div>

      {/* Stacked Bars by 5-year horizon */}
      <div className="grid grid-cols-6 gap-2.5 items-end pt-2">
        {projection.map((p) => (
          <div key={p.year} className="space-y-2 text-center">
            <div className="h-32 w-full flex flex-col justify-end overflow-hidden rounded-md bg-slate-100 dark:bg-zinc-900">
              <div
                className="w-full bg-rose-400 dark:bg-rose-500/80 transition-all duration-300"
                style={{ height: `${p.elderlyPct}%` }}
                title={`65+: ${p.elderlyPct}%`}
              />
              <div
                className="w-full bg-emerald-500 dark:bg-emerald-500/90 transition-all duration-300"
                style={{ height: `${p.workingAgePct}%` }}
                title={`15–64: ${p.workingAgePct}%`}
              />
              <div
                className="w-full bg-sky-500 dark:bg-sky-500/85 transition-all duration-300"
                style={{ height: `${p.youthPct}%` }}
                title={`0–14: ${p.youthPct}%`}
              />
            </div>
            <div>
              <p className="font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-white">{p.year}</p>
              <p className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-zinc-400">{p.populationM.toFixed(0)}M</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-zinc-800/80 pt-3 text-[11px] text-slate-500 dark:text-zinc-400">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-sky-500" />
            {isEn ? `Youth 0–14 (${first.youthPct}% → ${last.youthPct}%)` : `Muda 0–14 (${first.youthPct}% → ${last.youthPct}%)`}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
            {isEn ? `Working 15–64 (${first.workingAgePct}% → ${last.workingAgePct}%)` : `Produktif 15–64 (${first.workingAgePct}% → ${last.workingAgePct}%)`}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-rose-400" />
            {isEn ? `Elderly 65+ (${first.elderlyPct}% → ${last.elderlyPct}%)` : `Lansia 65+ (${first.elderlyPct}% → ${last.elderlyPct}%)`}
          </span>
        </div>
        <span className="font-mono tabular-nums">
          {isEn ? 'Dependency' : 'Ketergantungan'}: {first.dependencyRatio.toFixed(0)} → {last.dependencyRatio.toFixed(0)}
        </span>
      </div>
    </div>
  );
};

// 5) Policy Release Radar & Watchlist
export const MacroPolicyWatchlist: React.FC<{
  snapshot: MacroCountrySnapshot;
  isEn: boolean;
}> = ({ snapshot, isEn }) => {
  const items = useMemo(() => getMacroCalendar(snapshot), [snapshot]);

  return (
    <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {isEn ? `Key Policy & Data Watchlist — ${snapshot.nameEn}` : `Radar Rilis Kebijakan & Data Utama — ${snapshot.nameId}`}
          </h2>
        </div>
        <span className="text-[11px] text-slate-500 dark:text-zinc-400">
          {isEn ? 'Recurring macro catalysts to monitor' : 'Katalis makro berkala yang perlu dipantau'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {items.map((item) => (
          <div
            key={item.id}
            className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50/40 dark:bg-zinc-900/30 p-4 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {isEn ? item.eventEn : item.eventId}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  {item.institution} · {isEn ? item.cadenceEn : item.cadenceId}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                  item.impact === 'High'
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400'
                    : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400'
                }`}
              >
                {item.impact === 'High' ? (isEn ? 'High Impact' : 'Dampak Tinggi') : isEn ? 'Medium' : 'Menengah'}
              </span>
            </div>
            <p className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
              {isEn ? item.watchMetricEn : item.watchMetricId}
            </p>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
              {isEn ? item.hawkishCueEn : item.hawkishCueId}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
};
