import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  LayoutGrid,
  List,
  Loader2,
  Newspaper,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Terminal,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { useWorkspaceSettings } from '../utils/i18n';
import {
  ArticleExecutiveBrief,
  BloombergTerminalTable,
  BreakingTickerTape,
  NewsMarketPulseBar,
  articleMatchesWatchlist,
} from './news/BloombergNewsModules';

export type ArticleCategory =
  | 'all'
  | 'ekonomi'
  | 'saham_idx'
  | 'saham_us'
  | 'kripto'
  | 'komoditas_forex'
  | 'watchlist'
  | 'saved';

export interface MarketArticle {
  id: string;
  title: string;
  summary: string;
  contentPreview: string;
  url: string;
  source: string;
  category: Exclude<ArticleCategory, 'all' | 'saved' | 'watchlist'>;
  categoryLabel: string;
  publishedAt: string;
  readMinutes: number;
  sentiment: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  relatedTickers: string[];
  imageUrl?: string;
  isIndonesian: boolean;
}

interface ArticleReaderPayload {
  title: string;
  source: string;
  imageUrl?: string;
  paragraphs: string[];
  excerpt: string;
  wordCount: number;
  readMinutes: number;
  originalUrl: string;
  fullExtracted: boolean;
}

interface MarketNewsPageProps {
  onAnalyzeTicker?: (ticker: string) => void;
  onRequestManualRefresh?: (isManual: boolean) => Promise<Record<string, string> | null>;
}

const AUTO_REFRESH_SECONDS = 30;
const SAVED_STORAGE_KEY = 'solvee_saved_market_articles_v1';
const NEWS_WATCHLIST_KEY = 'solvee_news_watchlist_v1';

function loadSavedArticles(): MarketArticle[] {
  try {
    const raw = localStorage.getItem(SAVED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as MarketArticle[]) : [];
  } catch {
    return [];
  }
}

function saveSavedArticles(list: MarketArticle[]) {
  try {
    localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {
    // ignore storage quota
  }
}

function formatRelative(iso: string, isEn: boolean): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return isEn ? 'Just now' : 'Baru saja';
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return isEn ? `${Math.max(1, sec)}s ago` : `${Math.max(1, sec)} dtk lalu`;
  const min = Math.floor(sec / 60);
  if (min < 60) return isEn ? `${min}m ago` : `${min} mnt lalu`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return isEn ? `${hr}h ago` : `${hr} jam lalu`;
  const d = Math.floor(hr / 24);
  return isEn ? `${d}d ago` : `${d} hr lalu`;
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function sentimentMeta(s: MarketArticle['sentiment'], isEn: boolean) {
  if (s === 'BULLISH') {
    return {
      label: isEn ? 'Positive' : 'Positif',
      cls: 'text-emerald-600 dark:text-emerald-400',
      Icon: TrendingUp,
    };
  }
  if (s === 'BEARISH') {
    return {
      label: isEn ? 'Cautious' : 'Tekanan',
      cls: 'text-rose-600 dark:text-rose-400',
      Icon: TrendingDown,
    };
  }
  return {
    label: isEn ? 'Neutral' : 'Netral',
    cls: 'text-slate-500 dark:text-zinc-400',
    Icon: Newspaper,
  };
}

const ArticleThumb: React.FC<{ src?: string; alt: string; className?: string }> = ({
  src,
  alt,
  className = 'h-44 w-full',
}) => {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <div
        className={`${className} flex items-center justify-center bg-slate-100 dark:bg-zinc-900 text-slate-400 dark:text-zinc-600`}
        aria-hidden="true"
      >
        <Newspaper className="w-8 h-8 opacity-60" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setBroken(true)}
      className={`${className} object-cover`}
    />
  );
};

export const MarketNewsPage: React.FC<MarketNewsPageProps> = ({
  onAnalyzeTicker,
  onRequestManualRefresh,
}) => {
  const { language } = useWorkspaceSettings();
  const isEn = language === 'en';

  const [articles, setArticles] = useState<MarketArticle[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [sourcesCount, setSourcesCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [newCountBanner, setNewCountBanner] = useState<number>(0);

  // 30s auto-refresh controls
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  const [countdown, setCountdown] = useState<number>(AUTO_REFRESH_SECONDS);

  // Filters & view state
  const [category, setCategory] = useState<ArticleCategory>('all');
  const [langFilter, setLangFilter] = useState<'all' | 'id' | 'en'>('all');
  const [viewMode, setViewMode] = useState<'terminal' | 'grid' | 'list'>('terminal');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [savedArticles, setSavedArticles] = useState<MarketArticle[]>(() => loadSavedArticles());

  // Persistent News Alert Watchlist keywords / tickers
  const [watchlistKeywords, setWatchlistKeywords] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(NEWS_WATCHLIST_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.map((x) => String(x).trim()).filter(Boolean);
      }
    } catch {
      // ignore storage error
    }
    return ['BTC', 'BBCA', 'NVDA', 'IHSG', 'The Fed', 'Emas'];
  });
  const [newAlertKeyword, setNewAlertKeyword] = useState<string>('');
  const [showWatchlistBar, setShowWatchlistBar] = useState<boolean>(false);

  // In-site article reader state
  const [activeArticle, setActiveArticle] = useState<MarketArticle | null>(null);
  const [readerData, setReaderData] = useState<ArticleReaderPayload | null>(null);
  const [isLoadingReader, setIsLoadingReader] = useState<boolean>(false);
  const [readerFontSize, setReaderFontSize] = useState<'sm' | 'base' | 'lg'>('base');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const firstLoadRef = useRef<boolean>(false);

  const stopSpeech = useCallback(() => {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    return () => stopSpeech();
  }, [stopSpeech]);

  const addWatchlistKeyword = useCallback((raw: string) => {
    const clean = raw.trim();
    if (clean.length < 2) return;
    setWatchlistKeywords((prev) => {
      if (prev.some((k) => k.toLowerCase() === clean.toLowerCase())) return prev;
      const next = [...prev, clean].slice(0, 20);
      try {
        localStorage.setItem(NEWS_WATCHLIST_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setNewAlertKeyword('');
  }, []);

  const removeWatchlistKeyword = useCallback((kw: string) => {
    setWatchlistKeywords((prev) => {
      const next = prev.filter((x) => x !== kw);
      try {
        localStorage.setItem(NEWS_WATCHLIST_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const fetchArticles = useCallback(
    async (force = false, isManual = false) => {
      let extraHeaders: Record<string, string> = {};
      if (isManual && onRequestManualRefresh) {
        const hdrs = await onRequestManualRefresh(true);
        if (!hdrs) return;
        extraHeaders = hdrs;
      }
      if (force || firstLoadRef.current) setIsRefreshing(true);
      else setIsLoading(true);
      try {
        const resp = await fetch(`/api/market-articles/live${force ? '?refresh=1' : ''}`, {
          cache: 'no-store',
          headers: extraHeaders,
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const json = (await resp.json()) as {
          updatedAt?: string;
          total?: number;
          sourcesCount?: number;
          articles?: MarketArticle[];
        };
        if (Array.isArray(json.articles) && json.articles.length > 0) {
          if (firstLoadRef.current) {
            const newcomers = json.articles.filter((a) => !seenIdsRef.current.has(a.id)).length;
            if (newcomers > 0) {
              setNewCountBanner(newcomers);
              setTimeout(() => setNewCountBanner(0), 6000);
            }
          }
          json.articles.forEach((a) => seenIdsRef.current.add(a.id));
          firstLoadRef.current = true;
          setArticles(json.articles);
          setUpdatedAt(json.updatedAt || new Date().toISOString());
          setSourcesCount(json.sourcesCount || 0);
          setError(null);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? isEn
              ? `Could not refresh articles right now (${err.message}).`
              : `Gagal menyegarkan berita saat ini (${err.message}).`
            : isEn
            ? 'Network temporarily busy.'
            : 'Koneksi berita sedang sibuk.',
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
        setCountdown(AUTO_REFRESH_SECONDS);
      }
    },
    [isEn, onRequestManualRefresh],
  );

  // Initial load
  useEffect(() => {
    void fetchArticles(false, false);
  }, [fetchArticles]);

  // Automatic 30-second countdown refresh
  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          void fetchArticles(true, false);
          return AUTO_REFRESH_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, fetchArticles]);

  // Fetch readable article body inside the website when user opens an article
  const openArticleReader = useCallback(async (art: MarketArticle) => {
    stopSpeech();
    setActiveArticle(art);
    setReaderData(null);
    setIsLoadingReader(true);
    try {
      const qs = new URLSearchParams({
        url: art.url,
        title: art.title,
        source: art.source,
        summary: art.contentPreview || art.summary,
      });
      const resp = await fetch(`/api/market-articles/read?${qs.toString()}`);
      if (resp.ok) {
        const data = (await resp.json()) as ArticleReaderPayload;
        setReaderData(data);
      } else {
        throw new Error('READ_FAIL');
      }
    } catch {
      setReaderData({
        title: art.title,
        source: art.source,
        imageUrl: art.imageUrl,
        paragraphs: [art.contentPreview || art.summary],
        excerpt: art.summary,
        wordCount: (art.contentPreview || art.summary).split(/\s+/).length,
        readMinutes: art.readMinutes,
        originalUrl: art.url,
        fullExtracted: false,
      });
    } finally {
      setIsLoadingReader(false);
    }
  }, []);

  const savedIds = useMemo(() => new Set(savedArticles.map((s) => s.id)), [savedArticles]);

  const toggleSaveArticle = (art: MarketArticle, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSavedArticles((prev) => {
      const exists = prev.some((x) => x.id === art.id);
      const next = exists ? prev.filter((x) => x.id !== art.id) : [art, ...prev];
      saveSavedArticles(next);
      return next;
    });
  };

  const handleCopyLink = (id: string, url: string) => {
    void navigator.clipboard?.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1600);
  };

  const watchlistMatchesCount = useMemo(
    () => articles.filter((a) => articleMatchesWatchlist(a, watchlistKeywords)).length,
    [articles, watchlistKeywords],
  );

  const categories: Array<{ id: ArticleCategory; label: string }> = [
    { id: 'all', label: isEn ? 'All' : 'Semua' },
    { id: 'watchlist', label: isEn ? `Alerts (${watchlistMatchesCount})` : `Alert (${watchlistMatchesCount})` },
    { id: 'ekonomi', label: isEn ? 'Economy & Macro' : 'Ekonomi & Makro' },
    { id: 'saham_idx', label: 'Saham IDX' },
    { id: 'saham_us', label: isEn ? 'US & Global' : 'Saham US' },
    { id: 'kripto', label: isEn ? 'Crypto' : 'Kripto' },
    { id: 'komoditas_forex', label: isEn ? 'Commodities & FX' : 'Komoditas & FX' },
    { id: 'saved', label: isEn ? `Saved (${savedArticles.length})` : `Tersimpan (${savedArticles.length})` },
  ];

  const filteredArticles = useMemo(() => {
    const source = category === 'saved' ? savedArticles : articles;
    const q = searchQuery.trim().toLowerCase();
    return source.filter((a) => {
      if (category === 'watchlist' && !articleMatchesWatchlist(a, watchlistKeywords)) return false;
      if (category !== 'all' && category !== 'saved' && category !== 'watchlist' && a.category !== category) return false;
      if (langFilter === 'id' && !a.isIndonesian) return false;
      if (langFilter === 'en' && a.isIndonesian) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.source.toLowerCase().includes(q) ||
        a.relatedTickers.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [articles, savedArticles, category, langFilter, searchQuery, watchlistKeywords]);

  const activeArticleIndex = useMemo(() => {
    if (!activeArticle) return -1;
    return filteredArticles.findIndex((a) => a.id === activeArticle.id);
  }, [activeArticle, filteredArticles]);

  const handleStepArticle = useCallback(
    (delta: number) => {
      if (activeArticleIndex < 0) return;
      const next = filteredArticles[activeArticleIndex + delta];
      if (next) void openArticleReader(next);
    },
    [activeArticleIndex, filteredArticles, openArticleReader],
  );

  // Bloomberg-style Keyboard Shortcuts: `/` search, `R` refresh, `Esc` close reader, `J`/`K` next/prev article
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);

      if (e.key === 'Escape' && activeArticle) {
        stopSpeech();
        setActiveArticle(null);
        return;
      }
      if (activeArticle && !isTyping) {
        if (e.key.toLowerCase() === 'j') {
          e.preventDefault();
          handleStepArticle(1);
          return;
        }
        if (e.key.toLowerCase() === 'k') {
          e.preventDefault();
          handleStepArticle(-1);
          return;
        }
      }
      if (isTyping) return;
      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        void fetchArticles(true, true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeArticle, handleStepArticle, fetchArticles, stopSpeech]);

  const handleToggleSpeak = useCallback(() => {
    if (isSpeaking) {
      stopSpeech();
      return;
    }
    if (!activeArticle || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const bodyText =
        readerData?.paragraphs && readerData.paragraphs.length > 0
          ? readerData.paragraphs.slice(0, 6).join('. ')
          : activeArticle.contentPreview || activeArticle.summary;
      const utter = new SpeechSynthesisUtterance(`${activeArticle.title}. ${bodyText}`);
      utter.lang = activeArticle.isIndonesian ? 'id-ID' : 'en-US';
      utter.rate = 1.02;
      utter.onend = () => setIsSpeaking(false);
      utter.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
      setIsSpeaking(true);
    } catch {
      setIsSpeaking(false);
    }
  }, [activeArticle, readerData, isSpeaking, stopSpeech]);

  const leadArticle = viewMode === 'grid' && !searchQuery.trim() && filteredArticles.length > 0 ? filteredArticles[0] : null;
  const restArticles = leadArticle ? filteredArticles.slice(1) : filteredArticles;

  const readerTextClass =
    readerFontSize === 'sm' ? 'text-sm leading-relaxed' : readerFontSize === 'lg' ? 'text-lg leading-loose' : 'text-[15.5px] leading-[1.8]';

  return (
    <div className="space-y-6 pb-12">
      {/* Header & Auto-Refresh Control Bar */}
      <section className="border-b border-slate-200 dark:border-zinc-800 pb-6 space-y-5">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                <span className={`h-1.5 w-1.5 rounded-full bg-emerald-500 ${autoRefresh ? 'animate-pulse' : ''}`} />
                {isEn ? 'Live Edition' : 'Edisi Langsung'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {sourcesCount > 0
                  ? isEn
                    ? `${sourcesCount} newsrooms`
                    : `${sourcesCount} sumber berita`
                  : isEn
                  ? 'Global & Indonesia'
                  : 'Indonesia & Global'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {isEn ? `Updated ${formatTimestamp(updatedAt)}` : `Diperbarui ${formatTimestamp(updatedAt)}`}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              {isEn ? 'Market News & Economic Articles' : 'Berita Pasar, Aset & Ekonomi'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
              {isEn
                ? 'Click any headline to read the full article right inside Solvee. Feeds refresh automatically every 30 seconds or anytime on demand.'
                : 'Klik judul mana pun untuk membaca artikel langsung di dalam website tanpa berpindah tab. Diperbarui otomatis setiap 30 detik dan bisa disegarkan kapan saja.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowWatchlistBar((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                showWatchlistBar
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-slate-600 dark:text-zinc-300'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{isEn ? `Alerts (${watchlistKeywords.length})` : `Pantau (${watchlistKeywords.length})`}</span>
            </button>

            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                autoRefresh
                  ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
                  : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-slate-600 dark:text-zinc-300'
              }`}
              title={isEn ? 'Toggle 30-second auto-refresh' : 'Aktifkan/jeda penyegaran otomatis tiap 30 detik'}
            >
              {autoRefresh ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span className="font-mono tabular-nums">
                {autoRefresh
                  ? isEn
                    ? `Auto ${countdown}s`
                    : `Otomatis ${countdown}d`
                  : isEn
                  ? 'Paused'
                  : 'Dijeda'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void fetchArticles(true, true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-medium transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isEn ? 'Refresh Now' : 'Segarkan Sekarang'}</span>
            </button>
          </div>
        </div>

        {/* Live Scrolling Breaking News Wire */}
        <BreakingTickerTape
          articles={articles}
          onOpenArticle={(art) => void openArticleReader(art)}
          isEn={isEn}
        />

        {/* Real-Time Sentiment Gauge, Desk Velocity & Trending Tickers Heatmap */}
        <NewsMarketPulseBar
          articles={articles}
          onFilterByTicker={(tk) => setSearchQuery(tk)}
          onSelectCategory={(cat) => setCategory(cat)}
          onAnalyzeTicker={onAnalyzeTicker}
          isEn={isEn}
        />

        {/* Persistent Keyword Alert Manager */}
        {showWatchlistBar && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-50/60 dark:bg-amber-950/20 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-amber-800 dark:text-amber-300">
                {isEn
                  ? 'Keyword & Ticker Alerts — matching headlines highlight automatically.'
                  : 'Alert Kata Kunci & Ticker — berita yang cocok otomatis disorot.'}
              </span>
              <span className="font-mono text-[10px] text-amber-700 dark:text-amber-400">
                {isEn ? 'Shortcuts: / Search · R Refresh · J/K Next/Prev' : 'Pintasan: / Cari · R Segarkan · J/K Geser Berita'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {watchlistKeywords.map((kw) => (
                <span
                  key={kw}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-zinc-900 border border-amber-500/30 text-[11px] font-mono font-semibold text-slate-800 dark:text-zinc-100"
                >
                  {kw}
                  <button
                    type="button"
                    onClick={() => removeWatchlistKeyword(kw)}
                    className="text-slate-400 hover:text-rose-500 cursor-pointer"
                    aria-label={`Remove ${kw}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addWatchlistKeyword(newAlertKeyword);
                }}
                className="inline-flex items-center gap-1"
              >
                <input
                  type="text"
                  value={newAlertKeyword}
                  onChange={(e) => setNewAlertKeyword(e.target.value)}
                  placeholder={isEn ? 'Add ticker/topic...' : 'Tambah ticker/topik...'}
                  className="w-36 rounded-md border border-amber-500/40 bg-white dark:bg-zinc-950 px-2 py-1 text-[11px] text-slate-900 dark:text-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="p-1 rounded-md bg-amber-500 hover:bg-amber-600 text-slate-950 cursor-pointer"
                  aria-label="Add alert keyword"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Category Tabs + Search + View Switcher */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto bs-hscroll pb-1">
            {categories.map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                      : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="relative flex-1 sm:flex-none">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isEn ? 'Search (press /)...' : 'Cari berita (tekan /)...'}
                className="w-full sm:w-52 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <select
              value={langFilter}
              onChange={(e) => setLangFilter(e.target.value as 'all' | 'id' | 'en')}
              aria-label={isEn ? 'Filter language' : 'Filter bahasa'}
              className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs text-slate-700 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            >
              <option value="all">{isEn ? 'All Languages' : 'Semua Bahasa'}</option>
              <option value="id">Indonesia</option>
              <option value="en">Global (EN)</option>
            </select>

            <div className="flex items-center rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('terminal')}
                className={`p-1.5 rounded-md cursor-pointer inline-flex items-center gap-1 text-[10px] font-mono font-bold ${
                  viewMode === 'terminal'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                }`}
                aria-label="Terminal view"
                title={isEn ? 'Bloomberg Terminal Tape' : 'Tampilan Tape Terminal'}
              >
                <Terminal className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">WIRE</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                }`}
                aria-label="Grid view"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-md cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                }`}
                aria-label="List view"
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* New articles toast */}
        {newCountBanner > 0 && (
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {isEn
              ? `+${newCountBanner} fresh articles just arrived.`
              : `+${newCountBanner} artikel berita terbaru baru saja masuk.`}
          </div>
        )}

        {error && articles.length === 0 && (
          <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
        )}
      </section>

      {/* Loading Skeleton */}
      {isLoading && articles.length === 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden animate-pulse"
            >
              <div className="h-44 bg-slate-100 dark:bg-zinc-900" />
              <div className="p-4 space-y-2.5">
                <div className="h-3 w-1/3 rounded bg-slate-100 dark:bg-zinc-900" />
                <div className="h-4 w-5/6 rounded bg-slate-100 dark:bg-zinc-900" />
                <div className="h-3 w-full rounded bg-slate-100 dark:bg-zinc-900" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Featured Lead Story */}
      {leadArticle && (
        <article
          onClick={() => void openArticleReader(leadArticle)}
          className="group grid grid-cols-1 lg:grid-cols-12 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden cursor-pointer hover:border-emerald-500/60 transition-colors"
        >
          <div className="lg:col-span-6 overflow-hidden bg-slate-100 dark:bg-zinc-900">
            <ArticleThumb
              src={leadArticle.imageUrl}
              alt={leadArticle.title}
              className="h-60 lg:h-full w-full group-hover:scale-[1.02] transition-transform duration-500"
            />
          </div>
          <div className="lg:col-span-6 p-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {leadArticle.categoryLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>{leadArticle.source}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{formatRelative(leadArticle.publishedAt, isEn)}</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white leading-snug group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                {leadArticle.title}
              </h2>
              <p className="text-sm text-slate-600 dark:text-zinc-300 leading-relaxed line-clamp-4">
                {leadArticle.summary}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-zinc-800/80 pt-3.5 text-xs">
              <div className="flex items-center gap-3 text-slate-500 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1 font-medium text-slate-900 dark:text-white">
                  <BookOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  {isEn ? 'Read Article' : 'Baca Artikel'}
                </span>
                <span className="font-mono tabular-nums">
                  {leadArticle.readMinutes} {isEn ? 'min read' : 'mnt baca'}
                </span>
              </div>
              <button
                type="button"
                onClick={(e) => toggleSaveArticle(leadArticle, e)}
                className={`inline-flex items-center gap-1 font-medium cursor-pointer ${
                  savedIds.has(leadArticle.id)
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${savedIds.has(leadArticle.id) ? 'fill-current' : ''}`} />
                <span>{savedIds.has(leadArticle.id) ? (isEn ? 'Saved' : 'Tersimpan') : isEn ? 'Save' : 'Simpan'}</span>
              </button>
            </div>
          </div>
        </article>
      )}

      {/* Article Grid or List */}
      {!isLoading && filteredArticles.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 py-14 px-6 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800 dark:text-zinc-200">
            {category === 'saved'
              ? isEn
                ? 'No saved articles yet.'
                : 'Belum ada artikel yang disimpan.'
              : isEn
              ? 'No matching articles found.'
              : 'Tidak ada artikel yang cocok dengan filter.'}
          </p>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {category === 'saved'
              ? isEn
                ? 'Bookmark any headline to read it again anytime.'
                : 'Klik ikon simpan pada berita mana pun untuk dibaca ulang kapan saja.'
              : isEn
              ? 'Try clearing your search or refreshing the feed.'
              : 'Coba ubah kata kunci pencarian atau tekan Segarkan Sekarang.'}
          </p>
        </div>
      ) : viewMode === 'terminal' ? (
        <BloombergTerminalTable
          articles={filteredArticles}
          savedIds={savedIds}
          watchlistKeywords={watchlistKeywords}
          onOpenArticle={(art) => void openArticleReader(art)}
          onToggleSave={(art, e) => toggleSaveArticle(art, e)}
          onAnalyzeTicker={onAnalyzeTicker}
          isEn={isEn}
        />
      ) : viewMode === 'grid' ? (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {restArticles.map((art) => {
            const sMeta = sentimentMeta(art.sentiment, isEn);
            const SIcon = sMeta.Icon;
            const isSaved = savedIds.has(art.id);
            return (
              <article
                key={art.id}
                onClick={() => void openArticleReader(art)}
                className="group rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden flex flex-col cursor-pointer hover:border-emerald-500/60 transition-colors"
              >
                <div className="overflow-hidden bg-slate-100 dark:bg-zinc-900">
                  <ArticleThumb
                    src={art.imageUrl}
                    alt={art.title}
                    className="h-44 w-full group-hover:scale-[1.03] transition-transform duration-500"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-zinc-400">
                      <span className="font-medium text-emerald-600 dark:text-emerald-400 truncate">
                        {art.source} · {art.categoryLabel}
                      </span>
                      <span className="font-mono tabular-nums shrink-0">{formatRelative(art.publishedAt, isEn)}</span>
                    </div>
                    <h3 className="font-display text-base font-semibold leading-snug text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors line-clamp-2">
                      {art.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed line-clamp-3">
                      {art.summary}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-zinc-800/80 pt-2.5 text-[11px]">
                    <span className={`inline-flex items-center gap-1 font-medium ${sMeta.cls}`}>
                      <SIcon className="w-3 h-3" />
                      {sMeta.label}
                    </span>
                    <div className="flex items-center gap-3 text-slate-500 dark:text-zinc-400">
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Clock className="w-3 h-3" />
                        {art.readMinutes}m
                      </span>
                      <button
                        type="button"
                        onClick={(e) => toggleSaveArticle(art, e)}
                        className={`cursor-pointer ${
                          isSaved
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'hover:text-slate-900 dark:hover:text-white'
                        }`}
                        aria-label={isEn ? 'Save article' : 'Simpan artikel'}
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <section className="divide-y divide-slate-200 dark:divide-zinc-800 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
          {restArticles.map((art) => {
            const isSaved = savedIds.has(art.id);
            return (
              <article
                key={art.id}
                onClick={() => void openArticleReader(art)}
                className="group p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-zinc-900/50 cursor-pointer transition-colors"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">{art.source}</span>
                    <span aria-hidden="true">·</span>
                    <span>{art.categoryLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatRelative(art.publishedAt, isEn)}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                    {art.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-zinc-400 line-clamp-2">{art.summary}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                    <BookOpen className="w-3.5 h-3.5" />
                    {isEn ? 'Read' : 'Baca'}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => toggleSaveArticle(art, e)}
                    className={`cursor-pointer ${
                      isSaved
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                    aria-label={isEn ? 'Save article' : 'Simpan artikel'}
                  >
                    <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Direct In-Site Article Reader Modal */}
      {activeArticle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => {
            stopSpeech();
            setActiveArticle(null);
          }}
        >
          <div
            className="w-full max-w-3xl h-full sm:h-auto sm:max-h-[92vh] flex flex-col bg-white dark:bg-zinc-950 sm:rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Reader Top Bar */}
            <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-zinc-800 shrink-0">
              <div className="flex items-center gap-2 min-w-0 text-xs text-slate-500 dark:text-zinc-400">
                <span className="font-semibold text-emerald-600 dark:text-emerald-400 truncate">
                  {activeArticle.source}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{activeArticle.categoryLabel}</span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setReaderFontSize((s) => (s === 'lg' ? 'base' : s === 'base' ? 'sm' : 'sm'))}
                  className="px-2 py-1 rounded-md border border-slate-200 dark:border-zinc-800 text-[11px] font-mono text-slate-600 dark:text-zinc-300 cursor-pointer"
                  title={isEn ? 'Smaller text' : 'Perkecil huruf'}
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => setReaderFontSize((s) => (s === 'sm' ? 'base' : 'lg'))}
                  className="px-2 py-1 rounded-md border border-slate-200 dark:border-zinc-800 text-[11px] font-mono text-slate-600 dark:text-zinc-300 cursor-pointer"
                  title={isEn ? 'Larger text' : 'Perbesar huruf'}
                >
                  A+
                </button>
                <button
                  type="button"
                  onClick={(e) => toggleSaveArticle(activeArticle, e)}
                  className={`p-1.5 rounded-md border border-slate-200 dark:border-zinc-800 cursor-pointer ${
                    savedIds.has(activeArticle.id)
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-zinc-400'
                  }`}
                  aria-label={isEn ? 'Save article' : 'Simpan artikel'}
                >
                  <Bookmark className={`w-4 h-4 ${savedIds.has(activeArticle.id) ? 'fill-current' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyLink(activeArticle.id, activeArticle.url)}
                  className="p-1.5 rounded-md border border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  aria-label={isEn ? 'Copy link' : 'Salin tautan'}
                >
                  {copiedId === activeArticle.id ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeech();
                    setActiveArticle(null);
                  }}
                  className="p-1.5 rounded-md border border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  aria-label={isEn ? 'Close reader' : 'Tutup'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Reader Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-6 space-y-5">
              <div className="space-y-3">
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white leading-snug">
                  {readerData?.title || activeArticle.title}
                </h2>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-zinc-400 font-mono tabular-nums">
                  <span>{formatRelative(activeArticle.publishedAt, isEn)}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {readerData?.readMinutes || activeArticle.readMinutes} {isEn ? 'min read' : 'mnt baca'}
                  </span>
                  {readerData && readerData.wordCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{readerData.wordCount} {isEn ? 'words' : 'kata'}</span>
                    </>
                  )}
                </div>
              </div>

              {(readerData?.imageUrl || activeArticle.imageUrl) && (
                <div className="overflow-hidden rounded-xl bg-slate-100 dark:bg-zinc-900">
                  <ArticleThumb
                    src={readerData?.imageUrl || activeArticle.imageUrl}
                    alt={activeArticle.title}
                    className="w-full max-h-72 object-cover"
                  />
                </div>
              )}

              {/* Executive Brief & Audio TTS Reader */}
              <ArticleExecutiveBrief
                article={activeArticle}
                paragraphs={readerData?.paragraphs || []}
                isSpeaking={isSpeaking}
                onToggleSpeak={handleToggleSpeak}
                isEn={isEn}
              />

              {isLoadingReader ? (
                <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                  <Loader2 className="w-5 h-5 animate-spin text-emerald-600 dark:text-emerald-400" />
                  <span>{isEn ? 'Loading article content inside Solvee...' : 'Memuat isi lengkap artikel di dalam Solvee...'}</span>
                </div>
              ) : (
                <div className={`space-y-4 text-slate-700 dark:text-zinc-200 ${readerTextClass}`}>
                  {(readerData?.paragraphs && readerData.paragraphs.length > 0
                    ? readerData.paragraphs
                    : [activeArticle.contentPreview || activeArticle.summary]
                  ).map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
                  {readerData && !readerData.fullExtracted && (
                    <p className="text-xs italic text-slate-500 dark:text-zinc-400 pt-2 border-t border-slate-100 dark:border-zinc-800">
                      {isEn
                        ? 'This publisher restricts full automated extraction. Showing the verified summary above — you can open the publisher page directly below if desired.'
                        : 'Penerbit ini membatasi ekstraksi paragraf penuh. Ditampilkan ringkasan resmi di atas — Anda dapat membuka tautan sumber asli di bawah jika diperlukan.'}
                    </p>
                  )}
                </div>
              )}

              {/* Related Tickers */}
              {activeArticle.relatedTickers.length > 0 && onAnalyzeTicker && (
                <div className="pt-4 border-t border-slate-100 dark:border-zinc-800 space-y-2">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                    {isEn ? 'Related assets mentioned' : 'Aset terkait yang disebut'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activeArticle.relatedTickers.map((tk) => (
                      <button
                        key={tk}
                        type="button"
                        onClick={() => {
                          setActiveArticle(null);
                          onAnalyzeTicker(tk);
                        }}
                        className="rounded-lg border border-slate-200 dark:border-zinc-800 px-3 py-1.5 font-mono text-xs font-semibold text-slate-900 dark:text-white hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer transition-colors"
                      >
                        {tk}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Reader Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 sm:px-8 py-3.5 border-t border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/40 shrink-0 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleStepArticle(-1)}
                  disabled={activeArticleIndex <= 0}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-zinc-700 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Prev (K)' : 'Sblm (K)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStepArticle(1)}
                  disabled={activeArticleIndex < 0 || activeArticleIndex >= filteredArticles.length - 1}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-zinc-700 disabled:opacity-40 cursor-pointer"
                >
                  <span>{isEn ? 'Next (J)' : 'Lanjut (J)'}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <a
                href={activeArticle.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                <span>{isEn ? 'Open Original Source' : 'Buka Sumber Asli'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
