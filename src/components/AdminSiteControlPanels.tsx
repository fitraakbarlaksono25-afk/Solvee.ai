import React from 'react';
import {
  Check,
  Globe,
  Layout,
  Loader2,
  Mail,
  Megaphone,
  Menu,
  Palette,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import type {
  AppSettingsData,
  SiteActionPage,
  SiteBannerTone,
  SiteDesignConfig,
  SiteFeaturesConfig,
  SiteLandingConfig,
} from '../types/trading';
import {
  clampSiteFontScale,
  CUSTOM_CSS_PRESETS,
  MAX_SITE_FONT_SCALE,
  MIN_SITE_FONT_SCALE,
  MOBILE_NAV_OPTIONS,
  parseMobileNavSlots,
  resolveSiteContact,
  resolveSiteDesign,
  resolveSiteFeatures,
  resolveSiteLanding,
  resolveSiteNav,
  resolveSiteSeo,
  SIDEBAR_NAV_CATALOG,
  SITE_ACCENT_OPTIONS,
  SITE_FONT_SCALE_OPTIONS,
  SITE_SURFACE_OPTIONS,
} from '../utils/siteControl';

export type SiteControlTabId =
  | 'site_design'
  | 'site_hero'
  | 'site_nav'
  | 'site_landing'
  | 'site_contact'
  | 'site_seo'
  | 'site_features';

interface AdminSiteControlPanelsProps {
  activeTab: SiteControlTabId;
  draft: AppSettingsData;
  isDirty: boolean;
  isSaving: boolean;
  onChangeDraft: (next: AppSettingsData) => void;
  onSave: () => Promise<void>;
  onResetVisual: () => Promise<void>;
}

const inputCls =
  'w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30';

const ToggleRow: React.FC<{
  label: string;
  desc?: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}> = ({ label, desc, checked, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:border-emerald-500/40 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
  >
    <div className="min-w-0">
      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{label}</div>
      {desc && <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{desc}</div>}
    </div>
    {checked ? (
      <ToggleRight className="w-6 h-6 text-emerald-600 shrink-0" />
    ) : (
      <ToggleLeft className="w-6 h-6 text-slate-400 shrink-0" />
    )}
  </button>
);

export const AdminSiteControlPanels: React.FC<AdminSiteControlPanelsProps> = ({
  activeTab,
  draft,
  isDirty,
  isSaving,
  onChangeDraft,
  onSave,
  onResetVisual,
}) => {
  const seo = resolveSiteSeo(draft);
  const contact = resolveSiteContact(draft);
  const nav = resolveSiteNav(draft);
  const landing = resolveSiteLanding(draft);
  const features = resolveSiteFeatures(draft);
  const design = resolveSiteDesign(draft);

  const hiddenSet = new Set(
    (draft.hiddenNavCsv || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );

  const mobileSlots = parseMobileNavSlots(nav.mobileSlots);

  const toggleNavHidden = (navId: string, hide: boolean) => {
    const next = new Set(hiddenSet);
    if (hide) next.add(navId);
    else next.delete(navId);
    onChangeDraft({ ...draft, hiddenNavCsv: Array.from(next).join(',') });
  };

  const setNavCustomLabel = (navId: string, label: string) => {
    const nextLabels = { ...(nav.navLabels || {}) };
    if (label.trim()) nextLabels[navId] = label.slice(0, 40);
    else delete nextLabels[navId];
    onChangeDraft({ ...draft, siteNav: { ...nav, navLabels: nextLabels } });
  };

  const setMobileSlot = (slotIdx: number, id: string) => {
    const next = [...mobileSlots];
    next[slotIdx] = id;
    onChangeDraft({ ...draft, siteNav: { ...nav, mobileSlots: next.join(',') } });
  };

  return (
    <div className="space-y-5">
      {/* Persistent Save Bar */}
      <div className="sticky top-14 z-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="text-xs">
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            Kontrol Live Website
          </span>
          <span className="ml-2 text-slate-500 dark:text-slate-400">
            {isDirty ? '• Ada perubahan belum disimpan' : '• Sinkron ke seluruh pengunjung'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {activeTab === 'site_design' && (
            <button
              type="button"
              onClick={() => void onResetVisual()}
              disabled={isSaving}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Tampilan</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void onSave()}
            disabled={isSaving}
            className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Simpan & Terapkan Live</span>
          </button>
        </div>
      </div>

      {/* 1. BRANDING, THEME, TYPOGRAPHY & CUSTOM CSS */}
      {activeTab === 'site_design' && (
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Branding, Warna Utama & Tema Permukaan
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Nama Brand / Website</span>
                <input
                  type="text"
                  maxLength={40}
                  value={draft.brandName || ''}
                  onChange={(e) => onChangeDraft({ ...draft, brandName: e.target.value })}
                  placeholder="Solvee"
                  className={inputCls}
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Judul Default Spreadsheet</span>
                <input
                  type="text"
                  maxLength={80}
                  value={features.spreadsheetDefaultTitle || ''}
                  onChange={(e) =>
                    onChangeDraft({
                      ...draft,
                      siteFeatures: { ...features, spreadsheetDefaultTitle: e.target.value },
                    })
                  }
                  placeholder="Solvee Spreadsheet"
                  className={inputCls}
                />
              </label>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Warna Aksen Utama</div>
              <div className="flex flex-wrap gap-2">
                {SITE_ACCENT_OPTIONS.map((opt) => {
                  const active = (draft.accentColor || 'emerald') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeDraft({ ...draft, accentColor: opt.id })}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium inline-flex items-center gap-2 cursor-pointer transition-colors ${
                        active
                          ? 'border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800 font-bold'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: opt.hex }} />
                      <span>{opt.label}</span>
                      {active && <Check className="w-3 h-3 text-emerald-600" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Tema Permukaan (Global)</div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {SITE_SURFACE_OPTIONS.map((opt) => {
                  const active = (draft.surfaceTheme || 'auto') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeDraft({ ...draft, surfaceTheme: opt.id })}
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{opt.label}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Tipografi</span>
                <select
                  value={design.fontFamily || 'system'}
                  onChange={(e) =>
                    onChangeDraft({
                      ...draft,
                      siteDesign: { ...design, fontFamily: e.target.value as SiteDesignConfig['fontFamily'] },
                    })
                  }
                  className={inputCls}
                >
                  <option value="system">System UI (Cepat)</option>
                  <option value="inter">Inter Clean</option>
                  <option value="mono">Monospace Terminal</option>
                  <option value="serif">Editorial Serif</option>
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Radius Kartu</span>
                <select
                  value={design.cardRadius || 'rounded'}
                  onChange={(e) =>
                    onChangeDraft({
                      ...draft,
                      siteDesign: { ...design, cardRadius: e.target.value as SiteDesignConfig['cardRadius'] },
                    })
                  }
                  className={inputCls}
                >
                  <option value="sharp">Tajam (Terminal)</option>
                  <option value="rounded">Membulat Normal</option>
                  <option value="pill">Lembut Ekstra</option>
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Kepadatan Tata Letak</span>
                <select
                  value={design.uiDensity || 'comfortable'}
                  onChange={(e) =>
                    onChangeDraft({
                      ...draft,
                      siteDesign: { ...design, uiDensity: e.target.value as SiteDesignConfig['uiDensity'] },
                    })
                  }
                  className={inputCls}
                >
                  <option value="compact">Padat (Compact)</option>
                  <option value="comfortable">Nyaman (Default)</option>
                  <option value="spacious">Lega (Spacious)</option>
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Gaya Sidebar</span>
                <select
                  value={design.sidebarStyle || 'default'}
                  onChange={(e) =>
                    onChangeDraft({
                      ...draft,
                      siteDesign: { ...design, sidebarStyle: e.target.value as SiteDesignConfig['sidebarStyle'] },
                    })
                  }
                  className={inputCls}
                >
                  <option value="default">Standar</option>
                  <option value="minimal">Minimal Flat</option>
                  <option value="elevated">Bayangan Halus</option>
                </select>
              </label>
            </div>

            <div className="pt-4 mt-1 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Ukuran Font Website Global
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Perbesar atau perkecil seluruh tipografi website secara instan tanpa mengubah kode.
                    Berlaku untuk landing page, dashboard, sidebar, dan semua halaman.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 tabular-nums">
                    {Math.round((design.fontScale || 1) * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeDraft({
                        ...draft,
                        siteDesign: { ...design, fontScale: 1 },
                      })
                    }
                    className="text-[11px] text-rose-600 hover:underline cursor-pointer"
                  >
                    Reset 100%
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SITE_FONT_SCALE_OPTIONS.map((opt) => {
                  const active = Math.abs((design.fontScale || 1) - opt.id) < 0.001;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onChangeDraft({
                          ...draft,
                          siteDesign: { ...design, fontScale: opt.id },
                        })
                      }
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {opt.label}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>

              <label className="block space-y-1.5 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Skala Kustom ({Math.round((design.fontScale || 1) * 100)}%)
                </span>
                <input
                  type="range"
                  min={MIN_SITE_FONT_SCALE}
                  max={MAX_SITE_FONT_SCALE}
                  step={0.01}
                  value={design.fontScale || 1}
                  onChange={(e) =>
                    onChangeDraft({
                      ...draft,
                      siteDesign: {
                        ...design,
                        fontScale: clampSiteFontScale(e.target.value),
                      },
                    })
                  }
                  className="w-full accent-emerald-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>{Math.round(MIN_SITE_FONT_SCALE * 100)}%</span>
                  <span>100%</span>
                  <span>{Math.round(MAX_SITE_FONT_SCALE * 100)}%</span>
                </div>
              </label>

              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                  Pratinjau Tipografi
                </div>
                <div
                  className="text-slate-900 dark:text-slate-100 leading-snug"
                  style={{ fontSize: `calc(0.875rem * ${design.fontScale || 1})` }}
                >
                  BTC/USDT · Entry $96,420 — Sinyal bullish terdeteksi pada timeframe 4H.
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  CSS Kustom & Preset Efek Visual (1-Klik)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onChangeDraft({ ...draft, customCss: '' })}
                className="text-xs text-rose-600 hover:underline cursor-pointer"
              >
                Kosongkan CSS
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {CUSTOM_CSS_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onChangeDraft({
                      ...draft,
                      customCss: ((draft.customCss || '').trim() ? `${draft.customCss}\n\n` : '') + preset.css,
                    })
                  }
                  title={preset.description}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-emerald-500 text-xs font-medium cursor-pointer"
                >
                  + {preset.name}
                </button>
              ))}
            </div>

            <textarea
              rows={7}
              maxLength={4000}
              value={draft.customCss || ''}
              onChange={(e) => onChangeDraft({ ...draft, customCss: e.target.value })}
              placeholder="/* Tulis CSS kustom global di sini. Perubahan diterapkan real-time setelah Simpan. */"
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-950 text-emerald-300 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
            />
          </section>
        </div>
      )}

      {/* 2. HERO, PROMO WIDGET, ANNOUNCEMENT & FOOTER */}
      {activeTab === 'site_hero' && (
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Hero Dashboard, Banner Promo & Footer
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Badge Hero Atas</span>
                <input
                  type="text"
                  maxLength={80}
                  value={draft.heroBadgeText || ''}
                  onChange={(e) => onChangeDraft({ ...draft, heroBadgeText: e.target.value })}
                  placeholder="cth: Edisi Terminal 2026"
                  className={inputCls}
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Judul Hero Override</span>
                <input
                  type="text"
                  maxLength={140}
                  value={draft.heroTitleOverride || ''}
                  onChange={(e) => onChangeDraft({ ...draft, heroTitleOverride: e.target.value })}
                  placeholder="Kosongkan untuk judul bawaan"
                  className={inputCls}
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Subjudul Hero Override</span>
              <textarea
                rows={2}
                maxLength={300}
                value={draft.heroSubtitleOverride || ''}
                onChange={(e) => onChangeDraft({ ...draft, heroSubtitleOverride: e.target.value })}
                placeholder="Teks penjelasan utama di bawah judul..."
                className={inputCls}
              />
            </label>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">Widget Promo Global (Opsional)</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <input
                  type="text"
                  maxLength={120}
                  value={draft.promoWidgetTitle || ''}
                  onChange={(e) => onChangeDraft({ ...draft, promoWidgetTitle: e.target.value })}
                  placeholder="Judul widget promo (kosongkan untuk menyembunyikan)"
                  className={inputCls}
                />
                <input
                  type="text"
                  maxLength={60}
                  value={draft.promoWidgetActionLabel || ''}
                  onChange={(e) => onChangeDraft({ ...draft, promoWidgetActionLabel: e.target.value })}
                  placeholder="Label tombol (cth: Buka Sekarang)"
                  className={inputCls}
                />
              </div>
              <textarea
                rows={2}
                maxLength={600}
                value={draft.promoWidgetBody || ''}
                onChange={(e) => onChangeDraft({ ...draft, promoWidgetBody: e.target.value })}
                placeholder="Isi pesan widget promo..."
                className={inputCls}
              />
              <label className="block space-y-1 text-xs max-w-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Tujuan Tombol Promo</span>
                <select
                  value={draft.promoWidgetActionPage || 'none'}
                  onChange={(e) =>
                    onChangeDraft({ ...draft, promoWidgetActionPage: e.target.value as SiteActionPage })
                  }
                  className={inputCls}
                >
                  <option value="none">Tanpa Tombol</option>
                  <option value="demo">Trading Demo</option>
                  <option value="intel">Intelijen Pasar</option>
                  <option value="quant">Quant Lab</option>
                  <option value="agents">AI Chat</option>
                  <option value="community">Komunitas</option>
                  <option value="financials">Laporan Keuangan</option>
                  <option value="news">Berita</option>
                  <option value="pro_modal">Modal Upgrade Pro</option>
                </select>
              </label>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <ToggleRow
                label="Tampilkan Banner Pengumuman Admin (Opsional)"
                desc="Secara default nonaktif. Hanya tampil jika Anda mengaktifkan saklar ini dan mengisi pesan."
                checked={Boolean(features.announcementEnabled)}
                onChange={(val) =>
                  onChangeDraft({
                    ...draft,
                    siteFeatures: { ...features, announcementEnabled: val },
                  })
                }
              />
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                <input
                  type="text"
                  maxLength={240}
                  value={draft.maintenanceBanner || ''}
                  onChange={(e) => onChangeDraft({ ...draft, maintenanceBanner: e.target.value })}
                  placeholder="Isi pesan pengumuman (cth: Promo akhir tahun aktif!)"
                  className={`${inputCls} md:col-span-3`}
                />
                <select
                  value={draft.bannerTone || 'amber'}
                  onChange={(e) =>
                    onChangeDraft({ ...draft, bannerTone: e.target.value as SiteBannerTone })
                  }
                  className={inputCls}
                >
                  <option value="emerald">Hijau (Info/Promo)</option>
                  <option value="indigo">Biru (Update)</option>
                  <option value="amber">Kuning (Peringatan)</option>
                  <option value="rose">Merah (Penting)</option>
                </select>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Teks Footer Bawah</span>
                <input
                  type="text"
                  maxLength={240}
                  value={draft.footerTextOverride || ''}
                  onChange={(e) => onChangeDraft({ ...draft, footerTextOverride: e.target.value })}
                  placeholder="© 2026 Nama Brand Anda — Semua Hak Dilindungi"
                  className={inputCls}
                />
              </label>
            </div>
          </section>
        </div>
      )}

      {/* 3. MENU, NAVIGATION & MOBILE BOTTOM BAR */}
      {activeTab === 'site_nav' && (
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Menu className="w-4 h-4 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Kontrol Elemen Header, Sidebar & Footer
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ToggleRow
                label="Bilah Ticker Harga Live (Live Pulse Bar)"
                desc="Bar harga berjalan di bawah header atas"
                checked={draft.showLivePulseBar ?? true}
                onChange={(val) => onChangeDraft({ ...draft, showLivePulseBar: val })}
              />
              <ToggleRow
                label="Tombol Tema di Header"
                desc="Izinkan pengunjung membuka Theme Studio"
                checked={nav.showThemeButton ?? true}
                onChange={(val) => onChangeDraft({ ...draft, siteNav: { ...nav, showThemeButton: val } })}
              />
              <ToggleRow
                label="Pemilih Bahasa & Mata Uang"
                desc="Toggle ID/EN dan USD/IDR di header atas"
                checked={nav.showLangCurrency ?? true}
                onChange={(val) => onChangeDraft({ ...draft, siteNav: { ...nav, showLangCurrency: val } })}
              />
              <ToggleRow
                label="Direktori Tautan di Footer"
                desc="Daftar halaman info di bagian bawah situs"
                checked={nav.showFooterDirectory ?? true}
                onChange={(val) => onChangeDraft({ ...draft, siteNav: { ...nav, showFooterDirectory: val } })}
              />
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Menu Bawah Mobile (4 Slot Utama + Tombol Menu)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Atur 4 ikon utama yang muncul di bilah bawah saat website dibuka lewat HP.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              {[0, 1, 2, 3].map((idx) => (
                <label key={idx} className="block space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">Slot {idx + 1}</span>
                  <select
                    value={mobileSlots[idx] || 'demo'}
                    onChange={(e) => setMobileSlot(idx, e.target.value)}
                    className={inputCls}
                  >
                    {MOBILE_NAV_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Atur Tampilan & Nama Label Menu Sidebar
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Centang untuk menampilkan menu, dan ketik nama baru jika ingin mengganti label di sidebar.
              </p>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {SIDEBAR_NAV_CATALOG.map((item) => {
                const isVisible = item.locked ? true : !hiddenSet.has(item.id);
                return (
                  <div key={item.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center gap-3">
                    <label className="flex items-center gap-2.5 sm:w-64 shrink-0 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isVisible}
                        disabled={item.locked}
                        onChange={(e) => toggleNavHidden(item.id, !e.target.checked)}
                        className="w-4 h-4 accent-emerald-600 rounded"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {item.defaultLabel} {item.locked && <span className="text-[10px] text-slate-400">(Inti)</span>}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{item.description}</div>
                      </div>
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={nav.navLabels?.[item.id] || ''}
                      onChange={(e) => setNavCustomLabel(item.id, e.target.value)}
                      placeholder={`Label kustom (bawaan: ${item.defaultLabel})`}
                      className={inputCls}
                    />
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* 4. LANDING PAGE CMS */}
      {activeTab === 'site_landing' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex items-center gap-2">
            <Layout className="w-4 h-4 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Editor Seksi & Teks Landing Page
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              [
                ['showHeroStats', 'Statistik 4 Kolom di Hero'],
                ['showTechSection', 'Bagian Teknologi & Arsitektur AI'],
                ['showModulesGrid', 'Grid 9 Modul Platform'],
                ['showSimulator', 'Simulator Compounding Interaktif'],
                ['showPricing', 'Bagian Harga & Paket (Free/Pro)'],
                ['showInfoDirectory', 'Direktori 8 Halaman Info & Legal'],
              ] as Array<[keyof SiteLandingConfig, string]>
            ).map(([key, label]) => (
              <ToggleRow
                key={key}
                label={label}
                checked={landing[key] !== false}
                onChange={(val) =>
                  onChangeDraft({ ...draft, siteLanding: { ...landing, [key]: val } })
                }
              />
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Teks Tombol Utama Hero</span>
              <input
                type="text"
                maxLength={60}
                value={landing.heroPrimaryCta || ''}
                onChange={(e) => onChangeDraft({ ...draft, siteLanding: { ...landing, heroPrimaryCta: e.target.value } })}
                placeholder="Masuk Terminal Pemindai Gratis"
                className={inputCls}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Teks Tombol Sekunder Hero</span>
              <input
                type="text"
                maxLength={60}
                value={landing.heroSecondaryCta || ''}
                onChange={(e) => onChangeDraft({ ...draft, siteLanding: { ...landing, heroSecondaryCta: e.target.value } })}
                placeholder="Coba Trading Demo (Ketik Saldo)"
                className={inputCls}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Judul Seksi Harga</span>
              <input
                type="text"
                maxLength={120}
                value={landing.pricingTitle || ''}
                onChange={(e) => onChangeDraft({ ...draft, siteLanding: { ...landing, pricingTitle: e.target.value } })}
                placeholder="Mulai Gratis Hari Ini, Upgrade ke Pro Kapan Saja."
                className={inputCls}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Subjudul Seksi Harga</span>
              <input
                type="text"
                maxLength={240}
                value={landing.pricingSubtitle || ''}
                onChange={(e) => onChangeDraft({ ...draft, siteLanding: { ...landing, pricingSubtitle: e.target.value } })}
                placeholder="Tidak ada biaya tersembunyi..."
                className={inputCls}
              />
            </label>
          </div>
        </section>
      )}

      {/* 5. CONTACT & SOCIAL MEDIA */}
      {activeTab === 'site_contact' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Kontak Resmi, Jam Operasional & Media Sosial
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Email Dukungan / Billing</span>
              <input
                type="text"
                maxLength={120}
                value={contact.supportEmail || ''}
                onChange={(e) => onChangeDraft({ ...draft, siteContact: { ...contact, supportEmail: e.target.value } })}
                className={inputCls}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Email Kemitraan / Riset</span>
              <input
                type="text"
                maxLength={120}
                value={contact.quantEmail || ''}
                onChange={(e) => onChangeDraft({ ...draft, siteContact: { ...contact, quantEmail: e.target.value } })}
                className={inputCls}
              />
            </label>
            <label className="block space-y-1 md:col-span-2">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Jam Operasional Layanan</span>
              <input
                type="text"
                maxLength={140}
                value={contact.operatingHours || ''}
                onChange={(e) => onChangeDraft({ ...draft, siteContact: { ...contact, operatingHours: e.target.value } })}
                className={inputCls}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Tautan WhatsApp</span>
              <input
                type="text"
                maxLength={180}
                placeholder="https://wa.me/62812..."
                value={contact.whatsapp || ''}
                onChange={(e) => onChangeDraft({ ...draft, siteContact: { ...contact, whatsapp: e.target.value } })}
                className={inputCls}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Tautan Telegram</span>
              <input
                type="text"
                maxLength={180}
                placeholder="https://t.me/channel_anda"
                value={contact.telegram || ''}
                onChange={(e) => onChangeDraft({ ...draft, siteContact: { ...contact, telegram: e.target.value } })}
                className={inputCls}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Tautan Discord</span>
              <input
                type="text"
                maxLength={180}
                placeholder="https://discord.gg/..."
                value={contact.discord || ''}
                onChange={(e) => onChangeDraft({ ...draft, siteContact: { ...contact, discord: e.target.value } })}
                className={inputCls}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">X / Twitter</span>
              <input
                type="text"
                maxLength={180}
                placeholder="https://x.com/..."
                value={contact.twitter || ''}
                onChange={(e) => onChangeDraft({ ...draft, siteContact: { ...contact, twitter: e.target.value } })}
                className={inputCls}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Instagram</span>
              <input
                type="text"
                maxLength={180}
                placeholder="https://instagram.com/..."
                value={contact.instagram || ''}
                onChange={(e) => onChangeDraft({ ...draft, siteContact: { ...contact, instagram: e.target.value } })}
                className={inputCls}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">YouTube</span>
              <input
                type="text"
                maxLength={180}
                placeholder="https://youtube.com/@..."
                value={contact.youtube || ''}
                onChange={(e) => onChangeDraft({ ...draft, siteContact: { ...contact, youtube: e.target.value } })}
                className={inputCls}
              />
            </label>
          </div>
        </section>
      )}

      {/* 6. SEO & META TAGS */}
      {activeTab === 'site_seo' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              SEO, Judul Tab Browser & Meta Social Share
            </h2>
          </div>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Judul Website (&lt;title&gt;)</span>
              <input
                type="text"
                maxLength={120}
                value={seo.title || ''}
                onChange={(e) => onChangeDraft({ ...draft, siteSeo: { ...seo, title: e.target.value } })}
                placeholder={`${draft.brandName || 'Solvee'} — Analisa Pasar, Spreadsheet & Terminal AI`}
                className={inputCls}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Meta Description</span>
              <textarea
                rows={2}
                maxLength={300}
                value={seo.description || ''}
                onChange={(e) => onChangeDraft({ ...draft, siteSeo: { ...seo, description: e.target.value } })}
                placeholder="Deskripsi singkat yang tampil di hasil pencarian Google..."
                className={inputCls}
              />
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">OpenGraph Title (WA/Telegram)</span>
                <input
                  type="text"
                  maxLength={120}
                  value={seo.ogTitle || ''}
                  onChange={(e) => onChangeDraft({ ...draft, siteSeo: { ...seo, ogTitle: e.target.value } })}
                  className={inputCls}
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Kata Kunci (Keywords)</span>
                <input
                  type="text"
                  maxLength={240}
                  value={seo.keywords || ''}
                  onChange={(e) => onChangeDraft({ ...draft, siteSeo: { ...seo, keywords: e.target.value } })}
                  placeholder="trading, crypto, spreadsheet, ai gratis"
                  className={inputCls}
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">OpenGraph Description</span>
              <textarea
                rows={2}
                maxLength={300}
                value={seo.ogDescription || ''}
                onChange={(e) => onChangeDraft({ ...draft, siteSeo: { ...seo, ogDescription: e.target.value } })}
                className={inputCls}
              />
            </label>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Pratinjau Hasil Pencarian</div>
            <div className="text-sm font-semibold text-blue-700 dark:text-blue-400">
              {seo.title || `${draft.brandName || 'Solvee'} — Analisa Pasar & Terminal Trading`}
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {seo.description || 'Platform analisa multi-aset, terminal koding bahasa Indonesia, spreadsheet interaktif, dan AI publik gratis.'}
            </div>
          </div>
        </section>
      )}

      {/* 7. GLOBAL FEATURE FLAGS */}
      {activeTab === 'site_features' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Saklar Fitur & Modul Website Global
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Aktifkan atau nonaktifkan fitur tertentu di seluruh website secara instan tanpa mengubah kode.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              [
                ['enableAiChat', 'Modul AI Chat (Publik Gratis)', 'Halaman obrolan AI keyless'],
                ['enableIndoCoder', 'Terminal Koding Bahasa Indonesia', 'Mode koding prompt bahasa natural'],
                ['enableSpreadsheet', 'Halaman Spreadsheet', 'Editor ala Google Sheets & AI'],
                ['enableCommunity', 'Komunitas & Forum Trader', 'Diskusi lintas aset & ruang chat'],
                ['enableAutoThreads', 'Auto-Thread Warga AI (5 Menit)', 'Penjadwal thread otomatis komunitas'],
                ['enableLiveTrading', 'Terminal Trading Demo', 'Chart eksekusi Demo (Live khusus izin admin)'],
                ['enableBotTrading', 'Bot Trading Otonom', 'Bot Demo (Live khusus izin admin)'],
                ['enableQuantLab', 'Quant Lab & Monte Carlo', 'Backtest historis & stres test'],
                ['enableFinancials', 'Laporan Keuangan & Makro', 'Valuasi & kalender ekonomi'],
                ['enableNews', 'Berita Pasar Global', 'Pembaca berita di dalam aplikasi'],
              ] as Array<[keyof SiteFeaturesConfig, string, string]>
            ).map(([key, label, desc]) => (
              <ToggleRow
                key={key}
                label={label}
                desc={desc}
                checked={features[key] !== false}
                onChange={(val) =>
                  onChangeDraft({ ...draft, siteFeatures: { ...features, [key]: val } })
                }
              />
            ))}
            <ToggleRow
              label="Analisa Aset Kustom (Paket Free)"
              desc="Izinkan user gratis mencari ticker bebas"
              checked={Boolean(draft.allowCustomAssetLookup)}
              onChange={(val) => onChangeDraft({ ...draft, allowCustomAssetLookup: val })}
            />
            <ToggleRow
              label="Custom AI Skills Builder"
              desc="Izinkan user membuat persona AI sendiri"
              checked={draft.allowCustomAiSkills ?? true}
              onChange={(val) => onChangeDraft({ ...draft, allowCustomAiSkills: val })}
            />
          </div>

          {/* Allowlist Pengguna Trading Live, Bot Trading Live & Bot Connect Binance */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Whitelist Pengguna Trading Live, Bot Live &amp; Bot Connect Binance API
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Secara bawaan, seluruh pengguna Free maupun Pro hanya melihat <strong>Trading Demo</strong> dan <strong>Bot Trading Demo</strong>, serta <strong>tidak dapat mengakses Koneksi Binance API</strong>. Masukkan email atau UID pengguna (pisahkan koma atau baris baru) untuk membuka izin, atau atur langsung per pengguna di tab <strong>List User</strong>. Admin selalu memiliki akses penuh.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <label className="space-y-1.5 block text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Izin Terminal Trading Live ({(features.liveTradingAllowedUsers || []).length} user)
                </span>
                <textarea
                  rows={4}
                  value={(features.liveTradingAllowedUsers || []).join('\n')}
                  onChange={(e) => {
                    const parsed = e.target.value
                      .split(/[\n,;]+/)
                      .map((s) => s.trim().toLowerCase())
                      .filter(Boolean);
                    onChangeDraft({
                      ...draft,
                      siteFeatures: { ...features, liveTradingAllowedUsers: Array.from(new Set(parsed)) },
                    });
                  }}
                  placeholder={'trader1@gmail.com\nuid_pengguna_tertentu'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-[11px] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                />
              </label>

              <label className="space-y-1.5 block text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Izin Bot Trading Live ({(features.liveBotAllowedUsers || []).length} user)
                </span>
                <textarea
                  rows={4}
                  value={(features.liveBotAllowedUsers || []).join('\n')}
                  onChange={(e) => {
                    const parsed = e.target.value
                      .split(/[\n,;]+/)
                      .map((s) => s.trim().toLowerCase())
                      .filter(Boolean);
                    onChangeDraft({
                      ...draft,
                      siteFeatures: { ...features, liveBotAllowedUsers: Array.from(new Set(parsed)) },
                    });
                  }}
                  placeholder={'trader1@gmail.com\nuid_pengguna_tertentu'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-[11px] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                />
              </label>

              <label className="space-y-1.5 block text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Izin Bot Connect Binance API ({(features.binanceBotAllowedUsers || []).length} user)
                </span>
                <textarea
                  rows={4}
                  value={(features.binanceBotAllowedUsers || []).join('\n')}
                  onChange={(e) => {
                    const parsed = e.target.value
                      .split(/[\n,;]+/)
                      .map((s) => s.trim().toLowerCase())
                      .filter(Boolean);
                    onChangeDraft({
                      ...draft,
                      siteFeatures: { ...features, binanceBotAllowedUsers: Array.from(new Set(parsed)) },
                    });
                  }}
                  placeholder={'trader1@gmail.com\nuid_pengguna_tertentu'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-[11px] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </label>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
