import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Calculator,
  CandlestickChart,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Gauge,
  Layers,
  RefreshCw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Target,
  TrendingUp,
} from 'lucide-react';
import type {
  AssetCandlePoint,
  AssetDeskAnalysis,
  AssetDetailPayload,
  AssetDetailType,
} from '../types/marketIntelligence';
import { useWorkspaceSettings } from '../utils/i18n';
import { analyzeCandles, type AssetTechnicalSummary, type SignalTone } from '../utils/assetTechnicals';

interface AssetDetailViewProps {
  assetType: AssetDetailType;
  symbol: string;
  isAdmin?: boolean;
  onBack: () => void;
  onSelectAsset: (type: AssetDetailType, symbol: string) => void;
  onOpenTickerInDemo: (symbol: string) => void;
  onRequestManualRefresh?: (isManual: boolean) => Promise<Record<string, string> | null>;
}

type DetailTabId = 'analisa' | 'teknikal' | 'fundamental' | 'narasi' | 'publik';

interface CachedDetailEntry {
  savedAt: number;
  payload: AssetDetailPayload;
}

const CLIENT_CACHE_SOFT_TTL_MS = 35_000;
const CLIENT_CACHE_MAX_TTL_MS = 180_000;
const SESSION_CACHE_PREFIX = 'bs_asset_detail_v2:';
const detailMemoryCache = new Map<string, CachedDetailEntry>();

function buildDetailCacheKey(type: AssetDetailType, symbol: string, interval: string, lang: 'id' | 'en'): string {
  return `${type}:${symbol.toUpperCase()}:${interval || 'default'}:${lang}`;
}

function readDetailCache(key: string): CachedDetailEntry | null {
  const now = Date.now();
  const mem = detailMemoryCache.get(key);
  if (mem && now - mem.savedAt < CLIENT_CACHE_MAX_TTL_MS) {
    return mem;
  }
  try {
    const raw = sessionStorage.getItem(`${SESSION_CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedDetailEntry;
    if (parsed?.payload && now - parsed.savedAt < CLIENT_CACHE_MAX_TTL_MS) {
      detailMemoryCache.set(key, parsed);
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeDetailCache(key: string, payload: AssetDetailPayload): void {
  const entry: CachedDetailEntry = { savedAt: Date.now(), payload };
  detailMemoryCache.set(key, entry);
  if (detailMemoryCache.size > 40) {
    const oldestKey = detailMemoryCache.keys().next().value;
    if (oldestKey) detailMemoryCache.delete(oldestKey);
  }
  try {
    sessionStorage.setItem(`${SESSION_CACHE_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // Ignore quota errors
  }
}

function formatCompactUsd(amountUsd: number): string {
  if (!Number.isFinite(amountUsd)) return '—';
  const abs = Math.abs(amountUsd);
  const sign = amountUsd < 0 ? '-' : '';
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
  return `${sign}$${abs.toFixed(0)}`;
}

function formatPriceValue(val: number, unit: 'USD' | 'PCT'): string {
  if (!Number.isFinite(val)) return '—';
  if (unit === 'PCT') return `${val.toFixed(2)}%`;
  const abs = Math.abs(val);
  if (abs >= 1000) return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (abs >= 1) return `$${val.toFixed(2)}`;
  if (abs >= 0.01) return `$${val.toFixed(4)}`;
  return `$${val.toFixed(6)}`;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function formatCountdown(targetMs: number, nowMs: number): string {
  const diff = Math.max(0, targetMs - nowMs);
  const totalSec = Math.floor(diff / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function toneBadgeClass(tone: SignalTone): string {
  if (tone === 'bullish') return 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
  if (tone === 'bearish') return 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/30';
  return 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/30';
}

const AssetDetailSkeleton: React.FC<{ symbol: string; onBack: () => void; isEn: boolean }> = ({
  symbol,
  onBack,
  isEn,
}) => (
  <div className="space-y-4">
    <div className="flex items-center justify-between">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        {isEn ? 'Back to List' : 'Kembali ke Daftar'}
      </button>
      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
        <RefreshCw className="w-3 h-3 animate-spin text-emerald-500" />
        {isEn ? `Loading ${symbol}...` : `Memuat ${symbol}...`}
      </span>
    </div>

    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 animate-pulse">
      <div className="flex flex-col md:flex-row justify-between gap-4">
        <div className="space-y-2.5">
          <div className="h-3 w-40 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-7 w-64 rounded bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="space-y-2 md:text-right">
          <div className="h-3 w-20 rounded bg-slate-200 dark:bg-slate-800 md:ml-auto" />
          <div className="h-8 w-36 rounded bg-slate-200 dark:bg-slate-800 md:ml-auto" />
        </div>
      </div>
    </div>

    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="h-16 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
        />
      ))}
    </div>

    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 animate-pulse space-y-3">
      <div className="h-4 w-48 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="h-[260px] rounded-lg bg-slate-100 dark:bg-slate-950" />
    </div>
  </div>
);

const InteractiveCandleChart: React.FC<{
  candles: AssetCandlePoint[];
  technicals: AssetTechnicalSummary | null;
  unit: 'USD' | 'PCT';
  isEn: boolean;
}> = ({ candles, technicals, unit, isEn }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [showEma20, setShowEma20] = useState(true);
  const [showEma50, setShowEma50] = useState(true);
  const [showBb, setShowBb] = useState(false);
  const [showLevels, setShowLevels] = useState(true);
  const [showRsiSub, setShowRsiSub] = useState(true);

  const chart = useMemo(() => {
    if (!candles || candles.length < 2 || !technicals) return null;
    const w = 860;
    const rsiPanelH = showRsiSub ? 64 : 0;
    const h = 300 + (showRsiSub ? rsiPanelH + 10 : 0);
    const padLeft = 10;
    const padRight = 82;
    const padTop = 18;
    const volH = 32;
    const priceBottomGap = 52;
    const plotH = 300 - padTop - priceBottomGap;
    const plotW = w - padLeft - padRight;
    const volTop = padTop + plotH + 10;
    const rsiTop = volTop + volH + 18;

    let minP = Math.min(...candles.map((c) => c.low));
    let maxP = Math.max(...candles.map((c) => c.high));

    if (showBb) {
      for (const b of technicals.bbSeries) {
        if (b.lower !== null) minP = Math.min(minP, b.lower);
        if (b.upper !== null) maxP = Math.max(maxP, b.upper);
      }
    }

    const span = Math.max(unit === 'PCT' ? 0.1 : minP * 0.005, maxP - minP);
    const pMin = minP - span * 0.08;
    const pMax = maxP + span * 0.08;
    const pRange = Math.max(1e-6, pMax - pMin);

    const maxVol = Math.max(1, ...candles.map((c) => c.volume || 0));
    const hasVolume = candles.some((c) => c.volume > 0);
    const stepX = plotW / Math.max(1, candles.length);
    const bodyW = Math.max(2, Math.min(9, stepX * 0.62));

    const yFor = (val: number) => padTop + ((pMax - val) / pRange) * plotH;
    const xFor = (idx: number) => padLeft + idx * stepX + stepX / 2;
    const yRsi = (val: number) => rsiTop + ((100 - Math.min(100, Math.max(0, val))) / 100) * (rsiPanelH - 14);

    const makePath = (series: Array<number | null>, yFn: (v: number) => number) =>
      series
        .map((v, i) => (v !== null ? `${i === 0 || series[i - 1] === null ? 'M' : 'L'}${xFor(i).toFixed(1)},${yFn(v).toFixed(1)}` : ''))
        .filter(Boolean)
        .join(' ');

    const ema20Path = makePath(technicals.ema20Series, yFor);
    const ema50Path = makePath(technicals.ema50Series, yFor);
    const bbUpperPath = makePath(technicals.bbSeries.map((b) => b.upper), yFor);
    const bbLowerPath = makePath(technicals.bbSeries.map((b) => b.lower), yFor);
    const rsiPath = makePath(technicals.rsiSeries, yRsi);

    // Closed polygon for Bollinger Band shading
    let bbAreaPath = '';
    const bbPoints = technicals.bbSeries
      .map((b, i) => (b.upper !== null && b.lower !== null ? { i, u: b.upper, l: b.lower } : null))
      .filter((x): x is { i: number; u: number; l: number } => Boolean(x));
    if (bbPoints.length > 1) {
      const topCoords = bbPoints.map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${xFor(pt.i).toFixed(1)},${yFor(pt.u).toFixed(1)}`).join(' ');
      const botCoords = [...bbPoints].reverse().map((pt) => `L${xFor(pt.i).toFixed(1)},${yFor(pt.l).toFixed(1)}`).join(' ');
      bbAreaPath = `${topCoords} ${botCoords} Z`;
    }

    const gridLevels = Array.from({ length: 5 }, (_, idx) => {
      const val = pMin + (idx / 4) * pRange;
      return { val, y: yFor(val) };
    });

    return {
      w,
      h,
      padLeft,
      padRight,
      padTop,
      plotW,
      plotH,
      volTop,
      volH,
      rsiTop,
      rsiPanelH,
      maxVol,
      hasVolume,
      stepX,
      bodyW,
      yFor,
      xFor,
      yRsi,
      ema20Path,
      ema50Path,
      bbUpperPath,
      bbLowerPath,
      bbAreaPath,
      rsiPath,
      support: technicals.recentSupport,
      resistance: technicals.recentResistance,
      gridLevels,
    };
  }, [candles, technicals, unit, showBb, showRsiSub]);

  if (!chart || !technicals) {
    return (
      <div className="h-64 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-xs text-slate-500">
        {isEn ? 'Chart series unavailable.' : 'Data grafik belum tersedia.'}
      </div>
    );
  }

  const activeIdx = hoverIdx !== null && candles[hoverIdx] ? hoverIdx : candles.length - 1;
  const activeCandle = candles[activeIdx];
  const activeRsi = technicals.rsiSeries[activeIdx];
  const isUp = activeCandle.close >= activeCandle.open;
  const activeTimeLabel = new Date(activeCandle.time).toLocaleString(isEn ? 'en-US' : 'id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * chart.w;
    const rawIdx = Math.floor((relX - chart.padLeft) / chart.stepX);
    if (rawIdx >= 0 && rawIdx < candles.length) {
      setHoverIdx(rawIdx);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums px-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600 dark:text-slate-300">
          <span className="text-slate-500 dark:text-slate-400">{activeTimeLabel}</span>
          <span>O: <strong className="text-slate-900 dark:text-slate-100">{formatPriceValue(activeCandle.open, unit)}</strong></span>
          <span>H: <strong className="text-emerald-600 dark:text-emerald-400">{formatPriceValue(activeCandle.high, unit)}</strong></span>
          <span>L: <strong className="text-rose-600 dark:text-rose-400">{formatPriceValue(activeCandle.low, unit)}</strong></span>
          <span>
            C:{' '}
            <strong className={isUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
              {formatPriceValue(activeCandle.close, unit)}
            </strong>
          </span>
          {activeRsi !== null && (
            <span className="text-violet-600 dark:text-violet-400">
              RSI: <strong>{activeRsi.toFixed(1)}</strong>
            </span>
          )}
          {chart.hasVolume && activeCandle.volume > 0 && (
            <span className="text-slate-500 dark:text-slate-400">
              Vol: {activeCandle.volume >= 1e6 ? `${(activeCandle.volume / 1e6).toFixed(2)}M` : activeCandle.volume >= 1e3 ? `${(activeCandle.volume / 1e3).toFixed(1)}K` : activeCandle.volume.toFixed(0)}
            </span>
          )}
        </div>

        {/* Overlay toggles */}
        <div className="flex flex-wrap items-center gap-1.5 font-sans text-[10px]">
          <button
            type="button"
            onClick={() => setShowEma20((v) => !v)}
            className={`px-2 py-0.5 rounded border font-semibold cursor-pointer transition-colors ${
              showEma20
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-600 dark:text-amber-400'
                : 'border-slate-200 dark:border-slate-700 text-slate-400'
            }`}
          >
            EMA20
          </button>
          <button
            type="button"
            onClick={() => setShowEma50((v) => !v)}
            className={`px-2 py-0.5 rounded border font-semibold cursor-pointer transition-colors ${
              showEma50
                ? 'border-sky-500/50 bg-sky-500/15 text-sky-600 dark:text-sky-400'
                : 'border-slate-200 dark:border-slate-700 text-slate-400'
            }`}
          >
            EMA50
          </button>
          <button
            type="button"
            onClick={() => setShowBb((v) => !v)}
            className={`px-2 py-0.5 rounded border font-semibold cursor-pointer transition-colors ${
              showBb
                ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                : 'border-slate-200 dark:border-slate-700 text-slate-400'
            }`}
          >
            BB(20,2)
          </button>
          <button
            type="button"
            onClick={() => setShowLevels((v) => !v)}
            className={`px-2 py-0.5 rounded border font-semibold cursor-pointer transition-colors ${
              showLevels
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'border-slate-200 dark:border-slate-700 text-slate-400'
            }`}
          >
            S/R
          </button>
          <button
            type="button"
            onClick={() => setShowRsiSub((v) => !v)}
            className={`px-2 py-0.5 rounded border font-semibold cursor-pointer transition-colors ${
              showRsiSub
                ? 'border-violet-500/50 bg-violet-500/15 text-violet-600 dark:text-violet-400'
                : 'border-slate-200 dark:border-slate-700 text-slate-400'
            }`}
          >
            RSI
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2 overflow-hidden">
        <svg
          viewBox={`0 0 ${chart.w} ${chart.h}`}
          className="w-full h-[290px] sm:h-[360px] select-none cursor-crosshair"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Horizontal grid & right price axis */}
          {chart.gridLevels.map((g, i) => (
            <g key={i}>
              <line
                x1={chart.padLeft}
                x2={chart.w - chart.padRight}
                y1={g.y}
                y2={g.y}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
                strokeWidth="1"
              />
              <text
                x={chart.w - chart.padRight + 6}
                y={g.y + 3.5}
                className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
              >
                {formatPriceValue(g.val, unit)}
              </text>
            </g>
          ))}

          {/* Bollinger Bands shading & borders */}
          {showBb && chart.bbAreaPath && (
            <>
              <path d={chart.bbAreaPath} fill="#6366f1" fillOpacity="0.1" />
              <path d={chart.bbUpperPath} fill="none" stroke="#6366f1" strokeWidth="1" strokeDasharray="3 2" strokeOpacity="0.7" />
              <path d={chart.bbLowerPath} fill="none" stroke="#6366f1" strokeWidth="1" strokeDasharray="3 2" strokeOpacity="0.7" />
            </>
          )}

          {/* Resistance & Support lines */}
          {showLevels && (
            <>
              <line
                x1={chart.padLeft}
                x2={chart.w - chart.padRight}
                y1={chart.yFor(chart.resistance)}
                y2={chart.yFor(chart.resistance)}
                stroke="#f43f5e"
                strokeDasharray="4 4"
                strokeOpacity="0.65"
                strokeWidth="1"
              />
              <line
                x1={chart.padLeft}
                x2={chart.w - chart.padRight}
                y1={chart.yFor(chart.support)}
                y2={chart.yFor(chart.support)}
                stroke="#10b981"
                strokeDasharray="4 4"
                strokeOpacity="0.65"
                strokeWidth="1"
              />
            </>
          )}

          {/* Volume bars */}
          {chart.hasVolume &&
            candles.map((c, idx) => {
              const bull = c.close >= c.open;
              const barH = Math.max(1.5, ((c.volume || 0) / chart.maxVol) * chart.volH);
              return (
                <rect
                  key={`v-${idx}`}
                  x={chart.xFor(idx) - chart.bodyW / 2}
                  y={chart.volTop + chart.volH - barH}
                  width={chart.bodyW}
                  height={barH}
                  fill={bull ? '#10b981' : '#f43f5e'}
                  fillOpacity={hoverIdx === idx ? '0.7' : '0.28'}
                />
              );
            })}

          {/* Candles */}
          {candles.map((c, idx) => {
            const x = chart.xFor(idx);
            const bull = c.close >= c.open;
            const color = bull ? '#10b981' : '#f43f5e';
            const yHigh = chart.yFor(c.high);
            const yLow = chart.yFor(c.low);
            const yOpen = chart.yFor(c.open);
            const yClose = chart.yFor(c.close);
            const top = Math.min(yOpen, yClose);
            const bodyHeight = Math.max(1.8, Math.abs(yClose - yOpen));
            return (
              <g key={idx}>
                <line x1={x} x2={x} y1={yHigh} y2={yLow} stroke={color} strokeWidth="1.2" />
                <rect
                  x={x - chart.bodyW / 2}
                  y={top}
                  width={chart.bodyW}
                  height={bodyHeight}
                  fill={color}
                  fillOpacity={hoverIdx === idx ? '1' : '0.9'}
                  rx="0.6"
                />
              </g>
            );
          })}

          {/* EMA overlays */}
          {showEma20 && chart.ema20Path && (
            <path d={chart.ema20Path} fill="none" stroke="#f59e0b" strokeWidth="1.5" strokeLinejoin="round" />
          )}
          {showEma50 && chart.ema50Path && (
            <path d={chart.ema50Path} fill="none" stroke="#0ea5e9" strokeWidth="1.5" strokeLinejoin="round" />
          )}

          {/* Last close marker */}
          {(() => {
            const last = candles[candles.length - 1];
            const yLast = chart.yFor(last.close);
            const bull = last.close >= candles[0].close;
            return (
              <g>
                <line
                  x1={chart.padLeft}
                  x2={chart.w - chart.padRight}
                  y1={yLast}
                  y2={yLast}
                  stroke={bull ? '#10b981' : '#f43f5e'}
                  strokeDasharray="2 3"
                  strokeOpacity="0.6"
                />
                <rect
                  x={chart.w - chart.padRight + 1}
                  y={yLast - 8.5}
                  width={chart.padRight - 3}
                  height={17}
                  rx="3"
                  fill={bull ? '#059669' : '#e11d48'}
                />
                <text
                  x={chart.w - chart.padRight + 6}
                  y={yLast + 3.5}
                  className="fill-white text-[9.5px] font-mono font-bold"
                >
                  {formatPriceValue(last.close, unit)}
                </text>
              </g>
            );
          })()}

          {/* RSI sub-panel */}
          {showRsiSub && (
            <g>
              <line
                x1={chart.padLeft}
                x2={chart.w - chart.padRight}
                y1={chart.rsiTop - 6}
                y2={chart.rsiTop - 6}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
                strokeWidth="1"
              />
              <rect
                x={chart.padLeft}
                y={chart.yRsi(70)}
                width={chart.plotW}
                height={Math.max(1, chart.yRsi(30) - chart.yRsi(70))}
                fill="#8b5cf6"
                fillOpacity="0.06"
              />
              {[70, 50, 30].map((lvl) => (
                <g key={lvl}>
                  <line
                    x1={chart.padLeft}
                    x2={chart.w - chart.padRight}
                    y1={chart.yRsi(lvl)}
                    y2={chart.yRsi(lvl)}
                    stroke={lvl === 70 ? '#f43f5e' : lvl === 30 ? '#10b981' : '#94a3b8'}
                    strokeDasharray="2 3"
                    strokeOpacity="0.45"
                    strokeWidth="1"
                  />
                  <text
                    x={chart.w - chart.padRight + 6}
                    y={chart.yRsi(lvl) + 3}
                    className="fill-slate-400 text-[9px] font-mono"
                  >
                    {lvl}
                  </text>
                </g>
              ))}
              {chart.rsiPath && (
                <path d={chart.rsiPath} fill="none" stroke="#8b5cf6" strokeWidth="1.5" strokeLinejoin="round" />
              )}
              <text x={chart.padLeft + 4} y={chart.rsiTop + 8} className="fill-violet-500 text-[9px] font-mono font-bold">
                RSI(14): {technicals.rsi14.toFixed(1)}
              </text>
            </g>
          )}

          {/* Hover crosshair */}
          {hoverIdx !== null && candles[hoverIdx] && (
            <line
              x1={chart.xFor(hoverIdx)}
              x2={chart.xFor(hoverIdx)}
              y1={chart.padTop}
              y2={showRsiSub ? chart.rsiTop + chart.rsiPanelH - 14 : chart.volTop + chart.volH}
              stroke="currentColor"
              className="text-slate-400 dark:text-slate-500"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          )}

          {/* X-axis date hints */}
          {[0, Math.floor(candles.length / 2), candles.length - 1].map((idx) => {
            const c = candles[idx];
            if (!c) return null;
            const label = new Date(c.time).toLocaleDateString(isEn ? 'en-US' : 'id-ID', {
              day: '2-digit',
              month: 'short',
            });
            return (
              <text
                key={`x-${idx}`}
                x={chart.xFor(idx)}
                y={chart.h - 3}
                textAnchor={idx === 0 ? 'start' : idx === candles.length - 1 ? 'end' : 'middle'}
                className="fill-slate-400 dark:fill-slate-500 text-[9.5px] font-mono"
              >
                {label}
              </text>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

const RiskPositionCalculator: React.FC<{
  detail: AssetDetailPayload;
  technicals: AssetTechnicalSummary;
  isEn: boolean;
  onOpenTickerInDemo: (symbol: string) => void;
}> = ({ detail, technicals, isEn, onOpenTickerInDemo }) => {
  const [direction, setDirection] = useState<'long' | 'short'>('long');
  const [equityUsd, setEquityUsd] = useState<string>('10000');
  const [riskPct, setRiskPct] = useState<string>('1.5');
  const [entryStr, setEntryStr] = useState<string>(() => detail.price.toString());
  const [stopStr, setStopStr] = useState<string>(() =>
    (technicals.recentSupport < detail.price ? technicals.recentSupport : detail.price * 0.96).toFixed(
      detail.price >= 100 ? 2 : detail.price >= 1 ? 3 : 5,
    ),
  );
  const [tpStr, setTpStr] = useState<string>(() =>
    (technicals.recentResistance > detail.price ? technicals.recentResistance : detail.price * 1.06).toFixed(
      detail.price >= 100 ? 2 : detail.price >= 1 ? 3 : 5,
    ),
  );

  useEffect(() => {
    const decimals = detail.price >= 100 ? 2 : detail.price >= 1 ? 3 : 5;
    setEntryStr(detail.price.toFixed(decimals));
    if (direction === 'long') {
      const s = technicals.recentSupport < detail.price ? technicals.recentSupport : detail.price * 0.96;
      const t = technicals.recentResistance > detail.price ? technicals.recentResistance : detail.price * 1.06;
      setStopStr(s.toFixed(decimals));
      setTpStr(t.toFixed(decimals));
    } else {
      const s = technicals.recentResistance > detail.price ? technicals.recentResistance : detail.price * 1.04;
      const t = technicals.recentSupport < detail.price ? technicals.recentSupport : detail.price * 0.94;
      setStopStr(s.toFixed(decimals));
      setTpStr(t.toFixed(decimals));
    }
  }, [detail.symbol, detail.price, direction, technicals.recentResistance, technicals.recentSupport]);

  const calc = useMemo(() => {
    const eq = Math.max(0, Number(equityUsd) || 0);
    const rPct = Math.max(0, Math.min(25, Number(riskPct) || 0));
    const entry = Number(entryStr) || 0;
    const stop = Number(stopStr) || 0;
    const tp = Number(tpStr) || 0;
    if (eq <= 0 || entry <= 0 || stop <= 0 || tp <= 0) return null;

    const riskPerUnit = direction === 'long' ? entry - stop : stop - entry;
    const rewardPerUnit = direction === 'long' ? tp - entry : entry - tp;
    if (riskPerUnit <= 0) return { invalid: true as const };

    const maxLossUsd = eq * (rPct / 100);
    const units = maxLossUsd / riskPerUnit;
    const positionNotional = units * entry;
    const potentialProfitUsd = Math.max(0, rewardPerUnit * units);
    const rrRatio = rewardPerUnit > 0 ? rewardPerUnit / riskPerUnit : 0;
    const stopDistPct = (riskPerUnit / entry) * 100;
    const tpDistPct = rewardPerUnit > 0 ? (rewardPerUnit / entry) * 100 : 0;
    const breakevenWinratePct = rrRatio > 0 ? (1 / (1 + rrRatio)) * 100 : 100;

    return {
      invalid: false as const,
      maxLossUsd,
      units,
      positionNotional,
      potentialProfitUsd,
      rrRatio,
      stopDistPct,
      tpDistPct,
      breakevenWinratePct,
      leverageNeeded: eq > 0 ? positionNotional / eq : 0,
    };
  }, [equityUsd, riskPct, entryStr, stopStr, tpStr, direction]);

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Calculator className="w-4 h-4 text-emerald-500" />
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {isEn ? 'Risk & Position Size Calculator' : 'Kalkulator Risiko & Ukuran Posisi'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isEn ? 'Auto-seeded from live price and 30-bar support/resistance.' : 'Terisi otomatis dari harga live serta support/resistance terdekat.'}
            </p>
          </div>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-xs font-semibold">
          <button
            type="button"
            onClick={() => setDirection('long')}
            className={`px-3 py-1.5 cursor-pointer ${
              direction === 'long'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300'
            }`}
          >
            Long
          </button>
          <button
            type="button"
            onClick={() => setDirection('short')}
            className={`px-3 py-1.5 cursor-pointer ${
              direction === 'short'
                ? 'bg-rose-600 text-white'
                : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300'
            }`}
          >
            Short
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
        <label className="space-y-1">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">{isEn ? 'Modal (USD)' : 'Modal (USD)'}</span>
          <input
            type="number"
            value={equityUsd}
            onChange={(e) => setEquityUsd(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">{isEn ? 'Risk %' : 'Risiko %'}</span>
          <input
            type="number"
            step="0.25"
            value={riskPct}
            onChange={(e) => setRiskPct(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">Entry</span>
          <input
            type="number"
            step="any"
            value={entryStr}
            onChange={(e) => setEntryStr(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-rose-500">Stop Loss</span>
          <input
            type="number"
            step="any"
            value={stopStr}
            onChange={(e) => setStopStr(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-rose-500/40 bg-slate-50 dark:bg-slate-950 font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500"
          />
        </label>
        <label className="space-y-1 col-span-2 sm:col-span-1">
          <span className="text-[11px] text-emerald-500">Take Profit</span>
          <input
            type="number"
            step="any"
            value={tpStr}
            onChange={(e) => setTpStr(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-emerald-500/40 bg-slate-50 dark:bg-slate-950 font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
        </label>
      </div>

      {!calc || calc.invalid ? (
        <p className="text-xs text-amber-600 dark:text-amber-400">
          {direction === 'long'
            ? isEn ? 'For Long positions, Stop Loss must be below Entry price.' : 'Untuk posisi Long, Stop Loss harus berada di bawah harga Entry.'
            : isEn ? 'For Short positions, Stop Loss must be above Entry price.' : 'Untuk posisi Short, Stop Loss harus berada di atas harga Entry.'}
        </p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 font-mono tabular-nums">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
            <div className="text-[10px] font-sans text-slate-500">Risk / Reward</div>
            <div className={`text-base font-bold ${calc.rrRatio >= 2 ? 'text-emerald-600 dark:text-emerald-400' : calc.rrRatio >= 1.2 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-500'}`}>
              1 : {calc.rrRatio.toFixed(2)}
            </div>
            <div className="text-[10px] text-slate-500">BE WR {calc.breakevenWinratePct.toFixed(0)}%</div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
            <div className="text-[10px] font-sans text-slate-500">{isEn ? 'Position Value' : 'Nilai Posisi'}</div>
            <div className="text-base font-bold text-slate-900 dark:text-slate-100">{formatCompactUsd(calc.positionNotional)}</div>
            <div className="text-[10px] text-slate-500">≈ {calc.leverageNeeded.toFixed(2)}x Lev</div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
            <div className="text-[10px] font-sans text-slate-500">{isEn ? 'Max Risk' : 'Risiko Maks'}</div>
            <div className="text-base font-bold text-rose-500">-{formatCompactUsd(calc.maxLossUsd)}</div>
            <div className="text-[10px] text-slate-500">SL -{calc.stopDistPct.toFixed(2)}%</div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
            <div className="text-[10px] font-sans text-slate-500">{isEn ? 'Target Profit' : 'Potensi Profit'}</div>
            <div className="text-base font-bold text-emerald-500">+{formatCompactUsd(calc.potentialProfitUsd)}</div>
            <div className="text-[10px] text-slate-500">TP +{calc.tpDistPct.toFixed(2)}%</div>
          </div>
          <div className="col-span-2 md:col-span-1 flex items-center">
            <button
              type="button"
              onClick={() => onOpenTickerInDemo(detail.demoSymbol)}
              className="w-full h-full min-h-[56px] px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-sans font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {isEn ? 'Practice Setup' : 'Simulasikan'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

export const AssetDetailView: React.FC<AssetDetailViewProps> = ({
  assetType,
  symbol,
  isAdmin = false,
  onBack,
  onSelectAsset,
  onOpenTickerInDemo,
  onRequestManualRefresh,
}) => {
  const { language } = useWorkspaceSettings();
  const isEn = language === 'en';
  const lang: 'id' | 'en' = isEn ? 'en' : 'id';

  const [detail, setDetail] = useState<AssetDetailPayload | null>(() => {
    const cached = readDetailCache(buildDetailCacheKey(assetType, symbol, '', lang));
    return cached?.payload || null;
  });
  const [selectedInterval, setSelectedInterval] = useState<string>(() => {
    const cached = readDetailCache(buildDetailCacheKey(assetType, symbol, '', lang));
    return cached?.payload?.interval || '';
  });
  const [isLoading, setIsLoading] = useState<boolean>(() => !readDetailCache(buildDetailCacheKey(assetType, symbol, '', lang)));
  const [isBackgroundFetching, setIsBackgroundFetching] = useState<boolean>(false);
  const [isRefreshingNote, setIsRefreshingNote] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<DetailTabId>('analisa');
  const [copiedBrief, setCopiedBrief] = useState<boolean>(false);
  const [publicFilterStance, setPublicFilterStance] = useState<'all' | 'Bullish' | 'Neutral' | 'Bearish'>('all');
  const [publicSearch, setPublicSearch] = useState<string>('');

  const abortRef = useRef<AbortController | null>(null);
  const detailRef = useRef<AssetDetailPayload | null>(detail);
  const lastAutoRefreshRef = useRef<number>(0);

  useEffect(() => {
    detailRef.current = detail;
  }, [detail]);

  const fetchDetail = useCallback(
    async (intervalOverride?: string, options?: { silent?: boolean; isManual?: boolean }) => {
      const cacheKey = buildDetailCacheKey(assetType, symbol, intervalOverride || '', lang);
      const cached = readDetailCache(cacheKey);
      const hasFreshSoftCache = cached && Date.now() - cached.savedAt < CLIENT_CACHE_SOFT_TTL_MS;

      if (cached && !options?.isManual) {
        setDetail(cached.payload);
        setSelectedInterval(cached.payload.interval);
        setError(null);
        setIsLoading(false);
        if (hasFreshSoftCache && !options?.silent) {
          return;
        }
      }

      let extraHeaders: Record<string, string> = {};
      if (options?.isManual && onRequestManualRefresh) {
        const hdrs = await onRequestManualRefresh(true);
        if (!hdrs) return;
        extraHeaders = hdrs;
      }

      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      const showBlockingLoader = !cached && !detailRef.current && !options?.silent;
      if (showBlockingLoader) {
        setIsLoading(true);
      } else {
        setIsBackgroundFetching(true);
      }
      setError(null);

      try {
        const params = new URLSearchParams({
          type: assetType,
          symbol,
          lang,
        });
        if (intervalOverride) params.set('interval', intervalOverride);
        const resp = await fetch(`/api/market-intelligence/asset-detail?${params.toString()}`, {
          signal: controller.signal,
          headers: extraHeaders,
        });
        const json = (await resp.json()) as AssetDetailPayload & { error?: string };
        if (!resp.ok) {
          throw new Error(json.error || (isEn ? 'Failed to load asset details.' : 'Gagal memuat detail aset.'));
        }
        if (controller.signal.aborted) return;

        setDetail(json);
        setSelectedInterval(json.interval);
        writeDetailCache(buildDetailCacheKey(assetType, symbol, json.interval, lang), json);
        if (!intervalOverride) {
          writeDetailCache(buildDetailCacheKey(assetType, symbol, '', lang), json);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        if (!cached && !detailRef.current) {
          setError(err instanceof Error ? err.message : isEn ? 'Failed to load asset details.' : 'Gagal memuat detail aset.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsBackgroundFetching(false);
        }
      }
    },
    [assetType, symbol, lang, isEn, onRequestManualRefresh],
  );

  const refreshAnalysis = useCallback(
    async (force = false, isManual = false) => {
      if (isRefreshingNote) return;
      let extraHeaders: Record<string, string> = {};
      if (isManual && onRequestManualRefresh) {
        const hdrs = await onRequestManualRefresh(true);
        if (!hdrs) return;
        extraHeaders = hdrs;
      }
      setIsRefreshingNote(true);
      try {
        const params = new URLSearchParams({
          type: assetType,
          symbol,
          lang,
          force: force && isAdmin ? '1' : '0',
        });
        const resp = await fetch(`/api/market-intelligence/asset-analysis?${params.toString()}`, {
          cache: 'no-store',
          headers: extraHeaders,
        });
        const json = (await resp.json()) as {
          analysis?: AssetDeskAnalysis;
          analysisHistory?: AssetDeskAnalysis[];
        };
        if (resp.ok && json.analysis) {
          setDetail((prev) => {
            if (!prev) return prev;
            const next: AssetDetailPayload = {
              ...prev,
              analysis: json.analysis!,
              analysisHistory: json.analysisHistory || prev.analysisHistory,
            };
            writeDetailCache(buildDetailCacheKey(assetType, symbol, next.interval, lang), next);
            writeDetailCache(buildDetailCacheKey(assetType, symbol, '', lang), next);
            return next;
          });
        }
      } catch {
        // Silent retry later
      } finally {
        setIsRefreshingNote(false);
      }
    },
    [assetType, symbol, lang, isAdmin, isRefreshingNote, onRequestManualRefresh],
  );

  useEffect(() => {
    const defaultCached = readDetailCache(buildDetailCacheKey(assetType, symbol, '', lang));
    if (defaultCached) {
      setDetail(defaultCached.payload);
      setSelectedInterval(defaultCached.payload.interval);
      setIsLoading(false);
      setError(null);
    } else {
      setDetail(null);
      setSelectedInterval('');
      setIsLoading(true);
    }
    setExpandedHistoryId(null);
    setPublicFilterStance('all');
    setPublicSearch('');
    setActiveSection('analisa');
    void fetchDetail(undefined, { silent: Boolean(defaultCached) });
    window.scrollTo({ top: 0, behavior: 'smooth' });

    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [assetType, symbol, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  // Admin-visible countdown clock & throttled automatic background refresh
  useEffect(() => {
    const timer = setInterval(() => {
      const current = Date.now();
      if (isAdmin) {
        setNowMs(current);
      }
      const nextDue = detailRef.current?.analysis?.nextUpdateAtMs;
      if (
        nextDue &&
        current >= nextDue + 2000 &&
        current - lastAutoRefreshRef.current > 30_000
      ) {
        lastAutoRefreshRef.current = current;
        void refreshAnalysis(false);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [isAdmin, refreshAnalysis]);

  const handleIntervalChange = (nextInterval: string) => {
    setSelectedInterval(nextInterval);
    void fetchDetail(nextInterval);
  };

  const technicals = useMemo(
    () => (detail ? analyzeCandles(detail.candles, detail.price, isEn) : null),
    [detail, isEn],
  );

  const filteredPublicHistory = useMemo(() => {
    if (!detail) return [];
    const q = publicSearch.trim().toLowerCase();
    return detail.analysisHistory.filter((item) => {
      if (publicFilterStance !== 'all' && item.stance !== publicFilterStance) return false;
      if (!q) return true;
      return (
        item.headline.toLowerCase().includes(q) ||
        item.tldr.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q) ||
        item.technicalView.toLowerCase().includes(q)
      );
    });
  }, [detail, publicFilterStance, publicSearch]);

  const handleCopyBrief = useCallback(async () => {
    if (!detail) return;
    const lines = [
      `${detail.displaySymbol} — ${detail.name} (${detail.categoryLabel})`,
      `${isEn ? 'Price' : 'Harga'}: ${formatPriceValue(detail.price, detail.priceUnit)} (${detail.change1dPct >= 0 ? '+' : ''}${detail.change1dPct.toFixed(2)}%)`,
      technicals
        ? `RSI(14): ${technicals.rsi14.toFixed(1)} | EMA20: ${formatPriceValue(technicals.ema20, detail.priceUnit)} | EMA50: ${formatPriceValue(technicals.ema50, detail.priceUnit)} | ATR: ${technicals.atrPct.toFixed(2)}%`
        : '',
      `Support: ${detail.analysis.keyLevels.support} | Resistance: ${detail.analysis.keyLevels.resistance} | Invalidasi: ${detail.analysis.keyLevels.invalidation}`,
      `${detail.analysis.headline}`,
      `${detail.analysis.tldr}`,
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedBrief(true);
      setTimeout(() => setCopiedBrief(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  }, [detail, technicals, isEn]);

  const handleExportCsv = useCallback(() => {
    if (!detail || detail.candles.length === 0) return;
    const header = 'timestamp,datetime,open,high,low,close,volume\n';
    const body = detail.candles
      .map(
        (c) =>
          `${c.time},${new Date(c.time).toISOString()},${c.open},${c.high},${c.low},${c.close},${c.volume}`,
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${detail.symbol}_${detail.interval}_candles.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, [detail]);

  if (isLoading && !detail) {
    return <AssetDetailSkeleton symbol={symbol} onBack={onBack} isEn={isEn} />;
  }

  if (error && !detail) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {isEn ? 'Back to asset list' : 'Kembali ke daftar aset'}
        </button>
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-center space-y-3">
          <ShieldAlert className="w-7 h-7 text-rose-500 mx-auto" />
          <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
          <button
            type="button"
            onClick={() => void fetchDetail(undefined, { isManual: true })}
            className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
          >
            {isEn ? 'Retry' : 'Coba Lagi'}
          </button>
        </div>
      </div>
    );
  }

  if (!detail) return null;

  const { analysis } = detail;
  const countdown = formatCountdown(analysis.nextUpdateAtMs, nowMs);
  const publishedTime = new Date(analysis.generatedAtMs).toLocaleString(isEn ? 'en-US' : 'id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  const isPositiveMove = detail.change1dPct >= 0;
  const stanceColor =
    analysis.stance === 'Bullish'
      ? 'text-emerald-600 dark:text-emerald-400 border-emerald-500/40 bg-emerald-500/10'
      : analysis.stance === 'Bearish'
      ? 'text-rose-600 dark:text-rose-400 border-rose-500/40 bg-rose-500/10'
      : 'text-amber-600 dark:text-amber-400 border-amber-500/40 bg-amber-500/10';
  const stanceLabel =
    analysis.stance === 'Bullish'
      ? isEn ? 'Bullish Bias' : 'Cenderung Naik (Bullish)'
      : analysis.stance === 'Bearish'
      ? isEn ? 'Bearish Bias' : 'Waspada Turun (Bearish)'
      : isEn ? 'Neutral / Range' : 'Netral / Tunggu Konfirmasi';

  const consensusLabel = technicals
    ? technicals.overallScore >= 50
      ? isEn ? 'Strong Bullish' : 'Bullish Kuat'
      : technicals.overallScore >= 25
      ? isEn ? 'Bullish Lean' : 'Cenderung Naik'
      : technicals.overallScore <= -50
      ? isEn ? 'Strong Bearish' : 'Bearish Kuat'
      : technicals.overallScore <= -25
      ? isEn ? 'Bearish Lean' : 'Cenderung Turun'
      : isEn ? 'Neutral' : 'Netral'
    : '—';

  return (
    <div className="space-y-4">
      {/* Subtle top progress bar when silently refreshing */}
      {isBackgroundFetching && (
        <div className="h-0.5 w-full rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800">
          <div className="h-full w-1/3 bg-emerald-500 animate-pulse" />
        </div>
      )}

      {/* Top navigation & action bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {isEn ? 'Back to List' : 'Kembali ke Daftar'}
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {/* Admin-only next update countdown */}
          {isAdmin && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-[11px] font-mono text-slate-600 dark:text-slate-300">
              <Clock className="w-3.5 h-3.5 text-emerald-500" />
              <span>{isEn ? 'Next desk note:' : 'Catatan berikutnya:'}</span>
              <strong className="text-slate-900 dark:text-slate-100">{countdown}</strong>
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleCopyBrief()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            title={isEn ? 'Copy summary brief' : 'Salin ringkasan analisa'}
          >
            {copiedBrief ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{copiedBrief ? (isEn ? 'Copied' : 'Tersalin') : isEn ? 'Copy' : 'Salin'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            title={isEn ? 'Export OHLCV CSV' : 'Unduh data candle CSV'}
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">CSV</span>
          </button>

          <button
            type="button"
            onClick={() => void refreshAnalysis(isAdmin, true)}
            disabled={isRefreshingNote}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingNote ? 'animate-spin' : ''}`} />
            {isEn ? 'Refresh' : 'Segarkan'}
          </button>

          <button
            type="button"
            onClick={() => onOpenTickerInDemo(detail.demoSymbol)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            {isEn ? 'Open Demo' : 'Buka Demo'}
          </button>
        </div>
      </div>

      {/* Hero Header Card */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                {detail.categoryLabel}
              </span>
              <span>·</span>
              <span>{detail.subtitle}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-2">
              {detail.flag ? <span>{detail.flag}</span> : null}
              <span>{detail.displaySymbol}</span>
              <span className="text-base sm:text-lg font-medium text-slate-500 dark:text-slate-400">
                {detail.name}
              </span>
            </h1>
          </div>

          <div className="flex items-end md:items-center gap-5 font-mono tabular-nums shrink-0">
            <div className="text-left md:text-right">
              <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                {detail.type === 'sovereign' ? (isEn ? '10Y Yield' : 'Imbal Hasil 10Y') : isEn ? 'Latest Price' : 'Harga Terakhir'}
              </div>
              <div className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
                {formatPriceValue(detail.price, detail.priceUnit)}
              </div>
            </div>
            <div className="space-y-1 text-right">
              <div className={`inline-flex items-center gap-1 text-sm font-bold ${isPositiveMove ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {isPositiveMove ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                <span>
                  {detail.type === 'sovereign'
                    ? `${isEn ? 'Real' : 'Riil'} ${detail.change1dPct >= 0 ? '+' : ''}${detail.change1dPct.toFixed(2)}%`
                    : `${detail.change1dPct >= 0 ? '+' : ''}${detail.change1dPct.toFixed(2)}%`}
                </span>
              </div>
              {detail.changeSecondaryLabel && detail.changeSecondaryPct !== undefined && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {detail.changeSecondaryLabel}:{' '}
                  <strong className={detail.changeSecondaryPct >= 0 ? 'text-emerald-500' : 'text-rose-500'}>
                    {detail.changeSecondaryPct >= 0 ? '+' : ''}
                    {detail.type === 'sovereign'
                      ? `${Math.round(detail.changeSecondaryPct * 100)} bps`
                      : `${detail.changeSecondaryPct.toFixed(2)}%`}
                  </strong>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Quick Quantitative Snapshot Strip */}
      {technicals && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isEn ? `Period Return (${selectedInterval})` : `Performa (${selectedInterval})`}
            </div>
            <div className={`text-base font-bold font-mono tabular-nums ${technicals.periodChangePct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {technicals.periodChangePct >= 0 ? '+' : ''}
              {technicals.periodChangePct.toFixed(2)}%
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
              {detail.candles.length} {isEn ? 'bars' : 'candle'}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span>{isEn ? 'Range Pos.' : 'Posisi Rentang'}</span>
              <span className="font-mono text-slate-700 dark:text-slate-200">{technicals.rangePositionPct.toFixed(0)}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-950 overflow-hidden">
              <div
                style={{ width: `${technicals.rangePositionPct}%` }}
                className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-500 to-emerald-500"
              />
            </div>
            <div className="flex justify-between text-[10px] font-mono text-slate-500 truncate">
              <span>{formatPriceValue(technicals.periodLow, detail.priceUnit)}</span>
              <span>{formatPriceValue(technicals.periodHigh, detail.priceUnit)}</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              RSI (14)
            </div>
            <div className={`text-base font-bold font-mono tabular-nums ${
              technicals.rsi14 >= 70 ? 'text-rose-500' : technicals.rsi14 <= 30 ? 'text-emerald-500' : 'text-violet-600 dark:text-violet-400'
            }`}>
              {technicals.rsi14.toFixed(1)}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              {technicals.rsi14 >= 70
                ? isEn ? 'Overbought' : 'Jenuh Beli'
                : technicals.rsi14 <= 30
                ? isEn ? 'Oversold' : 'Jenuh Jual'
                : isEn ? 'Neutral Momentum' : 'Momentum Normal'}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isEn ? 'Volatility (ATR 14)' : 'Volatilitas (ATR 14)'}
            </div>
            <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {technicals.atrPct.toFixed(2)}%
            </div>
            <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
              BBW {technicals.bbWidthPct.toFixed(1)}%
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-1 col-span-2 md:col-span-1">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isEn ? 'Tech Signal' : 'Sinyal Teknikal'}
            </div>
            <div className={`text-sm font-bold ${
              technicals.overallTone === 'bullish'
                ? 'text-emerald-600 dark:text-emerald-400'
                : technicals.overallTone === 'bearish'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}>
              {consensusLabel}
            </div>
            <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
              {technicals.bullishCount}B · {technicals.neutralCount}N · {technicals.bearishCount}S
            </div>
          </div>
        </div>
      )}

      {/* Interactive Chart Card */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CandlestickChart className="w-4 h-4 text-emerald-500" />
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
              {isEn ? `Interactive Chart (${selectedInterval})` : `Grafik Harga & Indikator Live (${selectedInterval})`}
            </h2>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-950 p-1 border border-slate-200 dark:border-slate-800">
            {detail.availableIntervals.map((iv) => (
              <button
                key={iv}
                type="button"
                onClick={() => handleIntervalChange(iv)}
                className={`px-2.5 py-1 rounded text-[11px] font-mono font-semibold transition-colors cursor-pointer ${
                  selectedInterval === iv
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {iv.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <InteractiveCandleChart
          candles={detail.candles}
          technicals={technicals}
          unit={detail.priceUnit}
          isEn={isEn}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            {isEn
              ? 'Toggle EMA20, EMA50, Bollinger Bands, S/R levels, or RSI sub-panel directly above.'
              : 'Aktifkan EMA20, EMA50, Bollinger Bands, S/R, atau panel RSI langsung di atas grafik.'}
          </span>
          {detail.high24h !== undefined && detail.low24h !== undefined && (
            <span className="font-mono tabular-nums">
              {isEn ? '24h Range:' : 'Rentang 24J:'} {formatPriceValue(detail.low24h, detail.priceUnit)} – {formatPriceValue(detail.high24h, detail.priceUnit)}
            </span>
          )}
        </div>
      </section>

      {/* Section navigation tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        {(
          [
            { id: 'analisa', label: isEn ? 'Analyst Memo' : 'Analisa Desk', icon: BookOpen },
            { id: 'teknikal', label: isEn ? 'Technicals & Risk' : 'Teknikal & Kalkulator', icon: SlidersHorizontal },
            { id: 'fundamental', label: isEn ? 'Fundamentals' : 'Fundamental Lengkap', icon: Layers },
            { id: 'narasi', label: isEn ? 'Narrative & Catalysts' : 'Narasi & Katalis', icon: Compass },
            { id: 'publik', label: isEn ? `Public Analysis (${detail.analysisHistory.length})` : `Analisa Publik (${detail.analysisHistory.length})`, icon: Gauge },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-500/50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* SECTION 1: Desk Analysis */}
      {activeSection === 'analisa' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <article className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-600/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold text-sm flex items-center justify-center shrink-0">
                  {getInitials(analysis.authorName)}
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {analysis.authorName}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {analysis.authorRole} · {isEn ? `Edition #${analysis.editionNumber}` : `Edisi #${analysis.editionNumber}`} · {publishedTime}
                  </div>
                </div>
              </div>
              <div className={`px-3 py-1 rounded-md border text-xs font-semibold ${stanceColor}`}>
                {stanceLabel}
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 leading-snug">
                {analysis.headline}
              </h2>
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed font-medium bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
                {analysis.tldr}
              </p>
            </div>

            <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              <div className="space-y-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isEn ? '1. Technical Structure & Price Read' : '1. Struktur Harga & Teknikal'}
                </h3>
                <p>{analysis.technicalView}</p>
              </div>
              <div className="space-y-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isEn ? '2. Fundamental & Liquidity Backdrop' : '2. Fundamental & Likuiditas'}
                </h3>
                <p>{analysis.fundamentalView}</p>
              </div>
              <div className="space-y-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isEn ? '3. Market Narrative & Institutional Flow' : '3. Narasi Pasar & Arus Institusi'}
                </h3>
                <p>{analysis.narrativeView}</p>
              </div>
              <div className="space-y-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isEn ? '4. Positioning & Range Behaviour' : '4. Posisi Pelaku Pasar'}
                </h3>
                <p>{analysis.positioningRead}</p>
              </div>
            </div>

            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <Target className="w-4 h-4" />
                <span>{isEn ? 'Desk Execution Perspective' : 'Sudut Pandang Eksekusi'}</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {analysis.actionIdea}
              </p>
            </div>
          </article>

          <aside className="lg:col-span-4 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {isEn ? 'Desk Conviction' : 'Tingkat Keyakinan Desk'}
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-slate-100">{analysis.conviction}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-950 overflow-hidden">
                <div
                  style={{ width: `${analysis.conviction}%` }}
                  className={`h-full rounded-full ${
                    analysis.stance === 'Bullish'
                      ? 'bg-emerald-500'
                      : analysis.stance === 'Bearish'
                      ? 'bg-rose-500'
                      : 'bg-amber-500'
                  }`}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>{isEn ? 'Horizon' : 'Horizon'}: {analysis.horizon}</span>
                <span>{isEn ? 'Public Analysis' : 'Analisa Publik Berkala'}</span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isEn ? 'Key Reference Levels' : 'Level Kunci Acuan'}
              </h3>
              <div className="space-y-2 text-xs font-mono tabular-nums">
                <div className="flex items-center justify-between rounded-lg bg-rose-500/10 border border-rose-500/20 px-3 py-2">
                  <span className="font-sans font-medium text-rose-600 dark:text-rose-400">Resistance</span>
                  <strong className="text-slate-900 dark:text-slate-100">{analysis.keyLevels.resistance}</strong>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-3 py-2">
                  <span className="font-sans font-medium text-emerald-600 dark:text-emerald-400">Support</span>
                  <strong className="text-slate-900 dark:text-slate-100">{analysis.keyLevels.support}</strong>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2">
                  <span className="font-sans font-medium text-slate-600 dark:text-slate-400">
                    {isEn ? 'Invalidation' : 'Batas Invalidasi'}
                  </span>
                  <strong className="text-amber-600 dark:text-amber-400">{analysis.keyLevels.invalidation}</strong>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isEn ? 'Upcoming Catalysts' : 'Katalis yang Dipantau'}
              </h3>
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {analysis.catalysts.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                <ShieldAlert className="w-4 h-4" />
                <span>{isEn ? 'Risk Note' : 'Catatan Risiko'}</span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">{analysis.riskNote}</p>
            </div>
          </aside>
        </div>
      )}

      {/* SECTION 2: Quantitative Technicals, Pivots, Fibonacci & Risk Calculator */}
      {activeSection === 'teknikal' && technicals && (
        <div className="space-y-5">
          {/* Technical consensus scorecard */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isEn ? 'Indicator Consensus' : 'Konsensus Indikator'}
                </div>
                <div className={`text-2xl font-bold ${
                  technicals.overallTone === 'bullish'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : technicals.overallTone === 'bearish'
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}>
                  {consensusLabel}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isEn
                    ? `Calculated live from ${detail.candles.length} ${selectedInterval} bars.`
                    : `Dihitung langsung dari ${detail.candles.length} candle ${selectedInterval}.`}
                </p>
              </div>

              <div className="space-y-2">
                <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-950 overflow-hidden flex">
                  <div
                    style={{ width: `${(technicals.bullishCount / technicals.signals.length) * 100}%` }}
                    className="bg-emerald-500 h-full"
                  />
                  <div
                    style={{ width: `${(technicals.neutralCount / technicals.signals.length) * 100}%` }}
                    className="bg-amber-400 h-full"
                  />
                  <div
                    style={{ width: `${(technicals.bearishCount / technicals.signals.length) * 100}%` }}
                    className="bg-rose-500 h-full"
                  />
                </div>
                <div className="grid grid-cols-3 text-center text-xs font-mono">
                  <div className="text-emerald-600 dark:text-emerald-400 font-bold">{technicals.bullishCount} Bull</div>
                  <div className="text-amber-600 dark:text-amber-400 font-bold">{technicals.neutralCount} Neutral</div>
                  <div className="text-rose-600 dark:text-rose-400 font-bold">{technicals.bearishCount} Bear</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono border-t border-slate-100 dark:border-slate-800 pt-3">
                <div>
                  <span className="font-sans text-[10px] text-slate-500 block">EMA 20 / 50</span>
                  <strong className="text-slate-900 dark:text-slate-100">
                    {formatPriceValue(technicals.ema20, detail.priceUnit)}
                  </strong>
                </div>
                <div>
                  <span className="font-sans text-[10px] text-slate-500 block">Vol Ratio (20)</span>
                  <strong className="text-slate-900 dark:text-slate-100">
                    {technicals.volumeRatio20 !== null ? `${technicals.volumeRatio20.toFixed(2)}x` : '—'}
                  </strong>
                </div>
              </div>
            </section>

            <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {isEn ? 'Live Technical Signal Matrix' : 'Matriks Sinyal Indikator Live'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {technicals.signals.map((sig) => (
                  <div
                    key={sig.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">{sig.label}</div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {sig.value} · {sig.detail}
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${toneBadgeClass(sig.signal)}`}>
                      {sig.signal === 'bullish' ? 'Bull' : sig.signal === 'bearish' ? 'Bear' : 'Netral'}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Pivots & Fibonacci tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {isEn ? 'Classic Pivot Points' : 'Level Pivot Klasik'}
              </h3>
              <div className="space-y-2 text-xs font-mono tabular-nums">
                {[
                  { label: 'Resistance 2 (R2)', value: technicals.pivots.r2, tone: 'text-rose-500' },
                  { label: 'Resistance 1 (R1)', value: technicals.pivots.r1, tone: 'text-rose-400' },
                  { label: 'Pivot Point (P)', value: technicals.pivots.p, tone: 'text-amber-500' },
                  { label: 'Support 1 (S1)', value: technicals.pivots.s1, tone: 'text-emerald-400' },
                  { label: 'Support 2 (S2)', value: technicals.pivots.s2, tone: 'text-emerald-500' },
                ].map((row) => {
                  const distPct = ((row.value - detail.price) / Math.max(1e-9, detail.price)) * 100;
                  return (
                    <div
                      key={row.label}
                      className="flex items-center justify-between rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2"
                    >
                      <span className={`font-sans font-semibold ${row.tone}`}>{row.label}</span>
                      <div className="flex items-center gap-3">
                        <strong className="text-slate-900 dark:text-slate-100">{formatPriceValue(row.value, detail.priceUnit)}</strong>
                        <span className="text-[10px] text-slate-500 w-14 text-right">
                          {distPct >= 0 ? '+' : ''}
                          {distPct.toFixed(2)}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {isEn ? `Fibonacci Retracement (${selectedInterval} Swing)` : `Fibonacci Retracement (Ayunan ${selectedInterval})`}
              </h3>
              <div className="space-y-2 text-xs font-mono tabular-nums">
                {technicals.fibonacci.map((fib) => {
                  const distPct = ((fib.price - detail.price) / Math.max(1e-9, detail.price)) * 100;
                  return (
                    <div
                      key={fib.ratio}
                      className="flex items-center justify-between rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2"
                    >
                      <div>
                        <span className="font-bold text-indigo-600 dark:text-indigo-400 mr-2">{fib.ratio}</span>
                        <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400">{fib.label}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <strong className="text-slate-900 dark:text-slate-100">{formatPriceValue(fib.price, detail.priceUnit)}</strong>
                        <span className="text-[10px] text-slate-500 w-14 text-right">
                          {distPct >= 0 ? '+' : ''}
                          {distPct.toFixed(2)}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          <RiskPositionCalculator
            detail={detail}
            technicals={technicals}
            isEn={isEn}
            onOpenTickerInDemo={onOpenTickerInDemo}
          />
        </div>
      )}

      {/* SECTION 3: Fundamentals */}
      {activeSection === 'fundamental' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {detail.fundamentals.map((metric) => (
              <div
                key={metric.label}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1"
              >
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{metric.label}</div>
                <div
                  className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
                    metric.tone === 'positive'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : metric.tone === 'negative'
                      ? 'text-rose-600 dark:text-rose-400'
                      : metric.tone === 'amber'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {metric.value}
                </div>
                {metric.sublabel && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">{metric.sublabel}</div>
                )}
              </div>
            ))}
          </div>

          {detail.cryptoExtras && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-emerald-500" />
                    {isEn ? 'Estimated Liquidation Clusters' : 'Klaster Estimasi Likuidasi'}
                  </h3>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {detail.cryptoExtras.crowdingSignal}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs font-mono tabular-nums">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-left font-sans">
                        <th className="py-1.5 font-medium">Lev</th>
                        <th className="py-1.5 font-medium text-right">Long Liq</th>
                        <th className="py-1.5 font-medium text-right">Short Liq</th>
                        <th className="py-1.5 font-medium text-right">Pool (L/S)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {detail.cryptoExtras.liquidationBands.map((b) => {
                        const tot = Math.max(1, b.longPoolUsd + b.shortPoolUsd);
                        const longShare = (b.longPoolUsd / tot) * 100;
                        return (
                          <tr key={b.leverage}>
                            <td className="py-2 font-bold text-slate-900 dark:text-slate-100">{b.leverage}</td>
                            <td className="py-2 text-right text-rose-500">{formatPriceValue(b.longLiqPrice, 'USD')}</td>
                            <td className="py-2 text-right text-emerald-500">{formatPriceValue(b.shortLiqPrice, 'USD')}</td>
                            <td className="py-2 text-right">
                              <div className="text-slate-600 dark:text-slate-300">
                                {formatCompactUsd(b.longPoolUsd)} / {formatCompactUsd(b.shortPoolUsd)}
                              </div>
                              <div className="mt-1 h-1.5 rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-800">
                                <div style={{ width: `${longShare}%` }} className="bg-rose-500 h-full" />
                                <div style={{ width: `${100 - longShare}%` }} className="bg-emerald-500 h-full" />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-500" />
                  {isEn ? 'Exchange Funding & OI Comparison' : 'Perbandingan Funding & OI Antar Bursa'}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs font-mono tabular-nums">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-left font-sans">
                        <th className="py-1.5 font-medium">Exchange</th>
                        <th className="py-1.5 font-medium text-right">8h Funding</th>
                        <th className="py-1.5 font-medium text-right">APR %</th>
                        <th className="py-1.5 font-medium text-right">Est. OI</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {detail.cryptoExtras.venueComparison.map((v) => (
                        <tr key={v.exchange}>
                          <td className="py-2 font-sans font-medium text-slate-800 dark:text-slate-200">{v.exchange}</td>
                          <td className={`py-2 text-right ${v.fundingRatePct >= 0.01 ? 'text-amber-500' : v.fundingRatePct < 0 ? 'text-emerald-500' : 'text-slate-600 dark:text-slate-300'}`}>
                            {v.fundingRatePct >= 0 ? '+' : ''}{v.fundingRatePct.toFixed(4)}%
                          </td>
                          <td className="py-2 text-right text-slate-600 dark:text-slate-400">
                            {v.annualizedAprPct >= 0 ? '+' : ''}{v.annualizedAprPct.toFixed(1)}%
                          </td>
                          <td className="py-2 text-right text-slate-900 dark:text-slate-100">{formatCompactUsd(v.oiUsd)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {detail.sovereignExtras && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isEn ? `Fiscal & Monetary Outlook — ${detail.sovereignExtras.country}` : `Prospek Fiskal & Moneter — ${detail.sovereignExtras.country}`}
                </h3>
                <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                  {isEn ? 'Real Yield' : 'Yield Riil'}: {detail.sovereignExtras.realYieldPct >= 0 ? '+' : ''}{detail.sovereignExtras.realYieldPct.toFixed(2)}%
                </span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {detail.sovereignExtras.outlook}
              </p>
            </section>
          )}
        </div>
      )}

      {/* SECTION 4: Narrative & Related Assets */}
      {activeSection === 'narasi' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                {detail.narrative.sectorTheme}
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {isEn ? 'Sector Narrative & Institutional Read' : 'Narasi Sektor & Perspektif Institusi'}
              </h2>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {detail.narrative.thesisSummary}
            </p>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isEn ? 'Macro Drivers' : 'Pendorong Makro Utama'}
              </h3>
              <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                {detail.narrative.macroDrivers.map((d, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-2 shrink-0" />
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-1">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {isEn ? 'What Institutional Desks Watch' : 'Yang Dipantau Meja Institusi'}
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {detail.narrative.institutionalAngle}
              </p>
            </div>
          </section>

          <aside className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {isEn ? 'Related Assets' : 'Aset Sejenis'}
            </h3>
            <div className="space-y-2">
              {detail.relatedAssets.length === 0 ? (
                <p className="text-xs text-slate-500">{isEn ? 'No peer assets listed.' : 'Belum ada aset pembanding.'}</p>
              ) : (
                detail.relatedAssets.map((rel) => (
                  <button
                    key={`${rel.type}-${rel.symbol}`}
                    type="button"
                    onClick={() => onSelectAsset(rel.type, rel.symbol)}
                    className="w-full flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-emerald-500/60 px-3 py-2.5 text-left transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{rel.label}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[160px]">{rel.subtitle}</div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{rel.priceText}</div>
                      <div className={`text-[11px] ${rel.changePct >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {rel.changePct >= 0 ? '+' : ''}{rel.changePct.toFixed(2)}%
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </aside>
        </div>
      )}

      {/* SECTION 5: Analisa Publik */}
      {activeSection === 'publik' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isEn ? 'Public Analysis Archive' : 'Arsip Analisa Publik'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Review published analyst editions and compare how conviction evolved over time.'
                  : 'Tinjau edisi analisa publik yang dirilis dan pantau perubahan pandangan analis dari waktu ke waktu.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={publicSearch}
                  onChange={(e) => setPublicSearch(e.target.value)}
                  placeholder={isEn ? 'Filter notes...' : 'Cari analisa...'}
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500 w-40 sm:w-44"
                />
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-[11px] font-semibold">
                {(['all', 'Bullish', 'Neutral', 'Bearish'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setPublicFilterStance(st)}
                    className={`px-2.5 py-1.5 cursor-pointer ${
                      publicFilterStance === st
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {st === 'all' ? (isEn ? 'All' : 'Semua') : st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredPublicHistory.length === 0 ? (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-6 text-center text-xs text-slate-500">
              {isEn ? 'No public analysis matches your filter.' : 'Tidak ada analisa publik yang cocok dengan filter.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredPublicHistory.map((item) => {
                const isOpen = expandedHistoryId === item.id || (expandedHistoryId === null && item.id === analysis.id);
                const ts = new Date(item.generatedAtMs).toLocaleString(isEn ? 'en-US' : 'id-ID', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const badgeTone: SignalTone =
                  item.stance === 'Bullish' ? 'bullish' : item.stance === 'Bearish' ? 'bearish' : 'neutral';
                return (
                  <div
                    key={item.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedHistoryId(isOpen ? '' : item.id)}
                      className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                            #{item.editionNumber}
                          </span>
                          <span>{ts}</span>
                          <span>·</span>
                          <span className="font-medium text-slate-700 dark:text-slate-200">{item.authorName}</span>
                          <span className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${toneBadgeClass(badgeTone)}`}>
                            {item.stance} ({item.conviction}%)
                          </span>
                        </div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                          {item.headline}
                        </div>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 pt-2 border-t border-slate-200/70 dark:border-slate-800/70 space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{item.tldr}</p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                          <div className="space-y-1">
                            <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[10px]">
                              {isEn ? 'Technical View' : 'Pandangan Teknikal'}
                            </span>
                            <p>{item.technicalView}</p>
                          </div>
                          <div className="space-y-1">
                            <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[10px]">
                              {isEn ? 'Fundamental View' : 'Pandangan Fundamental'}
                            </span>
                            <p>{item.fundamentalView}</p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2 pt-1 font-mono text-[11px]">
                          <span className="px-2 py-1 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            Support: {item.keyLevels.support}
                          </span>
                          <span className="px-2 py-1 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400">
                            Resistance: {item.keyLevels.resistance}
                          </span>
                          <span className="px-2 py-1 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400">
                            Invalidasi: {item.keyLevels.invalidation}
                          </span>
                        </div>
                        <p className="text-xs italic text-slate-600 dark:text-slate-400">{item.actionIdea}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
