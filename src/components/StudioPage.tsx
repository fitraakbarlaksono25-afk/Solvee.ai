import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Sparkles, Clapperboard, Check, Copy, ExternalLink, Film, Github, Instagram, Video } from 'lucide-react';
import { GITHUB_REFERENCE_ASSETS } from '../data/studioPresets';
import { getCurrentUserAuthHeaders } from '../lib/firebase';
import type { GitHubRefAsset, StudioCapabilities } from '../types/studio';
import { ErrorBoundary } from './ErrorBoundary';

const CartoonShortStudio = lazy(() =>
  import('./CartoonShortStudio').then((m) => ({ default: m.CartoonShortStudio })),
);
const InfluencerVideoStudio = lazy(() =>
  import('./InfluencerVideoStudio').then((m) => ({ default: m.InfluencerVideoStudio })),
);
const InstagramPostStudio = lazy(() =>
  import('./InstagramPostStudio').then((m) => ({ default: m.InstagramPostStudio })),
);
const OpuscarStudio = lazy(() =>
  import('./OpuscarStudio').then((m) => ({ default: m.OpuscarStudio })),
);

const STUDIO_TAB_FALLBACK = (
  <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-8 space-y-3 animate-pulse">
    <div className="h-5 w-48 rounded bg-slate-200 dark:bg-zinc-800" />
    <div className="h-4 w-80 max-w-full rounded bg-slate-100 dark:bg-zinc-900" />
    <div className="h-40 rounded-lg bg-slate-100 dark:bg-zinc-900" />
  </div>
);

type StudioTab = 'cartoon' | 'opuscar' | 'instagram' | 'influencer' | 'github';

const CATEGORY_LABELS: Record<'all' | GitHubRefAsset['category'], string> = {
  all: 'Semua',
  animation: 'Animasi & Video',
  captions: 'Caption Per Kata',
  isometric: 'Objek Isometric',
  fonts: 'Font Editorial',
  audio: 'Audio & STT',
};

export function StudioPage() {
  const [activeTab, setActiveTab] = useState<StudioTab>('cartoon');
  const [capabilities, setCapabilities] = useState<StudioCapabilities | null>(null);
  const [incomingScript, setIncomingScript] = useState<string | null>(null);
  const [ghFilter, setGhFilter] = useState<'all' | GitHubRefAsset['category']>('all');
  const [ghSearch, setGhSearch] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const authHeaders = await getCurrentUserAuthHeaders();
        const r = await fetch('/api/studio/capabilities', {
          headers: authHeaders,
        });
        const data = r.ok ? await r.json() : null;
        if (mounted && data) setCapabilities(data as StudioCapabilities);
      } catch {
        // ignore transient error
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const filteredAssets = useMemo(() => {
    const q = ghSearch.trim().toLowerCase();
    return GITHUB_REFERENCE_ASSETS.filter((item) => {
      if (ghFilter !== 'all' && item.category !== ghFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.repo.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.usedInStudio.toLowerCase().includes(q)
      );
    });
  }, [ghFilter, ghSearch]);

  const handleCopySnippet = (id: string, snippet: string) => {
    navigator.clipboard?.writeText(snippet).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="max-w-[1440px] mx-auto space-y-6">
      {/* Header */}
      <header className="space-y-4 border-b border-slate-200 dark:border-zinc-800 pb-5">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs text-slate-500 dark:text-zinc-400">
            <span>Solvee Studio</span>
            <span aria-hidden="true" className="mx-2">·</span>
            <span>Video Vertikal 9:16</span>
            <span aria-hidden="true" className="mx-2">·</span>
            <span>Tanpa Watermark</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
            Buat Video Animasi AI dalam Hitungan Detik
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
            Tulis satu kalimat ide atau unggah foto—naskah, ilustrasi gerak, suara narator Indonesia, subtitle karaoke, dan musik latar langsung tersusun otomatis di browser.
          </p>
        </div>

        {/* Segmented Mode Tabs on dedicated row so headline & description stay full-width */}
        <div
          role="tablist"
          aria-label="Mode Studio"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 overflow-x-auto max-w-full"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cartoon'}
            onClick={() => setActiveTab('cartoon')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'cartoon'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Kartun Animasi 3D
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'opuscar'}
            onClick={() => setActiveTab('opuscar')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'opuscar'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            <Clapperboard className="w-3.5 h-3.5" />
            Lemo-Opuscar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'instagram'}
            onClick={() => setActiveTab('instagram')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'instagram'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            <Instagram className="w-3.5 h-3.5" />
            Postingan Instagram
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'influencer'}
            onClick={() => setActiveTab('influencer')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'influencer'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            Video Influencer
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'github'}
            onClick={() => setActiveTab('github')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'github'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            <Github className="w-3.5 h-3.5" />
            Referensi GitHub
          </button>
        </div>
      </header>

      {/* Active Workspace */}
      <ErrorBoundary key={activeTab} compact title="Kendala pada Tab Studio Ini">
        <Suspense fallback={STUDIO_TAB_FALLBACK}>
          {activeTab === 'cartoon' && <CartoonShortStudio />}

          {activeTab === 'opuscar' && (
            <OpuscarStudio
              capabilities={capabilities}
              incomingScript={incomingScript}
              onConsumeIncomingScript={() => setIncomingScript(null)}
            />
          )}

          {activeTab === 'instagram' && <InstagramPostStudio />}

          {activeTab === 'influencer' && (
            <InfluencerVideoStudio
              onSendScriptToExplainer={(script) => {
                setIncomingScript(script);
                setActiveTab('opuscar');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}
        </Suspense>
      </ErrorBoundary>

      {activeTab === 'github' && (
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-zinc-900 self-start">
              {(Object.keys(CATEGORY_LABELS) as Array<'all' | GitHubRefAsset['category']>).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setGhFilter(cat)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    ghFilter === cat
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
            <input
              type="search"
              value={ghSearch}
              onChange={(e) => setGhSearch(e.target.value)}
              placeholder="Cari repositori, font, atau pola..."
              className="w-full sm:w-64 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs text-slate-900 dark:text-zinc-100"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAssets.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 flex flex-col gap-3"
              >
                <div className="space-y-1">
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono">
                    {CATEGORY_LABELS[item.category]} · {item.license}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">{item.name}</h3>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-500 hover:text-emerald-600 dark:text-zinc-400 dark:hover:text-emerald-400"
                      aria-label={`Buka ${item.repo} di GitHub`}
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                  <div className="text-xs font-mono text-emerald-700 dark:text-emerald-400 truncate">
                    {item.repo}
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">{item.summary}</p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  <strong className="text-slate-700 dark:text-zinc-200">Dipakai di studio:</strong> {item.usedInStudio}
                </p>

                <div className="mt-auto pt-2">
                  <div className="rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-2.5 flex items-start justify-between gap-2">
                    <code className="text-[11px] font-mono text-slate-700 dark:text-zinc-300 whitespace-pre-wrap break-all leading-snug">
                      {item.snippet}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopySnippet(item.id, item.snippet)}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 shrink-0 cursor-pointer"
                      aria-label="Salin cuplikan kode"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 p-4 flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-zinc-400">
            <Film className="w-4 h-4 text-slate-700 dark:text-zinc-300 shrink-0" />
            <span>
              Semua pola font, garis animasi, subtitle kata-per-kata, dan komposisi objek isometrik pada Studio ini langsung diadaptasi dari repositori terbuka di atas sehingga berjalan ringan di browser tanpa instalasi tambahan.
            </span>
          </div>
        </section>
      )}
    </div>
  );
}
