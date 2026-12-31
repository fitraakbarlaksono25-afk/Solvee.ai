import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Brush,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Circle,
  Clock,
  Columns2,
  Crosshair,
  Eye,
  EyeOff,
  GitBranch,
  GitCommitHorizontal,
  Layers,
  Lock,
  Magnet,
  Maximize2,
  Minimize2,
  Minus,
  MousePointer2,
  MoveHorizontal,
  Palette,
  Percent,
  Plus,
  Redo2,
  RotateCcw,
  Ruler,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  TrendingDown,
  TrendingUp,
  Type,
  Undo2,
  Unlock,
  Volume2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ScrollableSubMenu } from './ScrollableSubMenu';
import type {
  AppliedChartStrategyPreset,
  AssetCurrency,
  AssetInceptionMeta,
  ChartAnchorPoint,
  ChartDrawingObject,
  ChartOverlayId,
  ChartStyleId,
  ChartSubPaneId,
  DemoPosition,
  DrawingToolId,
  FibLevelConfig,
  FibonacciLevels,
  OhlcCandle,
  TradeSide,
} from '../types/trading';
import { computeTechnicalIndicators } from '../utils/technicalIndicators';
import { formatPrice } from '../utils/tradeMath';

export interface ChartAppearanceConfig {
  bullColor: string;
  bearColor: string;
  bgTheme: 'tradingview_dark' | 'oled_black' | 'midnight_blue' | 'slate_dark' | 'clean_light';
  gridStyle: 'dashed' | 'dotted' | 'solid' | 'none';
  gridOpacity: number;
  showCountdown: boolean;
  showWatermark: boolean;
  showQuickTradeBar: boolean;
}

export interface ChartPriceAlert {
  id: string;
  price: number;
  label: string;
  createdAt: string;
}

export const CHART_THEME_PRESETS = [
  { id: 'tv_dark', name: 'TradingView Dark', bullColor: '#089981', bearColor: '#f23645', bgTheme: 'tradingview_dark' as const, gridStyle: 'dashed' as const },
  { id: 'cyberpunk', name: 'Matrix Cyberpunk', bullColor: '#06b6d4', bearColor: '#f43f5e', bgTheme: 'oled_black' as const, gridStyle: 'dotted' as const },
  { id: 'wallstreet', name: 'Wall Street Classic', bullColor: '#16a34a', bearColor: '#dc2626', bgTheme: 'midnight_blue' as const, gridStyle: 'dashed' as const },
  { id: 'sunset', name: 'Sunset Amber', bullColor: '#f59e0b', bearColor: '#8b5cf6', bgTheme: 'slate_dark' as const, gridStyle: 'dashed' as const },
  { id: 'light', name: 'Studio Light', bullColor: '#059669', bearColor: '#e11d48', bgTheme: 'clean_light' as const, gridStyle: 'dashed' as const },
];

export const BG_THEME_COLORS = {
  tradingview_dark: { bg: '#131722', grid: '#2a2e39', text: '#d1d4dc', panel: '#1e222d' },
  oled_black: { bg: '#030712', grid: '#1e293b', text: '#f1f5f9', panel: '#0f172a' },
  midnight_blue: { bg: '#0b1120', grid: '#1e293b', text: '#e2e8f0', panel: '#0f172a' },
  slate_dark: { bg: '#0f172a', grid: '#334155', text: '#e2e8f0', panel: '#1e293b' },
  clean_light: { bg: '#ffffff', grid: '#e2e8f0', text: '#0f172a', panel: '#f8fafc' },
};

export const COMMON_CANDLE_COLORS = {
  bullish: [
    { label: 'TradingView Teal', hex: '#089981' },
    { label: 'Emerald Classic', hex: '#16a34a' },
    { label: 'Neon Cyan', hex: '#06b6d4' },
    { label: 'Lime Green', hex: '#84cc16' },
    { label: 'Clean White', hex: '#ffffff' },
  ],
  bearish: [
    { label: 'TradingView Red', hex: '#f23645' },
    { label: 'Crimson Rose', hex: '#dc2626' },
    { label: 'Hot Pink / Magenta', hex: '#f43f5e' },
    { label: 'Sunset Orange', hex: '#f97316' },
    { label: 'Dark Slate', hex: '#475569' },
  ],
};

function computeCandleCountdown(tf: string): string {
  const now = Date.now();
  const tfMsMap: Record<string, number> = {
    '1m': 60 * 1000,
    '5m': 5 * 60 * 1000,
    '15m': 15 * 60 * 1000,
    '1H': 60 * 60 * 1000,
    '4H': 4 * 60 * 60 * 1000,
    '1D': 24 * 60 * 60 * 1000,
    '1W': 7 * 24 * 60 * 60 * 1000,
  };
  const step = tfMsMap[tf] || 4 * 60 * 60 * 1000;
  const remainingMs = step - (now % step);
  const totalSec = Math.floor(remainingMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) {
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

interface ProTradingChartProps {
  symbol: string;
  timeframe?: string;
  currency: AssetCurrency;
  candles: OhlcCandle[];
  currentPrice: number;
  fibonacci?: FibonacciLevels;
  activePositions?: DemoPosition[];
  suggestedEntry?: number | null;
  suggestedTp?: number | null;
  suggestedSl?: number | null;
  onApplyChartSetup?: (setup: {
    side: TradeSide;
    entryPrice: number;
    takeProfitPrice?: number;
    stopLossPrice?: number;
  }) => void;
  onChangeTimeframe?: (tf: string) => void;
  onQuickTrade?: (side: TradeSide, leverage?: number) => void;
  activeStrategyPreset?: AppliedChartStrategyPreset | null;
  onClearStrategyPreset?: () => void;
  inceptionMeta?: AssetInceptionMeta;
  isLoadingHistory?: boolean;
  hasMoreHistory?: boolean;
  onLoadMoreHistory?: (beforeTimestamp: number) => void;
  onRequestAllTime?: () => void;
}

const DRAWING_COLORS = [
  { id: '#10b981', label: 'Emerald' },
  { id: '#0ea5e9', label: 'Sky' },
  { id: '#f59e0b', label: 'Amber' },
  { id: '#ef4444', label: 'Rose' },
  { id: '#8b5cf6', label: 'Violet' },
  { id: '#475569', label: 'Slate' },
];

const OVERLAY_DEFINITIONS: Array<{
  id: ChartOverlayId;
  label: string;
  category: 'Moving Average' | 'Volatilitas & Tren' | 'Level Harga';
  color: string;
}> = [
  { id: 'ema9', label: 'EMA 9', category: 'Moving Average', color: '#d97706' },
  { id: 'ema20', label: 'EMA 20', category: 'Moving Average', color: '#2563eb' },
  { id: 'ema50', label: 'EMA 50', category: 'Moving Average', color: '#a855f7' },
  { id: 'ema200', label: 'EMA 200', category: 'Moving Average', color: '#ef4444' },
  { id: 'sma20', label: 'SMA 20', category: 'Moving Average', color: '#0891b2' },
  { id: 'sma50', label: 'SMA 50', category: 'Moving Average', color: '#ec4899' },
  { id: 'vwap', label: 'VWAP', category: 'Moving Average', color: '#0d9488' },
  { id: 'bb', label: 'Bollinger Bands (20,2)', category: 'Volatilitas & Tren', color: '#64748b' },
  { id: 'keltner', label: 'Keltner Channel (20,2×ATR)', category: 'Volatilitas & Tren', color: '#06b6d4' },
  { id: 'donchian', label: 'Donchian Channel (20)', category: 'Volatilitas & Tren', color: '#f97316' },
  { id: 'supertrend', label: 'Supertrend (10,3)', category: 'Volatilitas & Tren', color: '#10b981' },
  { id: 'sar', label: 'Parabolic SAR', category: 'Volatilitas & Tren', color: '#f59e0b' },
  { id: 'ichimoku', label: 'Ichimoku Cloud', category: 'Volatilitas & Tren', color: '#6366f1' },
  { id: 'pivots', label: 'Pivot Points (P/R/S)', category: 'Level Harga', color: '#0284c7' },
  { id: 'auto_fib', label: 'Auto Fibonacci', category: 'Level Harga', color: '#8b5cf6' },
  { id: 'fvg', label: 'Fair Value Gaps (SMC)', category: 'Level Harga', color: '#14b8a6' },
  { id: 'sr_zones', label: 'Auto S&R Swing Zones', category: 'Level Harga', color: '#e11d48' },
];

const SUB_PANE_DEFINITIONS: Array<{ id: ChartSubPaneId; label: string }> = [
  { id: 'volume', label: 'Volume + MA(20)' },
  { id: 'rsi', label: 'RSI (14)' },
  { id: 'macd', label: 'MACD (12,26,9)' },
  { id: 'stoch', label: 'Stochastic (14,3,3)' },
  { id: 'atr', label: 'ATR (14)' },
  { id: 'adx', label: 'ADX / DMI (14)' },
  { id: 'obv', label: 'OBV' },
  { id: 'cci', label: 'CCI (20)' },
];

const DRAWING_TOOLS: Array<{
  id: DrawingToolId;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'cursor', label: 'Crosshair / Geser', hint: 'Hover harga, pilih gambar, atau geser chart', icon: Crosshair },
  { id: 'trendline', label: 'Trend Line', hint: 'Klik 2 titik untuk garis tren', icon: TrendingUp },
  { id: 'extended_line', label: 'Extended Line', hint: 'Klik 2 titik, garis tak terbatas kiri & kanan', icon: MoveHorizontal },
  { id: 'ray', label: 'Ray (Sinar)', hint: 'Klik 2 titik, garis memanjang ke kanan', icon: GitCommitHorizontal },
  { id: 'arrow', label: 'Arrow Callout', hint: 'Klik 2 titik untuk panah arah breakout/impuls', icon: ArrowUpRight },
  { id: 'hline', label: 'Horizontal Line', hint: 'Klik 1x untuk garis Support/Resistance', icon: Minus },
  { id: 'vline', label: 'Vertical Line', hint: 'Klik 1x untuk penanda waktu vertikal', icon: Activity },
  { id: 'channel', label: 'Parallel Channel', hint: 'Klik 2 titik dasar lalu titik ke-3 lebar kanal', icon: Columns2 },
  { id: 'pitchfork', label: 'Andrews Pitchfork', hint: 'Klik 3 titik swing (pivot A, high B, low C)', icon: GitBranch },
  { id: 'fib', label: 'Fib Retracement', hint: 'Klik Swing High/Low ke Swing lawan', icon: Percent },
  { id: 'fib_ext', label: 'Fib Extension (3-Pt)', hint: 'Klik 3 titik (A->B->C) untuk target 1.272/1.618/2.618', icon: Sparkles },
  { id: 'rect', label: 'Zona S&R (Box)', hint: 'Klik 2 sudut untuk menggambar area Supply/Demand', icon: Square },
  { id: 'ellipse', label: 'Ellipse / Zona Akumulasi', hint: 'Klik 2 titik untuk menandai area konsolidasi', icon: Circle },
  { id: 'long_pos', label: 'Long Position (R:R)', hint: 'Klik entry untuk kotak Long TP/SL ala TradingView', icon: TrendingUp },
  { id: 'short_pos', label: 'Short Position (R:R)', hint: 'Klik entry untuk kotak Short TP/SL ala TradingView', icon: TrendingDown },
  { id: 'measure', label: 'Pengukur Harga & Bar', hint: 'Klik 2 titik untuk ukur % perubahan & jumlah bar', icon: Ruler },
  { id: 'price_range', label: 'Price Range Vertikal', hint: 'Klik 2 harga untuk ukur delta nominal & % bersih', icon: SlidersHorizontal },
  { id: 'brush', label: 'Kuas Bebas', hint: 'Tahan dan geser untuk menggambar bebas', icon: Brush },
  { id: 'text', label: 'Catatan Teks', hint: 'Klik pada grafik untuk menambahkan catatan', icon: Type },
  { id: 'info_line', label: 'Info Line', hint: 'Klik 2 titik: tampilkan Δharga, Δ%, Δbar & Δwaktu ala TradingView', icon: Ruler },
  { id: 'fib_fan', label: 'Fibonacci Fan', hint: 'Klik Swing High lalu Swing Low: proyeksi fan rasio 0.236–0.786', icon: GitBranch },
  { id: 'fib_arcs', label: 'Fibonacci Arcs', hint: 'Klik 2 titik untuk busur konsentris Fibonacci', icon: Circle },
  { id: 'fib_channel', label: 'Fibonacci Channel', hint: 'Klik 3 titik: kanal paralel dengan level rasio Fib', icon: Columns2 },
  { id: 'xabcd', label: 'Harmonic XABCD', hint: 'Klik 5 titik X-A-B-C-D untuk memetakan pola harmonik', icon: GitCommitHorizontal },
  { id: 'elliott_impulse', label: 'Elliott Impulse (1-5)', hint: 'Klik 6 titik untuk melabeli gelombang impuls 0-1-2-3-4-5', icon: TrendingUp },
  { id: 'elliott_correction', label: 'Elliott Correction (ABC)', hint: 'Klik 4 titik untuk melabeli koreksi A-B-C', icon: TrendingDown },
  { id: 'time_cycles', label: 'Time Cycles / Cyclic Lines', hint: 'Klik 1 titik awal lalu beberapa titik: garis waktu siklikal & zona Fibonacci waktu', icon: Clock },
  { id: 'smc_ob', label: 'SMC Order Block & Breaker', hint: 'Klik 2 titik membentuk zona OB; garis breaker di tengah', icon: Square },
  { id: 'anchored_vwap', label: 'Anchored VWAP', hint: 'Klik 1 titik anchor: VWAP & deviasi σ dari titik tersebut', icon: Activity },
  { id: 'pivot_rays', label: 'Pivot Point Rays', hint: 'Klik 1 titik pivot: sinar level R2/R1/P/S1/S2 proyeksi', icon: Sparkles },
];

const PREFS_STORAGE_KEY = 'bullscope_tv_prefs_v1';

interface SavedChartPrefs {
  chartStyle: ChartStyleId;
  overlays: ChartOverlayId[];
  primarySubPane: ChartSubPaneId;
  secondarySubPane: ChartSubPaneId | 'none';
}

function loadPrefs(): SavedChartPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedChartPrefs>;
      return {
        chartStyle: parsed.chartStyle || 'candles',
        overlays: Array.isArray(parsed.overlays) ? parsed.overlays : ['ema9', 'ema20'],
        primarySubPane: parsed.primarySubPane || 'volume',
        secondarySubPane: parsed.secondarySubPane || 'rsi',
      };
    }
  } catch {
    // Ignore storage failures
  }
  return {
    chartStyle: 'candles',
    overlays: ['ema9', 'ema20'],
    primarySubPane: 'volume',
    secondarySubPane: 'rsi',
  };
}

function drawingsKeyForSymbol(sym: string): string {
  return `bullscope_tv_drawings_v1_${sym.toUpperCase().replace(/[^A-Z0-9_-]/g, '_')}`;
}

function makeDrawingId(): string {
  return `drw_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

const DEFAULT_APPEARANCE: ChartAppearanceConfig = {
  bullColor: '#089981',
  bearColor: '#f23645',
  bgTheme: 'tradingview_dark',
  gridStyle: 'dashed',
  gridOpacity: 0.25,
  showCountdown: true,
  showWatermark: true,
  showQuickTradeBar: true,
};

function loadAppearance(): ChartAppearanceConfig {
  try {
    const raw = localStorage.getItem('bullscope_tv_appearance_v2');
    if (raw) return { ...DEFAULT_APPEARANCE, ...JSON.parse(raw) };
  } catch {
    // Ignore
  }
  return DEFAULT_APPEARANCE;
}

const FIB_RETRACE_STORAGE_KEY = 'bullscope_fib_retrace_levels_v1';
const FIB_EXT_STORAGE_KEY = 'bullscope_fib_ext_levels_v1';
const FIB_DISPLAY_STORAGE_KEY = 'bullscope_fib_display_mode_v1';

const DEFAULT_FIB_RETRACE_LEVELS: FibLevelConfig[] = [
  { value: 0, enabled: true, color: '#64748b' },
  { value: 0.236, enabled: true, color: '#38bdf8' },
  { value: 0.382, enabled: true, color: '#10b981' },
  { value: 0.5, enabled: true, color: '#f59e0b' },
  { value: 0.618, enabled: true, color: '#f59e0b' },
  { value: 0.786, enabled: true, color: '#8b5cf6' },
  { value: 1, enabled: true, color: '#64748b' },
];

const DEFAULT_FIB_EXT_LEVELS: FibLevelConfig[] = [
  { value: 0, enabled: true, color: '#64748b' },
  { value: 0.618, enabled: true, color: '#8b5cf6' },
  { value: 1, enabled: true, color: '#38bdf8' },
  { value: 1.272, enabled: true, color: '#f59e0b' },
  { value: 1.618, enabled: true, color: '#f59e0b' },
  { value: 2, enabled: true, color: '#10b981' },
  { value: 2.618, enabled: true, color: '#f43f5e' },
];

const FIB_RETRACE_PRESETS: Array<{ label: string; levels: FibLevelConfig[] }> = [
  { label: 'Standar', levels: DEFAULT_FIB_RETRACE_LEVELS },
  {
    label: 'ICT / OTE',
    levels: [
      { value: 0, enabled: true, color: '#64748b' },
      { value: 0.5, enabled: true, color: '#38bdf8' },
      { value: 0.62, enabled: true, color: '#f59e0b' },
      { value: 0.705, enabled: true, color: '#f59e0b' },
      { value: 0.79, enabled: true, color: '#f59e0b' },
      { value: 1, enabled: true, color: '#64748b' },
    ],
  },
  {
    label: 'Harmonic',
    levels: [
      { value: 0, enabled: true, color: '#64748b' },
      { value: 0.382, enabled: true, color: '#10b981' },
      { value: 0.5, enabled: true, color: '#38bdf8' },
      { value: 0.618, enabled: true, color: '#f59e0b' },
      { value: 0.786, enabled: true, color: '#8b5cf6' },
      { value: 0.886, enabled: true, color: '#f43f5e' },
      { value: 1, enabled: true, color: '#64748b' },
    ],
  },
  {
    label: 'Ekspansi',
    levels: [
      { value: -0.272, enabled: true, color: '#f43f5e' },
      { value: 0, enabled: true, color: '#64748b' },
      { value: 0.382, enabled: true, color: '#10b981' },
      { value: 0.5, enabled: true, color: '#f59e0b' },
      { value: 0.618, enabled: true, color: '#f59e0b' },
      { value: 0.786, enabled: true, color: '#8b5cf6' },
      { value: 1, enabled: true, color: '#64748b' },
      { value: 1.272, enabled: true, color: '#38bdf8' },
      { value: 1.618, enabled: true, color: '#10b981' },
    ],
  },
];

const FIB_EXT_PRESETS: Array<{ label: string; levels: FibLevelConfig[] }> = [
  { label: 'Standar', levels: DEFAULT_FIB_EXT_LEVELS },
  {
    label: 'Konservatif',
    levels: [
      { value: 0, enabled: true, color: '#64748b' },
      { value: 0.618, enabled: true, color: '#8b5cf6' },
      { value: 1, enabled: true, color: '#38bdf8' },
      { value: 1.272, enabled: true, color: '#f59e0b' },
      { value: 1.618, enabled: true, color: '#f59e0b' },
    ],
  },
  {
    label: 'Agresif',
    levels: [
      { value: 0, enabled: true, color: '#64748b' },
      { value: 1, enabled: true, color: '#38bdf8' },
      { value: 1.618, enabled: true, color: '#f59e0b' },
      { value: 2.618, enabled: true, color: '#10b981' },
      { value: 3.618, enabled: true, color: '#8b5cf6' },
      { value: 4.236, enabled: true, color: '#f43f5e' },
    ],
  },
];

function loadFibLevels(key: string, fallback: FibLevelConfig[]): FibLevelConfig[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback.map((l) => ({ ...l }));
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return fallback.map((l) => ({ ...l }));
    const cleaned = parsed
      .filter((item: any) => typeof item?.value === 'number' && Number.isFinite(item.value))
      .map((item: any) => ({
        value: Number(item.value),
        enabled: item.enabled !== false,
        color: typeof item.color === 'string' && item.color ? item.color : undefined,
      }));
    return cleaned.length > 0 ? cleaned : fallback.map((l) => ({ ...l }));
  } catch {
    return fallback.map((l) => ({ ...l }));
  }
}

function loadFibDisplayMode(): 'percent' | 'ratio' {
  try {
    const raw = localStorage.getItem(FIB_DISPLAY_STORAGE_KEY);
    return raw === 'ratio' ? 'ratio' : 'percent';
  } catch {
    return 'percent';
  }
}

function formatFibLabel(val: number, mode: 'percent' | 'ratio'): string {
  if (mode === 'ratio') return String(Number(val.toFixed(4)));
  const pct = val * 100;
  return `${Number.isInteger(Number(pct.toFixed(2))) ? pct.toFixed(0) : Number(pct.toFixed(2))}%`;
}

export const ProTradingChart: React.FC<ProTradingChartProps> = ({
  symbol,
  timeframe = '4H',
  currency,
  candles,
  currentPrice,
  fibonacci,
  activePositions = [],
  suggestedEntry,
  suggestedTp,
  suggestedSl,
  onApplyChartSetup,
  onChangeTimeframe,
  onQuickTrade,
  activeStrategyPreset,
  onClearStrategyPreset,
  inceptionMeta,
  isLoadingHistory = false,
  hasMoreHistory = false,
  onLoadMoreHistory,
  onRequestAllTime,
}) => {
  const initialPrefs = useMemo(() => loadPrefs(), []);
  const [chartStyle, setChartStyle] = useState<ChartStyleId>(initialPrefs.chartStyle);
  const [activeOverlays, setActiveOverlays] = useState<ChartOverlayId[]>(initialPrefs.overlays);
  const [primarySubPane, setPrimarySubPane] = useState<ChartSubPaneId>(initialPrefs.primarySubPane);
  const [secondarySubPane, setSecondarySubPane] = useState<ChartSubPaneId | 'none'>(
    initialPrefs.secondarySubPane,
  );

  // Auto-apply published technical strategy overlays & sub-panes directly onto chart
  useEffect(() => {
    if (!activeStrategyPreset) return;
    if (Array.isArray(activeStrategyPreset.overlays) && activeStrategyPreset.overlays.length > 0) {
      setActiveOverlays(activeStrategyPreset.overlays);
    }
    if (Array.isArray(activeStrategyPreset.subPanes) && activeStrategyPreset.subPanes.length > 0) {
      setPrimarySubPane(activeStrategyPreset.subPanes[0] || 'volume');
      setSecondarySubPane(activeStrategyPreset.subPanes[1] || 'none');
    }
  }, [activeStrategyPreset?.appliedAt]);

  // TradingView Visual Appearance & Color Customization
  const [appearance, setAppearance] = useState<ChartAppearanceConfig>(loadAppearance);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [fibRetraceLevels, setFibRetraceLevels] = useState<FibLevelConfig[]>(() =>
    loadFibLevels(FIB_RETRACE_STORAGE_KEY, DEFAULT_FIB_RETRACE_LEVELS),
  );
  const [fibExtLevels, setFibExtLevels] = useState<FibLevelConfig[]>(() =>
    loadFibLevels(FIB_EXT_STORAGE_KEY, DEFAULT_FIB_EXT_LEVELS),
  );
  const [fibDisplayMode, setFibDisplayMode] = useState<'percent' | 'ratio'>(loadFibDisplayMode);
  const [showFibSettingsModal, setShowFibSettingsModal] = useState<boolean>(false);
  const [fibSettingsTab, setFibSettingsTab] = useState<'retrace' | 'ext'>('retrace');
  const [newFibRatioInput, setNewFibRatioInput] = useState<string>('');
  const [fibSaveNotice, setFibSaveNotice] = useState<string | null>(null);
  const [showAlertModal, setShowAlertModal] = useState<boolean>(false);
  const [alertTargetPrice, setAlertTargetPrice] = useState<string>('');
  const [alertTargetLabel, setAlertTargetLabel] = useState<string>('Target Alert');
  const [countdownStr, setCountdownStr] = useState<string>(() => computeCandleCountdown(timeframe));
  const [priceAlerts, setPriceAlerts] = useState<ChartPriceAlert[]>(() => {
    try {
      const raw = localStorage.getItem(`bullscope_alerts_${symbol}`);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [alertNotice, setAlertNotice] = useState<string | null>(null);
  const [snapshotNotice, setSnapshotNotice] = useState<string | null>(null);
  const [quickLeverage, setQuickLeverage] = useState<number>(10);
  const [quickBarMinimized, setQuickBarMinimized] = useState<boolean>(false);

  // Viewport zoom & pan (supports zooming in tight to 8 bars, zooming out past all candles, and panning into left/right empty space)
  const [barCount, setBarCount] = useState<number>(80);
  const [rightOffset, setRightOffset] = useState<number>(-4);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [yZoom, setYZoom] = useState<number>(1);
  const [yPanRatio, setYPanRatio] = useState<number>(0);

  // Indicator picker popover
  const [showIndicatorModal, setShowIndicatorModal] = useState<boolean>(false);
  const [indicatorSearch, setIndicatorSearch] = useState<string>('');

  // Drawing engine state
  const [activeTool, setActiveTool] = useState<DrawingToolId>('cursor');
  const [keepDrawingMode, setKeepDrawingMode] = useState<boolean>(false);
  const [isSpacePressed, setIsSpacePressed] = useState<boolean>(false);
  const [drawColor, setDrawColor] = useState<string>('#0ea5e9');
  const [lineWidth, setLineWidth] = useState<number>(1.8);
  const [magnetSnap, setMagnetSnap] = useState<boolean>(true);
  const [hideDrawings, setHideDrawings] = useState<boolean>(false);
  const [lockDrawings, setLockDrawings] = useState<boolean>(false);
  const [drawings, setDrawings] = useState<ChartDrawingObject[]>([]);
  const [redoStack, setRedoStack] = useState<ChartDrawingObject[]>([]);
  const [draftPoints, setDraftPoints] = useState<ChartAnchorPoint[]>([]);
  const [hoverPoint, setHoverPoint] = useState<ChartAnchorPoint | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);

  // Interactive drag state (panning chart, Y-scale drag, X-scale drag, brush stroke, or dragging anchor handle)
  const [panDrag, setPanDrag] = useState<{ startClientX: number; startOffset: number; startClientY?: number; startYPan?: number } | null>(null);
  const [yAxisDrag, setYAxisDrag] = useState<{ startClientY: number; startZoom: number; startPan: number } | null>(null);
  const [xAxisDrag, setXAxisDrag] = useState<{ startClientX: number; startBarCount: number } | null>(null);
  const [brushStroke, setBrushStroke] = useState<ChartAnchorPoint[] | null>(null);
  const [handleDrag, setHandleDrag] = useState<{ drawingId: string; pointIdx: number } | null>(null);

  // Inline text note composer (replaces window.prompt)
  const [pendingTextAnchor, setPendingTextAnchor] = useState<ChartAnchorPoint | null>(null);
  const [pendingTextValue, setPendingTextValue] = useState<string>('');

  const svgRef = useRef<SVGSVGElement | null>(null);
  const pendingActionRef = useRef<{
    startClientX: number;
    startClientY: number;
    startOffset: number;
    startYPan: number;
    pt: ChartAnchorPoint;
    tool: DrawingToolId;
  } | null>(null);
  const suppressContextMenuRef = useRef<boolean>(false);
  const touchStateRef = useRef<{
    mode: 'pan' | 'pinch' | 'tap_or_pan' | null;
    startClientX: number;
    startClientY: number;
    startOffset: number;
    startYPan: number;
    startDist: number;
    startBarCount: number;
    moved: boolean;
  }>({ mode: null, startClientX: 0, startClientY: 0, startOffset: 0, startYPan: 0, startDist: 0, startBarCount: 80, moved: false });

  // Real-time candle countdown ticker (every 1 second)
  useEffect(() => {
    setCountdownStr(computeCandleCountdown(timeframe));
    const timer = setInterval(() => {
      setCountdownStr(computeCandleCountdown(timeframe));
    }, 1000);
    return () => clearInterval(timer);
  }, [timeframe]);

  // Persist appearance settings
  useEffect(() => {
    try {
      localStorage.setItem('bullscope_tv_appearance_v2', JSON.stringify(appearance));
    } catch {
      // Ignore
    }
  }, [appearance]);

  // Persist alerts per symbol
  useEffect(() => {
    try {
      localStorage.setItem(`bullscope_alerts_${symbol}`, JSON.stringify(priceAlerts));
    } catch {
      // Ignore
    }
  }, [priceAlerts, symbol]);

  // Alert hit evaluation against live price
  useEffect(() => {
    if (!priceAlerts.length || !currentPrice) return;
    const triggered = priceAlerts.find(
      (a) => Math.abs(a.price - currentPrice) / currentPrice < 0.0015,
    );
    if (triggered) {
      setAlertNotice(
        `🔔 Alarm Harga Tercapai: ${symbol} menyentuh ${formatPrice(triggered.price, currency)} (${triggered.label})`,
      );
      const timer = setTimeout(() => setAlertNotice(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [currentPrice, priceAlerts, symbol, currency]);

  // Add / remove price alerts
  const handleAddAlert = useCallback(() => {
    const p = parseFloat(alertTargetPrice);
    if (isNaN(p) || p <= 0) return;
    const newAlert: ChartPriceAlert = {
      id: `alt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      price: p,
      label: alertTargetLabel.trim() || 'Target Alert',
      createdAt: new Date().toISOString(),
    };
    setPriceAlerts((prev) => [...prev, newAlert]);
    setShowAlertModal(false);
    setAlertTargetPrice('');
    setAlertNotice(`🔔 Alarm harga berhasil disetel di ${formatPrice(p, currency)}`);
    const timer = setTimeout(() => setAlertNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [alertTargetPrice, alertTargetLabel, currency]);

  const handleRemoveAlert = useCallback((id: string) => {
    setPriceAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  // Snapshot PNG export
  const handleSnapshot = useCallback(() => {
    if (!svgRef.current) return;
    try {
      const svgEl = svgRef.current;
      const svgData = new XMLSerializer().serializeToString(svgEl);
      const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const URL = window.URL || window.webkitURL || window;
      const blobURL = URL.createObjectURL(svgBlob);

      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = svgEl.clientWidth || 1080;
        canvas.height = svgEl.clientHeight || 580;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = BG_THEME_COLORS[appearance.bgTheme]?.bg || '#131722';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(image, 0, 0);
          const pngUrl = canvas.toDataURL('image/png');
          const downloadLink = document.createElement('a');
          downloadLink.download = `${symbol}_${timeframe}_chart.png`;
          downloadLink.href = pngUrl;
          document.body.appendChild(downloadLink);
          downloadLink.click();
          document.body.removeChild(downloadLink);
          setSnapshotNotice('Snapshot grafik TradingView berhasil diunduh (PNG)!');
          setTimeout(() => setSnapshotNotice(null), 3500);
        }
      };
      image.src = blobURL;
    } catch (err) {
      console.error('Snapshot failed', err);
    }
  }, [symbol, timeframe, appearance.bgTheme]);

  // Persist indicator preferences
  useEffect(() => {
    try {
      const payload: SavedChartPrefs = {
        chartStyle,
        overlays: activeOverlays,
        primarySubPane,
        secondarySubPane,
      };
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore
    }
  }, [chartStyle, activeOverlays, primarySubPane, secondarySubPane]);

  // Load saved drawings whenever symbol changes
  useEffect(() => {
    setDraftPoints([]);
    setSelectedDrawingId(null);
    setPendingTextAnchor(null);
    setRightOffset(0);
    try {
      const raw = localStorage.getItem(drawingsKeyForSymbol(symbol));
      if (raw) {
        const parsed = JSON.parse(raw) as ChartDrawingObject[];
        if (Array.isArray(parsed)) {
          setDrawings(parsed);
          return;
        }
      }
    } catch {
      // Ignore
    }
    setDrawings([]);
  }, [symbol]);

  // Persist drawings per symbol
  useEffect(() => {
    try {
      localStorage.setItem(drawingsKeyForSymbol(symbol), JSON.stringify(drawings));
    } catch {
      // Ignore
    }
  }, [symbol, drawings]);

  // Persist custom Fibonacci levels & label display format
  useEffect(() => {
    try {
      localStorage.setItem(FIB_RETRACE_STORAGE_KEY, JSON.stringify(fibRetraceLevels));
    } catch {
      // Ignore
    }
  }, [fibRetraceLevels]);

  useEffect(() => {
    try {
      localStorage.setItem(FIB_EXT_STORAGE_KEY, JSON.stringify(fibExtLevels));
    } catch {
      // Ignore
    }
  }, [fibExtLevels]);

  useEffect(() => {
    try {
      localStorage.setItem(FIB_DISPLAY_STORAGE_KEY, fibDisplayMode);
    } catch {
      // Ignore
    }
  }, [fibDisplayMode]);

  // Keyboard shortcuts (Escape cancels active draft / resets to cursor, Ctrl/Cmd+Z undo, Delete removes selected)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Escape') {
        setDraftPoints([]);
        setBrushStroke(null);
        setPendingTextAnchor(null);
        setSelectedDrawingId(null);
        setActiveTool('cursor');
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && e.shiftKey) {
        e.preventDefault();
        setRedoStack((rPrev) => {
          if (rPrev.length === 0) return rPrev;
          const restored = rPrev[rPrev.length - 1];
          setDrawings((dPrev) => [...dPrev, restored]);
          return rPrev.slice(0, -1);
        });
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        setRedoStack((rPrev) => {
          if (rPrev.length === 0) return rPrev;
          const restored = rPrev[rPrev.length - 1];
          setDrawings((dPrev) => [...dPrev, restored]);
          return rPrev.slice(0, -1);
        });
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        setDrawings((prev) => {
          if (prev.length === 0) return prev;
          const popped = prev[prev.length - 1];
          setRedoStack((rPrev) => [...rPrev, popped]);
          return prev.slice(0, -1);
        });
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedDrawingId && !lockDrawings) {
        e.preventDefault();
        setDrawings((prev) => {
          const targetObj = prev.find((d) => d.id === selectedDrawingId);
          if (targetObj) setRedoStack((rPrev) => [...rPrev, targetObj]);
          return prev.filter((d) => d.id !== selectedDrawingId);
        });
        setSelectedDrawingId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedDrawingId, lockDrawings]);

  // Compute full technical indicator series on all available candles
  const indicators = useMemo(() => computeTechnicalIndicators(candles), [candles]);

  const sourceCandles = useMemo(
    () => (chartStyle === 'heikin_ashi' ? indicators.heikinAshi : candles),
    [chartStyle, indicators.heikinAshi, candles],
  );

  // Virtual viewport bounds allowing unrestricted zoom in/out and far left/right pan all the way to IPO/Genesis
  const minBarCount = 8;
  const maxBarCount = Math.max(sourceCandles.length + 240, 12000);
  const effectiveBarCount = Math.max(minBarCount, Math.min(maxBarCount, barCount));
  const futureMarginLimit = Math.max(180, Math.round(effectiveBarCount * 2));
  const minRightOffset = -futureMarginLimit;
  const maxRightOffset = sourceCandles.length + futureMarginLimit;

  // Slice visible window using virtual slot indices so empty margin left/right works seamlessly
  const { visibleCandles, startIdx, slotStartIdx, leftPadBars } = useMemo(() => {
    if (!sourceCandles || sourceCandles.length === 0) {
      return { visibleCandles: [] as OhlcCandle[], startIdx: 0, slotStartIdx: 0, leftPadBars: 0 };
    }
    const safeOffset = Math.max(minRightOffset, Math.min(maxRightOffset, rightOffset));
    const slotEnd = sourceCandles.length - safeOffset;
    const slotStart = slotEnd - effectiveBarCount;
    const dataStart = Math.max(0, Math.min(sourceCandles.length, slotStart));
    const dataEnd = Math.max(dataStart, Math.min(sourceCandles.length, slotEnd));
    return {
      visibleCandles: sourceCandles.slice(dataStart, dataEnd),
      startIdx: dataStart,
      slotStartIdx: slotStart,
      leftPadBars: Math.max(0, dataStart - slotStart),
    };
  }, [sourceCandles, effectiveBarCount, rightOffset, minRightOffset, maxRightOffset]);

  // Automatic backward pagination when dragging near earliest loaded candle
  const lastHistoryReqRef = useRef<number>(0);
  useEffect(() => {
    if (!onLoadMoreHistory || isLoadingHistory || !hasMoreHistory) return;
    if (sourceCandles.length === 0) return;
    if (startIdx <= 12) {
      const oldestTime = sourceCandles[0].time;
      if (oldestTime !== lastHistoryReqRef.current) {
        lastHistoryReqRef.current = oldestTime;
        onLoadMoreHistory(oldestTime);
      }
    }
  }, [startIdx, sourceCandles, onLoadMoreHistory, isLoadingHistory, hasMoreHistory]);

  // Smart sampling step so zooming out to 5,000–12,000+ candles renders cleanly at 60 FPS
  const renderStep = useMemo(() => {
    if (visibleCandles.length <= 550) return 1;
    return Math.ceil(visibleCandles.length / 420);
  }, [visibleCandles.length]);

  const firstLoadedCandle = sourceCandles.length > 0 ? sourceCandles[0] : null;
  const inceptionDateLabel = useMemo(() => {
    if (inceptionMeta?.firstTradeDate) return inceptionMeta.firstTradeDate;
    if (!firstLoadedCandle) return '';
    return new Date(firstLoadedCandle.time).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }, [inceptionMeta?.firstTradeDate, firstLoadedCandle]);

  const avgStepMs = useMemo(() => {
    if (sourceCandles.length < 2) return 3_600_000;
    const diff = sourceCandles[sourceCandles.length - 1].time - sourceCandles[0].time;
    return Math.max(1000, diff / (sourceCandles.length - 1));
  }, [sourceCandles]);

  const handleJumpToInception = useCallback(() => {
    const viewSpan = Math.min(sourceCandles.length, Math.max(30, effectiveBarCount));
    setRightOffset(Math.max(0, sourceCandles.length - Math.round(viewSpan * 0.85)));
    setYZoom(1);
    setYPanRatio(0);
  }, [sourceCandles.length, effectiveBarCount]);

  const handleApplyRangePreset = useCallback(
    (preset: '1B' | '3B' | '6B' | '1T' | '5T' | 'ALL') => {
      if (preset === 'ALL') {
        if (onRequestAllTime && ['1m', '5m', '15m', '30m', '1H', '4H'].includes(timeframe)) {
          onRequestAllTime();
          return;
        }
        setBarCount(Math.max(20, sourceCandles.length + 12));
        setRightOffset(-4);
        setYZoom(1);
        setYPanRatio(0);
        return;
      }
      const targetDaysMap: Record<'1B' | '3B' | '6B' | '1T' | '5T', number> = {
        '1B': 30,
        '3B': 90,
        '6B': 180,
        '1T': 365,
        '5T': 365 * 5,
      };
      const targetMs = targetDaysMap[preset] * 86_400_000;
      const estimatedBars = Math.max(12, Math.round(targetMs / Math.max(60_000, avgStepMs)));
      setBarCount(Math.min(Math.max(20, sourceCandles.length + 12), estimatedBars));
      setRightOffset(-4);
      setYZoom(1);
      setYPanRatio(0);
    },
    [onRequestAllTime, timeframe, sourceCandles.length, avgStepMs],
  );

  const hoveredCandle =
    hoverIdx !== null && visibleCandles[hoverIdx]
      ? visibleCandles[hoverIdx]
      : visibleCandles[visibleCandles.length - 1];

  const hoveredGlobalIdx =
    hoverIdx !== null ? startIdx + hoverIdx : Math.max(0, sourceCandles.length - 1);

  // SVG Layout geometry
  const hasSecondaryPane = secondarySubPane !== 'none' && secondarySubPane !== primarySubPane;
  const width = 960;
  const mainHeight = isExpanded ? 430 : 320;
  const paneHeight = 88;
  const paneGap = 10;
  const padLeft = 12;
  const padRight = 88;
  const padTop = 16;
  const xAxisH = 22;
  const chartW = width - padLeft - padRight;
  const mainBottom = padTop + mainHeight - 16;
  const pane1Top = mainBottom + 14;
  const pane1Bottom = pane1Top + paneHeight;
  const pane2Top = pane1Bottom + paneGap + 12;
  const pane2Bottom = hasSecondaryPane ? pane2Top + paneHeight : pane1Bottom;
  const totalHeight = (hasSecondaryPane ? pane2Bottom : pane1Bottom) + xAxisH + 8;

  const hasOverlay = useCallback(
    (id: ChartOverlayId) => activeOverlays.includes(id),
    [activeOverlays],
  );

  // Price domain calculation with interactive vertical Y-scale zoom & pan
  const { minPrice, maxPrice } = useMemo(() => {
    const baseSource = visibleCandles.length > 0 ? visibleCandles : sourceCandles.slice(-Math.min(40, sourceCandles.length));
    if (baseSource.length === 0) return { minPrice: 0, maxPrice: 100 };
    const vals: number[] = [];
    if (visibleCandles.length > 0) {
      visibleCandles.forEach((c, localIdx) => {
        const gIdx = startIdx + localIdx;
        vals.push(c.low, c.high);
        if (hasOverlay('ema9') && indicators.ema9[gIdx] !== null) vals.push(indicators.ema9[gIdx]!);
        if (hasOverlay('ema20') && indicators.ema20[gIdx] !== null) vals.push(indicators.ema20[gIdx]!);
        if (hasOverlay('ema50') && indicators.ema50[gIdx] !== null) vals.push(indicators.ema50[gIdx]!);
        if (hasOverlay('ema200') && indicators.ema200[gIdx] !== null) vals.push(indicators.ema200[gIdx]!);
        if (hasOverlay('sma20') && indicators.sma20[gIdx] !== null) vals.push(indicators.sma20[gIdx]!);
        if (hasOverlay('sma50') && indicators.sma50[gIdx] !== null) vals.push(indicators.sma50[gIdx]!);
        if (hasOverlay('vwap') && indicators.vwap[gIdx] !== null) vals.push(indicators.vwap[gIdx]!);
        if (hasOverlay('bb') && indicators.bbUpper[gIdx] !== null && indicators.bbLower[gIdx] !== null) {
          vals.push(indicators.bbUpper[gIdx]!, indicators.bbLower[gIdx]!);
        }
        if (hasOverlay('supertrend') && indicators.supertrend[gIdx]?.value !== null) {
          vals.push(indicators.supertrend[gIdx].value!);
        }
      });
    } else {
      baseSource.forEach((c) => vals.push(c.low, c.high));
    }

    if (rightOffset <= 0 && currentPrice > 0) vals.push(currentPrice);
    for (const pos of activePositions) {
      if (pos.entryPrice > 0) vals.push(pos.entryPrice);
      if (pos.takeProfitPrice && pos.takeProfitPrice > 0) vals.push(pos.takeProfitPrice);
      if (pos.stopLossPrice && pos.stopLossPrice > 0) vals.push(pos.stopLossPrice);
    }

    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const rawSpan = Math.max(1e-9, hi - lo);
    const baseSpan = rawSpan * 1.18;
    const mid = (hi + lo) / 2 + yPanRatio * baseSpan;
    const zoomedSpan = baseSpan / Math.max(0.15, Math.min(8, yZoom));
    return {
      minPrice: mid - zoomedSpan / 2,
      maxPrice: mid + zoomedSpan / 2,
    };
  }, [visibleCandles, sourceCandles, startIdx, hasOverlay, indicators, rightOffset, currentPrice, activePositions, yZoom, yPanRatio]);

  const toX = useCallback(
    (localIdx: number) => {
      const slotIdx = leftPadBars + localIdx;
      return padLeft + ((slotIdx + 0.5) / Math.max(1, effectiveBarCount)) * chartW;
    },
    [leftPadBars, effectiveBarCount, padLeft, chartW],
  );

  const toY = useCallback(
    (price: number) => {
      const ratio = (price - minPrice) / Math.max(1e-9, maxPrice - minPrice);
      return mainBottom - ratio * (mainBottom - padTop);
    },
    [minPrice, maxPrice, mainBottom, padTop],
  );

  const timeToX = useCallback(
    (time: number) => {
      if (sourceCandles.length === 0) return padLeft;
      const globalBarFloat = (time - sourceCandles[0].time) / avgStepMs;
      const slotIdx = globalBarFloat - slotStartIdx;
      return padLeft + ((slotIdx + 0.5) / Math.max(1, effectiveBarCount)) * chartW;
    },
    [sourceCandles, avgStepMs, slotStartIdx, effectiveBarCount, padLeft, chartW],
  );

  const clientToSvgCoords = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { svgX: padLeft, svgY: padTop };
    const rect = svg.getBoundingClientRect();
    const svgX = ((clientX - rect.left) / Math.max(1, rect.width)) * width;
    const svgY = ((clientY - rect.top) / Math.max(1, rect.height)) * totalHeight;
    return { svgX, svgY };
  }, [width, totalHeight, padLeft, padTop]);

  const svgToAnchorPoint = useCallback(
    (svgX: number, svgY: number, allowMagnet = true): ChartAnchorPoint => {
      const clampedX = Math.max(padLeft, Math.min(padLeft + chartW, svgX));
      const clampedY = Math.max(padTop, Math.min(mainBottom, svgY));

      const rawPrice =
        minPrice + ((mainBottom - clampedY) / Math.max(1, mainBottom - padTop)) * (maxPrice - minPrice);

      if (sourceCandles.length === 0) {
        return { time: Date.now(), price: rawPrice };
      }

      const fracSlot = ((clampedX - padLeft) / chartW) * effectiveBarCount - 0.5;
      const globalBarFloat = slotStartIdx + fracSlot;
      const nearestGlobalIdx = Math.max(0, Math.min(sourceCandles.length - 1, Math.round(globalBarFloat)));
      const snappedCandle = sourceCandles[nearestGlobalIdx];
      const time = Math.round(sourceCandles[0].time + globalBarFloat * avgStepMs);

      if (allowMagnet && magnetSnap && snappedCandle && globalBarFloat >= -0.5 && globalBarFloat <= sourceCandles.length - 0.5) {
        const candidates = [
          snappedCandle.high,
          snappedCandle.low,
          snappedCandle.open,
          snappedCandle.close,
        ];
        let bestPrice = rawPrice;
        let bestPixelDist = 18; // snap within 18px
        for (const cand of candidates) {
          const dist = Math.abs(toY(cand) - clampedY);
          if (dist < bestPixelDist) {
            bestPixelDist = dist;
            bestPrice = cand;
          }
        }
        return { time: snappedCandle.time, price: bestPrice };
      }

      return { time, price: rawPrice };
    },
    [padLeft, chartW, padTop, mainBottom, minPrice, maxPrice, sourceCandles, effectiveBarCount, slotStartIdx, avgStepMs, magnetSnap, toY],
  );

  const candleWidth = Math.max(
    1.5,
    Math.min(26, (chartW / Math.max(1, effectiveBarCount)) * 0.64),
  );

  const buildSeriesPolyline = useCallback(
    (series: (number | null)[]) => {
      const pts: string[] = [];
      visibleCandles.forEach((_, localIdx) => {
        const val = series[startIdx + localIdx];
        if (typeof val === 'number' && Number.isFinite(val)) {
          pts.push(`${toX(localIdx).toFixed(1)},${toY(val).toFixed(1)}`);
        }
      });
      return pts.join(' ');
    },
    [visibleCandles, startIdx, toX, toY],
  );

  const priceTicks = useMemo(() => {
    const count = 6;
    const list: number[] = [];
    for (let i = 0; i < count; i++) {
      list.push(minPrice + ((maxPrice - minPrice) * i) / (count - 1));
    }
    return list;
  }, [minPrice, maxPrice]);

  // Ichimoku cloud polygon points
  const ichimokuCloudPolygon = useMemo(() => {
    if (!hasOverlay('ichimoku') || visibleCandles.length === 0) return '';
    const upperPts: string[] = [];
    const lowerPts: string[] = [];
    visibleCandles.forEach((_, localIdx) => {
      const gIdx = startIdx + localIdx;
      const a = indicators.ichimoku.senkouA[gIdx];
      const b = indicators.ichimoku.senkouB[gIdx];
      if (a !== null && b !== null) {
        const x = toX(localIdx).toFixed(1);
        upperPts.push(`${x},${toY(a).toFixed(1)}`);
        lowerPts.unshift(`${x},${toY(b).toFixed(1)}`);
      }
    });
    if (upperPts.length < 2) return '';
    return [...upperPts, ...lowerPts].join(' ');
  }, [hasOverlay, visibleCandles, startIdx, indicators.ichimoku, toX, toY]);

  // Bollinger Band shaded polygon
  const bbFillPolygon = useMemo(() => {
    if (!hasOverlay('bb') || visibleCandles.length === 0) return '';
    const upperPts: string[] = [];
    const lowerPts: string[] = [];
    visibleCandles.forEach((_, localIdx) => {
      const gIdx = startIdx + localIdx;
      const u = indicators.bbUpper[gIdx];
      const l = indicators.bbLower[gIdx];
      if (u !== null && l !== null) {
        const x = toX(localIdx).toFixed(1);
        upperPts.push(`${x},${toY(u).toFixed(1)}`);
        lowerPts.unshift(`${x},${toY(l).toFixed(1)}`);
      }
    });
    if (upperPts.length < 2) return '';
    return [...upperPts, ...lowerPts].join(' ');
  }, [hasOverlay, visibleCandles, startIdx, indicators.bbUpper, indicators.bbLower, toX, toY]);

  // Keltner Channel (EMA20 ± 2 * ATR14)
  const keltnerPaths = useMemo(() => {
    if (!hasOverlay('keltner') || visibleCandles.length < 2) return null;
    const upper: string[] = [];
    const lower: string[] = [];
    visibleCandles.forEach((_, localIdx) => {
      const gIdx = startIdx + localIdx;
      const mid = indicators.ema20[gIdx];
      const atr = indicators.atr14[gIdx];
      if (mid !== null && atr !== null && Number.isFinite(mid) && Number.isFinite(atr)) {
        const x = toX(localIdx).toFixed(1);
        upper.push(`${x},${toY(mid + 2 * atr).toFixed(1)}`);
        lower.unshift(`${x},${toY(Math.max(1e-8, mid - 2 * atr)).toFixed(1)}`);
      }
    });
    if (upper.length < 2) return null;
    return {
      upperLine: upper.join(' '),
      lowerLine: [...lower].reverse().join(' '),
      polygon: [...upper, ...lower].join(' '),
    };
  }, [hasOverlay, visibleCandles, startIdx, indicators.ema20, indicators.atr14, toX, toY]);

  // Donchian Channel (20-bar High/Low breakout)
  const donchianPaths = useMemo(() => {
    if (!hasOverlay('donchian') || sourceCandles.length < 20 || visibleCandles.length < 2) return null;
    const period = 20;
    const upper: string[] = [];
    const lower: string[] = [];
    const mid: string[] = [];
    visibleCandles.forEach((_, localIdx) => {
      const gIdx = startIdx + localIdx;
      if (gIdx < period - 1) return;
      let hi = -Infinity;
      let lo = Infinity;
      for (let k = gIdx - period + 1; k <= gIdx; k++) {
        if (sourceCandles[k].high > hi) hi = sourceCandles[k].high;
        if (sourceCandles[k].low < lo) lo = sourceCandles[k].low;
      }
      const x = toX(localIdx).toFixed(1);
      upper.push(`${x},${toY(hi).toFixed(1)}`);
      lower.push(`${x},${toY(lo).toFixed(1)}`);
      mid.push(`${x},${toY((hi + lo) / 2).toFixed(1)}`);
    });
    if (upper.length < 2) return null;
    return { upperLine: upper.join(' '), lowerLine: lower.join(' '), midLine: mid.join(' ') };
  }, [hasOverlay, sourceCandles, visibleCandles, startIdx, toX, toY]);

  // Smart Money Fair Value Gaps (FVG 3-candle imbalances in visible range)
  const fvgZones = useMemo(() => {
    if (!hasOverlay('fvg') || visibleCandles.length < 5) return [];
    const zones: Array<{ id: string; type: 'bull' | 'bear'; x: number; top: number; bottom: number }> = [];
    for (let i = 2; i < visibleCandles.length; i++) {
      const c0 = visibleCandles[i - 2];
      const c2 = visibleCandles[i];
      if (c2.low > c0.high) {
        const gapPct = ((c2.low - c0.high) / Math.max(1e-9, c0.high)) * 100;
        if (gapPct >= 0.12) {
          zones.push({ id: `fvgb_${i}`, type: 'bull', x: toX(i - 2), top: c2.low, bottom: c0.high });
        }
      } else if (c2.high < c0.low) {
        const gapPct = ((c0.low - c2.high) / Math.max(1e-9, c2.high)) * 100;
        if (gapPct >= 0.12) {
          zones.push({ id: `fvgs_${i}`, type: 'bear', x: toX(i - 2), top: c0.low, bottom: c2.high });
        }
      }
    }
    return zones.slice(-10);
  }, [hasOverlay, visibleCandles, toX]);

  // Auto Support & Resistance Swing Zones (fractal 3-bar pivot clusters)
  const autoSrZones = useMemo(() => {
    if (!hasOverlay('sr_zones') || visibleCandles.length < 15) return [];
    const highs: number[] = [];
    const lows: number[] = [];
    for (let i = 3; i < visibleCandles.length - 3; i++) {
      const c = visibleCandles[i];
      if (
        c.high >= visibleCandles[i - 1].high &&
        c.high >= visibleCandles[i - 2].high &&
        c.high >= visibleCandles[i + 1].high &&
        c.high >= visibleCandles[i + 2].high
      ) {
        highs.push(c.high);
      }
      if (
        c.low <= visibleCandles[i - 1].low &&
        c.low <= visibleCandles[i - 2].low &&
        c.low <= visibleCandles[i + 1].low &&
        c.low <= visibleCandles[i + 2].low
      ) {
        lows.push(c.low);
      }
    }
    const clusterLevels = (vals: number[], type: 'res' | 'sup') => {
      if (vals.length === 0) return [];
      const sorted = [...vals].sort((a, b) => a - b);
      const tol = Math.max(1e-8, (maxPrice - minPrice) * 0.025);
      const groups: Array<{ sum: number; count: number }> = [];
      for (const v of sorted) {
        const g = groups.find((x) => Math.abs(x.sum / x.count - v) <= tol);
        if (g) {
          g.sum += v;
          g.count += 1;
        } else {
          groups.push({ sum: v, count: 1 });
        }
      }
      return groups
        .sort((a, b) => b.count - a.count)
        .slice(0, 3)
        .map((g, idx) => ({ id: `${type}_${idx}`, type, price: g.sum / g.count, touches: g.count }));
    };
    return [...clusterLevels(highs, 'res'), ...clusterLevels(lows, 'sup')];
  }, [hasOverlay, visibleCandles, maxPrice, minPrice]);

  // Keyboard shortcuts: Space = hold to pan on any tool, Escape = cancel drawing & return to cursor
  useEffect(() => {
    const isTypingTarget = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (e.code === 'Space' && !e.repeat) {
        setIsSpacePressed(true);
      } else if (e.key === 'Escape') {
        pendingActionRef.current = null;
        setDraftPoints([]);
        setBrushStroke(null);
        setPendingTextAnchor(null);
        setSelectedDrawingId(null);
        setActiveTool('cursor');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpacePressed(false);
      }
    };
    const onBlur = () => setIsSpacePressed(false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Commit finished drawing (auto-returns to cursor/pan mode unless user pinned keepDrawingMode)
  const commitDrawing = useCallback(
    (obj: Omit<ChartDrawingObject, 'id'>) => {
      const newObj: ChartDrawingObject = {
        ...obj,
        id: makeDrawingId(),
      };
      setDrawings((prev) => [...prev, newObj]);
      setRedoStack([]);
      setSelectedDrawingId(newObj.id);
      setDraftPoints([]);
      if (!keepDrawingMode) {
        setActiveTool('cursor');
      }
    },
    [keepDrawingMode],
  );

  // Place a drawing anchor ONLY on a deliberate short click (never on pan-drag)
  const placeDrawingAnchor = useCallback(
    (tool: DrawingToolId, pt: ChartAnchorPoint) => {
      if (tool === 'hline' || tool === 'vline') {
        commitDrawing({
          tool,
          points: [pt],
          color: drawColor,
          lineWidth,
        });
        return;
      }

      if (tool === 'text') {
        setPendingTextAnchor(pt);
        setPendingTextValue('');
        return;
      }

      if (tool === 'long_pos' || tool === 'short_pos') {
        const span = Math.max(pt.price * 0.015, (maxPrice - minPrice) * 0.14);
        const isLong = tool === 'long_pos';
        const tpPrice = isLong ? pt.price + span * 1.4 : Math.max(1e-8, pt.price - span * 1.4);
        const slPrice = isLong ? Math.max(1e-8, pt.price - span * 0.7) : pt.price + span * 0.7;
        const endT = pt.time + avgStepMs * 14;
        commitDrawing({
          tool,
          points: [
            { time: pt.time, price: pt.price },
            { time: endT, price: tpPrice },
            { time: endT, price: slPrice },
          ],
          color: isLong ? '#10b981' : '#ef4444',
          lineWidth,
        });
        return;
      }

      // Multi-click tools (trendline, extended_line, ray, arrow, fib, rect, ellipse, measure, price_range, channel, pitchfork, fib_ext)
      if (tool === 'cursor' || tool === 'brush') return;
      const requiredPts =
        tool === 'channel' || tool === 'pitchfork' || tool === 'fib_ext' ? 3 : 2;
      setDraftPoints((prev) => {
        const nextDraft = [...prev, pt];
        if (nextDraft.length >= requiredPts) {
          // Defer commit cleanly outside state updater
          setTimeout(() => {
            commitDrawing({
              tool,
              points: nextDraft,
              color: drawColor,
              lineWidth,
            });
          }, 0);
          return [];
        }
        return nextDraft;
      });
    },
    [avgStepMs, commitDrawing, drawColor, lineWidth, maxPrice, minPrice],
  );

  // Mouse / Pointer handlers (TradingView-style: drag pans on EVERY tool, wheel/axes zoom on EVERY tool)
  const handleSvgMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    const { svgX, svgY } = clientToSvgCoords(e.clientX, e.clientY);

    // 1. Middle-click or Right-click ALWAYS pans chart on ANY tool without creating objects
    if (e.button === 1 || e.button === 2) {
      e.preventDefault();
      if (e.button === 2) suppressContextMenuRef.current = true;
      setPanDrag({
        startClientX: e.clientX,
        startOffset: rightOffset,
        startClientY: e.clientY,
        startYPan: yPanRatio,
      });
      return;
    }

    if (e.button !== 0) return;

    // 2. Drag on right Y-axis strip to stretch/compress vertical price scale (works with ALL tools)
    if (svgX > padLeft + chartW && svgY >= padTop && svgY <= mainBottom) {
      setYAxisDrag({ startClientY: e.clientY, startZoom: yZoom, startPan: yPanRatio });
      return;
    }

    // 3. Drag on bottom X-axis strip to zoom horizontal time scale (works with ALL tools)
    if (svgY > mainBottom && svgX >= padLeft && svgX <= padLeft + chartW) {
      setXAxisDrag({ startClientX: e.clientX, startBarCount: effectiveBarCount });
      return;
    }

    if (svgX < padLeft || svgX > padLeft + chartW || svgY < padTop || svgY > mainBottom) {
      return;
    }

    // 4. Cursor mode OR Space+Drag OR Alt+Drag ALWAYS pans directly without creating objects
    if (activeTool === 'cursor' || isSpacePressed || e.altKey) {
      setSelectedDrawingId(null);
      setPanDrag({
        startClientX: e.clientX,
        startOffset: rightOffset,
        startClientY: e.clientY,
        startYPan: yPanRatio,
      });
      return;
    }

    const pt = svgToAnchorPoint(svgX, svgY, true);

    // 5. Brush tool: freehand draw (use Space+Drag / middle-click / scroll / axis drag to pan & zoom)
    if (activeTool === 'brush') {
      setBrushStroke([pt]);
      return;
    }

    // 6. All other tools: defer drawing until mouseup with minimal movement; dragging > 5px automatically PANS instead of drawing!
    pendingActionRef.current = {
      startClientX: e.clientX,
      startClientY: e.clientY,
      startOffset: rightOffset,
      startYPan: yPanRatio,
      pt,
      tool: activeTool,
    };
  };

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const { svgX, svgY } = clientToSvgCoords(e.clientX, e.clientY);

    // 0. If user pressed down with a drawing tool and moved > 5px, seamlessly promote to PAN mode without creating any object!
    if (pendingActionRef.current) {
      const p = pendingActionRef.current;
      const movedDist = Math.hypot(e.clientX - p.startClientX, e.clientY - p.startClientY);
      if (movedDist > 5) {
        pendingActionRef.current = null;
        setPanDrag({
          startClientX: p.startClientX,
          startOffset: p.startOffset,
          startClientY: p.startClientY,
          startYPan: p.startYPan,
        });
        return;
      }
    }

    // 1. Handle anchor point drag on selected drawing
    if (handleDrag) {
      const pt = svgToAnchorPoint(svgX, svgY, true);
      setDrawings((prev) =>
        prev.map((d) => {
          if (d.id !== handleDrag.drawingId) return d;
          const nextPts = d.points.map((p, idx) => (idx === handleDrag.pointIdx ? pt : p));
          return { ...d, points: nextPts };
        }),
      );
      return;
    }

    // 2. Handle freehand brush stroke
    if (brushStroke) {
      const pt = svgToAnchorPoint(svgX, svgY, false);
      const last = brushStroke[brushStroke.length - 1];
      if (!last || Math.abs(timeToX(pt.time) - timeToX(last.time)) + Math.abs(toY(pt.price) - toY(last.price)) > 4) {
        setBrushStroke((prev) => (prev ? [...prev, pt] : [pt]));
      }
      return;
    }

    // 2.5 Handle Y-axis vertical price scale zoom drag
    if (yAxisDrag) {
      const dy = e.clientY - yAxisDrag.startClientY;
      const nextZoom = yAxisDrag.startZoom * Math.exp(-dy / 140);
      setYZoom(Math.max(0.15, Math.min(8, nextZoom)));
      return;
    }

    // 2.7 Handle X-axis horizontal time scale zoom drag (like TradingView)
    if (xAxisDrag) {
      const dx = e.clientX - xAxisDrag.startClientX;
      const nextBars = Math.round(xAxisDrag.startBarCount * Math.exp(dx / 180));
      setBarCount(Math.max(minBarCount, Math.min(maxBarCount, nextBars)));
      return;
    }

    // 3. Handle unrestricted horizontal & vertical chart pan
    if (panDrag) {
      const rect = e.currentTarget.getBoundingClientRect();
      const pxPerBar = (rect.width * (chartW / width)) / Math.max(1, effectiveBarCount);
      const deltaBars = Math.round((e.clientX - panDrag.startClientX) / Math.max(0.6, pxPerBar));
      setRightOffset(Math.max(minRightOffset, Math.min(maxRightOffset, panDrag.startOffset + deltaBars)));
      if (panDrag.startClientY !== undefined && panDrag.startYPan !== undefined && (Math.abs(yZoom - 1) > 0.05 || e.shiftKey)) {
        const dy = e.clientY - panDrag.startClientY;
        const chartPxH = Math.max(80, rect.height * ((mainBottom - padTop) / totalHeight));
        setYPanRatio(Math.max(-2.5, Math.min(2.5, panDrag.startYPan + dy / chartPxH)));
      }
      return;
    }

    // 4. Hover crosshair & live drawing preview
    if (svgX < padLeft || svgX > padLeft + chartW) {
      setHoverIdx(null);
      setHoverPoint(null);
      return;
    }
    const rawSlot = Math.floor(((svgX - padLeft) / chartW) * effectiveBarCount);
    const localIdx = rawSlot - leftPadBars;
    if (localIdx >= 0 && localIdx < visibleCandles.length) {
      setHoverIdx(localIdx);
    } else {
      setHoverIdx(null);
    }
    setHoverPoint(svgToAnchorPoint(svgX, svgY, draftPoints.length > 0 || activeTool !== 'cursor'));
  };

  const handleSvgMouseUp = () => {
    // Commit drawing ONLY if user clicked cleanly without dragging (no pan promoted)
    if (pendingActionRef.current) {
      const { tool, pt } = pendingActionRef.current;
      pendingActionRef.current = null;
      placeDrawingAnchor(tool, pt);
    }
    if (handleDrag) setHandleDrag(null);
    if (panDrag) setPanDrag(null);
    if (yAxisDrag) setYAxisDrag(null);
    if (xAxisDrag) setXAxisDrag(null);
    if (brushStroke) {
      if (brushStroke.length >= 2) {
        commitDrawing({
          tool: 'brush',
          points: brushStroke,
          color: drawColor,
          lineWidth,
        });
      }
      setBrushStroke(null);
    }
    setTimeout(() => {
      suppressContextMenuRef.current = false;
    }, 0);
  };

  // Native non-passive wheel listener so zoom/pan ALWAYS works on EVERY tool without scrolling the page or creating objects
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.shiftKey || (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.15 && Math.abs(e.deltaX) > 2)) {
        const horiz = Math.abs(e.deltaX) > 2 ? e.deltaX : e.deltaY;
        const step = Math.round((horiz / 90) * Math.max(2, effectiveBarCount * 0.12));
        if (step !== 0) {
          setRightOffset((prev) => Math.max(minRightOffset, Math.min(maxRightOffset, prev - step)));
        }
        return;
      }

      const rect = svgEl.getBoundingClientRect();
      const svgX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * width;
      const fracX = Math.max(0, Math.min(1, (svgX - padLeft) / Math.max(1, chartW)));

      // Cursor-anchored smooth zoom (12% per notch, works for Ctrl/Cmd+wheel pinch too)
      const zoomFactor = e.deltaY > 0 ? 1.14 : 0.88;
      setBarCount((prev) => {
        const next = Math.round(Math.max(minBarCount, Math.min(maxBarCount, prev * zoomFactor)));
        if (next === prev) return prev;
        const anchorRightDelta = Math.round((prev - next) * (1 - fracX));
        setRightOffset((oldOffset) =>
          Math.max(minRightOffset, Math.min(maxRightOffset, oldOffset + anchorRightDelta)),
        );
        return next;
      });
    };

    svgEl.addEventListener('wheel', onWheel, { passive: false });
    return () => svgEl.removeEventListener('wheel', onWheel);
  }, [effectiveBarCount, minBarCount, maxBarCount, minRightOffset, maxRightOffset, width, padLeft, chartW]);

  // Universal touch pan & two-finger pinch-to-zoom handlers (works with ALL active tools!)
  const handleTouchStart = (e: React.TouchEvent<SVGSVGElement>) => {
    if (e.touches.length === 2) {
      // Cancel any accidental single-finger pending click when pinching
      pendingActionRef.current = null;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      touchStateRef.current = {
        mode: 'pinch',
        startClientX: (e.touches[0].clientX + e.touches[1].clientX) / 2,
        startClientY: (e.touches[0].clientY + e.touches[1].clientY) / 2,
        startOffset: rightOffset,
        startYPan: yPanRatio,
        startDist: Math.max(10, Math.hypot(dx, dy)),
        startBarCount: effectiveBarCount,
        moved: true,
      };
      return;
    }

    if (e.touches.length === 1) {
      touchStateRef.current = {
        mode: activeTool === 'cursor' ? 'pan' : 'tap_or_pan',
        startClientX: e.touches[0].clientX,
        startClientY: e.touches[0].clientY,
        startOffset: rightOffset,
        startYPan: yPanRatio,
        startDist: 0,
        startBarCount: effectiveBarCount,
        moved: false,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<SVGSVGElement>) => {
    const st = touchStateRef.current;
    if (!st.mode) return;

    if (st.mode === 'pinch' && e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const dist = Math.max(10, Math.hypot(dx, dy));
      const scale = st.startDist / dist;
      setBarCount(Math.round(Math.max(minBarCount, Math.min(maxBarCount, st.startBarCount * scale))));
      const rect = e.currentTarget.getBoundingClientRect();
      const pxPerBar = (rect.width * (chartW / width)) / Math.max(1, effectiveBarCount);
      const deltaBars = Math.round((midX - st.startClientX) / Math.max(0.6, pxPerBar));
      setRightOffset(Math.max(minRightOffset, Math.min(maxRightOffset, st.startOffset + deltaBars)));
      return;
    }

    if ((st.mode === 'pan' || st.mode === 'tap_or_pan') && e.touches.length === 1) {
      const dist = Math.hypot(
        e.touches[0].clientX - st.startClientX,
        e.touches[0].clientY - st.startClientY,
      );
      if (st.mode === 'tap_or_pan' && dist > 6) {
        st.mode = 'pan';
        st.moved = true;
        pendingActionRef.current = null;
      }
      if (st.mode === 'pan') {
        const rect = e.currentTarget.getBoundingClientRect();
        const pxPerBar = (rect.width * (chartW / width)) / Math.max(1, effectiveBarCount);
        const deltaBars = Math.round((e.touches[0].clientX - st.startClientX) / Math.max(0.6, pxPerBar));
        setRightOffset(Math.max(minRightOffset, Math.min(maxRightOffset, st.startOffset + deltaBars)));
      }
    }
  };

  const handleTouchEnd = () => {
    touchStateRef.current.mode = null;
  };

  const handleSaveTextAnnotation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingTextAnchor || !pendingTextValue.trim()) {
      setPendingTextAnchor(null);
      return;
    }
    commitDrawing({
      tool: 'text',
      points: [pendingTextAnchor],
      color: drawColor,
      lineWidth,
      text: pendingTextValue.trim().slice(0, 60),
    });
    setPendingTextAnchor(null);
    setPendingTextValue('');
  };

  const toggleOverlay = (id: ChartOverlayId) => {
    setActiveOverlays((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const selectedDrawing = useMemo(
    () => drawings.find((d) => d.id === selectedDrawingId) || null,
    [drawings, selectedDrawingId],
  );

  // Active Live Position / AI Setup overlay lines
  const overlayLines = useMemo(() => {
    const lines: Array<{ label: string; price: number; color: string; dash?: string }> = [];
    activePositions.forEach((pos, idx) => {
      const prefix = activePositions.length > 1 ? `#${idx + 1} ` : '';
      lines.push({ label: `${prefix}${pos.side} ENTRY`, price: pos.entryPrice, color: '#2563eb' });
      if (pos.takeProfitPrice) {
        lines.push({ label: `${prefix}TP`, price: pos.takeProfitPrice, color: '#16a34a', dash: '4 3' });
      }
      if (pos.stopLossPrice) {
        lines.push({ label: `${prefix}SL`, price: pos.stopLossPrice, color: '#dc2626', dash: '4 3' });
      }
    });
    if (activeStrategyPreset) {
      lines.push({
        label: `STRAT ${activeStrategyPreset.bias} ENTRY`,
        price: activeStrategyPreset.entryPrice,
        color: '#2563eb',
        dash: '5 3',
      });
      lines.push({
        label: 'STRAT TP',
        price: activeStrategyPreset.takeProfitPrice,
        color: '#16a34a',
        dash: '4 3',
      });
      lines.push({
        label: 'STRAT SL',
        price: activeStrategyPreset.stopLossPrice,
        color: '#dc2626',
        dash: '4 3',
      });
    } else if (activePositions.length === 0) {
      if (suggestedEntry) lines.push({ label: 'SETUP ENTRY', price: suggestedEntry, color: '#2563eb', dash: '3 3' });
      if (suggestedTp) lines.push({ label: 'SETUP TP', price: suggestedTp, color: '#16a34a', dash: '4 3' });
      if (suggestedSl) lines.push({ label: 'SETUP SL', price: suggestedSl, color: '#dc2626', dash: '4 3' });
    }
    return lines.filter((l) => l.price >= minPrice && l.price <= maxPrice);
  }, [activePositions, activeStrategyPreset, suggestedEntry, suggestedTp, suggestedSl, minPrice, maxPrice]);

  // Render a single drawing (used for both committed drawings and live draft preview)
  const renderDrawingSvg = (drawing: ChartDrawingObject, isPreview = false) => {
    const isSelected = !isPreview && selectedDrawingId === drawing.id;
    const stroke = drawing.color;
    const sw = drawing.lineWidth;
    const pts = drawing.points;

    const selectProps = isPreview
      ? { pointerEvents: 'none' as const }
      : {
          className: 'cursor-pointer',
          onMouseDown: (ev: React.MouseEvent) => {
            if (activeTool === 'cursor') {
              ev.stopPropagation();
              setSelectedDrawingId(drawing.id);
            }
          },
        };

    const renderHandles = () =>
      isSelected ? (
        <g>
          {pts.map((pt, idx) => (
            <circle
              key={`${drawing.id}_h_${idx}`}
              cx={timeToX(pt.time)}
              cy={toY(pt.price)}
              r={4.5}
              fill="#ffffff"
              stroke={stroke}
              strokeWidth={2}
              className="cursor-grab active:cursor-grabbing"
              onMouseDown={(ev) => {
                if (lockDrawings) return;
                ev.stopPropagation();
                setHandleDrag({ drawingId: drawing.id, pointIdx: idx });
              }}
            />
          ))}
        </g>
      ) : null;

    if (drawing.tool === 'hline' && pts[0]) {
      const y = toY(pts[0].price);
      if (y < padTop - 20 || y > mainBottom + 20) return null;
      return (
        <g key={drawing.id} {...selectProps} opacity={isPreview ? 0.75 : 1}>
          <line x1={padLeft} y1={y} x2={padLeft + chartW} y2={y} stroke="transparent" strokeWidth={10} />
          <line
            x1={padLeft}
            y1={y}
            x2={padLeft + chartW}
            y2={y}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={isSelected ? 'none' : '5 3'}
          />
          <rect x={padLeft + chartW + 2} y={y - 9} width={padRight - 6} height={18} rx={3} fill={stroke} />
          <text x={padLeft + chartW + 6} y={y + 3} fill="#ffffff" className="text-[10px] font-mono font-semibold">
            {formatPrice(pts[0].price, currency)}
          </text>
          {renderHandles()}
        </g>
      );
    }

    if (drawing.tool === 'vline' && pts[0]) {
      const x = timeToX(pts[0].time);
      if (x < padLeft || x > padLeft + chartW) return null;
      return (
        <g key={drawing.id} {...selectProps} opacity={isPreview ? 0.75 : 1}>
          <line x1={x} y1={padTop} x2={x} y2={mainBottom} stroke="transparent" strokeWidth={10} />
          <line
            x1={x}
            y1={padTop}
            x2={x}
            y2={mainBottom}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray="4 3"
          />
          {renderHandles()}
        </g>
      );
    }

    if ((drawing.tool === 'trendline' || drawing.tool === 'ray' || drawing.tool === 'extended_line' || drawing.tool === 'arrow') && pts[0] && pts[1]) {
      let x1 = timeToX(pts[0].time);
      let y1 = toY(pts[0].price);
      let x2 = timeToX(pts[1].time);
      let y2 = toY(pts[1].price);

      if (drawing.tool === 'ray' && Math.abs(x2 - x1) > 1) {
        const slope = (y2 - y1) / (x2 - x1);
        const edgeX = x2 >= x1 ? padLeft + chartW : padLeft;
        y2 = y1 + slope * (edgeX - x1);
        x2 = edgeX;
      } else if (drawing.tool === 'extended_line' && Math.abs(x2 - x1) > 1) {
        const slope = (y2 - y1) / (x2 - x1);
        const leftX = padLeft;
        const rightX = padLeft + chartW;
        y1 = y1 + slope * (leftX - x1);
        x1 = leftX;
        y2 = y2 + slope * (rightX - x2);
        x2 = rightX;
      }

      const angle = Math.atan2(y2 - y1, x2 - x1);
      const ah = 9;
      const ax1 = x2 - ah * Math.cos(angle - Math.PI / 6);
      const ay1 = y2 - ah * Math.sin(angle - Math.PI / 6);
      const ax2 = x2 - ah * Math.cos(angle + Math.PI / 6);
      const ay2 = y2 - ah * Math.sin(angle + Math.PI / 6);

      return (
        <g key={drawing.id} {...selectProps} opacity={isPreview ? 0.75 : 1}>
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={10} />
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth={sw} />
          {drawing.tool === 'arrow' && (
            <polygon points={`${x2},${y2} ${ax1},${ay1} ${ax2},${ay2}`} fill={stroke} />
          )}
          {renderHandles()}
        </g>
      );
    }

    if (drawing.tool === 'channel' && pts[0] && pts[1]) {
      const x1 = timeToX(pts[0].time);
      const y1 = toY(pts[0].price);
      const x2 = timeToX(pts[1].time);
      const y2 = toY(pts[1].price);
      const p3 = pts[2] || pts[1];
      // Vertical offset from line at p3.time
      const dx = x2 - x1;
      const t = dx !== 0 ? (timeToX(p3.time) - x1) / dx : 0;
      const baseYAtP3 = y1 + t * (y2 - y1);
      const dyOffset = toY(p3.price) - baseYAtP3;

      return (
        <g key={drawing.id} {...selectProps} opacity={isPreview ? 0.75 : 1}>
          <polygon
            points={`${x1},${y1} ${x2},${y2} ${x2},${y2 + dyOffset} ${x1},${y1 + dyOffset}`}
            fill={stroke}
            fillOpacity={0.12}
          />
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth={sw} />
          <line
            x1={x1}
            y1={y1 + dyOffset}
            x2={x2}
            y2={y2 + dyOffset}
            stroke={stroke}
            strokeWidth={sw}
          />
          <line
            x1={(x1 + x2) / 2}
            y1={(y1 + y2) / 2 + dyOffset / 2}
            x2={x2}
            y2={y2 + dyOffset / 2}
            stroke={stroke}
            strokeWidth={1}
            strokeDasharray="3 3"
          />
          {renderHandles()}
        </g>
      );
    }

    if (drawing.tool === 'rect' && pts[0] && pts[1]) {
      const x1 = timeToX(pts[0].time);
      const x2 = timeToX(pts[1].time);
      const y1 = toY(pts[0].price);
      const y2 = toY(pts[1].price);
      const rx = Math.min(x1, x2);
      const ry = Math.min(y1, y2);
      const rw = Math.max(4, Math.abs(x2 - x1));
      const rh = Math.max(4, Math.abs(y2 - y1));
      return (
        <g key={drawing.id} {...selectProps} opacity={isPreview ? 0.75 : 1}>
          <rect
            x={rx}
            y={ry}
            width={rw}
            height={rh}
            fill={stroke}
            fillOpacity={0.14}
            stroke={stroke}
            strokeWidth={sw}
          />
          {renderHandles()}
        </g>
      );
    }

    if (drawing.tool === 'ellipse' && pts[0] && pts[1]) {
      const x1 = timeToX(pts[0].time);
      const x2 = timeToX(pts[1].time);
      const y1 = toY(pts[0].price);
      const y2 = toY(pts[1].price);
      return (
        <g key={drawing.id} {...selectProps} opacity={isPreview ? 0.75 : 1}>
          <ellipse
            cx={(x1 + x2) / 2}
            cy={(y1 + y2) / 2}
            rx={Math.max(4, Math.abs(x2 - x1) / 2)}
            ry={Math.max(4, Math.abs(y2 - y1) / 2)}
            fill={stroke}
            fillOpacity={0.14}
            stroke={stroke}
            strokeWidth={sw}
          />
          {renderHandles()}
        </g>
      );
    }

    if (drawing.tool === 'pitchfork' && pts[0] && pts[1]) {
      const x0 = timeToX(pts[0].time);
      const y0 = toY(pts[0].price);
      const x1 = timeToX(pts[1].time);
      const y1 = toY(pts[1].price);
      const p2 = pts[2] || pts[1];
      const x2 = timeToX(p2.time);
      const y2 = toY(p2.price);
      const midX = (x1 + x2) / 2;
      const midY = (y1 + y2) / 2;
      const dx = midX - x0;
      const dy = midY - y0;
      const slope = Math.abs(dx) > 1 ? dy / dx : 0;
      const endX = padLeft + chartW;
      return (
        <g key={drawing.id} {...selectProps} opacity={isPreview ? 0.75 : 1}>
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth={1} strokeDasharray="3 3" opacity={0.7} />
          <line x1={x0} y1={y0} x2={endX} y2={y0 + slope * (endX - x0)} stroke={stroke} strokeWidth={sw} />
          <line x1={x1} y1={y1} x2={endX} y2={y1 + slope * (endX - x1)} stroke={stroke} strokeWidth={sw * 0.85} opacity={0.9} />
          <line x1={x2} y1={y2} x2={endX} y2={y2 + slope * (endX - x2)} stroke={stroke} strokeWidth={sw * 0.85} opacity={0.9} />
          {renderHandles()}
        </g>
      );
    }

    if (drawing.tool === 'fib_ext' && pts[0] && pts[1]) {
      const p0 = pts[0].price;
      const p1 = pts[1].price;
      const p2 = (pts[2] || pts[1]).price;
      const swing = p1 - p0;
      const xLeft = Math.min(timeToX(pts[0].time), timeToX((pts[2] || pts[1]).time));
      const xRight = Math.min(padLeft + chartW, Math.max(xLeft + 140, timeToX((pts[2] || pts[1]).time) + 180));
      const extLevels = (drawing.fibLevels && drawing.fibLevels.length > 0 ? drawing.fibLevels : fibExtLevels)
        .filter((l) => l.enabled);
      return (
        <g key={drawing.id} {...selectProps} opacity={isPreview ? 0.75 : 1}>
          <line x1={timeToX(pts[0].time)} y1={toY(p0)} x2={timeToX(pts[1].time)} y2={toY(p1)} stroke={stroke} strokeWidth={1} strokeDasharray="3 3" />
          <line x1={timeToX(pts[1].time)} y1={toY(p1)} x2={timeToX((pts[2] || pts[1]).time)} y2={toY(p2)} stroke={stroke} strokeWidth={1} strokeDasharray="3 3" />
          {extLevels.map((lvlCfg, idx) => {
            const lvl = lvlCfg.value;
            const val = p2 + swing * lvl;
            const y = toY(val);
            if (y < padTop - 10 || y > mainBottom + 10) return null;
            const highlight = lvl === 1.272 || lvl === 1.618;
            const lineClr = lvlCfg.color || (highlight ? '#f59e0b' : stroke);
            return (
              <g key={`${lvl}-${idx}`}>
                <line x1={xLeft} y1={y} x2={xRight} y2={y} stroke={lineClr} strokeWidth={highlight ? 1.5 : 1} strokeDasharray={highlight ? 'none' : '4 3'} />
                <text x={xLeft + 4} y={y - 3} fill={lineClr} className="text-[9px] font-mono font-semibold">
                  EXT {formatFibLabel(lvl, fibDisplayMode)} ({formatPrice(val, currency)})
                </text>
              </g>
            );
          })}
          {renderHandles()}
        </g>
      );
    }

    if (drawing.tool === 'price_range' && pts[0] && pts[1]) {
      const x1 = timeToX(pts[0].time);
      const x2 = timeToX(pts[1].time);
      const y1 = toY(pts[0].price);
      const y2 = toY(pts[1].price);
      const diff = pts[1].price - pts[0].price;
      const pct = pts[0].price > 0 ? (diff / pts[0].price) * 100 : 0;
      const up = diff >= 0;
      const clr = up ? '#10b981' : '#ef4444';
      const midX = (x1 + x2) / 2;
      return (
        <g key={drawing.id} {...selectProps} opacity={isPreview ? 0.85 : 1}>
          <rect x={Math.min(x1, x2)} y={Math.min(y1, y2)} width={Math.max(4, Math.abs(x2 - x1))} height={Math.max(4, Math.abs(y2 - y1))} fill={clr} fillOpacity={0.12} />
          <line x1={midX} y1={y1} x2={midX} y2={y2} stroke={clr} strokeWidth={1.8} />
          <line x1={Math.min(x1, x2)} y1={y1} x2={Math.max(x1, x2)} y2={y1} stroke={clr} strokeWidth={1.2} />
          <line x1={Math.min(x1, x2)} y1={y2} x2={Math.max(x1, x2)} y2={y2} stroke={clr} strokeWidth={1.2} />
          <rect x={midX - 78} y={(y1 + y2) / 2 - 11} width={156} height={22} rx={4} fill={clr} />
          <text x={midX} y={(y1 + y2) / 2 + 3} textAnchor="middle" fill="#ffffff" className="text-[9.5px] font-mono font-bold">
            {up ? '+' : ''}{formatPrice(Math.abs(diff), currency)} ({up ? '+' : ''}{pct.toFixed(2)}%)
          </text>
          {renderHandles()}
        </g>
      );
    }

    if (drawing.tool === 'fib' && pts[0] && pts[1]) {
      const x1 = Math.min(timeToX(pts[0].time), timeToX(pts[1].time));
      const x2 = Math.max(timeToX(pts[0].time), timeToX(pts[1].time));
      const fibW = Math.max(40, x2 - x1);
      const pStart = pts[0].price;
      const pEnd = pts[1].price;
      const levels = (drawing.fibLevels && drawing.fibLevels.length > 0 ? drawing.fibLevels : fibRetraceLevels)
        .filter((l) => l.enabled);
      return (
        <g key={drawing.id} {...selectProps} opacity={isPreview ? 0.75 : 1}>
          <line
            x1={timeToX(pts[0].time)}
            y1={toY(pStart)}
            x2={timeToX(pts[1].time)}
            y2={toY(pEnd)}
            stroke={stroke}
            strokeWidth={1}
            strokeDasharray="3 3"
          />
          {levels.map((lvlCfg, idx) => {
            const lvl = lvlCfg.value;
            const val = pEnd + (pStart - pEnd) * lvl;
            const y = toY(val);
            if (y < padTop - 10 || y > mainBottom + 10) return null;
            const lineClr = lvlCfg.color || (lvl === 0.618 || lvl === 0.5 ? '#f59e0b' : stroke);
            return (
              <g key={`${lvl}-${idx}`}>
                <line
                  x1={x1}
                  y1={y}
                  x2={x1 + fibW}
                  y2={y}
                  stroke={lineClr}
                  strokeWidth={lvl === 0 || lvl === 1 || lvl === 0.618 ? 1.4 : 1}
                />
                <text
                  x={x1 + 4}
                  y={y - 3}
                  fill={lineClr}
                  className="text-[9px] font-mono font-semibold"
                >
                  {formatFibLabel(lvl, fibDisplayMode)} ({formatPrice(val, currency)})
                </text>
              </g>
            );
          })}
          {renderHandles()}
        </g>
      );
    }

    if (drawing.tool === 'measure' && pts[0] && pts[1]) {
      const x1 = timeToX(pts[0].time);
      const x2 = timeToX(pts[1].time);
      const y1 = toY(pts[0].price);
      const y2 = toY(pts[1].price);
      const pct = pts[0].price > 0 ? ((pts[1].price - pts[0].price) / pts[0].price) * 100 : 0;
      const bars = Math.max(1, Math.round(Math.abs(pts[1].time - pts[0].time) / avgStepMs));
      const isUp = pct >= 0;
      const boxColor = isUp ? '#10b981' : '#ef4444';
      const rx = Math.min(x1, x2);
      const ry = Math.min(y1, y2);
      const rw = Math.max(6, Math.abs(x2 - x1));
      const rh = Math.max(6, Math.abs(y2 - y1));
      return (
        <g key={drawing.id} {...selectProps} opacity={isPreview ? 0.85 : 1}>
          <rect
            x={rx}
            y={ry}
            width={rw}
            height={rh}
            fill={boxColor}
            fillOpacity={0.14}
            stroke={boxColor}
            strokeWidth={1.2}
            strokeDasharray="3 2"
          />
          <rect x={rx} y={Math.max(padTop, ry - 20)} width={168} height={18} rx={4} fill={boxColor} />
          <text
            x={rx + 6}
            y={Math.max(padTop, ry - 20) + 12}
            fill="#ffffff"
            className="text-[10px] font-mono font-bold"
          >
            {isUp ? '+' : ''}
            {pct.toFixed(2)}% · {bars} bar
          </text>
          {renderHandles()}
        </g>
      );
    }

    if ((drawing.tool === 'long_pos' || drawing.tool === 'short_pos') && pts[0] && pts[1] && pts[2]) {
      const entryPt = pts[0];
      const tpPt = pts[1];
      const slPt = pts[2];
      const xLeft = timeToX(entryPt.time);
      const xRight = Math.max(xLeft + 36, timeToX(tpPt.time));
      const wBox = xRight - xLeft;
      const yEntry = toY(entryPt.price);
      const yTp = toY(tpPt.price);
      const ySl = toY(slPt.price);

      const risk = Math.max(1e-9, Math.abs(entryPt.price - slPt.price));
      const reward = Math.abs(tpPt.price - entryPt.price);
      const rr = reward / risk;

      return (
        <g key={drawing.id} {...selectProps} opacity={isPreview ? 0.85 : 1}>
          {/* Profit Box */}
          <rect
            x={xLeft}
            y={Math.min(yEntry, yTp)}
            width={wBox}
            height={Math.max(4, Math.abs(yTp - yEntry))}
            fill="#16a34a"
            fillOpacity={0.2}
            stroke="#16a34a"
            strokeWidth={1}
          />
          {/* Loss Box */}
          <rect
            x={xLeft}
            y={Math.min(yEntry, ySl)}
            width={wBox}
            height={Math.max(4, Math.abs(ySl - yEntry))}
            fill="#dc2626"
            fillOpacity={0.2}
            stroke="#dc2626"
            strokeWidth={1}
          />
          {/* Entry Baseline */}
          <line x1={xLeft} y1={yEntry} x2={xRight} y2={yEntry} stroke="#2563eb" strokeWidth={1.6} />
          <rect x={xLeft + 4} y={yEntry - 9} width={144} height={17} rx={3} fill="#0f172a" />
          <text x={xLeft + 8} y={yEntry + 3} fill="#ffffff" className="text-[9px] font-mono font-semibold">
            {drawing.tool === 'long_pos' ? 'LONG' : 'SHORT'} R:R 1:{rr.toFixed(2)}
          </text>
          {renderHandles()}
        </g>
      );
    }

    if (drawing.tool === 'brush' && pts.length >= 2) {
      const polylinePts = pts.map((p) => `${timeToX(p.time).toFixed(1)},${toY(p.price).toFixed(1)}`).join(' ');
      return (
        <g key={drawing.id} {...selectProps} opacity={isPreview ? 0.8 : 1}>
          <polyline
            fill="none"
            stroke={stroke}
            strokeWidth={sw}
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePts}
          />
        </g>
      );
    }

    if (drawing.tool === 'text' && pts[0]) {
      const x = timeToX(pts[0].time);
      const y = toY(pts[0].price);
      const label = drawing.text || 'Catatan';
      const boxW = Math.max(60, label.length * 6.4 + 16);
      return (
        <g key={drawing.id} {...selectProps}>
          <rect
            x={x}
            y={y - 18}
            width={boxW}
            height={20}
            rx={4}
            fill={stroke}
            fillOpacity={0.92}
          />
          <text x={x + 8} y={y - 5} fill="#ffffff" className="text-[10px] font-medium">
            {label}
          </text>
          {renderHandles()}
        </g>
      );
    }

    return null;
  };

  // Sub-pane renderer helper (supports both primary and secondary sub-panes!)
  const renderSubPane = (paneId: ChartSubPaneId, topY: number, bottomY: number) => {
    const mapY = (val: number, minV: number, maxV: number) => {
      const ratio = (val - minV) / Math.max(1e-9, maxV - minV);
      return bottomY - ratio * (bottomY - topY);
    };

    const toPt = (localIndex: number, val: number | null | undefined, minY: number, maxY: number) => {
      if (typeof val !== 'number' || !Number.isFinite(val)) return '';
      const x = toX(localIndex);
      const y = mapY(val, minY, maxY);
      if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y)) return '';
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    };

    const label = SUB_PANE_DEFINITIONS.find((s) => s.id === paneId)?.label || paneId.toUpperCase();

    let content: React.ReactNode = null;
    if (paneId === 'volume') {
      const maxVol = Math.max(1, ...visibleCandles.map((c) => c.volume || 0));
      content = (
        <g>
          {visibleCandles.map((c, localIdx) => {
            if (renderStep > 1 && localIdx % renderStep !== 0 && localIdx !== visibleCandles.length - 1) return null;
            const cx = toX(localIdx);
            const h = ((c.volume || 0) / maxVol) * (bottomY - topY);
            const isBull = c.close >= c.open;
            const barW = renderStep > 1 ? Math.max(1.5, candleWidth * renderStep * 0.85) : candleWidth;
            return (
              <rect
                key={`v_${c.time}`}
                x={cx - barW / 2}
                y={bottomY - h}
                width={barW}
                height={Math.max(1, h)}
                fill={isBull ? 'rgba(22, 163, 74, 0.55)' : 'rgba(220, 38, 38, 0.55)'}
              />
            );
          })}
          <polyline
            fill="none"
            stroke="#f59e0b"
            strokeWidth={1.2}
            points={visibleCandles
              .map((_, localIdx) => toPt(localIdx, indicators.volumeMa20[startIdx + localIdx], 0, maxVol))
              .filter(Boolean)
              .join(' ')}
          />
        </g>
      );
    } else if (paneId === 'rsi') {
      content = (
        <g>
          <rect
            x={padLeft}
            y={mapY(70, 0, 100)}
            width={chartW}
            height={mapY(30, 0, 100) - mapY(70, 0, 100)}
            fill="#0284c7"
            fillOpacity={0.07}
          />
          {[30, 50, 70].map((lvl) => (
            <line
              key={lvl}
              x1={padLeft}
              y1={mapY(lvl, 0, 100)}
              x2={padLeft + chartW}
              y2={mapY(lvl, 0, 100)}
              stroke="#94a3b8"
              strokeDasharray="3 3"
              strokeWidth={0.8}
              opacity={0.6}
            />
          ))}
          <polyline
            fill="none"
            stroke="#0284c7"
            strokeWidth={1.6}
            points={visibleCandles
              .map((_, localIdx) => toPt(localIdx, indicators.rsi14[startIdx + localIdx], 0, 100))
              .filter(Boolean)
              .join(' ')}
          />
        </g>
      );
    } else if (paneId === 'macd') {
      const vals: number[] = [];
      visibleCandles.forEach((_, localIdx) => {
        const gIdx = startIdx + localIdx;
        if (typeof indicators.macdLine[gIdx] === 'number') vals.push(Math.abs(indicators.macdLine[gIdx]!));
        if (typeof indicators.macdSignal[gIdx] === 'number') vals.push(Math.abs(indicators.macdSignal[gIdx]!));
        if (typeof indicators.macdHist[gIdx] === 'number') vals.push(Math.abs(indicators.macdHist[gIdx]!));
      });
      const maxAbs = Math.max(1e-6, ...vals) * 1.15;
      const y0 = mapY(0, -maxAbs, maxAbs);
      content = (
        <g>
          <line x1={padLeft} y1={y0} x2={padLeft + chartW} y2={y0} stroke="#94a3b8" strokeWidth={0.8} />
          {visibleCandles.map((c, localIdx) => {
            const hist = indicators.macdHist[startIdx + localIdx] ?? 0;
            const yVal = mapY(hist, -maxAbs, maxAbs);
            return (
              <rect
                key={`mh_${c.time}`}
                x={toX(localIdx) - candleWidth / 2}
                y={Math.min(y0, yVal)}
                width={candleWidth}
                height={Math.max(1, Math.abs(yVal - y0))}
                fill={hist >= 0 ? 'rgba(22, 163, 74, 0.6)' : 'rgba(220, 38, 38, 0.6)'}
              />
            );
          })}
          <polyline
            fill="none"
            stroke="#2563eb"
            strokeWidth={1.3}
            points={visibleCandles
              .map((_, i) => toPt(i, indicators.macdLine[startIdx + i], -maxAbs, maxAbs))
              .filter(Boolean)
              .join(' ')}
          />
          <polyline
            fill="none"
            stroke="#f59e0b"
            strokeWidth={1.2}
            points={visibleCandles
              .map((_, i) => toPt(i, indicators.macdSignal[startIdx + i], -maxAbs, maxAbs))
              .filter(Boolean)
              .join(' ')}
          />
        </g>
      );
    } else if (paneId === 'stoch') {
      content = (
        <g>
          {[20, 50, 80].map((lvl) => (
            <line
              key={lvl}
              x1={padLeft}
              y1={mapY(lvl, 0, 100)}
              x2={padLeft + chartW}
              y2={mapY(lvl, 0, 100)}
              stroke="#94a3b8"
              strokeDasharray="3 3"
              strokeWidth={0.8}
              opacity={0.6}
            />
          ))}
          <polyline
            fill="none"
            stroke="#2563eb"
            strokeWidth={1.4}
            points={visibleCandles
              .map((_, i) => toPt(i, indicators.stochK[startIdx + i], 0, 100))
              .filter(Boolean)
              .join(' ')}
          />
          <polyline
            fill="none"
            stroke="#f97316"
            strokeWidth={1.3}
            points={visibleCandles
              .map((_, i) => toPt(i, indicators.stochD[startIdx + i], 0, 100))
              .filter(Boolean)
              .join(' ')}
          />
        </g>
      );
    } else if (paneId === 'atr') {
      const vals = visibleCandles
        .map((_, i) => indicators.atr14[startIdx + i])
        .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
      const lo = vals.length > 0 ? Math.min(...vals) * 0.9 : 0;
      const hi = vals.length > 0 ? Math.max(...vals) * 1.1 : 1;
      content = (
        <polyline
          fill="none"
          stroke="#e11d48"
          strokeWidth={1.5}
          points={visibleCandles
            .map((_, i) => toPt(i, indicators.atr14[startIdx + i], lo, hi))
            .filter(Boolean)
            .join(' ')}
        />
      );
    } else if (paneId === 'adx') {
      content = (
        <g>
          <line
            x1={padLeft}
            y1={mapY(25, 0, 80)}
            x2={padLeft + chartW}
            y2={mapY(25, 0, 80)}
            stroke="#94a3b8"
            strokeDasharray="3 3"
            strokeWidth={0.8}
          />
          <polyline
            fill="none"
            stroke="#10b981"
            strokeWidth={1.2}
            points={visibleCandles
              .map((_, i) => toPt(i, indicators.adx14.plusDi[startIdx + i], 0, 80))
              .filter(Boolean)
              .join(' ')}
          />
          <polyline
            fill="none"
            stroke="#ef4444"
            strokeWidth={1.2}
            points={visibleCandles
              .map((_, i) => toPt(i, indicators.adx14.minusDi[startIdx + i], 0, 80))
              .filter(Boolean)
              .join(' ')}
          />
          <polyline
            fill="none"
            stroke="#6366f1"
            strokeWidth={1.7}
            points={visibleCandles
              .map((_, i) => toPt(i, indicators.adx14.adx[startIdx + i], 0, 80))
              .filter(Boolean)
              .join(' ')}
          />
        </g>
      );
    } else if (paneId === 'obv') {
      const vals = visibleCandles
        .map((_, i) => indicators.obv[startIdx + i])
        .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
      const lo = vals.length > 0 ? Math.min(...vals) : 0;
      const hi = vals.length > 0 ? Math.max(...vals) : 1;
      content = (
        <polyline
          fill="none"
          stroke="#0d9488"
          strokeWidth={1.5}
          points={visibleCandles
            .map((_, i) => toPt(i, indicators.obv[startIdx + i], lo, hi))
            .filter(Boolean)
            .join(' ')}
        />
      );
    } else if (paneId === 'cci') {
      content = (
        <g>
          {[-100, 0, 100].map((lvl) => (
            <line
              key={lvl}
              x1={padLeft}
              y1={mapY(lvl, -250, 250)}
              x2={padLeft + chartW}
              y2={mapY(lvl, -250, 250)}
              stroke="#94a3b8"
              strokeDasharray="3 3"
              strokeWidth={0.8}
              opacity={0.6}
            />
          ))}
          <polyline
            fill="none"
            stroke="#8b5cf6"
            strokeWidth={1.5}
            points={visibleCandles
              .map((_, i) => {
                const v = indicators.cci20[startIdx + i];
                return typeof v === 'number' && Number.isFinite(v)
                  ? toPt(i, Math.max(-250, Math.min(250, v)), -250, 250)
                  : '';
              })
              .filter(Boolean)
              .join(' ')}
          />
        </g>
      );
    }

    return (
      <g>
        <line
          x1={padLeft}
          y1={topY - 6}
          x2={padLeft + chartW}
          y2={topY - 6}
          stroke="currentColor"
          className="text-slate-200 dark:text-slate-800"
          strokeWidth={1}
        />
        <text
          x={padLeft + chartW + 6}
          y={topY + 10}
          className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono font-semibold"
        >
          {label.split(' ')[0]}
        </text>
        {content}
      </g>
    );
  };

  const filteredOverlayDefs = useMemo(() => {
    const q = indicatorSearch.trim().toLowerCase();
    if (!q) return OVERLAY_DEFINITIONS;
    return OVERLAY_DEFINITIONS.filter(
      (d) => d.label.toLowerCase().includes(q) || d.category.toLowerCase().includes(q),
    );
  }, [indicatorSearch]);

  const timeTicks = useMemo(() => {
    if (visibleCandles.length < 4) return [];
    const spanMs =
      visibleCandles[visibleCandles.length - 1].time - visibleCandles[0].time;
    const isMultiYear = spanMs > 365 * 2 * 86_400_000;
    const isLongSpan = spanMs > 14 * 86_400_000;
    const indices = [
      0,
      Math.floor(visibleCandles.length * 0.25),
      Math.floor(visibleCandles.length * 0.5),
      Math.floor(visibleCandles.length * 0.75),
      visibleCandles.length - 1,
    ];
    return Array.from(new Set(indices)).map((idx) => {
      const d = new Date(visibleCandles[idx].time);
      const label = isMultiYear
        ? d.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })
        : isLongSpan
        ? d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
        : d.toLocaleString('id-ID', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          });
      return {
        idx,
        x: toX(idx),
        label,
      };
    });
  }, [visibleCandles, toX]);

  return (
    <div
      className={
        isExpanded
          ? 'fixed inset-0 z-50 bg-white dark:bg-slate-950 p-4 sm:p-6 overflow-y-auto space-y-3'
          : 'space-y-3 relative'
      }
    >
      {/* Active Strategy Preset Strip */}
      {activeStrategyPreset && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span
              className={`font-mono font-bold ${
                activeStrategyPreset.bias === 'SHORT'
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {activeStrategyPreset.bias}
            </span>
            <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
              {activeStrategyPreset.title}
            </span>
            <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">
              · Oleh {activeStrategyPreset.authorDisplayName} · Indikator: {activeStrategyPreset.overlays.join(', ').toUpperCase()}
            </span>
          </div>
          {onClearStrategyPreset && (
            <button
              type="button"
              onClick={onClearStrategyPreset}
              className="text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span>Lepas Strategi</span>
            </button>
          )}
        </div>
      )}

      {/* Top TradingView-Style Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          {/* Quick Timeframe Switcher */}
          <div className="min-w-0 max-w-full sm:w-auto">
            <ScrollableSubMenu
              ariaLabel="Timeframe grafik"
              className="p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800"
              trackClassName="gap-0.5 text-xs font-mono font-semibold"
            >
              {(['1m', '5m', '15m', '1H', '4H', '1D', '1W'] as const).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => onChangeTimeframe?.(tf)}
                  className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    timeframe === tf
                      ? 'bg-emerald-600 text-white shadow-xs font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                  title={`Ganti timeframe ke ${tf}`}
                >
                  {tf}
                </button>
              ))}
            </ScrollableSubMenu>
          </div>

          {/* Chart Style Switcher (6 TradingView Styles) */}
          <div className="min-w-0 max-w-full sm:w-auto">
            <ScrollableSubMenu
              ariaLabel="Gaya candlestick chart"
              className="p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800"
              trackClassName="gap-0.5 text-xs"
            >
              {(
                [
                  { id: 'candles', label: 'Candle' },
                  { id: 'heikin_ashi', label: 'Heikin' },
                  { id: 'hollow', label: 'Hollow' },
                  { id: 'area', label: 'Area' },
                  { id: 'line', label: 'Line' },
                  { id: 'baseline', label: 'Baseline' },
                ] as const
              ).map((style) => (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setChartStyle(style.id)}
                  className={`px-2 py-1 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                    chartStyle === style.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs font-bold'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {style.label}
                </button>
              ))}
            </ScrollableSubMenu>
          </div>

          {/* Indicators Fx Picker Button */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setShowIndicatorModal((v) => !v)}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                showIndicatorModal
                  ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Indikator fx ({activeOverlays.length})</span>
            </button>

            {showIndicatorModal && (
              <div className="absolute left-0 top-full mt-2 z-40 w-80 sm:w-96 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Indikator Teknikal TradingView
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowIndicatorModal(false)}
                    aria-label="Tutup panel indikator"
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <input
                  type="text"
                  value={indicatorSearch}
                  onChange={(e) => setIndicatorSearch(e.target.value)}
                  placeholder="Cari indikator (EMA, Supertrend, Ichimoku, VWAP)..."
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />

                <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                  {filteredOverlayDefs.map((ind) => {
                    const active = hasOverlay(ind.id);
                    return (
                      <button
                        key={ind.id}
                        type="button"
                        onClick={() => toggleOverlay(ind.id)}
                        className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between transition-colors ${
                          active
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 font-semibold'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: ind.color }}
                          />
                          <span>{ind.label}</span>
                        </span>
                        <span className="text-[11px] text-slate-400">{ind.category}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Panel Bawah 1
                    </label>
                    <select
                      value={primarySubPane}
                      onChange={(e) => setPrimarySubPane(e.target.value as ChartSubPaneId)}
                      className="w-full px-2 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      {SUB_PANE_DEFINITIONS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Panel Bawah 2 (Osilator)
                    </label>
                    <select
                      value={secondarySubPane}
                      onChange={(e) => setSecondarySubPane(e.target.value as ChartSubPaneId | 'none')}
                      className="w-full px-2 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      <option value="none">Nonaktif</option>
                      {SUB_PANE_DEFINITIONS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Quick Sub-Pane Switcher */}
          <div className="min-w-0 max-w-full sm:w-auto">
            <ScrollableSubMenu
              ariaLabel="Panel osilator bawah"
              className="p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800"
              trackClassName="gap-0.5 text-xs"
            >
              {(['volume', 'rsi', 'macd', 'stoch', 'adx'] as const).map((pane) => (
                <button
                  key={pane}
                  type="button"
                  onClick={() => setPrimarySubPane(pane)}
                  className={`px-2 py-1 rounded-md font-medium uppercase transition-colors whitespace-nowrap shrink-0 ${
                    primarySubPane === pane
                      ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs font-bold'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {pane}
                </button>
              ))}
            </ScrollableSubMenu>
          </div>
        </div>

        {/* Action Controls: Tools, Alarm, Snapshot, Appearance Settings, Zoom & Fullscreen */}
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setMagnetSnap((m) => !m)}
            title="Magnet OHLC (tempel otomatis ke High/Low/Open/Close candle)"
            className={`p-1.5 rounded-lg border text-xs transition-colors ${
              magnetSnap
                ? 'border-sky-500/40 bg-sky-50 dark:bg-sky-950/30 text-sky-700 dark:text-sky-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setHideDrawings((h) => !h)}
            title={hideDrawings ? 'Tampilkan gambar' : 'Sembunyikan sementara gambar'}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {hideDrawings ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setLockDrawings((l) => !l)}
            title={lockDrawings ? 'Buka kunci gambar' : 'Kunci semua gambar agar tidak bergeser'}
            className={`p-1.5 rounded-lg border text-xs transition-colors ${
              lockDrawings
                ? 'border-amber-500/50 bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {lockDrawings ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() =>
              setDrawings((prev) => {
                if (prev.length === 0) return prev;
                setRedoStack((r) => [...r, prev[prev.length - 1]]);
                return prev.slice(0, -1);
              })
            }
            disabled={drawings.length === 0}
            title="Undo gambar terakhir (Ctrl+Z)"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() =>
              setRedoStack((rPrev) => {
                if (rPrev.length === 0) return rPrev;
                const restored = rPrev[rPrev.length - 1];
                setDrawings((dPrev) => [...dPrev, restored]);
                return rPrev.slice(0, -1);
              })
            }
            disabled={redoStack.length === 0}
            title="Redo gambar (Ctrl+Shift+Z)"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (drawings.length > 0) setRedoStack([]);
              setDrawings([]);
              setDraftPoints([]);
              setSelectedDrawingId(null);
            }}
            disabled={drawings.length === 0}
            title="Hapus semua gambar di aset ini"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-40 inline-flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {drawings.length > 0 && <span className="text-[10px] font-mono tabular-nums">{drawings.length}</span>}
          </button>

          {/* Quick Color & Stroke Width Selector */}
          <div className="hidden xl:flex items-center gap-1 px-1.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900">
            {DRAWING_COLORS.slice(0, 5).map((clr) => (
              <button
                key={clr.id}
                type="button"
                title={`Warna garis: ${clr.label}`}
                onClick={() => setDrawColor(clr.id)}
                className={`w-3.5 h-3.5 rounded-full transition-transform cursor-pointer ${
                  drawColor === clr.id ? 'ring-2 ring-offset-1 ring-slate-400 scale-110' : 'opacity-80 hover:opacity-100'
                }`}
                style={{ backgroundColor: clr.id }}
              />
            ))}
            <div className="h-3 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" />
            {[1.2, 2.0, 3.0].map((w) => (
              <button
                key={w}
                type="button"
                title={`Ketebalan garis ${w}px`}
                onClick={() => setLineWidth(w)}
                className={`px-1 py-0.5 rounded text-[9px] font-mono cursor-pointer ${
                  Math.abs(lineWidth - w) < 0.25
                    ? 'bg-emerald-600 text-white font-bold'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {w === 1.2 ? '1px' : w === 2.0 ? '2px' : '3px'}
              </button>
            ))}
          </div>

          <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" />

          {/* Price Alert Simulation Button */}
          <button
            type="button"
            onClick={() => {
              setAlertTargetPrice(String(currentPrice || ''));
              setShowAlertModal(true);
            }}
            title={`Pasang Alarm Harga (Aktif: ${priceAlerts.length})`}
            className={`p-1.5 rounded-lg border text-xs transition-colors relative ${
              priceAlerts.length > 0
                ? 'border-amber-500/50 bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 font-bold'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            {priceAlerts.length > 0 && (
              <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-amber-500 text-slate-950 font-mono text-[9px] rounded-full flex items-center justify-center font-bold">
                {priceAlerts.length}
              </span>
            )}
          </button>

          {/* Camera Snapshot Button */}
          <button
            type="button"
            onClick={handleSnapshot}
            title="Ambil Snapshot Grafik (Unduh PNG)"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>

          {/* Chart Colors & Appearance Settings Modal Trigger */}
          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            title="Pengaturan Warna Grafik & Tampilan TradingView"
            className={`p-1.5 rounded-lg border text-xs transition-colors ${
              showSettingsModal
                ? 'border-indigo-500/50 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" />

          <button
            type="button"
            onClick={() => setRightOffset((r) => Math.min(maxRightOffset, r + Math.max(10, Math.round(effectiveBarCount * 0.35))))}
            title="Geser ke Kiri (Riwayat Lama)"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setRightOffset((r) => Math.max(minRightOffset, r - Math.max(10, Math.round(effectiveBarCount * 0.35))))}
            title="Geser ke Kanan (Harga Terbaru / Proyeksi)"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setBarCount((b) => Math.max(minBarCount, Math.round(b * 0.78)))}
            title="Zoom In (Perbesar Grafik)"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setBarCount((b) => Math.min(maxBarCount, Math.round(b * 1.28)))}
            title="Zoom Out (Perkecil Grafik)"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setBarCount(Math.max(20, sourceCandles.length + 6));
              setRightOffset(-4);
              setYZoom(1);
              setYPanRatio(0);
            }}
            title="Tampilkan Semua Candle"
            className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            Fit
          </button>
          <button
            type="button"
            onClick={() => {
              setBarCount(80);
              setRightOffset(-4);
              setYZoom(1);
              setYPanRatio(0);
            }}
            title="Reset Zoom & Posisi Grafik"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            title={isExpanded ? 'Keluar Layar Penuh' : 'Perbesar Grafik (Layar Penuh)'}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Alert Notice Banner */}
      {alertNotice && (
        <div className="flex items-center justify-between px-3.5 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold shadow-md animate-in fade-in">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 shrink-0" />
            <span>{alertNotice}</span>
          </div>
          <button type="button" onClick={() => setAlertNotice(null)} className="p-0.5 hover:bg-amber-600/30 rounded">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Snapshot Notice Banner */}
      {snapshotNotice && (
        <div className="flex items-center justify-between px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold shadow-md animate-in fade-in">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 shrink-0" />
            <span>{snapshotNotice}</span>
          </div>
          <button type="button" onClick={() => setSnapshotNotice(null)} className="p-0.5 hover:bg-emerald-700 rounded">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Price Alert Modal */}
      {showAlertModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Pasang Alarm Harga {symbol}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAlertModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Target Harga ({currency})
                </label>
                <input
                  type="number"
                  step="any"
                  value={alertTargetPrice}
                  onChange={(e) => setAlertTargetPrice(e.target.value)}
                  placeholder={`Harga saat ini: ${formatPrice(currentPrice, currency)}`}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono font-semibold"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Catatan / Label Alarm
                </label>
                <input
                  type="text"
                  value={alertTargetLabel}
                  onChange={(e) => setAlertTargetLabel(e.target.value)}
                  placeholder="Misal: Breakout Resistance, Entry Buy..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              {priceAlerts.length > 0 && (
                <div>
                  <span className="block font-medium text-slate-500 dark:text-slate-400 mb-1 text-[11px]">
                    Alarm Aktif ({priceAlerts.length}):
                  </span>
                  <div className="max-h-28 overflow-y-auto space-y-1">
                    {priceAlerts.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between p-1.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px]"
                      >
                        <span className="font-mono text-slate-700 dark:text-slate-300">
                          {formatPrice(a.price, currency)} - {a.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveAlert(a.id)}
                          className="text-rose-500 hover:text-rose-600 font-bold px-1"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowAlertModal(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleAddAlert}
                className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold shadow-xs"
              >
                Simpan Alarm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TradingView Appearance & Color Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Palette className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Pengaturan Warna & Tampilan Grafik TradingView
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Theme Presets */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Preset Tema TradingView
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {CHART_THEME_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setAppearance((prev) => ({
                        ...prev,
                        bullColor: preset.bullColor,
                        bearColor: preset.bearColor,
                        bgTheme: preset.bgTheme,
                        gridStyle: preset.gridStyle,
                      }))
                    }
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-left hover:border-indigo-500 transition-colors"
                  >
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: preset.bullColor }} />
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: preset.bearColor }} />
                    </div>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block truncate">
                      {preset.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Candle Colors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
              {/* Bullish Candle Color */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: appearance.bullColor }} />
                    Candle Bullish (Naik)
                  </span>
                  <input
                    type="color"
                    value={appearance.bullColor}
                    onChange={(e) => setAppearance((prev) => ({ ...prev, bullColor: e.target.value }))}
                    className="w-7 h-7 rounded border-0 cursor-pointer p-0 bg-transparent"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_CANDLE_COLORS.bullish.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setAppearance((prev) => ({ ...prev, bullColor: c.hex }))}
                      title={c.label}
                      className={`w-6 h-6 rounded-full border-2 transition-transform ${
                        appearance.bullColor.toLowerCase() === c.hex.toLowerCase()
                          ? 'border-indigo-500 scale-110 shadow-md'
                          : 'border-transparent hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>

              {/* Bearish Candle Color */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: appearance.bearColor }} />
                    Candle Bearish (Turun)
                  </span>
                  <input
                    type="color"
                    value={appearance.bearColor}
                    onChange={(e) => setAppearance((prev) => ({ ...prev, bearColor: e.target.value }))}
                    className="w-7 h-7 rounded border-0 cursor-pointer p-0 bg-transparent"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_CANDLE_COLORS.bearish.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setAppearance((prev) => ({ ...prev, bearColor: c.hex }))}
                      title={c.label}
                      className={`w-6 h-6 rounded-full border-2 transition-transform ${
                        appearance.bearColor.toLowerCase() === c.hex.toLowerCase()
                          ? 'border-indigo-500 scale-110 shadow-md'
                          : 'border-transparent hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Background Theme & Grid Options */}
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tema Latar Belakang Grafik
                  </label>
                  <select
                    value={appearance.bgTheme}
                    onChange={(e) =>
                      setAppearance((prev) => ({
                        ...prev,
                        bgTheme: e.target.value as ChartAppearanceConfig['bgTheme'],
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="tradingview_dark">TradingView Dark (#131722)</option>
                    <option value="oled_black">OLED Deep Black (#030712)</option>
                    <option value="midnight_blue">Midnight Blue (#0b1120)</option>
                    <option value="slate_dark">Slate Dark (#0f172a)</option>
                    <option value="clean_light">Clean Studio Light (#ffffff)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Gaya Garis Kisi (Grid)
                  </label>
                  <select
                    value={appearance.gridStyle}
                    onChange={(e) =>
                      setAppearance((prev) => ({
                        ...prev,
                        gridStyle: e.target.value as ChartAppearanceConfig['gridStyle'],
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="dashed">Garis Putus-Putus (Dashed)</option>
                    <option value="dotted">Titik-Titik (Dotted)</option>
                    <option value="solid">Garis Penuh (Solid)</option>
                    <option value="none">Tanpa Kisi (Clean)</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    Transparansi Kisi ({Math.round(appearance.gridOpacity * 100)}%)
                  </span>
                </div>
                <input
                  type="range"
                  min="0.05"
                  max="0.8"
                  step="0.05"
                  value={appearance.gridOpacity}
                  onChange={(e) =>
                    setAppearance((prev) => ({ ...prev, gridOpacity: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-indigo-600"
                />
              </div>
            </div>

            {/* TradingView Feature Toggles */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              <span className="block font-bold text-slate-700 dark:text-slate-300">
                Fitur Visual TradingView
              </span>

              <label className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                <span className="text-slate-700 dark:text-slate-300">
                  Countdown Timer Candle (Hitungan Mundur Penutupan)
                </span>
                <input
                  type="checkbox"
                  checked={appearance.showCountdown}
                  onChange={(e) => setAppearance((prev) => ({ ...prev, showCountdown: e.target.checked }))}
                  className="w-4 h-4 rounded text-indigo-600 accent-indigo-600"
                />
              </label>

              <label className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                <span className="text-slate-700 dark:text-slate-300">
                  Watermark Simbol Aset & Timeframe di Latar
                </span>
                <input
                  type="checkbox"
                  checked={appearance.showWatermark}
                  onChange={(e) => setAppearance((prev) => ({ ...prev, showWatermark: e.target.checked }))}
                  className="w-4 h-4 rounded text-indigo-600 accent-indigo-600"
                />
              </label>

              <label className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                <span className="text-slate-700 dark:text-slate-300">
                  Floating 1-Click Buy / Sell Quick Bar
                </span>
                <input
                  type="checkbox"
                  checked={appearance.showQuickTradeBar}
                  onChange={(e) =>
                    setAppearance((prev) => ({ ...prev, showQuickTradeBar: e.target.checked }))
                  }
                  className="w-4 h-4 rounded text-indigo-600 accent-indigo-600"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  setShowSettingsModal(false);
                  setFibSettingsTab('retrace');
                  setFibSaveNotice(null);
                  setShowFibSettingsModal(true);
                }}
                className="w-full flex items-center justify-between p-2.5 rounded-lg border border-violet-500/30 bg-violet-500/10 hover:bg-violet-500/15 text-violet-700 dark:text-violet-300 text-xs font-semibold cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Percent className="w-3.5 h-3.5" />
                  Atur Angka Level Fibonacci (Retracement / Extension / Auto Fib)
                </span>
                <span className="text-[11px] font-mono">
                  {fibRetraceLevels.filter((l) => l.enabled).length} level
                </span>
              </button>
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setAppearance(DEFAULT_APPEARANCE)}
                className="text-xs text-rose-500 hover:text-rose-600 font-semibold"
              >
                Reset ke Default TradingView
              </button>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Fibonacci Levels Settings Modal (Retracement, Extension & Auto Fib) */}
      {showFibSettingsModal && (() => {
        const editingSelectedFib =
          selectedDrawing &&
          ((fibSettingsTab === 'retrace' && selectedDrawing.tool === 'fib') ||
            (fibSettingsTab === 'ext' && selectedDrawing.tool === 'fib_ext'));
        const activeList: FibLevelConfig[] = editingSelectedFib
          ? (selectedDrawing.fibLevels && selectedDrawing.fibLevels.length > 0
              ? selectedDrawing.fibLevels
              : fibSettingsTab === 'ext'
                ? fibExtLevels
                : fibRetraceLevels)
          : fibSettingsTab === 'ext'
            ? fibExtLevels
            : fibRetraceLevels;

        const updateActiveList = (next: FibLevelConfig[]) => {
          const cloned = next.map((l) => ({ ...l }));
          if (editingSelectedFib && selectedDrawing) {
            setDrawings((prev) =>
              prev.map((d) =>
                d.id === selectedDrawing.id ? { ...d, fibLevels: cloned } : d,
              ),
            );
          } else if (fibSettingsTab === 'ext') {
            setFibExtLevels(cloned);
          } else {
            setFibRetraceLevels(cloned);
          }
          setFibSaveNotice(null);
        };

        const presets = fibSettingsTab === 'ext' ? FIB_EXT_PRESETS : FIB_RETRACE_PRESETS;
        const defaultList =
          fibSettingsTab === 'ext' ? DEFAULT_FIB_EXT_LEVELS : DEFAULT_FIB_RETRACE_LEVELS;

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setShowFibSettingsModal(false)}
          >
            <div
              className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-5 space-y-4 text-xs max-h-[88vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Percent className="w-4 h-4 text-violet-500" />
                    Pengaturan Angka Fibonacci
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {editingSelectedFib
                      ? 'Mengubah level khusus objek Fibonacci yang sedang dipilih.'
                      : 'Mengubah level default global (Retracement / Extension & Auto Fib).'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFibSettingsModal(false)}
                  aria-label="Tutup pengaturan Fibonacci"
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Tab Switcher + Format Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setFibSettingsTab('retrace');
                      setFibSaveNotice(null);
                    }}
                    className={`px-3 py-1.5 font-semibold cursor-pointer ${
                      fibSettingsTab === 'retrace'
                        ? 'bg-violet-600 text-white'
                        : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Retracement &amp; Auto Fib
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFibSettingsTab('ext');
                      setFibSaveNotice(null);
                    }}
                    className={`px-3 py-1.5 font-semibold cursor-pointer ${
                      fibSettingsTab === 'ext'
                        ? 'bg-violet-600 text-white'
                        : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Extension (3-Pt)
                  </button>
                </div>

                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-[11px]">
                  <button
                    type="button"
                    onClick={() => setFibDisplayMode('percent')}
                    className={`px-2 py-1 font-mono cursor-pointer ${
                      fibDisplayMode === 'percent'
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                    title="Tampilkan sebagai persentase (61.8%)"
                  >
                    %
                  </button>
                  <button
                    type="button"
                    onClick={() => setFibDisplayMode('ratio')}
                    className={`px-2 py-1 font-mono cursor-pointer ${
                      fibDisplayMode === 'ratio'
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                    title="Tampilkan sebagai angka rasio (0.618)"
                  >
                    0.618
                  </button>
                </div>
              </div>

              {/* Quick Presets */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 mr-1">
                  Preset:
                </span>
                {presets.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      updateActiveList(preset.levels);
                      setFibSaveNotice(`Preset "${preset.label}" diterapkan.`);
                    }}
                    className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-violet-500 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Editable Level Rows */}
              <div className="overflow-y-auto flex-1 pr-1 space-y-1.5 max-h-60">
                {activeList.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-2.5 py-1.5"
                  >
                    <input
                      type="checkbox"
                      checked={item.enabled}
                      onChange={(e) => {
                        const next = activeList.map((l, i) =>
                          i === idx ? { ...l, enabled: e.target.checked } : l,
                        );
                        updateActiveList(next);
                      }}
                      className="w-3.5 h-3.5 accent-violet-600 cursor-pointer shrink-0"
                    />
                    <input
                      type="number"
                      step="0.001"
                      value={item.value}
                      onChange={(e) => {
                        const parsed = Number(e.target.value);
                        if (!Number.isFinite(parsed)) return;
                        const next = activeList.map((l, i) =>
                          i === idx ? { ...l, value: parsed } : l,
                        );
                        updateActiveList(next);
                      }}
                      aria-label={`Angka level Fibonacci ${idx + 1}`}
                      className="flex-1 min-w-0 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
                    />
                    <span className="text-[10px] font-mono tabular-nums text-slate-400 w-12 text-right shrink-0">
                      {formatFibLabel(item.value, 'percent')}
                    </span>
                    <input
                      type="color"
                      value={item.color || '#8b5cf6'}
                      onChange={(e) => {
                        const next = activeList.map((l, i) =>
                          i === idx ? { ...l, color: e.target.value } : l,
                        );
                        updateActiveList(next);
                      }}
                      aria-label={`Warna level Fibonacci ${item.value}`}
                      className="w-6 h-6 rounded border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer shrink-0 p-0"
                    />
                    <button
                      type="button"
                      disabled={activeList.length <= 1}
                      onClick={() => updateActiveList(activeList.filter((_, i) => i !== idx))}
                      aria-label="Hapus level"
                      className="p-1 text-slate-400 hover:text-rose-500 disabled:opacity-30 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Add Custom Ratio */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = Number(newFibRatioInput.replace(',', '.'));
                  if (!Number.isFinite(val)) return;
                  if (activeList.some((l) => Math.abs(l.value - val) < 1e-6)) {
                    setFibSaveNotice(`Level ${val} sudah ada.`);
                    return;
                  }
                  const next = [...activeList, { value: val, enabled: true, color: '#8b5cf6' }].sort(
                    (a, b) => a.value - b.value,
                  );
                  updateActiveList(next);
                  setNewFibRatioInput('');
                  setFibSaveNotice(`Level ${val} ditambahkan.`);
                }}
                className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800"
              >
                <input
                  type="text"
                  inputMode="decimal"
                  value={newFibRatioInput}
                  onChange={(e) => setNewFibRatioInput(e.target.value)}
                  placeholder="Tambah rasio (mis. 0.705, 0.886, -0.272)"
                  className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-violet-600 hover:bg-violet-700 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah
                </button>
              </form>

              {fibSaveNotice && (
                <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  {fibSaveNotice}
                </p>
              )}

              {/* Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      updateActiveList(defaultList);
                      setFibSaveNotice('Level dikembalikan ke default.');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-rose-500 hover:text-rose-600 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset Default
                  </button>
                  {editingSelectedFib && (
                    <button
                      type="button"
                      onClick={() => {
                        const cloned = activeList.map((l) => ({ ...l }));
                        if (fibSettingsTab === 'ext') setFibExtLevels(cloned);
                        else setFibRetraceLevels(cloned);
                        setFibSaveNotice('Disimpan sebagai default global.');
                      }}
                      className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      Simpan ke Default
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setShowFibSettingsModal(false)}
                  className="px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:opacity-90 text-white text-xs font-bold cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Live OHLCV + Active Indicator Readout Strip */}
      {hoveredCandle && (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {symbol} · {timeframe}
            </span>
            <span>
              {new Date(hoveredCandle.time).toLocaleString('id-ID', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
            <span>O: {formatPrice(hoveredCandle.open, currency)}</span>
            <span>H: {formatPrice(hoveredCandle.high, currency)}</span>
            <span>L: {formatPrice(hoveredCandle.low, currency)}</span>
            <span
              className={
                hoveredCandle.close >= hoveredCandle.open
                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                  : 'text-rose-600 dark:text-rose-400 font-semibold'
              }
            >
              C: {formatPrice(hoveredCandle.close, currency)}
            </span>
            {typeof indicators.rsi14?.[hoveredGlobalIdx] === 'number' &&
              Number.isFinite(indicators.rsi14[hoveredGlobalIdx]) && (
                <span>RSI14: {indicators.rsi14[hoveredGlobalIdx]!.toFixed(1)}</span>
              )}
            {typeof indicators.atr14?.[hoveredGlobalIdx] === 'number' &&
              Number.isFinite(indicators.atr14[hoveredGlobalIdx]) && (
                <span>ATR14: {formatPrice(indicators.atr14[hoveredGlobalIdx]!, currency)}</span>
              )}
          </div>

          {activeOverlays.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums">
              {activeOverlays.map((id) => {
                const def = OVERLAY_DEFINITIONS.find((d) => d.id === id);
                if (!def) return null;
                let liveVal = '';
                const fmtNum = (val: number | null | undefined) =>
                  typeof val === 'number' && Number.isFinite(val) ? formatPrice(val, currency) : '';
                if (id === 'ema9') liveVal = fmtNum(indicators.ema9?.[hoveredGlobalIdx]);
                else if (id === 'ema20') liveVal = fmtNum(indicators.ema20?.[hoveredGlobalIdx]);
                else if (id === 'ema50') liveVal = fmtNum(indicators.ema50?.[hoveredGlobalIdx]);
                else if (id === 'ema200') liveVal = fmtNum(indicators.ema200?.[hoveredGlobalIdx]);
                else if (id === 'sma20') liveVal = fmtNum(indicators.sma20?.[hoveredGlobalIdx]);
                else if (id === 'sma50') liveVal = fmtNum(indicators.sma50?.[hoveredGlobalIdx]);
                else if (id === 'vwap') liveVal = fmtNum(indicators.vwap?.[hoveredGlobalIdx]);
                else if (id === 'supertrend') {
                  const st = indicators.supertrend?.[hoveredGlobalIdx]?.value;
                  if (typeof st === 'number' && Number.isFinite(st)) liveVal = formatPrice(st, currency);
                }
                return (
                  <span key={id} className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: def.color }} />
                    <span>{def.label}</span>
                    {liveVal && <strong className="text-slate-900 dark:text-slate-100">{liveVal}</strong>}
                    <button
                      type="button"
                      onClick={() => toggleOverlay(id)}
                      aria-label={`Hapus ${def.label}`}
                      className="text-slate-400 hover:text-rose-500 ml-0.5"
                    >
                      ×
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Active Tool Helper / Selected Drawing Properties Bar */}
      {(activeTool !== 'cursor' || selectedDrawing) && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {selectedDrawing ? (
              <>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  Objek Dipilih ({DRAWING_TOOLS.find((t) => t.id === selectedDrawing.tool)?.label})
                </span>
                <div className="flex items-center gap-1">
                  {DRAWING_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        setDrawings((prev) =>
                          prev.map((d) =>
                            d.id === selectedDrawing.id ? { ...d, color: c.id } : d,
                          ),
                        )
                      }
                      aria-label={`Warna ${c.label}`}
                      className={`w-4 h-4 rounded-full border ${
                        selectedDrawing.color === c.id
                          ? 'border-slate-900 dark:border-white scale-110'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c.id }}
                    />
                  ))}
                </div>
                <span className="text-slate-400">·</span>
                <span className="text-slate-500 dark:text-slate-400">
                  Geser titik putih pada grafik untuk ubah posisi
                </span>
              </>
            ) : (
              <>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Mode: {DRAWING_TOOLS.find((t) => t.id === activeTool)?.label}
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  {DRAWING_TOOLS.find((t) => t.id === activeTool)?.hint}
                </span>
                {draftPoints.length > 0 && (
                  <span className="font-mono text-amber-600 dark:text-amber-400">
                    ({draftPoints.length} titik terpasang)
                  </span>
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Color swatches & line width when drawing */}
            {!selectedDrawing && (
              <>
                <div className="flex items-center gap-1 mr-1">
                  {DRAWING_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setDrawColor(c.id)}
                      aria-label={`Pilih warna ${c.label}`}
                      className={`w-4 h-4 rounded-full border ${
                        drawColor === c.id
                          ? 'border-slate-900 dark:border-white scale-110'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c.id }}
                    />
                  ))}
                </div>
                <select
                  value={lineWidth}
                  onChange={(e) => setLineWidth(Number(e.target.value))}
                  aria-label="Ketebalan garis"
                  className="px-1.5 py-0.5 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
                >
                  <option value={1.3}>Tipis</option>
                  <option value={1.8}>Sedang</option>
                  <option value={2.8}>Tebal</option>
                </select>
              </>
            )}

            {/* Quick apply setup from Long/Short Box or Horizontal Line to Live Order Ticket */}
            {selectedDrawing &&
              onApplyChartSetup &&
              (selectedDrawing.tool === 'long_pos' ||
                selectedDrawing.tool === 'short_pos' ||
                selectedDrawing.tool === 'hline') && (
                <button
                  type="button"
                  onClick={() => {
                    if (selectedDrawing.tool === 'hline' && selectedDrawing.points[0]) {
                      onApplyChartSetup({
                        side: selectedDrawing.points[0].price <= currentPrice ? 'LONG' : 'SHORT',
                        entryPrice: selectedDrawing.points[0].price,
                      });
                    } else if (
                      (selectedDrawing.tool === 'long_pos' || selectedDrawing.tool === 'short_pos') &&
                      selectedDrawing.points[0] &&
                      selectedDrawing.points[1] &&
                      selectedDrawing.points[2]
                    ) {
                      onApplyChartSetup({
                        side: selectedDrawing.tool === 'long_pos' ? 'LONG' : 'SHORT',
                        entryPrice: selectedDrawing.points[0].price,
                        takeProfitPrice: selectedDrawing.points[1].price,
                        stopLossPrice: selectedDrawing.points[2].price,
                      });
                    }
                  }}
                  className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  Kirim ke Order Ticket
                </button>
              )}

            {/* Customize Fibonacci levels directly from selected Fib object or active Fib tool */}
            {(activeTool === 'fib' ||
              activeTool === 'fib_ext' ||
              selectedDrawing?.tool === 'fib' ||
              selectedDrawing?.tool === 'fib_ext') && (
              <button
                type="button"
                onClick={() => {
                  const isExt =
                    selectedDrawing?.tool === 'fib_ext' || (!selectedDrawing && activeTool === 'fib_ext');
                  setFibSettingsTab(isExt ? 'ext' : 'retrace');
                  setFibSaveNotice(null);
                  setShowFibSettingsModal(true);
                }}
                className="px-2.5 py-1 rounded border border-violet-500/50 bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Percent className="w-3 h-3" />
                <span>Atur Angka Fib</span>
              </button>
            )}

            {selectedDrawing && (
              <button
                type="button"
                onClick={() => {
                  setDrawings((prev) => prev.filter((d) => d.id !== selectedDrawing.id));
                  setSelectedDrawingId(null);
                }}
                className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white font-semibold"
              >
                Hapus Objek
              </button>
            )}

            {activeTool !== 'cursor' && (
              <>
                <button
                  type="button"
                  onClick={() => setKeepDrawingMode((v) => !v)}
                  className={`px-2 py-1 rounded border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                    keepDrawingMode
                      ? 'border-emerald-500/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  title="Tetap di mode gambar setelah objek selesai (seperti ikon magnet/stay in drawing mode di TradingView)"
                >
                  {keepDrawingMode ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  <span>{keepDrawingMode ? 'Kunci Tool' : 'Auto Crosshair'}</span>
                </button>
                <span className="hidden md:inline text-[11px] text-slate-400">
                  Geser: Pan · Scroll/Pinch: Zoom · Klik: Gambar
                </span>
                <button
                  type="button"
                  onClick={() => {
                    pendingActionRef.current = null;
                    setDraftPoints([]);
                    setActiveTool('cursor');
                  }}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Selesai
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Inline Text Note Input Modal Bar (replaces window.prompt) */}
      {pendingTextAnchor && (
        <form
          onSubmit={handleSaveTextAnnotation}
          className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2 flex items-center gap-2 text-xs"
        >
          <span className="font-semibold text-emerald-800 dark:text-emerald-200 whitespace-nowrap">
            Catatan @ {formatPrice(pendingTextAnchor.price, currency)}:
          </span>
          <input
            type="text"
            autoFocus
            value={pendingTextValue}
            onChange={(e) => setPendingTextValue(e.target.value)}
            placeholder="Contoh: Area Demand Kuat / Breakout"
            maxLength={60}
            className="flex-1 min-w-0 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          />
          <button
            type="submit"
            className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
          >
            Tempel
          </button>
          <button
            type="button"
            onClick={() => setPendingTextAnchor(null)}
            className="px-2 py-1 rounded text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          >
            Batal
          </button>
        </form>
      )}

      {/* MAIN TRADINGVIEW STUDIO WORKSPACE: Left Drawing Toolbar + Interactive Chart Canvas */}
      <div className="flex flex-col md:flex-row gap-2 items-stretch">
        {/* Left Drawing Tool Dock: Scrollable horizontal on mobile, vertical dock on desktop */}
        <ScrollableSubMenu
          ariaLabel="Alat Gambar TradingView"
          className="md:hidden p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70"
          trackClassName="gap-1"
        >
          {DRAWING_TOOLS.map((tool) => {
            const Icon = tool.icon;
            const isSelected = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => {
                  setDraftPoints([]);
                  setActiveTool(tool.id);
                }}
                title={`${tool.label} — ${tool.hint}`}
                aria-label={tool.label}
                className={`p-2 rounded-md transition-colors shrink-0 ${
                  isSelected
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tool.id === 'cursor' ? (
                  <MousePointer2 className="w-4 h-4 hidden" />
                ) : null}
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </ScrollableSubMenu>
        <div
          className="hidden md:block relative md:w-[74px] shrink-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 overflow-hidden"
          aria-label="Alat Gambar TradingView"
        >
          <div className="md:absolute md:inset-0 overflow-y-auto p-1.5 grid grid-cols-2 gap-1 content-start justify-items-center">
            {DRAWING_TOOLS.map((tool) => {
              const Icon = tool.icon;
              const isSelected = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => {
                    setDraftPoints([]);
                    setActiveTool(tool.id);
                  }}
                  title={`${tool.label} — ${tool.hint}`}
                  aria-label={tool.label}
                  className={`w-7 h-7 flex items-center justify-center rounded-md transition-colors shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>
        </div>

        {/* SVG Chart Canvas */}
        <div
          className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden relative shadow-inner"
          style={{ backgroundColor: BG_THEME_COLORS[appearance.bgTheme]?.bg || '#131722' }}
        >
          {/* Floating 1-Click Buy/Sell Quick Bar (TradingView Style) */}
          {appearance.showQuickTradeBar && (
            <div className="absolute top-2 left-2 z-20 flex items-center bg-slate-900/90 backdrop-blur-md rounded-lg border border-slate-700/80 shadow-2xl p-1 text-xs select-none">
              {quickBarMinimized ? (
                <button
                  type="button"
                  onClick={() => setQuickBarMinimized(false)}
                  className="px-2 py-1 text-[11px] font-semibold text-slate-300 hover:text-white flex items-center gap-1"
                  title="Tampilkan Bar 1-Click Quick Trade"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>1-Click Trade</span>
                </button>
              ) : (
                <div className="flex items-center gap-1">
                  {/* SELL BUTTON */}
                  <button
                    type="button"
                    onClick={() =>
                      onQuickTrade
                        ? onQuickTrade('SHORT', quickLeverage)
                        : onApplyChartSetup?.({ side: 'SHORT', entryPrice: currentPrice })
                    }
                    className="px-2.5 py-1 rounded-md font-bold text-white bg-rose-600 hover:bg-rose-500 transition-all active:scale-95 flex flex-col items-center cursor-pointer"
                    title={`Eksekusi Market SELL / SHORT @ ${formatPrice(currentPrice * 0.9998, currency)} (${quickLeverage}x)`}
                  >
                    <span className="text-[10px] tracking-wider font-extrabold flex items-center gap-0.5">
                      <ArrowDownRight className="w-3 h-3" /> SELL
                    </span>
                    <span className="text-[11px] font-mono tabular-nums">
                      {formatPrice(currentPrice * 0.9998, currency)}
                    </span>
                  </button>

                  {/* LEVERAGE SELECTOR */}
                  <div className="px-1.5 flex flex-col items-center justify-center">
                    <span className="text-[9px] text-slate-400 font-medium">Lev</span>
                    <select
                      value={quickLeverage}
                      onChange={(e) => setQuickLeverage(Number(e.target.value))}
                      className="bg-slate-800 text-slate-200 text-[11px] font-mono font-bold rounded px-1 py-0.5 border border-slate-700 focus:outline-hidden"
                    >
                      {[1, 2, 5, 10, 20, 50, 100].map((lev) => (
                        <option key={lev} value={lev}>
                          {lev}x
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* BUY BUTTON */}
                  <button
                    type="button"
                    onClick={() =>
                      onQuickTrade
                        ? onQuickTrade('LONG', quickLeverage)
                        : onApplyChartSetup?.({ side: 'LONG', entryPrice: currentPrice })
                    }
                    className="px-2.5 py-1 rounded-md font-bold text-white bg-emerald-600 hover:bg-emerald-500 transition-all active:scale-95 flex flex-col items-center cursor-pointer"
                    title={`Eksekusi Market BUY @ ${formatPrice(currentPrice * 1.0002, currency)} (${quickLeverage}x)`}
                  >
                    <span className="text-[10px] tracking-wider font-extrabold flex items-center gap-0.5">
                      <ArrowUpRight className="w-3 h-3" /> BUY
                    </span>
                    <span className="text-[11px] font-mono tabular-nums">
                      {formatPrice(currentPrice * 1.0002, currency)}
                    </span>
                  </button>

                  {/* Minimize Button */}
                  <button
                    type="button"
                    onClick={() => setQuickBarMinimized(true)}
                    className="p-1 text-slate-400 hover:text-slate-200 ml-0.5"
                    title="Kecilkan bar 1-Click"
                  >
                    <Minimize2 className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          )}

          <svg
            ref={svgRef}
            viewBox={`0 0 ${width} ${totalHeight}`}
            className={`w-full h-auto block select-none touch-none ${
              yAxisDrag
                ? 'cursor-ns-resize'
                : xAxisDrag
                ? 'cursor-ew-resize'
                : panDrag
                ? 'cursor-grabbing'
                : isSpacePressed
                ? 'cursor-grab'
                : 'cursor-crosshair'
            }`}
            role="img"
            aria-label={`Grafik interaktif TradingView ${symbol}`}
            onMouseDown={handleSvgMouseDown}
            onMouseMove={handleSvgMouseMove}
            onMouseUp={handleSvgMouseUp}
            onContextMenu={(e) => {
              if (suppressContextMenuRef.current) {
                e.preventDefault();
              }
            }}
            onMouseLeave={() => {
              setHoverIdx(null);
              setHoverPoint(null);
              pendingActionRef.current = null;
              if (panDrag) setPanDrag(null);
              if (yAxisDrag) setYAxisDrag(null);
              if (xAxisDrag) setXAxisDrag(null);
              if (handleDrag) setHandleDrag(null);
            }}
            onDoubleClick={(e) => {
              const { svgX, svgY } = clientToSvgCoords(e.clientX, e.clientY);
              if (svgX > padLeft + chartW) {
                setYZoom(1);
                setYPanRatio(0);
              } else if (svgY > mainBottom) {
                setBarCount(80);
                setRightOffset(-4);
              } else {
                setRightOffset(-4);
                setYZoom(1);
                setYPanRatio(0);
              }
            }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchEnd}
          >
            <defs>
              <linearGradient id="bullscopeAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={appearance.bullColor} stopOpacity="0.32" />
                <stop offset="100%" stopColor={appearance.bullColor} stopOpacity="0.01" />
              </linearGradient>
              <clipPath id="mainChartClip">
                <rect x={padLeft} y={padTop} width={chartW} height={mainBottom - padTop} />
              </clipPath>
            </defs>

            {/* Background theme fill */}
            <rect
              x={0}
              y={0}
              width={width}
              height={totalHeight}
              fill={BG_THEME_COLORS[appearance.bgTheme]?.bg || '#131722'}
            />

            {/* Watermark Symbol & Timeframe */}
            {appearance.showWatermark && (
              <g pointerEvents="none" opacity={0.06} className="select-none">
                <text
                  x={padLeft + chartW / 2}
                  y={padTop + (mainBottom - padTop) * 0.44}
                  textAnchor="middle"
                  fill={BG_THEME_COLORS[appearance.bgTheme]?.text || '#d1d4dc'}
                  fontSize={Math.max(26, Math.min(84, chartW / 6.2))}
                  fontWeight="900"
                  fontFamily="sans-serif"
                >
                  {symbol}
                </text>
                <text
                  x={padLeft + chartW / 2}
                  y={padTop + (mainBottom - padTop) * 0.44 + 30}
                  textAnchor="middle"
                  fill={BG_THEME_COLORS[appearance.bgTheme]?.text || '#d1d4dc'}
                  fontSize={Math.max(12, Math.min(22, chartW / 22))}
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {timeframe} · SOLVEE PRO
                </text>
              </g>
            )}

            {/* Horizontal Price Grid + Y-axis labels */}
            {priceTicks.map((val, idx) => {
              const y = toY(val);
              const gridDash =
                appearance.gridStyle === 'dashed'
                  ? '3 4'
                  : appearance.gridStyle === 'dotted'
                  ? '1 3'
                  : 'none';
              return (
                <g key={idx}>
                  {appearance.gridStyle !== 'none' && (
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={padLeft + chartW}
                      y2={y}
                      stroke={BG_THEME_COLORS[appearance.bgTheme]?.grid || '#2a2e39'}
                      strokeDasharray={gridDash}
                      strokeWidth={1}
                      opacity={appearance.gridOpacity}
                    />
                  )}
                  <text
                    x={padLeft + chartW + 6}
                    y={y + 3}
                    fill={BG_THEME_COLORS[appearance.bgTheme]?.text || '#94a3b8'}
                    className="text-[10px] font-mono"
                  >
                    {formatPrice(val, currency)}
                  </text>
                </g>
              );
            })}

            {/* Vertical Time Grid + X-axis labels */}
            {timeTicks.map((t) => {
              const gridDash =
                appearance.gridStyle === 'dashed'
                  ? '2 5'
                  : appearance.gridStyle === 'dotted'
                  ? '1 3'
                  : 'none';
              return (
                <g key={t.idx}>
                  {appearance.gridStyle !== 'none' && (
                    <line
                      x1={t.x}
                      y1={padTop}
                      x2={t.x}
                      y2={hasSecondaryPane ? pane2Bottom : pane1Bottom}
                      stroke={BG_THEME_COLORS[appearance.bgTheme]?.grid || '#2a2e39'}
                      strokeDasharray={gridDash}
                      strokeWidth={0.8}
                      opacity={appearance.gridOpacity}
                    />
                  )}
                  <text
                    x={t.x}
                    y={(hasSecondaryPane ? pane2Bottom : pane1Bottom) + 16}
                    textAnchor="middle"
                    fill={BG_THEME_COLORS[appearance.bgTheme]?.text || '#94a3b8'}
                    className="text-[9px] font-mono"
                  >
                    {t.label}
                  </text>
                </g>
              );
            })}

            {/* MAIN CHART CLIPPED OVERLAYS */}
            <g clipPath="url(#mainChartClip)">
              {/* Ichimoku Cloud */}
              {hasOverlay('ichimoku') && ichimokuCloudPolygon && (
                <g>
                  <polygon points={ichimokuCloudPolygon} fill="#6366f1" fillOpacity={0.12} />
                  <polyline
                    fill="none"
                    stroke="#0ea5e9"
                    strokeWidth={1.1}
                    points={buildSeriesPolyline(indicators.ichimoku.tenkan)}
                  />
                  <polyline
                    fill="none"
                    stroke="#f43f5e"
                    strokeWidth={1.1}
                    points={buildSeriesPolyline(indicators.ichimoku.kijun)}
                  />
                </g>
              )}

              {/* Bollinger Bands */}
              {hasOverlay('bb') && (
                <g>
                  {bbFillPolygon && <polygon points={bbFillPolygon} fill="#64748b" fillOpacity={0.08} />}
                  <polyline
                    fill="none"
                    stroke="#64748b"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                    points={buildSeriesPolyline(indicators.bbUpper)}
                  />
                  <polyline
                    fill="none"
                    stroke="#94a3b8"
                    strokeWidth={0.9}
                    points={buildSeriesPolyline(indicators.bbMiddle)}
                  />
                  <polyline
                    fill="none"
                    stroke="#64748b"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                    points={buildSeriesPolyline(indicators.bbLower)}
                  />
                </g>
              )}

              {/* Pivot Points */}
              {hasOverlay('pivots') && indicators.pivots && (
                <g>
                  {[
                    { label: 'R2', val: indicators.pivots.r2, color: '#dc2626' },
                    { label: 'R1', val: indicators.pivots.r1, color: '#f97316' },
                    { label: 'PP', val: indicators.pivots.pp, color: '#0284c7' },
                    { label: 'S1', val: indicators.pivots.s1, color: '#10b981' },
                    { label: 'S2', val: indicators.pivots.s2, color: '#16a34a' },
                  ]
                    .filter((p) => p.val >= minPrice && p.val <= maxPrice)
                    .map((p) => (
                      <g key={p.label}>
                        <line
                          x1={padLeft}
                          y1={toY(p.val)}
                          x2={padLeft + chartW}
                          y2={toY(p.val)}
                          stroke={p.color}
                          strokeWidth={1}
                          strokeDasharray="4 4"
                          opacity={0.75}
                        />
                        <text
                          x={padLeft + 6}
                          y={toY(p.val) - 3}
                          fill={p.color}
                          className="text-[9px] font-mono font-semibold"
                        >
                          {p.label}: {formatPrice(p.val, currency)}
                        </text>
                      </g>
                    ))}
                </g>
              )}

              {/* Auto Fibonacci */}
              {hasOverlay('auto_fib') && fibonacci && (
                <g>
                  {(Number.isFinite(fibonacci.swingHigh) &&
                  Number.isFinite(fibonacci.swingLow) &&
                  fibonacci.swingHigh > fibonacci.swingLow
                    ? fibRetraceLevels
                        .filter((l) => l.enabled)
                        .map((l) => ({
                          label: `Fib ${formatFibLabel(l.value, fibDisplayMode)}`,
                          val: fibonacci.swingHigh - (fibonacci.swingHigh - fibonacci.swingLow) * l.value,
                          color: l.color || '#8b5cf6',
                        }))
                    : [
                        { label: 'Fib 0.382', val: fibonacci.level382, color: '#10b981' },
                        { label: 'Fib 0.500', val: fibonacci.level500, color: '#f59e0b' },
                        { label: 'Fib 0.618', val: fibonacci.level618, color: '#f59e0b' },
                      ]
                  )
                    .filter((f) => f.val >= minPrice && f.val <= maxPrice)
                    .map((f, idx) => (
                      <g key={`${f.label}-${idx}`}>
                        <line
                          x1={padLeft}
                          y1={toY(f.val)}
                          x2={padLeft + chartW}
                          y2={toY(f.val)}
                          stroke={f.color}
                          strokeWidth={1}
                          strokeDasharray="2 4"
                          opacity={0.78}
                        />
                        <text x={padLeft + 6} y={toY(f.val) - 3} fill={f.color} className="text-[9px] font-mono">
                          {f.label}: {formatPrice(f.val, currency)}
                        </text>
                      </g>
                    ))}
                </g>
              )}

              {/* Keltner Channel (20, 2xATR) */}
              {hasOverlay('keltner') && keltnerPaths && (
                <g>
                  <polygon points={keltnerPaths.polygon} fill="#06b6d4" fillOpacity={0.07} />
                  <polyline fill="none" stroke="#06b6d4" strokeWidth={1.1} strokeDasharray="3 2" points={keltnerPaths.upperLine} />
                  <polyline fill="none" stroke="#06b6d4" strokeWidth={1.1} strokeDasharray="3 2" points={keltnerPaths.lowerLine} />
                </g>
              )}

              {/* Donchian Channel (20) */}
              {hasOverlay('donchian') && donchianPaths && (
                <g>
                  <polyline fill="none" stroke="#f97316" strokeWidth={1.15} points={donchianPaths.upperLine} />
                  <polyline fill="none" stroke="#f97316" strokeWidth={1.15} points={donchianPaths.lowerLine} />
                  <polyline fill="none" stroke="#f97316" strokeWidth={0.85} strokeDasharray="2 4" opacity={0.65} points={donchianPaths.midLine} />
                </g>
              )}

              {/* Fair Value Gaps (SMC) */}
              {hasOverlay('fvg') &&
                fvgZones.map((z) => {
                  const yTop = toY(Math.min(maxPrice, z.top));
                  const yBot = toY(Math.max(minPrice, z.bottom));
                  const h = Math.max(2, Math.abs(yBot - yTop));
                  const color = z.type === 'bull' ? '#14b8a6' : '#f43f5e';
                  return (
                    <g key={z.id}>
                      <rect x={z.x} y={Math.min(yTop, yBot)} width={Math.max(24, padLeft + chartW - z.x)} height={h} fill={color} fillOpacity={0.13} stroke={color} strokeWidth={0.6} strokeDasharray="2 2" />
                      <text x={z.x + 3} y={Math.min(yTop, yBot) + Math.min(10, h - 1)} fill={color} className="text-[7.5px] font-mono font-bold">
                        {z.type === 'bull' ? 'FVG+' : 'FVG-'}
                      </text>
                    </g>
                  );
                })}

              {/* Auto S&R Swing Zones */}
              {hasOverlay('sr_zones') &&
                autoSrZones.map((z) => {
                  if (z.price < minPrice || z.price > maxPrice) return null;
                  const y = toY(z.price);
                  const color = z.type === 'res' ? '#e11d48' : '#10b981';
                  return (
                    <g key={z.id}>
                      <rect x={padLeft} y={y - 4} width={chartW} height={8} fill={color} fillOpacity={0.09} />
                      <line x1={padLeft} y1={y} x2={padLeft + chartW} y2={y} stroke={color} strokeWidth={1} strokeDasharray="6 3" opacity={0.85} />
                      <text x={padLeft + chartW - 115} y={y - 6} fill={color} className="text-[8.5px] font-mono font-bold">
                        {z.type === 'res' ? 'RES' : 'SUP'} ({z.touches}×) {formatPrice(z.price, currency)}
                      </text>
                    </g>
                  );
                })}

              {/* Moving Averages & VWAP */}
              {hasOverlay('ema200') && (
                <polyline fill="none" stroke="#ef4444" strokeWidth={1.4} points={buildSeriesPolyline(indicators.ema200)} />
              )}
              {hasOverlay('ema50') && (
                <polyline fill="none" stroke="#a855f7" strokeWidth={1.3} points={buildSeriesPolyline(indicators.ema50)} />
              )}
              {hasOverlay('sma50') && (
                <polyline fill="none" stroke="#ec4899" strokeWidth={1.3} strokeDasharray="4 2" points={buildSeriesPolyline(indicators.sma50)} />
              )}
              {hasOverlay('ema20') && (
                <polyline fill="none" stroke="#2563eb" strokeWidth={1.4} points={buildSeriesPolyline(indicators.ema20)} />
              )}
              {hasOverlay('sma20') && (
                <polyline fill="none" stroke="#0891b2" strokeWidth={1.2} strokeDasharray="4 2" points={buildSeriesPolyline(indicators.sma20)} />
              )}
              {hasOverlay('ema9') && (
                <polyline fill="none" stroke="#d97706" strokeWidth={1.3} points={buildSeriesPolyline(indicators.ema9)} />
              )}
              {hasOverlay('vwap') && (
                <polyline fill="none" stroke="#0d9488" strokeWidth={1.5} points={buildSeriesPolyline(indicators.vwap)} />
              )}

              {/* Supertrend (segmented bullish green / bearish red) */}
              {hasOverlay('supertrend') &&
                visibleCandles.map((_, localIdx) => {
                  if (localIdx === 0) return null;
                  const prevSt = indicators.supertrend[startIdx + localIdx - 1];
                  const currSt = indicators.supertrend[startIdx + localIdx];
                  if (!prevSt?.value || !currSt?.value) return null;
                  const col = currSt.trend === 1 ? appearance.bullColor : appearance.bearColor;
                  return (
                    <line
                      key={`st_${localIdx}`}
                      x1={toX(localIdx - 1)}
                      y1={toY(prevSt.value)}
                      x2={toX(localIdx)}
                      y2={toY(currSt.value)}
                      stroke={col}
                      strokeWidth={1.8}
                    />
                  );
                })}

              {/* Parabolic SAR dots */}
              {hasOverlay('sar') &&
                visibleCandles.map((_, localIdx) => {
                  const pt = indicators.parabolicSar[startIdx + localIdx];
                  if (!pt?.value) return null;
                  return (
                    <circle
                      key={`sar_${localIdx}`}
                      cx={toX(localIdx)}
                      cy={toY(pt.value)}
                      r={2}
                      fill={pt.isUp ? appearance.bullColor : appearance.bearColor}
                    />
                  );
                })}

              {/* Price Series: Candle / Heikin Ashi / Hollow / Area / Line / Baseline */}
              {chartStyle === 'line' ? (
                <g>
                  <polyline
                    fill="none"
                    stroke={appearance.bullColor}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    points={visibleCandles
                      .map((c, idx) => {
                        if (!c || typeof c.close !== 'number' || !Number.isFinite(c.close)) return '';
                        const x = toX(idx);
                        const y = toY(c.close);
                        return Number.isFinite(x) && Number.isFinite(y) ? `${x.toFixed(1)},${y.toFixed(1)}` : '';
                      })
                      .filter(Boolean)
                      .join(' ')}
                  />
                  {visibleCandles.map((c, idx) => {
                    if (!c || typeof c.close !== 'number' || !Number.isFinite(c.close)) return null;
                    return (
                      <circle
                        key={c.time}
                        cx={toX(idx)}
                        cy={toY(c.close)}
                        r={1.8}
                        fill={appearance.bullColor}
                      />
                    );
                  })}
                </g>
              ) : chartStyle === 'baseline' ? (
                <g>
                  {(() => {
                    const basePrice = visibleCandles[0]?.close || (minPrice + maxPrice) / 2;
                    const baseY = toY(basePrice);
                    return (
                      <>
                        <line
                          x1={padLeft}
                          y1={baseY}
                          x2={padLeft + chartW}
                          y2={baseY}
                          stroke="#94a3b8"
                          strokeWidth={1}
                          strokeDasharray="4 2"
                        />
                        <text
                          x={padLeft + 6}
                          y={baseY - 4}
                          fill="#94a3b8"
                          className="text-[9px] font-mono"
                        >
                          Baseline: {formatPrice(basePrice, currency)}
                        </text>
                        {visibleCandles.map((c, idx) => {
                          const cx = toX(idx);
                          const cy = toY(c.close);
                          const isAbove = c.close >= basePrice;
                          const col = isAbove ? appearance.bullColor : appearance.bearColor;
                          return (
                            <g key={c.time}>
                              <line
                                x1={cx}
                                y1={baseY}
                                x2={cx}
                                y2={cy}
                                stroke={col}
                                strokeWidth={Math.max(1.5, candleWidth * 0.8)}
                                opacity={0.65}
                              />
                              <circle cx={cx} cy={cy} r={2} fill={col} />
                            </g>
                          );
                        })}
                      </>
                    );
                  })()}
                </g>
              ) : chartStyle === 'area' ? (
                <g>
                  {visibleCandles.length >= 2 && (
                    <polygon
                      fill="url(#bullscopeAreaGrad)"
                      points={`${toX(0).toFixed(1)},${mainBottom} ${visibleCandles
                        .map((c, idx) => {
                          if (!c || typeof c.close !== 'number' || !Number.isFinite(c.close)) return '';
                          const x = toX(idx);
                          const y = toY(c.close);
                          return Number.isFinite(x) && Number.isFinite(y) ? `${x.toFixed(1)},${y.toFixed(1)}` : '';
                        })
                        .filter(Boolean)
                        .join(' ')} ${toX(visibleCandles.length - 1).toFixed(1)},${mainBottom}`}
                    />
                  )}
                  <polyline
                    fill="none"
                    stroke={appearance.bullColor}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    points={visibleCandles
                      .map((c, idx) => {
                        if (!c || typeof c.close !== 'number' || !Number.isFinite(c.close)) return '';
                        const x = toX(idx);
                        const y = toY(c.close);
                        return Number.isFinite(x) && Number.isFinite(y) ? `${x.toFixed(1)},${y.toFixed(1)}` : '';
                      })
                      .filter(Boolean)
                      .join(' ')}
                  />
                </g>
              ) : (
                visibleCandles.map((c, idx) => {
                  if (renderStep > 1 && idx % renderStep !== 0 && idx !== 0 && idx !== visibleCandles.length - 1) {
                    return null;
                  }
                  const cx = toX(idx);
                  let hi = c.high;
                  let lo = c.low;
                  let cl = c.close;
                  if (renderStep > 1) {
                    const endBucket = Math.min(visibleCandles.length, idx + renderStep);
                    for (let k = idx + 1; k < endBucket; k++) {
                      const bk = visibleCandles[k];
                      if (bk.high > hi) hi = bk.high;
                      if (bk.low < lo) lo = bk.low;
                      cl = bk.close;
                    }
                  }
                  const isBull = cl >= c.open;
                  const color = isBull ? appearance.bullColor : appearance.bearColor;
                  const yHigh = toY(hi);
                  const yLow = toY(lo);
                  const yOpen = toY(c.open);
                  const yClose = toY(cl);
                  const bodyTop = Math.min(yOpen, yClose);
                  const bodyH = Math.max(1.5, Math.abs(yClose - yOpen));
                  const isHollow = chartStyle === 'hollow' && isBull;
                  const effWidth = renderStep > 1 ? Math.max(1.8, candleWidth * renderStep * 0.8) : candleWidth;
                  return (
                    <g key={c.time}>
                      <line x1={cx} y1={yHigh} x2={cx} y2={yLow} stroke={color} strokeWidth={renderStep > 1 ? 1 : 1.2} />
                      <rect
                        x={cx - effWidth / 2}
                        y={bodyTop}
                        width={effWidth}
                        height={bodyH}
                        fill={isHollow ? 'transparent' : color}
                        stroke={color}
                        strokeWidth={isHollow ? 1.3 : 0}
                        rx={renderStep > 1 ? 0 : 1}
                      />
                    </g>
                  );
                })
              )}

              {/* Genesis / IPO First-Trade Milestone Beacon when candle 0 is visible */}
              {startIdx === 0 && visibleCandles.length > 0 && firstLoadedCandle && (
                <g pointerEvents="none">
                  <line
                    x1={toX(0)}
                    y1={padTop}
                    x2={toX(0)}
                    y2={mainBottom}
                    stroke="#f59e0b"
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                    opacity={0.9}
                  />
                  <rect
                    x={Math.min(padLeft + chartW - 210, Math.max(padLeft + 4, toX(0) + 4))}
                    y={padTop + 6}
                    width={204}
                    height={30}
                    rx={6}
                    fill="#451a03"
                    stroke="#f59e0b"
                    strokeWidth={1}
                    opacity={0.92}
                  />
                  <text
                    x={Math.min(padLeft + chartW - 202, Math.max(padLeft + 12, toX(0) + 12))}
                    y={padTop + 18}
                    fill="#fbbf24"
                    className="text-[9px] font-bold font-mono"
                  >
                    HARI PERTAMA TERBIT (INSEPSI)
                  </text>
                  <text
                    x={Math.min(padLeft + chartW - 202, Math.max(padLeft + 12, toX(0) + 12))}
                    y={padTop + 30}
                    fill="#fef3c7"
                    className="text-[8.5px] font-mono"
                  >
                    {inceptionDateLabel} · Open {formatPrice(firstLoadedCandle.open, currency)}
                  </text>
                </g>
              )}

              {/* Price Alerts Horizontal Alarm Lines */}
              {priceAlerts.map((alt) => {
                if (alt.price < minPrice || alt.price > maxPrice) return null;
                const y = toY(alt.price);
                return (
                  <g
                    key={alt.id}
                    className="cursor-pointer"
                    onClick={() => handleRemoveAlert(alt.id)}
                  >
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={padLeft + chartW}
                      y2={y}
                      stroke="#eab308"
                      strokeWidth={1.2}
                      strokeDasharray="4 3"
                    />
                    <rect x={padLeft + 4} y={y - 9} width={136} height={17} rx={3} fill="#eab308" />
                    <text x={padLeft + 8} y={y + 3} fill="#000000" className="text-[9px] font-mono font-bold">
                      🔔 {alt.label}: {formatPrice(alt.price, currency)} ✕
                    </text>
                  </g>
                );
              })}

              {/* Active Live Position / Setup Horizontal Lines */}
              {overlayLines.map((line, i) => {
                const y = toY(line.price);
                return (
                  <g key={`${line.label}_${i}`}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={padLeft + chartW}
                      y2={y}
                      stroke={line.color}
                      strokeWidth={1.3}
                      strokeDasharray={line.dash || 'none'}
                    />
                    <rect x={padLeft + 4} y={y - 9} width={130} height={16} rx={3} fill={line.color} />
                    <text x={padLeft + 8} y={y + 2} fill="#ffffff" className="text-[9px] font-mono font-semibold">
                      {line.label}: {formatPrice(line.price, currency)}
                    </text>
                  </g>
                );
              })}

              {/* Committed User Drawings */}
              {!hideDrawings && drawings.map((d) => renderDrawingSvg(d, false))}

              {/* Active Brush Stroke Preview */}
              {brushStroke &&
                brushStroke.length >= 2 &&
                renderDrawingSvg(
                  {
                    id: 'brush_preview',
                    tool: 'brush',
                    points: brushStroke,
                    color: drawColor,
                    lineWidth,
                  },
                  true,
                )}

              {/* Multi-point Draft Drawing Preview */}
              {draftPoints.length > 0 &&
                hoverPoint &&
                activeTool !== 'cursor' &&
                activeTool !== 'brush' &&
                activeTool !== 'text' &&
                renderDrawingSvg(
                  {
                    id: 'draft_preview',
                    tool: activeTool,
                    points: [...draftPoints, hoverPoint],
                    color: drawColor,
                    lineWidth,
                  },
                  true,
                )}
            </g>

            {/* Current Live Price Line + Y-Axis Badge + Countdown */}
            {currentPrice >= minPrice && currentPrice <= maxPrice && (
              <g>
                <line
                  x1={padLeft}
                  y1={toY(currentPrice)}
                  x2={padLeft + chartW}
                  y2={toY(currentPrice)}
                  stroke={appearance.bullColor}
                  strokeDasharray="2 2"
                  strokeWidth={1.2}
                />
                <rect
                  x={padLeft + chartW + 2}
                  y={toY(currentPrice) - 9}
                  width={padRight - 6}
                  height={18}
                  rx={3}
                  fill={appearance.bullColor}
                />
                <text
                  x={padLeft + chartW + 6}
                  y={toY(currentPrice) + 3}
                  fill="#ffffff"
                  className="text-[10px] font-mono font-bold"
                >
                  {formatPrice(currentPrice, currency)}
                </text>

                {/* Live Candle Countdown Timer attached to Price Badge */}
                {appearance.showCountdown && countdownStr && (
                  <g>
                    <rect
                      x={padLeft + chartW + 2}
                      y={toY(currentPrice) + 11}
                      width={padRight - 6}
                      height={15}
                      rx={3}
                      fill="#0f172a"
                      stroke="#334155"
                      strokeWidth={0.8}
                    />
                    <text
                      x={padLeft + chartW + 5}
                      y={toY(currentPrice) + 22}
                      fill="#38bdf8"
                      className="text-[9px] font-mono font-semibold"
                    >
                      ⏱ {countdownStr}
                    </text>
                  </g>
                )}
              </g>
            )}

            {/* Sub-Pane 1 & Optional Sub-Pane 2 */}
            {renderSubPane(primarySubPane, pane1Top, pane1Bottom)}
            {hasSecondaryPane &&
              renderSubPane(secondarySubPane as ChartSubPaneId, pane2Top, pane2Bottom)}

            {/* Full Dual Crosshair (Vertical + Horizontal + Axis Price Tag) */}
            {hoverIdx !== null && visibleCandles[hoverIdx] && (
              <g pointerEvents="none">
                <line
                  x1={toX(hoverIdx)}
                  y1={padTop}
                  x2={toX(hoverIdx)}
                  y2={hasSecondaryPane ? pane2Bottom : pane1Bottom}
                  stroke="#64748b"
                  strokeDasharray="3 3"
                  strokeWidth={0.9}
                />
                {hoverPoint && (
                  <>
                    <line
                      x1={padLeft}
                      y1={toY(hoverPoint.price)}
                      x2={padLeft + chartW}
                      y2={toY(hoverPoint.price)}
                      stroke="#64748b"
                      strokeDasharray="3 3"
                      strokeWidth={0.9}
                    />
                    <rect
                      x={padLeft + chartW + 2}
                      y={toY(hoverPoint.price) - 9}
                      width={padRight - 6}
                      height={18}
                      rx={3}
                      fill="#334155"
                    />
                    <text
                      x={padLeft + chartW + 6}
                      y={toY(hoverPoint.price) + 3}
                      fill="#ffffff"
                      className="text-[10px] font-mono"
                    >
                      {formatPrice(hoverPoint.price, currency)}
                    </text>
                  </>
                )}
              </g>
            )}
          </svg>
        </div>
      </div>

      {/* Interactive Horizontal Pan, Range Presets & Inception Jump Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 px-2.5 py-1.5 text-[11px]">
        <div className="flex items-center gap-1 shrink-0">
          {(['1B', '3B', '6B', '1T', '5T', 'ALL'] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => handleApplyRangePreset(preset)}
              title={
                preset === 'ALL'
                  ? 'Tampilkan Seluruh Riwayat Sejak Hari Pertama Aset Terbit (IPO / Listing Genesis)'
                  : `Rentang ${preset}`
              }
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-colors cursor-pointer ${
                preset === 'ALL'
                  ? 'bg-amber-500/20 hover:bg-amber-500/35 text-amber-700 dark:text-amber-300 border border-amber-500/40'
                  : 'hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {preset === 'ALL' ? 'ALL · INSEPSI' : preset}
            </button>
          ))}
        </div>

        <div className="h-3.5 w-px bg-slate-300 dark:bg-slate-700 hidden sm:block" />

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleJumpToInception}
            title="Lompat ke Hari Pertama Aset Diperdagangkan (Candle Paling Awal)"
            className="px-1.5 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 font-semibold whitespace-nowrap inline-flex items-center gap-0.5 cursor-pointer"
          >
            <ChevronsLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Awal Terbit</span>
          </button>
          <button
            type="button"
            onClick={() => setRightOffset((r) => Math.min(maxRightOffset, r + Math.max(15, Math.round(effectiveBarCount * 0.5))))}
            title="Geser Lebih Jauh ke Kiri"
            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        <input
          type="range"
          min={minRightOffset}
          max={maxRightOffset}
          step={1}
          value={Math.max(minRightOffset, Math.min(maxRightOffset, maxRightOffset - (rightOffset - minRightOffset)))}
          onChange={(e) => {
            const sliderVal = Number(e.target.value);
            const nextOffset = maxRightOffset - (sliderVal - minRightOffset);
            setRightOffset(nextOffset);
          }}
          aria-label="Geser posisi waktu grafik"
          className="flex-1 min-w-[100px] accent-emerald-600 cursor-pointer h-1.5"
        />

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setRightOffset((r) => Math.max(minRightOffset, r - Math.max(15, Math.round(effectiveBarCount * 0.5))))}
            title="Geser Lebih Jauh ke Kanan"
            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setRightOffset(-4);
              setYZoom(1);
              setYPanRatio(0);
            }}
            title="Lompat ke Harga Live Terbaru"
            className="px-2 py-0.5 rounded bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-700 dark:text-emerald-400 font-semibold whitespace-nowrap inline-flex items-center gap-0.5 cursor-pointer"
          >
            <span>Live</span>
            <ChevronsRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 hidden md:inline">
          {isLoadingHistory
            ? 'Memuat arsip awal...'
            : `${sourceCandles.length.toLocaleString('id-ID')} bar${inceptionDateLabel ? ` · sejak ${inceptionDateLabel}` : ''}`}
        </span>
      </div>

      {/* Quiet Footer Tip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span>
          Tarik grafik ke kiri sejauh mungkin hingga hari pertama rilis · Klik <strong>ALL · INSEPSI</strong> untuk melihat seluruh perjalanan aset dari IPO/Genesis · Scroll/pinch untuk zoom bebas.
        </span>
        {drawings.length > 0 && (
          <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
            {drawings.length} objek gambar tersimpan
          </span>
        )}
      </div>
    </div>
  );
};
