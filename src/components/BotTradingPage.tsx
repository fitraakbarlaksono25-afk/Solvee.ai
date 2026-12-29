import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Gauge,
  History,
  Link2,
  Loader2,
  Lock,
  LogIn,
  Pause,
  Play,
  Radar,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Square,
  TrendingUp,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { BinanceConnectorPanel } from './BinanceConnectorPanel';
import { QrisImageBox } from './QrisImageBox';
import { ScrollableSubMenu } from './ScrollableSubMenu';
import {
  closeBotTradeBatch,
  getOrCreateBotState,
  getOrCreateDemoWallet,
  DEFAULT_MIDTRANS_STRIPE_PAYMENT_METHODS,
  listActivePaymentMethods,
  listBotTrades,
  listUserTopupRequests,
  openBotTradeBatch,
  sanitizeQrImageUrl,
  saveBotState,
  submitTopupRequest,
  updateBotTradeStopRecord,
} from '../lib/firebase';
import { normalizeTickSymbolKey, resolveSymbolPrice, useLivePriceTicks } from '../utils/liveTickStream';
import type {
  AssetClassFilter,
  BotCloseReason,
  BotDirectionBias,
  BotExecutionLog,
  BotScanCandidate,
  BotScanResponse,
  BotStateRecord,
  BotTradeRecord,
  DemoAccountWallet,
  PaymentMethodConfig,
  TopupRequestRecord,
} from '../types/trading';
import { FALLBACK_FX_RATES_FROM_USD } from '../utils/currency';
import { useWorkspaceSettings } from '../utils/i18n';
import { formatPrice } from '../utils/tradeMath';

interface BotTradingPageProps {
  user: User | null;
  onRequireSignIn: () => void;
  onOpenTickerInDemo?: (symbol: string) => void;
  canAccessLiveBot?: boolean;
  canAccessBinanceBot?: boolean;
}

interface StoredDemoBotBundle {
  wallet: DemoAccountWallet;
  state: BotStateRecord;
  trades: BotTradeRecord[];
}

function getDemoBotStorageKey(uid: string): string {
  return `bullscope_bot_demo_v1_${uid || 'guest'}`;
}

function createDefaultDemoBotWallet(uid: string, initialUsd = 10000): DemoAccountWallet {
  const cleanUsd = Math.max(100, Number.isFinite(initialUsd) ? initialUsd : 10000);
  return {
    id: `demo_bot_wallet_${uid}`,
    userId: uid,
    balanceUsd: cleanUsd,
    initialBalanceUsd: cleanUsd,
    realizedPnlUsd: 0,
    totalTrades: 0,
    winningTrades: 0,
    resetCount: 0,
    updatedAt: new Date().toISOString(),
  };
}

function createDefaultDemoBotState(uid: string, allocatedCapitalUsd = 5000): BotStateRecord {
  return {
    id: `demo_bot_state_${uid}`,
    userId: uid,
    status: 'idle',
    allocatedCapitalUsd: Number(Math.max(0, allocatedCapitalUsd).toFixed(2)),
    riskPerTradePct: 1.5,
    targetRatio: 2,
    assetClass: 'all',
    timeframe: '15m',
    directionBias: 'both',
    leverage: 5,
    maxOpenPositions: 3,
    maxDailyDrawdownPct: 10,
    scanIntervalSec: 15,
    autoBreakevenAt1R: true,
    trailingStopAt15R: true,
    minConfidenceScore: 62,
    botRealizedPnlUsd: 0,
    botTotalTrades: 0,
    botWinningTrades: 0,
    dailyPnlUsd: 0,
    dailyDate: new Date().toISOString().slice(0, 10),
    consecutiveWins: 0,
    consecutiveLosses: 0,
    bestTradeUsd: 0,
    worstTradeUsd: 0,
    updatedAt: new Date().toISOString(),
  };
}

function loadDemoBotBundle(uid: string): StoredDemoBotBundle {
  const key = getDemoBotStorageKey(uid);
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredDemoBotBundle>;
      if (parsed && parsed.wallet && parsed.state && Array.isArray(parsed.trades)) {
        return {
          wallet: parsed.wallet,
          state: parsed.state,
          trades: parsed.trades,
        };
      }
    }
  } catch {
    // Fallback to clean virtual demo bundle
  }
  const wallet = createDefaultDemoBotWallet(uid, 10000);
  const state = createDefaultDemoBotState(uid, 5000);
  return { wallet, state, trades: [] };
}

function saveDemoBotBundle(uid: string, bundle: StoredDemoBotBundle): void {
  try {
    localStorage.setItem(getDemoBotStorageKey(uid), JSON.stringify(bundle));
  } catch {
    // Ignore storage quota errors
  }
}

const DEFAULT_FALLBACK_PAYMENT_METHODS: PaymentMethodConfig[] =
  DEFAULT_MIDTRANS_STRIPE_PAYMENT_METHODS.map((m) => ({ ...m, updatedAt: '' }));

const ASSET_SCOPE_OPTIONS: Array<{ id: AssetClassFilter; label: string }> = [
  { id: 'all', label: 'Semua Pasar Global' },
  { id: 'crypto', label: 'Crypto (Binance Live)' },
  { id: 'us_stocks', label: 'Saham US (NASDAQ/NYSE)' },
  { id: 'idx_stocks', label: 'Saham Indonesia (IDX)' },
  { id: 'forex', label: 'Forex Major' },
  { id: 'commodities', label: 'Komoditas (Emas, Minyak)' },
];

const TIMEFRAME_OPTIONS = ['5m', '15m', '1H', '4H', '1D'];

function getTodayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function calcTradeFloatingPnlUsd(trade: BotTradeRecord, markPrice: number): number {
  if (!Number.isFinite(markPrice) || markPrice <= 0) return 0;
  const priceDiff =
    trade.side === 'LONG' ? markPrice - trade.entryPrice : trade.entryPrice - markPrice;
  const rawPnl = priceDiff * trade.quantity;
  const pnlUsd = trade.currency === 'IDR' ? rawPnl / Math.max(1000, trade.fxUsdIdr || 16200) : rawPnl;
  return Number(pnlUsd.toFixed(4));
}

function roundToPrecisionClient(val: number, ref: number): number {
  if (!Number.isFinite(val)) return 0;
  if (ref >= 1000) return Number(val.toFixed(2));
  if (ref >= 10) return Number(val.toFixed(2));
  if (ref >= 1) return Number(val.toFixed(4));
  return Number(val.toFixed(6));
}

function formatCloseReasonLabel(reason: BotCloseReason): string {
  switch (reason) {
    case 'TP':
      return 'Take Profit';
    case 'SL':
      return 'Stop Loss';
    case 'TRAILING_SL':
      return 'Trailing Stop';
    case 'BREAKEVEN_SL':
      return 'Breakeven SL';
    case 'DRAWDOWN_GUARD':
      return 'Drawdown Guard';
    case 'LIQUIDATED':
      return 'Likuidasi';
    case 'MANUAL':
      return 'Tutup Manual';
    default:
      return 'Aktif';
  }
}

export const BotTradingPage: React.FC<BotTradingPageProps> = ({
  user,
  onRequireSignIn,
  onOpenTickerInDemo,
  canAccessLiveBot = false,
  canAccessBinanceBot = false,
}) => {
  const { displayCurrency, fxRates, formatMoneyGlobal } = useWorkspaceSettings();

  const [botAccountMode, setBotAccountMode] = useState<'live' | 'demo'>(() =>
    canAccessLiveBot ? 'live' : 'demo',
  );
  useEffect(() => {
    if (!canAccessLiveBot) {
      setBotAccountMode('demo');
    }
  }, [canAccessLiveBot]);

  const isDemoBotMode = !canAccessLiveBot || botAccountMode === 'demo';
  const effectiveBotUid = user?.uid || 'guest';

  const [demoBalanceInput, setDemoBalanceInput] = useState<string>('10000');
  const [showDemoBalanceEditor, setShowDemoBalanceEditor] = useState<boolean>(false);

  const [isLoadingAccount, setIsLoadingAccount] = useState<boolean>(false);
  const [wallet, setWallet] = useState<DemoAccountWallet | null>(null);
  const [botState, setBotState] = useState<BotStateRecord | null>(null);
  const [botTrades, setBotTrades] = useState<BotTradeRecord[]>([]);

  // Payment methods & Top-up state
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodConfig[]>([]);
  const [userTopups, setUserTopups] = useState<TopupRequestRecord[]>([]);
  const [showTopupModal, setShowTopupModal] = useState<boolean>(false);
  const [topupCurrency, setTopupCurrency] = useState<'IDR' | 'USD'>('IDR');
  const [topupAmountInput, setTopupAmountInput] = useState<string>('1500000');
  const [selectedPaymentId, setSelectedPaymentId] = useState<string>('');
  const [senderName, setSenderName] = useState<string>('');
  const [transferNote, setTransferNote] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isSubmittingTopup, setIsSubmittingTopup] = useState<boolean>(false);
  const [topupError, setTopupError] = useState<string | null>(null);
  const [topupSuccess, setTopupSuccess] = useState<string | null>(null);

  // Bot Scanner & Execution state
  const [isSavingConfig, setIsSavingConfig] = useState<boolean>(false);
  const [isRunningCycle, setIsRunningCycle] = useState<boolean>(false);
  const [countdownSec, setCountdownSec] = useState<number>(15);
  const [lastScanResult, setLastScanResult] = useState<BotScanResponse | null>(null);
  const [radarCandidates, setRadarCandidates] = useState<BotScanCandidate[]>([]);
  const [liveMarks, setLiveMarks] = useState<Record<string, number>>({});
  const [logs, setLogs] = useState<BotExecutionLog[]>([]);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [activeBottomTab, setActiveBottomTab] = useState<'positions' | 'radar' | 'history' | 'logs' | 'binance'>('positions');
  useEffect(() => {
    if (!canAccessBinanceBot && activeBottomTab === 'binance') {
      setActiveBottomTab('positions');
    }
  }, [canAccessBinanceBot, activeBottomTab]);
  const [capitalInputText, setCapitalInputText] = useState<string>('');

  const cycleBusyRef = useRef<boolean>(false);
  const walletRef = useRef<DemoAccountWallet | null>(null);
  const botStateRef = useRef<BotStateRecord | null>(null);
  const botTradesRef = useRef<BotTradeRecord[]>([]);

  useEffect(() => {
    walletRef.current = wallet;
  }, [wallet]);

  useEffect(() => {
    botStateRef.current = botState;
  }, [botState]);

  useEffect(() => {
    botTradesRef.current = botTrades;
  }, [botTrades]);

  const appendLog = useCallback(
    (level: BotExecutionLog['level'], title: string, detail: string, symbol?: string, pnlUsd?: number) => {
      const entry: BotExecutionLog = {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        level,
        symbol,
        title,
        detail,
        pnlUsd,
      };
      setLogs((prev) => [entry, ...prev].slice(0, 80));
    },
    [],
  );

  const loadTopupsAndMethods = useCallback(async (uid: string) => {
    const [methods, topups] = await Promise.all([
      listActivePaymentMethods().catch(() => []),
      listUserTopupRequests(uid).catch(() => []),
    ]);
    const cleanMethods = methods.length > 0 ? methods : DEFAULT_FALLBACK_PAYMENT_METHODS;
    setPaymentMethods(cleanMethods);
    setSelectedPaymentId((prev) =>
      prev && cleanMethods.some((m) => m.id === prev) ? prev : cleanMethods[0]?.id || '',
    );
    setUserTopups(topups);
  }, []);

  const persistDemoState = useCallback(
    (nextWallet: DemoAccountWallet, nextState: BotStateRecord, nextTrades: BotTradeRecord[]) => {
      saveDemoBotBundle(effectiveBotUid, {
        wallet: nextWallet,
        state: nextState,
        trades: nextTrades,
      });
    },
    [effectiveBotUid],
  );

  const loadAllAccountData = useCallback(async () => {
    if (isDemoBotMode) {
      const bundle = loadDemoBotBundle(effectiveBotUid);
      setWallet(bundle.wallet);
      setBotState(bundle.state);
      setBotTrades(bundle.trades);
      setDemoBalanceInput(String(Number(bundle.wallet.balanceUsd.toFixed(2))));
      setCapitalInputText(String(Number(bundle.state.allocatedCapitalUsd.toFixed(2))));
      setCountdownSec(bundle.state.scanIntervalSec || 15);
      setUserTopups([]);
      return;
    }

    if (!user) {
      setWallet(null);
      setBotState(null);
      setBotTrades([]);
      setUserTopups([]);
      return;
    }
    setIsLoadingAccount(true);
    try {
      const [w, trades] = await Promise.all([
        getOrCreateDemoWallet(user.uid),
        listBotTrades(user.uid),
      ]);
      const suggestedCap = w.balanceUsd > 0 ? Number((w.balanceUsd * 0.5).toFixed(2)) : 0;
      const state = await getOrCreateBotState(user.uid, suggestedCap);

      // Ensure allocatedCapitalUsd never exceeds available equity when loaded cleanly
      const openMargin = trades
        .filter((t) => t.status === 'OPEN')
        .reduce((acc, t) => acc + t.marginUsd, 0);
      const totalAccountEquity = w.balanceUsd + openMargin;
      const adjustedState: BotStateRecord =
        state.allocatedCapitalUsd === 0 && totalAccountEquity > 0
          ? { ...state, allocatedCapitalUsd: Number((totalAccountEquity * 0.5).toFixed(2)) }
          : state;

      setWallet(w);
      setBotState(adjustedState);
      setBotTrades(trades);
      setCapitalInputText(String(Number(adjustedState.allocatedCapitalUsd.toFixed(2))));
      setCountdownSec(adjustedState.scanIntervalSec || 15);
      await loadTopupsAndMethods(user.uid);
    } catch (err) {
      setBannerNotice(err instanceof Error ? err.message : 'Gagal memuat akun bot trading.');
    } finally {
      setIsLoadingAccount(false);
    }
  }, [isDemoBotMode, effectiveBotUid, user, loadTopupsAndMethods]);

  useEffect(() => {
    void loadAllAccountData();
  }, [loadAllAccountData]);

  const handleApplyDemoBalance = useCallback(() => {
    const parsed = Number(demoBalanceInput);
    if (!Number.isFinite(parsed) || parsed < 10) {
      setBannerNotice('Masukkan nominal Saldo Demo minimal $10.');
      return;
    }
    const cleanVal = Math.min(100_000_000, Number(parsed.toFixed(2)));
    const curState = botStateRef.current || createDefaultDemoBotState(effectiveBotUid, cleanVal * 0.5);
    const nextWallet = createDefaultDemoBotWallet(effectiveBotUid, cleanVal);
    nextWallet.resetCount = (walletRef.current?.resetCount || 0) + 1;
    const nextState: BotStateRecord = {
      ...curState,
      status: 'idle',
      allocatedCapitalUsd: Number((cleanVal * 0.5).toFixed(2)),
      dailyPnlUsd: 0,
      dailyDate: getTodayDateStr(),
      botRealizedPnlUsd: 0,
      botTotalTrades: 0,
      botWinningTrades: 0,
      consecutiveWins: 0,
      consecutiveLosses: 0,
      bestTradeUsd: 0,
      worstTradeUsd: 0,
      updatedAt: new Date().toISOString(),
    };
    persistDemoState(nextWallet, nextState, []);
    walletRef.current = nextWallet;
    botStateRef.current = nextState;
    botTradesRef.current = [];
    setWallet(nextWallet);
    setBotState(nextState);
    setBotTrades([]);
    setCapitalInputText(String(nextState.allocatedCapitalUsd));
    setDemoBalanceInput(String(cleanVal));
    setShowDemoBalanceEditor(false);
    setBannerNotice(`Saldo Bot Trading Demo diperbarui ke ${formatMoneyGlobal(cleanVal, 'USD')}. Posisi demo sebelumnya direset bersih.`);
    appendLog('SYSTEM', 'Saldo Bot Demo Diperbarui', `Saldo virtual diset ke $${cleanVal.toLocaleString('en-US')} dengan modal bot $${nextState.allocatedCapitalUsd.toLocaleString('en-US')}.`);
  }, [demoBalanceInput, effectiveBotUid, persistDemoState, formatMoneyGlobal, appendLog]);

  const availablePaymentMethods = useMemo(
    () => (paymentMethods.length > 0 ? paymentMethods : DEFAULT_FALLBACK_PAYMENT_METHODS),
    [paymentMethods],
  );

  const selectedPaymentMethod = useMemo(
    () =>
      availablePaymentMethods.find((m) => m.id === selectedPaymentId) ||
      availablePaymentMethods[0],
    [availablePaymentMethods, selectedPaymentId],
  );

  const openTrades = useMemo(
    () => botTrades.filter((t) => t.status === 'OPEN'),
    [botTrades],
  );

  const closedTrades = useMemo(
    () =>
      botTrades
        .filter((t) => t.status === 'CLOSED')
        .sort((a, b) => new Date(b.closedAt || b.openedAt).getTime() - new Date(a.closedAt || a.openedAt).getTime()),
    [botTrades],
  );

  const totalOpenMarginUsd = useMemo(
    () => openTrades.reduce((acc, t) => acc + t.marginUsd, 0),
    [openTrades],
  );

  const totalFloatingPnlUsd = useMemo(
    () =>
      openTrades.reduce((acc, t) => {
        const mark = resolveSymbolPrice(t.symbol, liveMarks) || t.markPrice || t.entryPrice;
        return acc + calcTradeFloatingPnlUsd(t, mark);
      }, 0),
    [openTrades, liveMarks],
  );

  const walletBalanceUsd = wallet?.balanceUsd ?? 0;
  const totalWalletEquityUsd = walletBalanceUsd + totalOpenMarginUsd + totalFloatingPnlUsd;
  const pendingTopupCount = useMemo(
    () => userTopups.filter((t) => t.status === 'pending').length,
    [userTopups],
  );

  const effectiveRates = useMemo<Record<string, number>>(
    () => ({ ...FALLBACK_FX_RATES_FROM_USD, ...fxRates, USD: 1 }),
    [fxRates],
  );

  // Derived Risk & Discipline Preview
  const riskMathPreview = useMemo(() => {
    const cap = botState?.allocatedCapitalUsd || 0;
    const riskPct = botState?.riskPerTradePct || 1.5;
    const ratio = botState?.targetRatio || 2;
    const ddPct = botState?.maxDailyDrawdownPct || 10;
    const riskUsd = cap * (riskPct / 100);
    const rewardUsd = riskUsd * ratio;
    const breakevenWinRate = (100 / (1 + ratio));
    const maxLossesBeforeGuard = Math.max(1, Math.floor(ddPct / Math.max(0.1, riskPct)));
    const dailyLimitUsd = cap * (ddPct / 100);
    return {
      cap,
      riskUsd,
      rewardUsd,
      breakevenWinRate,
      maxLossesBeforeGuard,
      dailyLimitUsd,
    };
  }, [botState]);

  // Performance Analytics derived from closed trades
  const analytics = useMemo(() => {
    const total = closedTrades.length;
    const wins = closedTrades.filter((t) => (t.realizedPnlUsd ?? 0) > 0);
    const losses = closedTrades.filter((t) => (t.realizedPnlUsd ?? 0) <= 0);
    const grossProfit = wins.reduce((s, t) => s + Math.max(0, t.realizedPnlUsd ?? 0), 0);
    const grossLoss = Math.abs(losses.reduce((s, t) => s + Math.min(0, t.realizedPnlUsd ?? 0), 0));
    const netRealized = grossProfit - grossLoss;
    const winRate = total > 0 ? (wins.length / total) * 100 : 0;
    const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 9.99 : 0;
    const expectancyUsd = total > 0 ? netRealized / total : 0;
    const avgR =
      total > 0
        ? closedTrades.reduce((s, t) => s + (t.realizedRMultiple ?? 0), 0) / total
        : 0;
    return {
      total,
      wins: wins.length,
      losses: losses.length,
      winRate,
      profitFactor,
      expectancyUsd,
      netRealized,
      avgR,
    };
  }, [closedTrades]);

  // Equity curve data points (chronological)
  const equitySeries = useMemo(() => {
    const baseCap = Math.max(1, botState?.allocatedCapitalUsd || walletBalanceUsd || 100);
    const chrono = [...closedTrades].reverse();
    let cumPnl = 0;
    let peak = baseCap;
    let maxDrawdownPct = 0;

    const points: Array<{ label: string; equity: number; tradePnl: number; rMult: number }> = [
      { label: 'Start', equity: baseCap, tradePnl: 0, rMult: 0 },
    ];

    for (const t of chrono) {
      const pnl = t.realizedPnlUsd ?? 0;
      cumPnl += pnl;
      const eq = Math.max(0, baseCap + cumPnl);
      if (eq > peak) peak = eq;
      const dd = peak > 0 ? ((peak - eq) / peak) * 100 : 0;
      if (dd > maxDrawdownPct) maxDrawdownPct = dd;
      points.push({
        label: t.symbol.split('/')[0],
        equity: eq,
        tradePnl: pnl,
        rMult: t.realizedRMultiple ?? 0,
      });
    }

    if (openTrades.length > 0) {
      const liveEq = Math.max(0, baseCap + cumPnl + totalFloatingPnlUsd);
      points.push({
        label: 'Live',
        equity: liveEq,
        tradePnl: totalFloatingPnlUsd,
        rMult: 0,
      });
    }

    return { points, maxDrawdownPct, currentEquity: points[points.length - 1]?.equity ?? baseCap };
  }, [closedTrades, openTrades.length, totalFloatingPnlUsd, botState?.allocatedCapitalUsd, walletBalanceUsd]);

  const handleCopyAccount = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleSubmitTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedPaymentMethod) return;
    setTopupError(null);
    setTopupSuccess(null);

    const amount = Number(topupAmountInput);
    if (!Number.isFinite(amount) || amount <= 0) {
      setTopupError('Masukkan nominal top up yang valid (> 0).');
      return;
    }

    const usdRate = effectiveRates.IDR || 16200;
    const amountUsd = topupCurrency === 'USD' ? amount : amount / usdRate;

    setIsSubmittingTopup(true);
    try {
      const created = await submitTopupRequest({
        userId: user.uid,
        userEmail: user.email || 'trader@solvee.ai',
        userDisplayName: user.displayName || user.email || 'Trader',
        amount,
        currency: topupCurrency,
        amountUsd,
        paymentMethodName: selectedPaymentMethod.name,
        paymentMethodCode: selectedPaymentMethod.code,
        senderName: senderName.trim() || user.displayName || 'Trader',
        transferNote: transferNote.trim() || 'Deposit Modal Bot Trading',
      });
      setUserTopups((prev) => [created, ...prev]);
      setTopupSuccess(
        `Pengajuan top up ${topupCurrency === 'IDR' ? `Rp ${amount.toLocaleString('id-ID')}` : `$${amount.toLocaleString('en-US')}`} via ${selectedPaymentMethod.code} berhasil dikirim! Menunggu persetujuan Admin di Admin Panel.`,
      );
      appendLog(
        'TOPUP',
        `Top Up Diajukan (${selectedPaymentMethod.code})`,
        `Menunggu persetujuan Admin sebesar ${formatMoneyGlobal(amountUsd, 'USD')}.`,
      );
      setTransferNote('');
    } catch (err) {
      setTopupError(err instanceof Error ? err.message : 'Gagal mengirim pengajuan top up.');
    } finally {
      setIsSubmittingTopup(false);
    }
  };

  const handleRefreshWalletAndTopups = async () => {
    if (isDemoBotMode) {
      const bundle = loadDemoBotBundle(effectiveBotUid);
      setWallet(bundle.wallet);
      setBotState(bundle.state);
      setBotTrades(bundle.trades);
      setBannerNotice(
        `Saldo Bot Demo tersinkron: ${formatMoneyGlobal(bundle.wallet.balanceUsd, 'USD')}. Bebas ubah nominal kapan saja.`,
      );
      return;
    }
    if (!user) return;
    try {
      const [w] = await Promise.all([
        getOrCreateDemoWallet(user.uid),
        loadTopupsAndMethods(user.uid),
      ]);
      setWallet(w);
      if (w.balanceUsd > 0 && botStateRef.current && botStateRef.current.allocatedCapitalUsd <= 0) {
        const autoAlloc = Number((w.balanceUsd * 0.5).toFixed(2));
        setBotState((prev) => (prev ? { ...prev, allocatedCapitalUsd: autoAlloc } : prev));
        setCapitalInputText(String(autoAlloc));
      }
      setBannerNotice(
        w.balanceUsd > 0
          ? `Saldo Real terkini: ${formatMoneyGlobal(w.balanceUsd, 'USD')}. Siap dialokasikan ke Bot!`
          : 'Status top up diperbarui. Saldo akan bertambah otomatis setelah Admin menyetujui pengajuan Anda.',
      );
    } catch (err) {
      setBannerNotice(err instanceof Error ? err.message : 'Gagal menyegarkan saldo.');
    }
  };

  const updateBotConfigField = useCallback(
    <K extends keyof BotStateRecord>(key: K, value: BotStateRecord[K]) => {
      setBotState((prev) => (prev ? { ...prev, [key]: value } : prev));
    },
    [],
  );

  const handlePersistBotConfig = async (overrideState?: BotStateRecord) => {
    const target = overrideState || botStateRef.current;
    if (!target) return;
    if (!isDemoBotMode && !user) return;
    setIsSavingConfig(true);
    try {
      const saved = isDemoBotMode
        ? { ...target, updatedAt: new Date().toISOString() }
        : await saveBotState(user!.uid, target);
      if (isDemoBotMode && walletRef.current) {
        persistDemoState(walletRef.current, saved, botTradesRef.current);
      }
      botStateRef.current = saved;
      setBotState(saved);
      setCountdownSec(saved.scanIntervalSec || 15);
      appendLog(
        'SYSTEM',
        'Parameter Bot Disimpan',
        `Modal $${saved.allocatedCapitalUsd.toFixed(2)} · Risiko ${saved.riskPerTradePct}%/trade · Rasio 1:${saved.targetRatio} · Timeframe ${saved.timeframe}`,
      );
    } catch (err) {
      setBannerNotice(err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi bot.');
    } finally {
      setIsSavingConfig(false);
    }
  };

  // Close a single bot trade (manual, TP, SL, trailing, drawdown guard)
  const executeCloseBotTrade = useCallback(
    async (
      trade: BotTradeRecord,
      exitPrice: number,
      reason: BotCloseReason,
    ): Promise<{ nextWallet: DemoAccountWallet; nextState: BotStateRecord } | null> => {
      if ((!isDemoBotMode && !user) || !walletRef.current || !botStateRef.current) return null;

      const curWallet = walletRef.current;
      const curState = botStateRef.current;
      const rawPnlUsd = calcTradeFloatingPnlUsd(trade, exitPrice);
      // Cap maximum loss at allocated margin
      const realizedPnlUsd = Math.max(-trade.marginUsd, Number(rawPnlUsd.toFixed(4)));
      const rMultiple = trade.riskUsd > 0 ? Number((realizedPnlUsd / trade.riskUsd).toFixed(2)) : 0;
      const returnedMarginPlusPnl = Math.max(0, trade.marginUsd + realizedPnlUsd);
      const isWin = realizedPnlUsd > 0;
      const nowIso = new Date().toISOString();

      const closedTrade: BotTradeRecord = {
        ...trade,
        status: 'CLOSED',
        markPrice: exitPrice,
        exitPrice,
        realizedPnlUsd,
        realizedRMultiple: rMultiple,
        closeReason: reason,
        closedAt: nowIso,
      };

      const nextWallet: DemoAccountWallet = {
        ...curWallet,
        balanceUsd: Math.max(0, Number((curWallet.balanceUsd + returnedMarginPlusPnl).toFixed(4))),
        realizedPnlUsd: Number((curWallet.realizedPnlUsd + realizedPnlUsd).toFixed(4)),
        totalTrades: curWallet.totalTrades + 1,
        winningTrades: curWallet.winningTrades + (isWin ? 1 : 0),
        updatedAt: nowIso,
      };

      const today = getTodayDateStr();
      const baseDailyPnl = curState.dailyDate === today ? curState.dailyPnlUsd : 0;
      const nextDailyPnl = Number((baseDailyPnl + realizedPnlUsd).toFixed(4));

      const nextState: BotStateRecord = {
        ...curState,
        dailyDate: today,
        dailyPnlUsd: nextDailyPnl,
        botRealizedPnlUsd: Number((curState.botRealizedPnlUsd + realizedPnlUsd).toFixed(4)),
        botTotalTrades: curState.botTotalTrades + 1,
        botWinningTrades: curState.botWinningTrades + (isWin ? 1 : 0),
        consecutiveWins: isWin ? curState.consecutiveWins + 1 : 0,
        consecutiveLosses: isWin ? 0 : curState.consecutiveLosses + 1,
        bestTradeUsd: Math.max(curState.bestTradeUsd, realizedPnlUsd),
        worstTradeUsd: Math.min(curState.worstTradeUsd, realizedPnlUsd),
        updatedAt: nowIso,
      };

      const nextTrades = botTradesRef.current.map((t) => (t.id === closedTrade.id ? closedTrade : t));
      if (isDemoBotMode) {
        persistDemoState(nextWallet, nextState, nextTrades);
      } else {
        await closeBotTradeBatch(user!.uid, closedTrade, nextWallet, nextState);
      }

      walletRef.current = nextWallet;
      botStateRef.current = nextState;
      botTradesRef.current = nextTrades;
      setWallet(nextWallet);
      setBotState(nextState);
      setBotTrades(nextTrades);

      const logLevel = realizedPnlUsd >= 0 ? 'TP_CLOSE' : 'SL_CLOSE';
      appendLog(
        logLevel,
        `${formatCloseReasonLabel(reason)} · ${trade.symbol} (${trade.side})`,
        `Exit @ ${formatPrice(exitPrice, trade.currency)} · Realized ${realizedPnlUsd >= 0 ? '+' : ''}$${realizedPnlUsd.toFixed(2)} (${rMultiple >= 0 ? '+' : ''}${rMultiple}R)`,
        trade.symbol,
        realizedPnlUsd,
      );

      return { nextWallet, nextState };
    },
    [isDemoBotMode, user, persistDemoState, appendLog],
  );

  // Core Autonomous Scanner + Execution Cycle
  const runBotScanCycle = useCallback(
    async (allowExecution: boolean) => {
      if ((!isDemoBotMode && !user) || !walletRef.current || !botStateRef.current) return;
      if (cycleBusyRef.current) return;
      cycleBusyRef.current = true;
      setIsRunningCycle(true);

      try {
        const curState = botStateRef.current;
        const curWallet = walletRef.current;
        const currentOpenTrades = botTradesRef.current.filter((t) => t.status === 'OPEN');
        const openSymbols = currentOpenTrades.map((t) => t.symbol);

        const res = await fetch('/api/bot/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            assetClass: curState.assetClass,
            timeframe: curState.timeframe,
            directionBias: curState.directionBias,
            targetRatio: curState.targetRatio,
            openSymbols,
            lang: 'id',
          }),
        });
        if (!res.ok) {
          throw new Error('Gagal memindai data pasar real-time.');
        }

        const scanData = (await res.json()) as BotScanResponse;
        setLastScanResult(scanData);

        const updatedMarks: Record<string, number> = {};
        for (const [sym, info] of Object.entries(scanData.markPrices || {})) {
          if (info?.price > 0) updatedMarks[sym.toUpperCase()] = info.price;
        }
        setLiveMarks((prev) => ({ ...prev, ...updatedMarks }));

        // 1. Evaluate all OPEN bot positions for SL / TP / Liquidation / BE / Trailing
        for (const pos of currentOpenTrades) {
          const mark = updatedMarks[pos.symbol.toUpperCase()];
          if (!mark || mark <= 0) continue;

          let closeTrigger: BotCloseReason | null = null;
          let closePrice = mark;

          if (pos.side === 'LONG') {
            if (pos.liquidationPrice && mark <= pos.liquidationPrice) {
              closeTrigger = 'LIQUIDATED';
              closePrice = pos.liquidationPrice;
            } else if (mark >= pos.takeProfitPrice) {
              closeTrigger = 'TP';
              closePrice = pos.takeProfitPrice;
            } else if (mark <= pos.stopLossPrice) {
              closeTrigger = pos.movedToBreakeven
                ? pos.stopLossPrice > pos.entryPrice * 1.001
                  ? 'TRAILING_SL'
                  : 'BREAKEVEN_SL'
                : 'SL';
              closePrice = pos.stopLossPrice;
            }
          } else {
            if (pos.liquidationPrice && mark >= pos.liquidationPrice) {
              closeTrigger = 'LIQUIDATED';
              closePrice = pos.liquidationPrice;
            } else if (mark <= pos.takeProfitPrice) {
              closeTrigger = 'TP';
              closePrice = pos.takeProfitPrice;
            } else if (mark >= pos.stopLossPrice) {
              closeTrigger = pos.movedToBreakeven
                ? pos.stopLossPrice < pos.entryPrice * 0.999
                  ? 'TRAILING_SL'
                  : 'BREAKEVEN_SL'
                : 'SL';
              closePrice = pos.stopLossPrice;
            }
          }

          if (closeTrigger) {
            await executeCloseBotTrade(pos, closePrice, closeTrigger);
            continue;
          }

          // Check Breakeven Move at +1R or Trailing Stop at +1.5R
          const floatingUsd = calcTradeFloatingPnlUsd(pos, mark);
          const initialRiskPerUnit = Math.abs(pos.entryPrice - pos.initialStopLossPrice);

          if (
            curState.trailingStopAt15R &&
            pos.riskUsd > 0 &&
            floatingUsd >= pos.riskUsd * 1.5 &&
            initialRiskPerUnit > 0
          ) {
            const desiredTrailingSl = roundToPrecisionClient(
              pos.side === 'LONG' ? mark - initialRiskPerUnit * 0.85 : mark + initialRiskPerUnit * 0.85,
              mark,
            );
            const isBetter =
              pos.side === 'LONG'
                ? desiredTrailingSl > pos.stopLossPrice && desiredTrailingSl < mark
                : desiredTrailingSl < pos.stopLossPrice && desiredTrailingSl > mark;

            if (isBetter) {
              const updatedPos: BotTradeRecord = {
                ...pos,
                markPrice: mark,
                stopLossPrice: desiredTrailingSl,
                movedToBreakeven: true,
              };
              const updatedTrades = botTradesRef.current.map((t) => (t.id === pos.id ? updatedPos : t));
              if (isDemoBotMode && walletRef.current && botStateRef.current) {
                persistDemoState(walletRef.current, botStateRef.current, updatedTrades);
              } else if (user) {
                await updateBotTradeStopRecord(user.uid, updatedPos);
              }
              botTradesRef.current = updatedTrades;
              setBotTrades(updatedTrades);
              appendLog(
                'TRAILING',
                `Trailing Stop Naik · ${pos.symbol}`,
                `Profit >= +1.5R! SL dikunci ke ${formatPrice(desiredTrailingSl, pos.currency)} menjaga profit.`,
                pos.symbol,
              );
              continue;
            }
          }

          if (
            curState.autoBreakevenAt1R &&
            !pos.movedToBreakeven &&
            pos.riskUsd > 0 &&
            floatingUsd >= pos.riskUsd
          ) {
            const feeBuffer = pos.entryPrice * 0.0006;
            const beStop = roundToPrecisionClient(
              pos.side === 'LONG' ? pos.entryPrice + feeBuffer : pos.entryPrice - feeBuffer,
              pos.entryPrice,
            );
            const validBe =
              pos.side === 'LONG' ? beStop < mark && beStop > pos.stopLossPrice : beStop > mark && beStop < pos.stopLossPrice;

            if (validBe) {
              const updatedPos: BotTradeRecord = {
                ...pos,
                markPrice: mark,
                stopLossPrice: beStop,
                movedToBreakeven: true,
              };
              const updatedTrades = botTradesRef.current.map((t) => (t.id === pos.id ? updatedPos : t));
              if (isDemoBotMode && walletRef.current && botStateRef.current) {
                persistDemoState(walletRef.current, botStateRef.current, updatedTrades);
              } else if (user) {
                await updateBotTradeStopRecord(user.uid, updatedPos);
              }
              botTradesRef.current = updatedTrades;
              setBotTrades(updatedTrades);
              appendLog(
                'BE_MOVE',
                `Auto Breakeven +1R · ${pos.symbol}`,
                `Profit mencapai +1R. Stop Loss digeser ke area aman Breakeven (${formatPrice(beStop, pos.currency)}).`,
                pos.symbol,
              );
            }
          }
        }

        // Refresh refs after closing/updating open positions
        const latestState = botStateRef.current || curState;
        const latestWallet = walletRef.current || curWallet;
        const stillOpen = botTradesRef.current.filter((t) => t.status === 'OPEN');

        // 2. Check Daily Drawdown Circuit Breaker
        const maxDailyLossUsd = latestState.allocatedCapitalUsd * (latestState.maxDailyDrawdownPct / 100);
        const today = getTodayDateStr();
        const dailyPnl = latestState.dailyDate === today ? latestState.dailyPnlUsd : 0;

        if (allowExecution && maxDailyLossUsd > 0 && dailyPnl <= -maxDailyLossUsd) {
          const stoppedState: BotStateRecord = {
            ...latestState,
            status: 'stopped_drawdown',
          };
          if (isDemoBotMode && walletRef.current) {
            persistDemoState(walletRef.current, stoppedState, botTradesRef.current);
          } else if (user) {
            await saveBotState(user.uid, stoppedState);
          }
          botStateRef.current = stoppedState;
          setBotState(stoppedState);
          appendLog(
            'GUARD',
            'Circuit Breaker Drawdown Harian Aktif!',
            `Kerugian harian $${Math.abs(dailyPnl).toFixed(2)} menyentuh batas disiplin ${latestState.maxDailyDrawdownPct}% ($${maxDailyLossUsd.toFixed(2)}). Bot berhenti otomatis melindungi modal.`,
          );
          setRadarCandidates(
            scanData.candidates.map((c) => ({
              ...c,
              decision: 'SKIPPED',
              skipReason: 'Circuit Breaker Drawdown Aktif',
            })),
          );
          return;
        }

        // 3. Evaluate Scanner Candidates strictly against user's Risk & Ratio discipline
        let availableWalletUsd = latestWallet.balanceUsd;
        const openMarginNow = stillOpen.reduce((acc, t) => acc + t.marginUsd, 0);
        let availableBotCapitalUsd = Math.max(0, latestState.allocatedCapitalUsd - openMarginNow);
        let openSlotsUsed = stillOpen.length;
        const activeSymbolsSet = new Set(stillOpen.map((t) => t.symbol.toUpperCase()));

        const evaluatedCandidates: BotScanCandidate[] = [];

        for (const cand of scanData.candidates) {
          const symKey = cand.symbol.toUpperCase();

          if (cand.score < latestState.minConfidenceScore) {
            evaluatedCandidates.push({
              ...cand,
              decision: 'SKIPPED',
              skipReason: `Skor ${cand.score} < min ${latestState.minConfidenceScore}`,
            });
            continue;
          }

          if (activeSymbolsSet.has(symKey)) {
            evaluatedCandidates.push({
              ...cand,
              decision: 'SKIPPED',
              skipReason: 'Posisi aset ini sedang berjalan',
            });
            continue;
          }

          if (openSlotsUsed >= latestState.maxOpenPositions) {
            evaluatedCandidates.push({
              ...cand,
              decision: 'SKIPPED',
              skipReason: `Slot penuh (${openSlotsUsed}/${latestState.maxOpenPositions})`,
            });
            continue;
          }

          if (!allowExecution || latestState.status !== 'running') {
            evaluatedCandidates.push({
              ...cand,
              decision: 'READY',
            });
            continue;
          }

          if (availableWalletUsd < 1 || availableBotCapitalUsd < 1) {
            evaluatedCandidates.push({
              ...cand,
              decision: 'SKIPPED',
              skipReason: 'Margin bebas bot/wallet habis',
            });
            continue;
          }

          // Compute exact Risk-Adjusted Position Size!
          const stopDistFrac = Math.abs(cand.entryPrice - cand.stopLossPrice) / Math.max(1e-9, cand.entryPrice);
          const targetRiskUsd = latestState.allocatedCapitalUsd * (latestState.riskPerTradePct / 100);
          const maxFreeMarginNow = Math.min(availableWalletUsd, availableBotCapitalUsd);
          const maxNotionalByMargin = maxFreeMarginNow * latestState.leverage;
          const riskSizedNotional = targetRiskUsd / Math.max(0.0025, stopDistFrac);
          const notionalUsd = Math.min(maxNotionalByMargin, riskSizedNotional);
          const marginUsd = Number((notionalUsd / latestState.leverage).toFixed(4));

          if (marginUsd < 0.5 || notionalUsd < 1) {
            evaluatedCandidates.push({
              ...cand,
              decision: 'SKIPPED',
              skipReason: 'Margin di bawah minimum ($0.50)',
            });
            continue;
          }

          const fx = cand.currency === 'IDR' ? scanData.fxUsdIdr || 16200 : 1;
          const quantity = (notionalUsd * fx) / Math.max(1e-9, cand.entryPrice);
          const actualRiskUsd = Number((notionalUsd * stopDistFrac).toFixed(4));
          const targetRewardUsd = Number((actualRiskUsd * latestState.targetRatio).toFixed(4));

          let liqPrice: number | null = null;
          if (latestState.leverage > 1) {
            const maint = 0.005;
            liqPrice =
              cand.side === 'LONG'
                ? roundToPrecisionClient(cand.entryPrice * (1 - 1 / latestState.leverage + maint), cand.entryPrice)
                : roundToPrecisionClient(cand.entryPrice * (1 + 1 / latestState.leverage - maint), cand.entryPrice);
          }

          const newTrade: BotTradeRecord = {
            id: `bot_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            userId: effectiveBotUid,
            symbol: cand.symbol,
            assetName: cand.name,
            assetClass: cand.assetClass,
            currency: cand.currency,
            side: cand.side,
            status: 'OPEN',
            leverage: latestState.leverage,
            marginUsd,
            notionalUsd: Number(notionalUsd.toFixed(4)),
            quantity: Number(quantity.toFixed(6)),
            entryPrice: cand.entryPrice,
            markPrice: cand.entryPrice,
            stopLossPrice: cand.stopLossPrice,
            initialStopLossPrice: cand.stopLossPrice,
            takeProfitPrice: cand.takeProfitPrice,
            liquidationPrice: liqPrice,
            exitPrice: null,
            riskUsd: actualRiskUsd,
            targetRewardUsd,
            targetRatio: latestState.targetRatio,
            realizedPnlUsd: null,
            realizedRMultiple: null,
            closeReason: 'ACTIVE',
            movedToBreakeven: false,
            strategyPattern: cand.patternName,
            rsiAtEntry: cand.rsi14,
            timeframe: latestState.timeframe,
            fxUsdIdr: scanData.fxUsdIdr || 16200,
            openedAt: new Date().toISOString(),
            closedAt: null,
          };

          const nextBalUsd = Math.max(0, availableWalletUsd - marginUsd);
          let updatedWallet: DemoAccountWallet;
          if (isDemoBotMode) {
            updatedWallet = {
              ...latestWallet,
              balanceUsd: Number(nextBalUsd.toFixed(4)),
              updatedAt: new Date().toISOString(),
            };
            const nextTrades = [newTrade, ...botTradesRef.current];
            persistDemoState(updatedWallet, latestState, nextTrades);
            botTradesRef.current = nextTrades;
            setBotTrades(nextTrades);
          } else {
            const batchRes = await openBotTradeBatch(
              user!.uid,
              latestWallet,
              newTrade,
              nextBalUsd,
            );
            updatedWallet = batchRes.wallet;
            setBotTrades((prev) => [newTrade, ...prev]);
          }

          walletRef.current = updatedWallet;
          setWallet(updatedWallet);

          availableWalletUsd = updatedWallet.balanceUsd;
          availableBotCapitalUsd = Math.max(0, availableBotCapitalUsd - marginUsd);
          openSlotsUsed += 1;
          activeSymbolsSet.add(symKey);

          evaluatedCandidates.push({
            ...cand,
            decision: 'EXECUTED',
          });

          appendLog(
            'OPEN',
            `Bot Buka ${cand.side} ${cand.symbol} (${latestState.leverage}x)`,
            `Entry ${formatPrice(cand.entryPrice, cand.currency)} · Margin $${marginUsd.toFixed(2)} · Risiko SL $${actualRiskUsd.toFixed(2)} (${latestState.riskPerTradePct}%) · Target TP $${targetRewardUsd.toFixed(2)} (1:${latestState.targetRatio})`,
            cand.symbol,
          );
        }

        setRadarCandidates(evaluatedCandidates);

        if (allowExecution && latestState.status === 'running') {
          const executedCount = evaluatedCandidates.filter((c) => c.decision === 'EXECUTED').length;
          appendLog(
            'SCAN',
            `Siklus Pemindai Selesai (${scanData.scannedCount} Aset)`,
            executedCount > 0
              ? `${executedCount} order baru dieksekusi disiplin sesuai rasio 1:${latestState.targetRatio}.`
              : `${stillOpen.length}/${latestState.maxOpenPositions} posisi aktif dipantau · Belum ada setup tambahan memenuhi skor >= ${latestState.minConfidenceScore}.`,
          );
        }
      } catch (err) {
        appendLog(
          'SYSTEM',
          'Siklus Pemindai Menunggu',
          err instanceof Error ? err.message : 'Kendala jaringan saat memindai pasar.',
        );
      } finally {
        cycleBusyRef.current = false;
        setIsRunningCycle(false);
      }
    },
    [isDemoBotMode, effectiveBotUid, user, persistDemoState, executeCloseBotTrade, appendLog],
  );

  // Autonomous Loop & 1-second Countdown Timer
  useEffect(() => {
    if ((!isDemoBotMode && !user) || !botState || botState.status !== 'running') {
      return;
    }

    const intervalSec = Math.max(8, botState.scanIntervalSec || 15);

    const timer = window.setInterval(() => {
      setCountdownSec((prev) => {
        if (prev <= 1) {
          void runBotScanCycle(true);
          return intervalSec;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isDemoBotMode, user, botState?.status, botState?.scanIntervalSec, runBotScanCycle]);

  // Initial passive market scan preview when page loads
  useEffect(() => {
    if ((isDemoBotMode || user) && botState && !lastScanResult) {
      void runBotScanCycle(true);
    }
  }, [isDemoBotMode, user, botState, lastScanResult, runBotScanCycle]);

  // Zero-delay live tick subscription for all open bot positions
  const botOpenSymbols = useMemo(
    () => Array.from(new Set(openTrades.map((t) => t.symbol.toUpperCase()))),
    [openTrades],
  );

  const handleBotLiveTick = useCallback((tickSym: string, price: number) => {
    const upper = normalizeTickSymbolKey(tickSym);
    setLiveMarks((prev) => {
      if (prev[upper] === price) return prev;
      return { ...prev, [upper]: price };
    });
  }, []);

  const botLiveTicks = useLivePriceTicks({
    symbols: botOpenSymbols,
    enabled: botOpenSymbols.length > 0,
    pollIntervalMs: 1000,
    onTick: handleBotLiveTick,
  });

  const handleStartBot = async () => {
    if (!isDemoBotMode && !user) {
      onRequireSignIn();
      return;
    }
    if (!wallet || !botState) return;

    const totalAvailEquity = wallet.balanceUsd + totalOpenMarginUsd;
    if (totalAvailEquity <= 0) {
      if (isDemoBotMode) {
        setBannerNotice('Saldo Bot Demo Anda kosong ($0). Silakan atur atau reset Saldo Virtual Demo terlebih dahulu.');
        setShowDemoBalanceEditor(true);
      } else {
        setBannerNotice('Saldo Akun Real Anda masih kosong ($0). Silakan lakukan Top Up Saldo terlebih dahulu dan tunggu persetujuan Admin.');
        setShowTopupModal(true);
      }
      return;
    }

    if (botState.allocatedCapitalUsd <= 0) {
      setBannerNotice('Tentukan Modal Alokasi Bot lebih besar dari 0 sebelum menjalankan bot.');
      return;
    }

    const clampedCap = Math.min(totalAvailEquity, Math.max(1, botState.allocatedCapitalUsd));
    const nextState: BotStateRecord = {
      ...botState,
      allocatedCapitalUsd: Number(clampedCap.toFixed(2)),
      status: 'running',
      dailyDate: getTodayDateStr(),
      updatedAt: new Date().toISOString(),
    };
    const saved = isDemoBotMode ? nextState : await saveBotState(user!.uid, nextState);
    if (isDemoBotMode) {
      persistDemoState(wallet, saved, botTradesRef.current);
    }
    botStateRef.current = saved;
    setBotState(saved);
    setCapitalInputText(String(saved.allocatedCapitalUsd));
    setCountdownSec(saved.scanIntervalSec || 15);
    setBannerNotice(null);
    appendLog(
      'SYSTEM',
      isDemoBotMode ? 'Bot Trading Demo Otonom Diaktifkan!' : 'Bot Trading Live Otonom Diaktifkan!',
      `Modal $${saved.allocatedCapitalUsd.toFixed(2)} · Risiko ${saved.riskPerTradePct}% · Target R:R 1:${saved.targetRatio} · Memindai ${saved.assetClass} (${saved.timeframe}).`,
    );
    await runBotScanCycle(true);
  };

  const handlePauseBot = async () => {
    if ((!isDemoBotMode && !user) || !botState) return;
    const nextState: BotStateRecord = {
      ...botState,
      status: 'paused',
      updatedAt: new Date().toISOString(),
    };
    const saved = isDemoBotMode ? nextState : await saveBotState(user!.uid, nextState);
    if (isDemoBotMode && walletRef.current) {
      persistDemoState(walletRef.current, saved, botTradesRef.current);
    }
    botStateRef.current = saved;
    setBotState(saved);
    appendLog('SYSTEM', 'Bot Dijeda', 'Siklus eksekusi baru dihentikan sementara. Posisi aktif tetap tersimpan.');
  };

  const handleStopAndCloseAll = async () => {
    if ((!isDemoBotMode && !user) || !botState) return;
    const nextState: BotStateRecord = {
      ...botState,
      status: 'idle',
      updatedAt: new Date().toISOString(),
    };
    const saved = isDemoBotMode ? nextState : await saveBotState(user!.uid, nextState);
    if (isDemoBotMode && walletRef.current) {
      persistDemoState(walletRef.current, saved, botTradesRef.current);
    }
    botStateRef.current = saved;
    setBotState(saved);

    const openNow = botTradesRef.current.filter((t) => t.status === 'OPEN');
    for (const trade of openNow) {
      const mark = liveMarks[trade.symbol.toUpperCase()] || trade.markPrice || trade.entryPrice;
      await executeCloseBotTrade(trade, mark, 'MANUAL');
    }
    appendLog('SYSTEM', 'Bot Dihentikan & Semua Posisi Ditutup', `${openNow.length} posisi aktif ditutup pada harga pasar.`);
  };

  const handleExportCsv = () => {
    if (closedTrades.length === 0) return;
    const headers = [
      'ID', 'Symbol', 'Side', 'Timeframe', 'Leverage', 'Entry', 'Exit', 'StopLoss', 'TakeProfit',
      'MarginUSD', 'RiskUSD', 'TargetRatio', 'RealizedPnlUSD', 'RMultiple', 'CloseReason', 'OpenedAt', 'ClosedAt',
    ];
    const rows = closedTrades.map((t) => [
      t.id, t.symbol, t.side, t.timeframe, t.leverage, t.entryPrice, t.exitPrice ?? '',
      t.stopLossPrice, t.takeProfitPrice, t.marginUsd.toFixed(2), t.riskUsd.toFixed(2),
      `1:${t.targetRatio}`, (t.realizedPnlUsd ?? 0).toFixed(2), (t.realizedRMultiple ?? 0).toFixed(2),
      t.closeReason, t.openedAt, t.closedAt ?? '',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `solvee-bot-trades-${getTodayDateStr()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Custom SVG Equity Curve Renderer
  const renderEquityCurve = () => {
    const pts = equitySeries.points;
    const width = 640;
    const height = 190;
    const padX = 14;
    const padY = 18;
    const vals = pts.map((p) => p.equity);
    const minVal = Math.min(...vals) * 0.995;
    const maxVal = Math.max(...vals, minVal + 1) * 1.005;
    const span = Math.max(1e-6, maxVal - minVal);

    const coords = pts.map((p, idx) => {
      const x = pts.length === 1 ? width / 2 : padX + (idx / (pts.length - 1)) * (width - padX * 2);
      const y = height - padY - ((p.equity - minVal) / span) * (height - padY * 2);
      return { ...p, x, y };
    });

    const linePath = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const areaPath =
      coords.length > 0
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`
        : '';

    const isPositive = equitySeries.currentEquity >= (pts[0]?.equity ?? 0);
    const strokeHex = isPositive ? '#10b981' : '#f43f5e';

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Kurva Ekuitas & Konsistensi Bot
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Progres pertumbuhan modal bot dari awal alokasi termasuk posisi aktif
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
            <div>
              <span className="text-slate-500 dark:text-slate-400 mr-1.5">Max DD:</span>
              <span className="font-bold text-rose-600 dark:text-rose-400">
                -{equitySeries.maxDrawdownPct.toFixed(2)}%
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 mr-1.5">Avg R:</span>
              <span className={`font-bold ${analytics.avgR >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {analytics.avgR >= 0 ? '+' : ''}{analytics.avgR.toFixed(2)}R
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-2">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 overflow-visible">
            <defs>
              <linearGradient id="botEqGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeHex} stopOpacity="0.28" />
                <stop offset="100%" stopColor={strokeHex} stopOpacity="0.01" />
              </linearGradient>
            </defs>
            {[0.25, 0.5, 0.75].map((frac) => {
              const y = padY + frac * (height - padY * 2);
              return (
                <line
                  key={frac}
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-800"
                  strokeDasharray="3 4"
                />
              );
            })}
            {areaPath && <path d={areaPath} fill="url(#botEqGrad)" />}
            {linePath && (
              <path d={linePath} fill="none" stroke={strokeHex} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            )}
            {coords.map((c, idx) => (
              <circle
                key={idx}
                cx={c.x}
                cy={c.y}
                r={idx === coords.length - 1 ? 4 : 2.5}
                fill={idx === coords.length - 1 ? strokeHex : '#0f172a'}
                stroke={strokeHex}
                strokeWidth="1.5"
              />
            ))}
          </svg>
          <div className="flex items-center justify-between px-2 pt-1 text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            <span>Modal Awal: {formatMoneyGlobal(pts[0]?.equity || 0, 'USD')}</span>
            <span>Ekuitas Bot Sekarang: {formatMoneyGlobal(equitySeries.currentEquity, 'USD')}</span>
          </div>
        </div>
      </div>
    );
  };

  if (!user && !isDemoBotMode) {
    return (
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center max-w-2xl mx-auto space-y-4">
        <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
          <Bot className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Bot Trading Otonom Solvee
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Masuk dengan akun Google Anda untuk melakukan top up saldo via metode pembayaran resmi Admin, mengatur modal, risiko per trade, serta rasio R:R, lalu membiarkan bot memindai aset dan mengeksekusi trade terus-menerus secara disiplin.
          </p>
        </div>
        <button
          type="button"
          onClick={onRequireSignIn}
          className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-2"
        >
          <LogIn className="w-4 h-4" />
          <span>Masuk dengan Google</span>
        </button>
      </section>
    );
  }

  const isRunning = botState?.status === 'running';
  const maxBotAllocUsd = Math.max(0, walletBalanceUsd + totalOpenMarginUsd);
  const statusLabel =
    botState?.status === 'running'
      ? `Berjalan Otomatis · Siklus ${countdownSec}d`
      : botState?.status === 'paused'
      ? 'Dijeda Sementara'
      : botState?.status === 'stopped_drawdown'
      ? 'Dihentikan Circuit Breaker Drawdown'
      : 'Siap Dijalankan';

  return (
    <div className="space-y-5">
      {/* Header Command Bar & 3-Step Flow Indicator */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              <span className={`inline-flex items-center gap-1.5 font-bold ${isRunning ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}>
                <span className={`w-2 h-2 rounded-full ${isRunning ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                {statusLabel}
              </span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="text-slate-500 dark:text-slate-400">Teknologi AI Canggih</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              {isDemoBotMode
                ? 'Bot Trading Demo Otonom & Manajemen Risiko Disiplin'
                : 'Bot Trading Live Otonom (Akun Real)'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {isDemoBotMode
                ? 'Uji strategi bot trading otomatis dengan saldo virtual bebas ketik. Bot memindai pasar real-time, memasang SL/TP, BE +1R, dan Trailing Stop secara disiplin.'
                : 'Top up saldo via Admin, tetapkan modal alokasi, risiko per trade, serta target rasio R:R—bot memindai pasar real-time dan mengeksekusi trade berulang kali secara konsisten.'}
            </p>
            {canAccessLiveBot ? (
              <div className="inline-flex flex-wrap items-center p-0.5 mt-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setBotAccountMode('live')}
                  className={`px-3 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    !isDemoBotMode
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Bot Trading Live (Akun Real)
                </button>
                <button
                  type="button"
                  onClick={() => setBotAccountMode('demo')}
                  className={`px-3 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isDemoBotMode
                      ? 'bg-amber-500 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Bot Trading Demo (Simulasi)
                </button>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-md border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/30 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                <span>Mode Bot Trading Demo (Saldo Virtual — Bebas Ketik)</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isDemoBotMode ? (
              <button
                type="button"
                onClick={() => setShowDemoBalanceEditor((prev) => !prev)}
                className="px-3.5 py-2 rounded-lg border border-amber-500/50 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/70 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Atur Saldo Demo</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setTopupError(null);
                  setTopupSuccess(null);
                  setShowTopupModal(true);
                }}
                className="px-3.5 py-2 rounded-lg border border-emerald-500/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Top Up Saldo Real</span>
                {pendingTopupCount > 0 && (
                  <span className="ml-1 px-1.5 py-px rounded bg-amber-500 text-white text-[10px] font-mono tabular-nums">
                    {pendingTopupCount}
                  </span>
                )}
              </button>
            )}

            {canAccessBinanceBot && (
              <button
                type="button"
                onClick={() => {
                  setActiveBottomTab('binance');
                  setTimeout(() => {
                    document.getElementById('bot-binance-section')?.scrollIntoView({ behavior: 'smooth' });
                  }, 40);
                }}
                className="px-3.5 py-2 rounded-lg border border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/60 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Koneksi Binance</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleRefreshWalletAndTopups()}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title={isDemoBotMode ? 'Sinkronkan Saldo Demo' : 'Cek Saldo & Persetujuan Top Up Admin'}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingAccount ? 'animate-spin' : ''}`} />
              <span>Cek Saldo</span>
            </button>

            {isRunning ? (
              <button
                type="button"
                onClick={() => void handlePauseBot()}
                className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>Jeda Bot</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleStartBot()}
                disabled={isLoadingAccount}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Jalankan Bot Sekarang</span>
              </button>
            )}

            {(isRunning || openTrades.length > 0) && (
              <button
                type="button"
                onClick={() => void handleStopAndCloseAll()}
                className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5" />
                <span>Stop & Tutup Posisi</span>
              </button>
            )}
          </div>
        </div>

        {/* Inline Demo Virtual Balance Editor */}
        {isDemoBotMode && showDemoBalanceEditor && (
          <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 flex flex-col sm:flex-row sm:items-end gap-3 text-xs">
            <label className="flex-1 space-y-1">
              <span className="font-semibold text-amber-900 dark:text-amber-200">
                Ketik Saldo Virtual Bot Demo (USD)
              </span>
              <input
                type="number"
                min="10"
                step="any"
                value={demoBalanceInput}
                onChange={(e) => setDemoBalanceInput(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono font-bold"
              />
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              {[1000, 10000, 50000, 100000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDemoBalanceInput(String(preset))}
                  className="px-2.5 py-2 rounded-md border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-amber-800 dark:text-amber-200 font-mono font-semibold hover:bg-amber-100 dark:hover:bg-amber-950/60"
                >
                  ${preset.toLocaleString('en-US')}
                </button>
              ))}
              <button
                type="button"
                onClick={handleApplyDemoBalance}
                className="px-3.5 py-2 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold"
              >
                Terapkan & Reset
              </button>
            </div>
          </div>
        )}

        {/* 3-Step Flow Rail */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
          <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
            <div className={`w-6 h-6 rounded-md flex items-center justify-center font-mono font-bold text-xs shrink-0 ${totalWalletEquityUsd > 0 ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
              1
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                {isDemoBotMode ? 'Saldo Demo Bot (Ketik Bebas)' : 'Top Up Saldo via Payment Admin'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {isDemoBotMode
                  ? `Simulasi aktif · Saldo bebas ${formatMoneyGlobal(walletBalanceUsd, 'USD')}`
                  : totalWalletEquityUsd > 0
                  ? `Terverifikasi · Saldo bebas ${formatMoneyGlobal(walletBalanceUsd, 'USD')}`
                  : pendingTopupCount > 0
                  ? `${pendingTopupCount} top up menunggu persetujuan Admin`
                  : 'Ajukan deposit lewat Midtrans atau Stripe'}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
            <div className={`w-6 h-6 rounded-md flex items-center justify-center font-mono font-bold text-xs shrink-0 ${(botState?.allocatedCapitalUsd || 0) > 0 ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
              2
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                Atur Modal, Risiko & Rasio
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Modal {formatMoneyGlobal(botState?.allocatedCapitalUsd || 0, 'USD')} · Risk {botState?.riskPerTradePct ?? 1.5}% · 1:{botState?.targetRatio ?? 2}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
            <div className={`w-6 h-6 rounded-md flex items-center justify-center font-mono font-bold text-xs shrink-0 ${isRunning ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
              3
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                Pemindai Aset & Trade Disiplin
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {isRunning
                  ? `Aktif memindai ${radarCandidates.length || 0} aset tiap ${botState?.scanIntervalSec || 15}d`
                  : 'Otomatis cari setup, BE +1R, Trailing, & re-entry'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Zero-Balance Warning / Notice (Real Mode Only) */}
      {!isDemoBotMode && totalWalletEquityUsd <= 0 && !isLoadingAccount && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div>
              <span className="font-semibold">Saldo Akun Real Anda masih $0.</span> Untuk menjalankan Bot Trading otonom, silakan lakukan top up menggunakan metode pembayaran resmi yang disediakan Admin. Setelah disetujui di Admin Panel, saldo otomatis tersedia untuk bot.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowTopupModal(true)}
            className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Top Up Sekarang
          </button>
        </div>
      )}

      {bannerNotice && (
        <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3">
          <span>{bannerNotice}</span>
          <button type="button" onClick={() => setBannerNotice(null)} className="text-emerald-600 dark:text-emerald-400 hover:opacity-75">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 4-Card KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isDemoBotMode ? 'Saldo Demo Bot Bebas' : 'Saldo Akun Real Bebas'}
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {formatMoneyGlobal(walletBalanceUsd, 'USD')}
          </div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            Ekuitas Total: {formatMoneyGlobal(totalWalletEquityUsd, 'USD')}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Modal Bot & Floating PnL</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {formatMoneyGlobal(botState?.allocatedCapitalUsd || 0, 'USD')}
          </div>
          <div
            className={`text-[11px] font-mono font-semibold mt-0.5 tabular-nums ${
              totalFloatingPnlUsd >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            Floating: {totalFloatingPnlUsd >= 0 ? '+' : ''}{formatMoneyGlobal(totalFloatingPnlUsd, 'USD')} ({openTrades.length}/{botState?.maxOpenPositions ?? 3} slot)
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Net PnL Realisasi Bot</div>
          <div
            className={`text-xl font-bold font-mono tabular-nums mt-1 ${
              analytics.netRealized >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {analytics.netRealized >= 0 ? '+' : ''}{formatMoneyGlobal(analytics.netRealized, 'USD')}
          </div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            Harian: {(botState?.dailyPnlUsd ?? 0) >= 0 ? '+' : ''}{formatMoneyGlobal(botState?.dailyPnlUsd ?? 0, 'USD')}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Win Rate & Profit Factor</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {analytics.winRate.toFixed(1)}% · PF {analytics.profitFactor.toFixed(2)}
          </div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {analytics.wins}W / {analytics.losses}L ({analytics.total} trade)
          </div>
        </div>
      </section>

      {/* Main Split: Left Bot Configurator & Risk Math | Right Equity Curve + Scanner / Status */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Strategy & Risk Configurator */}
        <section className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Konfigurasi Modal, Risiko & Rasio Bot
              </h2>
            </div>
            <button
              type="button"
              onClick={() => void handlePersistBotConfig()}
              disabled={isSavingConfig || !botState}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
            >
              {isSavingConfig ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </div>

          {botState && (
            <div className="space-y-4 text-xs">
              {/* 1. Capital Allocation */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">
                    Modal Alokasi Bot (USD Equity)
                  </label>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Maks: ${maxBotAllocUsd.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={capitalInputText}
                    onChange={(e) => {
                      setCapitalInputText(e.target.value);
                      const num = Number(e.target.value);
                      if (Number.isFinite(num) && num >= 0) {
                        updateBotConfigField('allocatedCapitalUsd', Math.min(maxBotAllocUsd || 1_000_000, num));
                      }
                    }}
                    className="flex-1 px-3 py-2 font-mono font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                  />
                  <div className="px-2.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono text-[11px] text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                    ≈ {formatMoneyGlobal(botState.allocatedCapitalUsd, 'USD')}
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[0.25, 0.5, 0.75, 1].map((pct) => {
                    const val = Number((maxBotAllocUsd * pct).toFixed(2));
                    return (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => {
                          updateBotConfigField('allocatedCapitalUsd', val);
                          setCapitalInputText(String(val));
                        }}
                        className="py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-mono text-[11px] font-medium text-slate-600 dark:text-slate-300"
                      >
                        {pct * 100}%
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Risk per Trade (%) & Target Risk:Reward Ratio */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Resiko per Trade (%)
                    </label>
                    <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                      {botState.riskPerTradePct}%
                    </span>
                  </div>
                  <input
                    type="number"
                    min="0.25"
                    max="15"
                    step="0.25"
                    value={botState.riskPerTradePct}
                    onChange={(e) => {
                      const val = Math.max(0.1, Math.min(25, Number(e.target.value) || 1));
                      updateBotConfigField('riskPerTradePct', val);
                    }}
                    className="w-full px-3 py-1.5 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  <div className="grid grid-cols-4 gap-1">
                    {[0.5, 1, 2, 3].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => updateBotConfigField('riskPerTradePct', r)}
                        className={`py-1 rounded font-mono text-[10px] font-semibold transition-colors ${
                          botState.riskPerTradePct === r
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {r}%
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Rasio Target (1 : R)
                    </label>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      1 : {botState.targetRatio}
                    </span>
                  </div>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    step="0.1"
                    value={botState.targetRatio}
                    onChange={(e) => {
                      const val = Math.max(1, Math.min(20, Number(e.target.value) || 2));
                      updateBotConfigField('targetRatio', val);
                    }}
                    className="w-full px-3 py-1.5 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  <div className="grid grid-cols-4 gap-1">
                    {[1.5, 2, 2.5, 3].map((rr) => (
                      <button
                        key={rr}
                        type="button"
                        onClick={() => updateBotConfigField('targetRatio', rr)}
                        className={`py-1 rounded font-mono text-[10px] font-semibold transition-colors ${
                          botState.targetRatio === rr
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        1:{rr}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 3. Scanner Scope, Bias & Timeframe */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Pasar Pemindai Aset
                  </span>
                  <select
                    value={botState.assetClass}
                    onChange={(e) => updateBotConfigField('assetClass', e.target.value as AssetClassFilter)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {ASSET_SCOPE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 block">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Arah Trading Bot
                  </span>
                  <select
                    value={botState.directionBias}
                    onChange={(e) => updateBotConfigField('directionBias', e.target.value as BotDirectionBias)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="both">Otomatis LONG & SHORT</option>
                    <option value="long">Khusus LONG (Bullish)</option>
                    <option value="short">Khusus SHORT (Bearish)</option>
                  </select>
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="font-semibold text-slate-700 dark:text-slate-300 block">
                  Timeframe Analisa Pemindai
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {TIMEFRAME_OPTIONS.map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => updateBotConfigField('timeframe', tf)}
                      className={`py-1.5 rounded-md font-mono font-semibold text-xs transition-colors ${
                        botState.timeframe === tf
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4. Leverage, Max Concurrent Slots, Max Daily Drawdown, Scan Interval */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <label className="space-y-1 block">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Leverage</span>
                  <select
                    value={botState.leverage}
                    onChange={(e) => updateBotConfigField('leverage', Number(e.target.value))}
                    className="w-full px-2 py-1.5 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {[1, 2, 3, 5, 10, 15, 20, 25].map((lv) => (
                      <option key={lv} value={lv}>{lv}x</option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 block">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Maks Posisi</span>
                  <select
                    value={botState.maxOpenPositions}
                    onChange={(e) => updateBotConfigField('maxOpenPositions', Number(e.target.value))}
                    className="w-full px-2 py-1.5 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>{n} Slot</option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 block">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Batas Rugi/Hari</span>
                  <select
                    value={botState.maxDailyDrawdownPct}
                    onChange={(e) => updateBotConfigField('maxDailyDrawdownPct', Number(e.target.value))}
                    className="w-full px-2 py-1.5 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {[3, 5, 8, 10, 15, 20, 30].map((d) => (
                      <option key={d} value={d}>{d}%</option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 block">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Interval Scan</span>
                  <select
                    value={botState.scanIntervalSec}
                    onChange={(e) => {
                      const s = Number(e.target.value);
                      updateBotConfigField('scanIntervalSec', s);
                      setCountdownSec(s);
                    }}
                    className="w-full px-2 py-1.5 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {[10, 15, 25, 45, 60].map((s) => (
                      <option key={s} value={s}>{s} detik</option>
                    ))}
                  </select>
                </label>
              </div>

              {/* 5. Confidence Filter & Protection Toggles */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Filter Kualitas Sinyal Pemindai (Min Score)
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    {botState.minConfidenceScore} / 100
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={85}
                  step={2}
                  value={botState.minConfidenceScore}
                  onChange={(e) => updateBotConfigField('minConfidenceScore', Number(e.target.value))}
                  className="w-full accent-emerald-600"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <label className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={botState.autoBreakevenAt1R}
                      onChange={(e) => updateBotConfigField('autoBreakevenAt1R', e.target.checked)}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200">
                      Auto Breakeven SL saat +1R
                    </span>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={botState.trailingStopAt15R}
                      onChange={(e) => updateBotConfigField('trailingStopAt15R', e.target.checked)}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200">
                      Trailing Profit saat +1.5R
                    </span>
                  </label>
                </div>
              </div>

              {/* 6. Live Risk Sizing Math Summary Box */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/80 p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Gauge className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Kalkulasi Disiplin Per Eksekusi</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 font-mono text-xs tabular-nums">
                  <div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Maks Risiko / Trade</div>
                    <div className="font-bold text-rose-600 dark:text-rose-400">
                      -{formatMoneyGlobal(riskMathPreview.riskUsd, 'USD')}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Target Profit (1:{botState.targetRatio})</div>
                    <div className="font-bold text-emerald-600 dark:text-emerald-400">
                      +{formatMoneyGlobal(riskMathPreview.rewardUsd, 'USD')}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Min Win Rate Breakeven</div>
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      {riskMathPreview.breakevenWinRate.toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Batas Guard Harian</div>
                    <div className="font-bold text-amber-600 dark:text-amber-400">
                      -{formatMoneyGlobal(riskMathPreview.dailyLimitUsd, 'USD')} ({riskMathPreview.maxLossesBeforeGuard}x SL)
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT COLUMN: Live Equity Curve + Instant Engine Control */}
        <div className="xl:col-span-7 space-y-5">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            {renderEquityCurve()}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums">
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Expectancy / Trade</div>
                <div className={`font-bold mt-0.5 ${analytics.expectancyUsd >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {analytics.expectancyUsd >= 0 ? '+' : ''}{formatMoneyGlobal(analytics.expectancyUsd, 'USD')}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Trade Terbaik</div>
                <div className="font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                  +{formatMoneyGlobal(botState?.bestTradeUsd ?? 0, 'USD')}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Trade Terburuk</div>
                <div className="font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                  {formatMoneyGlobal(botState?.worstTradeUsd ?? 0, 'USD')}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Streak Aktif</div>
                <div className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {(botState?.consecutiveWins ?? 0) > 0
                    ? `${botState?.consecutiveWins}W`
                    : (botState?.consecutiveLosses ?? 0) > 0
                    ? `${botState?.consecutiveLosses}L`
                    : '0'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <Radar className={`w-4 h-4 text-emerald-500 ${isRunningCycle ? 'animate-spin' : ''}`} />
                <span>
                  {lastScanResult
                    ? `Pemindaian terakhir: ${new Date(lastScanResult.generatedAt).toLocaleTimeString('id-ID')} (${lastScanResult.scannedCount} aset)`
                    : 'Menunggu pemindaian aset pertama...'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void runBotScanCycle(isRunning)}
                disabled={isRunningCycle}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Zap className="w-3.5 h-3.5 text-emerald-500" />
                <span>{isRunningCycle ? 'Memindai...' : isRunning ? 'Jalankan Siklus Sekarang' : 'Uji Pindai Pasar'}</span>
              </button>
            </div>
          </section>

          {/* Compact Live Journal Preview */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Aktivitas Eksekusi Disiplin Terbaru
              </h3>
              <button
                type="button"
                onClick={() => setActiveBottomTab('logs')}
                className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                Lihat Semua ({logs.length})
              </button>
            </div>
            {logs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                Log eksekusi bot akan muncul real-time di sini saat Anda menjalankan siklus pemindai & eksekusi.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {logs.slice(0, 5).map((log) => (
                  <div
                    key={log.id}
                    className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {log.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {log.detail}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0 tabular-nums">
                      {new Date(log.timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Bottom Workspace Tabs: Open Positions | Scanner Radar | Trade History | Execution Journal */}
      <section id="bot-binance-section" className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 sm:px-5 pt-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 min-w-0">
          <div className="flex-1 min-w-0">
            <ScrollableSubMenu trackClassName="gap-1 pb-0.5" ariaLabel="Tab workspace bot trading">
              {[
                { id: 'positions' as const, label: `Posisi Bot Aktif (${openTrades.length})`, icon: TrendingUp },
                { id: 'radar' as const, label: `Radar Pemindai Aset (${radarCandidates.length})`, icon: Radar },
                { id: 'history' as const, label: `Riwayat Trade (${closedTrades.length})`, icon: History },
                { id: 'logs' as const, label: `Jurnal Eksekusi (${logs.length})`, icon: Activity },
                { id: 'binance' as const, label: canAccessBinanceBot ? 'Koneksi Binance API' : 'Koneksi Binance (Izin Admin)', icon: canAccessBinanceBot ? Link2 : Lock },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeBottomTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveBottomTab(tab.id)}
                    className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                        : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </ScrollableSubMenu>
          </div>

          {activeBottomTab === 'history' && closedTrades.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="mb-2 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
            >
              <Download className="w-3 h-3" />
              <span>Unduh CSV</span>
            </button>
          )}
        </div>

        <div className="p-4 sm:p-5">
          {/* TAB 1: Active Open Positions */}
          {activeBottomTab === 'positions' && (
            openTrades.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <Bot className="w-8 h-8 text-slate-400 mx-auto" />
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Belum Ada Posisi Bot Terbuka
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Pastikan saldo real tersedia, atur modal alokasi, resiko & rasio 1:R, lalu klik "Jalankan Bot Sekarang" agar bot memindai dan membuka posisi secara otomatis.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {openTrades.map((pos) => {
                  const mark = resolveSymbolPrice(pos.symbol, botLiveTicks.prices, liveMarks) || pos.markPrice || pos.entryPrice;
                  const floatingUsd = calcTradeFloatingPnlUsd(pos, mark);
                  const rNow = pos.riskUsd > 0 ? floatingUsd / pos.riskUsd : 0;
                  const rangeSpan = Math.abs(pos.takeProfitPrice - pos.stopLossPrice);
                  const progressPct =
                    rangeSpan > 0
                      ? Math.max(
                          0,
                          Math.min(
                            100,
                            pos.side === 'LONG'
                              ? ((mark - pos.stopLossPrice) / rangeSpan) * 100
                              : ((pos.stopLossPrice - mark) / rangeSpan) * 100,
                          ),
                        )
                      : 50;

                  return (
                    <div
                      key={pos.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">
                              {pos.symbol}
                            </span>
                            <span
                              className={`text-[11px] font-mono font-bold ${
                                pos.side === 'LONG'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {pos.side} {pos.leverage}x
                            </span>
                            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                              · {pos.timeframe} · 1:{pos.targetRatio}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {pos.strategyPattern} · RSI {pos.rsiAtEntry}
                            {pos.movedToBreakeven && ' · SL Terkunci Profit/BE'}
                          </div>
                        </div>

                        <div className="text-right font-mono tabular-nums">
                          <div
                            className={`text-sm font-bold inline-block px-1.5 py-0.5 rounded transition-colors duration-150 ${
                              botLiveTicks.directions[pos.symbol.toUpperCase()] === 'up'
                                ? 'bg-emerald-500/10'
                                : botLiveTicks.directions[pos.symbol.toUpperCase()] === 'down'
                                ? 'bg-rose-500/10'
                                : ''
                            } ${
                              floatingUsd >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {floatingUsd >= 0 ? '+' : ''}{formatMoneyGlobal(floatingUsd, 'USD')}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {rNow >= 0 ? '+' : ''}{rNow.toFixed(2)}R · {botLiveTicks.wsConnected ? 'LIVE' : 'SYNC'}
                          </div>
                        </div>
                      </div>

                      {/* Price levels & SL->TP Track */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                          <span className="text-rose-600 dark:text-rose-400">
                            SL: {formatPrice(pos.stopLossPrice, pos.currency)}
                          </span>
                          <span className="text-slate-900 dark:text-slate-100 font-bold">
                            Mark: {formatPrice(mark, pos.currency)}
                          </span>
                          <span className="text-emerald-600 dark:text-emerald-400">
                            TP: {formatPrice(pos.takeProfitPrice, pos.currency)}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              floatingUsd >= 0 ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                            style={{ width: `${progressPct.toFixed(1)}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        <span>
                          Qty{' '}
                          <strong className="text-slate-900 dark:text-slate-100">
                            {pos.quantity >= 1000
                              ? pos.quantity.toLocaleString('en-US', { maximumFractionDigits: 2 })
                              : pos.quantity >= 1
                              ? pos.quantity.toLocaleString('en-US', { maximumFractionDigits: 4 })
                              : pos.quantity.toFixed(6).replace(/0+$/, '').replace(/\.$/, '')}{' '}
                            {pos.symbol.toUpperCase().replace(/\/(USDT|USD|IDR|EUR|GBP|JPY)$/i, '').replace(/\.JK$/i, '')}
                          </strong>{' '}
                          · Entry {formatPrice(pos.entryPrice, pos.currency)} · Margin ${pos.marginUsd.toFixed(2)} · Risk ${pos.riskUsd.toFixed(2)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {onOpenTickerInDemo && (
                            <button
                              type="button"
                              onClick={() => onOpenTickerInDemo(pos.symbol)}
                              className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Chart</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void executeCloseBotTrade(pos, mark, 'MANUAL')}
                            className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white font-semibold"
                          >
                            Tutup
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}

          {/* TAB 2: Scanner Radar Table */}
          {activeBottomTab === 'radar' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-3">Aset</th>
                    <th className="py-2.5 px-2">Bias & Pola</th>
                    <th className="py-2.5 px-2 text-right">Skor</th>
                    <th className="py-2.5 px-2 text-right">RSI(14)</th>
                    <th className="py-2.5 px-2 text-right">Entry</th>
                    <th className="py-2.5 px-2 text-right">Stop Loss</th>
                    <th className="py-2.5 px-2 text-right">Take Profit (1:{botState?.targetRatio ?? 2})</th>
                    <th className="py-2.5 pl-3">Keputusan Bot</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {radarCandidates.map((cand) => (
                    <tr key={`${cand.symbol}-${cand.side}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-3">
                        <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          {cand.symbol}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {cand.assetClass}
                        </div>
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-1 font-mono font-bold">
                          {cand.side === 'LONG' ? (
                            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <ArrowDownRight className="w-3.5 h-3.5 text-rose-500" />
                          )}
                          <span className={cand.side === 'LONG' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                            {cand.side}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-44">
                          {cand.patternName}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {cand.score}/100
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {cand.rsi14}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatPrice(cand.entryPrice, cand.currency)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">
                        {formatPrice(cand.stopLossPrice, cand.currency)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatPrice(cand.takeProfitPrice, cand.currency)}
                      </td>
                      <td className="py-2.5 pl-3">
                        {cand.decision === 'EXECUTED' ? (
                          <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            EKSEKUSI
                          </span>
                        ) : cand.decision === 'SKIPPED' ? (
                          <span className="text-slate-500 dark:text-slate-400">
                            Lewati · {cand.skipReason}
                          </span>
                        ) : (
                          <span className="font-mono text-slate-600 dark:text-slate-300">
                            SIAP (Skor {cand.score})
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {radarCandidates.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        Belum ada hasil pemindai. Klik "Uji Pindai Pasar" atau jalankan bot.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 3: Closed Trade History */}
          {activeBottomTab === 'history' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-3">Aset</th>
                    <th className="py-2.5 px-2">Arah</th>
                    <th className="py-2.5 px-2 text-right">Entry</th>
                    <th className="py-2.5 px-2 text-right">Exit</th>
                    <th className="py-2.5 px-2 text-right">Margin</th>
                    <th className="py-2.5 px-2 text-right">R-Multiple</th>
                    <th className="py-2.5 px-2 text-right">Realized PnL</th>
                    <th className="py-2.5 pl-3">Status Tutup</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {closedTrades.map((t) => {
                    const pnl = t.realizedPnlUsd ?? 0;
                    const r = t.realizedRMultiple ?? 0;
                    return (
                      <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 pr-3">
                          <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                            {t.symbol}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            {new Date(t.closedAt || t.openedAt).toLocaleString('id-ID', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 font-mono font-bold">
                          <span className={t.side === 'LONG' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                            {t.side} {t.leverage}x
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatPrice(t.entryPrice, t.currency)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {formatPrice(t.exitPrice ?? t.markPrice, t.currency)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          ${t.marginUsd.toFixed(2)}
                        </td>
                        <td className={`py-2.5 px-2 text-right font-mono font-bold tabular-nums ${r >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                          {r >= 0 ? '+' : ''}{r.toFixed(2)}R
                        </td>
                        <td className={`py-2.5 px-2 text-right font-mono font-bold tabular-nums ${pnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                          {pnl >= 0 ? '+' : ''}{formatMoneyGlobal(pnl, 'USD')}
                        </td>
                        <td className="py-2.5 pl-3 font-medium text-slate-600 dark:text-slate-300">
                          {formatCloseReasonLabel(t.closeReason)}
                        </td>
                      </tr>
                    );
                  })}
                  {closedTrades.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        Belum ada trade bot yang ditutup.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 4: Execution Logs */}
          {activeBottomTab === 'logs' && (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {logs.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Belum ada catatan aktivitas eksekusi dalam sesi ini.
                </div>
              ) : (
                logs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[10px] text-emerald-600 dark:text-emerald-400">
                          [{log.level}]
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {log.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        {log.detail}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0 tabular-nums">
                      {new Date(log.timestamp).toLocaleTimeString('id-ID')}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 5: Binance Spot API Connector (Admin Allowlist Only) */}
          {activeBottomTab === 'binance' && (
            canAccessBinanceBot ? (
              <BinanceConnectorPanel
                key={user?.uid || 'anon'}
                userUid={user?.uid || ''}
                userEmail={user?.email || ''}
                radarCandidates={radarCandidates}
                onLog={(title, detail) => appendLog('SYSTEM', title, detail)}
              />
            ) : (
              <div className="max-w-lg mx-auto py-8 px-4 text-center space-y-4">
                <div className="w-11 h-11 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60 flex items-center justify-center mx-auto">
                  <Lock className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Koneksi Binance API Dibatasi oleh Admin
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {!user
                      ? 'Silakan masuk dengan akun Google Anda terlebih dahulu. Hanya akun yang diizinkan Admin di Admin Panel yang dapat menghubungkan API Key Binance.'
                      : `Akun ${user.email || user.uid} belum mendapat izin untuk menggunakan Bot Trading Connect Binance. Hubungi Admin agar akun Anda diaktifkan melalui Admin Panel (List User atau Whitelist Fitur).`}
                  </p>
                </div>
                {!user && (
                  <button
                    type="button"
                    onClick={onRequireSignIn}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Masuk Google</span>
                  </button>
                )}
              </div>
            )
          )}
        </div>
      </section>

      {/* Top Up Modal (Admin Payment Methods - Live Mode Only) */}
      {!isDemoBotMode && showTopupModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden my-6">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Top Up Saldo Real (Untuk Modal Bot Trading)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Pilih metode pembayaran yang dikelola Admin. Saldo otomatis masuk setelah persetujuan Admin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTopupModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitTopup} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Mata Uang
                  </label>
                  <select
                    value={topupCurrency}
                    onChange={(e) => {
                      const next = e.target.value === 'USD' ? 'USD' : 'IDR';
                      setTopupCurrency(next);
                      setTopupAmountInput(next === 'IDR' ? '1500000' : '100');
                    }}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="IDR">IDR (Rupiah)</option>
                    <option value="USD">USD (Dolar AS)</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Nominal Deposit ({topupCurrency})
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={topupAmountInput}
                    onChange={(e) => setTopupAmountInput(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(topupCurrency === 'IDR'
                  ? [50000, 100000, 250000, 500000, 1500000, 5000000]
                  : [10, 25, 100, 250, 500, 1000]
                ).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTopupAmountInput(String(preset))}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-mono ${
                      Number(topupAmountInput) === preset
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {topupCurrency === 'IDR'
                      ? `Rp ${preset.toLocaleString('id-ID')}`
                      : `$${preset.toLocaleString('en-US')}`}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Metode Pembayaran Resmi Admin
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {availablePaymentMethods.map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setSelectedPaymentId(pm.id)}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        selectedPaymentMethod?.id === pm.id
                          ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{pm.name}</div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {pm.accountNumber}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {selectedPaymentMethod && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Tujuan Transfer ({selectedPaymentMethod.code})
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
                      onClick={() => handleCopyAccount(selectedPaymentMethod.accountNumber, selectedPaymentMethod.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium inline-flex items-center gap-1"
                    >
                      {copiedKey === selectedPaymentMethod.id ? (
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
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Nama Pengirim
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
                    Referensi / Catatan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={transferNote}
                    onChange={(e) => setTransferNote(e.target.value)}
                    placeholder="No. referensi transfer"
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

              {topupSuccess && (
                <div className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{topupSuccess}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowTopupModal(false)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300"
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

              {/* User Top Up Request Status List */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Riwayat Pengajuan Top Up ({userTopups.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleRefreshWalletAndTopups()}
                    className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 hover:underline"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Cek Persetujuan Admin</span>
                  </button>
                </div>
                {userTopups.length === 0 ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Belum ada riwayat pengajuan top up.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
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
                            {req.adminNote ? ` · ${req.adminNote}` : ''}
                          </div>
                        </div>
                        <span
                          className={`font-mono font-bold uppercase text-[10px] shrink-0 ${
                            req.status === 'approved'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : req.status === 'rejected'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600 dark:text-amber-400'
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
          </div>
        </div>
      )}
    </div>
  );
};
