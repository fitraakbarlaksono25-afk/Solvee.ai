import type {
  AppSettingsData,
  SiteContactConfig,
  SiteDesignConfig,
  SiteFeaturesConfig,
  SiteLandingConfig,
  SiteNavConfig,
  SiteSeoConfig,
} from '../types/trading';

export interface NavItemCatalogEntry {
  id: string;
  defaultLabel: string;
  description: string;
  locked?: boolean;
}

export const SIDEBAR_NAV_CATALOG: NavItemCatalogEntry[] = [
  { id: 'landing', defaultLabel: 'Beranda', description: 'Halaman utama / landing page' },
  { id: 'dashboard', defaultLabel: 'Pemindai Pasar', description: 'Dashboard scanner utama', locked: true },
  { id: 'intel', defaultLabel: 'Intelijen Pasar', description: 'Derivatif, ETF flow & obligasi' },
  { id: 'macro', defaultLabel: 'Makro & Demografi', description: 'Suku bunga, M2, CPI, inflasi & demografi negara' },
  { id: 'airdrops', defaultLabel: 'Airdrop & Event', description: 'Hub airdrop crypto & kalender event' },
  { id: 'ipo', defaultLabel: 'IPO & e-IPO', description: 'Hub IPO & e-IPO global 21 negara' },
  { id: 'academy', defaultLabel: 'Trader Academy', description: 'Kursus video, artikel, kuis & playbook' },
  { id: 'demo', defaultLabel: 'Trading Demo', description: 'Chart eksekusi Demo (Live khusus izin admin)', locked: true },
  { id: 'bot', defaultLabel: 'Bot Trading', description: 'Bot Demo (Live khusus izin admin)', locked: true },
  { id: 'quant', defaultLabel: 'Quant Lab', description: 'Backtest & Monte Carlo' },
  { id: 'coder', defaultLabel: 'Koding AI', description: 'Terminal koding bahasa Indonesia' },
  { id: 'spreadsheet', defaultLabel: 'Spreadsheet', description: 'Spreadsheet mirip Google Sheets' },
  { id: 'business-analyzer', defaultLabel: 'Analisa Bisnis', description: 'Evaluasi laba rugi, BEP & perbaikan usaha mandiri', locked: true },
  { id: 'saved-businesses', defaultLabel: 'Bisnis Tersimpan', description: 'Arsip analisa bisnis privat per akun pemilik', locked: true },
  { id: 'agents', defaultLabel: 'AI Chat', description: 'Chat AI publik gratis' },
  { id: 'community', defaultLabel: 'Komunitas', description: 'Forum & warga AI' },
  { id: 'financials', defaultLabel: 'Laporan & Makro', description: 'Valuasi & kalender ekonomi' },
  { id: 'news', defaultLabel: 'Insider Trading', description: 'SEC Insider Form 4/8K/13D & sinyal awal' },
  { id: 'market-news', defaultLabel: 'Berita Pasar', description: 'Artikel berita pasar, aset & ekonomi (auto 30d)' },
  { id: 'profile', defaultLabel: 'Profil', description: 'Profil & metrik akun' },
];

export const MOBILE_NAV_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'landing', label: 'Beranda' },
  { id: 'dashboard', label: 'Scanner' },
  { id: 'airdrops', label: 'Airdrop' },
  { id: 'ipo', label: 'IPO' },
  { id: 'academy', label: 'Academy' },
  { id: 'intel', label: 'Intel' },
  { id: 'macro', label: 'Makro' },
  { id: 'demo', label: 'Trading' },
  { id: 'bot', label: 'Bot' },
  { id: 'quant', label: 'Quant' },
  { id: 'agents', label: 'AI Chat' },
  { id: 'spreadsheet', label: 'Sheet' },
  { id: 'business-analyzer', label: 'Bisnis' },
  { id: 'saved-businesses', label: 'Arsip Bisnis' },
  { id: 'coder', label: 'Koding' },
  { id: 'community', label: 'Komunitas' },
  { id: 'financials', label: 'Laporan' },
  { id: 'news', label: 'Insider' },
  { id: 'market-news', label: 'Berita' },
  { id: 'profile', label: 'Profil' },
];

export const DEFAULT_SITE_SEO: SiteSeoConfig = {
  title: '',
  description: '',
  ogTitle: '',
  ogDescription: '',
  keywords: '',
};

export const DEFAULT_SITE_CONTACT: SiteContactConfig = {
  supportEmail: 'billing@solvee.terminal',
  quantEmail: 'quant-desk@solvee.terminal',
  operatingHours: 'Senin – Minggu · 24 Jam (Prioritas Tiket Pro & Institusional)',
  whatsapp: '',
  telegram: '',
  discord: '',
  twitter: '',
  instagram: '',
  youtube: '',
};

export const DEFAULT_SITE_NAV: SiteNavConfig = {
  showThemeButton: true,
  showLangCurrency: true,
  showFooterDirectory: true,
  mobileSlots: 'demo,agents,spreadsheet,coder',
  navLabels: {},
};

export const DEFAULT_SITE_LANDING: SiteLandingConfig = {
  showHeroStats: true,
  showTechSection: true,
  showModulesGrid: true,
  showSimulator: true,
  showPricing: true,
  showInfoDirectory: true,
  heroPrimaryCta: '',
  heroSecondaryCta: '',
  pricingTitle: '',
  pricingSubtitle: '',
};

export const DEFAULT_SITE_FEATURES: SiteFeaturesConfig = {
  enableAiChat: true,
  enableIndoCoder: true,
  enableSpreadsheet: true,
  enableCommunity: true,
  enableAutoThreads: true,
  enableLiveTrading: true,
  enableBotTrading: true,
  enableQuantLab: true,
  enableNews: true,
  enableFinancials: true,
  spreadsheetDefaultTitle: 'Solvee Spreadsheet',
  announcementEnabled: false,
  liveTradingAllowedUsers: [],
  liveBotAllowedUsers: [],
  binanceBotAllowedUsers: [],
};

export function normalizeAllowlist(list?: string[] | null): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const clean = String(raw || '').trim().toLowerCase();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

export function isUserInAllowlist(
  user: { uid?: string | null; email?: string | null } | null | undefined,
  allowlist?: string[] | null,
): boolean {
  if (!user) return false;
  const list = normalizeAllowlist(allowlist);
  if (list.length === 0) return false;
  const email = String(user.email || '').trim().toLowerCase();
  const uid = String(user.uid || '').trim().toLowerCase();
  return (Boolean(email) && list.includes(email)) || (Boolean(uid) && list.includes(uid));
}

export function hasLiveTradingAccess(
  user: { uid?: string | null; email?: string | null } | null | undefined,
  isAdmin: boolean,
  features?: SiteFeaturesConfig | null,
): boolean {
  if (isAdmin) return true;
  return isUserInAllowlist(user, features?.liveTradingAllowedUsers);
}

export function hasLiveBotAccess(
  user: { uid?: string | null; email?: string | null } | null | undefined,
  isAdmin: boolean,
  features?: SiteFeaturesConfig | null,
): boolean {
  if (isAdmin) return true;
  return isUserInAllowlist(user, features?.liveBotAllowedUsers);
}

export function hasBinanceBotAccess(
  user: { uid?: string | null; email?: string | null } | null | undefined,
  isAdmin: boolean,
  features?: SiteFeaturesConfig | null,
): boolean {
  if (isAdmin) return true;
  return isUserInAllowlist(user, features?.binanceBotAllowedUsers);
}

export const DEFAULT_SITE_DESIGN: SiteDesignConfig = {
  fontFamily: 'system',
  cardRadius: 'rounded',
  uiDensity: 'comfortable',
  sidebarStyle: 'default',
  baseFontSizePx: 16,
  uiScale: 1,
  fontSizePreset: 'default',
};

export const FONT_SIZE_PRESETS: Array<{
  id: NonNullable<SiteDesignConfig['fontSizePreset']>;
  label: string;
  desc: string;
  baseFontSizePx: number;
  uiScale: number;
}> = [
  {
    id: 'compact',
    label: 'Rapat (Compact)',
    desc: 'Teks kecil & padat — cocok untuk desktop lebar',
    baseFontSizePx: 14,
    uiScale: 0.92,
  },
  {
    id: 'default',
    label: 'Standar',
    desc: 'Ukuran default Solvee yang direkomendasikan',
    baseFontSizePx: 16,
    uiScale: 1,
  },
  {
    id: 'comfortable',
    label: 'Nyaman Baca',
    desc: 'Sedikit lebih besar, ramah mata',
    baseFontSizePx: 17,
    uiScale: 1.05,
  },
  {
    id: 'large',
    label: 'Besar',
    desc: 'Untuk layar jarak jauh / presentasi',
    baseFontSizePx: 18,
    uiScale: 1.12,
  },
  {
    id: 'xlarge',
    label: 'Sangat Besar',
    desc: 'Aksesibilitas — teks dominan',
    baseFontSizePx: 20,
    uiScale: 1.2,
  },
];

export const MIN_BASE_FONT_SIZE_PX = 12;
export const MAX_BASE_FONT_SIZE_PX = 20;
export const MIN_UI_SCALE = 0.85;
export const MAX_UI_SCALE = 1.25;

export function clampBaseFontSizePx(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return DEFAULT_SITE_DESIGN.baseFontSizePx ?? 16;
  return Math.min(MAX_BASE_FONT_SIZE_PX, Math.max(MIN_BASE_FONT_SIZE_PX, Math.round(num)));
}

export function clampUiScale(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return DEFAULT_SITE_DESIGN.uiScale ?? 1;
  return Math.min(MAX_UI_SCALE, Math.max(MIN_UI_SCALE, Number(num.toFixed(2))));
}

export interface CssPresetItem {
  id: string;
  name: string;
  description: string;
  css: string;
}

export const CUSTOM_CSS_PRESETS: CssPresetItem[] = [
  {
    id: 'glass',
    name: 'Glassmorphism',
    description: 'Kartu kaca transparan lembut dengan blur halus.',
    css: `.bullscope-shell main section, .bullscope-shell main article {
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}`,
  },
  {
    id: 'sharp',
    name: 'Terminal Tajam',
    description: 'Sudut tegas ala Bloomberg/terminal institusi.',
    css: `.bullscope-shell .rounded-2xl, .bullscope-shell .rounded-xl, .bullscope-shell .rounded-lg {
  border-radius: 0.25rem !important;
}`,
  },
  {
    id: 'soft',
    name: 'Ultra Rounded',
    description: 'Sudut lebih membulat modern dan ramah.',
    css: `.bullscope-shell .rounded-2xl { border-radius: 1.5rem !important; }
.bullscope-shell .rounded-xl { border-radius: 1.15rem !important; }
.bullscope-shell button { border-radius: 0.85rem; }`,
  },
  {
    id: 'compact',
    name: 'Mode Padat',
    description: 'Jarak dan padding lebih rapat untuk layar desktop.',
    css: `.bullscope-shell main { padding: 0.85rem !important; gap: 0.85rem !important; }
.bullscope-shell .p-6 { padding: 1.1rem !important; }`,
  },
  {
    id: 'glow',
    name: 'Aksen Glow',
    description: 'Garis tepi bercahaya halus pada tombol utama.',
    css: `.bullscope-shell .bg-emerald-600 {
  box-shadow: 0 0 18px -4px rgba(16, 185, 129, 0.55);
}`,
  },
];

export const SITE_ACCENT_OPTIONS: Array<{
  id: NonNullable<AppSettingsData['accentColor']>;
  label: string;
  hex: string;
}> = [
  { id: 'emerald', label: 'Emerald', hex: '#059669' },
  { id: 'blue', label: 'Blue', hex: '#2563eb' },
  { id: 'indigo', label: 'Indigo', hex: '#4f46e5' },
  { id: 'violet', label: 'Violet', hex: '#7c3aed' },
  { id: 'cyan', label: 'Cyan', hex: '#0891b2' },
  { id: 'amber', label: 'Amber', hex: '#d97706' },
  { id: 'rose', label: 'Rose', hex: '#e11d48' },
];

export const SITE_SURFACE_OPTIONS: Array<{
  id: NonNullable<AppSettingsData['surfaceTheme']>;
  label: string;
  desc: string;
}> = [
  { id: 'auto', label: 'Otomatis', desc: 'Ikuti preferensi pengguna' },
  { id: 'light', label: 'Terang Bersih', desc: 'Mode terang default' },
  { id: 'slate_dark', label: 'Slate Gelap', desc: 'Abu-abu modern' },
  { id: 'midnight', label: 'Midnight Blue', desc: 'Biru malam kontras' },
  { id: 'oled_black', label: 'OLED Black', desc: 'Hitam pekat hemat layar' },
];

export function resolveSiteSeo(appSettings: AppSettingsData): SiteSeoConfig {
  return { ...DEFAULT_SITE_SEO, ...(appSettings.siteSeo || {}) };
}

export function resolveSiteContact(appSettings: AppSettingsData): SiteContactConfig {
  return { ...DEFAULT_SITE_CONTACT, ...(appSettings.siteContact || {}) };
}

export function resolveSiteNav(appSettings: AppSettingsData): SiteNavConfig {
  const base = appSettings.siteNav || {};
  return {
    ...DEFAULT_SITE_NAV,
    ...base,
    navLabels: { ...(base.navLabels || {}) },
  };
}

export function resolveSiteLanding(appSettings: AppSettingsData): SiteLandingConfig {
  return { ...DEFAULT_SITE_LANDING, ...(appSettings.siteLanding || {}) };
}

export function resolveSiteFeatures(appSettings: AppSettingsData): SiteFeaturesConfig {
  return { ...DEFAULT_SITE_FEATURES, ...(appSettings.siteFeatures || {}) };
}

export function resolveSiteDesign(appSettings: AppSettingsData): SiteDesignConfig {
  return { ...DEFAULT_SITE_DESIGN, ...(appSettings.siteDesign || {}) };
}

export function parseMobileNavSlots(raw?: string): string[] {
  const valid = new Set(MOBILE_NAV_OPTIONS.map((o) => o.id));
  const picked = (raw || DEFAULT_SITE_NAV.mobileSlots || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s) => valid.has(s));
  const unique = Array.from(new Set(picked)).slice(0, 4);
  if (unique.length === 4) return unique;
  for (const fallback of ['demo', 'agents', 'spreadsheet', 'coder', 'dashboard', 'community']) {
    if (!unique.includes(fallback)) unique.push(fallback);
    if (unique.length === 4) break;
  }
  return unique;
}

export function sanitizeExternalUrl(raw?: string): string {
  const val = (raw || '').trim();
  if (!val) return '';
  if (/^https?:\/\//i.test(val)) return val;
  if (/^wa\.me\//i.test(val) || /^t\.me\//i.test(val) || /^discord\.gg\//i.test(val)) {
    return `https://${val}`;
  }
  return '';
}
