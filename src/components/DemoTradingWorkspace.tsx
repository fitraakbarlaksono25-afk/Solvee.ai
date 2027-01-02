import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  ExternalLink,
  HardDrive,
  Layers,
  Loader2,
  Newspaper,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  closeDemoPositionBatch,
  getOrCreateDemoWallet,
  incrementPublishedStrategyUsage,
  DEFAULT_MIDTRANS_STRIPE_PAYMENT_METHODS,
  filterMidtransOrStripeMethods,
  listActivePaymentMethods,
  listDemoPositions,
  listPublishedStrategies,
  listUserTopupRequests,
  openDemoPositionBatch,
  publishTechnicalStrategy,
  resetDemoAccountBatch,
  sanitizeQrImageUrl,
  submitTopupRequest,
  updateDemoPositionRecord,
  updateDemoWalletCustomBalance,
  upvotePublishedStrategy,
} from '../lib/firebase';
import { normalizeTickSymbolKey, resolveSymbolPrice, useLivePriceTicks } from '../utils/liveTickStream';
import { QrisImageBox } from './QrisImageBox';
import type {
  AppliedChartStrategyPreset,
  AssetCurrency,
  ChartOverlayId,
  ChartSubPaneId,
  DeepResearchReport,
  DemoAccountWallet,
  DemoCloseReason,
  DemoOrderType,
  DemoPosition,
  PaymentMethodConfig,
  PublishedTechnicalStrategy,
  TerminalMarketResponse,
  TopupRequestRecord,
  TradeSide,
} from '../types/trading';
import {
  convertDisplayToUsd,
  convertUsdToDisplay,
  FALLBACK_FX_RATES_FROM_USD,
  formatDisplayCurrency,
  normalizeCurrencyCode,
  POPULAR_CURRENCIES,
} from '../utils/currency';
import { formatPrice } from '../utils/tradeMath';
import { ProTradingChart } from './ProTradingChart';
import { ScrollableSubMenu } from './ScrollableSubMenu';
import {
  DEMO_ASSET_CATALOG,
  DEMO_ASSET_FILTER_TABS,
  DEMO_PRESET_SYMBOLS,
  type DemoAssetSuggestion,
} from '../data/demoAssetCatalog';

export type TradingWorkspaceMode = 'real' | 'demo';

interface DemoTradingWorkspaceProps {
  user: User | null;
  initialSymbol?: string;
  initialTimeframe?: string;
  initialMode?: TradingWorkspaceMode;
  initialSetup?: {
    side?: TradeSide;
    entryPrice?: number;
    stopLossPrice?: number;
    takeProfitPrice?: number;
    leverage?: number;
    capitalUsd?: number;
    currency?: 'USD' | 'IDR';
    riskPercent?: number;
    marginMode?: 'isolated' | 'cross';
    targetRatio?: number;
    calcMode?: 'auto_tp_from_ratio' | 'manual_tp_sl';
    feePercent?: number;
    useRiskAdjustedSizing?: boolean;
    strategyName?: string;
    authorName?: string;
    appliedNonce?: number;
  } | null;
  onRequireSignIn: () => void;
  canAccessLiveTrading?: boolean;
  onOpenLiveApplication?: () => void;
}

type AssetSearchSuggestion = DemoAssetSuggestion;
const LOCAL_ASSET_CATALOG: AssetSearchSuggestion[] = DEMO_ASSET_CATALOG;
const PRESET_SYMBOLS = DEMO_PRESET_SYMBOLS;

const TERMINAL_TIMEFRAMES = ['5m', '15m', '1H', '4H', '1D', '1W'];
const LEVERAGE_STEPS = [1, 2, 5, 10, 20, 50];
const GUEST_STORAGE_KEY = 'bullscope_demo_guest_v1';
const DEMO_SIM_STORAGE_PREFIX = 'bullscope_sim_demo_v2_';
const STRATEGY_3H_TIMER_KEY = 'bullscope_ai_strategy_3h_v1';
const GUEST_STRATEGIES_KEY = 'bullscope_published_strategies_guest_v1';
const STRATEGY_INTERVAL_MS = 3 * 60 * 60 * 1000; // 3 hours

interface GuestDemoState {
  wallet: DemoAccountWallet;
  positions: DemoPosition[];
}

function formatCountdownHhMmSs(ms: number): string {
  const safeSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(safeSec / 3600);
  const mins = Math.floor((safeSec % 3600) / 60);
  const secs = safeSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function createDefaultWallet(userId = 'guest'): DemoAccountWallet {
  return {
    id: 'default',
    userId,
    balanceUsd: 0,
    initialBalanceUsd: 0,
    realizedPnlUsd: 0,
    totalTrades: 0,
    winningTrades: 0,
    resetCount: 0,
    displayCurrency: 'USD',
    updatedAt: new Date().toISOString(),
  };
}

function createInitialDemoSimWallet(userId = 'guest'): DemoAccountWallet {
  return {
    id: 'demo_sim',
    userId,
    balanceUsd: 10000,
    initialBalanceUsd: 10000,
    realizedPnlUsd: 0,
    totalTrades: 0,
    winningTrades: 0,
    resetCount: 0,
    displayCurrency: 'USD',
    updatedAt: new Date().toISOString(),
  };
}

function formatUsd(val: number, showSign = false): string {
  const abs = Math.abs(val);
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);
  if (val < 0) return `-$${formatted}`;
  if (showSign && val > 0) return `+$${formatted}`;
  return `$${formatted}`;
}

function formatCompactCap(val: number | null | undefined, currency: AssetCurrency): string {
  if (val === null || val === undefined || !Number.isFinite(val) || val <= 0) return '—';
  const prefix = currency === 'IDR' ? 'Rp ' : '$';
  if (val >= 1e12) return `${prefix}${(val / 1e12).toFixed(2)}T`;
  if (val >= 1e9) return `${prefix}${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `${prefix}${(val / 1e6).toFixed(2)}M`;
  return `${prefix}${val.toLocaleString('en-US')}`;
}

function formatPositionQty(qty: number, symbol: string): string {
  if (!Number.isFinite(qty) || qty <= 0) return '—';
  const baseUnit = symbol
    .toUpperCase()
    .replace(/\/(USDT|USD|IDR|EUR|GBP|JPY)$/i, '')
    .replace(/\.JK$/i, '')
    .trim();
  const formatted =
    qty >= 1000
      ? qty.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
      : qty >= 1
      ? qty.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })
      : qty >= 0.0001
      ? qty.toFixed(6).replace(/0+$/, '').replace(/\.$/, '')
      : qty.toPrecision(4);
  return baseUnit ? `${formatted} ${baseUnit}` : formatted;
}

function computePositionPnlUsd(
  pos: DemoPosition,
  markPrice: number,
  liveFxUsdIdr: number,
): { pnlUsd: number; roePct: number } {
  if (!Number.isFinite(markPrice) || markPrice <= 0 || pos.entryPrice <= 0) {
    return { pnlUsd: 0, roePct: 0 };
  }
  const diff = pos.side === 'LONG' ? markPrice - pos.entryPrice : pos.entryPrice - markPrice;
  const rawDiffTotal = diff * pos.quantity;
  const fx = pos.currency === 'IDR' ? pos.fxUsdIdr || liveFxUsdIdr || 16200 : 1;
  const pnlUsd = rawDiffTotal / fx;
  const roePct = pos.marginUsd > 0 ? (pnlUsd / pos.marginUsd) * 100 : 0;
  return { pnlUsd, roePct };
}

function computeLiquidationPrice(
  entryPrice: number,
  side: TradeSide,
  leverage: number,
): number | null {
  if (!Number.isFinite(entryPrice) || entryPrice <= 0 || leverage <= 1) return null;
  const liqDistanceRatio = 0.9 / leverage;
  const raw =
    side === 'LONG'
      ? entryPrice * (1 - liqDistanceRatio)
      : entryPrice * (1 + liqDistanceRatio);
  const decimals =
    entryPrice >= 50 ? 2 : entryPrice >= 1 ? 4 : entryPrice >= 0.01 ? 5 : entryPrice >= 0.0001 ? 6 : 8;
  return Math.max(0, Number(raw.toFixed(decimals)));
}

function roundToTick(val: number, refPrice: number): number {
  if (!Number.isFinite(val)) return 0;
  if (refPrice >= 50) return Number(val.toFixed(2));
  if (refPrice >= 1) return Number(val.toFixed(4));
  if (refPrice >= 0.01) return Number(val.toFixed(6));
  if (refPrice >= 0.0001) return Number(val.toFixed(8));
  return Number(val.toFixed(10));
}

const FALLBACK_PAYMENT_METHODS: PaymentMethodConfig[] = DEFAULT_MIDTRANS_STRIPE_PAYMENT_METHODS;

export const DemoTradingWorkspace: React.FC<DemoTradingWorkspaceProps> = ({
  user,
  initialSymbol,
  initialTimeframe,
  initialMode = 'real',
  initialSetup,
  onRequireSignIn,
  canAccessLiveTrading = false,
  onOpenLiveApplication,
}) => {
  const [tradingMode, setTradingMode] = useState<TradingWorkspaceMode>(
    canAccessLiveTrading ? initialMode : 'demo',
  );
  const isDemoMode = !canAccessLiveTrading || tradingMode === 'demo';

  const [symbol, setSymbol] = useState<string>(initialSymbol || 'BTC/USDT');
  const [symbolInput, setSymbolInput] = useState<string>(initialSymbol || 'BTC/USDT');
  const [timeframe, setTimeframe] = useState<string>(initialTimeframe || '4H');
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);

  const [terminalData, setTerminalData] = useState<TerminalMarketResponse | null>(null);
  const [isLoadingChart, setIsLoadingChart] = useState<boolean>(false);
  const [chartError, setChartError] = useState<string | null>(null);
  const [markPrices, setMarkPrices] = useState<Record<string, number>>({});

  // Research & Autonomous Strategy Workbench state
  const [researchTab, setResearchTab] = useState<'technical' | 'fundamental' | 'ai' | 'strategies'>('technical');
  const [deepResearch, setDeepResearch] = useState<DeepResearchReport | null>(null);
  const [isLoadingAi, setIsLoadingAi] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Published Autonomous 3-Hour AI Technical Strategies state
  const [publishedStrategies, setPublishedStrategies] = useState<PublishedTechnicalStrategy[]>([]);
  const [isLoadingStrategies, setIsLoadingStrategies] = useState<boolean>(false);
  const [isGeneratingStrategy, setIsGeneratingStrategy] = useState<boolean>(false);
  const [autoStrategy3hEnabled, setAutoStrategy3hEnabled] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(STRATEGY_3H_TIMER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { enabled?: boolean };
        return parsed.enabled !== false;
      }
    } catch {
      // Ignore
    }
    return true;
  });
  const [lastStrategyRunAt, setLastStrategyRunAt] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(STRATEGY_3H_TIMER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { lastRunAt?: number };
        if (typeof parsed.lastRunAt === 'number' && parsed.lastRunAt > 0) {
          return parsed.lastRunAt;
        }
      }
    } catch {
      // Ignore
    }
    return 0;
  });
  const [strategyCountdownText, setStrategyCountdownText] = useState<string>('03:00:00');
  const [activeChartStrategy, setActiveChartStrategy] = useState<AppliedChartStrategyPreset | null>(null);

  // Live Real Trading Wallet & Positions (Firestore for verified cloud, localStorage for guest)
  const [realWallet, setRealWallet] = useState<DemoAccountWallet>(() => createDefaultWallet());
  const [realPositions, setRealPositions] = useState<DemoPosition[]>([]);

  // Isolated Demo Simulation Wallet & Positions (free typed balance, instant reset, localStorage)
  const [demoSimWallet, setDemoSimWallet] = useState<DemoAccountWallet>(() => createInitialDemoSimWallet());
  const [demoSimPositions, setDemoSimPositions] = useState<DemoPosition[]>([]);

  const wallet = isDemoMode ? demoSimWallet : realWallet;
  const positions = isDemoMode ? demoSimPositions : realPositions;

  const [fxRates, setFxRates] = useState<Record<string, number>>(FALLBACK_FX_RATES_FROM_USD);
  const [isSyncingAccount, setIsSyncingAccount] = useState<boolean>(false);
  const [accountNotice, setAccountNotice] = useState<string | null>(null);
  const [showResetPicker, setShowResetPicker] = useState<boolean>(false);
  const [customCurrencyDraft, setCustomCurrencyDraft] = useState<string>('USD');
  const [customBalanceDraft, setCustomBalanceDraft] = useState<string>('10000');

  // Top Up Modal & Admin Approval state
  const [showTopupModal, setShowTopupModal] = useState<boolean>(false);
  const [topupCurrency, setTopupCurrency] = useState<'IDR' | 'USD'>('IDR');
  const [topupAmount, setTopupAmount] = useState<number>(500000);
  const [topupAmountInput, setTopupAmountInput] = useState<string>('500000');
  const [availablePaymentMethods, setAvailablePaymentMethods] = useState<PaymentMethodConfig[]>(FALLBACK_PAYMENT_METHODS);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethodConfig>(FALLBACK_PAYMENT_METHODS[0]);
  const [senderName, setSenderName] = useState<string>('');
  const [transferNote, setTransferNote] = useState<string>('');
  const [isSubmittingTopup, setIsSubmittingTopup] = useState<boolean>(false);
  const [topupSuccessNotice, setTopupSuccessNotice] = useState<string | null>(null);
  const [topupError, setTopupError] = useState<string | null>(null);
  const [userTopups, setUserTopups] = useState<TopupRequestRecord[]>([]);
  const [isLoadingTopups, setIsLoadingTopups] = useState<boolean>(false);
  const [copiedAccountKey, setCopiedAccountKey] = useState<string | null>(null);

  // Order Ticket state
  const [side, setSide] = useState<TradeSide>('LONG');
  const [orderType, setOrderType] = useState<DemoOrderType>('MARKET');
  const [limitPriceInput, setLimitPriceInput] = useState<string>('');
  const [marginInput, setMarginInput] = useState<string>('500');
  const [leverage, setLeverage] = useState<number>(5);
  const [tpInput, setTpInput] = useState<string>('');
  const [slInput, setSlInput] = useState<string>('');
  const [orderError, setOrderError] = useState<string | null>(null);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState<boolean>(false);

  // Blotter state
  const [blotterTab, setBlotterTab] = useState<'open' | 'pending' | 'history'>('open');
  const [editingPosId, setEditingPosId] = useState<string | null>(null);
  const [editTpValue, setEditTpValue] = useState<string>('');
  const [editSlValue, setEditSlValue] = useState<string>('');

  const processingIdsRef = useRef<Set<string>>(new Set());
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const [remoteSuggestions, setRemoteSuggestions] = useState<AssetSearchSuggestion[]>([]);
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState<boolean>(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState<number>(-1);
  const [isSearchingAssets, setIsSearchingAssets] = useState<boolean>(false);
  const [assetCategoryFilter, setAssetCategoryFilter] = useState<string>('Semua');
  const isVerifiedCloud = Boolean(user && user.emailVerified);

  const localSuggestions = useMemo(() => {
    const q = symbolInput.trim().toLowerCase();
    const basePool =
      assetCategoryFilter === 'Semua'
        ? LOCAL_ASSET_CATALOG
        : LOCAL_ASSET_CATALOG.filter((item) => item.assetClass === assetCategoryFilter);
    if (!q) return basePool.slice(0, 14);
    return basePool
      .map((item) => {
        const sym = item.symbol.toLowerCase();
        const symPlain = sym.replace('/', '').replace('.jk', '');
        const name = item.name.toLowerCase();
        const aliases = item.aliases || [];
        let score = 0;
        if (sym === q || symPlain === q || aliases.some((a) => a === q)) score = 120;
        else if (sym.startsWith(q) || symPlain.startsWith(q) || name.startsWith(q)) score = 95;
        else if (aliases.some((a) => a.startsWith(q))) score = 88;
        else if (sym.includes(q) || name.includes(q) || aliases.some((a) => a.includes(q))) score = 68;
        return { item, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 14)
      .map((x) => x.item);
  }, [symbolInput, assetCategoryFilter]);

  const combinedSuggestions = useMemo(() => {
    const merged: AssetSearchSuggestion[] = [...localSuggestions];
    const seen = new Set(merged.map((m) => m.symbol.toUpperCase()));
    for (const r of remoteSuggestions) {
      if (assetCategoryFilter !== 'Semua' && r.assetClass !== assetCategoryFilter && !symbolInput.trim()) continue;
      if (!seen.has(r.symbol.toUpperCase())) {
        seen.add(r.symbol.toUpperCase());
        merged.push(r);
      }
    }
    return merged.slice(0, 18);
  }, [localSuggestions, remoteSuggestions, assetCategoryFilter, symbolInput]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setIsSearchDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const q = symbolInput.trim();
    if (!isSearchDropdownOpen || q.length < 2) {
      setRemoteSuggestions([]);
      setIsSearchingAssets(false);
      return;
    }
    let cancelled = false;
    setIsSearchingAssets(true);
    const timer = setTimeout(async () => {
      try {
        const resp = await fetch(`/api/terminal/search?q=${encodeURIComponent(q)}`);
        if (!resp.ok || cancelled) return;
        const json = (await resp.json()) as { results?: AssetSearchSuggestion[] };
        if (!cancelled && Array.isArray(json.results)) {
          setRemoteSuggestions(json.results);
        }
      } catch {
        // Keep local suggestions silently
      } finally {
        if (!cancelled) setIsSearchingAssets(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [symbolInput, isSearchDropdownOpen]);

  // Sync props when user launches Demo/Live Trading from Landing, Scanner, or News
  useEffect(() => {
    if (!canAccessLiveTrading) {
      setTradingMode('demo');
      if (typeof window !== 'undefined' && window.location.hash === '#real') {
        window.history.replaceState(null, '', '#demo');
      }
      return;
    }
    if (initialMode) {
      setTradingMode(initialMode);
    }
  }, [initialMode, canAccessLiveTrading]);

  useEffect(() => {
    if (initialSymbol) {
      setSymbol(initialSymbol);
      setSymbolInput(initialSymbol);
      setDeepResearch(null);
    }
    if (initialTimeframe) {
      setTimeframe(TERMINAL_TIMEFRAMES.includes(initialTimeframe) ? initialTimeframe : '4H');
    }
    if (initialSetup) {
      if (initialSetup.side) {
        setSide(initialSetup.side);
      }
      if (initialSetup.entryPrice) {
        setOrderType('LIMIT');
        setLimitPriceInput(String(initialSetup.entryPrice));
      }
      if (initialSetup.takeProfitPrice) {
        setTpInput(String(initialSetup.takeProfitPrice));
      }
      if (initialSetup.stopLossPrice) {
        setSlInput(String(initialSetup.stopLossPrice));
      }
      if (initialSetup.leverage && Number.isFinite(initialSetup.leverage)) {
        setLeverage(Math.max(1, Math.min(50, Math.round(initialSetup.leverage))));
      }
      if (initialSetup.capitalUsd && initialSetup.capitalUsd >= 50) {
        const cur = initialSetup.currency === 'IDR' ? 'IDR' : 'USD';
        const nextCapitalUsd = Math.round(initialSetup.capitalUsd * 100) / 100;
        const nextWallet: DemoAccountWallet = {
          id: 'demo_sim',
          userId: user?.uid || 'guest',
          balanceUsd: nextCapitalUsd,
          initialBalanceUsd: nextCapitalUsd,
          realizedPnlUsd: 0,
          totalTrades: 0,
          winningTrades: 0,
          resetCount: 0,
          displayCurrency: cur,
          updatedAt: new Date().toISOString(),
        };
        setTradingMode('demo');
        setDemoSimWallet(nextWallet);
        setDemoSimPositions([]);
        const dispBal = convertUsdToDisplay(nextCapitalUsd, cur, fxRates);
        setCustomCurrencyDraft(cur);
        setCustomBalanceDraft(String(Math.round(dispBal * 100) / 100));
        const riskPct = initialSetup.riskPercent ? Math.max(0.2, Math.min(10, initialSetup.riskPercent)) : 2;
        const suggestedMargin = Math.max(1, Number(((dispBal * riskPct * 2) / 100).toFixed(2)));
        setMarginInput(String(Math.min(dispBal, suggestedMargin)));
        try {
          const simKey = `${DEMO_SIM_STORAGE_PREFIX}${user?.uid || 'guest'}`;
          localStorage.setItem(simKey, JSON.stringify({ wallet: nextWallet, positions: [] }));
        } catch {
          // Ignore storage quota errors
        }
        if (initialSetup.strategyName) {
          setAccountNotice(
            `Strategi "${initialSetup.strategyName}"${
              initialSetup.authorName ? ` (${initialSetup.authorName})` : ''
            } diterapkan ke akun Trading Demo biasa dengan modal ${formatDisplayCurrency(
              dispBal,
              cur,
            )} (tidak memengaruhi skor Lomba Trading).`,
          );
        }
      }
    }
  }, [initialSymbol, initialTimeframe, initialSetup]);

  const demoSimStorageKey = `${DEMO_SIM_STORAGE_PREFIX}${user?.uid || 'guest'}`;

  // Persist guest Real mode cleanly in localStorage
  const saveGuestState = useCallback((nextWallet: DemoAccountWallet, nextPositions: DemoPosition[]) => {
    try {
      const payload: GuestDemoState = { wallet: nextWallet, positions: nextPositions };
      localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  // Persist Demo simulation mode cleanly in localStorage (completely isolated from Real)
  const saveDemoSimState = useCallback(
    (nextWallet: DemoAccountWallet, nextPositions: DemoPosition[]) => {
      try {
        const payload: GuestDemoState = { wallet: nextWallet, positions: nextPositions };
        localStorage.setItem(demoSimStorageKey, JSON.stringify(payload));
      } catch {
        // Ignore storage quota errors
      }
    },
    [demoSimStorageKey],
  );

  // Sync URL hash / initialMode when switched
  const handleSwitchTradingMode = useCallback(
    (nextMode: TradingWorkspaceMode) => {
      const safeMode: TradingWorkspaceMode = !canAccessLiveTrading ? 'demo' : nextMode;
      setTradingMode(safeMode);
      setOrderError(null);
      setAccountNotice(null);
      if (safeMode === 'demo') {
        const cur = normalizeCurrencyCode(demoSimWallet.displayCurrency || 'USD');
        const dispBal = convertUsdToDisplay(demoSimWallet.balanceUsd, cur, fxRates);
        setCustomCurrencyDraft(cur);
        setCustomBalanceDraft(String(Math.round(dispBal * 100) / 100));
        setShowResetPicker(true);
        if (typeof window !== 'undefined' && window.location.hash !== '#demo') {
          window.history.replaceState(null, '', '#demo');
        }
      } else {
        setShowResetPicker(false);
        if (typeof window !== 'undefined' && window.location.hash === '#demo') {
          window.history.replaceState(null, '', '#real');
        }
      }
    },
    [canAccessLiveTrading, demoSimWallet.balanceUsd, demoSimWallet.displayCurrency, fxRates],
  );

  // Load Real Wallet + Demo Simulation Wallet independently
  useEffect(() => {
    let active = true;
    const loadAccount = async () => {
      setIsSyncingAccount(true);
      try {
        // 1. Always load isolated Demo Simulation account from localStorage
        try {
          const simRaw = localStorage.getItem(demoSimStorageKey);
          if (simRaw) {
            const simParsed = JSON.parse(simRaw) as GuestDemoState;
            if (simParsed?.wallet && Array.isArray(simParsed?.positions)) {
              if (active) {
                setDemoSimWallet(simParsed.wallet);
                setDemoSimPositions(simParsed.positions);
                const cur = normalizeCurrencyCode(simParsed.wallet.displayCurrency || 'USD');
                const disp = convertUsdToDisplay(simParsed.wallet.balanceUsd, cur, fxRates);
                setCustomCurrencyDraft(cur);
                setCustomBalanceDraft(String(Math.round(disp * 100) / 100));
              }
            }
          } else {
            const seeded = createInitialDemoSimWallet(user?.uid || 'guest');
            if (active) {
              setDemoSimWallet(seeded);
              setDemoSimPositions([]);
              setCustomCurrencyDraft('USD');
              setCustomBalanceDraft('10000');
            }
            saveDemoSimState(seeded, []);
          }
        } catch {
          const seeded = createInitialDemoSimWallet(user?.uid || 'guest');
          if (active) {
            setDemoSimWallet(seeded);
            setDemoSimPositions([]);
          }
        }

        // 2. Load Real Live Trading account (Firestore for verified signed-in users, GUEST_STORAGE_KEY for guests)
        if (isVerifiedCloud && user) {
          const [w, posList] = await Promise.all([
            getOrCreateDemoWallet(user.uid),
            listDemoPositions(user.uid),
          ]);
          if (!active) return;
          setRealWallet(w);
          setRealPositions(posList);
        } else {
          const raw = localStorage.getItem(GUEST_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as GuestDemoState;
            if (parsed?.wallet && Array.isArray(parsed?.positions)) {
              const safeBalance =
                parsed.wallet.balanceUsd === 10000 &&
                parsed.wallet.totalTrades === 0 &&
                !parsed.wallet.resetCount
                  ? 0
                  : parsed.wallet.balanceUsd;
              const fixedWallet: DemoAccountWallet = {
                ...parsed.wallet,
                balanceUsd: safeBalance,
                initialBalanceUsd: safeBalance,
              };
              setRealWallet(fixedWallet);
              setRealPositions(parsed.positions);
              return;
            }
          }
          const defaultW = createDefaultWallet('guest');
          setRealWallet(defaultW);
          setRealPositions([]);
        }
      } catch (err) {
        setAccountNotice(err instanceof Error ? err.message : 'Gagal memuat akun trading.');
      } finally {
        if (active) setIsSyncingAccount(false);
      }
    };

    void loadAccount();
    return () => {
      active = false;
    };
  }, [isVerifiedCloud, user, demoSimStorageKey, saveDemoSimState]);

  // Load Active Payment Methods for Top Up
  useEffect(() => {
    let active = true;
    const fetchMethods = async () => {
      try {
        const methods = filterMidtransOrStripeMethods(await listActivePaymentMethods());
        if (active && methods.length > 0) {
          setAvailablePaymentMethods(methods);
          setSelectedPaymentMethod(methods[0]);
        }
      } catch {
        // Fallback default methods are already loaded
      }
    };
    void fetchMethods();
    return () => {
      active = false;
    };
  }, []);

  // Load User's Top Up History
  const loadUserTopupList = useCallback(async () => {
    if (!user) return;
    setIsLoadingTopups(true);
    try {
      const list = await listUserTopupRequests(user.uid);
      setUserTopups(list);
    } catch {
      // Ignore
    } finally {
      setIsLoadingTopups(false);
    }
  }, [user]);

  useEffect(() => {
    if (isVerifiedCloud && user) {
      void loadUserTopupList();
    }
  }, [isVerifiedCloud, user, loadUserTopupList]);

  const handleCopyAccount = (text: string, key: string) => {
    try {
      navigator.clipboard.writeText(text);
      setCopiedAccountKey(key);
      setTimeout(() => setCopiedAccountKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // Ignore
    }
  };

  const handleTopupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireSignIn();
      return;
    }
    const cleanAmount = Number(String(topupAmountInput).replace(/,/g, '').trim());
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
      setTopupError('Masukkan nominal top up yang valid.');
      return;
    }
    if (!senderName.trim()) {
      setTopupError('Nama pengirim / pemilik rekening wajib diisi.');
      return;
    }

    setIsSubmittingTopup(true);
    setTopupError(null);
    setTopupSuccessNotice(null);

    try {
      const activeFx = fxRates.IDR || 16200;
      const amountUsd = topupCurrency === 'IDR' ? cleanAmount / activeFx : cleanAmount;
      const created = await submitTopupRequest({
        userId: user.uid,
        userEmail: user.email || 'trader@solvee.com',
        userDisplayName: user.displayName || user.email?.split('@')[0] || 'Trader',
        amount: cleanAmount,
        currency: topupCurrency,
        amountUsd,
        paymentMethodName: selectedPaymentMethod.name,
        paymentMethodCode: selectedPaymentMethod.code,
        senderName: senderName.trim(),
        transferNote: transferNote.trim(),
      });

      setUserTopups((prev) => [created, ...prev]);
      setTopupSuccessNotice(
        `Pengajuan Top Up ${topupCurrency === 'IDR' ? `Rp ${cleanAmount.toLocaleString('id-ID')}` : `$${cleanAmount} USD`} berhasil dikirim! Menunggu persetujuan Admin Solvee. Saldo akan otomatis aktif setelah disetujui.`,
      );
      setSenderName('');
      setTransferNote('');
    } catch (err) {
      setTopupError(err instanceof Error ? err.message : 'Gagal mengirim pengajuan top up.');
    } finally {
      setIsSubmittingTopup(false);
    }
  };

  // Fetch live USD exchange rates (0 Gemini quota)
  useEffect(() => {
    let active = true;
    const loadFx = async () => {
      try {
        const res = await fetch('/api/fx/rates');
        if (!res.ok) return;
        const json = (await res.json()) as { rates?: Record<string, number> };
        if (active && json?.rates) {
          setFxRates((prev) => ({ ...prev, ...json.rates, USD: 1 }));
        }
      } catch {
        // Keep built-in rates silently
      }
    };
    void loadFx();
    return () => {
      active = false;
    };
  }, []);

  // Load published technical strategies (Firestore + guest local cache)
  const loadStrategies = useCallback(async () => {
    setIsLoadingStrategies(true);
    try {
      let cloudList: PublishedTechnicalStrategy[] = [];
      try {
        cloudList = await listPublishedStrategies(24);
      } catch {
        // Guests or offline fallback
      }
      let localList: PublishedTechnicalStrategy[] = [];
      try {
        const raw = localStorage.getItem(GUEST_STRATEGIES_KEY);
        if (raw) localList = JSON.parse(raw) as PublishedTechnicalStrategy[];
      } catch {
        // Ignore
      }
      const seen = new Set<string>();
      const merged: PublishedTechnicalStrategy[] = [];
      for (const s of [...cloudList, ...localList]) {
        if (!seen.has(s.id)) {
          seen.add(s.id);
          merged.push(s);
        }
      }
      merged.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      setPublishedStrategies(merged);
    } finally {
      setIsLoadingStrategies(false);
    }
  }, []);

  useEffect(() => {
    void loadStrategies();
  }, [loadStrategies]);

  const handleGenerateAndPublishAiStrategy = useCallback(
    async (silent = false) => {
      if (isGeneratingStrategy) return;
      setIsGeneratingStrategy(true);
      try {
        const res = await fetch('/api/strategies/ai-generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        const json = (await res.json()) as {
          strategy?: Omit<PublishedTechnicalStrategy, 'id' | 'createdByUid' | 'upvotes' | 'usageCount' | 'createdAt' | 'updatedAt'>;
          error?: string;
        };
        if (!res.ok || !json.strategy) {
          throw new Error(json.error || 'Gagal menerbitkan strategi teknikal AI.');
        }

        let created: PublishedTechnicalStrategy;
        if (isVerifiedCloud && user) {
          created = await publishTechnicalStrategy(user.uid, json.strategy);
        } else {
          const nowIso = new Date().toISOString();
          created = {
            ...json.strategy,
            id: `strat_local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            createdByUid: 'guest',
            upvotes: 1,
            usageCount: 0,
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          try {
            const raw = localStorage.getItem(GUEST_STRATEGIES_KEY);
            const prevLocal = raw ? (JSON.parse(raw) as PublishedTechnicalStrategy[]) : [];
            localStorage.setItem(GUEST_STRATEGIES_KEY, JSON.stringify([created, ...prevLocal].slice(0, 20)));
          } catch {
            // Ignore
          }
        }

        const nowMs = Date.now();
        setLastStrategyRunAt(nowMs);
        try {
          localStorage.setItem(
            STRATEGY_3H_TIMER_KEY,
            JSON.stringify({ enabled: autoStrategy3hEnabled, lastRunAt: nowMs }),
          );
        } catch {
          // Ignore
        }

        setPublishedStrategies((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
        if (!silent) {
          setAccountNotice(
            `Strategi AI baru dipublikasikan oleh ${created.authorDisplayName}: ${created.symbol} (${created.timeframe}) · ${created.bias}`,
          );
        }
      } catch (err) {
        if (!silent) {
          setAccountNotice(err instanceof Error ? err.message : 'Gagal menerbitkan strategi AI.');
        }
      } finally {
        setIsGeneratingStrategy(false);
      }
    },
    [isGeneratingStrategy, isVerifiedCloud, user, autoStrategy3hEnabled],
  );

  // Autonomous 3-hour AI technical strategy publisher + countdown ticker
  useEffect(() => {
    try {
      localStorage.setItem(
        STRATEGY_3H_TIMER_KEY,
        JSON.stringify({ enabled: autoStrategy3hEnabled, lastRunAt: lastStrategyRunAt }),
      );
    } catch {
      // Ignore
    }

    if (!autoStrategy3hEnabled) {
      setStrategyCountdownText('Dijeda');
      return;
    }

    const tick = () => {
      const now = Date.now();
      const due = lastStrategyRunAt === 0 || now - lastStrategyRunAt >= STRATEGY_INTERVAL_MS;
      if (due && !isGeneratingStrategy) {
        void handleGenerateAndPublishAiStrategy(true);
        return;
      }
      const remaining = Math.max(0, lastStrategyRunAt + STRATEGY_INTERVAL_MS - now);
      setStrategyCountdownText(formatCountdownHhMmSs(remaining));
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [autoStrategy3hEnabled, lastStrategyRunAt, isGeneratingStrategy, handleGenerateAndPublishAiStrategy]);

  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(false);
  const [hasMoreHistory, setHasMoreHistory] = useState<boolean>(true);
  const historyInFlightRef = useRef<boolean>(false);

  // Fetch Terminal Live Chart + Quantitative Technicals + Fundamentals + Order Book + News
  const fetchTerminalData = useCallback(
    async (targetSym: string, targetTf: string, silent = false, allTime = false) => {
      if (!silent) {
        setIsLoadingChart(true);
        setChartError(null);
      }
      try {
        const res = await fetch(
          `/api/terminal/chart?symbol=${encodeURIComponent(targetSym)}&timeframe=${encodeURIComponent(targetTf)}${allTime ? '&allTime=1' : ''}`,
          { cache: 'no-store' },
        );
        const data = (await res.json()) as TerminalMarketResponse & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Gagal memuat data live pasar.');
        }
        setTerminalData((prev) => {
          // On silent auto-refresh for the same symbol & timeframe, preserve any older prepended candles
          if (
            silent &&
            prev &&
            prev.symbol === data.symbol &&
            prev.timeframe === data.timeframe &&
            prev.candles.length > 0 &&
            data.candles.length > 0 &&
            prev.candles[0].time < data.candles[0].time
          ) {
            const earliestIncoming = data.candles[0].time;
            const olderPreserved = prev.candles.filter((c) => c.time < earliestIncoming);
            return {
              ...data,
              candles: olderPreserved.concat(data.candles),
              inceptionMeta: prev.inceptionMeta?.firstTradeTimestamp &&
                (!data.inceptionMeta?.firstTradeTimestamp ||
                  prev.inceptionMeta.firstTradeTimestamp < data.inceptionMeta.firstTradeTimestamp)
                ? prev.inceptionMeta
                : data.inceptionMeta,
            };
          }
          return data;
        });
        if (!silent) {
          setHasMoreHistory(!(targetTf === '1D' || targetTf === '1W' || targetTf === '1M' || allTime));
        }
        setMarkPrices((prev) => ({
          ...prev,
          [data.symbol]: data.currentPrice,
        }));
        setChartError(null);
      } catch (err) {
        if (!silent) {
          setChartError(err instanceof Error ? err.message : 'Gagal memuat data pasar.');
        }
      } finally {
        if (!silent) setIsLoadingChart(false);
      }
    },
    [],
  );

  const handleLoadMoreHistory = useCallback(
    async (beforeTimestamp: number) => {
      if (historyInFlightRef.current || !beforeTimestamp) return;
      historyInFlightRef.current = true;
      setIsLoadingHistory(true);
      try {
        const res = await fetch(
          `/api/terminal/history?symbol=${encodeURIComponent(symbol)}&timeframe=${encodeURIComponent(timeframe)}&before=${Math.floor(beforeTimestamp)}&limit=1000`,
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          symbol: string;
          candles?: TerminalMarketResponse['candles'];
          hasMore?: boolean;
          firstTradeDate?: string;
        };
        const older = Array.isArray(json.candles) ? json.candles : [];
        setHasMoreHistory(Boolean(json.hasMore));
        if (older.length > 0) {
          setTerminalData((prev) => {
            if (!prev || prev.symbol !== symbol) return prev;
            const existingEarliest = prev.candles[0]?.time ?? Infinity;
            const uniqueOlder = older.filter((c) => c.time < existingEarliest);
            if (uniqueOlder.length === 0) return prev;
            const merged = uniqueOlder.concat(prev.candles);
            return {
              ...prev,
              candles: merged,
              inceptionMeta: {
                ...prev.inceptionMeta,
                firstTradeDate: json.firstTradeDate || prev.inceptionMeta?.firstTradeDate,
                firstTradeTimestamp: merged[0].time,
                firstTradePrice: merged[0].open,
                totalBarsAvailable: merged.length,
                isGenesisLoaded: !json.hasMore,
              },
            };
          });
        }
      } catch {
        // Ignore transient archive errors
      } finally {
        historyInFlightRef.current = false;
        setIsLoadingHistory(false);
      }
    },
    [symbol, timeframe],
  );

  const handleRequestAllTime = useCallback(() => {
    setTimeframe('1D');
    void fetchTerminalData(symbol, '1D', false, true);
  }, [symbol, fetchTerminalData]);

  useEffect(() => {
    void fetchTerminalData(symbol, timeframe, false);
  }, [symbol, timeframe, fetchTerminalData]);

  // Auto-refresh full candle bars & indicators every 10s (live price ticks update sub-100ms via WebSocket)
  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      void fetchTerminalData(symbol, timeframe, true);
    }, 10000);
    return () => clearInterval(timer);
  }, [autoRefresh, symbol, timeframe, fetchTerminalData]);

  // Zero-delay live tick subscription for active symbol + every open/pending position
  const liveTrackedSymbols = useMemo(() => {
    const list = [symbol];
    for (const p of positions) {
      if (p.status === 'OPEN' || p.status === 'PENDING') {
        list.push(p.symbol);
      }
    }
    if (terminalData?.symbol) list.push(terminalData.symbol);
    return Array.from(new Set(list.map((s) => s.trim().toUpperCase()).filter(Boolean)));
  }, [symbol, positions, terminalData?.symbol]);

  const handleIncomingLiveTick = useCallback(
    (tickSym: string, price: number) => {
      const upper = normalizeTickSymbolKey(tickSym);
      setMarkPrices((prev) => {
        if (prev[upper] === price) return prev;
        return { ...prev, [upper]: price };
      });
      setTerminalData((prev) => {
        if (!prev) return prev;
        const prevUpper = normalizeTickSymbolKey(prev.symbol);
        const matchesActive =
          prevUpper === upper ||
          prevUpper.replace(/[/\-_]/g, '') === upper.replace(/[/\-_]/g, '');
        if (!matchesActive) return prev;
        if (prev.currentPrice === price) return prev;
        const candles = prev.candles;
        let nextCandles = candles;
        if (candles.length > 0) {
          const last = candles[candles.length - 1];
          const updatedLast = {
            ...last,
            close: price,
            high: Math.max(last.high, price),
            low: Math.min(last.low, price),
          };
          nextCandles = candles.slice(0, -1).concat(updatedLast);
        }
        return {
          ...prev,
          currentPrice: price,
          candles: nextCandles,
        };
      });
    },
    [],
  );

  const hasActiveOrdersOrPositions = useMemo(
    () => positions.some((p) => p.status === 'OPEN' || p.status === 'PENDING'),
    [positions],
  );

  const liveTickState = useLivePriceTicks({
    symbols: liveTrackedSymbols,
    enabled: autoRefresh || hasActiveOrdersOrPositions,
    pollIntervalMs: 1000,
    onTick: handleIncomingLiveTick,
  });

  // Always resolve the freshest mark price across liveTickState, markPrices, and terminalData (handles BTCUSDT vs BTC/USDT)
  const getLiveMarkPrice = useCallback(
    (pos: DemoPosition): number => {
      const activeMap = terminalData
        ? { [normalizeTickSymbolKey(terminalData.symbol)]: terminalData.currentPrice }
        : undefined;
      return (
        resolveSymbolPrice(pos.symbol, liveTickState.prices, markPrices, activeMap) ??
        pos.entryPrice
      );
    },
    [liveTickState.prices, markPrices, terminalData],
  );

  const getTickDirectionForSymbol = useCallback(
    (sym: string): 'up' | 'down' | 'flat' => {
      const upper = normalizeTickSymbolKey(sym);
      const compact = upper.replace(/[/\-_]/g, '');
      return (
        liveTickState.directions[upper] ||
        liveTickState.directions[compact] ||
        liveTickState.directions[`${compact.replace(/USDT$/, '')}/USDT`] ||
        'flat'
      );
    },
    [liveTickState.directions],
  );

  // Clear AI research when symbol changes
  const handleSelectSymbol = (nextSymbol: string) => {
    const clean = nextSymbol.trim().toUpperCase();
    if (!clean) return;
    setSymbol(clean);
    setSymbolInput(clean);
    setIsSearchDropdownOpen(false);
    setActiveSuggestionIdx(-1);
    setDeepResearch(null);
    setAiError(null);
    setTpInput('');
    setSlInput('');
    setLimitPriceInput('');
  };

  const handleSubmitSymbolSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeSuggestionIdx >= 0 && combinedSuggestions[activeSuggestionIdx]) {
      handleSelectSymbol(combinedSuggestions[activeSuggestionIdx].symbol);
      return;
    }
    const raw = symbolInput.trim();
    if (!raw) return;
    const upper = raw.toUpperCase();
    const exactMatch = combinedSuggestions.find(
      (s) =>
        s.symbol.toUpperCase() === upper ||
        s.symbol.replace('/', '').replace('.JK', '').toUpperCase() === upper,
    );
    if (exactMatch) {
      handleSelectSymbol(exactMatch.symbol);
      return;
    }
    // Auto-fill: if user typed a natural name like "bca" or "emas" or "bitcoin", pick top fuzzy match!
    if (combinedSuggestions.length > 0) {
      handleSelectSymbol(combinedSuggestions[0].symbol);
      return;
    }
    handleSelectSymbol(raw);
  };

  // Automatic execution engine: Limit fills + TP / SL / Liquidation triggers across ALL open/pending positions
  useEffect(() => {
    const liveFx = terminalData?.fxUsdIdr || 16200;
    const activePositions = positions.filter(
      (p) => p.status === 'OPEN' || p.status === 'PENDING',
    );
    if (activePositions.length === 0) return;

    for (const pos of activePositions) {
      if (processingIdsRef.current.has(pos.id)) continue;
      const mark = getLiveMarkPrice(pos);
      const resolvedLive = resolveSymbolPrice(
        pos.symbol,
        liveTickState.prices,
        markPrices,
        terminalData ? { [normalizeTickSymbolKey(terminalData.symbol)]: terminalData.currentPrice } : undefined,
      );
      if (!Number.isFinite(mark) || mark <= 0 || resolvedLive === null) {
        continue;
      }

      // 1. Check PENDING Limit Fill
      if (pos.status === 'PENDING' && pos.limitPrice) {
        const shouldFill =
          pos.side === 'LONG' ? mark <= pos.limitPrice : mark >= pos.limitPrice;
        if (shouldFill) {
          processingIdsRef.current.add(pos.id);
          const fillEntry = mark;
          const nextLiq = computeLiquidationPrice(fillEntry, pos.side, pos.leverage);
          const notionalUsd = pos.marginUsd * pos.leverage;
          const fx = pos.currency === 'IDR' ? pos.fxUsdIdr || liveFx : 1;
          const nextQty = (notionalUsd * fx) / fillEntry;
          const updatedPos: DemoPosition = {
            ...pos,
            status: 'OPEN',
            entryPrice: fillEntry,
            quantity: nextQty,
            liquidationPrice: nextLiq,
            closeReason: 'ACTIVE',
          };

          const runFill = async () => {
            try {
              if (isDemoMode) {
                setDemoSimPositions((prev) => {
                  const next = prev.map((item) => (item.id === pos.id ? updatedPos : item));
                  saveDemoSimState(wallet, next);
                  return next;
                });
              } else {
                if (isVerifiedCloud && user) {
                  await updateDemoPositionRecord(user.uid, updatedPos);
                }
                setRealPositions((prev) => {
                  const next = prev.map((item) => (item.id === pos.id ? updatedPos : item));
                  if (!isVerifiedCloud) saveGuestState(wallet, next);
                  return next;
                });
              }
              setAccountNotice(
                `Order Limit ${pos.side} ${pos.symbol} tereksekusi pada ${formatPrice(fillEntry, pos.currency)}.`,
              );
            } finally {
              processingIdsRef.current.delete(pos.id);
            }
          };
          void runFill();
          continue;
        }
      }

      // 2. Check OPEN TP / SL / Liquidation
      if (pos.status === 'OPEN') {
        let triggerReason: DemoCloseReason | null = null;
        if (pos.liquidationPrice !== null && pos.liquidationPrice !== undefined && pos.liquidationPrice > 0) {
          if (
            (pos.side === 'LONG' && mark <= pos.liquidationPrice) ||
            (pos.side === 'SHORT' && mark >= pos.liquidationPrice)
          ) {
            triggerReason = 'LIQUIDATED';
          }
        }
        if (!triggerReason && pos.stopLossPrice && pos.stopLossPrice > 0) {
          if (
            (pos.side === 'LONG' && mark <= pos.stopLossPrice) ||
            (pos.side === 'SHORT' && mark >= pos.stopLossPrice)
          ) {
            triggerReason = 'SL';
          }
        }
        if (!triggerReason && pos.takeProfitPrice && pos.takeProfitPrice > 0) {
          if (
            (pos.side === 'LONG' && mark >= pos.takeProfitPrice) ||
            (pos.side === 'SHORT' && mark <= pos.takeProfitPrice)
          ) {
            triggerReason = 'TP';
          }
        }

        if (triggerReason) {
          processingIdsRef.current.add(pos.id);
          const { pnlUsd: rawPnl } = computePositionPnlUsd(pos, mark, liveFx);
          const finalPnl = triggerReason === 'LIQUIDATED' ? -pos.marginUsd : Math.max(-pos.marginUsd, rawPnl);
          const returnedUsd = Math.max(0, pos.marginUsd + finalPnl);
          const closedPos: DemoPosition = {
            ...pos,
            status: 'CLOSED',
            exitPrice: mark,
            realizedPnlUsd: Number(finalPnl.toFixed(4)),
            closeReason: triggerReason,
            closedAt: new Date().toISOString(),
          };

          const runAutoClose = async () => {
            try {
              const nextWallet: DemoAccountWallet = {
                ...wallet,
                balanceUsd: Number((wallet.balanceUsd + returnedUsd).toFixed(4)),
                realizedPnlUsd: Number((wallet.realizedPnlUsd + finalPnl).toFixed(4)),
                totalTrades: wallet.totalTrades + 1,
                winningTrades: wallet.winningTrades + (finalPnl > 0 ? 1 : 0),
                updatedAt: new Date().toISOString(),
              };

              if (isDemoMode) {
                setDemoSimWallet(nextWallet);
                setDemoSimPositions((prev) => {
                  const next = prev.map((item) => (item.id === pos.id ? closedPos : item));
                  saveDemoSimState(nextWallet, next);
                  return next;
                });
              } else {
                if (isVerifiedCloud && user) {
                  await closeDemoPositionBatch(user.uid, wallet, closedPos, nextWallet);
                }
                setRealWallet(nextWallet);
                setRealPositions((prev) => {
                  const next = prev.map((item) => (item.id === pos.id ? closedPos : item));
                  if (!isVerifiedCloud) saveGuestState(nextWallet, next);
                  return next;
                });
              }
              setAccountNotice(
                `Posisi ${pos.side} ${pos.symbol} otomatis ditutup (${triggerReason}) · PnL ${formatDisplayCurrency(
                  finalPnl,
                  normalizeCurrencyCode(wallet.displayCurrency || 'USD'),
                  fxRates,
                  true,
                )}.`,
              );
            } finally {
              processingIdsRef.current.delete(pos.id);
            }
          };
          void runAutoClose();
        }
      }
    }
  }, [terminalData, positions, wallet, isDemoMode, isVerifiedCloud, user, saveGuestState, saveDemoSimState, fxRates, getLiveMarkPrice, liveTickState.prices, markPrices]);

  const currentPrice = terminalData?.currentPrice || 0;
  const activeCurrency: AssetCurrency = terminalData?.currency || 'USD';
  const fxUsdIdr = terminalData?.fxUsdIdr || 16200;
  const walletCurrency = normalizeCurrencyCode(wallet.displayCurrency || 'USD');
  const formatWalletMoney = useCallback(
    (usdAmt: number, showSign = false) =>
      formatDisplayCurrency(usdAmt, walletCurrency, fxRates, showSign),
    [walletCurrency, fxRates],
  );

  // Derived Portfolio KPI metrics
  const openPositions = useMemo(() => positions.filter((p) => p.status === 'OPEN'), [positions]);
  const pendingPositions = useMemo(() => positions.filter((p) => p.status === 'PENDING'), [positions]);
  const closedPositions = useMemo(
    () => positions.filter((p) => p.status === 'CLOSED' || p.status === 'CANCELED'),
    [positions],
  );

  const portfolioStats = useMemo(() => {
    let lockedMargin = 0;
    let unrealizedPnl = 0;
    let liveFeedCount = 0;
    for (const p of openPositions) {
      lockedMargin += p.marginUsd;
      const mark = getLiveMarkPrice(p);
      if (
        resolveSymbolPrice(
          p.symbol,
          liveTickState.prices,
          markPrices,
          terminalData ? { [normalizeTickSymbolKey(terminalData.symbol)]: terminalData.currentPrice } : undefined,
        ) !== null
      ) {
        liveFeedCount += 1;
      }
      unrealizedPnl += computePositionPnlUsd(p, mark, fxUsdIdr).pnlUsd;
    }
    let pendingMargin = 0;
    for (const p of pendingPositions) {
      pendingMargin += p.marginUsd;
    }
    const equity = wallet.balanceUsd + lockedMargin + pendingMargin + unrealizedPnl;
    const winRate =
      wallet.totalTrades > 0 ? (wallet.winningTrades / wallet.totalTrades) * 100 : 0;
    return {
      lockedMargin,
      pendingMargin,
      unrealizedPnl,
      equity,
      winRate,
      liveFeedCount,
    };
  }, [openPositions, pendingPositions, wallet, getLiveMarkPrice, liveTickState.prices, markPrices, terminalData, fxUsdIdr]);

  // Real-time flash direction whenever aggregate Floating PnL moves
  const prevPnlRef = useRef<number>(0);
  const [pnlFlashDir, setPnlFlashDir] = useState<'up' | 'down' | 'flat'>('flat');
  useEffect(() => {
    const curr = portfolioStats.unrealizedPnl;
    const prev = prevPnlRef.current;
    if (curr === prev) return;
    setPnlFlashDir(curr > prev ? 'up' : 'down');
    prevPnlRef.current = curr;
    const t = window.setTimeout(() => setPnlFlashDir('flat'), 480);
    return () => window.clearTimeout(t);
  }, [portfolioStats.unrealizedPnl]);

  // Pre-order Risk Preview (marginInput is typed in user's walletCurrency, converted smoothly to USD)
  const orderPreview = useMemo(() => {
    const marginDisplay = Number(marginInput) || 0;
    const marginUsd = convertDisplayToUsd(marginDisplay, walletCurrency, fxRates);
    const parsedLimit = Number(limitPriceInput) || 0;
    const effectiveEntry = orderType === 'LIMIT' && parsedLimit > 0 ? parsedLimit : currentPrice;
    const tp = Number(tpInput) || 0;
    const sl = Number(slInput) || 0;

    const notionalUsd = marginUsd * leverage;
    const fx = activeCurrency === 'IDR' ? fxUsdIdr : 1;
    const quantity = effectiveEntry > 0 ? (notionalUsd * fx) / effectiveEntry : 0;
    const liqPrice = computeLiquidationPrice(effectiveEntry, side, leverage);

    let estTpProfitUsd = 0;
    if (tp > 0 && effectiveEntry > 0 && quantity > 0) {
      const tpDiff = side === 'LONG' ? tp - effectiveEntry : effectiveEntry - tp;
      estTpProfitUsd = (tpDiff * quantity) / fx;
    }

    let estSlLossUsd = 0;
    if (sl > 0 && effectiveEntry > 0 && quantity > 0) {
      const slDiff = side === 'LONG' ? effectiveEntry - sl : sl - effectiveEntry;
      estSlLossUsd = (slDiff * quantity) / fx;
    }

    const rrRatio =
      estTpProfitUsd > 0 && estSlLossUsd > 0 ? estTpProfitUsd / estSlLossUsd : null;

    let validationMsg: string | null = null;
    if (wallet.balanceUsd <= 0) {
      validationMsg = isDemoMode
        ? 'Saldo Demo masih $0.00. Ketik nominal saldo baru Anda pada panel Atur Saldo Demo di atas.'
        : 'Wajib Top Up Sebelum Trading: Saldo akun Real Anda masih $0.00. Lakukan Top Up (disetujui Admin) atau beralih ke Mode Demo.';
    } else if (marginUsd <= 0) {
      validationMsg = `Masukkan nominal margin (${walletCurrency}) lebih dari 0.`;
    } else if (marginUsd > wallet.balanceUsd + 1e-6) {
      validationMsg = 'Saldo trading tidak mencukupi untuk margin ini.';
    } else if (effectiveEntry <= 0) {
      validationMsg = 'Menunggu harga pasar live atau isi harga limit valid.';
    } else if (tp > 0) {
      if (side === 'LONG' && tp <= effectiveEntry) {
        validationMsg = 'Untuk LONG, Take Profit harus lebih tinggi dari harga Entry.';
      } else if (side === 'SHORT' && tp >= effectiveEntry) {
        validationMsg = 'Untuk SHORT, Take Profit harus lebih rendah dari harga Entry.';
      }
    }
    if (!validationMsg && sl > 0 && effectiveEntry > 0) {
      if (side === 'LONG' && sl >= effectiveEntry) {
        validationMsg = 'Untuk LONG, Stop Loss harus lebih rendah dari harga Entry.';
      } else if (side === 'SHORT' && sl <= effectiveEntry) {
        validationMsg = 'Untuk SHORT, Stop Loss harus lebih tinggi dari harga Entry.';
      } else if (liqPrice !== null) {
        if ((side === 'LONG' && sl <= liqPrice) || (side === 'SHORT' && sl >= liqPrice)) {
          validationMsg = `Peringatan: Stop Loss berada melewati harga likuidasi (${formatPrice(liqPrice, activeCurrency)}).`;
        }
      }
    }

    return {
      marginUsd,
      effectiveEntry,
      notionalUsd,
      quantity,
      liqPrice,
      tp,
      sl,
      estTpProfitUsd,
      estSlLossUsd,
      rrRatio,
      validationMsg,
      canSubmit:
        wallet.balanceUsd > 0 &&
        marginUsd > 0 &&
        marginUsd <= wallet.balanceUsd + 1e-6 &&
        effectiveEntry > 0 &&
        !(side === 'LONG' && tp > 0 && tp <= effectiveEntry) &&
        !(side === 'SHORT' && tp > 0 && tp >= effectiveEntry) &&
        !(side === 'LONG' && sl > 0 && sl >= effectiveEntry) &&
        !(side === 'SHORT' && sl > 0 && sl <= effectiveEntry),
    };
  }, [
    marginInput,
    walletCurrency,
    fxRates,
    limitPriceInput,
    orderType,
    currentPrice,
    tpInput,
    slInput,
    leverage,
    activeCurrency,
    fxUsdIdr,
    side,
    wallet.balanceUsd,
  ]);

  const handleAutoAtrTargets = () => {
    if (!terminalData || currentPrice <= 0) return;
    const entry = orderType === 'LIMIT' && Number(limitPriceInput) > 0 ? Number(limitPriceInput) : currentPrice;
    const atr = Math.max(terminalData.technicals.atr14 || entry * 0.015, entry * 0.006);
    const slDist = atr * 1.4;
    const tpDist = slDist * 2.2;
    if (side === 'LONG') {
      setSlInput(String(roundToTick(Math.max(entry * 0.05, entry - slDist), entry)));
      setTpInput(String(roundToTick(entry + tpDist, entry)));
    } else {
      setSlInput(String(roundToTick(entry + slDist, entry)));
      setTpInput(String(roundToTick(Math.max(entry * 0.05, entry - tpDist), entry)));
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrderError(null);
    if (wallet.balanceUsd <= 0) {
      if (isDemoMode) {
        setOrderError('Saldo Demo masih $0.00. Silakan ketik nominal saldo Demo Anda pada panel di atas.');
        setShowResetPicker(true);
      } else {
        setOrderError('Wajib Top Up Sebelum Trading: Saldo Real Anda masih $0.00. Silakan ajukan Top Up terlebih dahulu atau gunakan Mode Demo.');
        setShowTopupModal(true);
      }
      return;
    }
    if (!terminalData || !orderPreview.canSubmit) {
      setOrderError(orderPreview.validationMsg || 'Parameter order belum lengkap.');
      return;
    }

    setIsSubmittingOrder(true);
    try {
      const nowIso = new Date().toISOString();
      const posId = `${isDemoMode ? 'demo' : 'live'}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const isPending = orderType === 'LIMIT';

      const newPos: DemoPosition = {
        id: posId,
        userId: user?.uid || 'guest',
        symbol: terminalData.symbol,
        assetName: terminalData.name,
        assetClass: terminalData.assetClass,
        currency: terminalData.currency,
        side,
        orderType,
        status: isPending ? 'PENDING' : 'OPEN',
        leverage,
        marginUsd: Number(orderPreview.marginUsd.toFixed(4)),
        notionalUsd: Number(orderPreview.notionalUsd.toFixed(4)),
        quantity: orderPreview.quantity,
        entryPrice: orderPreview.effectiveEntry,
        limitPrice: isPending ? orderPreview.effectiveEntry : null,
        takeProfitPrice: orderPreview.tp > 0 ? orderPreview.tp : null,
        stopLossPrice: orderPreview.sl > 0 ? orderPreview.sl : null,
        liquidationPrice: orderPreview.liqPrice,
        exitPrice: null,
        realizedPnlUsd: null,
        fxUsdIdr,
        closeReason: 'ACTIVE',
        timeframe,
        openedAt: nowIso,
        closedAt: null,
      };

      const nextBalanceUsd = Math.max(0, Number((wallet.balanceUsd - newPos.marginUsd).toFixed(4)));

      if (isDemoMode) {
        const nextWallet = { ...wallet, balanceUsd: nextBalanceUsd, updatedAt: nowIso };
        const nextPositions = [newPos, ...positions];
        setDemoSimWallet(nextWallet);
        setDemoSimPositions(nextPositions);
        saveDemoSimState(nextWallet, nextPositions);
      } else if (isVerifiedCloud && user) {
        const result = await openDemoPositionBatch(user.uid, wallet, newPos, nextBalanceUsd);
        setRealWallet(result.wallet);
        setRealPositions((prev) => [result.position, ...prev]);
      } else {
        const nextWallet = { ...wallet, balanceUsd: nextBalanceUsd, updatedAt: nowIso };
        const nextPositions = [newPos, ...positions];
        setRealWallet(nextWallet);
        setRealPositions(nextPositions);
        saveGuestState(nextWallet, nextPositions);
      }

      setBlotterTab(isPending ? 'pending' : 'open');
      setAccountNotice(
        isPending
          ? `[${isDemoMode ? 'DEMO' : 'REAL'}] Order Limit ${side} ${terminalData.symbol} dipasang di ${formatPrice(orderPreview.effectiveEntry, activeCurrency)}.`
          : `[${isDemoMode ? 'DEMO' : 'REAL'}] Posisi ${side} ${terminalData.symbol} (${leverage}x) dibuka di ${formatPrice(orderPreview.effectiveEntry, activeCurrency)}.`,
      );
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Gagal membuka posisi trading.');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handleQuickMarketTrade = async (quickSide: TradeSide, quickLev: number = leverage) => {
    if (!terminalData || !terminalData.currentPrice) return;
    if (wallet.balanceUsd <= 0) {
      if (isDemoMode) {
        setAccountNotice('Saldo Demo masih $0.00. Ketik saldo Demo baru pada panel Atur Saldo Demo di atas.');
        setShowResetPicker(true);
      } else {
        setAccountNotice(
          'Wajib Top Up Sebelum Trading: Saldo akun trading Anda masih $0.00. Silakan lakukan Top Up terlebih dahulu atau coba Akun Demo.',
        );
        setShowTopupModal(true);
      }
      return;
    }
    const currentPrice = terminalData.currentPrice;
    const availableBal = wallet.balanceUsd;
    if (availableBal <= 5) {
      if (isDemoMode) {
        setAccountNotice(
          `Saldo Demo tidak mencukupi (minimal ${formatWalletMoney(5)}). Ketik saldo lebih besar di panel Atur Saldo Demo.`,
        );
        setShowResetPicker(true);
      } else {
        setAccountNotice(
          `Saldo tidak mencukupi untuk Quick Trade (minimal ${formatWalletMoney(5)}). Silakan lakukan Top Up terlebih dahulu.`,
        );
        setShowTopupModal(true);
      }
      return;
    }
    // Allocate 10% of balance, minimum $50 (or availableBal if less), capped at availableBal
    const targetMarginUsd = Math.min(availableBal, Math.max(50, Number((availableBal * 0.1).toFixed(2))));
    const notionalUsd = targetMarginUsd * quickLev;
    const priceInUsd = terminalData.currency === 'IDR' ? currentPrice / (fxUsdIdr || 16000) : currentPrice;
    const quantity = Number((notionalUsd / priceInUsd).toFixed(6));

    const nowIso = new Date().toISOString();
    const posId = `${isDemoMode ? 'demo' : 'live'}_quick_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const maintenanceRate = 0.005;
    const liqBuffer = (priceInUsd * (1 - maintenanceRate)) / quickLev;
    const liqPrice =
      quickSide === 'LONG'
        ? Math.max(0, priceInUsd - liqBuffer)
        : priceInUsd + liqBuffer;
    const liqPriceNative = terminalData.currency === 'IDR' ? liqPrice * (fxUsdIdr || 16000) : liqPrice;

    const newPos: DemoPosition = {
      id: posId,
      userId: user?.uid || 'guest',
      symbol: terminalData.symbol,
      assetName: terminalData.name,
      assetClass: terminalData.assetClass,
      currency: terminalData.currency,
      side: quickSide,
      orderType: 'MARKET',
      status: 'OPEN',
      leverage: quickLev,
      marginUsd: Number(targetMarginUsd.toFixed(4)),
      notionalUsd: Number(notionalUsd.toFixed(4)),
      quantity,
      entryPrice: currentPrice,
      limitPrice: null,
      takeProfitPrice: null,
      stopLossPrice: null,
      liquidationPrice: Number(liqPriceNative.toFixed(2)),
      exitPrice: null,
      realizedPnlUsd: null,
      fxUsdIdr,
      closeReason: 'ACTIVE',
      timeframe,
      openedAt: nowIso,
      closedAt: null,
    };

    const nextBalanceUsd = Math.max(0, Number((wallet.balanceUsd - newPos.marginUsd).toFixed(4)));

    try {
      if (isDemoMode) {
        const nextWallet = { ...wallet, balanceUsd: nextBalanceUsd, updatedAt: nowIso };
        const nextPositions = [newPos, ...positions];
        setDemoSimWallet(nextWallet);
        setDemoSimPositions(nextPositions);
        saveDemoSimState(nextWallet, nextPositions);
      } else if (isVerifiedCloud && user) {
        const result = await openDemoPositionBatch(user.uid, wallet, newPos, nextBalanceUsd);
        setRealWallet(result.wallet);
        setRealPositions((prev) => [result.position, ...prev]);
      } else {
        const nextWallet = { ...wallet, balanceUsd: nextBalanceUsd, updatedAt: nowIso };
        const nextPositions = [newPos, ...positions];
        setRealWallet(nextWallet);
        setRealPositions(nextPositions);
        saveGuestState(nextWallet, nextPositions);
      }

      setBlotterTab('open');
      setAccountNotice(
        `⚡ [${isDemoMode ? 'DEMO' : 'REAL'}] Quick Trade 1-Click: ${quickSide} ${terminalData.symbol} (${quickLev}x) di ${formatPrice(currentPrice, terminalData.currency)} [Margin: ${formatWalletMoney(targetMarginUsd)}].`,
      );
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Gagal mengeksekusi 1-Click Trade.');
    }
  };

  const handleClosePositionManual = async (pos: DemoPosition) => {
    const mark = getLiveMarkPrice(pos);
    const { pnlUsd } = computePositionPnlUsd(pos, mark, fxUsdIdr);
    const boundedPnl = Math.max(-pos.marginUsd, pnlUsd);
    const returnedUsd = Math.max(0, pos.marginUsd + boundedPnl);
    const nowIso = new Date().toISOString();

    const closedPos: DemoPosition = {
      ...pos,
      status: 'CLOSED',
      exitPrice: mark,
      realizedPnlUsd: Number(boundedPnl.toFixed(4)),
      closeReason: 'MANUAL',
      closedAt: nowIso,
    };

    const nextWallet: DemoAccountWallet = {
      ...wallet,
      balanceUsd: Number((wallet.balanceUsd + returnedUsd).toFixed(4)),
      realizedPnlUsd: Number((wallet.realizedPnlUsd + boundedPnl).toFixed(4)),
      totalTrades: wallet.totalTrades + 1,
      winningTrades: wallet.winningTrades + (boundedPnl > 0 ? 1 : 0),
      updatedAt: nowIso,
    };

    try {
      if (isDemoMode) {
        setDemoSimWallet(nextWallet);
        setDemoSimPositions((prev) => {
          const next = prev.map((p) => (p.id === pos.id ? closedPos : p));
          saveDemoSimState(nextWallet, next);
          return next;
        });
      } else {
        if (isVerifiedCloud && user) {
          await closeDemoPositionBatch(user.uid, wallet, closedPos, nextWallet);
        }
        setRealWallet(nextWallet);
        setRealPositions((prev) => {
          const next = prev.map((p) => (p.id === pos.id ? closedPos : p));
          if (!isVerifiedCloud) saveGuestState(nextWallet, next);
          return next;
        });
      }
      setAccountNotice(
        `Posisi ${pos.side} ${pos.symbol} ditutup pada ${formatPrice(mark, pos.currency)} · PnL ${formatWalletMoney(boundedPnl, true)}.`,
      );
    } catch (err) {
      setAccountNotice(err instanceof Error ? err.message : 'Gagal menutup posisi.');
    }
  };

  const handleCancelPending = async (pos: DemoPosition) => {
    const nowIso = new Date().toISOString();
    const canceledPos: DemoPosition = {
      ...pos,
      status: 'CANCELED',
      closeReason: 'CANCELED',
      realizedPnlUsd: 0,
      closedAt: nowIso,
    };
    const nextWallet: DemoAccountWallet = {
      ...wallet,
      balanceUsd: Number((wallet.balanceUsd + pos.marginUsd).toFixed(4)),
      updatedAt: nowIso,
    };
    try {
      if (isDemoMode) {
        setDemoSimWallet(nextWallet);
        setDemoSimPositions((prev) => {
          const next = prev.map((p) => (p.id === pos.id ? canceledPos : p));
          saveDemoSimState(nextWallet, next);
          return next;
        });
      } else {
        if (isVerifiedCloud && user) {
          await closeDemoPositionBatch(user.uid, wallet, canceledPos, nextWallet);
        }
        setRealWallet(nextWallet);
        setRealPositions((prev) => {
          const next = prev.map((p) => (p.id === pos.id ? canceledPos : p));
          if (!isVerifiedCloud) saveGuestState(nextWallet, next);
          return next;
        });
      }
    } catch (err) {
      setAccountNotice(err instanceof Error ? err.message : 'Gagal membatalkan order.');
    }
  };

  const handleSaveEditedTpSl = async (pos: DemoPosition) => {
    const nextTp = Number(editTpValue) > 0 ? Number(editTpValue) : null;
    const nextSl = Number(editSlValue) > 0 ? Number(editSlValue) : null;
    const updated: DemoPosition = {
      ...pos,
      takeProfitPrice: nextTp,
      stopLossPrice: nextSl,
    };
    try {
      if (isDemoMode) {
        setDemoSimPositions((prev) => {
          const next = prev.map((p) => (p.id === pos.id ? updated : p));
          saveDemoSimState(wallet, next);
          return next;
        });
      } else {
        if (isVerifiedCloud && user) {
          await updateDemoPositionRecord(user.uid, updated);
        }
        setRealPositions((prev) => {
          const next = prev.map((p) => (p.id === pos.id ? updated : p));
          if (!isVerifiedCloud) saveGuestState(wallet, next);
          return next;
        });
      }
      setEditingPosId(null);
    } catch (err) {
      setAccountNotice(err instanceof Error ? err.message : 'Gagal memperbarui TP/SL.');
    }
  };

  const ensureRateForCurrency = useCallback(
    async (currencyCode: string): Promise<Record<string, number>> => {
      const code = normalizeCurrencyCode(currencyCode);
      if (fxRates[code]) return fxRates;
      try {
        const res = await fetch(`/api/fx/rates?code=${encodeURIComponent(code)}`);
        if (res.ok) {
          const json = (await res.json()) as { rates?: Record<string, number> };
          if (json?.rates) {
            const next = { ...fxRates, ...json.rates, USD: 1 };
            setFxRates(next);
            return next;
          }
        }
      } catch {
        // Fallback smoothly
      }
      return fxRates;
    },
    [fxRates],
  );

  const handleApplyCustomWalletBalance = async (
    resetAccount = false,
    presetOverride?: { currency: string; amount: number },
  ) => {
    const cleanCode = normalizeCurrencyCode(
      presetOverride ? presetOverride.currency : customCurrencyDraft,
    );
    const parsedDisplay = presetOverride
      ? presetOverride.amount
      : Number(customBalanceDraft.replace(/,/g, '').trim());
    if (!Number.isFinite(parsedDisplay) || parsedDisplay <= 0) {
      setAccountNotice('Masukkan nominal saldo yang valid lebih besar dari 0.');
      return;
    }

    if (presetOverride) {
      setCustomCurrencyDraft(cleanCode);
      setCustomBalanceDraft(String(parsedDisplay));
    }

    const latestRates = await ensureRateForCurrency(cleanCode);
    const amountUsd = Math.max(1, convertDisplayToUsd(parsedDisplay, cleanCode, latestRates));
    const nowIso = new Date().toISOString();

    try {
      if (isDemoMode) {
        if (resetAccount) {
          const nextW: DemoAccountWallet = {
            id: 'demo_sim',
            userId: user?.uid || 'guest',
            balanceUsd: amountUsd,
            initialBalanceUsd: amountUsd,
            realizedPnlUsd: 0,
            totalTrades: 0,
            winningTrades: 0,
            resetCount: demoSimWallet.resetCount + 1,
            displayCurrency: cleanCode,
            updatedAt: nowIso,
          };
          const nextPositions = demoSimPositions.map((p) =>
            p.status === 'OPEN' || p.status === 'PENDING'
              ? { ...p, status: 'CANCELED' as const, closeReason: 'CANCELED' as const, closedAt: nowIso }
              : p,
          );
          setDemoSimWallet(nextW);
          setDemoSimPositions(nextPositions);
          saveDemoSimState(nextW, nextPositions);
          setMarginInput(String(Math.max(1, Number((parsedDisplay * 0.05).toFixed(2)))));
          setAccountNotice(
            `Akun Demo diset ulang ke ${formatDisplayCurrency(amountUsd, cleanCode, latestRates)} (${cleanCode}).`,
          );
        } else {
          const nextW: DemoAccountWallet = {
            ...demoSimWallet,
            balanceUsd: amountUsd,
            initialBalanceUsd: amountUsd,
            displayCurrency: cleanCode,
            updatedAt: nowIso,
          };
          setDemoSimWallet(nextW);
          saveDemoSimState(nextW, demoSimPositions);
          setMarginInput(String(Math.max(1, Number((parsedDisplay * 0.05).toFixed(2)))));
          setAccountNotice(
            `Saldo Demo diperbarui bebas ke ${formatDisplayCurrency(amountUsd, cleanCode, latestRates)} (${cleanCode}).`,
          );
        }
        return;
      }

      // Real mode currency-display switch only or fallback
      setShowResetPicker(false);
      if (resetAccount) {
        const activeIds = realPositions
          .filter((p) => p.status === 'OPEN' || p.status === 'PENDING')
          .map((p) => p.id);
        if (isVerifiedCloud && user) {
          const nextW = await resetDemoAccountBatch(
            user.uid,
            amountUsd,
            realWallet.resetCount,
            activeIds,
            cleanCode,
          );
          setRealWallet(nextW);
          setRealPositions((prev) =>
            prev.map((p) =>
              p.status === 'OPEN' || p.status === 'PENDING'
                ? { ...p, status: 'CANCELED' as const, closeReason: 'CANCELED' as const, closedAt: nowIso }
                : p,
            ),
          );
        } else {
          const nextW: DemoAccountWallet = {
            id: 'default',
            userId: 'guest',
            balanceUsd: amountUsd,
            initialBalanceUsd: amountUsd,
            realizedPnlUsd: 0,
            totalTrades: 0,
            winningTrades: 0,
            resetCount: realWallet.resetCount + 1,
            displayCurrency: cleanCode,
            updatedAt: nowIso,
          };
          const nextPositions = realPositions.map((p) =>
            p.status === 'OPEN' || p.status === 'PENDING'
              ? { ...p, status: 'CANCELED' as const, closeReason: 'CANCELED' as const, closedAt: nowIso }
              : p,
          );
          setRealWallet(nextW);
          setRealPositions(nextPositions);
          saveGuestState(nextW, nextPositions);
        }
      } else {
        if (isVerifiedCloud && user) {
          const nextW = await updateDemoWalletCustomBalance(user.uid, realWallet, realWallet.balanceUsd, cleanCode);
          setRealWallet(nextW);
        } else {
          const nextW: DemoAccountWallet = {
            ...realWallet,
            displayCurrency: cleanCode,
            updatedAt: nowIso,
          };
          setRealWallet(nextW);
          saveGuestState(nextW, realPositions);
        }
        setAccountNotice(`Mata uang tampilan akun Real diatur ke ${cleanCode}.`);
      }
    } catch (err) {
      setAccountNotice(err instanceof Error ? err.message : 'Gagal memperbarui saldo akun.');
    }
  };

  const handleApplyPublishedStrategyToChart = async (strat: PublishedTechnicalStrategy) => {
    setSymbol(strat.symbol);
    setSymbolInput(strat.symbol);
    setTimeframe(TERMINAL_TIMEFRAMES.includes(strat.timeframe) ? strat.timeframe : '4H');
    setSide(strat.bias);
    setOrderType('LIMIT');
    setLimitPriceInput(String(strat.entryPrice));
    setSlInput(String(strat.stopLossPrice));
    setTpInput(String(strat.takeProfitPrice));
    setActiveChartStrategy({
      id: strat.id,
      title: strat.title,
      authorDisplayName: strat.authorDisplayName,
      bias: strat.bias,
      overlays: strat.overlays,
      subPanes: strat.subPanes,
      entryPrice: strat.entryPrice,
      stopLossPrice: strat.stopLossPrice,
      takeProfitPrice: strat.takeProfitPrice,
      appliedAt: Date.now(),
    });
    setAccountNotice(
      `Strategi "${strat.title}" diterapkan ke chart ${strat.symbol} (${strat.timeframe}) beserta indikator & Order Ticket!`,
    );

    if (isVerifiedCloud && user && !strat.id.startsWith('strat_local_')) {
      try {
        const updated = await incrementPublishedStrategyUsage(strat);
        setPublishedStrategies((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      } catch {
        // Non-blocking usage increment
      }
    }
  };

  const handleUpvotePublishedStrategy = async (strat: PublishedTechnicalStrategy) => {
    if (!isVerifiedCloud || !user || strat.id.startsWith('strat_local_')) {
      setPublishedStrategies((prev) =>
        prev.map((s) => (s.id === strat.id ? { ...s, upvotes: s.upvotes + 1 } : s)),
      );
      return;
    }
    try {
      const updated = await upvotePublishedStrategy(strat);
      setPublishedStrategies((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    } catch {
      // Ignore duplicate / offline error
    }
  };

  const handleRunDeepResearch = async () => {
    setIsLoadingAi(true);
    setAiError(null);
    setResearchTab('ai');
    try {
      const res = await fetch('/api/research/deep-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbol, timeframe }),
      });
      const data = (await res.json()) as DeepResearchReport & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menjalankan riset mendalam AI.');
      }
      setDeepResearch(data);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal memproses riset mendalam.');
    } finally {
      setIsLoadingAi(false);
    }
  };

  const handleApplyResearchSetup = (report: DeepResearchReport) => {
    const nextSide: TradeSide = report.recommendedBias === 'SHORT' ? 'SHORT' : 'LONG';
    setSide(nextSide);
    if (report.suggestedEntry > 0) {
      setOrderType('LIMIT');
      setLimitPriceInput(String(report.suggestedEntry));
    }
    if (report.suggestedTp2 > 0) {
      setTpInput(String(report.suggestedTp2));
    } else if (report.suggestedTp1 > 0) {
      setTpInput(String(report.suggestedTp1));
    }
    if (report.suggestedStopLoss > 0) {
      setSlInput(String(report.suggestedStopLoss));
    }
    setAccountNotice(
      `Setup AI (${nextSide}) diterapkan ke Order Ticket dengan Entry ${formatPrice(report.suggestedEntry, activeCurrency)}.`,
    );
  };

  const actionColor = (action: string) => {
    if (action.includes('Beli')) return 'text-emerald-600 dark:text-emerald-400';
    if (action.includes('Jual')) return 'text-rose-600 dark:text-rose-400';
    return 'text-slate-500 dark:text-slate-400';
  };

  const chartActivePositions = useMemo(
    () =>
      positions.filter(
        (p) =>
          p.symbol.toUpperCase() === (terminalData?.symbol || symbol).toUpperCase() &&
          (p.status === 'OPEN' || p.status === 'PENDING'),
      ),
    [positions, terminalData?.symbol, symbol],
  );

  return (
    <div className="space-y-6">
      {/* Asset Search & Terminal Control Toolbar + Real vs Demo Switcher */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2 max-w-3xl">
            {/* Prominent Mode Switcher: Real hidden unless Admin allowlisted */}
            {canAccessLiveTrading ? (
              <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => handleSwitchTradingMode('real')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    !isDemoMode
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Trading Live (Akun Real)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchTradingMode('demo')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    isDemoMode
                      ? 'bg-amber-500 text-slate-950 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Akun Demo (Saldo Bebas Ketik)</span>
                </button>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Trading Demo (Simulasi — Saldo Bebas Ketik)</span>
              </div>
            )}

            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
                {isDemoMode
                  ? 'Trading Demo (Akun Simulasi) & Riset Multi-Aset Pro'
                  : 'Trading Live (Akun Real) & Riset Multi-Aset Pro'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                {isDemoMode
                  ? 'Terminal trading profesional lengkap (grafik all-time, indikator, order book, limit/market, TP/SL) dengan saldo simulasi yang bebas Anda ketik kapan saja.'
                  : 'Terminal trading live (real) real-time dengan kalkulasi indikator kuantitatif, fundamental, order book, top up terverifikasi admin, dan riset AI terhubung ke pencarian web.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div ref={searchBoxRef} className="relative">
              <form onSubmit={handleSubmitSymbolSearch} className="flex items-center gap-1.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={symbolInput}
                    onFocus={() => setIsSearchDropdownOpen(true)}
                    onChange={(e) => {
                      setSymbolInput(e.target.value);
                      setIsSearchDropdownOpen(true);
                      setActiveSuggestionIdx(-1);
                    }}
                    onKeyDown={(e) => {
                      if (!isSearchDropdownOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
                        setIsSearchDropdownOpen(true);
                        return;
                      }
                      if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        setActiveSuggestionIdx((prev) =>
                          combinedSuggestions.length === 0 ? -1 : (prev + 1) % combinedSuggestions.length,
                        );
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        setActiveSuggestionIdx((prev) =>
                          combinedSuggestions.length === 0
                            ? -1
                            : (prev - 1 + combinedSuggestions.length) % combinedSuggestions.length,
                        );
                      } else if (e.key === 'Escape') {
                        setIsSearchDropdownOpen(false);
                      }
                    }}
                    placeholder="Cari nama/ticker (bca, emas, bitcoin, nvda...)"
                    aria-label="Simbol atau nama aset terminal"
                    autoComplete="off"
                    className="w-56 sm:w-72 pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                >
                  Buka
                </button>
              </form>

              {isSearchDropdownOpen && (
                <div
                  role="listbox"
                  className="absolute left-0 top-full mt-1.5 w-80 sm:w-[420px] z-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
                >
                  <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Katalog {LOCAL_ASSET_CATALOG.length}+ Aset Global &amp; Pencarian Live</span>
                    {isSearchingAssets && <span>Mencari live...</span>}
                  </div>
                  <div className="px-2 py-1.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1 overflow-x-auto">
                    {DEMO_ASSET_FILTER_TABS.map((tab) => {
                      const active = assetCategoryFilter === tab;
                      return (
                        <button
                          key={tab}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setAssetCategoryFilter(tab);
                            setActiveSuggestionIdx(-1);
                          }}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                            active
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          {tab}
                        </button>
                      );
                    })}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
                    {combinedSuggestions.map((item, idx) => {
                      const isActive = idx === activeSuggestionIdx;
                      return (
                        <button
                          key={`${item.symbol}-${idx}`}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectSymbol(item.symbol);
                          }}
                          onMouseEnter={() => setActiveSuggestionIdx(idx)}
                          className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                            isActive
                              ? 'bg-emerald-50 dark:bg-emerald-950/40'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100 truncate">
                              {item.symbol}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {item.name}
                            </div>
                          </div>
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                            {item.assetClass}
                          </span>
                        </button>
                      );
                    })}
                    {symbolInput.trim().length >= 1 &&
                      !combinedSuggestions.some(
                        (s) => s.symbol.toUpperCase() === symbolInput.trim().toUpperCase(),
                      ) && (
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectSymbol(symbolInput.trim().toUpperCase());
                          }}
                          className="w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 bg-emerald-50/50 dark:bg-emerald-950/20 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300 truncate">
                              Buka Simbol Kustom &ldquo;{symbolInput.trim().toUpperCase()}&rdquo;
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              Ambil harga live langsung (Saham US/Global, IDX, ETF, Crypto)
                            </div>
                          </div>
                          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                            Live →
                          </span>
                        </button>
                      )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                autoRefresh
                  ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>{autoRefresh ? 'Live 5d Aktif' : 'Live Dijeda'}</span>
            </button>

            <button
              type="button"
              onClick={() => void fetchTerminalData(symbol, timeframe, false)}
              disabled={isLoadingChart}
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
              title="Segarkan harga & indikator"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingChart ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>
          </div>
        </div>

        {/* Preset Assets & Timeframe Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800 min-w-0">
          <div className="flex-1 min-w-0">
            <ScrollableSubMenu trackClassName="gap-1.5 py-0.5" ariaLabel="Preset aset cepat">
              {PRESET_SYMBOLS.map((preset) => {
                const isSelected = symbol.toUpperCase() === preset.label.toUpperCase();
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleSelectSymbol(preset.label)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-mono font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </ScrollableSubMenu>
          </div>

          <div className="lg:w-auto max-w-full min-w-0 shrink-0">
            <ScrollableSubMenu
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800"
              trackClassName="gap-0.5"
              ariaLabel="Timeframe grafik"
            >
              {TERMINAL_TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    timeframe === tf
                      ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </ScrollableSubMenu>
          </div>
        </div>
      </section>

      {/* 4-Column Portfolio KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {isDemoMode ? 'Saldo Bebas Demo' : 'Saldo Bebas Real'}
            </span>
            <span
              className={`text-[11px] font-mono font-semibold ${
                isDemoMode ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {isDemoMode ? `DEMO · ${walletCurrency}` : walletCurrency}
            </span>
          </div>
          <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1">
            {formatWalletMoney(wallet.balanceUsd)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            {walletCurrency === 'USD'
              ? `≈ Rp ${Math.round(wallet.balanceUsd * fxUsdIdr).toLocaleString('id-ID')}`
              : `≈ ${formatUsd(wallet.balanceUsd)} USD`}
          </div>
        </div>

        <div
          className={`rounded-xl border bg-white dark:bg-slate-900 p-4 transition-colors duration-200 ${
            pnlFlashDir === 'up'
              ? 'border-emerald-500/50 bg-emerald-500/[0.04]'
              : pnlFlashDir === 'down'
              ? 'border-rose-500/50 bg-rose-500/[0.04]'
              : 'border-slate-200 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">Ekuitas & Floating PnL</span>
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-mono font-semibold ${
                liveTickState.wsConnected
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              <span className="relative flex h-2 w-2">
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    liveTickState.wsConnected ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${
                    liveTickState.wsConnected ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
              </span>
              {liveTickState.wsConnected ? 'LIVE WS' : 'SYNC 1S'}
              {liveTickState.tickCount > 0 ? ` · #${liveTickState.tickCount}` : ''}
            </span>
          </div>
          <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1 transition-colors duration-150">
            {formatWalletMoney(portfolioStats.equity)}
          </div>
          <div
            className={`text-xs font-mono font-semibold tabular-nums mt-0.5 transition-colors duration-150 flex flex-wrap items-center gap-1 ${
              portfolioStats.unrealizedPnl > 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : portfolioStats.unrealizedPnl < 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <span>
              {pnlFlashDir === 'up' ? '▲ ' : pnlFlashDir === 'down' ? '▼ ' : ''}
              Floating: {formatWalletMoney(portfolioStats.unrealizedPnl, true)}
            </span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-500 dark:text-slate-400 font-normal">
              Terkunci: {formatWalletMoney(portfolioStats.lockedMargin + portfolioStats.pendingMargin)}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Realisasi PnL & Win Rate</div>
          <div
            className={`text-xl font-bold font-mono tabular-nums mt-1 ${
              wallet.realizedPnlUsd >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatWalletMoney(wallet.realizedPnlUsd, true)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            Win Rate {portfolioStats.winRate.toFixed(1)}% ({wallet.winningTrades}/{wallet.totalTrades} trade)
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {isDemoMode ? 'Mode Simulasi' : 'Akun & Mata Uang'}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
              {isDemoMode ? (
                <>
                  <HardDrive className="w-3.5 h-3.5 text-amber-500" />
                  <span>Simulasi Demo Lokal</span>
                </>
              ) : isVerifiedCloud ? (
                <>
                  <Cloud className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Cloud Sync</span>
                </>
              ) : (
                <>
                  <HardDrive className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Mode Tamu</span>
                </>
              )}
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            {isDemoMode ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const currentDisp = convertUsdToDisplay(demoSimWallet.balanceUsd, walletCurrency, fxRates);
                    setCustomCurrencyDraft(walletCurrency);
                    setCustomBalanceDraft(String(Math.round(currentDisp * 100) / 100));
                    setShowResetPicker((prev) => !prev);
                  }}
                  className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{showResetPicker ? 'Tutup Editor Saldo' : 'Ketik Saldo Demo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenLiveApplication) {
                      onOpenLiveApplication();
                    } else {
                      window.location.hash = '#pengajuan-live';
                    }
                  }}
                  className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Ingin Trading Live?</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setTopupError(null);
                    setShowTopupModal(true);
                  }}
                  className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>Top Up Saldo Real</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchTradingMode('demo')}
                  className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-amber-400/50 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Coba Akun Demo</span>
                </button>
                {!user && (
                  <button
                    type="button"
                    onClick={onRequireSignIn}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-emerald-600/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                  >
                    Simpan ke Cloud
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {!isDemoMode && wallet.balanceUsd <= 0 && (
        <section className="rounded-xl border border-amber-300/80 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/30 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 dark:text-amber-200 space-y-0.5">
              <div className="font-bold">
                Saldo Akun Real Masih $0.00 — Lakukan Top Up Terlebih Dahulu
              </div>
              <p className="text-amber-800/90 dark:text-amber-300/90">
                Untuk mengeksekusi order Trading Live (Real), silakan ajukan Top Up melalui metode pembayaran resmi. Saldo akan aktif setelah disetujui Admin Solvee, atau langsung uji strategi Anda di Akun Demo tanpa menunggu persetujuan.
                {userTopups.some((r) => r.status === 'pending') && (
                  <span className="ml-1.5 font-semibold underline">
                    ({userTopups.filter((r) => r.status === 'pending').length} pengajuan menunggu persetujuan Admin)
                  </span>
                )}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => handleSwitchTradingMode('demo')}
              className="px-3 py-2 rounded-lg border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 dark:text-amber-200 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              Pakai Akun Demo Dulu
            </button>
            <button
              type="button"
              onClick={() => {
                setTopupError(null);
                setShowTopupModal(true);
              }}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              Top Up Sekarang
            </button>
          </div>
        </section>
      )}

      {/* Custom Typed Demo Balance & Multi-Currency Configurator (Always fast access in Demo mode!) */}
      {isDemoMode && (showResetPicker || demoSimWallet.balanceUsd <= 0) && (
        <section className="rounded-xl border border-amber-400/50 dark:border-amber-500/40 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Atur Saldo Demo & Mata Uang (Ketik Bebas)</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ketik nominal saldo virtual berapa saja & pilih/ketik kode mata uang (USD, IDR, EUR, GBP, JPY, SGD) untuk berlatih trading persis seperti akun Live.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {[
                { label: '$1,000', cur: 'USD', amt: 1000 },
                { label: '$10,000', cur: 'USD', amt: 10000 },
                { label: '$100,000', cur: 'USD', amt: 100000 },
                { label: 'Rp 100 Jt', cur: 'IDR', amt: 100000000 },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => void handleApplyCustomWalletBalance(false, { currency: p.cur, amount: p.amt })}
                  className="px-2 py-1 rounded-md text-[11px] font-mono font-semibold border border-slate-200 dark:border-slate-700 hover:border-amber-500/50 text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
              {showResetPicker && (
                <button
                  type="button"
                  onClick={() => setShowResetPicker(false)}
                  aria-label="Tutup pengaturan saldo demo"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Pilih Mata Uang Populer
              </label>
              <select
                value={
                  POPULAR_CURRENCIES.some((c) => c.code === normalizeCurrencyCode(customCurrencyDraft))
                    ? normalizeCurrencyCode(customCurrencyDraft)
                    : 'CUSTOM'
                }
                onChange={(e) => {
                  if (e.target.value !== 'CUSTOM') {
                    setCustomCurrencyDraft(e.target.value);
                  }
                }}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {POPULAR_CURRENCIES.map((cur) => (
                  <option key={cur.code} value={cur.code}>
                    {cur.code} ({cur.symbol.trim()}) — {cur.label}
                  </option>
                ))}
                <option value="CUSTOM">Kode Mata Uang Lainnya (Ketik Kustom)</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Kode ISO
              </label>
              <input
                type="text"
                maxLength={6}
                value={customCurrencyDraft}
                onChange={(e) => setCustomCurrencyDraft(e.target.value.toUpperCase())}
                placeholder="USD / IDR"
                className="w-full px-3 py-2 text-xs font-mono uppercase rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Ketik Nominal Saldo Demo ({normalizeCurrencyCode(customCurrencyDraft)})
              </label>
              <input
                type="number"
                step="any"
                min="1"
                value={customBalanceDraft}
                onChange={(e) => setCustomBalanceDraft(e.target.value)}
                placeholder="10000"
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="md:col-span-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleApplyCustomWalletBalance(false)}
                className="flex-1 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                Terapkan Saldo
              </button>
              <button
                type="button"
                onClick={() => void handleApplyCustomWalletBalance(true)}
                className="px-3 py-2 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold whitespace-nowrap cursor-pointer"
                title="Reset posisi aktif, win rate & terapkan saldo ini"
              >
                Reset Demo
              </button>
            </div>
          </div>
        </section>
      )}

      {accountNotice && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{accountNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setAccountNotice(null)}
            className="text-emerald-700 dark:text-emerald-300 hover:opacity-80"
            aria-label="Tutup notifikasi"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {chartError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{chartError}</span>
        </div>
      )}

      {/* Main 12-Col Terminal Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 8 Cols: Chart + Quantitative / Fundamental / Deep AI Workbench */}
        <div className="xl:col-span-8 space-y-6 min-w-0">
          {/* Chart & Ticker Card */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            {terminalData ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="flex items-baseline gap-2.5">
                      <h2 className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100">
                        {terminalData.symbol}
                      </h2>
                      <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                        {terminalData.name}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span>{terminalData.assetClass}</span>
                      <span aria-hidden="true">·</span>
                      <span>{terminalData.sourceLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>Vol Rasio {terminalData.technicals.volumeRatio.toFixed(2)}x</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${actionColor(terminalData.technicals.consensus)}`}>
                        Konsensus: {terminalData.technicals.consensus}
                      </span>
                    </div>
                  </div>

                  <div className="sm:text-right">
                    <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatPrice(terminalData.currentPrice, terminalData.currency)}
                    </div>
                    <div
                      className={`inline-flex items-center gap-1 text-xs font-mono font-semibold tabular-nums ${
                        terminalData.changePct >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {terminalData.changePct >= 0 ? (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowDownRight className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {terminalData.changePct >= 0 ? '+' : ''}
                        {terminalData.changePct.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                </div>

                <ProTradingChart
                  symbol={terminalData.symbol}
                  timeframe={timeframe}
                  currency={terminalData.currency}
                  candles={terminalData.candles}
                  currentPrice={terminalData.currentPrice}
                  fibonacci={terminalData.technicals.fibonacci}
                  activePositions={chartActivePositions}
                  activeStrategyPreset={activeChartStrategy}
                  onClearStrategyPreset={() => setActiveChartStrategy(null)}
                  suggestedEntry={deepResearch?.suggestedEntry ?? (orderPreview.effectiveEntry || null)}
                  suggestedTp={deepResearch?.suggestedTp2 ?? (orderPreview.tp > 0 ? orderPreview.tp : null)}
                  suggestedSl={deepResearch?.suggestedStopLoss ?? (orderPreview.sl > 0 ? orderPreview.sl : null)}
                  inceptionMeta={terminalData.inceptionMeta}
                  isLoadingHistory={isLoadingHistory}
                  hasMoreHistory={hasMoreHistory}
                  onLoadMoreHistory={(beforeTs) => void handleLoadMoreHistory(beforeTs)}
                  onRequestAllTime={handleRequestAllTime}
                  onChangeTimeframe={(tf) => setTimeframe(tf)}
                  onQuickTrade={handleQuickMarketTrade}
                  onApplyChartSetup={(setup) => {
                    const refPrice = terminalData.currentPrice || setup.entryPrice;
                    setSide(setup.side);
                    setOrderType('LIMIT');
                    setLimitPriceInput(String(roundToTick(setup.entryPrice, refPrice)));
                    if (setup.takeProfitPrice && setup.takeProfitPrice > 0) {
                      setTpInput(String(roundToTick(setup.takeProfitPrice, refPrice)));
                    }
                    if (setup.stopLossPrice && setup.stopLossPrice > 0) {
                      setSlInput(String(roundToTick(setup.stopLossPrice, refPrice)));
                    }
                    setAccountNotice(
                      `Setup gambar grafik (${setup.side}) diterapkan ke Order Ticket pada harga ${formatPrice(setup.entryPrice, activeCurrency)}.`,
                    );
                  }}
                />
              </>
            ) : (
              <div className="h-[420px] flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                {isLoadingChart ? 'Memuat grafik OHLCV & indikator kuantitatif...' : 'Pilih aset untuk menampilkan grafik.'}
              </div>
            )}
          </section>

          {/* 4-Tab Research & Autonomous Strategy Workbench */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3 min-w-0">
              <div className="flex-1 min-w-0">
                <ScrollableSubMenu
                  className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800"
                  trackClassName="gap-1"
                  ariaLabel="Tab riset & strategi terminal"
                >
                  <button
                    type="button"
                    onClick={() => setResearchTab('technical')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                      researchTab === 'technical'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>Teknikal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setResearchTab('fundamental')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                      researchTab === 'fundamental'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Fundamental & Berita</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setResearchTab('ai')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                      researchTab === 'ai'
                        ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Riset Mendalam</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setResearchTab('strategies')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                      researchTab === 'strategies'
                        ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Strategi AI ({publishedStrategies.length})</span>
                  </button>
                </ScrollableSubMenu>
              </div>

              {researchTab === 'strategies' ? (
                <button
                  type="button"
                  onClick={() => void handleGenerateAndPublishAiStrategy(false)}
                  disabled={isGeneratingStrategy}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors disabled:opacity-60 inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${isGeneratingStrategy ? 'animate-spin' : ''}`} />
                  <span>{isGeneratingStrategy ? 'Menyusun Strategi...' : 'Terbitkan Strategi AI Sekarang'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleRunDeepResearch()}
                  disabled={isLoadingAi || !terminalData}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors disabled:opacity-60 inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${isLoadingAi ? 'animate-spin' : ''}`} />
                  <span>{isLoadingAi ? 'Menyusun Riset...' : 'Jalankan Riset Lengkap'}</span>
                </button>
              )}
            </div>

            {/* Tab 1: Quantitative Technical Analysis */}
            {researchTab === 'technical' && terminalData && (
              <div className="space-y-5">
                {/* Consensus Vote Bar */}
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Konsensus Gabungan (Moving Averages + Oscillators)
                      </div>
                      <div className={`text-lg font-bold mt-0.5 ${actionColor(terminalData.technicals.consensus)}`}>
                        {terminalData.technicals.consensus}
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
                      <span className="text-emerald-600 dark:text-emerald-400">
                        Beli: <strong>{terminalData.technicals.buyVotes}</strong>
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        Netral: <strong>{terminalData.technicals.neutralVotes}</strong>
                      </span>
                      <span className="text-rose-600 dark:text-rose-400">
                        Jual: <strong>{terminalData.technicals.sellVotes}</strong>
                      </span>
                    </div>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800 flex">
                    {(() => {
                      const total = Math.max(
                        1,
                        terminalData.technicals.buyVotes +
                          terminalData.technicals.neutralVotes +
                          terminalData.technicals.sellVotes,
                      );
                      return (
                        <>
                          <div
                            className="bg-emerald-500"
                            style={{ width: `${(terminalData.technicals.buyVotes / total) * 100}%` }}
                          />
                          <div
                            className="bg-slate-400"
                            style={{ width: `${(terminalData.technicals.neutralVotes / total) * 100}%` }}
                          />
                          <div
                            className="bg-rose-500"
                            style={{ width: `${(terminalData.technicals.sellVotes / total) * 100}%` }}
                          />
                        </>
                      );
                    })()}
                  </div>
                </div>

                {/* Key Metrics Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {[
                    { label: 'RSI (14)', val: terminalData.technicals.rsi14.toFixed(1) },
                    {
                      label: 'MACD Hist',
                      val:
                        terminalData.technicals.macdHist >= 0
                          ? `+${terminalData.technicals.macdHist.toFixed(4)}`
                          : terminalData.technicals.macdHist.toFixed(4),
                    },
                    {
                      label: 'Stoch %K / %D',
                      val: `${terminalData.technicals.stochK.toFixed(0)} / ${terminalData.technicals.stochD.toFixed(0)}`,
                    },
                    { label: 'ADX (14)', val: terminalData.technicals.adx14.toFixed(1) },
                    {
                      label: 'ATR (14)',
                      val: `${formatPrice(terminalData.technicals.atr14, activeCurrency)} (${terminalData.technicals.atrPercent}%)`,
                    },
                    {
                      label: 'VWAP (30)',
                      val: formatPrice(terminalData.technicals.vwap, activeCurrency),
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800"
                    >
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.label}</div>
                      <div className="text-xs sm:text-sm font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5 truncate">
                        {item.val}
                      </div>
                    </div>
                  ))}
                </div>

                {/* 2-Column MA & Oscillator Tables */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Matriks Moving Averages
                    </div>
                    <table className="w-full text-xs">
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {terminalData.technicals.maMatrix.map((row) => (
                          <tr key={row.name}>
                            <td className="px-3.5 py-2 text-slate-600 dark:text-slate-300 font-medium">
                              {row.name}
                            </td>
                            <td className="px-3.5 py-2 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                              {formatPrice(Number(row.value) || 0, activeCurrency)}
                            </td>
                            <td className={`px-3.5 py-2 text-right font-semibold ${actionColor(row.action)}`}>
                              {row.action}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Matriks Oscillator & Volatilitas
                    </div>
                    <table className="w-full text-xs">
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {terminalData.technicals.oscillatorMatrix.map((row) => (
                          <tr key={row.name}>
                            <td className="px-3.5 py-2 text-slate-600 dark:text-slate-300 font-medium">
                              {row.name}
                            </td>
                            <td className="px-3.5 py-2 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                              {row.value}
                            </td>
                            <td className={`px-3.5 py-2 text-right font-semibold ${actionColor(row.action)}`}>
                              {row.action}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Pivot Points & Fibonacci Levels */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 space-y-2.5">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Classic Pivot Points (Support & Resistance)
                    </div>
                    <div className="grid grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                      {[
                        { k: 'S3', v: terminalData.technicals.pivots.s3, c: 'text-rose-600 dark:text-rose-400' },
                        { k: 'S2', v: terminalData.technicals.pivots.s2, c: 'text-rose-600 dark:text-rose-400' },
                        { k: 'S1', v: terminalData.technicals.pivots.s1, c: 'text-rose-600 dark:text-rose-400' },
                        { k: 'PP', v: terminalData.technicals.pivots.pp, c: 'text-blue-600 dark:text-blue-400' },
                        { k: 'R1', v: terminalData.technicals.pivots.r1, c: 'text-emerald-600 dark:text-emerald-400' },
                        { k: 'R2', v: terminalData.technicals.pivots.r2, c: 'text-emerald-600 dark:text-emerald-400' },
                        { k: 'R3', v: terminalData.technicals.pivots.r3, c: 'text-emerald-600 dark:text-emerald-400' },
                      ].map((lv) => (
                        <button
                          key={lv.k}
                          type="button"
                          onClick={() => {
                            setOrderType('LIMIT');
                            setLimitPriceInput(String(lv.v));
                          }}
                          title="Klik untuk pakai sebagai harga Limit Order"
                          className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-left hover:border-emerald-500/50"
                        >
                          <div className="text-[10px] text-slate-400">{lv.k}</div>
                          <div className={`font-semibold truncate ${lv.c}`}>
                            {formatPrice(lv.v, activeCurrency)}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 space-y-2.5">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Fibonacci Retracement (60-Bar Swing)
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                      {[
                        { k: 'Low (1.0)', v: terminalData.technicals.fibonacci.swingLow },
                        { k: '0.786', v: terminalData.technicals.fibonacci.level786 },
                        { k: '0.618 (Golden)', v: terminalData.technicals.fibonacci.level618 },
                        { k: '0.500', v: terminalData.technicals.fibonacci.level500 },
                        { k: '0.382', v: terminalData.technicals.fibonacci.level382 },
                        { k: 'High (0.0)', v: terminalData.technicals.fibonacci.swingHigh },
                      ].map((fib) => (
                        <button
                          key={fib.k}
                          type="button"
                          onClick={() => {
                            setOrderType('LIMIT');
                            setLimitPriceInput(String(fib.v));
                          }}
                          title="Klik untuk pakai sebagai harga Limit Order"
                          className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-left hover:border-emerald-500/50"
                        >
                          <div className="text-[10px] text-slate-400">{fib.k}</div>
                          <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                            {formatPrice(fib.v, activeCurrency)}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Fundamental Metrics & Live Ticker News */}
            {researchTab === 'fundamental' && terminalData && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    Sektor / Tema:{' '}
                    <strong className="text-slate-900 dark:text-slate-100">
                      {terminalData.fundamentals.sectorOrTheme}
                    </strong>
                  </span>
                  <span>Sumber: {terminalData.fundamentals.sourceLabel}</span>
                </div>

                {terminalData.fundamentals.assetCategory === 'stock' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {[
                      {
                        label: 'Kapitalisasi Pasar',
                        val: formatCompactCap(terminalData.fundamentals.marketCap, activeCurrency),
                      },
                      {
                        label: 'P/E (TTM / Fwd)',
                        val: `${terminalData.fundamentals.peTrailing ?? '—'} / ${terminalData.fundamentals.peForward ?? '—'}`,
                      },
                      {
                        label: 'Price to Book (P/BV)',
                        val: terminalData.fundamentals.priceToBook?.toFixed(2) ?? '—',
                      },
                      {
                        label: 'EPS Trailing',
                        val: terminalData.fundamentals.epsTrailing
                          ? formatPrice(terminalData.fundamentals.epsTrailing, activeCurrency)
                          : '—',
                      },
                      {
                        label: 'ROE (Return on Equity)',
                        val:
                          terminalData.fundamentals.roePct !== null &&
                          terminalData.fundamentals.roePct !== undefined
                            ? `${terminalData.fundamentals.roePct}%`
                            : '—',
                      },
                      {
                        label: 'Margin Laba Bersih',
                        val:
                          terminalData.fundamentals.profitMarginPct !== null &&
                          terminalData.fundamentals.profitMarginPct !== undefined
                            ? `${terminalData.fundamentals.profitMarginPct}%`
                            : '—',
                      },
                      {
                        label: 'Pertumbuhan Pendapatan',
                        val:
                          terminalData.fundamentals.revenueGrowthPct !== null &&
                          terminalData.fundamentals.revenueGrowthPct !== undefined
                            ? `${terminalData.fundamentals.revenueGrowthPct}%`
                            : '—',
                      },
                      {
                        label: 'Debt to Equity / Div Yield',
                        val: `${terminalData.fundamentals.debtToEquity ?? '—'} / ${terminalData.fundamentals.dividendYieldPct ? `${terminalData.fundamentals.dividendYieldPct}%` : '—'}`,
                      },
                    ].map((m) => (
                      <div
                        key={m.label}
                        className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800"
                      >
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{m.label}</div>
                        <div className="text-sm font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                          {m.val}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {terminalData.fundamentals.assetCategory === 'crypto' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Volume 24J (USD)</div>
                      <div className="text-sm font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                        {formatCompactCap(terminalData.fundamentals.volume24hUsd, 'USD')}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">VWAP 24 Jam</div>
                      <div className="text-sm font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                        {terminalData.fundamentals.weightedAvgPrice24h
                          ? formatPrice(terminalData.fundamentals.weightedAvgPrice24h, 'USD')
                          : '—'}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">24J High</div>
                      <div className="text-sm font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                        {terminalData.fundamentals.high24h
                          ? formatPrice(terminalData.fundamentals.high24h, 'USD')
                          : '—'}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">24J Low</div>
                      <div className="text-sm font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
                        {terminalData.fundamentals.low24h
                          ? formatPrice(terminalData.fundamentals.low24h, 'USD')
                          : '—'}
                      </div>
                    </div>
                  </div>
                )}

                {/* 52-Week Range Bar */}
                {terminalData.fundamentals.week52High && terminalData.fundamentals.week52Low && (
                  <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-slate-500 dark:text-slate-400">
                        52W Low: {formatPrice(terminalData.fundamentals.week52Low, activeCurrency)}
                      </span>
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Rentang Harga 52 Minggu
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        52W High: {formatPrice(terminalData.fundamentals.week52High, activeCurrency)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 relative overflow-hidden">
                      {(() => {
                        const lo = terminalData.fundamentals.week52Low || 0;
                        const hi = terminalData.fundamentals.week52High || 1;
                        const pct = Math.max(
                          2,
                          Math.min(98, ((currentPrice - lo) / Math.max(1e-9, hi - lo)) * 100),
                        );
                        return (
                          <div
                            className="absolute top-0 bottom-0 left-0 bg-emerald-500 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        );
                      })()}
                    </div>
                    {terminalData.fundamentals.analystTargetMean && (
                      <div className="text-xs text-slate-600 dark:text-slate-300 font-mono">
                        Target Konsensus Analis:{' '}
                        <strong>
                          {formatPrice(terminalData.fundamentals.analystTargetMean, activeCurrency)}
                        </strong>
                        {terminalData.fundamentals.analystRecommendation &&
                          ` · Rekomendasi: ${terminalData.fundamentals.analystRecommendation}`}
                      </div>
                    )}
                  </div>
                )}

                {terminalData.fundamentals.notes.length > 0 && (
                  <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {terminalData.fundamentals.notes.map((n, idx) => (
                      <p key={idx} className="leading-relaxed">
                        {n}
                      </p>
                    ))}
                  </div>
                )}

                {/* Ticker Related News */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                    <Newspaper className="w-3.5 h-3.5" />
                    <span>Berita Terkini Terkait {terminalData.symbol}</span>
                  </div>
                  {terminalData.relatedNews.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Belum ada berita ticker spesifik saat ini. Gunakan tab Riset Mendalam AI untuk penelusuran web langsung.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {terminalData.relatedNews.map((item, idx) => (
                        <a
                          key={`${item.id}_${idx}`}
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-emerald-500/60 transition-colors flex flex-col justify-between gap-2 group"
                        >
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 line-clamp-2">
                            {item.title}
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                            <span>
                              {item.source} · {new Date(item.publishedAt).toLocaleDateString('id-ID')}
                            </span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </div>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab 3: Deep Institutional Quantitative Research (0 API Google Quota) */}
            {researchTab === 'ai' && (
              <div className="space-y-4">
                {aiError && (
                  <div className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{aiError}</span>
                  </div>
                )}

                {isLoadingAi && (
                  <div className="p-8 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                    <Sparkles className="w-6 h-6 text-emerald-600 animate-spin mx-auto" />
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Menghimpun Data Fundamental Pasar & Indikator Kuantitatif {symbol}...
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Ditenagai teknologi AI canggih · Menggabungkan RSI, MACD, Pivot, Fibonacci, Order Book, dan berita terbaru.
                    </p>
                  </div>
                )}

                {!isLoadingAi && !deepResearch && !aiError && (
                  <div className="p-6 text-center space-y-3 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Riset Mendalam Teknikal & Fundamental (Teknologi AI Canggih)
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
                      Klik tombol di bawah untuk memproses analisa kuantitatif lengkap mencakup valuasi fundamental, katalis berita, invalidasi risiko, dan rencana eksekusi siap pakai ke order live.
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleRunDeepResearch()}
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Mulai Riset {symbol} ({timeframe})</span>
                    </button>
                  </div>
                )}

                {!isLoadingAi && deepResearch && (
                  <div className="space-y-5">
                    {/* Verdict Header & Suggested Levels */}
                    <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          Vonis Riset Institusional ({deepResearch.symbol} · {deepResearch.timeframe})
                        </div>
                        <div className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                          {deepResearch.overallVerdict} · Bias{' '}
                          <span
                            className={
                              deepResearch.recommendedBias === 'LONG'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : deepResearch.recommendedBias === 'SHORT'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }
                          >
                            {deepResearch.recommendedBias}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleApplyResearchSetup(deepResearch)}
                        className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 self-start sm:self-auto whitespace-nowrap"
                      >
                        Terapkan ke Order Real
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs font-mono tabular-nums">
                      <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                        <div className="text-[11px] text-slate-500">Entry</div>
                        <div className="font-semibold text-blue-600 dark:text-blue-400">
                          {formatPrice(deepResearch.suggestedEntry, activeCurrency)}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                        <div className="text-[11px] text-slate-500">Stop Loss</div>
                        <div className="font-semibold text-rose-600 dark:text-rose-400">
                          {formatPrice(deepResearch.suggestedStopLoss, activeCurrency)}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                        <div className="text-[11px] text-slate-500">Target TP1</div>
                        <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatPrice(deepResearch.suggestedTp1, activeCurrency)}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                        <div className="text-[11px] text-slate-500">Target TP2</div>
                        <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatPrice(deepResearch.suggestedTp2, activeCurrency)}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                        <div className="text-[11px] text-slate-500">Target TP3</div>
                        <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatPrice(deepResearch.suggestedTp3, activeCurrency)}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100 mb-1">
                          Ringkasan Eksekutif
                        </h3>
                        <p>{deepResearch.executiveSummary}</p>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-1.5">
                            Analisa Teknikal Mendalam
                          </h4>
                          <p className="text-xs leading-relaxed">{deepResearch.technicalDeepDive}</p>
                        </div>
                        <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-1.5">
                            Analisa Fundamental & Valuasi
                          </h4>
                          <p className="text-xs leading-relaxed">{deepResearch.fundamentalDeepDive}</p>
                        </div>
                        <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-1.5">
                            Katalis & Sentimen Makro
                          </h4>
                          <p className="text-xs leading-relaxed">{deepResearch.macroAndCatalysts}</p>
                        </div>
                        <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-1.5">
                            Risiko & Skenario Invalidasi
                          </h4>
                          <p className="text-xs leading-relaxed">{deepResearch.riskAndInvalidation}</p>
                        </div>
                      </div>

                      {deepResearch.executionPlaybook.length > 0 && (
                        <div>
                          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-1.5">
                            Playbook Eksekusi Trader
                          </h4>
                          <ul className="list-disc pl-5 space-y-1 text-xs">
                            {deepResearch.executionPlaybook.map((step, idx) => (
                              <li key={idx}>{step}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {deepResearch.sources.length > 0 && (
                        <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                            Sumber Referensi Web Terverifikasi
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                            {deepResearch.sources.map((src) => (
                              <a
                                key={src.url}
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 hover:underline"
                              >
                                <span className="truncate max-w-[240px]">{src.title}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
            {/* Tab 4: Autonomous 3-Hour Human-Like Published Technical Strategies */}
            {researchTab === 'strategies' && (
              <div className="space-y-4">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Publikasi Strategi Teknikal Otomatis (Setiap 3 Jam · Teknologi AI Canggih)</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      AI menganalisa chart live, menulis logika setup layaknya trader manusia, dan mempublikasikan strategi siap pakai langsung ke grafik.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                      Berikutnya: {strategyCountdownText}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAutoStrategy3hEnabled((v) => !v)}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                        autoStrategy3hEnabled
                          ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {autoStrategy3hEnabled ? 'Auto 3 Jam Aktif' : 'Auto Dijeda'}
                    </button>
                  </div>
                </div>

                {isLoadingStrategies && publishedStrategies.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    Memuat strategi teknikal terpublikasi...
                  </div>
                ) : publishedStrategies.length === 0 ? (
                  <div className="p-6 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Belum ada strategi terbit. Klik tombol Terbitkan Strategi AI Sekarang untuk menyusun setup pertama.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {publishedStrategies.map((strat) => {
                      const isActiveOnChart = activeChartStrategy?.id === strat.id;
                      return (
                        <article
                          key={strat.id}
                          className={`rounded-lg border p-4 space-y-3 transition-colors ${
                            isActiveOnChart
                              ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                                <span className="font-semibold text-slate-900 dark:text-slate-100">
                                  {strat.authorDisplayName}
                                </span>
                                <span className="font-mono">@{strat.authorHandle}</span>
                                <span aria-hidden="true">·</span>
                                <span>{strat.authorBadge}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono">
                                  {new Date(strat.createdAt).toLocaleString('id-ID', {
                                    day: '2-digit',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                {strat.title}
                              </h3>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                                <span className="font-bold text-slate-900 dark:text-slate-100">
                                  {strat.symbol} ({strat.timeframe})
                                </span>
                                <span
                                  className={`font-bold ${
                                    strat.bias === 'SHORT'
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : 'text-emerald-600 dark:text-emerald-400'
                                  }`}
                                >
                                  {strat.bias}
                                </span>
                                <span className="text-slate-500 dark:text-slate-400">
                                  · Pola: {strat.patternName} · Indikator: {strat.overlays.join(', ').toUpperCase()} + {strat.subPanes.join(', ').toUpperCase()}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => void handleUpvotePublishedStrategy(strat)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300 inline-flex items-center gap-1"
                              >
                                <ThumbsUp className="w-3.5 h-3.5" />
                                <span>{strat.upvotes}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleApplyPublishedStrategyToChart(strat)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                              >
                                <Play className="w-3.5 h-3.5" />
                                <span>{isActiveOnChart ? 'Terpasang di Chart' : 'Gunakan di Chart'}</span>
                              </button>
                            </div>
                          </div>

                          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                            {strat.reasoningBody}
                          </p>

                          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] font-mono tabular-nums">
                            <div>
                              <span className="text-slate-500 block">Entry</span>
                              <span className="font-semibold text-blue-600 dark:text-blue-400">
                                {strat.entryPrice}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Stop Loss</span>
                              <span className="font-semibold text-rose-600 dark:text-rose-400">
                                {strat.stopLossPrice}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Take Profit</span>
                              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                {strat.takeProfitPrice}
                              </span>
                            </div>
                            <div className="hidden sm:block text-right">
                              <span className="text-slate-500 block">Dipakai Trader</span>
                              <span className="font-semibold text-slate-700 dark:text-slate-200">
                                {strat.usageCount}x
                              </span>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Right 4 Cols: Order Execution Ticket + Live Order Book */}
        <div className="xl:col-span-4 space-y-6 min-w-0">
          {/* Order Ticket */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Tiket Order {isDemoMode ? 'Demo' : 'Real'} ({terminalData?.symbol || symbol})
              </h2>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                Saldo {isDemoMode ? 'Demo' : 'Real'}: {formatWalletMoney(wallet.balanceUsd)}
              </span>
            </div>

            <form onSubmit={(e) => void handleSubmitOrder(e)} className="space-y-4">
              {/* LONG / SHORT Toggle */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setSide('LONG')}
                  className={`py-2 text-xs font-bold rounded-md transition-colors inline-flex items-center justify-center gap-1.5 ${
                    side === 'LONG'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>LONG (Beli)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSide('SHORT')}
                  className={`py-2 text-xs font-bold rounded-md transition-colors inline-flex items-center justify-center gap-1.5 ${
                    side === 'SHORT'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  <TrendingDown className="w-3.5 h-3.5" />
                  <span>SHORT (Jual)</span>
                </button>
              </div>

              {/* MARKET / LIMIT Order Type */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setOrderType('MARKET')}
                  className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    orderType === 'MARKET'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Market Order
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOrderType('LIMIT');
                    if (!limitPriceInput && currentPrice > 0) {
                      setLimitPriceInput(String(currentPrice));
                    }
                  }}
                  className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    orderType === 'LIMIT'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Limit Order
                </button>
              </div>

              {orderType === 'LIMIT' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Harga Limit Eksekusi ({activeCurrency})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={limitPriceInput}
                    onChange={(e) => setLimitPriceInput(e.target.value)}
                    placeholder={currentPrice > 0 ? String(currentPrice) : '0'}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                  />
                </div>
              ) : (
                <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Harga Eksekusi Market</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {currentPrice > 0 ? formatPrice(currentPrice, activeCurrency) : 'Memuat...'}
                  </span>
                </div>
              )}

              {/* Margin in User Wallet Currency + Quick % */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Margin Dialokasikan ({walletCurrency})
                  </label>
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                    Size: {formatWalletMoney(orderPreview.notionalUsd)}
                  </span>
                </div>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  value={marginInput}
                  onChange={(e) => setMarginInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                />
                <div className="grid grid-cols-5 gap-1.5 mt-1.5">
                  {[0.1, 0.25, 0.5, 0.75, 1].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => {
                        const balInCur = convertUsdToDisplay(wallet.balanceUsd, walletCurrency, fxRates);
                        setMarginInput(String(Math.max(1, Number((balInCur * pct).toFixed(2)))));
                      }}
                      className="py-1 text-[11px] font-mono rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                    >
                      {pct * 100}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Leverage Selector */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Leverage Terisolasi
                  </span>
                  <span className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    {leverage}x
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-1">
                  {LEVERAGE_STEPS.map((lev) => (
                    <button
                      key={lev}
                      type="button"
                      onClick={() => setLeverage(lev)}
                      className={`py-1.5 text-xs font-mono font-semibold rounded transition-colors ${
                        leverage === lev
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {lev}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Take Profit & Stop Loss */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Manajemen Risiko (TP / SL)
                  </span>
                  <button
                    type="button"
                    onClick={handleAutoAtrTargets}
                    disabled={!terminalData}
                    className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline disabled:opacity-50"
                  >
                    Auto TP/SL (ATR 2.2:1)
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      Take Profit
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={tpInput}
                      onChange={(e) => setTpInput(e.target.value)}
                      placeholder="Opsional"
                      className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      Stop Loss
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={slInput}
                      onChange={(e) => setSlInput(e.target.value)}
                      placeholder="Opsional"
                      className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              {/* Risk Preview Box */}
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs font-mono tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-500">Kuantitas Posisi</span>
                  <span className="text-slate-900 dark:text-slate-100">
                    {orderPreview.quantity > 0 ? orderPreview.quantity.toFixed(4) : '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Est. Likuidasi</span>
                  <span className="text-amber-600 dark:text-amber-400">
                    {orderPreview.liqPrice
                      ? formatPrice(orderPreview.liqPrice, activeCurrency)
                      : 'Tidak Ada (1x)'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Est. Profit TP / Rugi SL</span>
                  <span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {orderPreview.estTpProfitUsd > 0 ? formatWalletMoney(orderPreview.estTpProfitUsd, true) : '—'}
                    </span>
                    {' / '}
                    <span className="text-rose-600 dark:text-rose-400">
                      {orderPreview.estSlLossUsd > 0 ? formatWalletMoney(-orderPreview.estSlLossUsd, true) : '—'}
                    </span>
                  </span>
                </div>
                {orderPreview.rrRatio && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Rasio Risk : Reward</span>
                    <span className="text-slate-900 dark:text-slate-100 font-semibold">
                      1 : {orderPreview.rrRatio.toFixed(2)}
                    </span>
                  </div>
                )}
              </div>

              {(orderPreview.validationMsg || orderError) && (
                <div className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                  {orderError || orderPreview.validationMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmittingOrder || !orderPreview.canSubmit || !terminalData}
                className={`w-full py-2.5 px-4 rounded-lg text-xs font-bold text-white transition-colors disabled:opacity-50 ${
                  side === 'LONG'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {isSubmittingOrder
                  ? 'Memproses Order...'
                  : orderType === 'LIMIT'
                  ? `Pasang Order Limit ${side}`
                  : `Buka Posisi ${side} ${isDemoMode ? 'Demo' : 'Real'}`}
              </button>
            </form>
          </section>

          {/* Live Order Book Depth */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Kedalaman Order Book
              </h2>
              {terminalData && (
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  Bid Pressure {terminalData.orderBook.bidPressurePct}%
                </span>
              )}
            </div>

            {terminalData ? (
              <div className="space-y-1.5 text-xs font-mono tabular-nums">
                <div className="grid grid-cols-3 text-[11px] text-slate-400 pb-1 border-b border-slate-100 dark:border-slate-800">
                  <span>Harga</span>
                  <span className="text-right">Volume</span>
                  <span className="text-right">Akumulasi</span>
                </div>

                {/* Top 6 Asks (reversed so lowest ask sits nearest spread) */}
                {(() => {
                  const asks = terminalData.orderBook.asks.slice(0, 6).reverse();
                  const maxAskTotal = Math.max(...asks.map((a) => a.total), 1);
                  return asks.map((a, idx) => (
                    <button
                      key={`ask_${idx}`}
                      type="button"
                      onClick={() => {
                        setOrderType('LIMIT');
                        setLimitPriceInput(String(a.price));
                      }}
                      className="w-full grid grid-cols-3 py-0.5 px-1 rounded relative overflow-hidden text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <span
                        className="absolute inset-y-0 right-0 bg-rose-500/10 pointer-events-none"
                        style={{ width: `${(a.total / maxAskTotal) * 100}%` }}
                      />
                      <span className="relative text-rose-600 dark:text-rose-400 font-medium">
                        {formatPrice(a.price, activeCurrency)}
                      </span>
                      <span className="relative text-right text-slate-600 dark:text-slate-300">
                        {a.size.toFixed(2)}
                      </span>
                      <span className="relative text-right text-slate-400">{a.total.toFixed(2)}</span>
                    </button>
                  ));
                })()}

                {/* Spread */}
                <div className="py-1.5 px-2 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">Spread Pasar</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {formatPrice(terminalData.orderBook.spread, activeCurrency)} (
                    {terminalData.orderBook.spreadPct.toFixed(3)}%)
                  </span>
                </div>

                {/* Top 6 Bids */}
                {(() => {
                  const bids = terminalData.orderBook.bids.slice(0, 6);
                  const maxBidTotal = Math.max(...bids.map((b) => b.total), 1);
                  return bids.map((b, idx) => (
                    <button
                      key={`bid_${idx}`}
                      type="button"
                      onClick={() => {
                        setOrderType('LIMIT');
                        setLimitPriceInput(String(b.price));
                      }}
                      className="w-full grid grid-cols-3 py-0.5 px-1 rounded relative overflow-hidden text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <span
                        className="absolute inset-y-0 right-0 bg-emerald-500/10 pointer-events-none"
                        style={{ width: `${(b.total / maxBidTotal) * 100}%` }}
                      />
                      <span className="relative text-emerald-600 dark:text-emerald-400 font-medium">
                        {formatPrice(b.price, activeCurrency)}
                      </span>
                      <span className="relative text-right text-slate-600 dark:text-slate-300">
                        {b.size.toFixed(2)}
                      </span>
                      <span className="relative text-right text-slate-400">{b.total.toFixed(2)}</span>
                    </button>
                  ));
                })()}
              </div>
            ) : (
              <div className="py-10 text-center text-xs text-slate-400">
                Memuat order book...
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Bottom Full-Width Positions & History Blotter */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
          <div className="sm:w-auto max-w-full min-w-0">
            <ScrollableSubMenu
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800"
              trackClassName="gap-1"
              ariaLabel="Tab blotter posisi"
            >
              <button
                type="button"
                onClick={() => setBlotterTab('open')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  blotterTab === 'open'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Posisi Terbuka ({openPositions.length})
              </button>
              <button
                type="button"
                onClick={() => setBlotterTab('pending')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  blotterTab === 'pending'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Order Limit ({pendingPositions.length})
              </button>
              <button
                type="button"
                onClick={() => setBlotterTab('history')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  blotterTab === 'history'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Riwayat Eksekusi ({closedPositions.length})
              </button>
            </ScrollableSubMenu>
          </div>

          <span className="text-xs text-slate-500 dark:text-slate-400">
            Klik simbol pada tabel untuk memuat grafik & mengecek harga live terbaru aset tersebut.
          </span>
        </div>

        <div className="overflow-x-auto">
          {blotterTab === 'open' && (
            openPositions.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Belum ada posisi terbuka. Gunakan Tiket Order di kanan untuk membuka posisi trading live pertama Anda.
              </div>
            ) : (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3 font-medium">Aset / Arah</th>
                    <th className="py-2 px-3 font-medium text-right">Qty</th>
                    <th className="py-2 px-3 font-medium text-right">Margin / Size</th>
                    <th className="py-2 px-3 font-medium text-right">Harga Entry</th>
                    <th className="py-2 px-3 font-medium text-right">Harga Mark</th>
                    <th className="py-2 px-3 font-medium text-right">TP / SL</th>
                    <th className="py-2 px-3 font-medium text-right">Likuidasi</th>
                    <th className="py-2 px-3 font-medium text-right">Floating PnL</th>
                    <th className="py-2 pl-3 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                  {openPositions.map((pos) => {
                    const mark = getLiveMarkPrice(pos);
                    const { pnlUsd, roePct } = computePositionPnlUsd(pos, mark, fxUsdIdr);
                    const tickDir = getTickDirectionForSymbol(pos.symbol);
                    const movePctFromEntry =
                      pos.entryPrice > 0
                        ? ((mark - pos.entryPrice) / pos.entryPrice) * 100
                        : 0;
                    const tpDistPct =
                      pos.takeProfitPrice && mark > 0
                        ? ((pos.takeProfitPrice - mark) / mark) * 100
                        : null;
                    const slDistPct =
                      pos.stopLossPrice && mark > 0
                        ? ((pos.stopLossPrice - mark) / mark) * 100
                        : null;
                    const isEditing = editingPosId === pos.id;
                    return (
                      <tr key={pos.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="py-2.5 pr-3">
                          <button
                            type="button"
                            onClick={() => handleSelectSymbol(pos.symbol)}
                            className="text-left hover:underline font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                          >
                            {pos.symbol}
                          </button>
                          <div className="text-[11px] font-sans">
                            <span
                              className={
                                pos.side === 'LONG'
                                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                  : 'text-rose-600 dark:text-rose-400 font-semibold'
                              }
                            >
                              {pos.side}
                            </span>{' '}
                            · {pos.leverage}x · {pos.timeframe}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {formatPositionQty(pos.quantity, pos.symbol)}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {formatWalletMoney(pos.notionalUsd)}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="text-slate-900 dark:text-slate-100">{formatWalletMoney(pos.marginUsd)}</div>
                          <div className="text-[11px] text-slate-400">{pos.leverage}x lev</div>
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-700 dark:text-slate-300">
                          {formatPrice(pos.entryPrice, pos.currency)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold">
                          <span
                            className={`inline-flex items-center gap-0.5 px-1 py-0.5 rounded transition-colors duration-150 ${
                              tickDir === 'up'
                                ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                                : tickDir === 'down'
                                ? 'text-rose-600 dark:text-rose-400 bg-rose-500/10'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {tickDir === 'up' ? '▲' : tickDir === 'down' ? '▼' : ''}
                            {formatPrice(mark, pos.currency)}
                          </span>
                          <div
                            className={`text-[10px] font-mono ${
                              movePctFromEntry > 0
                                ? 'text-emerald-500'
                                : movePctFromEntry < 0
                                ? 'text-rose-500'
                                : 'text-slate-400'
                            }`}
                          >
                            {movePctFromEntry >= 0 ? '+' : ''}
                            {movePctFromEntry.toFixed(3)}%
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {isEditing ? (
                            <div className="flex flex-col items-end gap-1">
                              <input
                                type="number"
                                step="any"
                                value={editTpValue}
                                onChange={(e) => setEditTpValue(e.target.value)}
                                placeholder="TP"
                                className="w-24 px-1.5 py-0.5 text-[11px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                              />
                              <input
                                type="number"
                                step="any"
                                value={editSlValue}
                                onChange={(e) => setEditSlValue(e.target.value)}
                                placeholder="SL"
                                className="w-24 px-1.5 py-0.5 text-[11px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                              />
                            </div>
                          ) : (
                            <>
                              <div className="text-emerald-600 dark:text-emerald-400">
                                {pos.takeProfitPrice ? formatPrice(pos.takeProfitPrice, pos.currency) : '—'}
                                {tpDistPct !== null && (
                                  <span className="text-[10px] text-slate-400 ml-1">
                                    ({tpDistPct >= 0 ? '+' : ''}{tpDistPct.toFixed(2)}%)
                                  </span>
                                )}
                              </div>
                              <div className="text-rose-600 dark:text-rose-400">
                                {pos.stopLossPrice ? formatPrice(pos.stopLossPrice, pos.currency) : '—'}
                                {slDistPct !== null && (
                                  <span className="text-[10px] text-slate-400 ml-1">
                                    ({slDistPct >= 0 ? '+' : ''}{slDistPct.toFixed(2)}%)
                                  </span>
                                )}
                              </div>
                            </>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right text-amber-600 dark:text-amber-400">
                          {pos.liquidationPrice ? formatPrice(pos.liquidationPrice, pos.currency) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold">
                          <div
                            className={`inline-block px-1.5 py-0.5 rounded transition-colors duration-150 ${
                              tickDir === 'up'
                                ? 'bg-emerald-500/15'
                                : tickDir === 'down'
                                ? 'bg-rose-500/15'
                                : ''
                            } ${
                              pnlUsd > 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : pnlUsd < 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {formatWalletMoney(pnlUsd, true)}
                          </div>
                          <div
                            className={`text-[11px] ${
                              roePct > 0
                                ? 'text-emerald-500/90'
                                : roePct < 0
                                ? 'text-rose-500/90'
                                : 'text-slate-400'
                            }`}
                          >
                            {roePct >= 0 ? '+' : ''}
                            {roePct.toFixed(2)}% ROE
                          </div>
                        </td>
                        <td className="py-2.5 pl-3 text-right font-sans">
                          <div className="inline-flex items-center gap-1.5">
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleSaveEditedTpSl(pos)}
                                  className="px-2 py-1 text-[11px] font-semibold rounded bg-emerald-600 text-white"
                                >
                                  Simpan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingPosId(null)}
                                  className="px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700"
                                >
                                  Batal
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPosId(pos.id);
                                    setEditTpValue(pos.takeProfitPrice ? String(pos.takeProfitPrice) : '');
                                    setEditSlValue(pos.stopLossPrice ? String(pos.stopLossPrice) : '');
                                  }}
                                  className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                                  title="Ubah TP/SL"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleClosePositionManual(pos)}
                                  className="px-2.5 py-1 text-[11px] font-semibold rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90"
                                >
                                  Tutup
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          )}

          {blotterTab === 'pending' && (
            pendingPositions.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Tidak ada order limit menunggu eksekusi.
              </div>
            ) : (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3 font-medium">Aset / Arah</th>
                    <th className="py-2 px-3 font-medium text-right">Margin / Leverage</th>
                    <th className="py-2 px-3 font-medium text-right">Harga Limit</th>
                    <th className="py-2 px-3 font-medium text-right">TP / SL</th>
                    <th className="py-2 pl-3 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                  {pendingPositions.map((pos) => (
                    <tr key={pos.id}>
                      <td className="py-2.5 pr-3">
                        <button
                          type="button"
                          onClick={() => handleSelectSymbol(pos.symbol)}
                          className="font-semibold text-slate-900 dark:text-slate-100 hover:underline"
                        >
                          {pos.symbol}
                        </button>
                        <div className="text-[11px] font-sans text-slate-500">{pos.side} Limit</div>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatWalletMoney(pos.marginUsd)} · {pos.leverage}x
                      </td>
                      <td className="py-2.5 px-3 text-right text-blue-600 dark:text-blue-400 font-semibold">
                        {formatPrice(pos.limitPrice || pos.entryPrice, pos.currency)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {pos.takeProfitPrice ? formatPrice(pos.takeProfitPrice, pos.currency) : '—'} /{' '}
                        {pos.stopLossPrice ? formatPrice(pos.stopLossPrice, pos.currency) : '—'}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-sans">
                        <button
                          type="button"
                          onClick={() => void handleCancelPending(pos)}
                          className="px-2.5 py-1 text-[11px] font-semibold rounded border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        >
                          Batalkan
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          )}

          {blotterTab === 'history' && (
            closedPositions.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Belum ada riwayat trade yang selesai.
              </div>
            ) : (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3 font-medium">Aset / Arah</th>
                    <th className="py-2 px-3 font-medium text-right">Entry → Exit</th>
                    <th className="py-2 px-3 font-medium text-right">Margin · Lev</th>
                    <th className="py-2 px-3 font-medium text-right">Status Tutup</th>
                    <th className="py-2 px-3 font-medium text-right">Realisasi PnL</th>
                    <th className="py-2 pl-3 font-medium text-right">Waktu Tutup</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                  {closedPositions.map((pos) => {
                    const pnl = Number(pos.realizedPnlUsd ?? 0);
                    return (
                      <tr key={pos.id}>
                        <td className="py-2.5 pr-3">
                          <button
                            type="button"
                            onClick={() => handleSelectSymbol(pos.symbol)}
                            className="font-semibold text-slate-900 dark:text-slate-100 hover:underline"
                          >
                            {pos.symbol}
                          </button>
                          <div className="text-[11px] font-sans text-slate-500">{pos.side}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {formatPrice(pos.entryPrice, pos.currency)} →{' '}
                          {pos.exitPrice ? formatPrice(pos.exitPrice, pos.currency) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {formatWalletMoney(pos.marginUsd)} · {pos.leverage}x
                        </td>
                        <td className="py-2.5 px-3 text-right font-sans font-semibold text-slate-700 dark:text-slate-300">
                          {pos.closeReason}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-semibold ${
                            pnl >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatWalletMoney(pnl, true)}
                        </td>
                        <td className="py-2.5 pl-3 text-right text-slate-400">
                          {pos.closedAt
                            ? new Date(pos.closedAt).toLocaleString('id-ID', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          )}
        </div>
      </section>

      {/* Top Up Saldo Real & Admin Approval Modal */}
      {showTopupModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Top Up Saldo Real Trading"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-5 sm:p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Top Up Saldo Trading Live (Akun Real)</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Transfer ke rekening resmi di bawah, lalu kirim konfirmasi untuk diverifikasi dan disetujui Admin Solvee.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTopupModal(false)}
                aria-label="Tutup modal top up"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!user ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-6 text-center space-y-3">
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  Silakan masuk dengan akun Google Anda terlebih dahulu agar pengajuan Top Up Saldo Real dapat dicatat dan disetujui oleh Admin.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowTopupModal(false);
                    onRequireSignIn();
                  }}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  Masuk dengan Google
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleTopupSubmit(e)} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Mata Uang Deposit
                    </label>
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                      {(['IDR', 'USD'] as const).map((cur) => (
                        <button
                          key={cur}
                          type="button"
                          onClick={() => {
                            setTopupCurrency(cur);
                            const defVal = cur === 'IDR' ? 500000 : 100;
                            setTopupAmount(defVal);
                            setTopupAmountInput(String(defVal));
                          }}
                          className={`py-1.5 text-xs font-mono font-bold rounded-md transition-colors ${
                            topupCurrency === cur
                              ? 'bg-emerald-600 text-white'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {cur}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        Nominal Top Up ({topupCurrency})
                      </label>
                      <span className="text-[11px] font-mono text-slate-500">
                        {topupCurrency === 'IDR'
                          ? `≈ ${formatUsd(topupAmount / (fxRates.IDR || 16200))}`
                          : `≈ Rp ${Math.round(topupAmount * (fxRates.IDR || 16200)).toLocaleString('id-ID')}`}
                      </span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      min="1"
                      value={topupAmountInput}
                      onChange={(e) => {
                        setTopupAmountInput(e.target.value);
                        const num = Number(e.target.value);
                        if (Number.isFinite(num) && num >= 0) setTopupAmount(num);
                      }}
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(topupCurrency === 'IDR'
                    ? [100000, 500000, 1000000, 5000000, 10000000]
                    : [50, 100, 500, 1000, 5000]
                  ).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setTopupAmount(preset);
                        setTopupAmountInput(String(preset));
                      }}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-mono transition-colors ${
                        Number(topupAmountInput) === preset
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {topupCurrency === 'IDR'
                        ? `Rp ${preset.toLocaleString('id-ID')}`
                        : `$${preset.toLocaleString('en-US')}`}
                    </button>
                  ))}
                </div>

                {/* Payment Method Selection */}
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Pilih Metode Pembayaran Resmi
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {availablePaymentMethods.map((pm) => {
                      const active = selectedPaymentMethod.id === pm.id;
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setSelectedPaymentMethod(pm)}
                          className={`p-3 rounded-lg border text-left transition-colors ${
                            active
                              ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {pm.name}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            {pm.accountNumber}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Account Details */}
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Nomor Rekening / Tujuan ({selectedPaymentMethod.code})
                      </div>
                      <div className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100">
                        {selectedPaymentMethod.accountNumber}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        a.n. {selectedPaymentMethod.accountHolder}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyAccount(selectedPaymentMethod.accountNumber, selectedPaymentMethod.id)
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium inline-flex items-center gap-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {copiedAccountKey === selectedPaymentMethod.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                  </div>
                  {sanitizeQrImageUrl(selectedPaymentMethod.qrImageUrl) && (
                    <QrisImageBox
                      url={selectedPaymentMethod.qrImageUrl}
                      label={selectedPaymentMethod.name}
                      accountHolder={selectedPaymentMethod.accountHolder}
                    />
                  )}
                  {selectedPaymentMethod.instructions && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {selectedPaymentMethod.instructions}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Nama Pengirim / Pemilik Rekening
                    </label>
                    <input
                      type="text"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="Contoh: Budi Santoso"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Catatan Transfer / Referensi (Opsional)
                    </label>
                    <input
                      type="text"
                      value={transferNote}
                      onChange={(e) => setTransferNote(e.target.value)}
                      placeholder="ID transaksi / catatan"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                {topupError && (
                  <div className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-2.5 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{topupError}</span>
                  </div>
                )}

                {topupSuccessNotice && (
                  <div className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{topupSuccessNotice}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowTopupModal(false)}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Tutup
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingTopup}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {isSubmittingTopup ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Mengirim...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Kirim Konfirmasi Top Up</span>
                      </>
                    )}
                  </button>
                </div>

                {/* User Top Up Request History */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Riwayat Pengajuan Top Up Anda ({userTopups.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => void loadUserTopupList()}
                      disabled={isLoadingTopups}
                      className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 hover:underline"
                    >
                      <RotateCcw className={`w-3 h-3 ${isLoadingTopups ? 'animate-spin' : ''}`} />
                      <span>Cek Status</span>
                    </button>
                  </div>
                  {userTopups.length === 0 ? (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Belum ada riwayat pengajuan top up.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {userTopups.map((req) => (
                        <div
                          key={req.id}
                          className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="min-w-0">
                            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                              {req.currency === 'IDR'
                                ? `Rp ${req.amount.toLocaleString('id-ID')}`
                                : `$${req.amount.toLocaleString('en-US')}`}{' '}
                              · {req.paymentMethodCode}
                            </div>
                            <div className="text-slate-500 dark:text-slate-400 truncate">
                              Pengirim: {req.senderName}
                              {req.adminNote ? ` · Catatan Admin: ${req.adminNote}` : ''}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded font-semibold uppercase text-[10px] shrink-0 ${
                              req.status === 'approved'
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                : req.status === 'rejected'
                                ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {req.status === 'approved'
                              ? 'Disetujui'
                              : req.status === 'rejected'
                              ? 'Ditolak'
                              : 'Menunggu Admin'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
