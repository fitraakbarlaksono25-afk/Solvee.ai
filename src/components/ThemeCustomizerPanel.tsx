import React from 'react';
import {
  Check,
  Dices,
  Grid,
  Layers,
  Moon,
  Palette,
  RotateCcw,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';

export type UserThemeSurfaceId =
  | 'default'
  | 'oled_black'
  | 'midnight_navy'
  | 'obsidian_violet'
  | 'carbon_forest'
  | 'espresso_gold'
  | 'nordic_frost'
  | 'warm_parchment';

export type UserThemeRadius = 'sharp' | 'balanced' | 'pill';
export type UserThemeBackdrop = 'none' | 'quant_grid' | 'radar_dots' | 'aurora_glow';

export interface UserThemeConfig {
  enabled: boolean;
  presetId: string;
  mode: 'dark' | 'light';
  accentHex: string;
  secondaryHex: string;
  surfaceId: UserThemeSurfaceId;
  radius: UserThemeRadius;
  backdrop: UserThemeBackdrop;
  glassCards: boolean;
}

export const USER_THEME_STORAGE_KEY = 'bullscope_user_theme_studio_v1';

export const DEFAULT_USER_THEME: UserThemeConfig = {
  enabled: false,
  presetId: 'emerald_desk',
  mode: 'dark',
  accentHex: '#10b981',
  secondaryHex: '#06b6d4',
  surfaceId: 'default',
  radius: 'balanced',
  backdrop: 'none',
  glassCards: false,
};

export interface ThemePresetDefinition {
  id: string;
  name: string;
  tagline: string;
  mode: 'dark' | 'light';
  accentHex: string;
  secondaryHex: string;
  surfaceId: UserThemeSurfaceId;
  radius: UserThemeRadius;
  backdrop: UserThemeBackdrop;
  glassCards: boolean;
  previewBg: string;
  previewCard: string;
  previewText: string;
}

export const THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: 'emerald_desk',
    name: 'Emerald Desk',
    tagline: 'Terminal Institusional Klasik',
    mode: 'dark',
    accentHex: '#10b981',
    secondaryHex: '#06b6d4',
    surfaceId: 'oled_black',
    radius: 'balanced',
    backdrop: 'none',
    glassCards: false,
    previewBg: '#000000',
    previewCard: '#0c0c10',
    previewText: '#f4f4f5',
  },
  {
    id: 'obsidian_bullion',
    name: 'Obsidian Bullion VIP',
    tagline: 'Emas Mewah & OLED Pekat',
    mode: 'dark',
    accentHex: '#f59e0b',
    secondaryHex: '#fde047',
    surfaceId: 'espresso_gold',
    radius: 'balanced',
    backdrop: 'aurora_glow',
    glassCards: true,
    previewBg: '#090705',
    previewCard: '#14100b',
    previewText: '#fef3c7',
  },
  {
    id: 'cyber_matrix',
    name: 'Cyber Cyan Matrix',
    tagline: 'Grid Kuantitatif Futuristik',
    mode: 'dark',
    accentHex: '#06b6d4',
    secondaryHex: '#34d399',
    surfaceId: 'midnight_navy',
    radius: 'sharp',
    backdrop: 'quant_grid',
    glassCards: true,
    previewBg: '#030816',
    previewCard: '#0a142b',
    previewText: '#cffafe',
  },
  {
    id: 'tokyo_midnight',
    name: 'Tokyo Midnight Blue',
    tagline: 'Biru Safir & Radar Dots',
    mode: 'dark',
    accentHex: '#3b82f6',
    secondaryHex: '#818cf8',
    surfaceId: 'midnight_navy',
    radius: 'balanced',
    backdrop: 'radar_dots',
    glassCards: false,
    previewBg: '#040a18',
    previewCard: '#0d1832',
    previewText: '#e0e7ff',
  },
  {
    id: 'amethyst_alpha',
    name: 'Amethyst Alpha Fund',
    tagline: 'Ungu Hedge Fund & Aurora',
    mode: 'dark',
    accentHex: '#a855f7',
    secondaryHex: '#ec4899',
    surfaceId: 'obsidian_violet',
    radius: 'pill',
    backdrop: 'aurora_glow',
    glassCards: true,
    previewBg: '#0a0514',
    previewCard: '#150d26',
    previewText: '#f3e8ff',
  },
  {
    id: 'crimson_desk',
    name: 'Wall Street Crimson',
    tagline: 'Agresif Merah & Sudut Tajam',
    mode: 'dark',
    accentHex: '#f43f5e',
    secondaryHex: '#fb923c',
    surfaceId: 'oled_black',
    radius: 'sharp',
    backdrop: 'quant_grid',
    glassCards: false,
    previewBg: '#050507',
    previewCard: '#140b0e',
    previewText: '#ffe4e6',
  },
  {
    id: 'botanical_forest',
    name: 'Carbon Forest',
    tagline: 'Hijau Mint Tenang Fokus',
    mode: 'dark',
    accentHex: '#14b8a6',
    secondaryHex: '#22c55e',
    surfaceId: 'carbon_forest',
    radius: 'balanced',
    backdrop: 'radar_dots',
    glassCards: false,
    previewBg: '#03110d',
    previewCard: '#081d17',
    previewText: '#ccfbf1',
  },
  {
    id: 'nordic_daylight',
    name: 'Nordic Daylight Pro',
    tagline: 'Mode Terang Bersih & Kontras',
    mode: 'light',
    accentHex: '#2563eb',
    secondaryHex: '#0d9488',
    surfaceId: 'nordic_frost',
    radius: 'balanced',
    backdrop: 'quant_grid',
    glassCards: false,
    previewBg: '#eef3f9',
    previewCard: '#ffffff',
    previewText: '#0f172a',
  },
];

export const SURFACE_OPTIONS: Array<{
  id: UserThemeSurfaceId;
  label: string;
  mode: 'dark' | 'light';
  swatch: string;
}> = [
  { id: 'default', label: 'Standar', mode: 'dark', swatch: '#0f172a' },
  { id: 'oled_black', label: 'OLED Pekat', mode: 'dark', swatch: '#000000' },
  { id: 'midnight_navy', label: 'Midnight Navy', mode: 'dark', swatch: '#040b1d' },
  { id: 'obsidian_violet', label: 'Obsidian Violet', mode: 'dark', swatch: '#0d061c' },
  { id: 'carbon_forest', label: 'Carbon Forest', mode: 'dark', swatch: '#04140f' },
  { id: 'espresso_gold', label: 'Obsidian Gold', mode: 'dark', swatch: '#120d07' },
  { id: 'nordic_frost', label: 'Frost Cerah', mode: 'light', swatch: '#edf2f7' },
  { id: 'warm_parchment', label: 'Warm Paper', mode: 'light', swatch: '#f7f4ec' },
];

const QUICK_ACCENT_SWATCHES = [
  '#10b981',
  '#06b6d4',
  '#3b82f6',
  '#6366f1',
  '#a855f7',
  '#ec4899',
  '#f43f5e',
  '#f97316',
  '#f59e0b',
  '#84cc16',
  '#14b8a6',
  '#eab308',
];

export function loadUserThemeConfig(): UserThemeConfig {
  try {
    const raw = localStorage.getItem(USER_THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_USER_THEME;
    const parsed = JSON.parse(raw) as Partial<UserThemeConfig>;
    return {
      ...DEFAULT_USER_THEME,
      ...parsed,
    };
  } catch {
    return DEFAULT_USER_THEME;
  }
}

export function saveUserThemeConfig(cfg: UserThemeConfig): void {
  try {
    localStorage.setItem(USER_THEME_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota issues
  }
}

interface ThemeCustomizerPanelProps {
  isOpen: boolean;
  onClose: () => void;
  config: UserThemeConfig;
  isDarkActive: boolean;
  onChangeConfig: (next: UserThemeConfig) => void;
  onResetDefault: () => void;
}

export const ThemeCustomizerPanel: React.FC<ThemeCustomizerPanelProps> = ({
  isOpen,
  onClose,
  config,
  isDarkActive,
  onChangeConfig,
  onResetDefault,
}) => {
  if (!isOpen) return null;

  const activeSurfaceMeta =
    SURFACE_OPTIONS.find((s) => s.id === config.surfaceId) || SURFACE_OPTIONS[0];
  const previewIsDark = config.enabled ? config.mode === 'dark' : isDarkActive;
  const previewBgColor =
    config.enabled && config.surfaceId !== 'default'
      ? activeSurfaceMeta.swatch
      : previewIsDark
        ? '#05070c'
        : '#f8fafc';

  const applyPreset = (preset: ThemePresetDefinition) => {
    onChangeConfig({
      enabled: true,
      presetId: preset.id,
      mode: preset.mode,
      accentHex: preset.accentHex,
      secondaryHex: preset.secondaryHex,
      surfaceId: preset.surfaceId,
      radius: preset.radius,
      backdrop: preset.backdrop,
      glassCards: preset.glassCards,
    });
  };

  const handleRandomize = () => {
    const darkModes: UserThemeSurfaceId[] = [
      'oled_black',
      'midnight_navy',
      'obsidian_violet',
      'carbon_forest',
      'espresso_gold',
    ];
    const isLight = Math.random() < 0.2;
    const accent = QUICK_ACCENT_SWATCHES[Math.floor(Math.random() * QUICK_ACCENT_SWATCHES.length)];
    const secondary = QUICK_ACCENT_SWATCHES[Math.floor(Math.random() * QUICK_ACCENT_SWATCHES.length)];
    const surfaceId: UserThemeSurfaceId = isLight
      ? Math.random() > 0.5
        ? 'nordic_frost'
        : 'warm_parchment'
      : darkModes[Math.floor(Math.random() * darkModes.length)];
    const radii: UserThemeRadius[] = ['sharp', 'balanced', 'pill'];
    const backdrops: UserThemeBackdrop[] = ['none', 'quant_grid', 'radar_dots', 'aurora_glow'];

    onChangeConfig({
      enabled: true,
      presetId: 'custom',
      mode: isLight ? 'light' : 'dark',
      accentHex: accent,
      secondaryHex: secondary,
      surfaceId,
      radius: radii[Math.floor(Math.random() * radii.length)],
      backdrop: backdrops[Math.floor(Math.random() * backdrops.length)],
      glassCards: Math.random() > 0.45,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Tutup Studio Tema"
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
      />

      {/* Slide-over Studio Drawer */}
      <aside
        aria-label="Solvee Theme Studio"
        className="relative z-10 w-full max-w-md h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Studio Bar */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
              style={{
                background: `linear-gradient(135deg, ${config.accentHex}, ${config.secondaryHex})`,
              }}
            >
              <Palette className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                Studio Tema Solvee
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Racik warna, atmosfer & geometri terminal sesuka hati
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Studio Canvas */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Interactive Live Mini-Terminal Preview */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Pratinjau Langsung
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleRandomize}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Dices className="w-3.5 h-3.5" />
                  <span>Acak Kreatif</span>
                </button>
                <button
                  type="button"
                  onClick={onResetDefault}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            <div
              className="p-3.5 border transition-all relative overflow-hidden"
              style={{
                backgroundColor: previewBgColor,
                borderColor: previewIsDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.14)',
                borderRadius:
                  config.radius === 'sharp' ? '6px' : config.radius === 'pill' ? '18px' : '12px',
                backgroundImage:
                  config.backdrop === 'quant_grid'
                    ? `linear-gradient(to right, ${config.accentHex}18 1px, transparent 1px), linear-gradient(to bottom, ${config.accentHex}18 1px, transparent 1px)`
                    : config.backdrop === 'radar_dots'
                      ? `radial-gradient(${config.accentHex}38 1px, transparent 1px)`
                      : config.backdrop === 'aurora_glow'
                        ? `radial-gradient(circle at 85% 15%, ${config.accentHex}33, transparent 55%), radial-gradient(circle at 15% 85%, ${config.secondaryHex}29, transparent 55%)`
                        : 'none',
                backgroundSize:
                  config.backdrop === 'quant_grid'
                    ? '16px 16px'
                    : config.backdrop === 'radar_dots'
                      ? '12px 12px'
                      : 'auto',
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: config.accentHex }}
                  />
                  <span
                    className={`text-xs font-bold font-mono ${
                      previewIsDark ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    BTC/USDT · $96,420
                  </span>
                </div>
                <span
                  className="px-2 py-0.5 text-[10px] font-bold text-white shadow-xs"
                  style={{
                    background: `linear-gradient(135deg, ${config.accentHex}, ${config.secondaryHex})`,
                    borderRadius:
                      config.radius === 'sharp' ? '4px' : config.radius === 'pill' ? '999px' : '6px',
                  }}
                >
                  LONG 10x
                </span>
              </div>

              {/* Mini Spark Candlestick Visual */}
              <div
                className="p-2.5 border flex items-end justify-between gap-1.5 h-16"
                style={{
                  backgroundColor: previewIsDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.88)',
                  borderColor: config.glassCards ? `${config.accentHex}55` : previewIsDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
                  borderRadius:
                    config.radius === 'sharp' ? '4px' : config.radius === 'pill' ? '12px' : '8px',
                }}
              >
                {[38, 52, 44, 66, 58, 74, 82, 71, 92, 100].map((h, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-xs transition-all"
                    style={{
                      height: `${h}%`,
                      background:
                        i % 3 === 2
                          ? config.secondaryHex
                          : i === 9
                            ? `linear-gradient(180deg, ${config.secondaryHex}, ${config.accentHex})`
                            : config.accentHex,
                      opacity: 0.45 + i * 0.055,
                    }}
                  />
                ))}
              </div>
            </div>
          </section>

          {/* 8 Signature Curated Themes */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" style={{ color: config.accentHex }} />
                <span>Palet Tema Kurasi (1-Klik)</span>
              </span>
              <span className="text-[10px] font-mono text-slate-400">8 Presets</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {THEME_PRESETS.map((preset) => {
                const isSelected = config.enabled && config.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`p-2.5 rounded-xl border text-left transition-all relative cursor-pointer ${
                      isSelected
                        ? 'ring-2 ring-offset-1 dark:ring-offset-slate-900'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                    style={{
                      backgroundColor: preset.previewBg,
                      borderColor: isSelected ? preset.accentHex : undefined,
                      boxShadow: isSelected ? `0 0 0 1px ${preset.accentHex}` : undefined,
                    }}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <div className="flex items-center gap-1">
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: preset.accentHex }}
                        />
                        <span
                          className="w-3 h-3 rounded-full -ml-1.5 border border-black/30"
                          style={{ backgroundColor: preset.secondaryHex }}
                        />
                      </div>
                      {isSelected && (
                        <span
                          className="w-4 h-4 rounded-full flex items-center justify-center text-white"
                          style={{ backgroundColor: preset.accentHex }}
                        >
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>
                    <div
                      className="text-xs font-bold truncate"
                      style={{ color: preset.previewText }}
                    >
                      {preset.name}
                    </div>
                    <div
                      className="text-[10px] opacity-75 truncate mt-0.5"
                      style={{ color: preset.previewText }}
                    >
                      {preset.tagline}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Custom Accent & Secondary Color Pickers */}
          <section className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Warna Aksen & Gradien Kustom
            </span>

            <div className="grid grid-cols-2 gap-3">
              <label className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5 flex items-center gap-2.5 cursor-pointer">
                <input
                  type="color"
                  value={config.accentHex}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      enabled: true,
                      presetId: 'custom',
                      accentHex: e.target.value,
                    })
                  }
                  className="w-8 h-8 rounded-lg border-0 bg-transparent cursor-pointer shrink-0 p-0"
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                    Aksen Utama
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 uppercase">
                    {config.accentHex}
                  </div>
                </div>
              </label>

              <label className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5 flex items-center gap-2.5 cursor-pointer">
                <input
                  type="color"
                  value={config.secondaryHex}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      enabled: true,
                      presetId: 'custom',
                      secondaryHex: e.target.value,
                    })
                  }
                  className="w-8 h-8 rounded-lg border-0 bg-transparent cursor-pointer shrink-0 p-0"
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                    Gradien / Highlight
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 uppercase">
                    {config.secondaryHex}
                  </div>
                </div>
              </label>
            </div>

            {/* 12 Pro Swatches */}
            <div className="flex flex-wrap items-center gap-2">
              {QUICK_ACCENT_SWATCHES.map((hex) => {
                const active = config.accentHex.toLowerCase() === hex.toLowerCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() =>
                      onChangeConfig({
                        ...config,
                        enabled: true,
                        presetId: 'custom',
                        accentHex: hex,
                      })
                    }
                    aria-label={`Pilih warna aksen ${hex}`}
                    className={`w-6 h-6 rounded-full transition-transform hover:scale-110 cursor-pointer flex items-center justify-center ${
                      active ? 'ring-2 ring-slate-900 dark:ring-white ring-offset-2 dark:ring-offset-slate-900' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  >
                    {active && <Check className="w-3 h-3 text-white drop-shadow" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Surface Tone & Light/Dark Base */}
          <section className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Kanvas & Latar Permukaan
              </span>
              <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig({
                      ...config,
                      enabled: true,
                      mode: 'dark',
                      surfaceId:
                        config.surfaceId === 'nordic_frost' || config.surfaceId === 'warm_parchment'
                          ? 'oled_black'
                          : config.surfaceId,
                    })
                  }
                  className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 font-semibold cursor-pointer ${
                    previewIsDark
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Moon className="w-3 h-3" />
                  <span>Gelap</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig({
                      ...config,
                      enabled: true,
                      mode: 'light',
                      surfaceId:
                        config.surfaceId !== 'nordic_frost' && config.surfaceId !== 'warm_parchment'
                          ? 'nordic_frost'
                          : config.surfaceId,
                    })
                  }
                  className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 font-semibold cursor-pointer ${
                    !previewIsDark
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Sun className="w-3 h-3" />
                  <span>Terang</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {SURFACE_OPTIONS.map((surf) => {
                const selected = config.surfaceId === surf.id && config.enabled;
                return (
                  <button
                    key={surf.id}
                    type="button"
                    onClick={() =>
                      onChangeConfig({
                        ...config,
                        enabled: true,
                        presetId: 'custom',
                        mode: surf.mode,
                        surfaceId: surf.id,
                      })
                    }
                    className={`p-2 rounded-lg border text-center space-y-1 transition-all cursor-pointer ${
                      selected
                        ? 'border-emerald-500 ring-1 ring-emerald-500 bg-slate-50 dark:bg-slate-800/70'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div
                      className="w-full h-5 rounded border border-slate-300/40 dark:border-white/15"
                      style={{ backgroundColor: surf.swatch }}
                    />
                    <div className="text-[10px] font-medium text-slate-700 dark:text-slate-300 truncate">
                      {surf.label}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Shape, Backdrop Texture & Glass Effect */}
          <section className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Geometri & Atmosfer Ruang Kerja
            </span>

            <div className="space-y-2">
              <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Gaya Sudut Kartu & Tombol
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'sharp', label: 'Tajam (Pro)' },
                    { id: 'balanced', label: 'Seimbang' },
                    { id: 'pill', label: 'Bulat Modern' },
                  ] as const
                ).map((rad) => (
                  <button
                    key={rad.id}
                    type="button"
                    onClick={() =>
                      onChangeConfig({ ...config, enabled: true, radius: rad.id })
                    }
                    className={`py-2 px-2.5 text-[11px] font-semibold border transition-colors cursor-pointer ${
                      config.radius === rad.id && config.enabled
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    style={{
                      borderRadius:
                        rad.id === 'sharp' ? '5px' : rad.id === 'pill' ? '16px' : '10px',
                    }}
                  >
                    {rad.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                <Grid className="w-3.5 h-3.5" />
                <span>Tekstur Latar Belakang</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'none', label: 'Bersih Polos' },
                    { id: 'quant_grid', label: 'Grid Kuantitatif' },
                    { id: 'radar_dots', label: 'Matriks Radar' },
                    { id: 'aurora_glow', label: 'Aurora Ambient' },
                  ] as const
                ).map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() =>
                      onChangeConfig({ ...config, enabled: true, backdrop: bg.id })
                    }
                    className={`py-2 px-3 rounded-lg text-[11px] font-semibold border text-left transition-colors cursor-pointer ${
                      config.backdrop === bg.id && config.enabled
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {bg.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 cursor-pointer">
              <div className="flex items-center gap-2.5">
                <Layers className="w-4 h-4 text-emerald-500" />
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Efek Kaca & Rim Glow
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Sentuhan kilau halus pada panel terminal
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={config.glassCards}
                onChange={(e) =>
                  onChangeConfig({ ...config, enabled: true, glassCards: e.target.checked })
                }
                className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
              />
            </label>
          </section>
        </div>

        {/* Footer CTA */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 flex items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Tersimpan otomatis di browser Anda
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            Selesai & Terapkan
          </button>
        </div>
      </aside>
    </div>
  );
};
