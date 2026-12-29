import React, { useMemo } from 'react';
import {
  Bookmark,
  ChevronRight,
  Square,
  TrendingDown,
  TrendingUp,
  Volume2,
  Zap,
} from 'lucide-react';
import type { MarketArticle } from '../MarketNewsPage';

function catCode(category: MarketArticle['category']): string {
  switch (category) {
    case 'saham_idx':
      return 'IDX';
    case 'saham_us':
      return 'US';
    case 'kripto':
      return 'CRY';
    case 'ekonomi':
      return 'MAC';
    case 'komoditas_forex':
      return 'COM';
    default:
      return 'NWS';
  }
}

function formatAgeShort(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return 'NOW';
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return `${Math.max(1, sec)}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  return `${Math.floor(hr / 24)}d`;
}

export function articleMatchesWatchlist(art: MarketArticle, keywords: string[]): boolean {
  if (keywords.length === 0) return false;
  const hay = `${art.title} ${art.summary} ${art.relatedTickers.join(' ')}`.toLowerCase();
  return keywords.some((kw) => kw.length >= 2 && hay.includes(kw.toLowerCase()));
}

export const BreakingTickerTape: React.FC<{
  articles: MarketArticle[];
  onOpenArticle: (art: MarketArticle) => void;
  isEn: boolean;
}> = ({ articles, onOpenArticle, isEn }) => {
  const wireHeadlines = useMemo(() => articles.slice(0, 14), [articles]);
  if (wireHeadlines.length === 0) return null;

  return (
    <div className="rounded-lg border border-slate-900/10 dark:border-zinc-800 bg-slate-950 text-zinc-100 overflow-hidden flex items-stretch">
      <div className="px-3 py-2 bg-rose-600 text-white text-[10px] font-mono font-bold tracking-wider flex items-center gap-1.5 shrink-0">
        <Zap className="w-3 h-3 animate-pulse" />
        <span>{isEn ? 'LIVE WIRE' : 'KAWAT KILAT'}</span>
      </div>
      <div className="flex-1 overflow-x-auto bs-hscroll flex items-center divide-x divide-zinc-800">
        {wireHeadlines.map((art) => (
          <button
            key={art.id}
            type="button"
            onClick={() => onOpenArticle(art)}
            className="px-3.5 py-2 flex items-center gap-2 text-left hover:bg-zinc-900 transition-colors shrink-0 cursor-pointer"
          >
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold ${
                art.sentiment === 'BULLISH'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : art.sentiment === 'BEARISH'
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              {catCode(art.category)}
            </span>
            <span className="text-[11px] font-medium text-zinc-100 max-w-[260px] truncate">
              {art.title}
            </span>
            <span className="text-[10px] font-mono text-zinc-500 tabular-nums">
              {formatAgeShort(art.publishedAt)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};

export const NewsMarketPulseBar: React.FC<{
  articles: MarketArticle[];
  onFilterByTicker: (ticker: string) => void;
  onSelectCategory: (cat: MarketArticle['category']) => void;
  onAnalyzeTicker?: (ticker: string) => void;
  isEn: boolean;
}> = ({ articles, onFilterByTicker, onSelectCategory, onAnalyzeTicker, isEn }) => {
  const pulse = useMemo(() => {
    let bull = 0;
    let bear = 0;
    let neutral = 0;
    const catCounts: Record<string, number> = {
      ekonomi: 0,
      saham_idx: 0,
      saham_us: 0,
      kripto: 0,
      komoditas_forex: 0,
    };
    const tickerStats = new Map<string, { ticker: string; count: number; bull: number; bear: number }>();

    for (const a of articles) {
      if (a.sentiment === 'BULLISH') bull += 1;
      else if (a.sentiment === 'BEARISH') bear += 1;
      else neutral += 1;

      if (catCounts[a.category] !== undefined) {
        catCounts[a.category] += 1;
      }

      for (const raw of a.relatedTickers || []) {
        const tk = raw.trim().toUpperCase();
        if (!tk) continue;
        const cur = tickerStats.get(tk) || { ticker: tk, count: 0, bull: 0, bear: 0 };
        cur.count += 1;
        if (a.sentiment === 'BULLISH') cur.bull += 1;
        if (a.sentiment === 'BEARISH') cur.bear += 1;
        tickerStats.set(tk, cur);
      }
    }

    const total = Math.max(1, articles.length);
    const netIndex = Math.round(((bull - bear) / total) * 100);
    const topTickers = Array.from(tickerStats.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      bull,
      bear,
      neutral,
      total: articles.length,
      bullPct: Math.round((bull / total) * 100),
      bearPct: Math.round((bear / total) * 100),
      neutralPct: Math.max(0, 100 - Math.round((bull / total) * 100) - Math.round((bear / total) * 100)),
      netIndex,
      catCounts,
      topTickers,
    };
  }, [articles]);

  if (articles.length === 0) return null;

  const gaugePct = Math.max(0, Math.min(100, (pulse.netIndex + 100) / 2));
  const regimeLabel =
    pulse.netIndex >= 20
      ? isEn
        ? 'RISK-ON'
        : 'OPTIMIS'
      : pulse.netIndex <= -20
        ? isEn
          ? 'RISK-OFF'
          : 'WASPADA'
        : isEn
          ? 'BALANCED'
          : 'BERIMBANG';

  const catLabels: Array<{ id: MarketArticle['category']; code: string; label: string }> = [
    { id: 'ekonomi', code: 'MAC', label: isEn ? 'Macro' : 'Makro' },
    { id: 'saham_idx', code: 'IDX', label: 'IDX' },
    { id: 'saham_us', code: 'US', label: 'US' },
    { id: 'kripto', code: 'CRY', label: 'Crypto' },
    { id: 'komoditas_forex', code: 'COM', label: 'FX/Com' },
  ];

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-3">
      {/* Real-Time Sentiment Index */}
      <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            {isEn ? 'News Sentiment Index' : 'Indeks Sentimen Berita'}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
              pulse.netIndex >= 20
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : pulse.netIndex <= -20
                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                  : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300'
            }`}
          >
            {regimeLabel}
          </span>
        </div>

        <div className="flex items-baseline justify-between font-mono tabular-nums">
          <span
            className={`text-2xl font-bold ${
              pulse.netIndex > 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : pulse.netIndex < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-700 dark:text-zinc-200'
            }`}
          >
            {pulse.netIndex > 0 ? `+${pulse.netIndex}` : pulse.netIndex}
          </span>
          <span className="text-[10px] text-slate-400">/ ±100 ({pulse.total} {isEn ? 'items' : 'berita'})</span>
        </div>

        <div className="space-y-1">
          <div className="relative h-2 rounded-full overflow-hidden flex bg-slate-200 dark:bg-zinc-800">
            <div className="h-full bg-rose-500" style={{ width: `${pulse.bearPct}%` }} />
            <div className="h-full bg-slate-400/50 dark:bg-zinc-600" style={{ width: `${pulse.neutralPct}%` }} />
            <div className="h-full bg-emerald-500" style={{ width: `${pulse.bullPct}%` }} />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-slate-900 dark:bg-white"
              style={{ left: `${gaugePct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
            <span className="text-rose-600 dark:text-rose-400">Bear {pulse.bear}</span>
            <span className="text-slate-500 dark:text-zinc-400">Neutral {pulse.neutral}</span>
            <span className="text-emerald-600 dark:text-emerald-400">Bull {pulse.bull}</span>
          </div>
        </div>
      </div>

      {/* Category Velocity */}
      <div className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3.5 space-y-2.5">
        <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
          {isEn ? 'Desk Velocity' : 'Aktivitas Meja Berita'}
        </div>
        <div className="space-y-1.5">
          {catLabels.map((c) => {
            const cnt = pulse.catCounts[c.id] || 0;
            const pct = Math.min(100, Math.round((cnt / Math.max(1, pulse.total)) * 100));
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectCategory(c.id)}
                className="w-full flex items-center gap-2 text-[11px] hover:bg-slate-50 dark:hover:bg-zinc-900 rounded px-1 py-0.5 cursor-pointer"
              >
                <span className="font-mono font-bold text-slate-500 dark:text-zinc-400 w-8 text-left">{c.code}</span>
                <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                  <div className="h-full bg-emerald-500/80 rounded-full" style={{ width: `${pct}%` }} />
                </div>
                <span className="font-mono tabular-nums text-slate-700 dark:text-zinc-200 w-6 text-right">{cnt}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Trending Tickers Heatmap */}
      <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            {isEn ? 'Trending Tickers Heatmap' : 'Heatmap Ticker Terpanas'}
          </span>
          <span className="text-[10px] text-slate-400">
            {isEn ? 'Click to filter' : 'Klik untuk saring'}
          </span>
        </div>
        {pulse.topTickers.length === 0 ? (
          <div className="text-xs text-slate-400 py-4">{isEn ? 'No ticker tags yet.' : 'Belum ada ticker terdeteksi.'}</div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {pulse.topTickers.map((t) => {
              const net = t.bull - t.bear;
              const tone =
                net > 0
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : net < 0
                    ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                    : 'border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-slate-700 dark:text-zinc-200';
              return (
                <div key={t.ticker} className={`inline-flex items-center rounded-md border text-[11px] font-mono overflow-hidden ${tone}`}>
                  <button
                    type="button"
                    onClick={() => onFilterByTicker(t.ticker)}
                    className="px-2 py-1 font-bold hover:opacity-80 cursor-pointer flex items-center gap-1"
                  >
                    <span>{t.ticker}</span>
                    <span className="text-[9px] opacity-75">×{t.count}</span>
                  </button>
                  {onAnalyzeTicker && (
                    <button
                      type="button"
                      onClick={() => onAnalyzeTicker(t.ticker)}
                      title={isEn ? `Analyze ${t.ticker}` : `Analisa ${t.ticker}`}
                      className="px-1 py-1 border-l border-current/20 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

export const BloombergTerminalTable: React.FC<{
  articles: MarketArticle[];
  savedIds: Set<string>;
  watchlistKeywords: string[];
  onOpenArticle: (art: MarketArticle) => void;
  onToggleSave: (art: MarketArticle, e: React.MouseEvent) => void;
  onAnalyzeTicker?: (ticker: string) => void;
  isEn: boolean;
}> = ({
  articles,
  savedIds,
  watchlistKeywords,
  onOpenArticle,
  onToggleSave,
  onAnalyzeTicker,
  isEn,
}) => {
  return (
    <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-950 text-zinc-400 text-[10px] font-mono uppercase tracking-wider">
            <tr>
              <th className="px-3 py-2 text-left w-14">{isEn ? 'Age' : 'Usia'}</th>
              <th className="px-2 py-2 text-left w-12">Desk</th>
              <th className="px-2 py-2 text-left w-16">Tone</th>
              <th className="px-3 py-2 text-left">{isEn ? 'Headline' : 'Judul Berita'}</th>
              <th className="px-3 py-2 text-left hidden md:table-cell">{isEn ? 'Tickers' : 'Aset'}</th>
              <th className="px-3 py-2 text-left hidden sm:table-cell">{isEn ? 'Source' : 'Sumber'}</th>
              <th className="px-3 py-2 text-right w-10" aria-label="Save">★</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
            {articles.map((art) => {
              const isAlert = articleMatchesWatchlist(art, watchlistKeywords);
              const isSaved = savedIds.has(art.id);
              return (
                <tr
                  key={art.id}
                  onClick={() => onOpenArticle(art)}
                  className={`cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-zinc-900/70 ${
                    isAlert ? 'bg-amber-50/70 dark:bg-amber-950/20' : ''
                  }`}
                >
                  <td className="px-3 py-2 font-mono tabular-nums text-[11px] text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                    {formatAgeShort(art.publishedAt)}
                  </td>
                  <td className="px-2 py-2 whitespace-nowrap">
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 font-mono text-[10px] font-bold text-slate-700 dark:text-zinc-200">
                      {catCode(art.category)}
                    </span>
                  </td>
                  <td className="px-2 py-2 whitespace-nowrap">
                    {art.sentiment === 'BULLISH' ? (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        <TrendingUp className="w-3 h-3" /> BULL
                      </span>
                    ) : art.sentiment === 'BEARISH' ? (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-mono font-bold text-rose-600 dark:text-rose-400">
                        <TrendingDown className="w-3 h-3" /> BEAR
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono text-slate-400">NEUT</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {isAlert && (
                        <span className="px-1 py-0.2 rounded bg-amber-500 text-slate-950 text-[9px] font-mono font-bold shrink-0">
                          ALERT
                        </span>
                      )}
                      <span className="font-semibold text-slate-900 dark:text-zinc-100 line-clamp-1">
                        {art.title}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-2 hidden md:table-cell whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center gap-1">
                      {art.relatedTickers.slice(0, 2).map((tk) => (
                        <button
                          key={tk}
                          type="button"
                          onClick={() => onAnalyzeTicker?.(tk)}
                          className="px-1.5 py-0.5 rounded border border-emerald-500/30 text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 cursor-pointer"
                        >
                          {tk}
                        </button>
                      ))}
                    </div>
                  </td>
                  <td className="px-3 py-2 hidden sm:table-cell text-[11px] text-slate-500 dark:text-zinc-400 truncate max-w-[140px]">
                    {art.source}
                  </td>
                  <td className="px-3 py-2 text-right" onClick={(e) => onToggleSave(art, e)}>
                    <Bookmark
                      className={`w-3.5 h-3.5 inline-block cursor-pointer ${
                        isSaved ? 'fill-emerald-500 text-emerald-500' : 'text-slate-300 hover:text-slate-700 dark:text-zinc-600'
                      }`}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};

export const ArticleExecutiveBrief: React.FC<{
  article: MarketArticle;
  paragraphs: string[];
  isSpeaking: boolean;
  onToggleSpeak: () => void;
  isEn: boolean;
}> = ({ article, paragraphs, isSpeaking, onToggleSpeak, isEn }) => {
  const takeaways = useMemo(() => {
    const joined = paragraphs.length > 0 ? paragraphs.join(' ') : article.contentPreview || article.summary;
    const sentences = joined
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 38 && s.length <= 240);
    if (sentences.length > 0) return sentences.slice(0, 3);
    return [article.summary].filter(Boolean);
  }, [article, paragraphs]);

  const sentimentColor =
    article.sentiment === 'BULLISH'
      ? 'border-emerald-500/30 bg-emerald-500/5'
      : article.sentiment === 'BEARISH'
        ? 'border-rose-500/30 bg-rose-500/5'
        : 'border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/60';

  return (
    <div className={`rounded-xl border p-4 space-y-2.5 ${sentimentColor}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-200">
          <Zap className="w-3.5 h-3.5 text-emerald-500" />
          <span>{isEn ? 'Executive Brief' : 'Ringkasan Eksekutif'}</span>
          <span
            className={`px-1.5 py-0.5 rounded text-[9px] ${
              article.sentiment === 'BULLISH'
                ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                : article.sentiment === 'BEARISH'
                  ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                  : 'bg-slate-200 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300'
            }`}
          >
            {article.sentiment}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleSpeak}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
            isSpeaking
              ? 'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300'
              : 'border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-slate-700 dark:text-zinc-200 hover:border-emerald-500'
          }`}
        >
          {isSpeaking ? <Square className="w-3 h-3 fill-current" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
          <span>{isSpeaking ? (isEn ? 'Stop Audio' : 'Hentikan Audio') : isEn ? 'Read Aloud' : 'Bacakan Berita'}</span>
        </button>
      </div>

      <ul className="space-y-1.5 text-xs text-slate-700 dark:text-zinc-200 leading-relaxed list-disc pl-4">
        {takeaways.map((pt, i) => (
          <li key={i}>{pt}</li>
        ))}
      </ul>
    </div>
  );
};
