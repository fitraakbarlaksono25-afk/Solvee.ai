import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  BarChart2,
  BookmarkCheck,
  Bot,
  Briefcase,
  Calculator,
  CandlestickChart,
  Coins,
  Cpu,
  FileSpreadsheet,
  FileText,
  Gift,
  Globe,
  GraduationCap,
  Home,
  Landmark,
  Layers,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  Palette,
  RefreshCw,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Table2,
  Terminal,
  Trophy,
  UserCircle,
  Users,
  Video,
  X,
} from 'lucide-react';
import { AssetAnalysisPanel } from './components/AssetAnalysisPanel';
import { BullishAssetTable } from './components/BullishAssetTable';
import { BullScopeLogo } from './components/BullScopeLogo';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage, type InfoPageSlug } from './components/LandingPage';
import { LivePulseBar } from './components/LivePulseBar';
import { LiveThreadToast, type LiveThreadToastData } from './components/LiveThreadToast';
import { AiFinancialDisclaimerBanner } from './components/AiFinancialDisclaimerBanner';
import { ProDeskTelemetryBar } from './components/ProDeskTelemetryBar';
import { ProUpgradeModal } from './components/ProUpgradeModal';
import { SavedPlansSection } from './components/SavedPlansSection';

function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
) {
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await factory();
      } catch (err) {
        lastError = err;
        if (attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
        }
      }
    }
    throw lastError;
  });
}

const AgenticChatPage = lazyWithRetry(() =>
  import('./components/AgenticChatPage').then((m) => ({ default: m.AgenticChatPage })),
);
const AdminPanel = lazyWithRetry(() =>
  import('./components/AdminPanel').then((m) => ({ default: m.AdminPanel })),
);
const AcademyPage = lazyWithRetry(() =>
  import('./components/AcademyPage').then((m) => ({ default: m.AcademyPage })),
);
const AirdropEventsPage = lazyWithRetry(() =>
  import('./components/AirdropEventsPage').then((m) => ({ default: m.AirdropEventsPage })),
);
const BotTradingPage = lazyWithRetry(() =>
  import('./components/BotTradingPage').then((m) => ({ default: m.BotTradingPage })),
);
const BusinessAnalyzerPage = lazyWithRetry(() =>
  import('./components/BusinessAnalyzerPage').then((m) => ({ default: m.BusinessAnalyzerPage })),
);
const CommunityPage = lazyWithRetry(() =>
  import('./components/CommunityPage').then((m) => ({ default: m.CommunityPage })),
);
const CustomPageView = lazyWithRetry(() =>
  import('./components/CustomPageView').then((m) => ({ default: m.CustomPageView })),
);
const DemoTradingWorkspace = lazyWithRetry(() =>
  import('./components/DemoTradingWorkspace').then((m) => ({ default: m.DemoTradingWorkspace })),
);
const FinancialReportsPage = lazyWithRetry(() =>
  import('./components/FinancialReportsPage').then((m) => ({ default: m.FinancialReportsPage })),
);
const IndoCodingTerminalPage = lazyWithRetry(() =>
  import('./components/IndoCodingTerminalPage').then((m) => ({ default: m.IndoCodingTerminalPage })),
);
const InfoPagesHub = lazyWithRetry(() =>
  import('./components/InfoPagesHub').then((m) => ({ default: m.InfoPagesHub })),
);
const IpoPage = lazyWithRetry(() =>
  import('./components/IpoPage').then((m) => ({ default: m.IpoPage })),
);
const LiveTradingApplicationPage = lazyWithRetry(() =>
  import('./components/LiveTradingApplicationPage').then((m) => ({
    default: m.LiveTradingApplicationPage,
  })),
);
const MarketIntelligencePage = lazyWithRetry(() =>
  import('./components/MarketIntelligencePage').then((m) => ({ default: m.MarketIntelligencePage })),
);
const MacroDemographicsPage = lazyWithRetry(() =>
  import('./components/MacroDemographicsPage').then((m) => ({ default: m.MacroDemographicsPage })),
);
const NewsPage = lazyWithRetry(() =>
  import('./components/NewsPage').then((m) => ({ default: m.NewsPage })),
);
const MarketNewsPage = lazyWithRetry(() =>
  import('./components/MarketNewsPage').then((m) => ({ default: m.MarketNewsPage })),
);
const ProfilePage = lazyWithRetry(() =>
  import('./components/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const QuantTradingPage = lazyWithRetry(() =>
  import('./components/QuantTradingPage').then((m) => ({ default: m.QuantTradingPage })),
);
const SavedBusinessesPage = lazyWithRetry(() =>
  import('./components/SavedBusinessesPage').then((m) => ({ default: m.SavedBusinessesPage })),
);
const SpreadsheetPage = lazyWithRetry(() =>
  import('./components/SpreadsheetPage').then((m) => ({ default: m.SpreadsheetPage })),
);
const StudioPage = lazyWithRetry(() =>
  import('./components/StudioPage').then((m) => ({ default: m.StudioPage })),
);
const TradingCompetitionPage = lazyWithRetry(() =>
  import('./components/TradingCompetitionPage').then((m) => ({
    default: m.TradingCompetitionPage,
  })),
);
const RiskProbabilityLabPage = lazyWithRetry(() =>
  import('./components/RiskProbabilityLabPage').then((m) => ({
    default: m.RiskProbabilityLabPage,
  })),
);
import {
  hasBinanceBotAccess,
  hasLiveBotAccess,
  hasLiveTradingAccess,
  parseMobileNavSlots,
  resolveSiteDesign,
  resolveSiteFeatures,
  resolveSiteNav,
  resolveSiteSeo,
} from './utils/siteControl';
import {
  DEFAULT_USER_THEME,
  loadUserThemeConfig,
  saveUserThemeConfig,
  ThemeCustomizerPanel,
  type UserThemeConfig,
} from './components/ThemeCustomizerPanel';
import { TradeCalculatorPanel } from './components/TradeCalculatorPanel';
import { appendGuestAiDiscussBatch } from './utils/guestCommunityStore';
import type { IndoNavigationAction, IndoThemePatch } from './utils/indoCodeCompiler';
import { loadUserTradingPreferences } from './utils/profileMetrics';
import {
  activateUserProTier,
  adminListMembers,
  auth,
  checkIsUserAdmin,
  DEFAULT_APP_SETTINGS,
  FREE_DAILY_REFRESH_LIMIT,
  deleteUserTradePlan,
  getGlobalAppSettings,
  getOrCreateUserProfile,
  getTodayDateStr,
  incrementUserDailyRefresh,
  incrementUserDailyScan,
  listActivePaymentMethods,
  listPublishedPages,
  listUserBusinessAnalyses,
  listUserSavedPlans,
  persistAiDiscussionBatch,
  PRIMARY_ADMIN_EMAIL,
  registerAiCommunityAgents,
  saveUserTradePlan,
  signInWithGooglePopup,
  signOutAccount,
  subscribeCommunityProfiles,
  subscribeGlobalAppSettings,
  updateUserPlanStatus,
} from './lib/firebase';
import type {
  AiDiscussResponse,
  AiRegisterAgentPayload,
  AppSettingsData,
  AssetClassFilter,
  BullishAssetPick,
  BullishScanResult,
  CommunityProfile,
  CompetitionCopyPayload,
  CustomPageItem,
  GroundingSource,
  MarketNewsItem,
  MarketNewsResponse,
  NewsCategory,
  PaymentMethodConfig,
  SavedTradePlan,
  SavedTradeStatus,
  TradeParameters,
  UserProfileData,
} from './types/trading';
import {
  computeEffectiveTakeProfit,
  computeTradeMetrics,
} from './utils/tradeMath';
import { POPULAR_CURRENCIES } from './utils/currency';
import { WorkspaceSettingsProvider, useWorkspaceSettings } from './utils/i18n';
import type { SavedBusinessAnalysis } from './utils/businessAnalysis';

const STORAGE_THEME_KEY = 'bullscope_theme_v1';
const GUEST_SCAN_LIMIT = 3;
const GUEST_SCAN_STORAGE_KEY = 'bullscope_guest_scan_quota_v1';
const PUBLIC_GUEST_PAGES = new Set(['landing', 'dashboard', 'community', 'market-news', 'competition']);

function readGuestScanCount(): number {
  try {
    const raw = localStorage.getItem(GUEST_SCAN_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { date?: string; count?: number };
    if (parsed?.date === getTodayDateStr() && typeof parsed.count === 'number') {
      return Math.max(0, Math.min(GUEST_SCAN_LIMIT, Math.floor(parsed.count)));
    }
  } catch {
    // Ignore storage error
  }
  return 0;
}

function saveGuestScanCount(count: number): void {
  try {
    localStorage.setItem(
      GUEST_SCAN_STORAGE_KEY,
      JSON.stringify({
        date: getTodayDateStr(),
        count: Math.max(0, Math.min(GUEST_SCAN_LIMIT, Math.floor(count))),
      }),
    );
  } catch {
    // Ignore storage error
  }
}

const ASSET_CLASSES: Array<{ id: AssetClassFilter; label: string }> = [
  { id: 'all', label: 'Semua Aset' },
  { id: 'crypto', label: 'Crypto' },
  { id: 'us_stocks', label: 'Saham US' },
  { id: 'idx_stocks', label: 'Saham IDX' },
  { id: 'forex', label: 'Forex' },
  { id: 'commodities', label: 'Komoditas' },
];

const TIMEFRAME_PRESETS = ['15m', '1H', '4H', '1D', '1W', '1M'];

function BullScopeWorkspace() {
  const {
    language,
    setLanguage,
    displayCurrency,
    setDisplayCurrency,
    formatMoneyGlobal,
    t,
  } = useWorkspaceSettings();

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) !== 'light';
    } catch {
      return true;
    }
  });

  const [userTheme, setUserTheme] = useState<UserThemeConfig>(() => loadUserThemeConfig());
  const [isThemeStudioOpen, setIsThemeStudioOpen] = useState<boolean>(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  const handleUpdateUserTheme = useCallback((next: UserThemeConfig) => {
    setUserTheme(next);
    saveUserThemeConfig(next);
    if (next.enabled) {
      setIsDark(next.mode === 'dark');
    }
  }, []);

  const handleResetUserTheme = useCallback(() => {
    setUserTheme(DEFAULT_USER_THEME);
    saveUserThemeConfig(DEFAULT_USER_THEME);
  }, []);

  const [activePage, setActivePage] = useState<
    | 'landing'
    | 'dashboard'
    | 'intel'
    | 'macro'
    | 'airdrops'
    | 'ipo'
    | 'studio'
    | 'risk-prob'
    | 'academy'
    | 'demo'
    | 'competition'
    | 'live-application'
    | 'bot'
    | 'community'
    | 'financials'
    | 'quant'
    | 'agents'
    | 'coder'
    | 'spreadsheet'
    | 'business-analyzer'
    | 'saved-businesses'
    | 'news'
    | 'market-news'
    | 'profile'
    | 'admin'
    | 'custom_page'
    | 'info'
  >(() => {
    if (typeof window !== 'undefined') {
      const h = window.location.hash;
      if (window.location.pathname === '/admin' || h === '#admin') {
        return 'admin';
      }
      if (h.startsWith('#info/')) {
        return 'info';
      }
      if (h === '#koding' || h === '#terminal' || h === '#indocode') {
        return 'coder';
      }
      if (h === '#spreadsheet' || h === '#sheet' || h === '#excel') {
        return 'spreadsheet';
      }
      if (h === '#analisa-bisnis' || h === '#business-analyzer' || h === '#bisnis') {
        return 'business-analyzer';
      }
      if (h === '#bisnis-tersimpan' || h === '#saved-businesses' || h === '#arsip-bisnis') {
        return 'saved-businesses';
      }
      if (h === '#pemindai') {
        return 'dashboard';
      }
      if (h === '#intel') {
        return 'intel';
      }
      if (h === '#makro' || h === '#macro' || h === '#demografi') {
        return 'macro';
      }
      if (h === '#airdrops' || h === '#airdrop' || h === '#events') {
        return 'airdrops';
      }
      if (h === '#ipo' || h === '#e-ipo' || h === '#ipos') {
        return 'ipo';
      }
      if (h === '#studio' || h === '#influencer' || h === '#creator') {
        return 'studio';
      }
      if (h === '#probabilitas' || h === '#risk-prob' || h === '#ev') {
        return 'risk-prob';
      }
      if (h === '#academy' || h === '#akademi' || h === '#edukasi') {
        return 'academy';
      }
      if (h === '#pengajuan-live' || h === '#live-application') {
        return 'live-application';
      }
      if (h === '#lomba' || h === '#kompetisi' || h === '#competition') {
        return 'competition';
      }
      if (h === '#real' || h === '#trading-live' || h === '#demo') {
        return 'demo';
      }
      if (h === '#bot') {
        return 'bot';
      }
      if (h === '#komunitas') {
        return 'community';
      }
      if (h === '#laporan') {
        return 'financials';
      }
      if (h === '#quant') {
        return 'quant';
      }
      if (h === '#agents') {
        return 'agents';
      }
      if (h === '#profil') {
        return 'profile';
      }
      if (h === '#insider' || h === '#insider-trading' || h === '#news') {
        return 'news';
      }
      if (h === '#berita-pasar' || h === '#berita' || h === '#market-news') {
        return 'market-news';
      }
      if (h === '#beranda' || h === '#home' || h === '') {
        return 'landing';
      }
    }
    return 'landing';
  });

  const [activeInfoSlug, setActiveInfoSlug] = useState<InfoPageSlug>(() => {
    if (typeof window !== 'undefined' && window.location.hash.startsWith('#info/')) {
      const slug = window.location.hash.slice(6).trim() as InfoPageSlug;
      const valid: InfoPageSlug[] = [
        'tentang',
        'teknologi',
        'panduan',
        'syarat',
        'privasi',
        'risiko',
        'keamanan',
        'kontak',
      ];
      if (valid.includes(slug)) return slug;
    }
    return 'tentang';
  });
  const [liveTradingMode, setLiveTradingMode] = useState<'real' | 'demo'>(() =>
    typeof window !== 'undefined' && window.location.hash === '#demo' ? 'demo' : 'real',
  );

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState<boolean>(false);

  const [demoLaunchTarget, setDemoLaunchTarget] = useState<{
    symbol: string;
    timeframe: string;
    setup?: {
      side?: 'LONG' | 'SHORT';
      entryPrice?: number;
      stopLossPrice?: number;
      takeProfitPrice?: number;
      leverage?: number;
      capitalUsd?: number;
      capital?: number;
      currency?: 'USD' | 'IDR';
      marginMode?: 'isolated' | 'cross';
      riskPercent?: number;
      feePercent?: number;
      targetRatio?: number;
      calcMode?: 'manual_tp_sl' | 'auto_tp_from_ratio';
      useRiskAdjustedSizing?: boolean;
      strategyName?: string;
      authorName?: string;
      appliedNonce?: number;
    } | null;
  } | null>(null);

  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [appSettings, setAppSettings] = useState<AppSettingsData>(DEFAULT_APP_SETTINGS);
  const [publishedPages, setPublishedPages] = useState<CustomPageItem[]>([]);
  const [activeCustomPage, setActiveCustomPage] = useState<CustomPageItem | null>(null);
  const [activePaymentMethods, setActivePaymentMethods] = useState<PaymentMethodConfig[]>([]);

  const [newsCategory, setNewsCategory] = useState<NewsCategory>('all');
  const [newsItems, setNewsItems] = useState<MarketNewsItem[]>([]);
  const [newsUpdatedAt, setNewsUpdatedAt] = useState<string | null>(null);
  const [isLoadingNews, setIsLoadingNews] = useState<boolean>(false);
  const [newsError, setNewsError] = useState<string | null>(null);

  const [scanDirection, setScanDirection] = useState<'long' | 'short'>('long');
  const [assetClass, setAssetClass] = useState<AssetClassFilter>('all');
  const [timeframe, setTimeframe] = useState<string>('4H');
  const [customTimeframe, setCustomTimeframe] = useState<string>('');
  const [focusQuery, setFocusQuery] = useState<string>('');
  const [riskStyle, setRiskStyle] = useState<'konservatif' | 'moderat' | 'agresif'>('moderat');

  const [authReady, setAuthReady] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [isAuthBusy, setIsAuthBusy] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [isProModalOpen, setIsProModalOpen] = useState<boolean>(false);
  const [proModalReason, setProModalReason] = useState<string | null>(null);

  const [scanResult, setScanResult] = useState<BullishScanResult | null>(null);
  const [selectedAsset, setSelectedAsset] = useState<BullishAssetPick | null>(null);
  const [customSources, setCustomSources] = useState<GroundingSource[]>([]);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [isLookingUpCustom, setIsLookingUpCustom] = useState<boolean>(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [guestScanCount, setGuestScanCount] = useState<number>(() => readGuestScanCount());

  const [tradeParams, setTradeParams] = useState<TradeParameters>({
    symbol: 'BTC/USDT',
    assetName: 'Bitcoin',
    timeframe: '4H',
    currency: 'USD',
    side: 'LONG',
    capital: 1000,
    leverage: 5,
    marginMode: 'isolated',
    riskPercent: 2,
    targetRatio: 2,
    calcMode: 'manual_tp_sl',
    entryPrice: 0,
    takeProfitPrice: 0,
    stopLossPrice: 0,
    feePercent: 0.05,
    useRiskAdjustedSizing: true,
  });

  const [savedPlans, setSavedPlans] = useState<SavedTradePlan[]>([]);
  const [savedBusinesses, setSavedBusinesses] = useState<SavedBusinessAnalysis[]>([]);
  const [isLoadingSavedBusinesses, setIsLoadingSavedBusinesses] = useState<boolean>(false);
  const [selectedSavedBusinessRecord, setSelectedSavedBusinessRecord] = useState<{
    item: SavedBusinessAnalysis;
    nonce: number;
  } | null>(null);

  // Global 5-Minute AI Auto-Thread Scheduler State (works on every page, 0 Gemini quota)
  const [unreadCommunityThreads, setUnreadCommunityThreads] = useState<number>(0);
  const [liveThreadToast, setLiveThreadToast] = useState<LiveThreadToastData | null>(null);
  const [secondsToNextAiThread, setSecondsToNextAiThread] = useState<number>(300);
  const communityProfilesRef = React.useRef<CommunityProfile[]>([]);
  const globalAutoBusyRef = React.useRef<boolean>(false);

  useEffect(() => {
    const unsub = subscribeCommunityProfiles(
      (list) => {
        communityProfilesRef.current = list;
      },
      () => {
        // Ignore transient disconnect
      },
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (activePage === 'community') {
      setUnreadCommunityThreads(0);
    }
  }, [activePage]);

  useEffect(() => {
    const AUTO_INTERVAL_MS = 5 * 60 * 1000;
    const PREF_KEY = 'bullscope_ai_auto_discuss_v1';

    const readPrefs = () => {
      try {
        const raw = localStorage.getItem(PREF_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { enabled?: boolean; lastRunAt?: number };
          return {
            enabled: parsed.enabled !== false,
            lastRunAt: typeof parsed.lastRunAt === 'number' && parsed.lastRunAt > 0 ? parsed.lastRunAt : Date.now(),
          };
        }
      } catch {
        // Ignore storage error
      }
      return { enabled: true, lastRunAt: Date.now() };
    };

    const writePrefs = (enabled: boolean, lastRunAt: number) => {
      try {
        localStorage.setItem(PREF_KEY, JSON.stringify({ enabled, lastRunAt }));
      } catch {
        // Ignore storage error
      }
    };

    const runGlobalAutoThread = async () => {
      if (globalAutoBusyRef.current) return;
      globalAutoBusyRef.current = true;
      const now = Date.now();
      writePrefs(true, now);
      setSecondsToNextAiThread(Math.ceil(AUTO_INTERVAL_MS / 1000));

      try {
        let agents = communityProfilesRef.current.filter((p) => p.isAiAgent);
        if (agents.length < 2) {
          const regRes = await fetch('/api/community/ai-register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              count: 4,
              existingHandles: communityProfilesRef.current.map((p) => p.handle),
              lang: language,
            }),
          });
          if (regRes.ok) {
            const regData = (await regRes.json()) as { agents?: AiRegisterAgentPayload[] };
            if (Array.isArray(regData.agents) && regData.agents.length > 0) {
              if (user) {
                const created = await registerAiCommunityAgents(user.uid, regData.agents);
                agents = [...agents, ...created];
                communityProfilesRef.current = [...communityProfilesRef.current, ...created];
              } else {
                const nowIso = new Date().toISOString();
                agents = regData.agents.map((a, idx) => ({
                  id: `guest_ai_${Date.now()}_${idx}`,
                  createdByUid: 'guest',
                  handle: a.handle,
                  displayName: a.displayName,
                  bio: a.bio,
                  avatarTone: a.avatarTone || 'emerald',
                  personaStyle: a.personaStyle || 'Analis teknikal santai',
                  isAiAgent: true,
                  joinedAt: nowIso,
                  threadCount: a.initialThreadCount || 1,
                  commentCount: a.initialCommentCount || 2,
                  chatCount: a.initialChatCount || 3,
                  karmaPoints: a.initialKarmaPoints || 40,
                  badgeTier: 'Kontributor Andal',
                }));
              }
            }
          }
        }

        if (agents.length === 0) return;

        const discRes = await fetch('/api/community/ai-discuss', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'auto_5min',
            activeRoomId: 'lantai-utama',
            agents,
            recentThreads: [],
            recentComments: [],
            recentRoomMessages: [],
            lang: language,
          }),
        });
        if (!discRes.ok) return;
        const discData = (await discRes.json()) as AiDiscussResponse;

        if (user) {
          const handleMap: Record<string, CommunityProfile> = {};
          for (const p of [...communityProfilesRef.current, ...agents]) {
            handleMap[p.handle] = p;
          }
          const persisted = await persistAiDiscussionBatch(user.uid, discData, handleMap);
          const first = persisted.createdThreads[0];
          if (first) {
            setLiveThreadToast({
              id: first.id,
              authorHandle: first.authorHandle,
              ticker: first.ticker,
              bias: first.bias,
              title: first.title,
            });
            if (activePage !== 'community') {
              setUnreadCommunityThreads((c) => c + persisted.createdThreads.length);
            }
          }
        } else {
          // Guest mode: permanently save into localStorage archive so auto AI threads are never lost, then emit live event
          appendGuestAiDiscussBatch(agents, discData, 'lantai-utama');
          window.dispatchEvent(
            new CustomEvent('bullscope:ai-thread-created', {
              detail: { agents, payload: discData },
            }),
          );
          const first = discData.newThreads?.[0];
          if (first) {
            setLiveThreadToast({
              id: `guest_${Date.now()}`,
              authorHandle: first.authorHandle,
              ticker: first.ticker,
              bias: first.bias,
              title: first.title,
            });
            if (activePage !== 'community') {
              setUnreadCommunityThreads((c) => c + (discData.newThreads?.length || 1));
            }
          }
        }
      } catch {
        // Retry on next cycle silently
      } finally {
        globalAutoBusyRef.current = false;
      }
    };

    const tick = () => {
      const prefs = readPrefs();
      if (!prefs.enabled) return;
      const elapsed = Date.now() - prefs.lastRunAt;
      const remaining = Math.max(0, Math.ceil((AUTO_INTERVAL_MS - elapsed) / 1000));
      setSecondsToNextAiThread(remaining);

      // Avoid double-firing if user is actively on CommunityPage (its own scheduler handles it)
      if (elapsed >= AUTO_INTERVAL_MS && activePage !== 'community' && !globalAutoBusyRef.current) {
        void runGlobalAutoThread();
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [activePage, language, user]);

  useEffect(() => {
    if (!liveThreadToast) return;
    const t = setTimeout(() => setLiveThreadToast(null), 9000);
    return () => clearTimeout(t);
  }, [liveThreadToast]);

  const freeDailyLimit = appSettings.freeDailyScanLimit || 3;

  const refreshPublicSiteData = useCallback(async () => {
    try {
      const [settings, pages] = await Promise.all([
        getGlobalAppSettings(),
        listPublishedPages(),
      ]);
      setAppSettings(settings);
      setPublishedPages(pages);
      return { settings, pages };
    } catch {
      return null;
    }
  }, []);

  const refreshActivePaymentMethods = useCallback(async () => {
    try {
      const methods = await listActivePaymentMethods();
      setActivePaymentMethods(methods);
    } catch {
      // Keep current methods silently
    }
  }, []);

  useEffect(() => {
    void refreshPublicSiteData();
    const unsubSettings = subscribeGlobalAppSettings((next) => {
      setAppSettings(next);
    });
    return () => unsubSettings();
  }, [refreshPublicSiteData]);

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash;
      if (window.location.pathname === '/admin' || hash === '#admin') {
        setActivePage('admin');
        return;
      }
      if (hash === '#beranda' || hash === '#home') {
        setActivePage('landing');
        return;
      }
      if (hash === '#pemindai') {
        setActivePage('dashboard');
        return;
      }
      if (hash.startsWith('#info/')) {
        const slug = hash.slice(6).trim() as InfoPageSlug;
        const valid: InfoPageSlug[] = [
          'tentang',
          'teknologi',
          'panduan',
          'syarat',
          'privasi',
          'risiko',
          'keamanan',
          'kontak',
        ];
        if (valid.includes(slug)) {
          setActiveInfoSlug(slug);
          setActivePage('info');
          return;
        }
      }
      if (hash === '#intel') {
        setActivePage('intel');
        return;
      }
      if (hash === '#makro' || hash === '#macro' || hash === '#demografi') {
        setActivePage('macro');
        return;
      }
      if (hash === '#pengajuan-live' || hash === '#live-application') {
        setActivePage('live-application');
        return;
      }
      if (hash === '#real' || hash === '#trading-live' || hash === '#demo') {
        setLiveTradingMode(hash === '#demo' ? 'demo' : 'real');
        setActivePage('demo');
        return;
      }
      if (hash === '#bot') {
        setActivePage('bot');
        return;
      }
      if (hash === '#komunitas') {
        setActivePage('community');
        return;
      }
      if (hash === '#laporan') {
        setActivePage('financials');
        return;
      }
      if (hash === '#quant') {
        setActivePage('quant');
        return;
      }
      if (hash === '#koding' || hash === '#terminal' || hash === '#indocode') {
        setActivePage('coder');
        return;
      }
      if (hash === '#spreadsheet' || hash === '#sheet' || hash === '#excel') {
        setActivePage('spreadsheet');
        return;
      }
      if (hash === '#analisa-bisnis' || hash === '#business-analyzer' || hash === '#bisnis') {
        setActivePage('business-analyzer');
        return;
      }
      if (hash === '#bisnis-tersimpan' || hash === '#saved-businesses' || hash === '#arsip-bisnis') {
        setActivePage('saved-businesses');
        return;
      }
      if (hash === '#agents') {
        setActivePage('agents');
        return;
      }
      if (hash === '#profil') {
        setActivePage('profile');
        return;
      }
      if (hash === '#insider' || hash === '#insider-trading' || hash === '#news') {
        setActivePage('news');
        return;
      }
      if (hash === '#berita-pasar' || hash === '#berita' || hash === '#market-news') {
        setActivePage('market-news');
        return;
      }
      if (hash === '#ipo' || hash === '#e-ipo' || hash === '#ipos') {
        setActivePage('ipo');
        return;
      }
      if (hash === '#studio' || hash === '#influencer' || hash === '#creator') {
        setActivePage('studio');
        return;
      }
      if (hash.startsWith('#page/')) {
        const slug = hash.slice(6).trim();
        const match = publishedPages.find((p) => p.slug === slug);
        if (match) {
          setActiveCustomPage(match);
          setActivePage('custom_page');
        }
      }
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, [publishedPages]);

  const effectiveDark = useMemo(() => {
    if (userTheme.enabled) {
      return userTheme.mode === 'dark';
    }
    if (appSettings.surfaceTheme === 'light') return false;
    if (
      appSettings.surfaceTheme === 'oled_black' ||
      appSettings.surfaceTheme === 'midnight' ||
      appSettings.surfaceTheme === 'slate_dark'
    ) {
      return true;
    }
    return isDark;
  }, [userTheme.enabled, userTheme.mode, appSettings.surfaceTheme, isDark]);

  const toggleLightDarkTheme = useCallback(() => {
    const nextDark = !effectiveDark;
    setIsDark(nextDark);
    if (userTheme.enabled) {
      const nextCfg: UserThemeConfig = {
        ...userTheme,
        mode: nextDark ? 'dark' : 'light',
        surfaceId:
          nextDark && (userTheme.surfaceId === 'nordic_frost' || userTheme.surfaceId === 'warm_parchment')
            ? 'oled_black'
            : !nextDark && userTheme.surfaceId !== 'nordic_frost' && userTheme.surfaceId !== 'warm_parchment'
              ? 'nordic_frost'
              : userTheme.surfaceId,
      };
      setUserTheme(nextCfg);
      saveUserThemeConfig(nextCfg);
    }
  }, [effectiveDark, userTheme]);

  const rawLiveBrand = (appSettings.brandName || 'Solvee').trim();
  const liveBrandName =
    rawLiveBrand && !/^bullscope$/i.test(rawLiveBrand) ? rawLiveBrand : 'Solvee';
  const siteSeoCfg = useMemo(() => resolveSiteSeo(appSettings), [appSettings]);
  const siteNavCfg = useMemo(() => resolveSiteNav(appSettings), [appSettings]);
  const siteFeaturesCfg = useMemo(() => resolveSiteFeatures(appSettings), [appSettings]);
  const siteDesignCfg = useMemo(() => resolveSiteDesign(appSettings), [appSettings]);
  const canAccessLiveTrading = useMemo(
    () => hasLiveTradingAccess(user, isAdmin, siteFeaturesCfg),
    [user, isAdmin, siteFeaturesCfg],
  );
  const canAccessLiveBot = useMemo(
    () => hasLiveBotAccess(user, isAdmin, siteFeaturesCfg),
    [user, isAdmin, siteFeaturesCfg],
  );
  const canAccessBinanceBot = useMemo(
    () => hasBinanceBotAccess(user, isAdmin, siteFeaturesCfg),
    [user, isAdmin, siteFeaturesCfg],
  );

  useEffect(() => {
    if (!canAccessLiveTrading && liveTradingMode !== 'demo') {
      setLiveTradingMode('demo');
    }
  }, [canAccessLiveTrading, liveTradingMode]);

  useEffect(() => {
    const titleText =
      siteSeoCfg.title?.trim() || `${liveBrandName} — Analisa Pasar & Terminal Trading Real`;
    document.title = titleText;

    const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
      if (!content) return;
      let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    upsertMeta('name', 'description', siteSeoCfg.description?.trim() || '');
    upsertMeta('name', 'keywords', siteSeoCfg.keywords?.trim() || '');
    upsertMeta('property', 'og:title', siteSeoCfg.ogTitle?.trim() || titleText);
    upsertMeta(
      'property',
      'og:description',
      siteSeoCfg.ogDescription?.trim() || siteSeoCfg.description?.trim() || '',
    );
  }, [liveBrandName, siteSeoCfg]);

  useEffect(() => {
    const root = document.documentElement;
    if (effectiveDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, effectiveDark ? 'dark' : 'light');
    } catch {
      // Ignore storage failures
    }
  }, [effectiveDark]);

  useEffect(() => {
    const ACCENT_PALETTE: Record<
      string,
      { main: string; hover: string; textDark: string; softBg: string; softBorder: string }
    > = {
      emerald: {
        main: '#059669',
        hover: '#047857',
        textDark: '#34d399',
        softBg: 'rgba(16, 185, 129, 0.12)',
        softBorder: 'rgba(16, 185, 129, 0.35)',
      },
      indigo: {
        main: '#4f46e5',
        hover: '#4338ca',
        textDark: '#818cf8',
        softBg: 'rgba(99, 102, 241, 0.14)',
        softBorder: 'rgba(99, 102, 241, 0.4)',
      },
      violet: {
        main: '#7c3aed',
        hover: '#6d28d9',
        textDark: '#a78bfa',
        softBg: 'rgba(139, 92, 246, 0.14)',
        softBorder: 'rgba(139, 92, 246, 0.4)',
      },
      amber: {
        main: '#d97706',
        hover: '#b45309',
        textDark: '#fbbf24',
        softBg: 'rgba(245, 158, 11, 0.14)',
        softBorder: 'rgba(245, 158, 11, 0.4)',
      },
      rose: {
        main: '#e11d48',
        hover: '#be123c',
        textDark: '#fb7185',
        softBg: 'rgba(244, 63, 94, 0.14)',
        softBorder: 'rgba(244, 63, 94, 0.4)',
      },
      cyan: {
        main: '#0891b2',
        hover: '#0e7490',
        textDark: '#22d3ee',
        softBg: 'rgba(6, 182, 212, 0.14)',
        softBorder: 'rgba(6, 182, 212, 0.4)',
      },
      blue: {
        main: '#2563eb',
        hover: '#1d4ed8',
        textDark: '#60a5fa',
        softBg: 'rgba(59, 130, 246, 0.14)',
        softBorder: 'rgba(59, 130, 246, 0.4)',
      },
    };

    const accentKey = appSettings.accentColor || 'emerald';
    const pal = ACCENT_PALETTE[accentKey] || ACCENT_PALETTE.emerald;
    const themeChunks: string[] = [
      `:root { --bs-accent: ${pal.main}; --bs-accent-hover: ${pal.hover}; }`,
    ];

    if (accentKey !== 'emerald') {
      themeChunks.push(`
        .bullscope-shell .bg-emerald-600 { background-color: ${pal.main} !important; }
        .bullscope-shell .hover\\:bg-emerald-700:hover { background-color: ${pal.hover} !important; }
        .bullscope-shell .border-emerald-600 { border-color: ${pal.main} !important; }
        .bullscope-shell .text-emerald-600,
        .bullscope-shell .dark\\:text-emerald-400 { color: ${pal.textDark} !important; }
        .bullscope-shell .text-emerald-500 { color: ${pal.main} !important; }
        .bullscope-shell .bg-emerald-50,
        .bullscope-shell .dark\\:bg-emerald-950\\/40 { background-color: ${pal.softBg} !important; }
        .bullscope-shell .border-emerald-200,
        .bullscope-shell .dark\\:border-emerald-900\\/60 { border-color: ${pal.softBorder} !important; }
      `);
    }

    if (appSettings.surfaceTheme === 'oled_black') {
      themeChunks.push(`
        .bullscope-shell { background-color: #000000 !important; }
        .bullscope-shell aside,
        .bullscope-shell header { background-color: #050507 !important; border-color: #18181b !important; }
        .bullscope-shell .dark\\:bg-slate-900,
        .bullscope-shell .dark\\:bg-slate-950 { background-color: #08080c !important; }
        .bullscope-shell .dark\\:border-slate-800 { border-color: #1e1e26 !important; }
      `);
    } else if (appSettings.surfaceTheme === 'midnight') {
      themeChunks.push(`
        .bullscope-shell { background-color: #030712 !important; }
        .bullscope-shell aside,
        .bullscope-shell header { background-color: #080f21 !important; border-color: #172544 !important; }
        .bullscope-shell .dark\\:bg-slate-900 { background-color: #0b1428 !important; }
        .bullscope-shell .dark\\:bg-slate-950 { background-color: #050a18 !important; }
        .bullscope-shell .dark\\:border-slate-800 { border-color: #1a2847 !important; }
      `);
    }

    if (siteDesignCfg.fontFamily === 'mono') {
      themeChunks.push(`.bullscope-shell { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }`);
    } else if (siteDesignCfg.fontFamily === 'serif') {
      themeChunks.push(`.bullscope-shell { font-family: Georgia, Cambria, "Times New Roman", serif; }`);
    } else if (siteDesignCfg.fontFamily === 'inter') {
      themeChunks.push(`.bullscope-shell { font-family: "Inter", system-ui, -apple-system, sans-serif; }`);
    }

    if (siteDesignCfg.cardRadius === 'sharp') {
      themeChunks.push(`.bullscope-shell .rounded-2xl, .bullscope-shell .rounded-xl { border-radius: 0.25rem !important; }`);
    } else if (siteDesignCfg.cardRadius === 'pill') {
      themeChunks.push(`.bullscope-shell .rounded-2xl { border-radius: 1.5rem !important; } .bullscope-shell .rounded-xl { border-radius: 1.15rem !important; }`);
    }

    if (siteDesignCfg.uiDensity === 'compact') {
      themeChunks.push(`.bullscope-shell main { padding: 0.75rem !important; gap: 0.75rem !important; }`);
    } else if (siteDesignCfg.uiDensity === 'spacious') {
      themeChunks.push(`.bullscope-shell main { padding: 2rem !important; gap: 2rem !important; }`);
    }

    const fontScale = typeof siteDesignCfg.fontScale === 'number' && siteDesignCfg.fontScale > 0
      ? siteDesignCfg.fontScale
      : 1;
    themeChunks.push(`
      :root { --solvee-font-scale: ${fontScale}; }
      .bullscope-shell { font-size: calc(1rem * var(--solvee-font-scale)); }
      .bullscope-shell .text-\\[10px\\] { font-size: calc(10px * var(--solvee-font-scale)); }
      .bullscope-shell .text-\\[11px\\] { font-size: calc(11px * var(--solvee-font-scale)); }
      .bullscope-shell .text-\\[12px\\] { font-size: calc(12px * var(--solvee-font-scale)); }
    `);

    if (siteDesignCfg.sidebarStyle === 'elevated') {
      themeChunks.push(`.bullscope-shell aside { box-shadow: 4px 0 24px -12px rgba(15, 23, 42, 0.25); }`);
    }

    let themeEl = document.getElementById('bullscope-copilot-theme') as HTMLStyleElement | null;
    if (!themeEl) {
      themeEl = document.createElement('style');
      themeEl.id = 'bullscope-copilot-theme';
      document.head.appendChild(themeEl);
    }
    themeEl.textContent = themeChunks.join('\n');

    const safeCustomCss = (appSettings.customCss || '')
      .replace(/<\/?style[^>]*>/gi, '')
      .replace(/@import[^;]*;?/gi, '')
      .replace(/expression\s*\(/gi, '')
      .replace(/javascript\s*:/gi, '')
      .replace(/vbscript\s*:/gi, '')
      .replace(/behavior\s*:/gi, '')
      .trim()
      .slice(0, 4000);

    let customEl = document.getElementById('bullscope-copilot-custom-css') as HTMLStyleElement | null;
    if (!customEl) {
      customEl = document.createElement('style');
      customEl.id = 'bullscope-copilot-custom-css';
      document.head.appendChild(customEl);
    }
    customEl.textContent = safeCustomCss;
  }, [appSettings.accentColor, appSettings.surfaceTheme, appSettings.customCss, siteDesignCfg]);

  // Inject User Theme Studio CSS Layer (#solvee-user-theme-studio)
  useEffect(() => {
    let styleEl = document.getElementById('bullscope-user-theme-studio') as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'bullscope-user-theme-studio';
      document.head.appendChild(styleEl);
    }

    if (!userTheme.enabled) {
      styleEl.textContent = '';
      return;
    }

    const hexToRgb = (hex: string) => {
      const clean = hex.replace('#', '');
      const full =
        clean.length === 3
          ? clean
              .split('')
              .map((c) => c + c)
              .join('')
          : clean.padEnd(6, '0').slice(0, 6);
      const num = parseInt(full, 16);
      return {
        r: (num >> 16) & 255,
        g: (num >> 8) & 255,
        b: num & 255,
      };
    };

    const acc = hexToRgb(userTheme.accentHex || '#10b981');
    const sec = hexToRgb(userTheme.secondaryHex || '#06b6d4');
    const accRgb = `${acc.r}, ${acc.g}, ${acc.b}`;
    const secRgb = `${sec.r}, ${sec.g}, ${sec.b}`;
    const hoverHex = `rgb(${Math.max(0, acc.r - 22)}, ${Math.max(0, acc.g - 22)}, ${Math.max(0, acc.b - 22)})`;

    const SURFACE_PALETTE: Record<
      string,
      { shell: string; chrome: string; card: string; recessed: string; border: string }
    > = {
      oled_black: { shell: '#000000', chrome: '#060608', card: '#0b0b0f', recessed: '#040406', border: '#1d1d24' },
      midnight_navy: { shell: '#030816', chrome: '#071024', card: '#0c1730', recessed: '#050c1d', border: '#1a2c50' },
      obsidian_violet: { shell: '#090412', chrome: '#100820', card: '#160d2a', recessed: '#0b0616', border: '#2a1a4a' },
      carbon_forest: { shell: '#020f0b', chrome: '#061812', card: '#09221a', recessed: '#04120d', border: '#153a2e' },
      espresso_gold: { shell: '#080604', chrome: '#110d08', card: '#16110b', recessed: '#0b0805', border: '#2b2216' },
      nordic_frost: { shell: '#eef3f9', chrome: '#f8fafc', card: '#ffffff', recessed: '#e6edf6', border: '#cbd5e1' },
      warm_parchment: { shell: '#f6f2e8', chrome: '#fbf9f3', card: '#fffdf9', recessed: '#efe9da', border: '#dfd6c2' },
    };

    const chunks: string[] = [
      `:root {
        --bs-accent: ${userTheme.accentHex};
        --bs-accent-hover: ${hoverHex};
        --bs-secondary: ${userTheme.secondaryHex};
      }`,
      `.bullscope-shell .bg-emerald-600 { background-color: ${userTheme.accentHex} !important; }
       .bullscope-shell .hover\\:bg-emerald-700:hover { background-color: ${hoverHex} !important; }
       .bullscope-shell .border-emerald-600 { border-color: ${userTheme.accentHex} !important; }
       .bullscope-shell .border-emerald-500 { border-color: ${userTheme.accentHex} !important; }
       .bullscope-shell .text-emerald-600,
       .bullscope-shell .text-emerald-500,
       .bullscope-shell .dark\\:text-emerald-400 { color: ${userTheme.accentHex} !important; }
       .bullscope-shell .text-emerald-700 { color: ${userTheme.mode === 'dark' ? userTheme.secondaryHex : userTheme.accentHex} !important; }
       .bullscope-shell .bg-emerald-50,
       .bullscope-shell .dark\\:bg-emerald-950\\/40,
       .bullscope-shell .dark\\:bg-emerald-950\\/30,
       .bullscope-shell .dark\\:bg-emerald-950\\/20 { background-color: rgba(${accRgb}, 0.13) !important; }
       .bullscope-shell .border-emerald-200,
       .bullscope-shell .dark\\:border-emerald-900\\/60,
       .bullscope-shell .border-emerald-500\\/40 { border-color: rgba(${accRgb}, 0.36) !important; }
      `,
    ];

    const surf = SURFACE_PALETTE[userTheme.surfaceId];
    if (surf) {
      if (userTheme.mode === 'dark') {
        chunks.push(`
          .bullscope-shell { background-color: ${surf.shell} !important; }
          .bullscope-shell aside,
          .bullscope-shell header { background-color: ${surf.chrome} !important; border-color: ${surf.border} !important; }
          .bullscope-shell .dark\\:bg-slate-900 { background-color: ${surf.card} !important; }
          .bullscope-shell .dark\\:bg-slate-950,
          .bullscope-shell .dark\\:bg-slate-950\\/60 { background-color: ${surf.recessed} !important; }
          .bullscope-shell .dark\\:border-slate-800 { border-color: ${surf.border} !important; }
        `);
      } else {
        chunks.push(`
          .bullscope-shell { background-color: ${surf.shell} !important; }
          .bullscope-shell aside,
          .bullscope-shell header { background-color: ${surf.chrome} !important; border-color: ${surf.border} !important; }
          .bullscope-shell .bg-white { background-color: ${surf.card} !important; }
          .bullscope-shell .bg-slate-50 { background-color: ${surf.recessed} !important; }
          .bullscope-shell .border-slate-200 { border-color: ${surf.border} !important; }
        `);
      }
    }

    if (userTheme.backdrop === 'quant_grid') {
      chunks.push(`
        .bullscope-shell {
          background-image:
            linear-gradient(to right, rgba(${accRgb}, 0.06) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(${accRgb}, 0.06) 1px, transparent 1px) !important;
          background-size: 28px 28px !important;
          background-attachment: fixed !important;
        }
      `);
    } else if (userTheme.backdrop === 'radar_dots') {
      chunks.push(`
        .bullscope-shell {
          background-image: radial-gradient(rgba(${accRgb}, 0.16) 1px, transparent 1px) !important;
          background-size: 20px 20px !important;
          background-attachment: fixed !important;
        }
      `);
    } else if (userTheme.backdrop === 'aurora_glow') {
      chunks.push(`
        .bullscope-shell {
          background-image:
            radial-gradient(circle at 82% 12%, rgba(${accRgb}, 0.16), transparent 42%),
            radial-gradient(circle at 14% 88%, rgba(${secRgb}, 0.13), transparent 45%) !important;
          background-attachment: fixed !important;
        }
      `);
    }

    if (userTheme.radius === 'sharp') {
      chunks.push(`
        .bullscope-shell .rounded-xl { border-radius: 6px !important; }
        .bullscope-shell .rounded-lg { border-radius: 4px !important; }
      `);
    } else if (userTheme.radius === 'pill') {
      chunks.push(`
        .bullscope-shell .rounded-xl { border-radius: 18px !important; }
        .bullscope-shell .rounded-lg { border-radius: 12px !important; }
      `);
    }

    if (userTheme.glassCards) {
      chunks.push(`
        .bullscope-shell main section.rounded-xl {
          box-shadow: 0 0 0 1px rgba(${accRgb}, 0.12), 0 8px 30px -12px rgba(${accRgb}, 0.18) !important;
          backdrop-filter: blur(8px);
        }
      `);
    }

    styleEl.textContent = chunks.join('\n');
  }, [userTheme]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);

      if (!nextUser) {
        setIsAdmin(false);
        setUserProfile(null);
        setSavedPlans([]);
        setSavedBusinesses([]);
        setSelectedSavedBusinessRecord(null);
        setScanResult(null);
        setSelectedAsset(null);
        setActivePaymentMethods([]);
        setAuthReady(true);
        return;
      }

      try {
        setIsLoadingSavedBusinesses(true);
        const [profile, plans, businessRecords, adminStatus, methods, latestSettings] = await Promise.all([
          getOrCreateUserProfile(nextUser),
          listUserSavedPlans(nextUser.uid),
          listUserBusinessAnalyses(nextUser.uid).catch(() => []),
          checkIsUserAdmin(nextUser),
          listActivePaymentMethods().catch(() => []),
          getGlobalAppSettings(),
        ]);
        setUserProfile(profile);
        setSavedPlans(plans);
        setSavedBusinesses(businessRecords);
        setIsLoadingSavedBusinesses(false);
        setIsAdmin(adminStatus);
        setActivePaymentMethods(methods);
        setAppSettings(latestSettings);

        const savedPrefs = loadUserTradingPreferences(nextUser.uid);
        setTimeframe(savedPrefs.defaultTimeframe);
        setTradeParams((prev) => ({
          ...prev,
          currency: savedPrefs.defaultCurrency,
          capital:
            savedPrefs.defaultCurrency === 'IDR'
              ? Math.max(100000, Math.round(savedPrefs.defaultCapitalUsd * 16200))
              : savedPrefs.defaultCapitalUsd,
          leverage: savedPrefs.defaultLeverage,
          marginMode: savedPrefs.defaultMarginMode,
          riskPercent: savedPrefs.defaultRiskPercent,
          feePercent: savedPrefs.defaultFeePercent,
          timeframe: savedPrefs.defaultTimeframe,
        }));

        if (adminStatus) {
          try {
            const [token, members] = await Promise.all([
              nextUser.getIdToken(),
              adminListMembers().catch(() => []),
            ]);
            await fetch('/api/admin/sync-settings', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                ...latestSettings,
                binanceBotAllowedUsers: latestSettings.siteFeatures?.binanceBotAllowedUsers || [],
                adminEmails: members.map((m) => m.email),
              }),
            });
          } catch {
            // Non-blocking runtime sync
          }
        }
      } catch (err) {
        setIsLoadingSavedBusinesses(false);
        setAuthError(
          err instanceof Error ? err.message : 'Gagal memuat profil akun dari server.',
        );
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  // Auto-confirm Stripe Checkout or Midtrans Snap return query params
  useEffect(() => {
    if (!authReady || !user || !userProfile) return;
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('stripe_session_id');
    const midtransOrderId = params.get('midtrans_order_id');
    if (!sessionId && !midtransOrderId) return;

    let cancelled = false;
    (async () => {
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/billing/confirm-payment', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(
            midtransOrderId ? { midtransOrderId } : { sessionId },
          ),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Gagal memverifikasi pembayaran.');
        }
        if (!cancelled) {
          const updated = await activateUserProTier(user.uid, userProfile, data);
          setUserProfile(updated);
        }
      } catch (err) {
        if (!cancelled) {
          setScanError(
            err instanceof Error ? err.message : 'Gagal memverifikasi pembayaran.',
          );
        }
      } finally {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user, userProfile]);

  const handleSignIn = useCallback(async () => {
    setIsAuthBusy(true);
    setAuthError(null);
    setScanError(null);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan akun Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setIsAuthBusy(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setIsAuthBusy(true);
    try {
      await signOutAccount();
    } finally {
      setIsAuthBusy(false);
    }
  }, []);

  const syncCalculatorWithAsset = useCallback(
    (asset: BullishAssetPick, activeTf: string) => {
      setSelectedAsset(asset);
      const isShort =
        asset.direction === 'short' ||
        (asset.takeProfit2 > 0 && asset.entryPrice > 0 && asset.takeProfit2 < asset.entryPrice);
      setTradeParams((prev) => {
        let nextCapital = prev.capital;
        if (prev.currency !== asset.currency) {
          nextCapital =
            asset.currency === 'IDR'
              ? Math.round(prev.capital * 16000)
              : Number((prev.capital / 16000).toFixed(2));
        }

        return {
          ...prev,
          symbol: asset.symbol,
          assetName: asset.name,
          timeframe: activeTf,
          currency: asset.currency,
          side: isShort ? 'SHORT' : 'LONG',
          capital: nextCapital > 0 ? nextCapital : asset.currency === 'IDR' ? 15000000 : 1000,
          entryPrice: asset.entryPrice,
          takeProfitPrice: asset.takeProfit2,
          stopLossPrice: asset.stopLoss,
        };
      });
    },
    [],
  );

  const isProActive = useMemo(() => {
    if (!userProfile || userProfile.planTier !== 'pro') return false;
    if (!userProfile.proExpiresAt) return true;
    return new Date(userProfile.proExpiresAt).getTime() > Date.now();
  }, [userProfile]);

  const remainingFreeScans = useMemo(() => {
    if (!userProfile) return freeDailyLimit;
    if (isProActive) return Infinity;
    return Math.max(0, freeDailyLimit - userProfile.dailyScanCount);
  }, [userProfile, isProActive, freeDailyLimit]);

  const remainingFreeRefreshes = useMemo(() => {
    if (!userProfile) return FREE_DAILY_REFRESH_LIMIT;
    if (isProActive || isAdmin) return Infinity;
    return Math.max(0, FREE_DAILY_REFRESH_LIMIT - (userProfile.dailyRefreshCount ?? 0));
  }, [userProfile, isProActive, isAdmin]);

  const remainingGuestScans = useMemo(
    () => Math.max(0, GUEST_SCAN_LIMIT - guestScanCount),
    [guestScanCount],
  );

  const requestManualRefresh = useCallback(
    async (isManual: boolean): Promise<Record<string, string> | null> => {
      if (!isManual) return {};
      if (!user) return {};

      const isUnlimited = isProActive || isAdmin;
      if (!isUnlimited && userProfile && (userProfile.dailyRefreshCount ?? 0) >= FREE_DAILY_REFRESH_LIMIT) {
        setProModalReason(
          `Kuota segarkan data gratis harian Anda (${FREE_DAILY_REFRESH_LIMIT}x/hari) telah habis. Upgrade ke Paket Pro untuk menyegarkan data tanpa batas.`,
        );
        setIsProModalOpen(true);
        return null;
      }

      try {
        const token = await user.getIdToken();
        const currentCount = userProfile?.dailyRefreshCount ?? 0;
        const headers: Record<string, string> = {
          Authorization: `Bearer ${token}`,
          'X-Manual-Refresh': '1',
          'X-Client-Refresh-Count': String(currentCount),
        };
        if (isProActive && userProfile?.proReceipt) {
          headers['X-Pro-Receipt'] = userProfile.proReceipt;
        }

        // Only increment counter on Firestore for Free non-admin users so Admins/Pro remain unlimited
        if (!isUnlimited && userProfile) {
          try {
            const updated = await incrementUserDailyRefresh(user.uid, userProfile);
            setUserProfile(updated);
          } catch {
            // Fall back cleanly if client write transiently fails; server still enforces header count
          }
        }
        return headers;
      } catch {
        return {};
      }
    },
    [user, userProfile, isProActive, isAdmin],
  );

  const runBullishScan = useCallback(
    async (
      targetAssetClass: AssetClassFilter = assetClass,
      targetTimeframe: string = timeframe,
      targetFocus: string = focusQuery,
      targetRisk: string = riskStyle,
      forceRefresh: boolean = false,
      targetDirection: 'long' | 'short' = scanDirection,
    ) => {
      if (!user && guestScanCount >= GUEST_SCAN_LIMIT) {
        setScanError(
          `Kuota pemindaian tanpa login maksimal ${GUEST_SCAN_LIMIT}x telah habis. Silakan masuk dengan akun Google untuk melanjutkan pemindaian pasar.`,
        );
        return;
      }

      if (user && userProfile && !isProActive && !isAdmin && userProfile.dailyScanCount >= freeDailyLimit) {
        setProModalReason(
          `Kuota pemindaian gratis harian Anda (${freeDailyLimit}x/hari) telah habis. Upgrade ke Paket Pro untuk akses tanpa batas.`,
        );
        setIsProModalOpen(true);
        return;
      }

      setIsScanning(true);
      setScanError(null);
      setCustomSources([]);

      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (user) {
          const token = await user.getIdToken();
          headers.Authorization = `Bearer ${token}`;
          if (isProActive && userProfile?.proReceipt) {
            headers['X-Pro-Receipt'] = userProfile.proReceipt;
          }
        }

        const res = await fetch('/api/scan-bullish', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            direction: targetDirection,
            assetClass: targetAssetClass,
            timeframe: targetTimeframe,
            focusQuery: targetFocus,
            riskStyle: targetRisk,
            forceRefresh,
            clientScanCount: user ? (userProfile?.dailyScanCount ?? 0) : guestScanCount,
            lang: language,
          }),
        });
        const data = await res.json();
        if (res.status === 401 && data.code === 'GUEST_SCAN_LIMIT_REACHED') {
          setGuestScanCount(GUEST_SCAN_LIMIT);
          saveGuestScanCount(GUEST_SCAN_LIMIT);
          setScanError(
            data.error ||
              `Kuota pemindaian tanpa login maksimal ${GUEST_SCAN_LIMIT}x telah habis. Silakan masuk dengan akun Google.`,
          );
          return;
        }
        if (res.status === 402 || data.code === 'QUOTA_LIMIT_REACHED') {
          setProModalReason(
            data.error ||
              `Batas pemindaian harian Anda (${freeDailyLimit}x/hari) telah tercapai.`,
          );
          setIsProModalOpen(true);
          return;
        }
        if (!res.ok) {
          throw new Error(data.error || 'Gagal memindai peluang pasar.');
        }

        const typedResult = data as BullishScanResult;
        setScanResult(typedResult);
        setScanDirection(typedResult.direction || targetDirection);
        if (typedResult.assets.length > 0) {
          syncCalculatorWithAsset(typedResult.assets[0], typedResult.timeframe);
        }

        if (!user) {
          const nextGuestCount = Math.min(
            GUEST_SCAN_LIMIT,
            Math.max(guestScanCount + 1, Number(data?.usageInfo?.usedToday || 0)),
          );
          setGuestScanCount(nextGuestCount);
          saveGuestScanCount(nextGuestCount);
        } else if (userProfile) {
          const updatedProfile = await incrementUserDailyScan(user.uid, userProfile);
          setUserProfile(updatedProfile);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gagal terhubung ke server.';
        setScanError(message);
      } finally {
        setIsScanning(false);
      }
    },
    [
      assetClass,
      timeframe,
      focusQuery,
      riskStyle,
      scanDirection,
      user,
      userProfile,
      isProActive,
      isAdmin,
      freeDailyLimit,
      guestScanCount,
      language,
      syncCalculatorWithAsset,
    ],
  );

  const handleSelectDirection = (nextDir: 'long' | 'short') => {
    setScanDirection(nextDir);
    if ((user || guestScanCount < GUEST_SCAN_LIMIT) && scanResult) {
      void runBullishScan(assetClass, timeframe, focusQuery, riskStyle, false, nextDir);
    }
  };

  const handleSelectTimeframe = (tf: string) => {
    setTimeframe(tf);
    setCustomTimeframe('');
    if ((user || guestScanCount < GUEST_SCAN_LIMIT) && scanResult) {
      void runBullishScan(assetClass, tf, focusQuery, riskStyle, false, scanDirection);
    }
  };

  const handleApplyCustomTimeframe = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customTimeframe.trim().toUpperCase();
    if (!cleaned) return;
    setTimeframe(cleaned);
    if ((user || guestScanCount < GUEST_SCAN_LIMIT) && scanResult) {
      void runBullishScan(assetClass, cleaned, focusQuery, riskStyle, false, scanDirection);
    }
  };

  const handleSelectAssetClass = (nextClass: AssetClassFilter) => {
    setAssetClass(nextClass);
    if ((user || guestScanCount < GUEST_SCAN_LIMIT) && scanResult) {
      void runBullishScan(nextClass, timeframe, focusQuery, riskStyle, false, scanDirection);
    }
  };

  const handleLookupCustomAsset = async (symbol: string) => {
    if (!user && guestScanCount >= GUEST_SCAN_LIMIT) {
      setScanError(
        `Kuota pemindaian tanpa login maksimal ${GUEST_SCAN_LIMIT}x telah habis. Silakan masuk dengan akun Google untuk menganalisa aset lebih lanjut.`,
      );
      return;
    }

    if (user && userProfile && !isProActive && !isAdmin && userProfile.dailyScanCount >= freeDailyLimit) {
      setProModalReason(
        `Kuota pemindaian gratis harian Anda (${freeDailyLimit}x/hari) telah habis. Upgrade ke Paket Pro untuk akses tanpa batas.`,
      );
      setIsProModalOpen(true);
      return;
    }

    setIsLookingUpCustom(true);
    setScanError(null);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (user) {
        const token = await user.getIdToken();
        headers.Authorization = `Bearer ${token}`;
        if (isProActive && userProfile?.proReceipt) {
          headers['X-Pro-Receipt'] = userProfile.proReceipt;
        }
      }

      const res = await fetch('/api/analyze-custom-asset', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          symbol,
          timeframe,
          direction: scanDirection,
          clientScanCount: user ? (userProfile?.dailyScanCount ?? 0) : guestScanCount,
          lang: language,
        }),
      });
      const data = await res.json();
      if (res.status === 401 && data.code === 'GUEST_SCAN_LIMIT_REACHED') {
        setGuestScanCount(GUEST_SCAN_LIMIT);
        saveGuestScanCount(GUEST_SCAN_LIMIT);
        setScanError(
          data.error ||
            `Kuota pemindaian tanpa login maksimal ${GUEST_SCAN_LIMIT}x telah habis. Silakan masuk dengan akun Google.`,
        );
        return;
      }
      if (res.status === 402 || data.code === 'QUOTA_LIMIT_REACHED') {
        setProModalReason(
          data.error ||
            `Batas pemindaian harian Anda (${freeDailyLimit}x/hari) telah tercapai.`,
        );
        setIsProModalOpen(true);
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menganalisa aset tersebut.');
      }
      const picked = data.asset as BullishAssetPick;
      setCustomSources(Array.isArray(data.sources) ? data.sources : []);
      syncCalculatorWithAsset(picked, timeframe);

      if (!user) {
        const nextGuestCount = Math.min(
          GUEST_SCAN_LIMIT,
          Math.max(guestScanCount + 1, Number(data?.usageInfo?.usedToday || 0)),
        );
        setGuestScanCount(nextGuestCount);
        saveGuestScanCount(nextGuestCount);
      } else if (userProfile) {
        const updatedProfile = await incrementUserDailyScan(user.uid, userProfile);
        setUserProfile(updatedProfile);
      }
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Gagal menganalisa aset kustom.');
    } finally {
      setIsLookingUpCustom(false);
    }
  };

  const handleChangeParams = (next: Partial<TradeParameters>) => {
    setTradeParams((prev) => {
      let nextCapital = next.capital ?? prev.capital;
      if (next.currency && next.currency !== prev.currency && next.capital === undefined) {
        nextCapital =
          next.currency === 'IDR'
            ? Math.round(prev.capital * 16000)
            : Number((prev.capital / 16000).toFixed(2));
      }
      return {
        ...prev,
        ...next,
        capital: nextCapital,
      };
    });
  };

  const metrics = useMemo(() => computeTradeMetrics(tradeParams), [tradeParams]);
  const effectiveTp = useMemo(() => computeEffectiveTakeProfit(tradeParams), [tradeParams]);

  const handleSavePlan = async () => {
    if (!metrics.isValidSetup) return;
    if (!user) {
      void handleSignIn();
      return;
    }

    const draftPlan: SavedTradePlan = {
      id: `plan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      status: 'Menunggu Entry',
      patternName: selectedAsset?.patternName || 'Setup Kustom',
      params: {
        ...tradeParams,
        takeProfitPrice: effectiveTp,
      },
      metrics,
    };

    try {
      const saved = await saveUserTradePlan(user.uid, draftPlan);
      setSavedPlans((prev) => [saved, ...prev]);
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : 'Gagal menyimpan rencana trade ke database.',
      );
    }
  };

  const handleLoadPlan = (plan: SavedTradePlan) => {
    setTradeParams(plan.params);
  };

  const handleExecutePlanInDemo = (plan: SavedTradePlan) => {
    const tp = computeEffectiveTakeProfit(plan.params);
    const side =
      plan.params.side || (tp > 0 && plan.params.entryPrice > 0 && tp < plan.params.entryPrice ? 'SHORT' : 'LONG');
    setDemoLaunchTarget({
      symbol: plan.params.symbol,
      timeframe: plan.params.timeframe,
      setup: {
        side,
        entryPrice: plan.params.entryPrice,
        takeProfitPrice: tp,
        stopLossPrice: plan.params.stopLossPrice,
      },
    });
    setActivePage('demo');
    window.location.hash = '#real';
  };

  const handleUpdatePlanStatus = async (id: string, status: SavedTradeStatus) => {
    if (!user) return;
    setSavedPlans((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)));
    await updateUserPlanStatus(user.uid, id, status);
  };

  const handleDeletePlan = async (id: string) => {
    if (!user) return;
    setSavedPlans((prev) => prev.filter((p) => p.id !== id));
    await deleteUserTradePlan(user.uid, id);
  };

  const summaryStats = useMemo(() => {
    const list = scanResult?.assets || [];
    if (list.length === 0) {
      return { avgRr: 0, avgUpside: 0, isShort: scanDirection === 'short' };
    }
    const isShortScan = (scanResult?.direction || scanDirection) === 'short';
    let rrTotal = 0;
    let upsideTotal = 0;
    for (const item of list) {
      const itemShort = item.direction === 'short' || item.takeProfit2 < item.entryPrice;
      const risk = itemShort
        ? Math.max(1e-9, item.stopLoss - item.entryPrice)
        : Math.max(1e-9, item.entryPrice - item.stopLoss);
      const reward = itemShort
        ? Math.max(0, item.entryPrice - item.takeProfit2)
        : Math.max(0, item.takeProfit2 - item.entryPrice);
      rrTotal += reward / risk;
      const movePct = itemShort
        ? ((item.entryPrice - item.takeProfit2) / item.entryPrice) * 100
        : ((item.takeProfit2 - item.entryPrice) / item.entryPrice) * 100;
      upsideTotal += movePct;
    }
    return {
      avgRr: rrTotal / list.length,
      avgUpside: upsideTotal / list.length,
      isShort: isShortScan,
    };
  }, [scanResult, scanDirection]);

  const fetchMarketNews = useCallback(
    async (category: NewsCategory = newsCategory, force = false, isManual = false) => {
      const manualHdrs = await requestManualRefresh(isManual);
      if (isManual && !manualHdrs) return;

      setIsLoadingNews(true);
      setNewsError(null);
      try {
        const res = await fetch(
          `/api/market-news?category=${encodeURIComponent(category)}${force ? '&refresh=1' : ''}`,
          { headers: manualHdrs || undefined },
        );
        const data = (await res.json()) as MarketNewsResponse & { error?: string; code?: string };
        if (res.status === 402 || data.code === 'REFRESH_QUOTA_REACHED') {
          setProModalReason(
            data.error ||
              `Kuota segarkan data gratis harian Anda (${FREE_DAILY_REFRESH_LIMIT}x/hari) telah habis. Upgrade ke Paket Pro untuk akses tanpa batas.`,
          );
          setIsProModalOpen(true);
          return;
        }
        if (!res.ok) {
          throw new Error(data.error || 'Gagal memuat berita pasar.');
        }
        setNewsItems(data.items || []);
        setNewsUpdatedAt(data.updatedAt || new Date().toISOString());
      } catch (err) {
        setNewsError(err instanceof Error ? err.message : 'Gagal memuat berita pasar.');
      } finally {
        setIsLoadingNews(false);
      }
    },
    [newsCategory, requestManualRefresh],
  );

  const openNewsPage = () => {
    setActivePage('news');
    window.history.replaceState({}, document.title, '/#insider-trading');
    if (user) {
      void fetchMarketNews(newsCategory, true, false);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openMarketNewsPage = () => {
    setActivePage('market-news');
    window.history.replaceState({}, document.title, '/#berita-pasar');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Auto-refresh news only when authenticated user visits Insider & News page
  useEffect(() => {
    if (activePage === 'news' && authReady && user) {
      void fetchMarketNews(newsCategory, true, false);
    }
  }, [activePage, authReady, user, fetchMarketNews, newsCategory]);

  // Auto-refresh 50 assets scanner when user reloads on dashboard
  const hasTriggeredInitialScanRef = useRef(false);
  useEffect(() => {
    if (
      activePage === 'dashboard' &&
      authReady &&
      user &&
      !scanResult &&
      !isScanning &&
      !scanError &&
      !hasTriggeredInitialScanRef.current
    ) {
      if (isProActive || (userProfile && userProfile.dailyScanCount < freeDailyLimit)) {
        hasTriggeredInitialScanRef.current = true;
        void runBullishScan(assetClass, timeframe, focusQuery, riskStyle, true, scanDirection);
      }
    }
  }, [
    activePage,
    authReady,
    user,
    scanResult,
    isScanning,
    scanError,
    isProActive,
    userProfile,
    freeDailyLimit,
    runBullishScan,
    assetClass,
    timeframe,
    focusQuery,
    riskStyle,
    scanDirection,
  ]);

  const openLandingPage = () => {
    setActivePage('landing');
    window.history.replaceState({}, document.title, '/#beranda');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openInfoPage = (slug: InfoPageSlug) => {
    setActiveInfoSlug(slug);
    setActivePage('info');
    window.history.replaceState({}, document.title, `/#info/${slug}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openDashboardSection = (sectionId: string) => {
    setActivePage('dashboard');
    window.history.replaceState({}, document.title, '/#pemindai');
    setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 40);
  };

  const openCustomPage = (page: CustomPageItem) => {
    setActiveCustomPage(page);
    setActivePage('custom_page');
    window.history.replaceState({}, document.title, `/#page/${page.slug}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAdminPanel = () => {
    setActivePage('admin');
    window.history.replaceState({}, document.title, '/#admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openDemoTrading = (mode: 'real' | 'demo' = 'real') => {
    setLiveTradingMode(mode);
    setActivePage('demo');
    window.history.replaceState({}, document.title, mode === 'demo' ? '/#demo' : '/#real');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCompetitionPage = () => {
    setActivePage('competition');
    window.history.replaceState({}, document.title, '/#lomba');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyCompetitionStrategy = useCallback((payload: CompetitionCopyPayload) => {
    setLiveTradingMode('demo');
    setDemoLaunchTarget({
      symbol: payload.symbol,
      timeframe: payload.timeframe,
      setup: {
        side: payload.side,
        entryPrice: payload.entryPrice,
        stopLossPrice: payload.stopLossPrice,
        takeProfitPrice: payload.takeProfitPrice,
        leverage: payload.leverage,
        capitalUsd: payload.capitalUsd,
        currency: payload.currency,
        riskPercent: payload.riskPercent,
        strategyName: payload.strategyName,
        authorName: payload.authorName,
        appliedNonce: Date.now(),
      },
    });
    setActivePage('demo');
    window.history.replaceState({}, document.title, '/#demo');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openLiveApplicationPage = () => {
    setActivePage('live-application');
    window.history.replaceState({}, document.title, '/#pengajuan-live');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openBotTrading = () => {
    setActivePage('bot');
    window.history.replaceState({}, document.title, '/#bot');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openMarketIntelPage = () => {
    setActivePage('intel');
    window.history.replaceState({}, document.title, '/#intel');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openMacroPage = () => {
    setActivePage('macro');
    window.history.replaceState({}, document.title, '/#makro');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCommunityPage = () => {
    setActivePage('community');
    window.history.replaceState({}, document.title, '/#komunitas');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openFinancialsPage = () => {
    setActivePage('financials');
    window.history.replaceState({}, document.title, '/#laporan');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openQuantTrading = () => {
    setActivePage('quant');
    window.history.replaceState({}, document.title, '/#quant');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAgentChatPage = () => {
    setActivePage('agents');
    window.history.replaceState({}, document.title, '/#agents');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openIndoCoderPage = () => {
    setActivePage('coder');
    window.history.replaceState({}, document.title, '/#koding');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openSpreadsheetPage = () => {
    setActivePage('spreadsheet');
    window.history.replaceState({}, document.title, '/#spreadsheet');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openBusinessAnalyzerPage = () => {
    setActivePage('business-analyzer');
    window.history.replaceState({}, document.title, '/#analisa-bisnis');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openSavedBusinessesPage = () => {
    setActivePage('saved-businesses');
    window.history.replaceState({}, document.title, '/#bisnis-tersimpan');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSavedBusinessInAnalyzer = useCallback((item: SavedBusinessAnalysis) => {
    setSelectedSavedBusinessRecord({ item, nonce: Date.now() });
    setActivePage('business-analyzer');
    window.history.replaceState({}, document.title, '/#analisa-bisnis');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleRefreshSavedBusinesses = useCallback(async () => {
    if (!user) return;
    setIsLoadingSavedBusinesses(true);
    try {
      const items = await listUserBusinessAnalyses(user.uid);
      setSavedBusinesses(items);
    } finally {
      setIsLoadingSavedBusinesses(false);
    }
  }, [user]);

  const openAirdropsPage = () => {
    setActivePage('airdrops');
    window.history.replaceState({}, document.title, '/#airdrops');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openIpoPage = () => {
    setActivePage('ipo');
    window.history.replaceState({}, document.title, '/#ipo');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openStudioPage = () => {
    setActivePage('studio');
    window.history.replaceState({}, document.title, '/#studio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openRiskProbPage = () => {
    setActivePage('risk-prob');
    window.history.replaceState({}, document.title, '/#probabilitas');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAcademyPage = () => {
    setActivePage('academy');
    window.history.replaceState({}, document.title, '/#academy');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openProfilePage = () => {
    setActivePage('profile');
    window.history.replaceState({}, document.title, '/#profil');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApplyThemePatchFromCoder = useCallback(
    (patch: IndoThemePatch) => {
      const radiusChoice =
        typeof patch.cardRadiusPx === 'number'
          ? patch.cardRadiusPx <= 6
            ? 'sharp'
            : patch.cardRadiusPx >= 18
              ? 'pill'
              : 'balanced'
          : userTheme.radius;
      const nextMode = patch.mode || userTheme.mode;
      const nextSurface =
        nextMode === 'light'
          ? userTheme.surfaceId === 'warm_parchment'
            ? 'warm_parchment'
            : 'nordic_frost'
          : userTheme.surfaceId === 'nordic_frost' || userTheme.surfaceId === 'warm_parchment'
            ? 'oled_black'
            : userTheme.surfaceId;
      handleUpdateUserTheme({
        ...userTheme,
        enabled: true,
        presetId: 'custom_indocode',
        mode: nextMode,
        surfaceId: nextSurface,
        accentHex: /^#[0-9a-fA-F]{6}$/.test(patch.accentHex || '')
          ? patch.accentHex!
          : userTheme.accentHex,
        secondaryHex: /^#[0-9a-fA-F]{6}$/.test(patch.secondaryHex || '')
          ? patch.secondaryHex!
          : userTheme.secondaryHex,
        radius: radiusChoice,
      });
    },
    [userTheme, handleUpdateUserTheme],
  );

  const handleNavigateFromCoder = useCallback((action: IndoNavigationAction) => {
    if (!action.page) return;
    if (action.page === 'demo') {
      if (action.ticker) {
        setDemoLaunchTarget({ symbol: action.ticker, timeframe: '4H', setup: null });
      }
      openDemoTrading('real');
    } else if (action.page === 'bot') {
      openBotTrading();
    } else if (action.page === 'quant') {
      openQuantTrading();
    } else if (action.page === 'intel') {
      openMarketIntelPage();
    } else if (action.page === 'financials') {
      openFinancialsPage();
    } else if (action.page === 'community') {
      openCommunityPage();
    } else if (action.page === 'news') {
      openNewsPage();
    } else if (action.page === 'agents') {
      openAgentChatPage();
    } else if (action.page === 'landing') {
      openLandingPage();
    } else if (action.page === 'dashboard') {
      openDashboardSection('pemindai-pasar');
    }
  }, []);

  const handleOpenDemoFromTicker = (ticker: string) => {
    setDemoLaunchTarget({
      symbol: ticker,
      timeframe: '4H',
      setup: null,
    });
    setActivePage('demo');
    window.history.replaceState({}, document.title, '/#real');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenDemoFromAsset = (asset: BullishAssetPick) => {
    const isShort =
      asset.direction === 'short' ||
      (asset.takeProfit2 > 0 && asset.entryPrice > 0 && asset.takeProfit2 < asset.entryPrice);
    setDemoLaunchTarget({
      symbol: asset.symbol,
      timeframe,
      setup: {
        side: isShort ? 'SHORT' : 'LONG',
        entryPrice: asset.entryPrice,
        stopLossPrice: asset.stopLoss,
        takeProfitPrice: asset.takeProfit2,
      },
    });
    setActivePage('demo');
    window.history.replaceState({}, document.title, '/#real');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAnalyzeFromNews = (ticker: string) => {
    setActivePage('dashboard');
    void handleLookupCustomAsset(ticker);
    setTimeout(() => {
      document.getElementById('analisa-detail')?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  const navCustomPages = useMemo(
    () => publishedPages.filter((p) => p.showInNav),
    [publishedPages],
  );

  const activeSources = useMemo(() => {
    if (customSources.length > 0) return customSources;
    return scanResult?.sources || [];
  }, [customSources, scanResult]);

  const activeAssetClassLabel = useMemo(
    () => ASSET_CLASSES.find((c) => c.id === assetClass)?.label || 'Semua Aset',
    [assetClass],
  );

  const currentPageTitle = useMemo(() => {
    switch (activePage) {
      case 'landing':
        return `${liveBrandName} — Platform Trading Multi-Aset, AI Kuantitatif & Bot Otonom`;
      case 'info':
        return `${liveBrandName} — Pusat Informasi, Teknologi, Kebijakan & Dukungan`;
      case 'intel':
        return 'Crypto Derivatif, ETF & Obligasi (CoinGlass Terminal)';
      case 'macro':
        return 'Makroekonomi & Demografi Global — AETHER-Ω Kronos-IX';
      case 'airdrops':
        return 'Airdrop Crypto, Radar Tokenless & Kalender Event';
      case 'ipo':
        return 'IPO Hub Indonesia (e-IPO BEI) & Global — Prospektus, Analisa & Watchlist';
      case 'studio':
        return isAdmin
          ? 'Solvee Studio — Influencer Video & Motion Explainer 9:16'
          : 'Halaman Studio Video Khusus Admin';
      case 'risk-prob':
        return isAdmin
          ? 'Lab Analitik Sepakbola — Model Poisson, 1X2 & Parlay'
          : 'Lab Analitik Khusus Admin';
      case 'academy':
        return 'Solvee Trader Academy — Video, Artikel, Playbook & Kuis';
      case 'demo':
        return canAccessLiveTrading && liveTradingMode === 'real'
          ? 'Trading Live (Akun Real)'
          : 'Trading Demo (Akun Simulasi)';
      case 'competition':
        return 'Lomba Trading Solvee — Hadiah Upgrade Pro & Voucher';
      case 'live-application':
        return 'Pengajuan Akses Trading Live — KYC & Ketentuan Hukum';
      case 'bot':
        return 'Bot Trading Otonom';
      case 'quant':
        return 'Quant Lab & Strategi Matematis';
      case 'agents':
        return 'HYPERION-OMEGA v9.8.4-Δ — Multi-Agent Quant Console';
      case 'coder':
        return 'KRONOS-CODEGEN v14.7-Ω — Terminal Koding Bahasa Indonesia';
      case 'spreadsheet':
        return 'Spreadsheet Trading & Keuangan';
      case 'business-analyzer':
        return 'Analisa Bisnis Mandiri — Laba Rugi, BEP & Rencana Perbaikan';
      case 'saved-businesses':
        return 'Bisnis Tersimpan — Arsip Analisa Usaha Privat';
      case 'community':
        return 'Komunitas & Diskusi Pasar';
      case 'financials':
        return 'Laporan Keuangan & Makro';
      case 'news':
        return 'Insider Trading & Alpha Wire';
      case 'market-news':
        return 'Berita Pasar, Aset & Ekonomi';
      case 'profile':
        return 'Profil & Metrik Pengguna';
      case 'admin':
        return 'Admin Panel Solvee';
      case 'custom_page':
        return activeCustomPage?.title || 'Halaman Informasi';
      default:
        return scanDirection === 'short'
          ? 'Pemindai Peluang Short (Bearish)'
          : 'Pemindai Peluang Bullish (Long)';
    }
  }, [activePage, activeCustomPage, scanDirection, liveBrandName, liveTradingMode, canAccessLiveTrading]);

  const renderSidebarBody = (expanded: boolean, closeDrawer?: () => void) => {
    const runNav = (fn: () => void) => {
      fn();
      if (closeDrawer) closeDrawer();
    };

    const navItems: Array<{
      id: string;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      active: boolean;
      onClick: () => void;
      accent?: 'emerald' | 'indigo';
    }> = [
      {
        id: 'landing',
        label: t('nav.landing'),
        icon: Home,
        active: activePage === 'landing',
        onClick: () => runNav(openLandingPage),
        accent: 'emerald',
      },
      {
        id: 'dashboard',
        label: t('nav.scanner'),
        icon: BarChart2,
        active: activePage === 'dashboard',
        onClick: () => runNav(() => openDashboardSection('pemindai-pasar')),
      },
      {
        id: 'intel',
        label: t('nav.intel'),
        icon: Layers,
        active: activePage === 'intel',
        onClick: () => runNav(openMarketIntelPage),
        accent: 'emerald',
      },
      {
        id: 'macro',
        label: t('nav.macro'),
        icon: Globe,
        active: activePage === 'macro',
        onClick: () => runNav(openMacroPage),
        accent: 'emerald',
      },
      {
        id: 'airdrops',
        label: t('nav.airdrops'),
        icon: Gift,
        active: activePage === 'airdrops',
        onClick: () => runNav(openAirdropsPage),
        accent: 'emerald',
      },
      {
        id: 'ipo',
        label: t('nav.ipo'),
        icon: Landmark,
        active: activePage === 'ipo',
        onClick: () => runNav(openIpoPage),
        accent: 'emerald',
      },
      ...(isAdmin
        ? [
            {
              id: 'studio',
              label: t('nav.studio'),
              icon: Video,
              active: activePage === 'studio',
              onClick: () => runNav(openStudioPage),
              accent: 'emerald' as const,
            },
            {
              id: 'risk-prob',
              label: t('nav.riskProb'),
              icon: Calculator,
              active: activePage === 'risk-prob',
              onClick: () => runNav(openRiskProbPage),
              accent: 'indigo' as const,
            },
          ]
        : []),
      {
        id: 'academy',
        label: t('nav.academy'),
        icon: GraduationCap,
        active: activePage === 'academy',
        onClick: () => runNav(openAcademyPage),
        accent: 'emerald',
      },
      {
        id: 'demo',
        label: t('nav.demo'),
        icon: CandlestickChart,
        active: activePage === 'demo',
        onClick: () => runNav(() => openDemoTrading('real')),
        accent: 'emerald',
      },
      {
        id: 'competition',
        label: t('nav.competition'),
        icon: Trophy,
        active: activePage === 'competition',
        onClick: () => runNav(openCompetitionPage),
        accent: 'emerald',
      },
      {
        id: 'bot',
        label: t('nav.bot'),
        icon: Bot,
        active: activePage === 'bot',
        onClick: () => runNav(openBotTrading),
        accent: 'emerald',
      },
      {
        id: 'quant',
        label: t('nav.quant'),
        icon: Cpu,
        active: activePage === 'quant',
        onClick: () => runNav(openQuantTrading),
        accent: 'emerald',
      },
      {
        id: 'coder',
        label: t('nav.coder'),
        icon: Terminal,
        active: activePage === 'coder',
        onClick: () => runNav(openIndoCoderPage),
        accent: 'indigo',
      },
      {
        id: 'spreadsheet',
        label: t('nav.spreadsheet'),
        icon: Table2,
        active: activePage === 'spreadsheet',
        onClick: () => runNav(openSpreadsheetPage),
        accent: 'emerald',
      },
      {
        id: 'business-analyzer',
        label: t('nav.businessAnalyzer'),
        icon: Briefcase,
        active: activePage === 'business-analyzer',
        onClick: () => runNav(openBusinessAnalyzerPage),
        accent: 'emerald',
      },
      {
        id: 'saved-businesses',
        label: t('nav.savedBusinesses'),
        icon: BookmarkCheck,
        active: activePage === 'saved-businesses',
        onClick: () => runNav(openSavedBusinessesPage),
        accent: 'emerald',
      },
      {
        id: 'agents',
        label: t('nav.chat'),
        icon: Sparkles,
        active: activePage === 'agents',
        onClick: () => runNav(openAgentChatPage),
        accent: 'indigo',
      },
      {
        id: 'community',
        label: t('nav.community'),
        icon: Users,
        active: activePage === 'community',
        onClick: () => runNav(openCommunityPage),
        accent: 'emerald',
      },
      {
        id: 'financials',
        label: t('nav.reports'),
        icon: FileSpreadsheet,
        active: activePage === 'financials',
        onClick: () => runNav(openFinancialsPage),
        accent: 'emerald',
      },
      {
        id: 'news',
        label: t('nav.news'),
        icon: Shield,
        active: activePage === 'news',
        onClick: () => runNav(openNewsPage),
        accent: 'indigo',
      },
      {
        id: 'market-news',
        label: t('nav.marketNews'),
        icon: Newspaper,
        active: activePage === 'market-news',
        onClick: () => runNav(openMarketNewsPage),
        accent: 'emerald',
      },
      {
        id: 'profile',
        label: t('nav.profile'),
        icon: UserCircle,
        active: activePage === 'profile',
        onClick: () => runNav(openProfilePage),
        accent: 'emerald',
      },
    ];

    const hiddenNavSet = new Set(
      (appSettings.hiddenNavCsv || '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
    );
    const featureAllowed = (id: string): boolean => {
      if (id === 'agents') return siteFeaturesCfg.enableAiChat !== false;
      if (id === 'coder') return siteFeaturesCfg.enableIndoCoder !== false;
      if (id === 'spreadsheet') return siteFeaturesCfg.enableSpreadsheet !== false;
      if (id === 'community') return siteFeaturesCfg.enableCommunity !== false;
      if (id === 'demo') return siteFeaturesCfg.enableLiveTrading !== false;
      if (id === 'bot') return siteFeaturesCfg.enableBotTrading !== false;
      if (id === 'quant') return siteFeaturesCfg.enableQuantLab !== false;
      if (id === 'news') return siteFeaturesCfg.enableNews !== false;
      if (id === 'financials') return siteFeaturesCfg.enableFinancials !== false;
      return true;
    };
    const visibleNavItems = navItems
      .filter((item) => {
        if (!featureAllowed(item.id)) return false;
        if (
          item.id === 'dashboard' ||
          item.id === 'demo' ||
          item.id === 'bot' ||
          item.id === 'business-analyzer' ||
          item.id === 'saved-businesses'
        ) return true;
        return !hiddenNavSet.has(item.id);
      })
      .map((item) => ({
        ...item,
        label: siteNavCfg.navLabels?.[item.id]?.trim() || item.label,
      }));

    return (
      <>
        <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
          {/* Primary Navigation */}
          <nav aria-label="Navigasi Utama" className="space-y-1">
            {expanded && (
              <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Menu Workspace
              </div>
            )}
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isLockedGuest = !user && !PUBLIC_GUEST_PAGES.has(item.id);
              const activeClass =
                item.accent === 'indigo'
                  ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-semibold'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold';
              return (
                <button
                  key={item.id}
                  type="button"
                  title={!expanded ? (isLockedGuest ? `${item.label} (Perlu Login)` : item.label) : undefined}
                  onClick={item.onClick}
                  className={`w-full flex items-center ${
                    expanded ? 'gap-2.5 px-2.5 justify-start' : 'justify-center px-0'
                  } py-2 rounded-lg text-xs transition-colors whitespace-nowrap ${
                    item.active
                      ? activeClass
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white font-medium'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {expanded && (
                    <span className="truncate flex-1 text-left">{item.label}</span>
                  )}
                  {expanded && isLockedGuest && (
                    <Lock className="w-3 h-3 text-amber-500/80 shrink-0" aria-label="Perlu Login" />
                  )}
                  {expanded && item.id === 'community' && unreadCommunityThreads > 0 && (
                    <span className="px-1.5 py-px rounded bg-emerald-600 text-white text-[10px] font-bold font-mono tabular-nums shrink-0">
                      +{unreadCommunityThreads}
                    </span>
                  )}
                </button>
              );
            })}

            {isAdmin && (
              <button
                type="button"
                title={!expanded ? 'Admin Panel' : undefined}
                onClick={() => runNav(openAdminPanel)}
                className={`w-full flex items-center ${
                  expanded ? 'gap-2.5 px-2.5 justify-start' : 'justify-center px-0'
                } py-2 rounded-lg text-xs transition-colors whitespace-nowrap ${
                  activePage === 'admin'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium'
                }`}
              >
                <Shield className="w-4 h-4 shrink-0" />
                {expanded && <span className="truncate">Admin Panel</span>}
              </button>
            )}

            {navCustomPages.length > 0 && expanded && (
              <div className="pt-2 space-y-1">
                <div className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Halaman Info
                </div>
                {navCustomPages.map((pg) => (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => runNav(() => openCustomPage(pg))}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors text-left ${
                      activePage === 'custom_page' && activeCustomPage?.id === pg.id
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate flex-1">{pg.title}</span>
                    {!user && <Lock className="w-3 h-3 text-amber-500/80 shrink-0" />}
                  </button>
                ))}
              </div>
            )}
          </nav>

          {/* Compact Variable Rail Indicator when Collapsed */}
          {!expanded && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col items-center gap-2">
              <button
                type="button"
                title="Buka Sidebar Variabel Website"
                onClick={() => setIsSidebarCollapsed(false)}
                className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Live Website Variables inside Sidebar (No scrolling needed!) */}
          {expanded && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
              {/* Bahasa & Mata Uang Global */}
              <div className="space-y-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
                <div className="px-1 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 inline-flex items-center gap-1.5">
                    <Globe className="w-3 h-3 text-emerald-500" />
                    <span>{t('sidebar.globalSettings')}</span>
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    {(['id', 'en'] as const).map((lng) => (
                      <button
                        key={lng}
                        type="button"
                        onClick={() => setLanguage(lng)}
                        className={`flex-1 py-1 text-[10px] font-mono font-bold uppercase rounded-md transition-colors ${
                          language === lng
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {lng}
                      </button>
                    ))}
                  </div>
                  <select
                    value={displayCurrency}
                    onChange={(e) => setDisplayCurrency(e.target.value)}
                    aria-label={t('sidebar.currency')}
                    className="w-full px-2 py-1 text-[10px] font-mono font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    {POPULAR_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol.trim()})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="px-1 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 inline-flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3 h-3 text-emerald-500" />
                  <span>{t('sidebar.scannerVars')}</span>
                </span>
                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                  {timeframe}
                </span>
              </div>

              {/* Arah Long / Short */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => handleSelectDirection('long')}
                  className={`py-1.5 text-[11px] font-semibold rounded-md transition-colors ${
                    scanDirection === 'long'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Long
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectDirection('short')}
                  className={`py-1.5 text-[11px] font-semibold rounded-md transition-colors ${
                    scanDirection === 'short'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Short
                </button>
              </div>

              {/* Kategori Aset & Profil Risiko */}
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    Kategori
                  </span>
                  <select
                    value={assetClass}
                    onChange={(e) => handleSelectAssetClass(e.target.value as AssetClassFilter)}
                    aria-label="Kategori aset"
                    className="w-full px-2 py-1.5 text-[11px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    {ASSET_CLASSES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    Risiko
                  </span>
                  <select
                    value={riskStyle}
                    onChange={(e) =>
                      setRiskStyle(e.target.value as 'konservatif' | 'moderat' | 'agresif')
                    }
                    aria-label="Profil risiko"
                    className="w-full px-2 py-1.5 text-[11px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    <option value="konservatif">Konservatif</option>
                    <option value="moderat">Moderat</option>
                    <option value="agresif">Agresif</option>
                  </select>
                </label>
              </div>

              {/* Timeframe Grid + Custom Timeframe */}
              <div className="space-y-1.5">
                <span className="block text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  Timeframe
                </span>
                <div className="grid grid-cols-6 gap-1">
                  {TIMEFRAME_PRESETS.map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => handleSelectTimeframe(tf)}
                      className={`py-1 text-[10px] font-mono font-semibold rounded border transition-colors ${
                        timeframe === tf
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
                <form onSubmit={handleApplyCustomTimeframe} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={customTimeframe}
                    onChange={(e) => setCustomTimeframe(e.target.value)}
                    placeholder="Kustom TF (2H)"
                    aria-label="Masukkan timeframe kustom"
                    className="flex-1 min-w-0 px-2 py-1 text-[11px] font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <button
                    type="submit"
                    disabled={!customTimeframe.trim() || isScanning}
                    className="px-2 py-1 text-[10px] font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                  >
                    Pakai
                  </button>
                </form>
              </div>

              {/* Fokus Sektor */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runNav(() => {
                    if (activePage !== 'dashboard') setActivePage('dashboard');
                    void runBullishScan();
                  });
                }}
                className="space-y-1.5"
              >
                <span className="block text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  Fokus Sektor / Kata Kunci
                </span>
                <input
                  type="text"
                  value={focusQuery}
                  onChange={(e) => setFocusQuery(e.target.value)}
                  placeholder="AI, Emas, Bank..."
                  aria-label="Fokus sektor atau kata kunci"
                  className="w-full px-2.5 py-1.5 text-[11px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
                <button
                  type="submit"
                  disabled={isScanning}
                  className={`w-full py-1.5 px-3 rounded-lg text-[11px] font-semibold text-white transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-60 ${
                    scanDirection === 'short'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  <RefreshCw className={`w-3 h-3 ${isScanning ? 'animate-spin' : ''}`} />
                  <span>
                    {isScanning
                      ? 'Memindai...'
                      : `Pindai 50 Aset ${scanDirection === 'short' ? 'Short' : 'Long'}`}
                  </span>
                </button>
              </form>

              {/* Variabel Modal & Risiko Kalkulator */}
              <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Variabel Modal & Risiko
                  </span>
                  <div className="inline-flex rounded border border-slate-200 dark:border-slate-700 overflow-hidden text-[10px] font-mono">
                    {(['USD', 'IDR'] as const).map((cur) => (
                      <button
                        key={cur}
                        type="button"
                        onClick={() => handleChangeParams({ currency: cur })}
                        className={`px-1.5 py-0.5 font-semibold ${
                          tradeParams.currency === cur
                            ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                            : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {cur}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    Modal ({tradeParams.currency})
                  </span>
                  <input
                    type="number"
                    min={1}
                    step="any"
                    value={tradeParams.capital}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val >= 0) {
                        handleChangeParams({ capital: val });
                      }
                    }}
                    className="w-full px-2.5 py-1.5 text-[11px] font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      Leverage (x)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={125}
                      value={tradeParams.leverage}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val) && val >= 1) {
                          handleChangeParams({ leverage: Math.min(125, val) });
                        }
                      }}
                      className="w-full px-2 py-1 text-[11px] font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      Risk (%)
                    </span>
                    <input
                      type="number"
                      min={0.1}
                      max={25}
                      step={0.5}
                      value={tradeParams.riskPercent}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val) && val >= 0) {
                          handleChangeParams({ riskPercent: Math.min(25, val) });
                        }
                      }}
                      className="w-full px-2 py-1 text-[11px] font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar Footer: Account, Theme & Quota */}
        <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 space-y-2 bg-slate-50/70 dark:bg-slate-950/60">
          {expanded ? (
            <>
              {user && userProfile ? (
                <div className="px-1 flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {userProfile.displayName}
                    </div>
                    <div className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {isProActive || isAdmin
                        ? isAdmin
                          ? 'Admin Unlimited'
                          : 'Pro Unlimited'
                        : `Scan ${remainingFreeScans}/${freeDailyLimit} · Segar ${remainingFreeRefreshes}/${FREE_DAILY_REFRESH_LIMIT}`}
                    </div>
                  </div>
                  {!isProActive && (
                    <button
                      type="button"
                      onClick={() => {
                        setProModalReason(null);
                        setIsProModalOpen(true);
                        if (closeDrawer) closeDrawer();
                      }}
                      className="px-2 py-1 rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[10px] font-semibold shrink-0"
                    >
                      Pro
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="px-1 flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>Tamu Pemindai</span>
                    <span className={remainingGuestScans > 0 ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-amber-600 dark:text-amber-400 font-semibold'}>
                      {remainingGuestScans}/{GUEST_SCAN_LIMIT} sisa
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSignIn()}
                    disabled={isAuthBusy || !authReady}
                    className="w-full py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{isAuthBusy ? 'Menghubungkan...' : 'Masuk Google'}</span>
                  </button>
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleLightDarkTheme}
                  aria-label="Ubah tema terang atau gelap"
                  className="flex-1 py-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {effectiveDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  <span>{effectiveDark ? t('header.light') : t('header.dark')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsThemeStudioOpen(true);
                    if (closeDrawer) closeDrawer();
                  }}
                  title="Buka Studio Warna & Tema Kreatif"
                  className="py-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Palette className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Tema</span>
                </button>
                {user && (
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    disabled={isAuthBusy}
                    aria-label="Keluar"
                    title="Keluar akun"
                    className="py-1.5 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                title="Studio Tema & Warna"
                onClick={() => setIsThemeStudioOpen(true)}
                className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <Palette className="w-4 h-4" />
              </button>
              <button
                type="button"
                title={effectiveDark ? 'Mode Terang' : 'Mode Gelap'}
                onClick={toggleLightDarkTheme}
                className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                {effectiveDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              {!user && (
                <button
                  type="button"
                  title="Masuk Google"
                  onClick={() => void handleSignIn()}
                  disabled={isAuthBusy || !authReady}
                  className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>
      </>
    );
  };

  return (
    <div className="bullscope-shell min-h-screen w-full overflow-x-clip bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex transition-colors">
      {/* Desktop Collapsible Workspace Sidebar */}
      <aside
        aria-label={`Sidebar Workspace & Variabel ${liveBrandName}`}
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-all duration-200 z-30 ${
          isSidebarCollapsed ? 'w-16' : 'w-[272px]'
        }`}
      >
        <div
          className={`px-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 ${
            isSidebarCollapsed ? 'flex-col py-2.5' : 'h-14'
          }`}
        >
          <BullScopeLogo
            brandName={liveBrandName}
            collapsed={isSidebarCollapsed}
            size={isSidebarCollapsed ? 'sm' : 'md'}
            onClick={openLandingPage}
          />
          <button
            type="button"
            onClick={() => setIsSidebarCollapsed((c) => !c)}
            aria-label={isSidebarCollapsed ? 'Buka sidebar' : 'Tutup sidebar'}
            title={isSidebarCollapsed ? 'Buka sidebar' : 'Perkecil sidebar'}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
          >
            {isSidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>
        {renderSidebarBody(!isSidebarCollapsed)}
      </aside>

      {/* Mobile & Tablet Slide-Over Sidebar Drawer */}
      {isMobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Tutup menu sidebar"
            onClick={() => setIsMobileDrawerOpen(false)}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col shadow-2xl">
            <div className="h-14 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <BullScopeLogo
                brandName={liveBrandName}
                size="sm"
                onClick={() => {
                  openLandingPage();
                  setIsMobileDrawerOpen(false);
                }}
              />
              <button
                type="button"
                onClick={() => setIsMobileDrawerOpen(false)}
                aria-label="Tutup sidebar"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderSidebarBody(true, () => setIsMobileDrawerOpen(false))}
          </aside>
        </div>
      )}

      {/* Right Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Slim Sticky Top Header */}
        <header className="sticky top-0 z-20 h-14 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-3 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileDrawerOpen(true)}
              aria-label="Buka navigasi dan variabel"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                {currentPageTitle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Global Quick Command & Search Trigger */}
            <button
              type="button"
              onClick={() => setIsCommandPaletteOpen(true)}
              title={language === 'en' ? 'Quick search & jump (Ctrl+K)' : 'Cari cepat halaman & ticker (Ctrl+K)'}
              aria-label={language === 'en' ? 'Open quick search' : 'Buka pencarian cepat'}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="hidden md:inline">
                {language === 'en' ? 'Quick Jump' : 'Cari Cepat'}
              </span>
              <kbd className="hidden xl:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                Ctrl+K
              </kbd>
            </button>

            {/* Global Language & Currency Quick Switchers */}
            {(siteNavCfg.showLangCurrency ?? true) && (
            <div className="hidden sm:flex items-center gap-1.5">
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                {(['id', 'en'] as const).map((lng) => (
                  <button
                    key={lng}
                    type="button"
                    onClick={() => setLanguage(lng)}
                    title={lng === 'id' ? 'Bahasa Indonesia' : 'English'}
                    className={`px-2 py-1 text-[10px] font-mono font-bold uppercase rounded-md transition-colors whitespace-nowrap ${
                      language === lng
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {lng}
                  </button>
                ))}
              </div>
              <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-[11px] font-mono text-slate-800 dark:text-slate-200">
                <Coins className="w-3 h-3 text-emerald-500 shrink-0" />
                <select
                  value={displayCurrency}
                  onChange={(e) => setDisplayCurrency(e.target.value)}
                  aria-label={t('sidebar.currency')}
                  className="bg-transparent focus:outline-none cursor-pointer font-semibold"
                >
                  {POPULAR_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code} className="bg-white dark:bg-slate-900">
                      {c.code}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            )}

            {(siteNavCfg.showThemeButton ?? true) && (
            <button
              type="button"
              onClick={() => setIsThemeStudioOpen(true)}
              title="Ubah Warna & Tema Website"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${userTheme.accentHex}, ${userTheme.secondaryHex})`,
                }}
              />
              <Palette className="w-3.5 h-3.5 text-emerald-500" />
              <span className="hidden sm:inline">Tema</span>
            </button>
            )}

            {activePage === 'landing' ? (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openDashboardSection('pemindai-pasar')}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BarChart2 className="w-3.5 h-3.5" />
                  <span>{language === 'en' ? 'Open Scanner' : 'Buka Pemindai'}</span>
                </button>
                {!user && (
                  <button
                    type="button"
                    onClick={() => void handleSignIn()}
                    disabled={isAuthBusy}
                    className="hidden sm:inline-flex px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-60 items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{isAuthBusy ? '...' : t('header.signIn')}</span>
                  </button>
                )}
              </div>
            ) : activePage !== 'dashboard' ? (
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined' && window.history.length > 1) {
                    window.history.back();
                  } else {
                    openDashboardSection('pemindai-pasar');
                  }
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{language === 'en' ? 'Back' : 'Kembali'}</span>
              </button>
            ) : !user ? (
              <div className="flex items-center gap-2 shrink-0">
                {remainingGuestScans > 0 && (
                  <button
                    type="button"
                    onClick={() => void runBullishScan(assetClass, timeframe, focusQuery, riskStyle, true)}
                    disabled={isScanning}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg text-white transition-colors disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      scanDirection === 'short'
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                    <span>
                      {isScanning
                        ? t('scanner.scanning')
                        : `${t('scanner.scanBtn')} (${remainingGuestScans}/3)`}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  disabled={isAuthBusy}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{isAuthBusy ? '...' : t('header.signIn')}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void runBullishScan(assetClass, timeframe, focusQuery, riskStyle, true)}
                disabled={isScanning}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg text-white transition-colors disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  scanDirection === 'short'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                <span>{isScanning ? t('scanner.scanning') : t('scanner.scanBtn')}</span>
              </button>
            )}
            {activePage === 'news' && user && (
              <button
                type="button"
                onClick={() => void fetchMarketNews(newsCategory, true, true)}
                disabled={isLoadingNews}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingNews ? 'animate-spin' : ''}`} />
                <span>{isLoadingNews ? (language === 'en' ? 'Loading...' : 'Memuat...') : (language === 'en' ? 'Refresh' : 'Segarkan')}</span>
              </button>
            )}
          </div>
        </header>

        {(appSettings.showLivePulseBar ?? true) && (
          <LivePulseBar
            onSelectTicker={handleOpenDemoFromTicker}
            onOpenCommunity={() => {
              setUnreadCommunityThreads(0);
              openCommunityPage();
            }}
            unreadThreads={unreadCommunityThreads}
            secondsToNextAiThread={secondsToNextAiThread}
            isAdmin={isAdmin}
          />
        )}



        <main className="flex-1 min-w-0 p-4 sm:p-6 space-y-6 overflow-y-auto">
        {activePage !== 'admin' && (
          <AiFinancialDisclaimerBanner onOpenRiskDisclosure={() => openInfoPage('risiko')} />
        )}

        {user && activePage !== 'admin' && activePage !== 'landing' && (
          <ProDeskTelemetryBar
            activePage={activePage}
            onNavigate={(page) => {
              if (page === 'demo') openDemoTrading();
              else if (page === 'intel') openMarketIntelPage();
              else if (page === 'quant') openQuantTrading();
              else if (page === 'agents') openAgentChatPage();
              else if (page === 'spreadsheet') openSpreadsheetPage();
              else openDashboardSection('pemindai-pasar');
            }}
          />
        )}
        {activePage !== 'admin' &&
          siteFeaturesCfg.announcementEnabled === true &&
          appSettings.maintenanceBanner &&
          appSettings.maintenanceBanner.trim() && (
            <div
              className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
                appSettings.bannerTone === 'emerald'
                  ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                  : appSettings.bannerTone === 'indigo'
                    ? 'border-indigo-300 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-200'
                    : appSettings.bannerTone === 'rose'
                      ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
                      : 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
              }`}
            >
              {appSettings.maintenanceBanner}
            </div>
          )}
        {activePage !== 'admin' && appSettings.promoWidgetTitle && appSettings.promoWidgetTitle.trim() && (
          <section className="rounded-xl border border-indigo-200 dark:border-indigo-800/70 bg-gradient-to-r from-indigo-50/90 via-white to-emerald-50/70 dark:from-indigo-950/40 dark:via-slate-900 dark:to-emerald-950/30 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {appSettings.promoWidgetTitle}
              </div>
              {appSettings.promoWidgetBody && appSettings.promoWidgetBody.trim() && (
                <p className="text-xs text-slate-600 dark:text-slate-300 max-w-3xl">
                  {appSettings.promoWidgetBody}
                </p>
              )}
            </div>
            {appSettings.promoWidgetActionPage && appSettings.promoWidgetActionPage !== 'none' && (
              <button
                type="button"
                onClick={() => {
                  const target = appSettings.promoWidgetActionPage;
                  if (target === 'pro_modal') {
                    setProModalReason(null);
                    setIsProModalOpen(true);
                  } else if (target === 'demo') openDemoTrading();
                  else if (target === 'intel') openMarketIntelPage();
                  else if (target === 'quant') openQuantTrading();
                  else if (target === 'agents') openAgentChatPage();
                  else if (target === 'community') openCommunityPage();
                  else if (target === 'financials') openFinancialsPage();
                  else if (target === 'news') openNewsPage();
                }}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                {appSettings.promoWidgetActionLabel?.trim() || 'Buka Sekarang'}
              </button>
            )}
          </section>
        )}

        <ErrorBoundary key={activePage} compact title="Kendala pada Halaman Ini">
        <Suspense
          fallback={
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-3 animate-pulse">
              <div className="h-5 w-48 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 w-80 max-w-full rounded bg-slate-100 dark:bg-slate-800/70" />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div className="h-16 rounded-lg bg-slate-100 dark:bg-slate-800/60" />
                <div className="h-16 rounded-lg bg-slate-100 dark:bg-slate-800/60" />
                <div className="h-16 rounded-lg bg-slate-100 dark:bg-slate-800/60" />
                <div className="h-16 rounded-lg bg-slate-100 dark:bg-slate-800/60" />
              </div>
            </div>
          }
        >
        {activePage === 'admin' ? (
          authReady && isAdmin && user && userProfile ? (
            <AdminPanel
              currentUserEmail={user.email || PRIMARY_ADMIN_EMAIL}
              currentUserUid={user.uid}
              getIdToken={() => user.getIdToken()}
              appSettings={appSettings}
              onSettingsUpdated={(next) => setAppSettings(next)}
              onPaymentMethodsUpdated={refreshActivePaymentMethods}
              onPagesUpdated={async () => {
                await refreshPublicSiteData();
              }}
              onOpenCustomPage={openCustomPage}
              onExitAdmin={() => openDashboardSection('pemindai-pasar')}
            />
          ) : (
            <section className="max-w-lg mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-4">
              <div className="w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center mx-auto">
                <Shield className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Area Khusus Admin Solvee
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {!user
                    ? `Silakan masuk menggunakan akun Google admin terverifikasi (${PRIMARY_ADMIN_EMAIL}) untuk membuka Admin Panel.`
                    : `Akun ${user.email || ''} tidak memiliki izin admin. Hubungi administrator utama (${PRIMARY_ADMIN_EMAIL}) jika Anda memerlukan akses.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {!user && (
                  <button
                    type="button"
                    onClick={() => void handleSignIn()}
                    disabled={isAuthBusy}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Masuk Google Admin</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openDashboardSection('pemindai-pasar')}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Kembali ke Pemindai
                </button>
              </div>
            </section>
          )
        ) : activePage === 'landing' ? (
          <LandingPage
            isSignedIn={Boolean(user)}
            isProActive={isProActive}
            appSettings={appSettings}
            freeDailyLimit={freeDailyLimit}
            onSignIn={() => void handleSignIn()}
            onOpenScanner={() => openDashboardSection('pemindai-pasar')}
            onOpenLiveTrading={(mode) => openDemoTrading(mode || 'real')}
            onOpenBotTrading={openBotTrading}
            onOpenQuantLab={openQuantTrading}
            onOpenIntel={openMarketIntelPage}
            onOpenFinancials={openFinancialsPage}
            onOpenAiChat={openAgentChatPage}
            onOpenCommunity={openCommunityPage}
            onOpenNews={openNewsPage}
            onOpenThemeStudio={() => setIsThemeStudioOpen(true)}
            onOpenProModal={() => {
              if (!user) {
                void handleSignIn();
                return;
              }
              setProModalReason(null);
              setIsProModalOpen(true);
            }}
            onOpenInfoPage={openInfoPage}
          />
        ) : !PUBLIC_GUEST_PAGES.has(activePage) && !authReady ? (
          <section className="max-w-lg mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
            <RefreshCw className="w-6 h-6 animate-spin text-emerald-600 mx-auto" />
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Memverifikasi sesi akun...
            </p>
          </section>
        ) : !PUBLIC_GUEST_PAGES.has(activePage) && !user ? (
          <section className="max-w-xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-5 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-2">
              <span className="inline-block px-2.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Akses Halaman Terkunci
              </span>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
                {currentPageTitle}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md mx-auto">
                Pengguna tanpa login hanya dapat mengakses halaman <strong className="text-slate-800 dark:text-slate-200">Beranda</strong>, <strong className="text-slate-800 dark:text-slate-200">Pemindai (maks. 3x)</strong>, <strong className="text-slate-800 dark:text-slate-200">Komunitas</strong>, dan <strong className="text-slate-800 dark:text-slate-200">Berita Pasar</strong>. Masuk dengan akun Google untuk membuka halaman ini.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void handleSignIn()}
                disabled={isAuthBusy}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{isAuthBusy ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
              </button>
              <button
                type="button"
                onClick={openLandingPage}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Beranda
              </button>
              <button
                type="button"
                onClick={() => openDashboardSection('pemindai-pasar')}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Pemindai ({remainingGuestScans}/3)
              </button>
              <button
                type="button"
                onClick={openCommunityPage}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Komunitas
              </button>
              <button
                type="button"
                onClick={openMarketNewsPage}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Berita Pasar
              </button>
            </div>
          </section>
        ) : activePage === 'info' ? (
          <InfoPagesHub
            activeSlug={activeInfoSlug}
            appSettings={appSettings}
            onSelectSlug={openInfoPage}
            onBackLanding={openLandingPage}
            onOpenScanner={() => openDashboardSection('pemindai-pasar')}
            onOpenProModal={() => {
              if (!user) {
                void handleSignIn();
                return;
              }
              setProModalReason(null);
              setIsProModalOpen(true);
            }}
          />
        ) : activePage === 'custom_page' && activeCustomPage ? (
          <CustomPageView
            page={activeCustomPage}
            onBack={() => openDashboardSection('pemindai-pasar')}
          />
        ) : activePage === 'intel' ? (
          <MarketIntelligencePage
            onOpenTickerInDemo={handleOpenDemoFromTicker}
            isAdmin={isAdmin}
            onRequestManualRefresh={requestManualRefresh}
          />
        ) : activePage === 'macro' ? (
          <MacroDemographicsPage onRequestManualRefresh={requestManualRefresh} />
        ) : activePage === 'demo' ? (
          <DemoTradingWorkspace
            user={user}
            initialSymbol={demoLaunchTarget?.symbol}
            initialTimeframe={demoLaunchTarget?.timeframe}
            initialSetup={demoLaunchTarget?.setup}
            initialMode={canAccessLiveTrading ? liveTradingMode : 'demo'}
            canAccessLiveTrading={canAccessLiveTrading}
            onRequireSignIn={() => void handleSignIn()}
            onOpenLiveApplication={openLiveApplicationPage}
          />
        ) : activePage === 'competition' ? (
          <TradingCompetitionPage
            user={user}
            userDisplayName={userProfile?.displayName || user?.displayName || ''}
            onRequireSignIn={() => void handleSignIn()}
            onCopyStrategyToDemo={handleCopyCompetitionStrategy}
          />
        ) : activePage === 'live-application' ? (
          <LiveTradingApplicationPage
            user={user}
            onRequireSignIn={() => void handleSignIn()}
            onBackToDemo={() => openDemoTrading('demo')}
          />
        ) : activePage === 'bot' ? (
          <BotTradingPage
            user={user}
            canAccessLiveBot={canAccessLiveBot}
            canAccessBinanceBot={canAccessBinanceBot}
            onRequireSignIn={() => void handleSignIn()}
            onOpenTickerInDemo={handleOpenDemoFromTicker}
          />
        ) : activePage === 'community' ? (
          <CommunityPage
            user={user}
            userProfile={userProfile}
            isAdmin={isAdmin}
            onRequireSignIn={() => void handleSignIn()}
            onOpenTickerInDemo={handleOpenDemoFromTicker}
          />
        ) : activePage === 'financials' ? (
          <FinancialReportsPage
            onOpenTickerInDemo={handleOpenDemoFromTicker}
            onRequestManualRefresh={requestManualRefresh}
          />
        ) : activePage === 'quant' ? (
          <QuantTradingPage
            isAdmin={isAdmin}
            onOpenTickerInDemo={handleOpenDemoFromTicker}
            onRequestManualRefresh={requestManualRefresh}
          />
        ) : activePage === 'coder' ? (
          <IndoCodingTerminalPage
            userTheme={userTheme}
            onApplyThemePatch={handleApplyThemePatchFromCoder}
            onNavigateAction={handleNavigateFromCoder}
          />
        ) : activePage === 'spreadsheet' ? (
          <SpreadsheetPage
            defaultTitle={siteFeaturesCfg.spreadsheetDefaultTitle}
            onRequestManualRefresh={requestManualRefresh}
          />
        ) : activePage === 'business-analyzer' ? (
          <BusinessAnalyzerPage
            user={user}
            authReady={authReady}
            savedList={savedBusinesses}
            selectedSavedRecord={selectedSavedBusinessRecord}
            onRequireSignIn={() => void handleSignIn()}
            onOpenSavedPage={openSavedBusinessesPage}
            onSavedListChange={setSavedBusinesses}
            onClearSelectedSavedRecord={() => setSelectedSavedBusinessRecord(null)}
          />
        ) : activePage === 'saved-businesses' ? (
          <SavedBusinessesPage
            user={user}
            authReady={authReady}
            savedList={savedBusinesses}
            isLoading={isLoadingSavedBusinesses}
            onRequireSignIn={() => void handleSignIn()}
            onOpenAnalyzerNew={() => {
              setSelectedSavedBusinessRecord(null);
              openBusinessAnalyzerPage();
            }}
            onOpenSavedInAnalyzer={handleOpenSavedBusinessInAnalyzer}
            onSavedListChange={setSavedBusinesses}
            onRefreshFromCloud={handleRefreshSavedBusinesses}
          />
        ) : activePage === 'airdrops' ? (
          <AirdropEventsPage
            user={user}
            isAdmin={isAdmin}
            onRequireSignIn={() => void handleSignIn()}
            onRequestManualRefresh={requestManualRefresh}
          />
        ) : activePage === 'ipo' ? (
          <IpoPage
            user={user}
            isAdmin={isAdmin}
            onRequireSignIn={() => void handleSignIn()}
            onOpenTickerInScanner={handleAnalyzeFromNews}
            onOpenFinancials={openFinancialsPage}
            onRequestManualRefresh={requestManualRefresh}
          />
        ) : activePage === 'risk-prob' ? (
          !authReady ? (
            <section className="max-w-lg mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
              <RefreshCw className="w-6 h-6 animate-spin text-emerald-600 mx-auto" />
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Memverifikasi hak akses Admin untuk Lab Analitik Sepakbola...
              </p>
            </section>
          ) : isAdmin && user ? (
            <RiskProbabilityLabPage />
          ) : (
            <section className="max-w-lg mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-4">
              <div className="w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center mx-auto">
                <Shield className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Kalkulator Probabilitas &amp; Risiko Khusus Admin
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {!user
                    ? `Halaman Kalkulator EV & Risk of Ruin hanya tersedia bagi administrator terverifikasi (${PRIMARY_ADMIN_EMAIL}).`
                    : `Akun ${user.email || ''} tidak memiliki hak akses Admin untuk membuka halaman ini.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {!user && (
                  <button
                    type="button"
                    onClick={() => void handleSignIn()}
                    disabled={isAuthBusy}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Masuk Google Admin</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== 'undefined' && window.history.length > 1) {
                      window.history.back();
                    } else {
                      openDashboardSection('pemindai-pasar');
                    }
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Kembali
                </button>
              </div>
            </section>
          )
        ) : activePage === 'studio' ? (
          !authReady ? (
            <section className="max-w-lg mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
              <RefreshCw className="w-6 h-6 animate-spin text-emerald-600 mx-auto" />
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Memverifikasi hak akses Admin untuk Studio Video...
              </p>
            </section>
          ) : isAdmin && user ? (
            <StudioPage />
          ) : (
            <section className="max-w-lg mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-4">
              <div className="w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center mx-auto">
                <Shield className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Halaman Studio Video Khusus Admin
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {!user
                    ? `Solvee Studio (Lemo-Opuscar, Generator Instagram & Video Influencer) hanya tersedia bagi administrator terverifikasi (${PRIMARY_ADMIN_EMAIL}).`
                    : `Akun ${user.email || ''} tidak memiliki hak akses Admin untuk membuka halaman Studio Video.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {!user && (
                  <button
                    type="button"
                    onClick={() => void handleSignIn()}
                    disabled={isAuthBusy}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Masuk Google Admin</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openDashboardSection('pemindai-pasar')}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Kembali ke Pemindai
                </button>
              </div>
            </section>
          )
        ) : activePage === 'academy' ? (
          <AcademyPage
            user={user}
            isAdmin={isAdmin}
            userDisplayName={userProfile?.displayName || user?.displayName || ''}
            activePaymentMethods={activePaymentMethods}
            onRequireSignIn={() => void handleSignIn()}
            onNavigatePage={(target) => {
              if (target === 'dashboard') openDashboardSection('pemindai-pasar');
              else if (target === 'demo') openDemoTrading('real');
              else if (target === 'intel') openMarketIntelPage();
              else if (target === 'airdrops') openAirdropsPage();
              else if (target === 'bot') openBotTrading();
              else if (target === 'quant') openQuantTrading();
              else if (target === 'agents') openAgentChatPage();
              else if (target === 'coder') openIndoCoderPage();
              else if (target === 'spreadsheet') openSpreadsheetPage();
              else if (target === 'financials') openFinancialsPage();
              else if (target === 'news') openNewsPage();
              else if (target === 'community') openCommunityPage();
            }}
          />
        ) : activePage === 'agents' ? (
          <AgenticChatPage
            userProfile={userProfile}
            appSettings={appSettings}
            onRequireSignIn={() => void handleSignIn()}
            onRequireUpgrade={() => setIsProModalOpen(true)}
            onProfileUpdated={setUserProfile}
            onNavigateTab={(tab) => {
              if (tab === 'demo') openDemoTrading();
              else if (tab === 'quant') openQuantTrading();
              else if (tab === 'reports') openFinancialsPage();
            }}
          />
        ) : activePage === 'news' ? (
          <NewsPage
            items={newsItems}
            category={newsCategory}
            isLoading={isLoadingNews}
            error={newsError}
            updatedAt={newsUpdatedAt}
            onSelectCategory={(cat) => {
              setNewsCategory(cat);
              void fetchMarketNews(cat, false, false);
            }}
            onRefresh={() => void fetchMarketNews(newsCategory, true, false)}
            onRequestManualRefresh={requestManualRefresh}
            onAnalyzeTicker={handleAnalyzeFromNews}
            onTradeTicker={handleOpenDemoFromTicker}
          />
        ) : activePage === 'market-news' ? (
          <MarketNewsPage
            onAnalyzeTicker={handleAnalyzeFromNews}
            onRequestManualRefresh={requestManualRefresh}
          />
        ) : activePage === 'profile' ? (
          <ProfilePage
            user={user}
            userProfile={userProfile}
            appSettings={appSettings}
            savedPlans={savedPlans}
            isDark={effectiveDark}
            onToggleDark={toggleLightDarkTheme}
            onRequireSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
            onRequestManualRefresh={requestManualRefresh}
            onRequireUpgrade={() => {
              setProModalReason(null);
              setIsProModalOpen(true);
            }}
            onNavigatePage={(page) => {
              if (page === 'demo') openDemoTrading();
              else if (page === 'community') openCommunityPage();
              else if (page === 'agents') openAgentChatPage();
              else if (page === 'quant') openQuantTrading();
              else if (page === 'financials') openFinancialsPage();
              else openDashboardSection('pemindai-pasar');
            }}
            onPreferencesChanged={(prefs) => {
              setTimeframe(prefs.defaultTimeframe);
              setTradeParams((prev) => ({
                ...prev,
                currency: prefs.defaultCurrency,
                capital:
                  prefs.defaultCurrency === 'IDR'
                    ? Math.max(100000, Math.round(prefs.defaultCapitalUsd * 16200))
                    : prefs.defaultCapitalUsd,
                leverage: prefs.defaultLeverage,
                marginMode: prefs.defaultMarginMode,
                riskPercent: prefs.defaultRiskPercent,
                feePercent: prefs.defaultFeePercent,
                timeframe: prefs.defaultTimeframe,
              }));
            }}
          />
        ) : (
          <>
        {/* Compact Workspace Hero Header (Variables live permanently in the Sidebar) */}
        <section
          id="pemindai-pasar"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4"
        >
          <div className="min-w-0 flex-1 space-y-1 max-w-3xl">
            {appSettings.heroBadgeText && appSettings.heroBadgeText.trim() && (
              <span className="inline-block px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                {appSettings.heroBadgeText}
              </span>
            )}
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              {appSettings.heroTitleOverride && appSettings.heroTitleOverride.trim()
                ? appSettings.heroTitleOverride
                : scanDirection === 'short'
                ? 'Pemindai 50 Peluang Short (Bearish) & Kalkulator Trade'
                : 'Pemindai 50 Peluang Bullish & Kalkulator Eksekusi Trade'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {appSettings.heroSubtitleOverride && appSettings.heroSubtitleOverride.trim()
                ? appSettings.heroSubtitleOverride
                : scanDirection === 'short'
                ? 'Temukan aset jenuh beli atau breakdown resistance untuk strategi Short. Ubah parameter aset, timeframe, dan modal langsung dari sidebar kiri.'
                : 'Analisa kandidat multi-aset beserta entry, target TP1–TP3, dan kalkulator risiko. Ubah parameter pemindai dan modal langsung dari sidebar kiri.'}
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              <span>
                Arah:{' '}
                <strong
                  className={
                    scanDirection === 'short'
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }
                >
                  {scanDirection === 'short' ? 'SHORT' : 'LONG'}
                </strong>
              </span>
              <span>·</span>
              <span>{activeAssetClassLabel}</span>
              <span>·</span>
              <span>TF {timeframe}</span>
              <span>·</span>
              <span className="capitalize">Risiko {riskStyle}</span>
              {focusQuery.trim() && (
                <>
                  <span>·</span>
                  <span>Fokus: {focusQuery.trim()}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => handleSelectDirection('long')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  scanDirection === 'long'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Long
              </button>
              <button
                type="button"
                onClick={() => handleSelectDirection('short')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  scanDirection === 'short'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Short
              </button>
            </div>
            <button
              type="button"
              onClick={() => setIsMobileDrawerOpen(true)}
              className="lg:hidden px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Variabel</span>
            </button>
            {(user || remainingGuestScans > 0) && (
              <button
                type="button"
                onClick={() =>
                  void runBullishScan(
                    assetClass,
                    timeframe,
                    focusQuery,
                    riskStyle,
                    true,
                    scanDirection,
                  )
                }
                disabled={isScanning}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60 ${
                  scanDirection === 'short'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                <span>
                  {isScanning
                    ? 'Memindai...'
                    : `Pindai 50 Aset ${scanDirection === 'short' ? 'Short' : 'Long'}${!user ? ` (${remainingGuestScans}/3)` : ''}`}
                </span>
              </button>
            )}
          </div>
        </section>

        {/* Auth / Ready to Scan Notice */}
        {authError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-5 py-3.5 text-sm text-rose-800 dark:text-rose-200 flex items-center gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{authError}</span>
          </div>
        )}

        {authReady && !user && (
          <section className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Mode Tamu — Pemindai Maks. {GUEST_SCAN_LIMIT}x ({remainingGuestScans}/{GUEST_SCAN_LIMIT} tersisa)
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {remainingGuestScans > 0
                  ? `Anda dapat mencoba Pemindai hingga ${GUEST_SCAN_LIMIT}x tanpa login. Masuk dengan akun Google untuk membuka semua halaman workspace, menyimpan rencana trade, dan mendapatkan kuota segarkan data ${FREE_DAILY_REFRESH_LIMIT}x/hari.`
                  : `Batas ${GUEST_SCAN_LIMIT}x pemindaian tanpa login telah habis. Silakan masuk dengan akun Google untuk melanjutkan pemindaian dan membuka seluruh fitur.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
              {remainingGuestScans > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    void runBullishScan(
                      assetClass,
                      timeframe,
                      focusQuery,
                      riskStyle,
                      false,
                      scanDirection,
                    )
                  }
                  disabled={isScanning}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                  <span>{isScanning ? 'Memindai...' : 'Pindai Sekarang'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleSignIn()}
                disabled={isAuthBusy}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Masuk dengan Google</span>
              </button>
            </div>
          </section>
        )}

        {authReady && user && !scanResult && !isScanning && !scanError && (
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Siap Memindai 50 Peluang {scanDirection === 'short' ? 'Short (Bearish)' : 'Long (Bullish)'} ({timeframe})
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Atur arah Long/Short, kategori aset, timeframe, dan profil risiko di atas, lalu jalankan pemindaian (sisa kuota Anda hari ini:{' '}
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {isProActive ? 'Unlimited' : `${remainingFreeScans}/${freeDailyLimit}`}
                </span>
                ).
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                void runBullishScan(assetClass, timeframe, focusQuery, riskStyle, false, scanDirection)
              }
              className={`px-4 py-2 text-xs font-semibold rounded-lg text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto ${
                scanDirection === 'short'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Pindai 50 Aset {scanDirection === 'short' ? 'Short' : 'Long'}</span>
            </button>
          </section>
        )}

        {/* Error Alert */}
        {scanError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 text-sm text-rose-800 dark:text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{scanError}</span>
            </div>
            <button
              type="button"
              onClick={() =>
                user || remainingGuestScans > 0 ? void runBullishScan() : void handleSignIn()
              }
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-rose-600 hover:bg-rose-700 text-white whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              {user || remainingGuestScans > 0 ? 'Coba Lagi' : 'Masuk Google'}
            </button>
          </div>
        )}

        {/* 4-Column KPI Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {summaryStats.isShort ? 'Kandidat Short Terdeteksi' : 'Kandidat Bullish Terdeteksi'}
            </div>
            <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1">
              {scanResult?.assets.length ?? 0} Aset
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Timeframe aktif {timeframe}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">Rata-Rata Rasio R:R</div>
            <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1">
              1 : {summaryStats.avgRr.toFixed(2)}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Berdasarkan target TP2
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {summaryStats.isShort ? 'Rata-Rata Target Drop' : 'Rata-Rata Potensi Upside'}
            </div>
            <div
              className={`text-xl font-bold font-mono tabular-nums mt-1 ${
                summaryStats.isShort
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {summaryStats.isShort ? '-' : '+'}{summaryStats.avgUpside.toFixed(1)}%
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Dari harga entry ideal
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {language === 'en' ? 'Capital & Risk Limit' : 'Modal & Batas Risiko'}
            </div>
            <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1 truncate">
              {formatMoneyGlobal(tradeParams.capital, tradeParams.currency)}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
              {tradeParams.leverage}x · Risk {tradeParams.riskPercent}%
            </div>
          </div>
        </section>

        {/* Market Summary Context */}
        {scanResult && !isScanning && (
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Ringkasan Sentimen Pasar ({scanResult.timeframe} · {summaryStats.isShort ? 'Short / Bearish' : 'Long / Bullish'})
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {scanResult.marketSummary} {scanResult.timeframeNote}
              </p>
            </div>
            <div className="text-xs font-mono text-slate-400 whitespace-nowrap shrink-0">
              Diperbarui: {new Date(scanResult.generatedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
            </div>
          </section>
        )}

        {/* Primary 2-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 xl:col-span-8 space-y-6 min-w-0">
            <BullishAssetTable
              assets={scanResult?.assets || []}
              selectedSymbol={selectedAsset?.symbol || null}
              onSelectAsset={(asset) => syncCalculatorWithAsset(asset, timeframe)}
              isLoading={isScanning}
              timeframe={timeframe}
              direction={scanResult?.direction || scanDirection}
            />

            <AssetAnalysisPanel
              asset={selectedAsset}
              timeframe={timeframe}
              activeEntry={tradeParams.entryPrice}
              activeTp={effectiveTp}
              activeSl={tradeParams.stopLossPrice}
              liquidationPrice={metrics.liquidationPrice}
              sources={activeSources}
              onApplyPresetTp={(tpVal) =>
                handleChangeParams({ calcMode: 'manual_tp_sl', takeProfitPrice: tpVal })
              }
              onOpenDemoTrade={handleOpenDemoFromAsset}
            />
          </div>

          <div className="lg:col-span-5 xl:col-span-4 min-w-0">
            <TradeCalculatorPanel
              params={tradeParams}
              metrics={metrics}
              selectedAsset={selectedAsset}
              onChangeParams={handleChangeParams}
              onSavePlan={handleSavePlan}
              onLookupCustomAsset={handleLookupCustomAsset}
              isLookingUpCustom={isLookingUpCustom}
            />
          </div>
        </div>

        {/* Saved Plans Journal */}
        <SavedPlansSection
          plans={savedPlans}
          isSignedIn={Boolean(user)}
          onSignIn={() => void handleSignIn()}
          onLoadPlan={handleLoadPlan}
          onExecutePlanInDemo={handleExecutePlanInDemo}
          onUpdateStatus={(id, status) => void handleUpdatePlanStatus(id, status)}
          onDeletePlan={(id) => void handleDeletePlan(id)}
        />
          </>
        )}
        </Suspense>
        </ErrorBoundary>

        {/* Structured Global Footer & Info Hub Links */}
        <footer className="pt-6 pb-8 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-4 text-xs text-slate-500 dark:text-slate-400">
          {(siteNavCfg.showFooterDirectory ?? true) && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {liveBrandName} Directory:
            </span>
            {(
              [
                { slug: null, label: 'Beranda' },
                { slug: 'tentang', label: 'Tentang Kami' },
                { slug: 'teknologi', label: 'Teknologi & AI' },
                { slug: 'panduan', label: 'Panduan & FAQ' },
                { slug: 'syarat', label: 'Syarat & Ketentuan' },
                { slug: 'privasi', label: 'Kebijakan Privasi' },
                { slug: 'risiko', label: 'Pengungkapan Risiko' },
                { slug: 'keamanan', label: 'Keamanan' },
                { slug: 'kontak', label: 'Kontak & Dukungan' },
              ] as Array<{ slug: InfoPageSlug | null; label: string }>
            ).map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => (item.slug ? openInfoPage(item.slug) : openLandingPage())}
                className="hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline underline-offset-4 transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
          )}

          {publishedPages.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
              <span className="font-medium text-slate-600 dark:text-slate-300">Halaman Publikasi:</span>
              {publishedPages.map((pg) => (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => openCustomPage(pg)}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline underline-offset-4 transition-colors cursor-pointer"
                >
                  {pg.title}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800/70">
            <span>
              {appSettings.footerTextOverride && appSettings.footerTextOverride.trim()
                ? appSettings.footerTextOverride
                : `${liveBrandName} — Analisa Teknis, AI Kuantitatif & Eksekusi Multi-Aset`}
            </span>
            <span>
              Informasi analisa bersifat edukatif dan bukan jaminan keuntungan atau nasihat keuangan mutlak.
            </span>
          </div>
        </footer>
        </main>
      </div>

      {user && userProfile && isProModalOpen && (
        <ErrorBoundary compact title="Kendala pada Modal Upgrade Pro">
          <ProUpgradeModal
            isOpen={isProModalOpen}
            onClose={() => setIsProModalOpen(false)}
            getIdToken={() => user.getIdToken()}
            usedToday={
              proModalReason?.toLowerCase().includes('segarkan')
                ? (userProfile.dailyRefreshCount ?? 0)
                : userProfile.dailyScanCount
            }
            dailyLimit={
              proModalReason?.toLowerCase().includes('segarkan')
                ? FREE_DAILY_REFRESH_LIMIT
                : freeDailyLimit
            }
            reasonMessage={proModalReason}
            activePaymentMethods={activePaymentMethods}
            appSettings={appSettings}
            onActivated={async (details) => {
              const updated = await activateUserProTier(user.uid, userProfile, details);
              setUserProfile(updated);
            }}
          />
        </ErrorBoundary>
      )}
      <LiveThreadToast
        toast={liveThreadToast}
        onOpenThread={() => {
          setLiveThreadToast(null);
          setUnreadCommunityThreads(0);
          openCommunityPage();
        }}
        onDismiss={() => setLiveThreadToast(null)}
      />
      <ThemeCustomizerPanel
        isOpen={isThemeStudioOpen}
        onClose={() => setIsThemeStudioOpen(false)}
        config={userTheme}
        isDarkActive={effectiveDark}
        onChangeConfig={handleUpdateUserTheme}
        onResetDefault={handleResetUserTheme}
      />
      <CommandPaletteModal
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        language={language}
        isDarkActive={effectiveDark}
        isAdmin={isAdmin}
        isSignedIn={Boolean(user)}
        onToggleDark={toggleLightDarkTheme}
        onOpenThemeStudio={() => setIsThemeStudioOpen(true)}
        onSelectTicker={handleOpenDemoFromTicker}
        onNavigate={{
          landing: openLandingPage,
          dashboard: () => openDashboardSection('pemindai-pasar'),
          demo: () => openDemoTrading('real'),
          bot: openBotTrading,
          quant: openQuantTrading,
          macro: openMacroPage,
          intel: openMarketIntelPage,
          ipo: openIpoPage,
          airdrops: openAirdropsPage,
          academy: openAcademyPage,
          coder: openIndoCoderPage,
          spreadsheet: openSpreadsheetPage,
          businessAnalyzer: openBusinessAnalyzerPage,
          savedBusinesses: openSavedBusinessesPage,
          agents: openAgentChatPage,
          community: openCommunityPage,
          financials: openFinancialsPage,
          news: openNewsPage,
          marketNews: openMarketNewsPage,
          profile: openProfilePage,
          studio: isAdmin ? openStudioPage : undefined,
        }}
      />

      {/* Native App-Style Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi Bawah Mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-[0_-6px_24px_-12px_rgba(0,0,0,0.35)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto px-1">
          {(() => {
            const mobileCatalog: Record<string, { label: string; icon: React.ComponentType<{ className?: string }>; onClick: () => void }> = {
              landing: { label: siteNavCfg.navLabels?.landing || 'Beranda', icon: Home, onClick: openLandingPage },
              dashboard: { label: siteNavCfg.navLabels?.dashboard || 'Scanner', icon: BarChart2, onClick: () => openDashboardSection('pemindai-pasar') },
              intel: { label: siteNavCfg.navLabels?.intel || 'Intel', icon: Layers, onClick: openMarketIntelPage },
              macro: { label: siteNavCfg.navLabels?.macro || 'Makro', icon: Globe, onClick: openMacroPage },
              demo: { label: siteNavCfg.navLabels?.demo || 'Trading', icon: CandlestickChart, onClick: () => openDemoTrading('real') },
              bot: { label: siteNavCfg.navLabels?.bot || 'Bot', icon: Bot, onClick: openBotTrading },
              quant: { label: siteNavCfg.navLabels?.quant || 'Quant', icon: Cpu, onClick: openQuantTrading },
              agents: { label: siteNavCfg.navLabels?.agents || 'AI Chat', icon: Sparkles, onClick: openAgentChatPage },
              spreadsheet: { label: siteNavCfg.navLabels?.spreadsheet || 'Sheet', icon: Table2, onClick: openSpreadsheetPage },
              'business-analyzer': { label: siteNavCfg.navLabels?.['business-analyzer'] || 'Bisnis', icon: Briefcase, onClick: openBusinessAnalyzerPage },
              'saved-businesses': { label: siteNavCfg.navLabels?.['saved-businesses'] || 'Arsip Bisnis', icon: BookmarkCheck, onClick: openSavedBusinessesPage },
              airdrops: { label: siteNavCfg.navLabels?.airdrops || 'Airdrop', icon: Gift, onClick: openAirdropsPage },
              ipo: { label: siteNavCfg.navLabels?.ipo || 'IPO', icon: Landmark, onClick: openIpoPage },
              ...(isAdmin
                ? { studio: { label: siteNavCfg.navLabels?.studio || 'Studio', icon: Video, onClick: openStudioPage } }
                : {}),
              academy: { label: siteNavCfg.navLabels?.academy || 'Academy', icon: GraduationCap, onClick: openAcademyPage },
              coder: { label: siteNavCfg.navLabels?.coder || 'Koding', icon: Terminal, onClick: openIndoCoderPage },
              community: { label: siteNavCfg.navLabels?.community || 'Forum', icon: Users, onClick: openCommunityPage },
              financials: { label: siteNavCfg.navLabels?.financials || 'Laporan', icon: FileSpreadsheet, onClick: openFinancialsPage },
              news: { label: siteNavCfg.navLabels?.news || 'Insider', icon: Shield, onClick: openNewsPage },
              'market-news': { label: siteNavCfg.navLabels?.['market-news'] || 'Berita', icon: Newspaper, onClick: openMarketNewsPage },
              profile: { label: siteNavCfg.navLabels?.profile || 'Profil', icon: UserCircle, onClick: openProfilePage },
            };
            const slots = parseMobileNavSlots(siteNavCfg.mobileSlots);
            return [
              ...slots.map((id) => {
                const entry = mobileCatalog[id] || mobileCatalog.dashboard;
                return {
                  id,
                  label: entry.label,
                  icon: entry.icon,
                  active: activePage === id,
                  onClick: entry.onClick,
                };
              }),
              {
                id: 'more',
                label: 'Menu',
                icon: Menu,
                active: isMobileDrawerOpen,
                onClick: () => setIsMobileDrawerOpen((v) => !v),
              },
            ];
          })().map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`relative flex flex-col items-center justify-center gap-1 py-1.5 transition-colors cursor-pointer ${
                  item.active
                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.active && (
                  <span className="absolute top-0 w-8 h-0.5 rounded-full bg-emerald-500" />
                )}
                <Icon className="w-5 h-5 shrink-0" />
                <span className="text-[10px] leading-none truncate max-w-full px-0.5">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <WorkspaceSettingsProvider>
      <BullScopeWorkspace />
    </WorkspaceSettingsProvider>
  );
}
