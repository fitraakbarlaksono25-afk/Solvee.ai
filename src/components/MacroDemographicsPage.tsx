import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpDown,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Globe,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  TrendingUp,
} from 'lucide-react';
import {
  ALL_MACRO_COUNTRIES,
  BASELINE_MACRO_COUNTRIES,
  MACRO_AI_ENGINE_NAME,
  MACRO_AI_ENGINE_SUBTITLE,
  WORLD_REGION_BY_CODE,
  buildComparisonRows,
  getBaselineCountry,
} from '../data/macroCountries';
import type {
  MacroAiMessage,
  MacroComparisonRow,
  MacroCountrySnapshot,
  MacroHistoricalPoint,
} from '../types/macro';
import {
  buildComparisonCsv,
  buildCountryCsv,
  buildExecutiveBrief,
  computeMacroAnalytics,
  triggerTextDownload,
  type MacroAiPersona,
} from '../utils/macroAnalytics';
import { useWorkspaceSettings } from '../utils/i18n';
import {
  CountryHeadToHeadComparator,
  DemographicProjectionPanel,
  GlobalRegimeQuadrant,
  MacroIntelligenceScorecard,
  MacroPolicyWatchlist,
} from './macro/MacroAdvancedModules';
import { MacroDecisionLab } from './macro/MacroCalculators';
import {
  FxCarryScreenerMatrix,
  GlobalMacroLeaderboard,
  MacroAssetPlaybookPanel,
  MacroShockSimulator,
  RecessionStagflationRadar,
  RegionalMacroSummaryPanel,
} from './macro/MacroGlobalExtraModules';

type ChartSeriesTab = 'rates' | 'm2' | 'growth' | 'cpi';
type CompareSortKey =
  | 'policyRatePct'
  | 'inflationPct'
  | 'realRatePct'
  | 'm2GrowthYoyPct'
  | 'gdpGrowthPct'
  | 'unemploymentPct'
  | 'bond10yPct'
  | 'debtToGdpPct'
  | 'medianAge';

function formatCompactPop(n: number): string {
  if (!Number.isFinite(n)) return '—';
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)}K`;
  return String(Math.round(n));
}

function formatCompactUsdB(billions: number): string {
  if (!Number.isFinite(billions)) return '—';
  if (billions >= 1000) return `$${(billions / 1000).toFixed(2)}T`;
  return `$${Math.round(billions)}B`;
}

function formatSigned(v: number, digits = 2, suffix = '%'): string {
  if (!Number.isFinite(v)) return '—';
  const sign = v > 0 ? '+' : '';
  return `${sign}${v.toFixed(digits)}${suffix}`;
}

function stanceLabel(stance: 'dovish' | 'neutral' | 'hawkish', isEn: boolean): string {
  if (stance === 'dovish') return isEn ? 'Dovish / Easing' : 'Dovish / Ekspansif';
  if (stance === 'hawkish') return isEn ? 'Hawkish / Tight' : 'Hawkish / Ketat';
  return isEn ? 'Neutral / Hold' : 'Netral / Tahan';
}

function stanceTextClass(stance: 'dovish' | 'neutral' | 'hawkish'): string {
  if (stance === 'dovish') return 'text-emerald-600 dark:text-emerald-400';
  if (stance === 'hawkish') return 'text-rose-600 dark:text-rose-400';
  return 'text-amber-600 dark:text-amber-400';
}

// Safe inline markdown renderer (bold only — zero dangerouslySetInnerHTML)
function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const SafeAiMessageBody: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-slate-700 dark:text-zinc-300">
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return <div key={i} className="h-1" />;
        if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
          const clean = line.replace(/^#{1,3}\s+/, '');
          return (
            <h4 key={i} className="pt-1.5 font-display text-sm font-semibold text-slate-900 dark:text-white">
              {renderInlineBold(clean)}
            </h4>
          );
        }
        if (/^[-*•]\s+/.test(line)) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-400 dark:bg-zinc-500" aria-hidden="true" />
              <p className="flex-1">{renderInlineBold(line.replace(/^[-*•]\s+/, ''))}</p>
            </div>
          );
        }
        if (/^\d+[.)]\s+/.test(line)) {
          const m = line.match(/^(\d+[.)])\s+(.*)$/);
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="font-mono text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400 pt-0.5 shrink-0">
                {m?.[1]}
              </span>
              <p className="flex-1">{renderInlineBold(m?.[2] || line)}</p>
            </div>
          );
        }
        return <p key={i}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
};

// Lightweight crisp inline sparkline
const MiniSpark: React.FC<{ values: number[]; color?: string }> = ({ values, color = '#10b981' }) => {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1e-6, max - min);
  const w = 68;
  const h = 22;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - 3 - ((v - min) / span) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0" aria-hidden="true">
      <polyline fill="none" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" points={pts} />
    </svg>
  );
};

// Interactive multi-series SVG historical chart with hover inspection
const MacroTrendChart: React.FC<{
  history: MacroHistoricalPoint[];
  tab: ChartSeriesTab;
  isEn: boolean;
}> = ({ history, tab, isEn }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const w = 720;
  const h = 264;
  const padL = 48;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const seriesConfig = useMemo(() => {
    if (tab === 'rates') {
      return [
        { key: 'policyRatePct' as const, label: isEn ? 'Policy Rate' : 'Suku Bunga', color: '#10b981' },
        { key: 'inflationPct' as const, label: isEn ? 'Inflation YoY' : 'Inflasi YoY', color: '#f59e0b' },
      ];
    }
    if (tab === 'm2') {
      return [{ key: 'm2GrowthPct' as const, label: isEn ? 'M2 Growth YoY' : 'Pertumbuhan M2 YoY', color: '#0ea5e9' }];
    }
    if (tab === 'growth') {
      return [
        { key: 'gdpGrowthPct' as const, label: isEn ? 'GDP Growth YoY' : 'Pertumbuhan PDB', color: '#10b981' },
        { key: 'unemploymentPct' as const, label: isEn ? 'Unemployment' : 'Pengangguran', color: '#f43f5e' },
      ];
    }
    return [{ key: 'cpiIndex' as const, label: isEn ? 'CPI Index (2019=100)' : 'Indeks CPI (2019=100)', color: '#d97706' }];
  }, [tab, isEn]);

  const allVals = history.flatMap((pt) => seriesConfig.map((s) => pt[s.key]));
  const rawMin = Math.min(...allVals, tab === 'cpi' ? 98 : 0);
  const rawMax = Math.max(...allVals, tab === 'cpi' ? 110 : 4);
  const span = Math.max(1, rawMax - rawMin);
  const yMin = rawMin - span * 0.1;
  const yMax = rawMax + span * 0.14;
  const ySpan = Math.max(1, yMax - yMin);

  const xOf = (i: number) => padL + (history.length <= 1 ? innerW / 2 : (i / (history.length - 1)) * innerW);
  const yOf = (v: number) => padT + innerH - ((v - yMin) / ySpan) * innerH;

  const yTicks = 4;
  const gridLevels = Array.from({ length: yTicks + 1 }, (_, i) => yMin + (ySpan / yTicks) * i);
  const activeIdx = hoverIdx !== null && history[hoverIdx] ? hoverIdx : history.length - 1;
  const activePt = history[activeIdx];

  return (
    <div className="space-y-3">
      {/* Legend + Active Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          {seriesConfig.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5 text-slate-600 dark:text-zinc-300">
              <span className="h-2 w-2 rounded-xs" style={{ backgroundColor: s.color }} aria-hidden="true" />
              <span>{s.label}</span>
            </span>
          ))}
        </div>
        {activePt && (
          <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-[11px] text-slate-600 dark:text-zinc-300">
            <span className="font-semibold text-slate-900 dark:text-white">{activePt.year}</span>
            {seriesConfig.map((s) => (
              <span key={s.key} style={{ color: s.color }}>
                {s.label}: {activePt[s.key].toFixed(tab === 'cpi' ? 1 : 2)}
                {tab === 'cpi' ? '' : '%'}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="w-full h-auto min-w-[460px] select-none"
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Horizontal gridlines */}
          {gridLevels.map((val, i) => {
            const y = yOf(val);
            return (
              <g key={i}>
                <line
                  x1={padL}
                  y1={y}
                  x2={w - padR}
                  y2={y}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-zinc-800"
                  strokeDasharray={Math.abs(val) < 0.05 ? undefined : '3 4'}
                  strokeWidth="1"
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-zinc-500 font-mono text-[10px] tabular-nums"
                >
                  {val.toFixed(tab === 'cpi' ? 0 : 1)}
                  {tab === 'cpi' ? '' : '%'}
                </text>
              </g>
            );
          })}

          {/* Zero baseline highlight when series goes negative */}
          {yMin < 0 && yMax > 0 && (
            <line
              x1={padL}
              y1={yOf(0)}
              x2={w - padR}
              y2={yOf(0)}
              stroke="currentColor"
              className="text-slate-400 dark:text-zinc-600"
              strokeWidth="1.1"
            />
          )}

          {/* Bars for M2 tab or Lines/Area for others */}
          {tab === 'm2'
            ? history.map((pt, i) => {
                const barW = Math.min(44, innerW / Math.max(1, history.length) - 18);
                const x = xOf(i) - barW / 2;
                const y0 = yOf(0);
                const yVal = yOf(pt.m2GrowthPct);
                const top = Math.min(y0, yVal);
                const bh = Math.max(2, Math.abs(y0 - yVal));
                const isPos = pt.m2GrowthPct >= 0;
                const isActive = i === activeIdx;
                return (
                  <rect
                    key={pt.year}
                    x={x}
                    y={top}
                    width={barW}
                    height={bh}
                    rx="3"
                    fill={isPos ? '#0ea5e9' : '#f43f5e'}
                    fillOpacity={isActive ? 0.95 : 0.72}
                  />
                );
              })
            : seriesConfig.map((s) => {
                const dLine = history
                  .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(pt[s.key]).toFixed(1)}`)
                  .join(' ');
                const dArea = `${dLine} L ${xOf(history.length - 1).toFixed(1)} ${(padT + innerH).toFixed(1)} L ${xOf(0).toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;
                return (
                  <g key={s.key}>
                    <path d={dArea} fill={s.color} fillOpacity="0.09" />
                    <path d={dLine} fill="none" stroke={s.color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                  </g>
                );
              })}

          {/* Active vertical crosshair */}
          {activePt && (
            <line
              x1={xOf(activeIdx)}
              y1={padT}
              x2={xOf(activeIdx)}
              y2={padT + innerH}
              stroke="currentColor"
              className="text-slate-300 dark:text-zinc-700"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          )}

          {/* Data dots */}
          {seriesConfig.map((s) =>
            history.map((pt, i) => (
              <circle
                key={`${s.key}-${pt.year}`}
                cx={xOf(i)}
                cy={yOf(pt[s.key])}
                r={i === activeIdx ? 4.8 : 3}
                fill={s.color}
                stroke="var(--color-white, #fff)"
                strokeWidth="1.5"
              />
            )),
          )}

          {/* Year labels */}
          {history.map((pt, i) => (
            <text
              key={`lbl-${pt.year}`}
              x={xOf(i)}
              y={h - 10}
              textAnchor="middle"
              className={`font-mono text-[11px] tabular-nums ${
                i === activeIdx ? 'fill-slate-900 dark:fill-white font-semibold' : 'fill-slate-500 dark:fill-zinc-400'
              }`}
            >
              {pt.year}
            </text>
          ))}

          {/* Invisible hover columns */}
          {history.map((pt, i) => {
            const colW = innerW / Math.max(1, history.length - 1);
            return (
              <rect
                key={`hit-${pt.year}`}
                x={Math.max(padL, xOf(i) - colW / 2)}
                y={padT}
                width={colW}
                height={innerH + padB}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoverIdx(i)}
                onClick={() => setHoverIdx(i)}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
};

// Semi-circular monetary policy gauge
const PolicyGauge: React.FC<{ score: number; stance: 'dovish' | 'neutral' | 'hawkish'; isEn: boolean }> = ({
  score,
  stance,
  isEn,
}) => {
  const clamped = Math.max(-100, Math.min(100, score));
  const angleDeg = (clamped / 100) * 80; // -80 to +80 deg
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const cx = 120;
  const cy = 104;
  const r = 74;
  const nx = cx + Math.cos(rad) * (r - 12);
  const ny = cy + Math.sin(rad) * (r - 12);

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 240 124" className="w-full max-w-[230px]" aria-label="Monetary policy stance gauge">
        {/* Dovish arc */}
        <path
          d="M 46 104 A 74 74 0 0 1 95 34"
          fill="none"
          stroke="#10b981"
          strokeWidth="12"
          strokeLinecap="round"
          strokeOpacity="0.85"
        />
        {/* Neutral arc */}
        <path
          d="M 98 33 A 74 74 0 0 1 142 33"
          fill="none"
          stroke="#f59e0b"
          strokeWidth="12"
          strokeLinecap="round"
          strokeOpacity="0.85"
        />
        {/* Hawkish arc */}
        <path
          d="M 145 34 A 74 74 0 0 1 194 104"
          fill="none"
          stroke="#f43f5e"
          strokeWidth="12"
          strokeLinecap="round"
          strokeOpacity="0.85"
        />
        {/* Needle */}
        <line
          x1={cx}
          y1={cy}
          x2={nx}
          y2={ny}
          stroke="currentColor"
          className="text-slate-900 dark:text-white transition-all duration-300"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx={cx} cy={cy} r="5.5" fill="currentColor" className="text-slate-900 dark:text-white" />
        <text x="36" y="120" className="fill-slate-500 dark:fill-zinc-400 text-[10px]">
          Dovish
        </text>
        <text x="120" y="16" textAnchor="middle" className="fill-slate-500 dark:fill-zinc-400 text-[10px]">
          {isEn ? 'Neutral' : 'Netral'}
        </text>
        <text x="204" y="120" textAnchor="end" className="fill-slate-500 dark:fill-zinc-400 text-[10px]">
          Hawkish
        </text>
      </svg>
      <p className={`text-sm font-semibold ${stanceTextClass(stance)}`}>{stanceLabel(stance, isEn)}</p>
    </div>
  );
};

// Sector distribution donut chart
const SectorDonut: React.FC<{
  sectors: MacroCountrySnapshot['demographics']['laborSectors'];
  isEn: boolean;
}> = ({ sectors, isEn }) => {
  const colors = ['#10b981', '#0ea5e9', '#f59e0b'];
  const r = 52;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
          <circle
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke="currentColor"
            className="text-slate-100 dark:text-zinc-800"
            strokeWidth="16"
          />
          {sectors.map((sec, idx) => {
            const seg = (sec.sharePct / 100) * circ;
            const dashOffset = -offset;
            offset += seg;
            return (
              <circle
                key={sec.sector}
                cx="70"
                cy="70"
                r={r}
                fill="none"
                stroke={colors[idx % colors.length]}
                strokeWidth="16"
                strokeDasharray={`${Math.max(0, seg - 1.5)} ${circ}`}
                strokeDashoffset={dashOffset}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">100%</span>
          <span className="text-[11px] text-slate-500 dark:text-zinc-400">{isEn ? 'Workforce' : 'Tenaga Kerja'}</span>
        </div>
      </div>

      <div className="w-full space-y-3">
        {sectors.map((sec, idx) => (
          <div key={sec.sector} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-2 text-slate-700 dark:text-zinc-200">
                <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: colors[idx % colors.length] }} />
                {isEn ? sec.labelEn : sec.labelId}
              </span>
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {sec.sharePct.toFixed(1)}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, sec.sharePct)}%`, backgroundColor: colors[idx % colors.length] }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface MacroDemographicsPageProps {
  onRequestManualRefresh?: (isManual: boolean) => Promise<Record<string, string> | null>;
}

export const MacroDemographicsPage: React.FC<MacroDemographicsPageProps> = ({
  onRequestManualRefresh,
}) => {
  const { language } = useWorkspaceSettings();
  const isEn = language === 'en';

  const [selectedCode, setSelectedCode] = useState<string>('ID');
  const [countrySearch, setCountrySearch] = useState<string>('');
  const [snapshot, setSnapshot] = useState<MacroCountrySnapshot>(() => getBaselineCountry('ID'));
  const [comparison, setComparison] = useState<MacroComparisonRow[]>(() => buildComparisonRows(ALL_MACRO_COUNTRIES));
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [chartTab, setChartTab] = useState<ChartSeriesTab>('rates');
  const [sortKey, setSortKey] = useState<CompareSortKey>('gdpGrowthPct');
  const [sortDesc, setSortDesc] = useState<boolean>(true);
  const [showAllPicker, setShowAllPicker] = useState<boolean>(false);
  const [matrixSearch, setMatrixSearch] = useState<string>('');
  const [matrixExpanded, setMatrixExpanded] = useState<boolean>(false);

  // AI Advisor Chat state
  const [messages, setMessages] = useState<MacroAiMessage[]>([]);
  const [chatInput, setChatInput] = useState<string>('');
  const [isAiThinking, setIsAiThinking] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [briefCopied, setBriefCopied] = useState<boolean>(false);
  const [aiPersona, setAiPersona] = useState<MacroAiPersona>('investor');
  const [compareCode, setCompareCode] = useState<string>('US');
  const [attachCompareToAi, setAttachCompareToAi] = useState<boolean>(false);
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [showExtendedCols, setShowExtendedCols] = useState<boolean>(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const chatSectionRef = useRef<HTMLElement | null>(null);

  const loadCountry = useCallback(async (code: string, force = false, isManual = false) => {
    let extraHeaders: Record<string, string> = {};
    if (isManual && onRequestManualRefresh) {
      const hdrs = await onRequestManualRefresh(true);
      if (!hdrs) return;
      extraHeaders = hdrs;
    }
    setLoadError(null);
    if (force) setIsRefreshing(true);
    else setIsLoading(true);
    try {
      const resp = await fetch(`/api/macro/country/${encodeURIComponent(code)}${force ? '?refresh=1' : ''}`, {
        headers: extraHeaders,
      });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const json = (await resp.json()) as {
        snapshot?: MacroCountrySnapshot;
        comparison?: MacroComparisonRow[];
      };
      if (json.snapshot) {
        setSnapshot(json.snapshot);
      }
      if (Array.isArray(json.comparison) && json.comparison.length > 0) {
        setComparison(json.comparison);
      }
    } catch {
      // Keep baseline snapshot smoothly without empty screen
      setSnapshot(getBaselineCountry(code));
      setLoadError(
        isEn
          ? 'Live public feed temporarily busy — displaying latest verified benchmark snapshot.'
          : 'Koneksi data publik sedang sibuk — menampilkan tolok ukur terverifikasi terbaru.',
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [isEn, onRequestManualRefresh]);

  useEffect(() => {
    setSnapshot(getBaselineCountry(selectedCode));
    void loadCountry(selectedCode, false, false);
  }, [selectedCode, loadCountry]);

  const m = snapshot.metrics;
  const d = snapshot.demographics;
  const realRate = Number((m.policyRatePct - m.inflationPct).toFixed(2));
  const infGap = Number((m.inflationPct - m.inflationTargetPct).toFixed(2));
  const maxPyramidPct = useMemo(
    () => Math.max(10, ...d.agePyramid.flatMap((r) => [r.malePct, r.femalePct])),
    [d.agePyramid],
  );

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) {
      if (showAllPicker) return ALL_MACRO_COUNTRIES;
      const base = [...BASELINE_MACRO_COUNTRIES];
      if (!base.some((c) => c.code === snapshot.code)) {
        const active = ALL_MACRO_COUNTRIES.find((c) => c.code === snapshot.code);
        if (active) base.unshift(active);
      }
      return base;
    }
    return ALL_MACRO_COUNTRIES.filter(
      (c) =>
        c.nameId.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.iso3.toLowerCase().includes(q) ||
        c.currencyCode.toLowerCase().includes(q) ||
        c.regionId.toLowerCase().includes(q) ||
        c.regionEn.toLowerCase().includes(q),
    );
  }, [countrySearch, showAllPicker, snapshot.code]);

  const sortedPickerOptions = useMemo(
    () =>
      [...ALL_MACRO_COUNTRIES].sort((a, b) =>
        (isEn ? a.nameEn : a.nameId).localeCompare(isEn ? b.nameEn : b.nameId),
      ),
    [isEn],
  );

  const analytics = useMemo(() => computeMacroAnalytics(snapshot), [snapshot]);

  const effectiveCompareCode = useMemo(() => {
    if (compareCode && compareCode !== snapshot.code) return compareCode;
    return ALL_MACRO_COUNTRIES.find((c) => c.code !== snapshot.code)?.code || 'US';
  }, [compareCode, snapshot.code]);

  const sortedComparison = useMemo(() => {
    const mq = matrixSearch.trim().toLowerCase();
    const rows = comparison.filter((r) => {
      if (regionFilter !== 'ALL' && WORLD_REGION_BY_CODE[r.code] !== regionFilter) return false;
      if (!mq) return true;
      return (
        r.nameId.toLowerCase().includes(mq) ||
        r.nameEn.toLowerCase().includes(mq) ||
        r.code.toLowerCase().includes(mq) ||
        r.iso3.toLowerCase().includes(mq) ||
        r.currencyCode.toLowerCase().includes(mq)
      );
    });
    rows.sort((a, b) => {
      const diff = a[sortKey] - b[sortKey];
      return sortDesc ? -diff : diff;
    });
    return rows;
  }, [comparison, sortKey, sortDesc, regionFilter, matrixSearch]);

  const displayedComparison = useMemo(() => {
    if (matrixExpanded || matrixSearch.trim().length > 0 || regionFilter !== 'ALL') {
      return sortedComparison;
    }
    return sortedComparison.slice(0, 50);
  }, [sortedComparison, matrixExpanded, matrixSearch, regionFilter]);

  const handleSort = (key: CompareSortKey) => {
    if (sortKey === key) setSortDesc((v) => !v);
    else {
      setSortKey(key);
      setSortDesc(true);
    }
  };

  const quickPrompts = useMemo(() => {
    const name = isEn ? snapshot.nameEn : snapshot.nameId;
    return isEn
      ? [
          `Given ${name}'s ${realRate >= 0 ? '+' : ''}${realRate}% real rate and ${m.m2GrowthYoyPct}% M2 growth, how should I balance cash, bonds, equities, and gold?`,
          `How do inflation (${m.inflationPct}%) and CPI (${m.cpiIndex}) affect business pricing and operating costs next year?`,
          `What sectors benefit most from ${name}'s demographics (median age ${d.medianAge}, working age ${d.workingAgePct}%) over the next 10 years?`,
          `Compare ${name}'s currency & debt risk (${m.debtToGdpPct}% Debt/GDP) against the United States.`,
        ]
      : [
          `Dengan real rate ${name} sebesar ${formatSigned(realRate)} dan M2 ${formatSigned(m.m2GrowthYoyPct)}, bagaimana strategi alokasi kas, obligasi, saham, dan emas?`,
          `Apa dampak tren inflasi (${m.inflationPct}%) dan indeks CPI (${m.cpiIndex}) terhadap daya beli dan biaya bisnis tahun depan?`,
          `Sektor bisnis & investasi apa yang paling diuntungkan oleh demografi ${name} (usia median ${d.medianAge} th, usia produktif ${d.workingAgePct}%)?`,
          `Bandingkan risiko nilai tukar ${snapshot.currencyCode} dan rasio utang/PDB (${m.debtToGdpPct}%) terhadap Amerika Serikat.`,
        ];
  }, [snapshot, m, d, realRate, isEn]);

  const sendAdvisorMessage = async (textOverride?: string, compareOverride?: string) => {
    const prompt = (textOverride ?? chatInput).trim();
    if (!prompt || isAiThinking) return;

    const userMsg: MacroAiMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: prompt,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setChatInput('');
    setIsAiThinking(true);

    const peerCode = compareOverride ?? (attachCompareToAi ? effectiveCompareCode : '');

    try {
      const resp = await fetch('/api/macro/ai-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          countryCode: snapshot.code,
          compareCode: peerCode && peerCode !== snapshot.code ? peerCode : undefined,
          persona: aiPersona,
          lang: isEn ? 'en' : 'id',
          message: prompt,
          history: messages.slice(-6).map((x) => ({ role: x.role, content: x.content })),
        }),
      });
      const json = (await resp.json()) as { reply?: string; error?: string; engineName?: string; createdAt?: string };
      if (!resp.ok || !json.reply) {
        throw new Error(json.error || (isEn ? 'Failed to generate synthesis.' : 'Gagal menyusun analisis.'));
      }
      const aiMsg: MacroAiMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: json.reply,
        engineLabel: json.engineName || MACRO_AI_ENGINE_NAME,
        createdAt: json.createdAt || new Date().toISOString(),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content:
            err instanceof Error
              ? err.message
              : isEn
              ? 'Unable to reach synthesis server right now. Please try again.'
              : 'Layanan analisis sedang sibuk. Silakan coba kirim ulang.',
          engineLabel: MACRO_AI_ENGINE_NAME,
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsAiThinking(false);
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
    }
  };

  const handleCopy = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1600);
  };

  const handleCopyBrief = () => {
    const brief = buildExecutiveBrief(snapshot, isEn);
    void navigator.clipboard?.writeText(brief);
    setBriefCopied(true);
    setTimeout(() => setBriefCopied(false), 1800);
  };

  const handleExportCountryCsv = () => {
    triggerTextDownload(`solvee-macro-${snapshot.code.toLowerCase()}-${snapshot.dataYear}.csv`, buildCountryCsv(snapshot));
  };

  const handleExportComparisonCsv = () => {
    triggerTextDownload(`solvee-macro-global-matrix-${snapshot.dataYear}.csv`, buildComparisonCsv(sortedComparison));
  };

  const handleExportChat = () => {
    if (messages.length === 0) return;
    const text = [
      `${MACRO_AI_ENGINE_NAME} — ${snapshot.nameEn} (${snapshot.code})`,
      ...messages.map((m) => `\n[${m.role === 'user' ? 'USER' : m.engineLabel || 'AI'}]\n${m.content}`),
    ].join('\n');
    triggerTextDownload(`solvee-macro-ai-${snapshot.code.toLowerCase()}.txt`, text, 'text/plain;charset=utf-8;');
  };

  const handleSendScenarioToAi = (prompt: string, peerCode?: string) => {
    if (peerCode) {
      setCompareCode(peerCode);
      setAttachCompareToAi(true);
    }
    chatSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    void sendAdvisorMessage(prompt, peerCode);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Page Header & Country Selector */}
      <section className="space-y-5">
        <div className="space-y-4 border-b border-slate-200 dark:border-zinc-800 pb-6">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
              <span>{isEn ? snapshot.regionEn : snapshot.regionId}</span>
              <span aria-hidden="true">·</span>
              <span>{m.centralBank}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{isEn ? `Reference ${snapshot.dataYear}` : `Referensi ${snapshot.dataYear}`}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              {snapshot.flag}{' '}
              {isEn
                ? `${snapshot.nameEn} Macroeconomics & Demographics`
                : `Makroekonomi & Demografi ${snapshot.nameId}`}
            </h1>
            <p className="text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
              {isEn
                ? 'Interactive infographics covering policy rates, M2 money supply, CPI, inflation trajectory, sovereign debt, and population structure to guide real capital and business decisions.'
                : 'Infografis interaktif suku bunga acuan, M2 money supply, CPI, tren inflasi, utang negara, serta struktur demografi untuk membantu pengambilan keputusan modal dan bisnis.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={isEn ? 'Select any country' : 'Pilih negara'}
                value={snapshot.code}
                onChange={(e) => setSelectedCode(e.target.value)}
                className="w-44 sm:w-52 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 cursor-pointer"
              >
                {sortedPickerOptions.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {isEn ? c.nameEn : c.nameId} ({c.currencyCode})
                  </option>
                ))}
              </select>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={countrySearch}
                  onChange={(e) => setCountrySearch(e.target.value)}
                  placeholder={
                    isEn
                      ? `Search ${ALL_MACRO_COUNTRIES.length} countries...`
                      : `Cari ${ALL_MACRO_COUNTRIES.length} negara...`
                  }
                  className="w-44 sm:w-52 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyBrief}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-2 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {briefCopied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{briefCopied ? (isEn ? 'Copied' : 'Tersalin') : isEn ? 'Copy Brief' : 'Salin Ringkasan'}</span>
              </button>
              <button
                type="button"
                onClick={handleExportCountryCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-2 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={() => void loadCountry(snapshot.code, true, true)}
                disabled={isRefreshing || isLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>{isEn ? 'Refresh Data' : 'Perbarui Data'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Interactive Country Switcher Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto bs-hscroll pb-2">
          {filteredCountries.map((c) => {
            const active = c.code === snapshot.code;
            return (
              <button
                key={c.code}
                type="button"
                onClick={() => setSelectedCode(c.code)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                    : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900'
                }`}
              >
                <span aria-hidden="true">{c.flag}</span>
                <span>{isEn ? c.nameEn : c.nameId}</span>
                <span className={`font-mono text-[10px] ${active ? 'opacity-75' : 'text-slate-400 dark:text-zinc-500'}`}>
                  {c.currencyCode}
                </span>
              </button>
            );
          })}
          {!countrySearch.trim() && (
            <button
              type="button"
              onClick={() => setShowAllPicker((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 dark:border-zinc-700 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap shrink-0"
            >
              {showAllPicker
                ? isEn ? 'Show major only' : 'Tampilkan utama saja'
                : isEn ? `All ${ALL_MACRO_COUNTRIES.length} countries` : `Lihat semua (${ALL_MACRO_COUNTRIES.length})`}
            </button>
          )}
          {filteredCountries.length === 0 && (
            <span className="text-xs text-slate-500 dark:text-zinc-400 py-2">
              {isEn ? 'No matching country found.' : 'Negara tidak ditemukan.'}
            </span>
          )}
        </div>

        {loadError && (
          <p className="text-xs text-amber-700 dark:text-amber-400">
            {loadError}
          </p>
        )}
      </section>

      {/* Macro Intelligence Scorecard: Health, Regime, Taylor Rule, Curve & Misery */}
      <MacroIntelligenceScorecard snapshot={snapshot} analytics={analytics} isEn={isEn} />

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {/* 1. Policy Rate */}
        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs text-slate-500 dark:text-zinc-400">{m.policyRateLabel}</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {m.policyRatePct.toFixed(2)}%
              </p>
            </div>
            <MiniSpark values={snapshot.history.map((h) => h.policyRatePct)} color="#10b981" />
          </div>
          <div className="flex items-center justify-between text-xs border-t border-slate-100 dark:border-zinc-800/80 pt-2.5">
            <span className="text-slate-500 dark:text-zinc-400">{isEn ? 'Real Rate (Rate − Inf)' : 'Suku Bunga Riil'}</span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                realRate >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatSigned(realRate)}
            </span>
          </div>
        </div>

        {/* 2. CPI & Inflation */}
        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs text-slate-500 dark:text-zinc-400">{isEn ? 'Headline Inflation (YoY)' : 'Inflasi Tahunan (YoY)'}</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {m.inflationPct.toFixed(2)}%
              </p>
            </div>
            <MiniSpark values={snapshot.history.map((h) => h.inflationPct)} color="#f59e0b" />
          </div>
          <div className="flex items-center justify-between text-xs border-t border-slate-100 dark:border-zinc-800/80 pt-2.5">
            <span className="text-slate-500 dark:text-zinc-400">
              CPI {m.cpiIndex.toFixed(1)} · {isEn ? 'Core' : 'Inti'} {m.coreInflationPct.toFixed(1)}%
            </span>
            <span className="font-mono tabular-nums text-slate-700 dark:text-zinc-300">
              {isEn ? 'Target' : 'Target'} {m.inflationTargetPct.toFixed(1)}%
            </span>
          </div>
        </div>

        {/* 3. M2 Money Supply */}
        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs text-slate-500 dark:text-zinc-400">{isEn ? 'M2 Money Supply' : 'Jumlah Uang Beredar (M2)'}</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatCompactUsdB(m.m2SupplyUsdB)}
              </p>
            </div>
            <MiniSpark values={snapshot.history.map((h) => h.m2GrowthPct)} color="#0ea5e9" />
          </div>
          <div className="flex items-center justify-between text-xs border-t border-slate-100 dark:border-zinc-800/80 pt-2.5">
            <span className="text-slate-500 dark:text-zinc-400">
              {isEn ? 'M2 / GDP Ratio' : 'Rasio M2 / PDB'}: {m.m2ToGdpPct.toFixed(1)}%
            </span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                m.m2GrowthYoyPct >= 0 ? 'text-sky-600 dark:text-sky-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatSigned(m.m2GrowthYoyPct)} YoY
            </span>
          </div>
        </div>

        {/* 4. GDP Growth & Nominal */}
        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs text-slate-500 dark:text-zinc-400">{isEn ? 'GDP Growth (YoY)' : 'Pertumbuhan PDB (YoY)'}</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatSigned(m.gdpGrowthPct)}
              </p>
            </div>
            <MiniSpark values={snapshot.history.map((h) => h.gdpGrowthPct)} color="#10b981" />
          </div>
          <div className="flex items-center justify-between text-xs border-t border-slate-100 dark:border-zinc-800/80 pt-2.5">
            <span className="text-slate-500 dark:text-zinc-400">
              {isEn ? 'Nominal' : 'PDB Nominal'}: {formatCompactUsdB(m.gdpUsdB)}
            </span>
            <span className="font-mono tabular-nums text-slate-700 dark:text-zinc-300">
              ${m.gdpPerCapitaUsd.toLocaleString('en-US')}/kap
            </span>
          </div>
        </div>

        {/* 5. Unemployment & Labor */}
        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs text-slate-500 dark:text-zinc-400">{isEn ? 'Unemployment Rate' : 'Tingkat Pengangguran'}</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {m.unemploymentPct.toFixed(2)}%
              </p>
            </div>
            <MiniSpark values={snapshot.history.map((h) => h.unemploymentPct)} color="#f43f5e" />
          </div>
          <div className="flex items-center justify-between text-xs border-t border-slate-100 dark:border-zinc-800/80 pt-2.5">
            <span className="text-slate-500 dark:text-zinc-400">{isEn ? 'Labor Participation' : 'Partisipasi Angkatan Kerja'}</span>
            <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
              {m.laborParticipationPct.toFixed(1)}%
            </span>
          </div>
        </div>

        {/* 6. Debt, 10Y Yield & FX */}
        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                {isEn ? '10Y Bond Yield & FX' : 'Obligasi 10Y & Kurs Spot'}
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {m.bond10yPct.toFixed(2)}%
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                {snapshot.code === 'US' ? 'DXY Index' : `USD/${snapshot.currencyCode}`}
              </p>
              <p className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                {snapshot.code === 'US' ? '104.2' : m.fxPerUsd.toLocaleString('en-US')}
              </p>
              {typeof m.fxChange1dPct === 'number' && (
                <span
                  className={`inline-flex items-center font-mono text-[11px] tabular-nums ${
                    m.fxChange1dPct >= 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {m.fxChange1dPct >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                  {Math.abs(m.fxChange1dPct).toFixed(2)}%
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center justify-between text-xs border-t border-slate-100 dark:border-zinc-800/80 pt-2.5">
            <span className="text-slate-500 dark:text-zinc-400">{isEn ? 'Debt / GDP' : 'Utang / PDB'}: {m.debtToGdpPct.toFixed(1)}%</span>
            <span className="font-mono tabular-nums text-slate-700 dark:text-zinc-300">
              {isEn ? 'Fiscal' : 'Fiskal'} {formatSigned(m.fiscalBalancePct, 1)}
            </span>
          </div>
        </div>
      </section>

      {/* Historical Infographics + Monetary Stance Dial */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {isEn ? 'Historical Macroeconomic Trajectory (2019–2025)' : 'Infografis Tren Makroekonomi (2019–2025)'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                {isEn ? 'Hover or click any year to inspect exact historical readings.' : 'Arahkan kursor atau klik tahun untuk melihat angka pasti.'}
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-zinc-900 p-1">
              {(
                [
                  ['rates', isEn ? 'Rate & Inf' : 'Bunga & Inf'],
                  ['m2', 'M2 YoY'],
                  ['growth', isEn ? 'GDP & Jobs' : 'PDB & Kerja'],
                  ['cpi', 'CPI'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setChartTab(id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    chartTab === id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <MacroTrendChart history={snapshot.history} tab={chartTab} isEn={isEn} />

          <p className="text-[11px] text-slate-500 dark:text-zinc-500">
            {snapshot.sourceNote}
          </p>
        </div>

        {/* Right: Monetary Cycle & Key Signals */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {isEn ? 'Monetary Policy Cycle' : 'Siklus Kebijakan Moneter'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {m.centralBank} · {m.policyRateLabel} {m.policyRatePct.toFixed(2)}%
            </p>
          </div>

          <PolicyGauge score={m.policyScore} stance={m.policyStance} isEn={isEn} />

          <div className="space-y-2.5 border-t border-slate-100 dark:border-zinc-800/80 pt-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-zinc-400">{isEn ? 'Inflation vs Target' : 'Selisih Inflasi vs Target'}</span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  infGap > 0.5 ? 'text-rose-600 dark:text-rose-400' : infGap < -0.5 ? 'text-sky-600 dark:text-sky-400' : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {formatSigned(infGap)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-zinc-400">{isEn ? 'Current Account / GDP' : 'Transaksi Berjalan / PDB'}</span>
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {formatSigned(m.currentAccountPctGdp, 1)}
              </span>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-100 dark:border-zinc-800/80 pt-3.5">
            {(isEn ? snapshot.highlightsEn : snapshot.highlightsId).map((h, i) => (
              <p key={i} className="text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
                <span className="font-mono text-emerald-600 dark:text-emerald-400 mr-1.5">0{i + 1}.</span>
                {h}
              </p>
            ))}
          </div>
        </div>
      </section>

      {/* Demographics Infographics */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {isEn ? `Demographics & Workforce — ${snapshot.nameEn}` : `Infografis Demografi & Tenaga Kerja — ${snapshot.nameId}`}
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {isEn ? d.dividendPhaseEn : d.dividendPhaseId}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-zinc-300 font-mono tabular-nums">
            <span>
              {isEn ? 'Pop' : 'Populasi'}: <strong className="text-slate-900 dark:text-white">{formatCompactPop(d.populationTotal)}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isEn ? 'Growth' : 'Tumbuh'}: <strong className="text-slate-900 dark:text-white">{formatSigned(d.populationGrowthPct)}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isEn ? 'Median Age' : 'Usia Median'}: <strong className="text-slate-900 dark:text-white">{d.medianAge.toFixed(1)}</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Population Pyramid */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {isEn ? 'Age & Gender Pyramid (% of Pop)' : 'Piramida Umur & Gender (% Populasi)'}
              </h3>
              <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-xs bg-sky-500" />
                  {isEn ? 'Male' : 'Pria'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-xs bg-emerald-500" />
                  {isEn ? 'Female' : 'Wanita'}
                </span>
              </div>
            </div>

            <div className="space-y-3 py-1">
              {d.agePyramid.map((row) => (
                <div key={row.group} className="grid grid-cols-12 items-center gap-2">
                  {/* Male bar (right-aligned) */}
                  <div className="col-span-5 flex items-center justify-end gap-1.5">
                    <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-zinc-400">
                      {row.malePct.toFixed(1)}%
                    </span>
                    <div className="h-4 flex-1 flex justify-end rounded-xs bg-slate-100 dark:bg-zinc-900 overflow-hidden">
                      <div
                        className="h-full bg-sky-500 dark:bg-sky-500/90 transition-all duration-300"
                        style={{ width: `${Math.min(100, (row.malePct / maxPyramidPct) * 100)}%` }}
                      />
                    </div>
                  </div>
                  {/* Center Cohort */}
                  <div className="col-span-2 text-center font-mono text-[11px] font-semibold tabular-nums text-slate-800 dark:text-zinc-200">
                    {row.group}
                  </div>
                  {/* Female bar (left-aligned) */}
                  <div className="col-span-5 flex items-center justify-start gap-1.5">
                    <div className="h-4 flex-1 flex justify-start rounded-xs bg-slate-100 dark:bg-zinc-900 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 dark:bg-emerald-500/90 transition-all duration-300"
                        style={{ width: `${Math.min(100, (row.femalePct / maxPyramidPct) * 100)}%` }}
                      />
                    </div>
                    <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-zinc-400">
                      {row.femalePct.toFixed(1)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-3 border-t border-slate-100 dark:border-zinc-800/80 pt-3.5 text-center">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">{isEn ? 'Youth (0–14)' : 'Muda (0–14)'}</p>
                <p className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">{d.youthPct.toFixed(1)}%</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">{isEn ? 'Working (15–64)' : 'Produktif (15–64)'}</p>
                <p className="font-mono text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{d.workingAgePct.toFixed(1)}%</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">{isEn ? 'Elderly (65+)' : 'Lansia (65+)'}</p>
                <p className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">{d.elderlyPct.toFixed(1)}%</p>
              </div>
            </div>
          </div>

          {/* Right: Sector Donut + Social Metrics */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {isEn ? 'Employment Breakdown by Sector' : 'Distribusi Tenaga Kerja per Sektor'}
              </h3>
              <SectorDonut sectors={d.laborSectors} isEn={isEn} />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-slate-100 dark:border-zinc-800/80 pt-4">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">{isEn ? 'Urbanization' : 'Urbanisasi'}</p>
                <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white">
                  {d.urbanizationPct.toFixed(1)}%
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">{isEn ? 'Dependency' : 'Ketergantungan'}</p>
                <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white">
                  {d.dependencyRatio.toFixed(1)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">{isEn ? 'Fertility Rate' : 'Fertilitas'}</p>
                <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white">
                  {d.fertilityRate.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">{isEn ? 'Life Exp.' : 'Harapan Hidup'}</p>
                <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white">
                  {d.lifeExpectancy.toFixed(1)} {isEn ? 'y' : 'th'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-zinc-400 border-t border-slate-100 dark:border-zinc-800/80 pt-3">
              <span>
                {isEn ? 'Gini Inequality Index' : 'Indeks Gini (Ketimpangan)'}:{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-white">{d.giniIndex.toFixed(1)}</strong>
              </span>
              <span>
                {isEn ? 'Adult Literacy' : 'Literasi Dewasa'}:{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-white">{d.literacyPct.toFixed(1)}%</strong>
              </span>
            </div>
          </div>
        </div>

        {/* 2025-2050 Demographic Projection */}
        <DemographicProjectionPanel snapshot={snapshot} analytics={analytics} isEn={isEn} />
      </section>

      {/* Global Regime Quadrant + Real Carry Ranking */}
      <GlobalRegimeQuadrant
        comparison={comparison}
        selectedCode={snapshot.code}
        onSelectCountry={(code) => setSelectedCode(code)}
        isEn={isEn}
      />

      {/* Cross-Asset Regime Playbook & Real Carry Simulator */}
      <MacroAssetPlaybookPanel
        snapshot={snapshot}
        analytics={analytics}
        comparison={comparison}
        isEn={isEn}
      />

      {/* Global Macro Leaderboard across all 217 countries */}
      <GlobalMacroLeaderboard
        comparison={comparison}
        selectedCode={snapshot.code}
        onSelectCountry={(code) => setSelectedCode(code)}
        isEn={isEn}
      />

      {/* Regional Monetary Cycle & Macro Averages */}
      <RegionalMacroSummaryPanel comparison={comparison} isEn={isEn} />

      {/* Global Recession & Stagflation Risk Radar */}
      <RecessionStagflationRadar
        comparison={comparison}
        selectedCode={snapshot.code}
        onSelectCountry={(code) => setSelectedCode(code)}
        isEn={isEn}
      />

      {/* FX Carry & Real Yield Spread Screener */}
      <FxCarryScreenerMatrix
        comparison={comparison}
        defaultBaseCode="US"
        onSelectCountry={(code) => setSelectedCode(code)}
        isEn={isEn}
      />

      {/* Macro Shock & Cross-Asset Rotation Simulator */}
      <MacroShockSimulator snapshot={snapshot} isEn={isEn} />

      {/* Head-to-Head Country Comparator */}
      <CountryHeadToHeadComparator
        primary={snapshot}
        countries={ALL_MACRO_COUNTRIES}
        compareCode={effectiveCompareCode}
        onChangeCompareCode={(c) => setCompareCode(c)}
        onAskAiCompare={(peer) =>
          handleSendScenarioToAi(
            isEn
              ? `Compare ${snapshot.nameEn} vs ${peer.nameEn} across policy rates, real yields, M2 money supply, inflation, debt/GDP, currency risk, and demographics. Which country offers better risk-adjusted capital allocation and business growth?`
              : `Bandingkan secara mendalam ${snapshot.nameId} vs ${peer.nameId} dari sisi suku bunga, real yield, M2 money supply, inflasi, utang/PDB, risiko mata uang, dan demografi. Negara mana yang lebih unggul untuk alokasi aset dan ekspansi bisnis?`,
            peer.code,
          )
        }
        isEn={isEn}
      />

      {/* Interactive Calculators & Stress-Test Lab */}
      <MacroDecisionLab
        snapshot={snapshot}
        onSendScenarioToAi={(prompt) => handleSendScenarioToAi(prompt)}
        isEn={isEn}
      />

      {/* Policy & Data Release Watchlist */}
      <MacroPolicyWatchlist snapshot={snapshot} isEn={isEn} />

      {/* Global Country Comparison Matrix */}
      <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-5 border-b border-slate-200 dark:border-zinc-800">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {isEn
                  ? `Global Macro Comparison Matrix (${comparison.length})`
                  : `Matriks Perbandingan Makro Global (${comparison.length})`}
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {isEn
                ? `Showing ${displayedComparison.length} of ${sortedComparison.length} countries · Click any column to sort · Click a row to inspect.`
                : `Menampilkan ${displayedComparison.length} dari ${sortedComparison.length} negara · Klik judul kolom untuk mengurutkan · Klik baris untuk memilih negara.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={matrixSearch}
                onChange={(e) => setMatrixSearch(e.target.value)}
                placeholder={isEn ? 'Filter table...' : 'Filter tabel...'}
                className="w-36 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 pl-7 pr-2.5 py-1.5 text-[11px] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-zinc-900 p-1">
              {(
                [
                  ['ALL', isEn ? 'All' : 'Semua'],
                  ['SEA', 'ASEAN'],
                  ['ASIA', 'Asia'],
                  ['EUR', isEn ? 'Europe' : 'Eropa'],
                  ['AMER', isEn ? 'Americas' : 'Amerika'],
                  ['MENA', 'MENA'],
                  ['AFR', isEn ? 'Africa' : 'Afrika'],
                  ['OCE', isEn ? 'Oceania' : 'Oseania'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRegionFilter(id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                    regionFilter === id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowExtendedCols((v) => !v)}
              className="rounded-lg border border-slate-200 dark:border-zinc-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap"
            >
              {showExtendedCols ? (isEn ? 'Compact' : 'Ringkas') : isEn ? 'Extended' : 'Lengkap'}
            </button>
            <button
              type="button"
              onClick={handleExportComparisonCsv}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3 h-3" />
              <span>CSV</span>
            </button>
          </div>
        </div>
        <div className="overflow-x-auto bs-hscroll">
          <table className="w-full min-w-[820px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/50 text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                <th className="py-2.5 px-4">{isEn ? 'Country' : 'Negara'}</th>
                {(
                  [
                    ['policyRatePct', isEn ? 'Rate' : 'Bunga'],
                    ['inflationPct', isEn ? 'Inflation' : 'Inflasi'],
                    ['realRatePct', 'Real Rate'],
                    ['m2GrowthYoyPct', 'M2 YoY'],
                    ['gdpGrowthPct', isEn ? 'GDP YoY' : 'PDB YoY'],
                    ['unemploymentPct', isEn ? 'Unemp.' : 'Pengangg.'],
                    ['bond10yPct', '10Y Bond'],
                    ['debtToGdpPct', isEn ? 'Debt/GDP' : 'Utang/PDB'],
                    ['medianAge', isEn ? 'Med. Age' : 'Usia Med.'],
                  ] as Array<[CompareSortKey, string]>
                ).map(([key, label]) => (
                  <th key={key} className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort(key)}
                      className="inline-flex items-center justify-end gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer whitespace-nowrap"
                    >
                      <span>{label}</span>
                      <ArrowUpDown className={`w-3 h-3 ${sortKey === key ? 'text-emerald-600 dark:text-emerald-400' : 'opacity-40'}`} />
                    </button>
                  </th>
                ))}
                {showExtendedCols && (
                  <>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Misery</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Spread</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">{isEn ? 'Pop' : 'Pop.'}</th>
                  </>
                )}
                <th className="py-2.5 px-4 text-right">{isEn ? 'Stance' : 'Arah'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80 text-xs">
              {displayedComparison.map((row) => {
                const isSelected = row.code === snapshot.code;
                return (
                  <tr
                    key={row.code}
                    onClick={() => setSelectedCode(row.code)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/25'
                        : 'hover:bg-slate-50 dark:hover:bg-zinc-900/60'
                    }`}
                  >
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      <span className="mr-2" aria-hidden="true">{row.flag}</span>
                      <span>{isEn ? row.nameEn : row.nameId}</span>
                      <span className="ml-1.5 font-mono text-[10px] text-slate-400 dark:text-zinc-500">{row.currencyCode}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-zinc-200">{row.policyRatePct.toFixed(2)}%</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-zinc-200">{row.inflationPct.toFixed(2)}%</td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums ${
                        row.realRatePct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatSigned(row.realRatePct)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sky-600 dark:text-sky-400">
                      {formatSigned(row.m2GrowthYoyPct)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                      {formatSigned(row.gdpGrowthPct)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-zinc-300">{row.unemploymentPct.toFixed(1)}%</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-zinc-300">{row.bond10yPct.toFixed(2)}%</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-zinc-300">{row.debtToGdpPct.toFixed(1)}%</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-zinc-300">{row.medianAge.toFixed(1)}</td>
                    {showExtendedCols && (
                      <>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                          {(row.inflationPct + row.unemploymentPct).toFixed(1)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                            row.bond10yPct - row.policyRatePct < 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-700 dark:text-zinc-300'
                          }`}
                        >
                          {formatSigned(row.bond10yPct - row.policyRatePct)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-zinc-400">
                          {formatCompactPop(row.populationTotal)}
                        </td>
                      </>
                    )}
                    <td className={`py-2.5 px-4 text-right font-medium whitespace-nowrap ${stanceTextClass(row.policyStance)}`}>
                      {stanceLabel(row.policyStance, isEn).split(' / ')[0]}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!matrixSearch.trim() && regionFilter === 'ALL' && sortedComparison.length > 50 && (
          <div className="flex justify-center p-3 border-t border-slate-100 dark:border-zinc-800/80 bg-slate-50/50 dark:bg-zinc-900/30">
            <button
              type="button"
              onClick={() => setMatrixExpanded((v) => !v)}
              className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer"
            >
              {matrixExpanded
                ? isEn ? 'Show top 50 only' : 'Tampilkan 50 teratas'
                : isEn
                  ? `Show all ${sortedComparison.length} countries`
                  : `Tampilkan semua ${sortedComparison.length} negara`}
            </button>
          </div>
        )}
      </section>

      {/* AI Macro Decision-Support Chat */}
      <section ref={chatSectionRef} className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden scroll-mt-20">
        <div className="flex flex-col gap-4 p-5 border-b border-slate-200 dark:border-zinc-800">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{MACRO_AI_ENGINE_SUBTITLE}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {snapshot.flag} {isEn ? snapshot.nameEn : snapshot.nameId}
                  {attachCompareToAi ? ` vs ${effectiveCompareCode}` : ''}
                </span>
              </div>
              <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                {MACRO_AI_ENGINE_NAME}
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                {isEn
                  ? 'Decision-support intelligence grounded directly on the live macroeconomic, M2, CPI, and demographic telemetry above.'
                  : 'Penasihat keputusan berbasis AI yang membaca langsung data suku bunga, M2, CPI, inflasi, dan demografi negara terpilih di atas.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {messages.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleExportChat}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Export' : 'Unduh'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMessages([])}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Reset Chat' : 'Reset Sesi'}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Persona Lens & Optional Peer Compare Context */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-500 dark:text-zinc-400 mr-1">
                {isEn ? 'Lens:' : 'Sudut pandang:'}
              </span>
              {(
                [
                  ['investor', isEn ? 'Investor / Trader' : 'Investor / Trader'],
                  ['business', isEn ? 'Business Owner' : 'Pemilik Bisnis'],
                  ['family', isEn ? 'Household' : 'Keluarga'],
                  ['economist', isEn ? 'Economist' : 'Ekonom'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAiPersona(id)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                    aiPersona === id
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-400'
                      : 'border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={attachCompareToAi}
                onChange={(e) => setAttachCompareToAi(e.target.checked)}
                className="rounded accent-emerald-600 cursor-pointer"
              />
              <span>
                {isEn ? `Include peer (${effectiveCompareCode})` : `Sertakan pembanding (${effectiveCompareCode})`}
              </span>
            </label>
          </div>
        </div>

        {/* Starter Prompts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 p-5 border-b border-slate-100 dark:border-zinc-800/80 bg-slate-50/40 dark:bg-zinc-900/20">
          {quickPrompts.map((qp, idx) => (
            <button
              key={idx}
              type="button"
              disabled={isAiThinking}
              onClick={() => void sendAdvisorMessage(qp)}
              className="text-left rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3.5 py-2.5 text-xs text-slate-700 dark:text-zinc-300 hover:border-emerald-500 dark:hover:border-emerald-600 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-60"
            >
              {qp}
            </button>
          ))}
        </div>

        {/* Conversation Thread */}
        <div className="max-h-[460px] overflow-y-auto p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="py-8 text-center space-y-1.5">
              <p className="text-sm font-medium text-slate-700 dark:text-zinc-300">
                {isEn
                  ? `Ask anything about ${snapshot.nameEn}'s economy & demographics`
                  : `Tanyakan keputusan apa pun berbasis data ${snapshot.nameId}`}
              </p>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                {isEn
                  ? 'Select a quick prompt above or type your own scenario (portfolio, business expansion, FX hedge, or savings).'
                  : 'Pilih pertanyaan cepat di atas atau tulis skenariomu sendiri (alokasi aset, ekspansi bisnis, lindung nilai FX, atau tabungan).'}
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-3xl rounded-xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-zinc-950 text-sm'
                      : 'border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/60 w-full'
                  }`}
                >
                  {msg.role === 'assistant' && (
                    <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-200/70 dark:border-zinc-800">
                      <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 truncate">
                        {msg.engineLabel || MACRO_AI_ENGINE_NAME}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.content)}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white cursor-pointer shrink-0"
                      >
                        {copiedId === msg.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedId === msg.id ? (isEn ? 'Copied' : 'Disalin') : isEn ? 'Copy' : 'Salin'}</span>
                      </button>
                    </div>
                  )}
                  {msg.role === 'user' ? <p className="leading-relaxed">{msg.content}</p> : <SafeAiMessageBody content={msg.content} />}
                </div>
              </div>
            ))
          )}

          {isAiThinking && (
            <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-zinc-400 py-2">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600 dark:text-emerald-400" />
              <span>
                {isEn
                  ? `${MACRO_AI_ENGINE_NAME} is synthesizing sovereign telemetry...`
                  : `${MACRO_AI_ENGINE_NAME} sedang mensintesis data makro & demografi...`}
              </span>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendAdvisorMessage();
          }}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 p-4 border-t border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
        >
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder={
              isEn
                ? `Ask about ${snapshot.nameEn} rates, M2, inflation, or capital allocation...`
                : `Tanya tentang suku bunga, M2, inflasi, atau strategi aset di ${snapshot.nameId}...`
            }
            className="flex-1 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          />
          <button
            type="submit"
            disabled={isAiThinking || !chatInput.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 text-sm font-medium transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            <span>{isEn ? 'Send Question' : 'Kirim Pertanyaan'}</span>
          </button>
        </form>
      </section>
    </div>
  );
};
