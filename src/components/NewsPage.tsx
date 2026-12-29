import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  BellOff,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Flame,
  Layers,
  LayoutGrid,
  List,
  Newspaper,
  Radar,
  RefreshCw,
  Search,
  Share2,
  ShieldAlert,
  Star,
  TrendingDown,
  TrendingUp,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type { MarketNewsItem, NewsCategory } from '../types/trading';
import type {
  InsiderCompanyDeepDive,
  InsiderTerminalPayload,
  InsiderTransactionRecord,
} from '../types/insider';
import { ScrollableSubMenu } from './ScrollableSubMenu';
import {
  InsiderClustersPanel,
  InsiderCodeGuideModal,
  InsiderCompanyDeepDivePanel,
  InsiderIntelligencePanel,
  InsiderTapeTable,
  InsiderTxDetailModal,
  formatUsdCompact,
} from './insider/InsiderTerminalPanels';

interface NewsPageProps {
  items: MarketNewsItem[];
  category: NewsCategory;
  isLoading: boolean;
  error: string | null;
  updatedAt: string | null;
  onSelectCategory: (cat: NewsCategory) => void;
  onRefresh: () => void;
  onAnalyzeTicker: (ticker: string) => void;
  onTradeTicker?: (ticker: string) => void;
  onRequestManualRefresh?: (isManual: boolean) => Promise<Record<string, string> | null>;
}

type InsiderTerminalTab = 'tape' | 'intel' | 'clusters' | 'lookup' | 'filings' | 'anomalies' | 'wire';
type WireCategory = 'all' | 'insider' | 'anomaly' | 'crypto' | 'idx_stocks' | 'us_stocks' | 'macro' | 'commodities';
type WireImpactFilter = 'all' | 'CRITICAL' | 'HIGH';
type WireViewMode = 'terminal' | 'grid';

const INSIDER_WATCHLIST_KEY = 'solvee_insider_watchlist_v1';

interface WireSignalItem {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  wireTag: 'FORM_4' | 'FORM_8K' | 'FORM_13D' | 'ANOMALY' | 'FUNDING' | 'BREAKING' | 'MACRO' | 'NEWS';
  wireLabel: string;
  leadTimeLabel: string;
  category: Exclude<WireCategory, 'all'>;
  categoryLabel: string;
  impact: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  sentiment: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  publishedAt: string;
  relatedTickers: string[];
  imageUrl?: string;
  metricsBadge?: string;
}

interface WireStats {
  total: number;
  secFilings: number;
  anomalies: number;
  critical: number;
  bullish: number;
  bearish: number;
}

const TERMINAL_TABS: Array<{ id: InsiderTerminalTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'tape', label: 'Live Form 4 Tape', icon: Layers },
  { id: 'intel', label: 'Intelijen & Conviction', icon: BarChart3 },
  { id: 'anomalies', label: 'Anomali Pre-Media', icon: Zap },
  { id: 'clusters', label: 'Cluster & Flow', icon: Flame },
  { id: 'lookup', label: 'Cek Ticker & 13F', icon: Building2 },
  { id: 'filings', label: 'SEC Filings (4/8K/13D)', icon: ShieldAlert },
  { id: 'wire', label: 'Alpha Squawk Wire', icon: Radar },
];

const WIRE_CATEGORIES: Array<{ id: WireCategory; label: string }> = [
  { id: 'all', label: 'Semua Sinyal' },
  { id: 'insider', label: 'SEC Filing' },
  { id: 'anomaly', label: 'Anomali Pre-Media' },
  { id: 'crypto', label: 'Crypto Breaking' },
  { id: 'idx_stocks', label: 'Saham IDX' },
  { id: 'us_stocks', label: 'Saham US' },
  { id: 'macro', label: 'Makro & Forex' },
  { id: 'commodities', label: 'Komoditas' },
];

const REFRESH_INTERVAL_SEC = 45;

function formatRelativeAge(iso: string): { label: string; isFresh: boolean } {
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return { label: 'Baru saja', isFresh: true };
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return { label: `${Math.max(1, sec)} dtk lalu`, isFresh: true };
  const min = Math.floor(sec / 60);
  if (min < 60) return { label: `${min} mnt lalu`, isFresh: min <= 15 };
  const hr = Math.floor(min / 60);
  if (hr < 24) return { label: `${hr} jam lalu`, isFresh: hr <= 2 };
  const day = Math.floor(hr / 24);
  return { label: `${day} hr lalu`, isFresh: false };
}

function formatExactTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function playSquawkChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // Ignore audio permission issues
  }
}

function mapLegacyToWire(items: MarketNewsItem[]): WireSignalItem[] {
  return items.map((it) => ({
    id: it.id,
    title: it.title,
    summary: it.summary,
    url: it.url,
    source: it.source,
    wireTag: 'NEWS',
    wireLabel: it.categoryLabel,
    leadTimeLabel: 'MEDIA WIRE',
    category: it.category === 'forex' ? 'macro' : it.category,
    categoryLabel: it.categoryLabel,
    impact: 'MEDIUM',
    sentiment: 'NEUTRAL',
    publishedAt: it.publishedAt,
    relatedTickers: it.relatedTickers,
    imageUrl: it.imageUrl,
  }));
}

const NewsThumbnail: React.FC<{ imageUrl?: string; title: string; label: string }> = ({
  imageUrl,
  title,
  label,
}) => {
  const [failed, setFailed] = useState(false);

  if (!imageUrl || failed) {
    return (
      <div className="w-full h-36 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex flex-col items-center justify-center p-4 text-center">
        <Newspaper className="w-5 h-5 text-slate-400 dark:text-slate-600 mb-1.5" />
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</span>
      </div>
    );
  }

  return (
    <div className="w-full h-36 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
      <img
        src={imageUrl}
        alt={title}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
      />
    </div>
  );
};

export const NewsPage: React.FC<NewsPageProps> = ({
  items: legacyItems,
  isLoading: legacyLoading,
  error: legacyError,
  updatedAt: legacyUpdatedAt,
  onRefresh: onLegacyRefresh,
  onAnalyzeTicker,
  onTradeTicker,
  onRequestManualRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<InsiderTerminalTab>('tape');

  // Institutional Form 4 + 13F state
  const [terminalData, setTerminalData] = useState<InsiderTerminalPayload | null>(null);
  const [isTerminalLoading, setIsTerminalLoading] = useState<boolean>(true);
  const [terminalError, setTerminalError] = useState<string | null>(null);
  const [selectedTx, setSelectedTx] = useState<InsiderTransactionRecord | null>(null);
  const [showCodeGuide, setShowCodeGuide] = useState<boolean>(false);

  // Company Deep Dive + 13F Whales state
  const [lookupSymbol, setLookupSymbol] = useState<string>('NVDA');
  const [deepDive, setDeepDive] = useState<InsiderCompanyDeepDive | null>(null);
  const [isDeepDiveLoading, setIsDeepDiveLoading] = useState<boolean>(false);
  const [deepDiveError, setDeepDiveError] = useState<string | null>(null);

  // Wire / Squawk / SEC Filings / Anomalies state
  const [wireItems, setWireItems] = useState<WireSignalItem[]>([]);
  const [wireStats, setWireStats] = useState<WireStats | null>(null);
  const [wireUpdatedAt, setWireUpdatedAt] = useState<string | null>(null);
  const [isWireLoading, setIsWireLoading] = useState<boolean>(true);
  const [wireError, setWireError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number>(REFRESH_INTERVAL_SEC);

  const [wireCategory, setWireCategory] = useState<WireCategory>('all');
  const [impactFilter, setImpactFilter] = useState<WireImpactFilter>('all');
  const [viewMode, setViewMode] = useState<WireViewMode>('terminal');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const [selectedSignal, setSelectedSignal] = useState<WireSignalItem | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Persistent Insider Watchlist filter
  const [insiderWatchlist, setInsiderWatchlist] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(INSIDER_WATCHLIST_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.map((x) => String(x).toUpperCase()).filter(Boolean);
      }
    } catch {
      // Ignore storage error
    }
    return ['NVDA', 'AAPL', 'MSFT', 'TSLA'];
  });
  const [watchlistOnly, setWatchlistOnly] = useState<boolean>(false);

  const toggleInsiderWatchlist = useCallback((sym: string) => {
    const clean = sym.trim().toUpperCase();
    if (!clean) return;
    setInsiderWatchlist((prev) => {
      const next = prev.includes(clean) ? prev.filter((x) => x !== clean) : [...prev, clean];
      try {
        localStorage.setItem(INSIDER_WATCHLIST_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, []);

  const handleExportForm4Csv = useCallback(() => {
    const rows = terminalData?.transactions || [];
    if (rows.length === 0) return;
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = [
      'Date',
      'Symbol',
      'Company',
      'Sector',
      'InsiderName',
      'Relation',
      'Code',
      'Kind',
      'Shares',
      'PriceUSD',
      'TotalValueUSD',
      'StakeChangePct',
      'OwnershipType',
    ];
    const lines = [
      header.join(','),
      ...rows.map((tx) =>
        [
          esc(tx.tradeDateIso),
          esc(tx.symbol),
          esc(tx.companyName),
          esc(tx.sector),
          esc(tx.insiderName),
          esc(tx.relation),
          esc(tx.formCode),
          esc(tx.txKind),
          tx.sharesTraded,
          tx.pricePerShare,
          tx.totalValueUsd,
          tx.stakeChangePct,
          esc(tx.ownershipType),
        ].join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `insider-form4-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [terminalData]);

  const seenIdsRef = useRef<Set<string>>(new Set());
  const firstLoadDoneRef = useRef<boolean>(false);
  const audioEnabledRef = useRef<boolean>(false);
  audioEnabledRef.current = audioEnabled;

  const fetchTerminal = useCallback(async (force = false, extraHeaders: Record<string, string> = {}) => {
    setIsTerminalLoading(true);
    try {
      const resp = await fetch(`/api/insider/terminal${force ? '?refresh=1' : ''}`, {
        cache: 'no-store',
        headers: extraHeaders,
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as InsiderTerminalPayload;
      setTerminalData(data);
      setTerminalError(null);
    } catch (err) {
      setTerminalError(err instanceof Error ? err.message : 'Gagal memuat Form 4 Tape.');
    } finally {
      setIsTerminalLoading(false);
    }
  }, []);

  const fetchDeepDive = useCallback(async (sym: string, extraHeaders: Record<string, string> = {}) => {
    const clean = sym.trim().toUpperCase().replace(/[^A-Z0-9.-]/g, '').replace(/\.JK$/i, '');
    if (!clean) return;
    setLookupSymbol(clean);
    setIsDeepDiveLoading(true);
    setDeepDiveError(null);
    try {
      const resp = await fetch(`/api/insider/company/${encodeURIComponent(clean)}`, {
        cache: 'no-store',
        headers: extraHeaders,
      });
      const data = (await resp.json()) as InsiderCompanyDeepDive & { error?: string };
      if (!resp.ok) throw new Error(data.error || `Gagal memuat data ${clean}`);
      setDeepDive(data);
    } catch (err) {
      setDeepDiveError(err instanceof Error ? err.message : `Data insider untuk ${clean} tidak tersedia.`);
      setDeepDive(null);
    } finally {
      setIsDeepDiveLoading(false);
    }
  }, []);

  const fetchWire = useCallback(async (force = false, extraHeaders: Record<string, string> = {}) => {
    setIsWireLoading(true);
    try {
      const resp = await fetch(`/api/market-wire/live${force ? '?refresh=1' : ''}`, {
        cache: 'no-store',
        headers: extraHeaders,
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as {
        updatedAt: string;
        stats: WireStats;
        items: WireSignalItem[];
      };
      if (Array.isArray(data.items) && data.items.length > 0) {
        if (firstLoadDoneRef.current && audioEnabledRef.current) {
          const hasNewCritical = data.items.some(
            (it) => it.impact === 'CRITICAL' && !seenIdsRef.current.has(it.id),
          );
          if (hasNewCritical) playSquawkChime();
        }
        data.items.forEach((it) => seenIdsRef.current.add(it.id));
        firstLoadDoneRef.current = true;
        setWireItems(data.items);
        setWireStats(data.stats);
        setWireUpdatedAt(data.updatedAt);
        setWireError(null);
      }
    } catch (err) {
      setWireError(err instanceof Error ? err.message : 'Gagal terhubung ke Alpha Wire.');
    } finally {
      setIsWireLoading(false);
      setCountdown(REFRESH_INTERVAL_SEC);
    }
  }, []);

  useEffect(() => {
    void fetchTerminal(false);
    void fetchWire(false);
    void fetchDeepDive('NVDA');
    onLegacyRefresh?.();
  }, [fetchTerminal, fetchWire, fetchDeepDive, onLegacyRefresh]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          void fetchWire(true);
          void fetchTerminal(false);
          return REFRESH_INTERVAL_SEC;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [fetchWire, fetchTerminal]);

  const handleInspectSymbol = (sym: string) => {
    setActiveTab('lookup');
    void fetchDeepDive(sym);
  };

  const handleManualRefresh = async () => {
    let extraHeaders: Record<string, string> = {};
    if (onRequestManualRefresh) {
      const hdrs = await onRequestManualRefresh(true);
      if (!hdrs) return;
      extraHeaders = hdrs;
    }
    void fetchTerminal(true, extraHeaders);
    void fetchWire(true, extraHeaders);
    if (activeTab === 'lookup' && lookupSymbol) void fetchDeepDive(lookupSymbol, extraHeaders);
    onLegacyRefresh();
  };

  const activeItems = useMemo(() => {
    if (wireItems.length > 0) return wireItems;
    return mapLegacyToWire(legacyItems);
  }, [wireItems, legacyItems]);

  const computedWireStats: WireStats = useMemo(() => {
    if (wireStats) return wireStats;
    return {
      total: activeItems.length,
      secFilings: activeItems.filter((i) => i.category === 'insider').length,
      anomalies: activeItems.filter((i) => i.category === 'anomaly').length,
      critical: activeItems.filter((i) => i.impact === 'CRITICAL').length,
      bullish: activeItems.filter((i) => i.sentiment === 'BULLISH').length,
      bearish: activeItems.filter((i) => i.sentiment === 'BEARISH').length,
    };
  }, [wireStats, activeItems]);

  const filteredWireItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeItems.filter((item) => {
      if (activeTab === 'filings' && item.category !== 'insider') return false;
      if (activeTab === 'anomalies' && item.category !== 'anomaly') return false;
      if (activeTab === 'wire' && wireCategory !== 'all' && item.category !== wireCategory) return false;
      if (impactFilter === 'CRITICAL' && item.impact !== 'CRITICAL') return false;
      if (impactFilter === 'HIGH' && item.impact === 'MEDIUM') return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q) ||
        item.wireLabel.toLowerCase().includes(q) ||
        item.relatedTickers.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [activeItems, activeTab, wireCategory, impactFilter, searchQuery]);

  const handleCopyLink = (url: string) => {
    navigator.clipboard
      .writeText(url)
      .then(() => {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      })
      .catch(() => {});
  };

  const tStats = terminalData?.stats;
  const displayedUpdatedAt = terminalData?.updatedAt || wireUpdatedAt || legacyUpdatedAt;
  const isRefreshingAny = isTerminalLoading || isWireLoading || isDeepDiveLoading;

  const renderWireStream = () => {
    const loadingState = isWireLoading && activeItems.length === 0 && legacyLoading;
    const errMsg = wireError && activeItems.length === 0 ? wireError : legacyError && activeItems.length === 0 ? legacyError : null;
    if (errMsg) {
      return (
        <div role="alert" className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-5 py-4 flex items-center justify-between gap-4">
          <span className="text-sm text-rose-800 dark:text-rose-200">{errMsg}</span>
          <button type="button" onClick={() => void handleManualRefresh()} className="px-3 py-1.5 text-xs font-medium rounded-lg bg-rose-600 text-white cursor-pointer">
            Coba Lagi
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {/* Wire Filter Toolbar */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          {activeTab === 'wire' && (
            <ScrollableSubMenu ariaLabel="Kategori sinyal pasar" className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800" trackClassName="gap-1">
              {WIRE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setWireCategory(cat.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    wireCategory === cat.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </ScrollableSubMenu>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="relative flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter ticker, CIK, Form 4, 8-K, funding, BTC, NVDA..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                {(['all', 'CRITICAL', 'HIGH'] as WireImpactFilter[]).map((imp) => (
                  <button
                    key={imp}
                    type="button"
                    onClick={() => setImpactFilter(imp)}
                    className={`px-2 py-1 text-[10px] font-mono font-semibold rounded-md cursor-pointer ${
                      impactFilter === imp
                        ? imp === 'CRITICAL'
                          ? 'bg-rose-600 text-white'
                          : imp === 'HIGH'
                            ? 'bg-amber-500 text-white'
                            : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                        : 'text-slate-500'
                    }`}
                  >
                    {imp === 'all' ? 'ALL' : imp}
                  </button>
                ))}
              </div>
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <button type="button" onClick={() => setViewMode('terminal')} className={`p-1.5 rounded-md cursor-pointer ${viewMode === 'terminal' ? 'bg-white dark:bg-slate-900 text-emerald-600' : 'text-slate-500'}`}>
                  <List className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => setViewMode('grid')} className={`p-1.5 rounded-md cursor-pointer ${viewMode === 'grid' ? 'bg-white dark:bg-slate-900 text-emerald-600' : 'text-slate-500'}`}>
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {loadingState ? (
          <div className="space-y-2.5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 animate-pulse h-16" />
            ))}
          </div>
        ) : filteredWireItems.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-10 text-center space-y-2">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {activeTab === 'filings'
                ? 'Feed atom SEC EDGAR sedang membatasi trafik IP sementara. Gunakan tab "Live Form 4 Tape" atau "Cek Ticker & 13F" untuk transaksi Form 4 & 13F langsung.'
                : 'Tidak ada sinyal yang cocok dengan filter saat ini.'}
            </p>
            {activeTab === 'filings' && (
              <button
                type="button"
                onClick={() => setActiveTab('tape')}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                Buka Live Form 4 Tape
              </button>
            )}
          </div>
        ) : viewMode === 'terminal' ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800/80">
            {filteredWireItems.map((item, idx) => {
              const age = formatRelativeAge(item.publishedAt);
              const stripeColor =
                item.impact === 'CRITICAL'
                  ? 'border-l-rose-500'
                  : item.impact === 'HIGH'
                    ? 'border-l-amber-500'
                    : 'border-l-slate-300 dark:border-l-slate-700';
              const tagTone =
                item.wireTag === 'FORM_8K' || item.wireTag === 'FORM_13D'
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                  : item.wireTag === 'FORM_4'
                    ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30'
                    : item.wireTag === 'ANOMALY' || item.wireTag === 'FUNDING'
                      ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                      : item.wireTag === 'BREAKING'
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';

              return (
                <div
                  key={`${item.id}_${idx}`}
                  onClick={() => setSelectedSignal(item)}
                  className={`border-l-4 ${stripeColor} px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer flex flex-col md:flex-row md:items-start justify-between gap-3`}
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                      <span className={`px-2 py-0.5 rounded border font-bold ${tagTone}`}>{item.wireLabel}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-semibold">{item.leadTimeLabel}</span>
                      {age.isFresh && <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-white font-bold">BARU</span>}
                      {item.sentiment === 'BULLISH' && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                          <TrendingUp className="w-2.5 h-2.5" /> BULLISH
                        </span>
                      )}
                      {item.sentiment === 'BEARISH' && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 font-bold">
                          <TrendingDown className="w-2.5 h-2.5" /> BEARISH
                        </span>
                      )}
                      <span className="text-slate-500">{item.source} · {age.label}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">{item.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{item.summary}</p>
                  </div>
                  <div className="flex flex-wrap md:flex-col items-center md:items-end gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {item.metricsBadge && (
                      <span className="px-2 py-0.5 rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[10px] font-mono font-bold tabular-nums">
                        {item.metricsBadge}
                      </span>
                    )}
                    <div className="flex items-center gap-1.5">
                      {item.relatedTickers.slice(0, 2).map((tk) => (
                        <React.Fragment key={tk}>
                          <button
                            type="button"
                            onClick={() => (onTradeTicker ? onTradeTicker(tk) : onAnalyzeTicker(tk))}
                            className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-mono font-bold cursor-pointer"
                          >
                            Trade {tk}
                          </button>
                          <button
                            type="button"
                            onClick={() => onAnalyzeTicker(tk)}
                            className="px-2 py-1 rounded border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold cursor-pointer"
                          >
                            Analisa
                          </button>
                        </React.Fragment>
                      ))}
                      <a href={item.url} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-500">
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredWireItems.map((item, idx) => (
              <article
                key={`${item.id}_${idx}`}
                onClick={() => setSelectedSignal(item)}
                className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="space-y-2.5">
                  <NewsThumbnail imageUrl={item.imageUrl} title={item.title} label={item.wireLabel} />
                  <div className="text-[10px] font-mono text-slate-500">
                    <span className="font-bold text-emerald-600">{item.wireLabel}</span> · {formatRelativeAge(item.publishedAt).label}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">{item.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{item.summary}</p>
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between" onClick={(e) => e.stopPropagation()}>
                  {item.relatedTickers[0] ? (
                    <button
                      type="button"
                      onClick={() => (onTradeTicker ? onTradeTicker(item.relatedTickers[0]) : onAnalyzeTicker(item.relatedTickers[0]))}
                      className="text-[11px] font-mono font-bold text-white bg-emerald-600 px-2.5 py-1 rounded cursor-pointer"
                    >
                      Trade {item.relatedTickers[0]}
                    </button>
                  ) : (
                    <span className="text-[10px] text-slate-400">{item.source}</span>
                  )}
                  <button type="button" onClick={() => setSelectedSignal(item)} className="text-[11px] font-semibold text-emerald-600 cursor-pointer">
                    Detail
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Institutional Insider Trading Terminal Header */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-semibold text-rose-600 dark:text-rose-400">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                INSIDER TERMINAL · LIVE
              </span>
              <span aria-hidden="true">·</span>
              <span>SEC FORM 4 · 13F WHALES · 8-K / 13D · ORDERFLOW</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Auto-sync {countdown}d</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              Insider Trading &amp; Institutional Flow Terminal
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Pantau transaksi resmi direksi &amp; C-Suite (Form 4: Open Market Buy, 10b5-1, Opsi), sinyal Cluster Buying, kepemilikan Whale Institusi (Form 13F), keterbukaan SEC 8-K/13D, serta anomali orderflow kripto real-time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportForm4Csv}
              disabled={!terminalData?.transactions?.length}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCodeGuide(true)}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-500" />
              <span>Panduan Kode</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAudioEnabled((prev) => {
                  const next = !prev;
                  if (next) playSquawkChime();
                  return next;
                });
              }}
              className={`px-3 py-2 text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                audioEnabled
                  ? 'border-emerald-500/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {audioEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
              <span>{audioEnabled ? 'Squawk ON' : 'Squawk Audio'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleManualRefresh()}
              disabled={isRefreshingAny}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingAny ? 'animate-spin' : ''}`} />
              <span>Refresh Live</span>
            </button>
          </div>
        </div>

        {/* 6-Metric Institutional Insider Telemetry Strip */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 font-mono tabular-nums">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
            <div className="font-sans text-[10px] text-slate-500 flex items-center justify-between">
              <span>Form 4 Filing</span>
              <Layers className="w-3 h-3 text-emerald-500" />
            </div>
            <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">{tStats?.totalTransactions ?? '—'}</div>
            <div className="font-sans text-[10px] text-slate-400">{tStats?.trackedTickers ?? 28} emiten AS</div>
          </div>

          <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3">
            <div className="font-sans text-[10px] text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
              <span>Total Buy ($)</span>
              <TrendingUp className="w-3 h-3" />
            </div>
            <div className="text-lg font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
              {tStats ? formatUsdCompact(tStats.totalBuyValueUsd) : '—'}
            </div>
            <div className="font-sans text-[10px] text-emerald-600/80">
              {tStats ? `${tStats.openMarketBuys} P · ${tStats.autoBuys} P*` : 'Open + Auto'}
            </div>
          </div>

          <div className="rounded-lg border border-rose-500/25 bg-rose-500/5 p-3">
            <div className="font-sans text-[10px] text-rose-700 dark:text-rose-300 flex items-center justify-between">
              <span>Total Sell ($)</span>
              <TrendingDown className="w-3 h-3" />
            </div>
            <div className="text-lg font-bold text-rose-700 dark:text-rose-300 mt-0.5">
              {tStats ? formatUsdCompact(tStats.totalSellValueUsd) : '—'}
            </div>
            <div className="font-sans text-[10px] text-rose-600/80">
              {tStats ? `${tStats.totalSells} tx (${tStats.autoSells10b5_1} 10b5-1)` : 'Open + 10b5-1'}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
            <div className="font-sans text-[10px] text-slate-500 flex items-center justify-between">
              <span>Cluster Buys</span>
              <Flame className="w-3 h-3 text-amber-500" />
            </div>
            <div className="text-lg font-bold text-amber-600 dark:text-amber-400 mt-0.5">{tStats?.clusterBuyTickers ?? '—'}</div>
            <div className="font-sans text-[10px] text-slate-400">{tStats?.heavySellTickers ?? 0} heavy sell</div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
            <div className="font-sans text-[10px] text-slate-500 flex items-center justify-between">
              <span>Largest Buy</span>
              <Users className="w-3 h-3 text-sky-500" />
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-white mt-1 truncate">
              {tStats && tStats.largestBuyUsd > 0 ? `${tStats.largestBuySymbol} ${formatUsdCompact(tStats.largestBuyUsd)}` : '—'}
            </div>
            <div className="font-sans text-[10px] text-slate-400 truncate">
              Sell max: {tStats?.largestSellSymbol || '—'}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
            <div className="font-sans text-[10px] text-slate-500 flex items-center justify-between">
              <span>Anomali Pre-Media</span>
              <Zap className="w-3 h-3 text-sky-500" />
            </div>
            <div className="text-lg font-bold text-sky-600 dark:text-sky-400 mt-0.5">{computedWireStats.anomalies}</div>
            <div className="font-sans text-[10px] text-slate-400">{computedWireStats.critical} critical · {computedWireStats.total} wire</div>
          </div>
        </div>

        {/* Live Pre-Media Anomaly Flash Ribbon */}
        {(() => {
          const topAnoms = activeItems.filter((it) => it.category === 'anomaly').slice(0, 4);
          if (topAnoms.length === 0) return null;
          return (
            <div className="rounded-lg border border-sky-500/30 bg-sky-50/70 dark:bg-sky-950/25 p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono font-bold text-sky-700 dark:text-sky-300">
                <span className="inline-flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5" />
                  RADAR ANOMALI PRE-MEDIA LIVE ({computedWireStats.anomalies} SINYAL)
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('anomalies')}
                  className="underline hover:opacity-80 cursor-pointer font-sans text-[11px]"
                >
                  Lihat Semua →
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {topAnoms.map((sig) => (
                  <button
                    key={sig.id}
                    type="button"
                    onClick={() => setSelectedSignal(sig)}
                    className="text-left rounded-md bg-white/85 dark:bg-slate-900/85 border border-sky-200 dark:border-sky-900/60 px-3 py-2 hover:border-sky-400 transition-colors flex items-start justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono font-bold text-sky-600 dark:text-sky-400 truncate">
                        {sig.wireLabel} · {formatRelativeAge(sig.publishedAt).label}
                      </div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                        {sig.title}
                      </div>
                    </div>
                    {sig.metricsBadge && (
                      <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-mono font-bold whitespace-nowrap shrink-0">
                        {sig.metricsBadge}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          );
        })()}

        {/* Main Institutional Tab Navigation */}
        <ScrollableSubMenu
          ariaLabel="Navigasi Terminal Insider Trading"
          className="p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          trackClassName="gap-1"
        >
          {TERMINAL_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const badgeCount =
              tab.id === 'anomalies'
                ? computedWireStats.anomalies
                : tab.id === 'tape'
                  ? tStats?.totalTransactions || 0
                  : 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-900/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {badgeCount > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                      active
                        ? 'bg-white/20 text-white'
                        : tab.id === 'anomalies'
                          ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </ScrollableSubMenu>
      </section>

      {terminalError && activeTab === 'tape' && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-3">
          <span>Peringatan feed Form 4: {terminalError}</span>
          <button type="button" onClick={() => void handleManualRefresh()} className="px-3 py-1 rounded bg-amber-600 text-white font-semibold cursor-pointer">
            Muat Ulang
          </button>
        </div>
      )}

      {/* TAB CONTENT */}
      {activeTab === 'tape' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setWatchlistOnly((prev) => !prev)}
                className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                  watchlistOnly
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${watchlistOnly ? 'fill-amber-500 text-amber-500' : ''}`} />
                <span>Filter Watchlist ({insiderWatchlist.length})</span>
              </button>
              {insiderWatchlist.slice(0, 8).map((tk) => (
                <button
                  key={tk}
                  type="button"
                  onClick={() => handleInspectSymbol(tk)}
                  className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-emerald-500/15 hover:text-emerald-700 dark:hover:text-emerald-300 cursor-pointer"
                >
                  {tk}
                </button>
              ))}
            </div>
            <span className="text-[10px] font-mono text-slate-500">
              {watchlistOnly
                ? `${(terminalData?.transactions || []).filter((tx) => insiderWatchlist.includes(tx.symbol)).length} tx cocok`
                : `${terminalData?.transactions?.length || 0} tx total`}
            </span>
          </div>
          <InsiderTapeTable
            transactions={
              watchlistOnly
                ? (terminalData?.transactions || []).filter((tx) => insiderWatchlist.includes(tx.symbol))
                : terminalData?.transactions || []
            }
            isLoading={isTerminalLoading}
            onSelectTx={(tx) => setSelectedTx(tx)}
            onInspectSymbol={handleInspectSymbol}
            onTradeTicker={onTradeTicker}
            onAnalyzeTicker={onAnalyzeTicker}
            onOpenCodeGuide={() => setShowCodeGuide(true)}
          />
        </div>
      )}

      {activeTab === 'intel' && (
        <InsiderIntelligencePanel
          transactions={terminalData?.transactions || []}
          tickerSummaries={terminalData?.tickerSummaries || []}
          watchlist={insiderWatchlist}
          onToggleWatchlist={toggleInsiderWatchlist}
          onInspectSymbol={handleInspectSymbol}
          onAnalyzeTicker={onAnalyzeTicker}
          onTradeTicker={onTradeTicker}
        />
      )}

      {activeTab === 'clusters' && (
        <InsiderClustersPanel
          tickerSummaries={terminalData?.tickerSummaries || []}
          sectorFlow={terminalData?.sectorFlow || []}
          onInspectSymbol={handleInspectSymbol}
        />
      )}

      {activeTab === 'lookup' && (
        <InsiderCompanyDeepDivePanel
          symbol={lookupSymbol}
          data={deepDive}
          isLoading={isDeepDiveLoading}
          error={deepDiveError}
          onSearchSymbol={(sym) => void fetchDeepDive(sym)}
          onSelectTx={(tx) => setSelectedTx(tx)}
          onTradeTicker={onTradeTicker}
          onAnalyzeTicker={onAnalyzeTicker}
        />
      )}

      {(activeTab === 'filings' || activeTab === 'anomalies' || activeTab === 'wire') && renderWireStream()}

      {/* Compliance & Transparency Footer */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-4 py-2.5 text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          Seluruh data transaksi insider (Form 4), kepemilikan institusi (Form 13F), keterbukaan material (8-K / 13D), dan telemetri orderflow berasal dari keterbukaan publik resmi bursa AS &amp; API pasar real-time — legal dan transparan untuk riset.
        </span>
        {displayedUpdatedAt && (
          <span className="font-mono text-[10px]">
            Sync {new Date(displayedUpdatedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
        )}
      </div>

      {/* Form 4 Transaction Detail Modal */}
      <InsiderTxDetailModal
        tx={selectedTx}
        onClose={() => setSelectedTx(null)}
        onInspectSymbol={handleInspectSymbol}
        onTradeTicker={onTradeTicker}
        onAnalyzeTicker={onAnalyzeTicker}
      />

      {/* SEC Code Guide Modal */}
      <InsiderCodeGuideModal open={showCodeGuide} onClose={() => setShowCodeGuide(false)} />

      {/* Wire Signal Detail Modal */}
      {selectedSignal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-3xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 bg-slate-50 dark:bg-slate-950">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                  {selectedSignal.wireLabel}
                </span>
                <span className="text-xs text-slate-500 flex items-center gap-1">
                  <Building2 className="w-3 h-3" />
                  {selectedSignal.source}
                </span>
              </div>
              <button type="button" onClick={() => setSelectedSignal(null)} className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 leading-snug">{selectedSignal.title}</h2>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 font-mono">
                <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{formatExactTime(selectedSignal.publishedAt)}</span>
                <span>·</span>
                <span>IMPACT: {selectedSignal.impact}</span>
                <span>·</span>
                <span>SENTIMEN: {selectedSignal.sentiment}</span>
              </div>
              <div className="border-l-4 border-emerald-500 pl-4 py-2 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-r-lg text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {selectedSignal.summary}
              </div>
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                <h3 className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  Checklist Desk Cepat
                </h3>
                <p>• Cek konfirmasi volume &amp; orderbook sebelum membuka posisi agresif.</p>
                <p>• Pisahkan Open Market Buy (Kode P) dari transaksi otomatis Rule 10b5-1 atau kompensasi opsi.</p>
              </div>
              {selectedSignal.relatedTickers.length > 0 && (
                <div className="pt-2 flex flex-wrap items-center gap-2">
                  {selectedSignal.relatedTickers.map((tk) => (
                    <React.Fragment key={tk}>
                      {onTradeTicker && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSignal(null);
                            onTradeTicker(tk);
                          }}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <TrendingUp className="w-3.5 h-3.5" />
                          Trade {tk}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSignal(null);
                          onAnalyzeTicker(tk);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 cursor-pointer"
                      >
                        Analisa {tk}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleCopyLink(selectedSignal.url)}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{copiedLink ? 'Tautan Disalin!' : 'Salin Tautan'}</span>
              </button>
              <div className="flex items-center gap-2">
                <a
                  href={selectedSignal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 inline-flex items-center gap-1.5"
                >
                  <span>Sumber Resmi</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button type="button" onClick={() => setSelectedSignal(null)} className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer">
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
