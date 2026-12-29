import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Heart,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Plus,
  Send,
  Shuffle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  IG_THEMES,
  INDONESIAN_TREND_PRESETS,
  createDefaultIgPost,
  type IndonesianTrendPreset,
} from '../data/instagramPresets';
import type {
  IgAspectRatio,
  IgBackdropStyle,
  IgGeneratedPost,
  IgMemeLayout,
  IgPostFormat,
  IgSlideItem,
  IgToneStyle,
  IgVisualTheme,
} from '../types/instagram';
import { getIgDimensions, renderInstagramSlideFrame } from '../utils/instagramRenderer';
import { getCurrentUserAuthHeaders } from '../lib/firebase';
import { readJsonSafe } from '../utils/safeFetchJson';

const FORMAT_OPTIONS: Array<{ id: 'auto' | IgPostFormat; label: string }> = [
  { id: 'auto', label: 'Otomatis (Tren)' },
  { id: 'meme', label: 'Meme Viral' },
  { id: 'slide', label: 'Carousel Slide' },
  { id: 'infographic', label: 'Infografik Data' },
  { id: 'quote', label: 'Quote Editorial' },
  { id: 'breaking', label: 'Breaking / Radar RI' },
];

const MEME_LAYOUT_OPTIONS: Array<{ id: 'auto' | IgMemeLayout; label: string }> = [
  { id: 'auto', label: 'Pilihan AI' },
  { id: 'chat-wa', label: 'Parodi Chat WA' },
  { id: 'tweet-hottake', label: 'Hot Take X / Threads' },
  { id: 'tier-list', label: 'Tier List S/A/B/F' },
  { id: 'expectation-reality', label: 'Niat vs Realita' },
  { id: 'trader-notes', label: 'Catatan Notes' },
  { id: 'chart-panic', label: 'Chart Panik' },
  { id: 'verdict-stamp', label: 'Stempel Putusan' },
];

const TONE_OPTIONS: Array<{ id: IgToneStyle; label: string }> = [
  { id: 'tongkrongan', label: 'Tongkrongan Santai' },
  { id: 'komedi-genz', label: 'Humor Gen-Z (X/TikTok)' },
  { id: 'scbd-analis', label: 'Analis Muda SCBD' },
  { id: 'karyawan-umr', label: 'Curhat Gaji & UMR' },
  { id: 'breaking-news', label: 'Berita Pasar Kilat' },
];

const BACKDROP_OPTIONS: Array<{ id: IgBackdropStyle; label: string }> = [
  { id: 'grid', label: 'Kotak' },
  { id: 'dots', label: 'Bintik' },
  { id: 'diagonal', label: 'Diagonal' },
  { id: 'corners', label: 'Sudut' },
  { id: 'clean', label: 'Polos' },
];

const SLIDE_ROLE_OPTIONS: Array<{ id: IgSlideItem['role']; label: string }> = [
  { id: 'cover', label: 'Cover Hook' },
  { id: 'content', label: 'Poin Edukasi' },
  { id: 'comparison', label: 'Perbandingan' },
  { id: 'stat', label: 'Data / Chart' },
  { id: 'quote', label: 'Quote Card' },
  { id: 'breaking', label: 'Breaking Card' },
  { id: 'meme', label: 'Meme' },
  { id: 'cta', label: 'Penutup CTA' },
];

export function InstagramPostStudio() {
  const [post, setPost] = useState<IgGeneratedPost>(() => createDefaultIgPost());
  const [activeSlideIdx, setActiveSlideIdx] = useState<number>(0);

  const [formatPref, setFormatPref] = useState<'auto' | IgPostFormat>('auto');
  const [tonePref, setTonePref] = useState<IgToneStyle>('tongkrongan');
  const [memeLayoutPref, setMemeLayoutPref] = useState<'auto' | IgMemeLayout>('auto');
  const [slideCountPref, setSlideCountPref] = useState<number>(5);
  const [customTopic, setCustomTopic] = useState<string>('');
  const [useLiveTrends, setUseLiveTrends] = useState<boolean>(true);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isExportingAll, setIsExportingAll] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<'caption' | 'comment' | 'tags' | null>(null);
  const [notice, setNotice] = useState<{ tone: 'emerald' | 'amber' | 'rose'; text: string } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dims = useMemo(() => getIgDimensions(post.aspect), [post.aspect]);
  const safeSlideIdx = Math.min(activeSlideIdx, Math.max(0, post.slides.length - 1));
  const activeSlide = post.slides[safeSlideIdx] || post.slides[0];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderInstagramSlideFrame(ctx, post, safeSlideIdx, dims.w, dims.h);
  }, [post, safeSlideIdx, dims]);

  const handleGenerateOneClick = async (topicOverride?: string, formatOverride?: 'auto' | IgPostFormat) => {
    if (isGenerating) return;
    setIsGenerating(true);
    setNotice(null);
    const chosenFormat = formatOverride ?? formatPref;
    const chosenTopic = (topicOverride !== undefined ? topicOverride : customTopic).trim();
    try {
      const authHeaders = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/studio/ig-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          format: chosenFormat,
          topic: chosenTopic,
          handle: post.handle,
          theme: 'auto',
          backdrop: post.backdrop || 'auto',
          tone: tonePref,
          memeLayout: memeLayoutPref,
          slideCount: slideCountPref,
          useLiveTrends,
        }),
      });
      const data = await readJsonSafe<Record<string, any>>(res, 'Gagal membuat draf postingan Instagram.');
      if (!res.ok) {
        throw new Error(data?.error || 'Gagal membuat draf postingan Instagram.');
      }

      const nextPost: IgGeneratedPost = {
        id: data.id || `ig-${Date.now()}`,
        format: data.format || 'slide',
        aspect: post.aspect,
        theme: data.theme || 'editorial-cream',
        backdrop: data.backdrop || 'grid',
        tone: data.tone || tonePref,
        handle: data.handle || post.handle,
        trendTopic: data.trendTopic || 'Tren Indonesia',
        trendHookReason: data.trendHookReason || '',
        bestPostTime: data.bestPostTime || '19:30 WIB',
        slides: Array.isArray(data.slides) ? data.slides : [],
        caption: data.caption || '',
        hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
        firstComment: data.firstComment || '',
        engine: data.engine || 'AI',
        groundingSources: Array.isArray(data.groundingSources) ? data.groundingSources : [],
      };
      setPost(nextPost);
      setActiveSlideIdx(0);
      setNotice({
        tone: 'emerald',
        text: `Postingan ${nextPost.format.toUpperCase()} (${nextPost.slides.length} slide · ${IG_THEMES[nextPost.theme]?.label || nextPost.theme}) siap diunduh.`,
      });
    } catch (err) {
      setNotice({
        tone: 'rose',
        text: err instanceof Error ? err.message : 'Gagal membuat konten Instagram.',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleLoadTrendPreset = (preset: IndonesianTrendPreset) => {
    const built = preset.buildPost(post.handle || '@solvee.id');
    setCustomTopic(preset.topic);
    setFormatPref(preset.format);
    setTonePref(preset.tone);
    if (preset.memeLayout) setMemeLayoutPref(preset.memeLayout);
    setPost({ ...built, aspect: post.aspect });
    setActiveSlideIdx(0);
    setNotice({
      tone: 'emerald',
      text: `Preset tren "${preset.label}" langsung dimuat ke kanvas. Anda bisa edit teks atau klik Generate Otomatis untuk variasi AI baru.`,
    });
  };

  const handleShuffleVisualStyle = () => {
    const themeKeys = Object.keys(IG_THEMES) as IgVisualTheme[];
    const backdropKeys = BACKDROP_OPTIONS.map((b) => b.id);
    const otherThemes = themeKeys.filter((k) => k !== post.theme);
    const nextTheme = otherThemes[Math.floor(Math.random() * otherThemes.length)] || themeKeys[0];
    const nextBackdrop = backdropKeys[Math.floor(Math.random() * backdropKeys.length)] || 'grid';
    setPost((prev) => ({
      ...prev,
      theme: nextTheme,
      backdrop: nextBackdrop,
    }));
  };

  const handleDownloadSlide = (idx: number) => {
    const off = document.createElement('canvas');
    off.width = dims.w;
    off.height = dims.h;
    const octx = off.getContext('2d');
    if (!octx) return;
    renderInstagramSlideFrame(octx, post, idx, dims.w, dims.h);
    const url = off.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `ig-${post.format}-slide-${idx + 1}.png`;
    a.click();
  };

  const handleDownloadAllSlides = async () => {
    if (isExportingAll) return;
    setIsExportingAll(true);
    try {
      for (let i = 0; i < post.slides.length; i += 1) {
        handleDownloadSlide(i);
        // eslint-disable-next-line no-await-in-loop
        await new Promise((r) => setTimeout(r, 240));
      }
    } finally {
      setIsExportingAll(false);
    }
  };

  const handleCopy = (kind: 'caption' | 'comment' | 'tags') => {
    const fullTags = post.hashtags.join(' ');
    const text =
      kind === 'caption'
        ? `${post.caption}\n\n${fullTags}`.trim()
        : kind === 'comment'
          ? post.firstComment
          : fullTags;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(kind);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const updateActiveSlide = (patch: Partial<IgSlideItem>) => {
    if (!activeSlide) return;
    setPost((prev) => ({
      ...prev,
      slides: prev.slides.map((s, idx) => (idx === safeSlideIdx ? { ...s, ...patch } : s)),
    }));
  };

  const handleAddSlide = () => {
    if (post.slides.length >= 10) return;
    const newSlide: IgSlideItem = {
      id: `sl-custom-${Date.now()}`,
      role: 'content',
      kicker: `POIN #${post.slides.length + 1}`,
      headline: 'Tambahkan judul poin yang singkat & padat',
      highlightWord: 'singkat & padat',
      body: 'Lengkapi penjelasan praktis atau contoh kondisi pasar Indonesia di sini.',
      bullets: ['Poin penting pertama', 'Poin penting kedua'],
      softSellFooter: `Simpan & bagikan · ${post.handle || '@solvee.id'}`,
    };
    const nextSlides = [...post.slides, newSlide];
    setPost((prev) => ({
      ...prev,
      format: nextSlides.length > 1 ? 'slide' : prev.format,
      slides: nextSlides,
    }));
    setActiveSlideIdx(nextSlides.length - 1);
  };

  const handleDuplicateSlide = () => {
    if (!activeSlide || post.slides.length >= 10) return;
    const copy: IgSlideItem = {
      ...activeSlide,
      id: `sl-dup-${Date.now()}`,
      bullets: activeSlide.bullets ? [...activeSlide.bullets] : undefined,
      leftPoints: activeSlide.leftPoints ? [...activeSlide.leftPoints] : undefined,
      rightPoints: activeSlide.rightPoints ? [...activeSlide.rightPoints] : undefined,
      chartSeries: activeSlide.chartSeries ? activeSlide.chartSeries.map((c) => ({ ...c })) : undefined,
    };
    const nextSlides = [
      ...post.slides.slice(0, safeSlideIdx + 1),
      copy,
      ...post.slides.slice(safeSlideIdx + 1),
    ];
    setPost((prev) => ({
      ...prev,
      format: nextSlides.length > 1 ? 'slide' : prev.format,
      slides: nextSlides,
    }));
    setActiveSlideIdx(safeSlideIdx + 1);
  };

  const handleRemoveSlide = () => {
    if (post.slides.length <= 1) return;
    const nextSlides = post.slides.filter((_, idx) => idx !== safeSlideIdx);
    setPost((prev) => ({ ...prev, slides: nextSlides }));
    setActiveSlideIdx(Math.max(0, Math.min(safeSlideIdx, nextSlides.length - 1)));
  };

  const chartSeriesText = useMemo(
    () => (activeSlide?.chartSeries || []).map((c) => `${c.label}: ${c.value}`).join('\n'),
    [activeSlide?.chartSeries],
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left Column: Instagram Feed Preview Mockup */}
      <div className="xl:col-span-5 xl:sticky xl:top-6 space-y-4">
        <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-zinc-800">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-slate-900 dark:bg-emerald-600 text-white flex items-center justify-center text-xs font-bold">
                {(post.handle || 'IG').replace('@', '').slice(0, 2).toUpperCase()}
              </div>
              <div className="leading-tight">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">{post.handle}</div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                  {post.format.toUpperCase()} · {post.aspect} · {IG_THEMES[post.theme]?.label}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleShuffleVisualStyle}
              title="Acak Tema & Pola Latar"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-zinc-700 text-[11px] font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap"
            >
              <Shuffle className="w-3 h-3" />
              Acak Gaya
            </button>
          </div>

          <div className="relative bg-slate-100 dark:bg-zinc-900 flex items-center justify-center">
            <canvas
              ref={canvasRef}
              width={dims.w}
              height={dims.h}
              className="w-full max-w-[440px] h-auto block"
            />
            {post.slides.length > 1 && (
              <>
                <button
                  type="button"
                  disabled={safeSlideIdx === 0}
                  onClick={() => setActiveSlideIdx((i) => Math.max(0, i - 1))}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center disabled:opacity-30 cursor-pointer hover:bg-black/80"
                  aria-label="Slide sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={safeSlideIdx >= post.slides.length - 1}
                  onClick={() => setActiveSlideIdx((i) => Math.min(post.slides.length - 1, i + 1))}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center disabled:opacity-30 cursor-pointer hover:bg-black/80"
                  aria-label="Slide berikutnya"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          <div className="px-4 py-3 space-y-2.5 border-t border-slate-100 dark:border-zinc-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 text-slate-700 dark:text-zinc-300">
                <Heart className="w-4 h-4" />
                <MessageCircle className="w-4 h-4" />
                <Send className="w-4 h-4" />
              </div>
              {post.slides.length > 1 && (
                <div className="flex items-center gap-1">
                  {post.slides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setActiveSlideIdx(idx)}
                      aria-label={`Pilih slide ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        idx === safeSlideIdx
                          ? 'w-4 bg-emerald-600'
                          : 'w-1.5 bg-slate-300 dark:bg-zinc-700'
                      }`}
                    />
                  ))}
                </div>
              )}
              <Bookmark className="w-4 h-4 text-slate-700 dark:text-zinc-300" />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleDownloadSlide(safeSlideIdx)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh Slide {post.slides.length > 1 ? `#${safeSlideIdx + 1}` : 'PNG'}
              </button>
              {post.slides.length > 1 && (
                <button
                  type="button"
                  disabled={isExportingAll}
                  onClick={handleDownloadAllSlides}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-800 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap"
                >
                  {isExportingAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
                  Unduh Semua ({post.slides.length})
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Creative Generator + Trend Presets + Caption Kit + Full Slide Editor */}
      <div className="xl:col-span-7 space-y-5">
        {notice && (
          <div
            className={`rounded-lg border px-3.5 py-2.5 text-xs flex items-start justify-between gap-3 ${
              notice.tone === 'emerald'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
                : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
            }`}
          >
            <span>{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} className="cursor-pointer opacity-70 hover:opacity-100">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 1. Creative Indonesian Trend Generator */}
        <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Studio Kreatif Konten Instagram Indonesia
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                Racik meme WhatsApp/X/Tier List, quote card, tabloid breaking market RI, infografik, hingga carousel multi-slide lengkap dengan caption siap unggah.
              </p>
            </div>
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => void handleGenerateOneClick()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer shrink-0 whitespace-nowrap"
            >
              {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {isGenerating ? 'Meracik Konten Tren...' : 'Generate Konten AI'}
            </button>
          </div>

          {/* Preset Ide Tren Indonesia (1-Click Load to Canvas) */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">
              Ide Tren Indonesia Siap Pakai (Klik untuk langsung muat contoh ke kanvas):
            </div>
            <div className="flex flex-wrap gap-1.5">
              {INDONESIAN_TREND_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleLoadTrendPreset(preset)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 dark:bg-zinc-900 dark:hover:bg-emerald-950/40 dark:hover:border-emerald-700 text-[11px] font-medium text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Format Selector */}
          <div className="flex flex-wrap items-center gap-1.5">
            {FORMAT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFormatPref(opt.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                  formatPref === opt.id
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-zinc-950'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <label className="block text-[11px] font-medium text-slate-600 dark:text-zinc-400 mb-1">
                Topik / Sudut Cerita Khusus (kosongkan = tren otomatis)
              </label>
              <input
                type="text"
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                placeholder="Mis. Emas Antam rekor, e-IPO baru, atau gaji UMR vs FOMO..."
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs text-slate-900 dark:text-zinc-100"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium text-slate-600 dark:text-zinc-400 mb-1">
                Gaya Bahasa Indonesia
              </label>
              <select
                value={tonePref}
                onChange={(e) => setTonePref(e.target.value as IgToneStyle)}
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-2 text-xs text-slate-900 dark:text-zinc-100"
              >
                {TONE_OPTIONS.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium text-slate-600 dark:text-zinc-400 mb-1">
                Rasio & Handle
              </label>
              <div className="flex gap-1">
                {(['4:5', '1:1'] as IgAspectRatio[]).map((ar) => (
                  <button
                    key={ar}
                    type="button"
                    onClick={() => setPost((p) => ({ ...p, aspect: ar }))}
                    className={`px-2.5 py-2 rounded-lg border text-xs font-mono cursor-pointer shrink-0 ${
                      post.aspect === ar
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                        : 'border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300'
                    }`}
                  >
                    {ar}
                  </button>
                ))}
                <input
                  type="text"
                  value={post.handle}
                  onChange={(e) => setPost((p) => ({ ...p, handle: e.target.value }))}
                  aria-label="Handle akun Instagram"
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-2 text-xs text-slate-900 dark:text-zinc-100"
                />
              </div>
            </div>
          </div>

          {/* Conditional Format Sub-Controls (Meme Layout / Carousel Count) + Visual Themes + Backdrop */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-slate-100 dark:border-zinc-800/80 items-center">
            <div className="sm:col-span-5 flex flex-wrap items-center gap-2">
              {(formatPref === 'meme' || formatPref === 'auto') && (
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-zinc-400">
                  <span>Gaya Meme:</span>
                  <select
                    value={memeLayoutPref}
                    onChange={(e) => setMemeLayoutPref(e.target.value as 'auto' | IgMemeLayout)}
                    className="rounded-md border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-[11px] text-slate-900 dark:text-zinc-100"
                  >
                    {MEME_LAYOUT_OPTIONS.map((m) => (
                      <option key={m.id} value={m.id}>{m.label}</option>
                    ))}
                  </select>
                </label>
              )}
              {(formatPref === 'slide' || formatPref === 'auto') && (
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-zinc-400">
                  <span>Jumlah Slide:</span>
                  <select
                    value={slideCountPref}
                    onChange={(e) => setSlideCountPref(Number(e.target.value) || 5)}
                    className="rounded-md border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-[11px] font-mono text-slate-900 dark:text-zinc-100"
                  >
                    {[3, 4, 5, 6, 7].map((n) => (
                      <option key={n} value={n}>{n} Slide</option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            <div className="sm:col-span-7 flex flex-wrap items-center sm:justify-end gap-2">
              <div className="flex items-center gap-1">
                {BACKDROP_OPTIONS.map((bp) => (
                  <button
                    key={bp.id}
                    type="button"
                    onClick={() => setPost((p) => ({ ...p, backdrop: bp.id }))}
                    className={`px-2 py-1 rounded text-[10px] font-medium cursor-pointer ${
                      (post.backdrop || 'grid') === bp.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-600 dark:bg-zinc-900 dark:text-zinc-400'
                    }`}
                  >
                    {bp.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                {(Object.keys(IG_THEMES) as IgVisualTheme[]).map((tId) => {
                  const t = IG_THEMES[tId];
                  return (
                    <button
                      key={tId}
                      type="button"
                      title={t.label}
                      onClick={() => setPost((p) => ({ ...p, theme: tId }))}
                      className={`w-5 h-5 rounded-full border-2 cursor-pointer transition-transform ${
                        post.theme === tId ? 'border-emerald-500 scale-115' : 'border-slate-300 dark:border-zinc-700'
                      }`}
                      style={{ background: `linear-gradient(135deg, ${t.bg} 55%, ${t.accent} 55%)` }}
                      aria-label={t.label}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={useLiveTrends}
              onChange={(e) => setUseLiveTrends(e.target.checked)}
              className="accent-emerald-600"
            />
            Riset isu finansial Indonesia terhangat via pencarian real-time saat topik dikosongkan
          </label>
        </section>

        {/* 2. Ready-to-Upload Caption, Hashtags & First Comment */}
        <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-xs text-slate-500 dark:text-zinc-400">
                <span>Sudut Tren</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>Waktu Unggah Terbaik: {post.bestPostTime}</span>
              </div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                {post.trendTopic}
              </h3>
              {post.trendHookReason && (
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">{post.trendHookReason}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => handleCopy('caption')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-zinc-950 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedKey === 'caption' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey === 'caption' ? 'Tersalin' : 'Salin Caption + Hashtag'}
            </button>
          </div>

          <textarea
            rows={5}
            value={post.caption}
            onChange={(e) => setPost((p) => ({ ...p, caption: e.target.value }))}
            className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-2.5 text-xs text-slate-900 dark:text-zinc-100 leading-relaxed"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                <span>Hashtag Siap Tempel</span>
                <button
                  type="button"
                  onClick={() => handleCopy('tags')}
                  className="text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  {copiedKey === 'tags' ? 'Tersalin' : 'Salin Hashtag'}
                </button>
              </div>
              <textarea
                rows={2}
                value={post.hashtags.join(' ')}
                onChange={(e) =>
                  setPost((p) => ({
                    ...p,
                    hashtags: e.target.value
                      .split(/\s+/)
                      .map((w) => w.trim())
                      .filter(Boolean),
                  }))
                }
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-2.5 py-2 text-[11px] font-mono text-slate-700 dark:text-zinc-300"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                <span>Komentar Pertama (Pancing Diskusi + CTA)</span>
                <button
                  type="button"
                  onClick={() => handleCopy('comment')}
                  className="text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  {copiedKey === 'comment' ? 'Tersalin' : 'Salin Komentar'}
                </button>
              </div>
              <textarea
                rows={2}
                value={post.firstComment}
                onChange={(e) => setPost((p) => ({ ...p, firstComment: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-2.5 py-2 text-[11px] text-slate-700 dark:text-zinc-300"
              />
            </div>
          </div>

          {post.groundingSources && post.groundingSources.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-zinc-800/80 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-zinc-400">
              <span>Referensi tren:</span>
              {post.groundingSources.map((src, i) => (
                <a
                  key={`${src.url}-${i}`}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline truncate max-w-[220px]"
                >
                  {src.title || src.url}
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              ))}
            </div>
          )}
        </section>

        {/* 3. Complete Visual Slide & Card Tweaker */}
        {activeSlide && (
          <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Editor Visual {post.slides.length > 1 ? `Slide ${safeSlideIdx + 1}/${post.slides.length}` : ''}
              </h3>

              <div className="flex flex-wrap items-center gap-1.5">
                {post.slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveSlideIdx(idx)}
                    className={`px-2 py-1 rounded text-[11px] font-mono cursor-pointer ${
                      idx === safeSlideIdx
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-zinc-950'
                        : 'bg-slate-100 text-slate-600 dark:bg-zinc-900 dark:text-zinc-400'
                    }`}
                  >
                    {idx + 1}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleAddSlide}
                  disabled={post.slides.length >= 10}
                  title="Tambah Slide Baru"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-zinc-700 text-[11px] font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Tambah
                </button>
                <button
                  type="button"
                  onClick={handleDuplicateSlide}
                  disabled={post.slides.length >= 10}
                  title="Duplikat Slide Ini"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-zinc-700 text-[11px] font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 disabled:opacity-40 cursor-pointer"
                >
                  Duplikat
                </button>
                {post.slides.length > 1 && (
                  <button
                    type="button"
                    onClick={handleRemoveSlide}
                    title="Hapus Slide Ini"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-200 dark:border-rose-900/60 text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">Tipe Kartu / Role</label>
                <select
                  value={activeSlide.role}
                  onChange={(e) => {
                    const nextRole = e.target.value as IgSlideItem['role'];
                    updateActiveSlide({ role: nextRole });
                    if (post.slides.length === 1) {
                      setPost((p) => ({
                        ...p,
                        format:
                          nextRole === 'meme'
                            ? 'meme'
                            : nextRole === 'quote'
                              ? 'quote'
                              : nextRole === 'breaking'
                                ? 'breaking'
                                : nextRole === 'stat'
                                  ? 'infographic'
                                  : 'slide',
                      }));
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
                >
                  {SLIDE_ROLE_OPTIONS.map((r) => (
                    <option key={r.id} value={r.id}>{r.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">Kicker / Label Atas</label>
                <input
                  type="text"
                  value={activeSlide.kicker}
                  onChange={(e) => updateActiveSlide({ kicker: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">Kata Sorotan</label>
                <input
                  type="text"
                  value={activeSlide.highlightWord}
                  onChange={(e) => updateActiveSlide({ highlightWord: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
                />
              </div>
            </div>

            {(activeSlide.role === 'meme' || post.format === 'meme') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">Layout Meme</label>
                  <select
                    value={activeSlide.memeLayout || 'expectation-reality'}
                    onChange={(e) => updateActiveSlide({ memeLayout: e.target.value as IgMemeLayout })}
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
                  >
                    {MEME_LAYOUT_OPTIONS.filter((m) => m.id !== 'auto').map((m) => (
                      <option key={m.id} value={m.id}>{m.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">Stempel / Tag Opini</label>
                  <input
                    type="text"
                    value={activeSlide.memeStamp || ''}
                    onChange={(e) => updateActiveSlide({ memeStamp: e.target.value })}
                    placeholder="Mis. RAWAN PUCUK / AUTO DISIPLIN"
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">Headline / Kutipan Utama</label>
              <input
                type="text"
                value={activeSlide.headline}
                onChange={(e) => updateActiveSlide({ headline: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">Penjelasan / Isi Card</label>
              <textarea
                rows={2}
                value={activeSlide.body}
                onChange={(e) => updateActiveSlide({ body: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
              />
            </div>

            {/* Dynamic Context Fields for Stats / Quote / Comparison / Chat / Bullets */}
            {(activeSlide.role === 'stat' || activeSlide.role === 'breaking' || activeSlide.role === 'quote' || activeSlide.memeLayout === 'tweet-hottake') && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">Angka Sorotan (Stat)</label>
                  <input
                    type="text"
                    value={activeSlide.statValue || ''}
                    onChange={(e) => updateActiveSlide({ statValue: e.target.value })}
                    placeholder="Mis. 1 : 2.5"
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">Label Stat / Interaksi</label>
                  <input
                    type="text"
                    value={activeSlide.statLabel || ''}
                    onChange={(e) => updateActiveSlide({ statLabel: e.target.value })}
                    placeholder="Mis. RASIO MINIMAL"
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">Atribusi / Nama Penulis</label>
                  <input
                    type="text"
                    value={activeSlide.authorQuoteName || ''}
                    onChange={(e) => updateActiveSlide({ authorQuoteName: e.target.value })}
                    placeholder="Mis. Meja Riset"
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
                  />
                </div>
              </div>
            )}

            {(activeSlide.role === 'comparison' ||
              activeSlide.memeLayout === 'expectation-reality' ||
              activeSlide.memeLayout === 'chat-wa') && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={activeSlide.leftTitle || ''}
                    onChange={(e) => updateActiveSlide({ leftTitle: e.target.value })}
                    placeholder="Judul Kiri (cth. NIAT AWAL / TEMAN WA)"
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:text-zinc-100"
                  />
                  <textarea
                    rows={3}
                    value={(activeSlide.leftPoints || []).join('\n')}
                    onChange={(e) =>
                      updateActiveSlide({
                        leftPoints: e.target.value
                          .split('\n')
                          .map((l) => l.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="Isi poin kiri (1 baris = 1 poin/chat)"
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
                  />
                </div>
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={activeSlide.rightTitle || ''}
                    onChange={(e) => updateActiveSlide({ rightTitle: e.target.value })}
                    placeholder="Judul Kanan (cth. REALITA / TRADER WARAS)"
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:text-zinc-100"
                  />
                  <textarea
                    rows={3}
                    value={(activeSlide.rightPoints || []).join('\n')}
                    onChange={(e) =>
                      updateActiveSlide({
                        rightPoints: e.target.value
                          .split('\n')
                          .map((l) => l.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="Isi poin kanan (1 baris = 1 poin/balasan)"
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                  Daftar Poin / Tier List (1 baris per poin)
                </label>
                <textarea
                  rows={3}
                  value={(activeSlide.bullets || []).join('\n')}
                  onChange={(e) =>
                    updateActiveSlide({
                      bullets: e.target.value
                        .split('\n')
                        .map((b) => b.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="Contoh:&#10;S: Selalu hitung SL sebelum beli&#10;F: Ikut FOMO grup WA"
                  className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                  Data Grafik Batang (Format: Label: Angka per baris)
                </label>
                <textarea
                  rows={3}
                  value={chartSeriesText}
                  onChange={(e) => {
                    const parsedSeries = e.target.value
                      .split('\n')
                      .map((line) => {
                        const [labelPart, valPart] = line.split(':');
                        const lbl = (labelPart || '').trim();
                        const num = Number((valPart || '').trim());
                        if (!lbl || !Number.isFinite(num)) return null;
                        return { label: lbl, value: num };
                      })
                      .filter((x): x is { label: string; value: number } => Boolean(x));
                    updateActiveSlide({
                      chartSeries: parsedSeries.length > 0 ? parsedSeries : undefined,
                    });
                  }}
                  placeholder="Ekspansi: 88&#10;Arus Kas: 74&#10;Utang: 28"
                  className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-zinc-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">Footer Soft-Selling</label>
              <input
                type="text"
                value={activeSlide.softSellFooter}
                onChange={(e) => updateActiveSlide({ softSellFooter: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
              />
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
