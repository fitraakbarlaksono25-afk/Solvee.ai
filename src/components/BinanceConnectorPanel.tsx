import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlink,
  Zap,
} from 'lucide-react';
import { BinanceArbitrageRadar } from './BinanceArbitrageRadar';
import { BinanceAutoBotCard } from './BinanceAutoBotCard';
import { BinanceProTerminal } from './BinanceProTerminal';
import { auth, getCurrentUserAuthHeaders } from '../lib/firebase';
import type { BotScanCandidate } from '../types/trading';
import { useWorkspaceSettings } from '../utils/i18n';

interface BinanceBalance {
  asset: string;
  free: number;
  locked: number;
}

interface BinanceSessionState {
  env: 'testnet' | 'live';
  maskedKey: string;
  canTrade: boolean;
  canWithdraw: boolean;
  balances: BinanceBalance[];
  startingUsdtFree: number | null;
  lastUsdtFree: number | null;
  maxLossPct: number;
  maxOrderUsdt: number;
  killSwitchTriggered: boolean;
  killSwitchReason: string | null;
  expiresAt: string;
  boundToAccount?: string;
}

// Non-secret in-memory UI cache scoped by Firebase UID so switching users never leaks session state.
// Actual auth uses both Firebase Bearer token + server-issued HttpOnly cookie (never localStorage/sessionStorage).
let cachedBinanceSession: { uid: string; data: BinanceSessionState } | null = null;
const BINANCE_FETCH_HEADERS = { 'X-Requested-With': 'BullScope' };

interface SymbolRules {
  symbol: string;
  minNotional: number;
  stepSize: number;
  minQty: number;
  price: number | null;
  ok: boolean;
  message?: string;
}

interface BinanceConnectorPanelProps {
  userUid?: string;
  userEmail?: string;
  radarCandidates?: BotScanCandidate[];
  onLog?: (title: string, detail: string) => void;
}

const SPOT_PAIRS = [
  'BTCUSDT',
  'ETHUSDT',
  'SOLUSDT',
  'BNBUSDT',
  'XRPUSDT',
  'DOGEUSDT',
  'ADAUSDT',
];

export const BinanceConnectorPanel: React.FC<BinanceConnectorPanelProps> = ({
  userUid = '',
  userEmail = '',
  radarCandidates = [],
  onLog,
}) => {
  const { fxRates } = useWorkspaceSettings();
  const idrPerUsd = useMemo(() => {
    const rate = Number(fxRates?.IDR);
    return Number.isFinite(rate) && rate > 1000 ? rate : 16200;
  }, [fxRates]);

  // Connection form (kept strictly in React memory — NEVER written to localStorage/DB)
  const [env, setEnv] = useState<'testnet' | 'live'>('testnet');
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [maxLossPct, setMaxLossPct] = useState(20);
  const [maxOrderUsdt, setMaxOrderUsdt] = useState(15);
  const [confirmLive, setConfirmLive] = useState(false);

  const [authUid, setAuthUid] = useState<string>(() => userUid || auth.currentUser?.uid || '');
  const [authEmail, setAuthEmail] = useState<string>(() => userEmail || auth.currentUser?.email || '');
  const currentUid = userUid || authUid;
  const currentEmail = userEmail || authEmail;

  const [session, setSessionState] = useState<BinanceSessionState | null>(() =>
    cachedBinanceSession && currentUid && cachedBinanceSession.uid === currentUid
      ? cachedBinanceSession.data
      : null,
  );
  const [isCheckingSession, setIsCheckingSession] = useState<boolean>(
    () => !(cachedBinanceSession && currentUid && cachedBinanceSession.uid === currentUid),
  );
  const [isConnecting, setIsConnecting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const setSession = useCallback(
    (updater: BinanceSessionState | null | ((prev: BinanceSessionState | null) => BinanceSessionState | null)) => {
      const activeUid = auth.currentUser?.uid || userUid || '';
      setSessionState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        cachedBinanceSession = next && activeUid ? { uid: activeUid, data: next } : null;
        return next;
      });
    },
    [userUid],
  );

  // React immediately to Firebase account changes or sign-out so no previous user state lingers
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((fbUser) => {
      const nextUid = fbUser?.uid || '';
      const nextEmail = fbUser?.email || '';
      setAuthUid(nextUid);
      setAuthEmail(nextEmail);
      if (cachedBinanceSession && cachedBinanceSession.uid !== nextUid) {
        cachedBinanceSession = null;
      }
      if (!nextUid || (currentUid && nextUid !== currentUid)) {
        setSessionState(null);
        setApiKey('');
        setApiSecret('');
        setConfirmLive(false);
        setOpenOrders([]);
        setMyTrades([]);
        setRecentOrders([]);
        setStatusError(null);
        setStatusNotice(null);
      }
    });
    return () => unsubscribe();
  }, [currentUid]);

  // Auto-restore active Binance session from HttpOnly cookie + Firebase auth strictly for currentUid
  useEffect(() => {
    let cancelled = false;
    if (!currentUid) {
      cachedBinanceSession = null;
      setSessionState(null);
      setIsCheckingSession(false);
      return;
    }
    if (cachedBinanceSession && cachedBinanceSession.uid !== currentUid) {
      cachedBinanceSession = null;
      setSessionState(null);
    }
    setIsCheckingSession(true);
    (async () => {
      try {
        const authHeaders = await getCurrentUserAuthHeaders();
        const res = await fetch('/api/binance/status', {
          credentials: 'include',
          cache: 'no-store',
          headers: { ...authHeaders },
        });
        if (cancelled || (auth.currentUser?.uid && auth.currentUser.uid !== currentUid)) return;
        if (res.status === 401 || res.status === 403) {
          setSession(null);
          return;
        }
        if (!res.ok) return;
        const data = await res.json();
        if (data?.connected && !cancelled) {
          setSession({
            env: data.env,
            maskedKey: data.maskedKey,
            canTrade: Boolean(data.canTrade),
            canWithdraw: Boolean(data.canWithdraw),
            balances: Array.isArray(data.balances) ? data.balances : [],
            startingUsdtFree: data.startingUsdtFree ?? null,
            lastUsdtFree: data.lastUsdtFree ?? null,
            maxLossPct: Number(data.maxLossPct) || 20,
            maxOrderUsdt: Number(data.maxOrderUsdt) || 15,
            killSwitchTriggered: Boolean(data.killSwitchTriggered),
            killSwitchReason: data.killSwitchReason || null,
            expiresAt: data.expiresAt || '',
            boundToAccount: data.boundToAccount || data.ownerEmail || currentEmail || undefined,
          });
          if (typeof data.maxLossPct === 'number') setMaxLossPct(data.maxLossPct);
          if (typeof data.maxOrderUsdt === 'number') setMaxOrderUsdt(data.maxOrderUsdt);
        }
      } catch {
        // ignore transient errors
      } finally {
        if (!cancelled) setIsCheckingSession(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentUid, currentEmail, setSession]);

  // Order panel state
  const [selectedSymbol, setSelectedSymbol] = useState('BTCUSDT');
  const [orderSide, setOrderSide] = useState<'BUY' | 'SELL'>('BUY');
  const [orderType, setOrderType] = useState<'MARKET' | 'LIMIT' | 'STOP_LOSS_LIMIT'>('MARKET');
  const [timeInForce, setTimeInForce] = useState<'GTC' | 'IOC' | 'FOK'>('GTC');
  const [limitPriceInput, setLimitPriceInput] = useState<string>('');
  const [stopPriceInput, setStopPriceInput] = useState<string>('');
  const [orderUsdtPreset, setOrderUsdtPreset] = useState<string>('10');
  const [orderUsdtInput, setOrderUsdtInput] = useState<string>('10');
  const [symbolRules, setSymbolRules] = useState<SymbolRules | null>(null);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [ordersTab, setOrdersTab] = useState<'open' | 'fills' | 'session'>('open');
  const [openOrders, setOpenOrders] = useState<
    Array<{
      orderId: number | string;
      symbol: string;
      side: string;
      type: string;
      price: number;
      stopPrice: number;
      origQty: number;
      executedQty: number;
      status: string;
      time: number;
    }>
  >([]);
  const [myTrades, setMyTrades] = useState<
    Array<{
      id: number | string;
      orderId: number | string;
      symbol: string;
      side: string;
      price: number;
      qty: number;
      quoteQty: number;
      commission: number;
      commissionAsset: string;
      time: number;
    }>
  >([]);
  const [isLoadingAccountOrders, setIsLoadingAccountOrders] = useState(false);
  const [cancelingOrderId, setCancelingOrderId] = useState<number | string | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [recentOrders, setRecentOrders] = useState<
    Array<{
      orderId: string | number;
      symbol: string;
      side: string;
      type?: string;
      status: string;
      executedQty: string;
      quoteQty: string;
      time: string;
      env: string;
    }>
  >([]);

  const effectiveEnv = session?.env ?? env;
  const orderUsdtNum = Math.max(0, Number(orderUsdtInput) || 0);
  const minNotional = symbolRules?.minNotional ?? 5;
  const isBelowMinNotional = orderUsdtNum > 0 && orderUsdtNum < minNotional;
  const effectivePriceForEst =
    orderType !== 'MARKET' && Number(limitPriceInput) > 0
      ? Number(limitPriceInput)
      : symbolRules?.price || 0;
  const estQty = effectivePriceForEst > 0 ? orderUsdtNum / effectivePriceForEst : 0;
  const estFeeUsdt = orderUsdtNum * 0.001;

  // Live session expiry countdown tick
  useEffect(() => {
    if (!session?.expiresAt) return;
    const t = window.setInterval(() => setNowTick(Date.now()), 30000);
    return () => window.clearInterval(t);
  }, [session?.expiresAt]);

  const sessionRemainingLabel = useMemo(() => {
    if (!session?.expiresAt) return 'Auto-renew 24 jam';
    const ms = new Date(session.expiresAt).getTime() - nowTick;
    if (!Number.isFinite(ms) || ms <= 0) return 'Diperpanjang otomatis';
    const hrs = Math.floor(ms / 3600000);
    const mins = Math.floor((ms % 3600000) / 60000);
    return `${hrs}j ${mins}m (auto-renew)`;
  }, [session?.expiresAt, nowTick]);

  const fetchSymbolRules = useCallback(async (targetEnv: 'testnet' | 'live', symbol: string) => {
    try {
      const res = await fetch(
        `/api/binance/symbol-rules?env=${encodeURIComponent(targetEnv)}&symbol=${encodeURIComponent(symbol)}`,
        { cache: 'no-store' },
      );
      if (res.ok) {
        const data = (await res.json()) as SymbolRules;
        setSymbolRules(data);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void fetchSymbolRules(effectiveEnv, selectedSymbol);
  }, [effectiveEnv, selectedSymbol, fetchSymbolRules]);

  const fetchAccountOrders = useCallback(async () => {
    if (!session) return;
    setIsLoadingAccountOrders(true);
    try {
      const authHeaders = await getCurrentUserAuthHeaders();
      const [openRes, tradesRes] = await Promise.all([
        fetch('/api/binance/open-orders', {
          credentials: 'include',
          cache: 'no-store',
          headers: { ...authHeaders },
        }),
        fetch(`/api/binance/my-trades?symbol=${encodeURIComponent(selectedSymbol)}&limit=20`, {
          credentials: 'include',
          cache: 'no-store',
          headers: { ...authHeaders },
        }),
      ]);
      if (openRes.ok) {
        const od = await openRes.json();
        if (Array.isArray(od?.orders)) setOpenOrders(od.orders);
      }
      if (tradesRes.ok) {
        const td = await tradesRes.json();
        if (Array.isArray(td?.trades)) setMyTrades(td.trades);
      }
    } catch {
      // ignore transient errors
    } finally {
      setIsLoadingAccountOrders(false);
    }
  }, [session, selectedSymbol]);

  useEffect(() => {
    if (session) {
      void fetchAccountOrders();
    }
  }, [session, selectedSymbol, fetchAccountOrders]);

  const handleCancelOrder = async (symbol: string, orderId: number | string) => {
    if (!session) return;
    setCancelingOrderId(orderId);
    setStatusError(null);
    try {
      const authHeaders = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/binance/cancel-order', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...BINANCE_FETCH_HEADERS,
          ...authHeaders,
        },
        body: JSON.stringify({ symbol, orderId: Number(orderId) }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setStatusError(data?.error || 'Gagal membatalkan order.');
        return;
      }
      setStatusNotice(`Open order ${symbol} #${orderId} dibatalkan.`);
      await Promise.all([fetchAccountOrders(), handleRefreshStatus()]);
    } catch {
      setStatusError('Gagal menghubungi server untuk membatalkan order.');
    } finally {
      setCancelingOrderId(null);
    }
  };

  const applyUsdtBudget = (usdtVal: number) => {
    setOrderUsdtPreset(String(usdtVal));
    setOrderUsdtInput(String(usdtVal));
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    setStatusNotice(null);
    setIsConnecting(true);
    try {
      const authHeaders = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/binance/connect', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...BINANCE_FETCH_HEADERS, ...authHeaders },
        body: JSON.stringify({
          env,
          apiKey: apiKey.trim(),
          apiSecret: apiSecret.trim(),
          maxLossPct,
          maxOrderUsdt,
          confirmLive,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.connected) {
        setStatusError(data?.error || 'Gagal terhubung ke Binance.');
        return;
      }
      setSession({
        env: data.env,
        maskedKey: data.maskedKey,
        canTrade: Boolean(data.canTrade),
        canWithdraw: Boolean(data.canWithdraw),
        balances: Array.isArray(data.balances) ? data.balances : [],
        startingUsdtFree: data.startingUsdtFree ?? null,
        lastUsdtFree: data.lastUsdtFree ?? null,
        maxLossPct: Number(data.maxLossPct) || maxLossPct,
        maxOrderUsdt: Number(data.maxOrderUsdt) || maxOrderUsdt,
        killSwitchTriggered: Boolean(data.killSwitchTriggered),
        killSwitchReason: data.killSwitchReason || null,
        expiresAt: data.expiresAt || '',
        boundToAccount: data.boundToAccount || data.ownerEmail || currentEmail || undefined,
      });
      // Wipe raw secret fields from inputs immediately after session is established
      setApiKey('');
      setApiSecret('');
      setStatusNotice(
        `Terhubung ke Binance ${data.env === 'testnet' ? 'Testnet' : 'Live'} (${data.maskedKey}) dan terpaut eksklusif pada akun ${data.boundToAccount || data.ownerEmail || currentEmail || 'Anda'}.`,
      );
      onLog?.(
        `Binance ${data.env === 'testnet' ? 'Testnet' : 'Live'} Terhubung`,
        `Kunci ${data.maskedKey} aktif di memori server · Batas rugi ${data.maxLossPct}%.`,
      );
    } catch {
      setStatusError('Tidak dapat menghubungi server backend untuk koneksi Binance.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleRefreshStatus = async () => {
    if (!session) return;
    setIsRefreshing(true);
    setStatusError(null);
    try {
      const authHeaders = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/binance/status', {
        credentials: 'include',
        cache: 'no-store',
        headers: { ...authHeaders },
      });
      const data = await res.json();
      if (res.status === 401 || res.status === 403) {
        setSession(null);
        setStatusError(data?.error || 'Sesi Binance telah berakhir atau akses dicabut Admin.');
        return;
      }
      if (!res.ok) {
        setStatusError(data?.error || 'Gagal menyegarkan saldo Binance.');
        return;
      }
      setSession((prev) =>
        prev
          ? {
              ...prev,
              canTrade: Boolean(data.canTrade),
              canWithdraw: Boolean(data.canWithdraw),
              balances: Array.isArray(data.balances) ? data.balances : prev.balances,
              startingUsdtFree: data.startingUsdtFree ?? prev.startingUsdtFree,
              lastUsdtFree: data.lastUsdtFree ?? prev.lastUsdtFree,
              maxLossPct: Number(data.maxLossPct) || prev.maxLossPct,
              maxOrderUsdt: Number(data.maxOrderUsdt) || prev.maxOrderUsdt,
              killSwitchTriggered: Boolean(data.killSwitchTriggered),
              killSwitchReason: data.killSwitchReason || null,
              expiresAt: data.expiresAt || prev.expiresAt,
              boundToAccount: data.boundToAccount || data.ownerEmail || prev.boundToAccount,
            }
          : null,
      );
    } catch {
      setStatusError('Gagal memperbarui saldo Binance.');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleUpdateRisk = async (resetKillSwitch = false) => {
    if (!session) return;
    setStatusError(null);
    try {
      const authHeaders = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/binance/risk', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...BINANCE_FETCH_HEADERS,
          ...authHeaders,
        },
        body: JSON.stringify({
          maxLossPct,
          maxOrderUsdt,
          resetKillSwitch,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusError(data?.error || 'Gagal memperbarui aturan risiko.');
        return;
      }
      setSession((prev) =>
        prev
          ? {
              ...prev,
              maxLossPct: Number(data.maxLossPct),
              maxOrderUsdt: Number(data.maxOrderUsdt),
              killSwitchTriggered: Boolean(data.killSwitchTriggered),
              killSwitchReason: data.killSwitchReason || null,
              startingUsdtFree: data.startingUsdtFree ?? prev.startingUsdtFree,
            }
          : null,
      );
      setStatusNotice(
        resetKillSwitch
          ? 'Acuan modal diperbarui dan kill-switch direset.'
          : 'Pengaturan batas risiko server berhasil diperbarui.',
      );
    } catch {
      setStatusError('Gagal memperbarui pengaturan risiko.');
    }
  };

  const handleDisconnect = async () => {
    if (session) {
      const authHeaders = await getCurrentUserAuthHeaders();
      await fetch('/api/binance/disconnect', {
        method: 'POST',
        credentials: 'include',
        headers: { ...BINANCE_FETCH_HEADERS, ...authHeaders },
      }).catch(() => null);
    }
    setSession(null);
    setOpenOrders([]);
    setMyTrades([]);
    setRecentOrders([]);
    setStatusNotice('Koneksi Binance diputus, kunci dihapus dari memori server, dan tautan akun dilepas.');
    setStatusError(null);
  };

  const handlePlaceOrder = async (
    symbolOverride?: string,
    sideOverride?: 'BUY' | 'SELL',
    forceMarket = false,
  ) => {
    if (!session) return;
    const sym = (symbolOverride || selectedSymbol).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const side = sideOverride || orderSide;
    const execType = forceMarket ? 'MARKET' : orderType;
    setStatusError(null);
    setStatusNotice(null);
    setIsSubmittingOrder(true);
    try {
      const authHeaders = await getCurrentUserAuthHeaders();
      const bodyPayload: Record<string, unknown> = {
        symbol: sym,
        side,
        orderType: execType,
        quoteOrderQty: orderUsdtNum,
      };
      if (execType !== 'MARKET') {
        bodyPayload.timeInForce = timeInForce;
        bodyPayload.price = Number(limitPriceInput);
        if (execType === 'STOP_LOSS_LIMIT') {
          bodyPayload.stopPrice = Number(stopPriceInput);
        }
      }
      const res = await fetch('/api/binance/order', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...BINANCE_FETCH_HEADERS,
          ...authHeaders,
        },
        body: JSON.stringify(bodyPayload),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        if (data?.killSwitchTriggered) {
          setSession((prev) =>
            prev
              ? { ...prev, killSwitchTriggered: true, killSwitchReason: data.error || prev.killSwitchReason }
              : null,
          );
        }
        setStatusError(data?.error || 'Order gagal dikirim ke Binance.');
        return;
      }
      const record = {
        orderId: data.orderId,
        symbol: data.symbol,
        side: data.side,
        type: data.type || execType,
        status: data.status,
        executedQty: String(data.executedQty || '0'),
        quoteQty: String(data.cummulativeQuoteQty || orderUsdtNum.toFixed(2)),
        time: new Date().toLocaleTimeString('id-ID'),
        env: data.env,
      };
      setRecentOrders((prev) => [record, ...prev].slice(0, 12));
      setStatusNotice(
        `Order ${record.type} ${record.side} ${record.symbol} (${record.status}) terkirim: ${record.executedQty} · $${Number(record.quoteQty).toFixed(2)} USDT.`,
      );
      onLog?.(
        `Order Binance ${record.type} ${record.side} ${record.symbol}`,
        `Qty ${record.executedQty} · Nilai $${Number(record.quoteQty).toFixed(2)} USDT (${record.env}).`,
      );
      void handleRefreshStatus();
      void fetchAccountOrders();
    } catch {
      setStatusError('Gagal mengirim order ke server Binance.');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const spotRadar = useMemo(
    () =>
      radarCandidates
        .map((c) => ({
          ...c,
          binancePair: c.symbol.toUpperCase().replace(/[^A-Z0-9]/g, ''),
        }))
        .filter((c) => c.binancePair.endsWith('USDT') && c.binancePair.length >= 6)
        .slice(0, 6),
    [radarCandidates],
  );

  const usdtFree = session?.balances.find((b) => b.asset === 'USDT')?.free ?? 0;
  const drawdownPct =
    session?.startingUsdtFree && session.startingUsdtFree > 0 && session.lastUsdtFree !== null
      ? Math.max(0, ((session.startingUsdtFree - session.lastUsdtFree) / session.startingUsdtFree) * 100)
      : 0;

  return (
    <div className="space-y-4">
      {/* Header / Safety Banner */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Konektor Binance Spot API (Testnet &amp; Live)
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <a
              href="https://testnet.binance.vision"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              Buat API Testnet Gratis <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="https://www.binance.com/en/my/settings/api-management"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-400 hover:underline"
            >
              API Management Binance <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px] text-slate-600 dark:text-slate-400 pt-1">
          <div className="flex items-start gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>Dana tetap disimpan di akun Binance Anda—web ini tidak menerima atau menahan deposit uang asli.</span>
          </div>
          <div className="flex items-start gap-1.5">
            <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <span>Aktifkan izin <strong>Reading + Spot Trading saja</strong>. <strong>Matikan Withdraw</strong>. Koneksi tersimpan di server selama sesi Anda aktif (auto-renew 24 jam).</span>
          </div>
          <div className="flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <span>Batas minimum order Spot Binance umumnya <strong>$5–$10 USDT</strong>. Nominal di bawah batas minimum pair akan otomatis terdeteksi.</span>
          </div>
        </div>
      </div>

      {/* Notices */}
      {statusError && (
        <div className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{statusError}</span>
        </div>
      )}
      {statusNotice && (
        <div className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{statusNotice}</span>
        </div>
      )}

      {/* CHECKING SAVED SESSION */}
      {!session && isCheckingSession && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 px-4 py-6 flex items-center justify-center gap-2 text-xs text-slate-600 dark:text-slate-400">
          <RefreshCw className="w-4 h-4 animate-spin text-emerald-600 dark:text-emerald-400" />
          <span>Memeriksa koneksi Binance tersimpan...</span>
        </div>
      )}

      {/* DISCONNECTED: Connect Form */}
      {!session && !isCheckingSession && (
        <form
          onSubmit={(e) => void handleConnect(e)}
          className="grid grid-cols-1 lg:grid-cols-12 gap-4"
        >
          <div className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden w-full text-xs">
              <button
                type="button"
                onClick={() => setEnv('testnet')}
                className={`flex-1 py-2 font-semibold transition-colors cursor-pointer ${
                  env === 'testnet'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                Binance Testnet (Gratis · Direkomendasikan)
              </button>
              <button
                type="button"
                onClick={() => setEnv('live')}
                className={`flex-1 py-2 font-semibold transition-colors cursor-pointer ${
                  env === 'live'
                    ? 'bg-amber-600 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                Binance Live (Uang Asli)
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Binance API Key ({env === 'testnet' ? 'dari testnet.binance.vision' : 'Spot + Read saja'})
                </label>
                <input
                  type="password"
                  autoComplete="off"
                  required
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Tempel API Key Binance..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Binance API Secret
                </label>
                <input
                  type="password"
                  autoComplete="off"
                  required
                  value={apiSecret}
                  onChange={(e) => setApiSecret(e.target.value)}
                  placeholder="Tempel API Secret Binance..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {env === 'live' && (
              <label className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmLive}
                  onChange={(e) => setConfirmLive(e.target.checked)}
                  className="mt-0.5 accent-amber-600"
                />
                <span>
                  Saya memahami ini menggunakan <strong>uang asli di Binance Spot</strong>, izin Withdraw sudah dimatikan, dan kerugian trading adalah tanggung jawab penuh pengguna.
                </span>
              </label>
            )}

            <p className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                API Key ini akan <strong>terpaut eksklusif pada akun {currentEmail || 'yang sedang login'}</strong> dan tidak dapat digunakan oleh akun lain sebelum Anda memutus koneksi.
              </span>
            </p>

            <button
              type="submit"
              disabled={isConnecting || (env === 'live' && !confirmLive)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-4 py-2.5 text-xs font-semibold text-white cursor-pointer"
            >
              {isConnecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
              <span>
                {isConnecting ? 'Memverifikasi Koneksi...' : `Hubungkan Binance ${env === 'testnet' ? 'Testnet' : 'Live'}`}
              </span>
            </button>
          </div>

          <div className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-3 text-xs">
            <h4 className="font-bold text-slate-900 dark:text-slate-100">
              Aturan Risiko &amp; Cek Minimum Order (USDT)
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">
                  Kill-Switch Rugi (%)
                </label>
                <input
                  type="number"
                  min={1}
                  max={95}
                  value={maxLossPct}
                  onChange={(e) => setMaxLossPct(Math.max(1, Math.min(95, Number(e.target.value) || 20)))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">
                  Maks / Order (USDT)
                </label>
                <input
                  type="number"
                  min={5}
                  max={10000}
                  value={maxOrderUsdt}
                  onChange={(e) => setMaxOrderUsdt(Math.max(5, Number(e.target.value) || 15))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Simulasi Modal Awal:</span>
                <select
                  value={selectedSymbol}
                  onChange={(e) => setSelectedSymbol(e.target.value)}
                  className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono text-[11px]"
                >
                  {SPOT_PAIRS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[5, 10, 25, 50, 100].map((usdt) => (
                  <button
                    key={usdt}
                    type="button"
                    onClick={() => applyUsdtBudget(usdt)}
                    className={`px-2 py-1 rounded border font-mono text-[11px] cursor-pointer ${
                      Number(orderUsdtPreset) === usdt
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    ${usdt}
                  </button>
                ))}
              </div>
              <div className="font-mono tabular-nums text-[11px] space-y-1 text-slate-700 dark:text-slate-300 pt-1">
                <div className="flex justify-between">
                  <span>Nominal Simulasi:</span>
                  <span className="font-bold">${orderUsdtNum.toFixed(2)} USDT</span>
                </div>
                <div className="flex justify-between">
                  <span>Batas Min. {selectedSymbol}:</span>
                  <span className="font-bold">${minNotional.toFixed(2)} USDT</span>
                </div>
              </div>
              {isBelowMinNotional ? (
                <p className="text-[11px] text-rose-700 dark:text-rose-400 leading-relaxed">
                  Nominal ${orderUsdtNum.toFixed(2)} berada di bawah batas minimum Binance untuk {selectedSymbol}. Naikkan minimal ke ${minNotional.toFixed(2)} USDT per order.
                </p>
              ) : (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                  Nominal memenuhi syarat minimum order Spot Binance untuk {selectedSymbol}.
                </p>
              )}
            </div>
          </div>
        </form>
      )}

      {/* CONNECTED: Live Balances + Kill-Switch + Order Panel */}
      {session && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 p-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-bold text-emerald-800 dark:text-emerald-300">
                Terhubung: Binance {session.env === 'testnet' ? 'Testnet' : 'LIVE'}
              </span>
              <span className="text-slate-400">·</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">{session.maskedKey}</span>
              <span className="text-slate-400">·</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                <Lock className="w-3 h-3" />
                <span>Terpaut: {session.boundToAccount || currentEmail || 'Akun Anda'}</span>
              </span>
              <span className="text-slate-400">·</span>
              <span className={session.canWithdraw ? 'text-rose-600 font-bold' : 'text-emerald-700 dark:text-emerald-400'}>
                Withdraw: {session.canWithdraw ? 'AKTIF (sebaiknya dimatikan!)' : 'NONAKTIF (Aman)'}
              </span>
              <span className="text-slate-400">·</span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-sky-700 dark:text-sky-400">
                <Clock className="w-3 h-3" />
                <span>Sesi: {sessionRemainingLabel}</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleRefreshStatus()}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
                Segarkan
              </button>
              <button
                type="button"
                onClick={() => void handleDisconnect()}
                className="inline-flex items-center gap-1 rounded-md border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
              >
                <Unlink className="w-3 h-3" />
                Putuskan
              </button>
            </div>
          </div>

          {/* One-Click Server-Side Auto-Bot */}
          <BinanceAutoBotCard
            key={currentUid || 'anon'}
            env={session.env}
            maxOrderUsdt={session.maxOrderUsdt}
            onLog={onLog}
          />

          {session.killSwitchTriggered && (
            <div className="rounded-lg border border-rose-400 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/50 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-800 dark:text-rose-200">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{session.killSwitchReason || 'Kill-switch aktif: order BUY baru dikunci otomatis.'}</span>
              </div>
              <button
                type="button"
                onClick={() => void handleUpdateRisk(true)}
                className="rounded-md bg-rose-700 hover:bg-rose-800 text-white px-3 py-1 font-semibold cursor-pointer"
              >
                Reset Acuan &amp; Buka Kunci
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Balances + Risk Kill-Switch Monitor */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-slate-100">Saldo Spot Binance</span>
                  <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                    ${usdtFree.toFixed(2)} USDT
                  </span>
                </div>
                <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {session.balances.map((b) => (
                    <div key={b.asset} className="py-1.5 flex items-center justify-between font-mono tabular-nums">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{b.asset}</span>
                      <span className="text-slate-600 dark:text-slate-300">
                        {b.free.toLocaleString('en-US', { maximumFractionDigits: 6 })}
                        {b.locked > 0 && <span className="text-amber-500"> (lock {b.locked})</span>}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-slate-100">Monitor Kill-Switch USDT</span>
                  <span className="font-mono tabular-nums text-slate-500">
                    {drawdownPct.toFixed(1)}% / {session.maxLossPct}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      drawdownPct >= session.maxLossPct
                        ? 'bg-rose-600'
                        : drawdownPct >= session.maxLossPct * 0.7
                          ? 'bg-amber-500'
                          : 'bg-emerald-600'
                    }`}
                    style={{ width: `${Math.min(100, (drawdownPct / Math.max(1, session.maxLossPct)) * 100)}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Acuan awal USDT: <strong className="font-mono">${(session.startingUsdtFree ?? 0).toFixed(2)}</strong>. Jika saldo USDT turun akibat pembelian aset, klik Perbarui Acuan.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={1}
                    max={95}
                    value={maxLossPct}
                    onChange={(e) => setMaxLossPct(Number(e.target.value) || 20)}
                    className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 font-mono"
                    title="Batas rugi %"
                  />
                  <input
                    type="number"
                    min={5}
                    max={10000}
                    value={maxOrderUsdt}
                    onChange={(e) => setMaxOrderUsdt(Number(e.target.value) || 15)}
                    className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 font-mono"
                    title="Maks order USDT"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleUpdateRisk(false)}
                    className="flex-1 rounded-md border border-slate-200 dark:border-slate-700 py-1.5 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Simpan Batas
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleUpdateRisk(true)}
                    className="flex-1 rounded-md border border-emerald-300 dark:border-emerald-800 py-1.5 font-semibold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                  >
                    Perbarui Acuan
                  </button>
                </div>
              </div>
            </div>

            {/* Pro Spot Order Ticket + Open Orders + Execution Fills + Radar 1-Click */}
            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-slate-900 dark:text-slate-100">
                    Tiket Order Pro Spot ({session.env === 'testnet' ? 'Testnet' : 'LIVE'})
                  </h4>
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-[11px]">
                    {(
                      [
                        { id: 'MARKET', label: 'Market' },
                        { id: 'LIMIT', label: 'Limit' },
                        { id: 'STOP_LOSS_LIMIT', label: 'Stop-Limit' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setOrderType(t.id);
                          if (t.id !== 'MARKET' && !limitPriceInput && symbolRules?.price) {
                            setLimitPriceInput(
                              symbolRules.price.toFixed(symbolRules.price >= 100 ? 2 : 4),
                            );
                          }
                        }}
                        className={`px-2.5 py-1 font-semibold cursor-pointer ${
                          orderType === t.id
                            ? 'bg-slate-900 text-white dark:bg-emerald-600'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-500 dark:text-slate-400 mb-1">Pair Spot</label>
                    <select
                      value={selectedSymbol}
                      onChange={(e) => {
                        setSelectedSymbol(e.target.value);
                        setLimitPriceInput('');
                        setStopPriceInput('');
                      }}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
                    >
                      {SPOT_PAIRS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-500 dark:text-slate-400 mb-1">Arah</label>
                    <div className="grid grid-cols-2 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setOrderSide('BUY')}
                        className={`py-2 font-bold cursor-pointer ${
                          orderSide === 'BUY' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        BUY
                      </button>
                      <button
                        type="button"
                        onClick={() => setOrderSide('SELL')}
                        className={`py-2 font-bold cursor-pointer ${
                          orderSide === 'SELL' ? 'bg-rose-600 text-white' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        SELL
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-500 dark:text-slate-400 mb-1">Nominal (USDT)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      value={orderUsdtInput}
                      onChange={(e) => setOrderUsdtInput(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                {orderType !== 'MARKET' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {orderType === 'STOP_LOSS_LIMIT' && (
                      <div>
                        <label className="block text-slate-500 dark:text-slate-400 mb-1">
                          Stop Price (Trigger)
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={stopPriceInput}
                          onChange={(e) => setStopPriceInput(e.target.value)}
                          placeholder="Harga trigger..."
                          className="w-full rounded-lg border border-amber-300 dark:border-amber-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    )}
                    <div className={orderType === 'LIMIT' ? 'sm:col-span-2' : ''}>
                      <label className="block text-slate-500 dark:text-slate-400 mb-1">
                        Harga Limit (USDT) — klik harga di Order Book
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={limitPriceInput}
                        onChange={(e) => setLimitPriceInput(e.target.value)}
                        placeholder={symbolRules?.price ? String(symbolRules.price) : 'Harga limit...'}
                        className="w-full rounded-lg border border-sky-300 dark:border-sky-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-500 dark:text-slate-400 mb-1">Time in Force</label>
                      <select
                        value={timeInForce}
                        onChange={(e) => setTimeInForce(e.target.value as 'GTC' | 'IOC' | 'FOK')}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
                      >
                        <option value="GTC">GTC (Sampai Batal)</option>
                        <option value="IOC">IOC (Immediate/Cancel)</option>
                        <option value="FOK">FOK (Fill or Kill)</option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5 items-center">
                  {[
                    { label: '$5', val: 5 },
                    { label: '$10', val: 10 },
                    { label: '$25', val: 25 },
                    { label: '$50', val: 50 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setOrderUsdtInput(String(p.val))}
                      className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 font-mono text-[11px] text-slate-600 dark:text-slate-300 hover:border-emerald-500 cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                  {usdtFree > 0 &&
                    [25, 50, 75, 100].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => {
                          const capped = Math.min(
                            session.maxOrderUsdt,
                            (usdtFree * pct) / 100,
                          );
                          setOrderUsdtInput(Math.max(0, capped).toFixed(2));
                        }}
                        className="px-2 py-1 rounded border border-sky-200 dark:border-sky-800/70 bg-sky-50/50 dark:bg-sky-950/30 font-mono text-[11px] text-sky-700 dark:text-sky-300 hover:border-sky-500 cursor-pointer"
                        title={`Pakai ${pct}% saldo USDT (dibatasi maks order $${session.maxOrderUsdt})`}
                      >
                        {pct}%
                      </button>
                    ))}
                  <span className="ml-auto font-mono text-[11px] text-slate-500">
                    Min {selectedSymbol}: ${minNotional.toFixed(2)}
                  </span>
                </div>

                {/* Live Pre-Trade Summary */}
                <div className="rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 px-3 py-2 flex flex-wrap items-center justify-between gap-2 font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-300">
                  <span>
                    Est. Qty: <strong className="text-slate-900 dark:text-white">{estQty > 0 ? estQty.toFixed(6) : '—'}</strong>
                  </span>
                  <span>
                    Est. Fee (0.1%): <strong className="text-slate-900 dark:text-white">${estFeeUsdt.toFixed(3)}</strong>
                  </span>
                  <span>
                    Total: <strong>${orderUsdtNum.toFixed(2)} USDT</strong>
                  </span>
                </div>

                {isBelowMinNotional && (
                  <p className="text-[11px] text-rose-700 dark:text-rose-400">
                    Nominal ${orderUsdtNum.toFixed(2)} masih di bawah batas minimum Binance (${minNotional.toFixed(2)} USDT).
                  </p>
                )}

                <button
                  type="button"
                  disabled={
                    isSubmittingOrder ||
                    isBelowMinNotional ||
                    (orderType !== 'MARKET' && !(Number(limitPriceInput) > 0)) ||
                    (orderType === 'STOP_LOSS_LIMIT' && !(Number(stopPriceInput) > 0)) ||
                    (orderSide === 'BUY' && session.killSwitchTriggered)
                  }
                  onClick={() => void handlePlaceOrder()}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-lg py-2.5 font-semibold text-white disabled:opacity-50 cursor-pointer ${
                    orderSide === 'BUY' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {isSubmittingOrder ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                  <span>
                    Kirim {orderType.replace(/_/g, '-')} {orderSide} {selectedSymbol} · ${orderUsdtNum.toFixed(2)} USDT
                  </span>
                </button>
              </div>

              {/* 1-Click Radar Signals to Binance */}
              {spotRadar.length > 0 && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 text-xs">
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    Kirim Sinyal Radar ke Binance Spot ({orderUsdtNum.toFixed(2)} USDT/klik)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {spotRadar.map((cand) => (
                      <div
                        key={cand.symbol}
                        className="rounded border border-slate-200 dark:border-slate-800 px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-bold font-mono text-slate-900 dark:text-slate-100">
                            {cand.binancePair}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {cand.side} · Skor {cand.score}%
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={
                            isSubmittingOrder ||
                            isBelowMinNotional ||
                            session.killSwitchTriggered
                          }
                          onClick={() => void handlePlaceOrder(cand.binancePair, 'BUY', true)}
                          className="rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          Beli Spot
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Account Order Manager Tabs: Open Orders | My Trades Fills | Session Orders */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-[11px]">
                    <button
                      type="button"
                      onClick={() => setOrdersTab('open')}
                      className={`px-3 py-1.5 font-semibold cursor-pointer ${
                        ordersTab === 'open'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Open Orders ({openOrders.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrdersTab('fills')}
                      className={`px-3 py-1.5 font-semibold cursor-pointer ${
                        ordersTab === 'fills'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Eksekusi {selectedSymbol} ({myTrades.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrdersTab('session')}
                      className={`px-3 py-1.5 font-semibold cursor-pointer ${
                        ordersTab === 'session'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Order Sesi ({recentOrders.length})
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => void fetchAccountOrders()}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${isLoadingAccountOrders ? 'animate-spin' : ''}`} />
                    <span>Muat Ulang</span>
                  </button>
                </div>

                {ordersTab === 'open' ? (
                  openOrders.length === 0 ? (
                    <div className="py-4 text-center text-[11px] text-slate-500">
                      Tidak ada open order Limit / Stop-Limit aktif di akun Binance.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left font-mono tabular-nums text-[11px]">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400">
                            <th className="py-1.5 pr-2">Pair / Tipe</th>
                            <th className="py-1.5 px-2">Harga</th>
                            <th className="py-1.5 px-2">Qty</th>
                            <th className="py-1.5 pl-2 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                          {openOrders.map((o) => (
                            <tr key={String(o.orderId)}>
                              <td className="py-2 pr-2">
                                <span className={o.side === 'BUY' ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
                                  {o.side} {o.symbol}
                                </span>
                                <div className="text-[10px] text-slate-400">{o.type}</div>
                              </td>
                              <td className="py-2 px-2">
                                ${o.price.toLocaleString('en-US', { maximumFractionDigits: 6 })}
                                {o.stopPrice > 0 && (
                                  <div className="text-[10px] text-amber-500">
                                    Stop ${o.stopPrice.toLocaleString('en-US', { maximumFractionDigits: 6 })}
                                  </div>
                                )}
                              </td>
                              <td className="py-2 px-2">
                                {o.executedQty}/{o.origQty}
                              </td>
                              <td className="py-2 pl-2 text-right">
                                <button
                                  type="button"
                                  disabled={cancelingOrderId === o.orderId}
                                  onClick={() => void handleCancelOrder(o.symbol, o.orderId)}
                                  className="inline-flex items-center gap-1 rounded border border-rose-300 dark:border-rose-800 px-2 py-1 text-[10px] font-sans font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer disabled:opacity-50"
                                >
                                  {cancelingOrderId === o.orderId ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Trash2 className="w-3 h-3" />
                                  )}
                                  <span>Batal</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )
                ) : ordersTab === 'fills' ? (
                  myTrades.length === 0 ? (
                    <div className="py-4 text-center text-[11px] text-slate-500">
                      Belum ada riwayat eksekusi Binance untuk pair {selectedSymbol}.
                    </div>
                  ) : (
                    <div className="overflow-x-auto max-h-56 overflow-y-auto">
                      <table className="w-full text-left font-mono tabular-nums text-[11px]">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400">
                            <th className="py-1.5 pr-2">Arah</th>
                            <th className="py-1.5 px-2">Harga</th>
                            <th className="py-1.5 px-2">Qty</th>
                            <th className="py-1.5 px-2">Nilai ($)</th>
                            <th className="py-1.5 pl-2 text-right">Fee</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                          {myTrades.map((t) => (
                            <tr key={String(t.id)}>
                              <td className={`py-1.5 pr-2 font-bold ${t.side === 'BUY' ? 'text-emerald-600' : 'text-rose-600'}`}>
                                {t.side}
                              </td>
                              <td className="py-1.5 px-2">${t.price.toLocaleString('en-US', { maximumFractionDigits: 6 })}</td>
                              <td className="py-1.5 px-2">{t.qty.toFixed(5)}</td>
                              <td className="py-1.5 px-2">${t.quoteQty.toFixed(2)}</td>
                              <td className="py-1.5 pl-2 text-right text-slate-500">
                                {t.commission.toFixed(6)} {t.commissionAsset}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )
                ) : recentOrders.length === 0 ? (
                  <div className="py-4 text-center text-[11px] text-slate-500">
                    Belum ada order yang dikirim pada sesi halaman ini.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {recentOrders.map((o) => (
                      <div key={String(o.orderId)} className="py-1.5 flex items-center justify-between gap-2 font-mono tabular-nums">
                        <span className={o.side === 'BUY' ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
                          {o.side} {o.symbol} <span className="text-[10px] font-normal text-slate-400">({o.type || 'MARKET'})</span>
                        </span>
                        <span className="text-slate-600 dark:text-slate-300">
                          {o.executedQty} · ${Number(o.quoteQty).toFixed(2)}
                        </span>
                        <span className="text-slate-400">{o.time}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Institutional Pro Terminal: Level 2 Order Book + Live Tape + Position Size / R:R Calculator */}
      <BinanceProTerminal
        env={effectiveEnv}
        symbol={selectedSymbol}
        idrPerUsd={idrPerUsd}
        usdtFree={usdtFree}
        livePrice={symbolRules?.price ?? null}
        onSelectPrice={(price) => {
          setOrderType('LIMIT');
          setLimitPriceInput(price.toFixed(price >= 100 ? 2 : 5));
          setStatusNotice(`Harga Limit diisi otomatis ke $${price.toLocaleString('en-US', { maximumFractionDigits: 6 })} dari data market.`);
        }}
        onApplyPositionSize={(usdtAmt, entryPrice) => {
          setOrderUsdtInput(usdtAmt.toFixed(2));
          if (entryPrice > 0) {
            setOrderType('LIMIT');
            setLimitPriceInput(entryPrice.toFixed(entryPrice >= 100 ? 2 : 5));
          }
          setStatusNotice(`Ukuran posisi $${usdtAmt.toFixed(2)} USDT diterapkan ke Tiket Order Pro.`);
        }}
      />

      {/* Real-Time Binance Arbitrage, Funding-Carry & Spread Radar */}
      <BinanceArbitrageRadar
        idrPerUsd={idrPerUsd}
        onSelectPair={(symbol, capUsdt) => {
          const clean = symbol.toUpperCase().replace(/[^A-Z0-9]/g, '');
          if (SPOT_PAIRS.includes(clean)) {
            setSelectedSymbol(clean);
          }
          setOrderUsdtInput(capUsdt.toFixed(2));
          setOrderSide('BUY');
          setStatusNotice(
            `Pair ${clean} ($${capUsdt.toFixed(2)} USDT) disiapkan di panel order. Periksa batas minimum Binance sebelum eksekusi.`,
          );
        }}
      />
    </div>
  );
};
