import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CreditCard,
  Database,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  Layout,
  LayoutDashboard,
  Loader2,
  Mail,
  Megaphone,
  Menu,
  Palette,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Layers,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wallet,
  CheckCircle2,
  Clock,
  XCircle,
} from 'lucide-react';
import { AdminAcademyPanel } from './AdminAcademyPanel';
import { AdminSiteControlPanels, type SiteControlTabId } from './AdminSiteControlPanels';
import { ScrollableSubMenu } from './ScrollableSubMenu';
import { QrisImageBox } from './QrisImageBox';
import {
  adminAddMember,
  adminApproveTopupRequest,
  adminDeletePage,
  adminDeletePaymentMethod,
  adminListAllLiveTradingApplications,
  adminListAllMarketSubmissions,
  adminListAllPages,
  adminListAllPaymentMethods,
  adminListAllTopupRequests,
  adminListBillingOrders,
  adminListMembers,
  adminListUsers,
  adminRejectTopupRequest,
  adminRemoveMember,
  adminSaveAppSettings,
  adminSavePage,
  adminSavePaymentMethod,
  adminSeedDefaultPaymentMethods,
  adminUpdateLiveTradingApplicationStatus,
  adminUpdateMarketSubmissionStatus,
  adminDeleteMarketSubmission,
  adminUpdateUserAccount,
  auth,
  createCommunityThread,
  deleteKnowledgeEntry,
  ensureHumanCommunityProfile,
  getTodayDateStr,
  listKnowledgeEntries,
  PRIMARY_ADMIN_EMAIL,
  sanitizeQrImageUrl,
  saveKnowledgeEntry,
  seedDefaultKnowledgeBase,
} from '../lib/firebase';
import type {
  AdminMemberRecord,
  AppSettingsData,
  BillingOrderRecord,
  CommunityCategory,
  CustomPageCategory,
  CustomPageItem,
  CustomPageStatus,
  KnowledgeCategory,
  KnowledgeEntry,
  LiveTradingApplicationRecord,
  MarketSubmissionRecord,
  PaymentMethodConfig,
  PaymentMethodType,
  ThreadBias,
  TopupRequestRecord,
  TopupStatus,
  UserProfileData,
} from '../types/trading';

type AdminTab =
  | 'dashboard'
  | 'topups'
  | 'live_apps'
  | 'market_subs'
  | 'users'
  | 'payments'
  | 'pages'
  | 'knowledge'
  | 'academy'
  | 'settings'
  | 'ai_copilot'
  | SiteControlTabId;

const KNOWLEDGE_CATEGORIES: KnowledgeCategory[] = [
  'Quant & StatArb',
  'Price Action & SMC',
  'Makroekonomi',
  'Forensik Keuangan',
  'OnChain & Whale',
  'Manajemen Risiko',
  'Saham IDX & US',
  'Crypto & Komoditas',
  'Platform & Fitur',
];

const AGENT_PERSONA_OPTIONS = [
  { id: 'alpha_quant', label: 'AlphaQuant Omni' },
  { id: 'price_action', label: 'PriceAction Hunter' },
  { id: 'macro_globetrotter', label: 'MacroGlobetrotter' },
  { id: 'forensic_ledger', label: 'Forensic Ledger' },
  { id: 'onchain_whale', label: 'OnChain WhaleWatch' },
  { id: 'risk_sentinel', label: 'Risk Sentinel' },
];

interface AdminPanelProps {
  currentUserEmail: string;
  currentUserUid: string;
  getIdToken: () => Promise<string>;
  appSettings: AppSettingsData;
  onSettingsUpdated: (next: AppSettingsData) => void;
  onPaymentMethodsUpdated: () => Promise<void>;
  onPagesUpdated: () => Promise<void>;
  onOpenCustomPage: (page: CustomPageItem) => void;
  onExitAdmin: () => void;
}

function formatIdr(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val);
}

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  currentUserEmail,
  currentUserUid,
  getIdToken,
  appSettings,
  onSettingsUpdated,
  onPaymentMethodsUpdated,
  onPagesUpdated,
  onOpenCustomPage,
  onExitAdmin,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [isLoading, setIsLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [users, setUsers] = useState<UserProfileData[]>([]);
  const [orders, setOrders] = useState<BillingOrderRecord[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodConfig[]>([]);
  const [pages, setPages] = useState<CustomPageItem[]>([]);
  const [adminMembers, setAdminMembers] = useState<AdminMemberRecord[]>([]);
  const [knowledgeEntries, setKnowledgeEntries] = useState<KnowledgeEntry[]>([]);

  // Top Up deposit approval state & filters
  const [topupRequests, setTopupRequests] = useState<TopupRequestRecord[]>([]);
  const [topupSearch, setTopupSearch] = useState('');
  const [topupStatusFilter, setTopupStatusFilter] = useState<'all' | TopupStatus>('all');
  const [processingTopupId, setProcessingTopupId] = useState<string | null>(null);

  // Live Trading KYC Applications state & filters
  const [liveApplications, setLiveApplications] = useState<LiveTradingApplicationRecord[]>([]);
  const [liveAppStatusFilter, setLiveAppStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [liveAppNoteDraft, setLiveAppNoteDraft] = useState<Record<string, string>>({});
  const [processingLiveAppId, setProcessingLiveAppId] = useState<string | null>(null);

  // IPO & Airdrop Moderation Queue state & filters
  const [marketSubmissions, setMarketSubmissions] = useState<MarketSubmissionRecord[]>([]);
  const [marketSubTypeFilter, setMarketSubTypeFilter] = useState<'all' | 'ipo' | 'airdrop'>('all');
  const [marketSubStatusFilter, setMarketSubStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [marketSubNoteDraft, setMarketSubNoteDraft] = useState<Record<string, string>>({});
  const [processingMarketSubId, setProcessingMarketSubId] = useState<string | null>(null);

  // Knowledge Base editor & filters
  const [knowledgeSearch, setKnowledgeSearch] = useState('');
  const [knowledgeCategoryFilter, setKnowledgeCategoryFilter] = useState<'all' | KnowledgeCategory>('all');
  const [editingKnowledge, setEditingKnowledge] = useState<{
    id: string;
    category: KnowledgeCategory;
    agentIds: string[];
    title: string;
    keywordsText: string;
    summary: string;
    insightMarkdown: string;
    actionableTipsText: string;
    relatedSymbolsText: string;
    suggestedActionType: KnowledgeEntry['suggestedActionType'];
    suggestedActionSymbol: string;
    suggestedActionLabel: string;
    source: string;
    hitCount: number;
    isActive: boolean;
    createdByUid: string;
    isNew: boolean;
  } | null>(null);
  const [isSavingKnowledge, setIsSavingKnowledge] = useState(false);
  const [isSeedingKnowledge, setIsSeedingKnowledge] = useState(false);

  // Users filters
  const [userSearch, setUserSearch] = useState('');
  const [userTierFilter, setUserTierFilter] = useState<'all' | 'free' | 'pro'>('all');
  const [busyUid, setBusyUid] = useState<string | null>(null);

  // Payment method editor
  const [editingPayment, setEditingPayment] = useState<
    (Omit<PaymentMethodConfig, 'createdAt' | 'updatedAt'> & { isNew: boolean }) | null
  >(null);
  const [isSavingPayment, setIsSavingPayment] = useState(false);
  const [isUploadingQris, setIsUploadingQris] = useState(false);
  const [midtransGatewayStatus, setMidtransGatewayStatus] = useState<{
    enabled: boolean;
    isProduction: boolean;
  } | null>(null);

  useEffect(() => {
    fetch('/api/billing/plans')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setMidtransGatewayStatus({
            enabled: Boolean(d.midtransEnabled),
            isProduction: Boolean(d.midtransIsProduction),
          });
        }
      })
      .catch(() => {});
  }, []);

  // Page editor
  const [pageSearch, setPageSearch] = useState('');
  const [pageStatusFilter, setPageStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [editingPage, setEditingPage] = useState<
    (Omit<CustomPageItem, 'createdAt' | 'updatedAt' | 'createdBy'> & { isNew: boolean }) | null
  >(null);
  const [isSavingPage, setIsSavingPage] = useState(false);

  // Settings form
  const [settingsDraft, setSettingsDraft] = useState<AppSettingsData>(appSettings);
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  // AI Copilot state
  const [copilotPrompt, setCopilotPrompt] = useState('');
  const [copilotProvider, setCopilotProvider] = useState<string>('auto');
  const [isCopilotRunning, setIsCopilotRunning] = useState(false);
  const [copilotHistory, setCopilotHistory] = useState<
    Array<{
      role: 'admin' | 'copilot';
      text: string;
      actionItems?: string[];
      metaLabel?: string;
    }>
  >([
    {
      role: 'copilot',
      text: 'Halo Admin! Saya AI Code & Feature Copilot bertenaga API AI Publik Gratis (rotasi otomatis Groq / OpenRouter / GitHub Models / OVHcloud / Pollinations / LLM7). Ketik perintah apa saja untuk mengubah website ini secara instan dan real-time — mulai dari ganti warna tema, efek CSS glassmorphism/neon, judul hero, widget promo, sembunyikan menu, tambah halaman CMS & Knowledge Base, setujui top up, hingga kelola user.',
    },
  ]);

  const normalizePageCategory = (raw: unknown): CustomPageCategory => {
    const val = String(raw || '').toLowerCase();
    if (val.includes('edukasi')) return 'Edukasi';
    if (val.includes('legal')) return 'Legal';
    if (val.includes('pengumuman')) return 'Pengumuman';
    if (val.includes('produk') || val.includes('promo')) return 'Produk';
    return 'Panduan';
  };

  const handleResetVisualOverrides = async () => {
    setIsCopilotRunning(true);
    try {
      const resetSettings: AppSettingsData = {
        ...settingsDraft,
        brandName: 'Solvee',
        accentColor: 'emerald',
        surfaceTheme: 'auto',
        bannerTone: 'amber',
        heroBadgeText: '',
        heroTitleOverride: '',
        heroSubtitleOverride: '',
        promoWidgetTitle: '',
        promoWidgetBody: '',
        promoWidgetActionPage: 'none',
        promoWidgetActionLabel: '',
        showLivePulseBar: true,
        hiddenNavCsv: '',
        customCss: '',
        footerTextOverride: '',
        siteDesign: {
          ...(settingsDraft.siteDesign || {}),
          fontFamily: 'system',
          cardRadius: 'rounded',
          uiDensity: 'comfortable',
          sidebarStyle: 'default',
          fontScale: 1,
        },
      };
      const saved = await adminSaveAppSettings({
        ...resetSettings,
        updatedBy: currentUserEmail,
      });
      setSettingsDraft(saved);
      onSettingsUpdated(saved);
      setCopilotHistory((prev) => [
        ...prev,
        {
          role: 'copilot',
          text: 'Tampilan visual, CSS kustom, warna aksen, hero, widget, dan menu sidebar telah dikembalikan ke pengaturan default Solvee secara instan.',
          actionItems: ['Reset tampilan visual ke bawaan berhasil'],
        },
      ]);
      flashStatus('Tampilan website dikembalikan ke default.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Gagal mereset tampilan.');
    } finally {
      setIsCopilotRunning(false);
    }
  };

  const handleRunAiCopilot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!copilotPrompt.trim() || isCopilotRunning) return;
    const promptText = copilotPrompt.trim();
    setCopilotPrompt('');
    setIsCopilotRunning(true);
    setCopilotHistory((prev) => [...prev, { role: 'admin', text: promptText }]);

    try {
      const token = await getIdToken();
      const pendingTopups = topupRequests.filter((t) => t.status === 'pending');
      const res = await fetch('/api/admin/ai-feature-copilot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          prompt: promptText,
          preferredProvider: copilotProvider,
          currentState: {
            brandName: settingsDraft.brandName || 'Solvee',
            accentColor: settingsDraft.accentColor || 'emerald',
            surfaceTheme: settingsDraft.surfaceTheme || 'auto',
            maintenanceBanner: settingsDraft.maintenanceBanner || '',
            bannerTone: settingsDraft.bannerTone || 'amber',
            heroBadgeText: settingsDraft.heroBadgeText || '',
            heroTitleOverride: settingsDraft.heroTitleOverride || '',
            heroSubtitleOverride: settingsDraft.heroSubtitleOverride || '',
            promoWidgetTitle: settingsDraft.promoWidgetTitle || '',
            promoWidgetActionPage: settingsDraft.promoWidgetActionPage || 'none',
            showLivePulseBar: settingsDraft.showLivePulseBar ?? true,
            hiddenNavCsv: settingsDraft.hiddenNavCsv || '',
            hasCustomCss: Boolean(settingsDraft.customCss),
            customCssPreview: (settingsDraft.customCss || '').slice(0, 600),
            footerTextOverride: settingsDraft.footerTextOverride || '',
            freeDailyScanLimit: settingsDraft.freeDailyScanLimit,
            freeDailyChatLimit: settingsDraft.freeDailyChatLimit ?? 10,
            proMonthlyPriceIdr: settingsDraft.proMonthlyPriceIdr,
            proYearlyPriceIdr: settingsDraft.proYearlyPriceIdr,
            allowCustomAssetLookup: settingsDraft.allowCustomAssetLookup,
            allowCustomAiSkills: settingsDraft.allowCustomAiSkills ?? true,
            publishedPages: pages.map((p) => ({ slug: p.slug, title: p.title })),
            pendingTopupCount: pendingTopups.length,
            totalUsersCount: users.length,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menjalankan AI Copilot Gemini.');

      const result = data.result || {};
      const providerLabel =
        typeof data.providerLabel === 'string' ? data.providerLabel : 'Free Public AI Pool';
      const modelUsed = typeof data.modelUsed === 'string' ? data.modelUsed : 'AI Copilot';
      const quotaUsed = typeof data.quotaUsed === 'number' ? data.quotaUsed : 0;
      const totalTokens =
        typeof data.usage?.total_tokens === 'number'
          ? data.usage.total_tokens
          : typeof data.usage?.totalTokens === 'number'
          ? data.usage.totalTokens
          : null;
      const executedNotes: string[] = [];

      // 1. Apply instant settingsPatch (live visual/copy/CSS/quota/pricing overrides)
      const patch = result.settingsPatch && typeof result.settingsPatch === 'object' ? result.settingsPatch : null;
      if (patch && Object.keys(patch).length > 0) {
        let nextSettings: AppSettingsData = { ...settingsDraft };

        if (patch.resetVisualOverrides === true) {
          nextSettings = {
            ...nextSettings,
            brandName: 'Solvee',
            accentColor: 'emerald',
            surfaceTheme: 'auto',
            bannerTone: 'amber',
            heroBadgeText: '',
            heroTitleOverride: '',
            heroSubtitleOverride: '',
            promoWidgetTitle: '',
            promoWidgetBody: '',
            promoWidgetActionPage: 'none',
            promoWidgetActionLabel: '',
            showLivePulseBar: true,
            hiddenNavCsv: '',
            customCss: '',
            footerTextOverride: '',
          };
          executedNotes.push('Tampilan visual & CSS kustom direset ke default');
        }

        if (typeof patch.brandName === 'string' && patch.brandName.trim()) {
          nextSettings.brandName = patch.brandName.trim().slice(0, 40);
          executedNotes.push(`Nama brand diubah menjadi ${nextSettings.brandName}`);
        }
        if (typeof patch.accentColor === 'string') {
          nextSettings.accentColor = patch.accentColor;
          executedNotes.push(`Warna aksen website diubah ke ${patch.accentColor}`);
        }
        if (typeof patch.surfaceTheme === 'string') {
          nextSettings.surfaceTheme = patch.surfaceTheme;
          executedNotes.push(`Tema permukaan diubah ke ${patch.surfaceTheme}`);
        }
        if (typeof patch.bannerTone === 'string') {
          nextSettings.bannerTone = patch.bannerTone;
        }
        if (typeof patch.maintenanceBanner === 'string') {
          nextSettings.maintenanceBanner = patch.maintenanceBanner;
          executedNotes.push(
            patch.maintenanceBanner.trim()
              ? `Banner global dipasang: "${patch.maintenanceBanner.trim()}"`
              : 'Banner pengumuman global dihapus',
          );
        }
        if (typeof patch.heroBadgeText === 'string') {
          nextSettings.heroBadgeText = patch.heroBadgeText;
          executedNotes.push(
            patch.heroBadgeText.trim()
              ? `Badge hero diatur: "${patch.heroBadgeText.trim()}"`
              : 'Badge hero dihapus',
          );
        }
        if (typeof patch.heroTitleOverride === 'string') {
          nextSettings.heroTitleOverride = patch.heroTitleOverride;
          executedNotes.push(
            patch.heroTitleOverride.trim()
              ? `Judul hero diubah ke: "${patch.heroTitleOverride.trim()}"`
              : 'Judul hero dikembalikan ke default',
          );
        }
        if (typeof patch.heroSubtitleOverride === 'string') {
          nextSettings.heroSubtitleOverride = patch.heroSubtitleOverride;
          executedNotes.push('Subjudul hero diperbarui secara live');
        }
        if (typeof patch.promoWidgetTitle === 'string') {
          nextSettings.promoWidgetTitle = patch.promoWidgetTitle;
          executedNotes.push(
            patch.promoWidgetTitle.trim()
              ? `Widget promo aktif: "${patch.promoWidgetTitle.trim()}"`
              : 'Widget promo dihapus',
          );
        }
        if (typeof patch.promoWidgetBody === 'string') {
          nextSettings.promoWidgetBody = patch.promoWidgetBody;
        }
        if (typeof patch.promoWidgetActionPage === 'string') {
          nextSettings.promoWidgetActionPage = patch.promoWidgetActionPage;
        }
        if (typeof patch.promoWidgetActionLabel === 'string') {
          nextSettings.promoWidgetActionLabel = patch.promoWidgetActionLabel;
        }
        if (typeof patch.showLivePulseBar === 'boolean') {
          nextSettings.showLivePulseBar = patch.showLivePulseBar;
          executedNotes.push(
            `Live Pulse Bar ${patch.showLivePulseBar ? 'ditampilkan' : 'disembunyikan'}`,
          );
        }
        if (typeof patch.hiddenNavCsv === 'string') {
          nextSettings.hiddenNavCsv = patch.hiddenNavCsv;
          executedNotes.push(
            patch.hiddenNavCsv.trim()
              ? `Menu sidebar disesuaikan (tersembunyi: ${patch.hiddenNavCsv.trim()})`
              : 'Semua menu navigasi sidebar ditampilkan',
          );
        }
        if (typeof patch.customCss === 'string') {
          nextSettings.customCss = patch.customCss;
          executedNotes.push(
            patch.customCss.trim()
              ? `Custom CSS live disuntikkan (${patch.customCss.length} karakter)`
              : 'Custom CSS kustom dihapus',
          );
        }
        if (typeof patch.footerTextOverride === 'string') {
          nextSettings.footerTextOverride = patch.footerTextOverride;
          executedNotes.push('Teks footer website diperbarui');
        }
        if (typeof patch.freeDailyScanLimit === 'number') {
          nextSettings.freeDailyScanLimit = patch.freeDailyScanLimit;
          executedNotes.push(`Batas scan harian diubah ke ${patch.freeDailyScanLimit}x`);
        }
        if (typeof patch.freeDailyChatLimit === 'number') {
          nextSettings.freeDailyChatLimit = patch.freeDailyChatLimit;
          executedNotes.push(`Batas chat AI harian diubah ke ${patch.freeDailyChatLimit}x`);
        }
        if (typeof patch.proMonthlyPriceIdr === 'number') {
          nextSettings.proMonthlyPriceIdr = patch.proMonthlyPriceIdr;
          executedNotes.push(`Harga Pro bulanan diubah ke ${formatIdr(patch.proMonthlyPriceIdr)}`);
        }
        if (typeof patch.proYearlyPriceIdr === 'number') {
          nextSettings.proYearlyPriceIdr = patch.proYearlyPriceIdr;
          executedNotes.push(`Harga Pro tahunan diubah ke ${formatIdr(patch.proYearlyPriceIdr)}`);
        }
        if (typeof patch.allowCustomAssetLookup === 'boolean') {
          nextSettings.allowCustomAssetLookup = patch.allowCustomAssetLookup;
          executedNotes.push(
            `Analisa Aset Kustom gratis ${patch.allowCustomAssetLookup ? 'diaktifkan' : 'dinonaktifkan'}`,
          );
        }
        if (typeof patch.allowCustomAiSkills === 'boolean') {
          nextSettings.allowCustomAiSkills = patch.allowCustomAiSkills;
          executedNotes.push(
            `Custom AI Skills ${patch.allowCustomAiSkills ? 'diaktifkan' : 'dinonaktifkan'}`,
          );
        }

        const saved = await adminSaveAppSettings({
          ...nextSettings,
          updatedBy: currentUserEmail,
        });
        setSettingsDraft(saved);
        onSettingsUpdated(saved);

        // Sync runtime limits & pricing with server
        await fetch('/api/admin/sync-settings', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            freeDailyScanLimit: saved.freeDailyScanLimit,
            freeDailyChatLimit: saved.freeDailyChatLimit,
            proMonthlyPriceIdr: saved.proMonthlyPriceIdr,
            proYearlyPriceIdr: saved.proYearlyPriceIdr,
            allowCustomAssetLookup: saved.allowCustomAssetLookup,
            allowCustomAiSkills: saved.allowCustomAiSkills,
            binanceBotAllowedUsers: saved.siteFeatures?.binanceBotAllowedUsers || [],
            adminEmails: adminMembers.map((m) => m.email),
          }),
        }).catch(() => {});
      }

      // 2. Create CMS Page
      if (result.createPage && result.createPage.title) {
        const p = result.createPage;
        const savedPage = await adminSavePage(
          {
            id: `page_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            slug: String(p.slug || toSlug(p.title || 'halaman')),
            title: String(p.title || 'Halaman Baru'),
            subtitle: String(p.subtitle || ''),
            category: normalizePageCategory(p.category),
            content: String(p.content || p.title || 'Konten halaman Solvee.'),
            status: p.status === 'draft' ? 'draft' : 'published',
            showInNav: typeof p.showInNav === 'boolean' ? p.showInNav : true,
            sortOrder: pages.length + 1,
          },
          true,
          currentUserUid,
        );
        setPages((prev) => [...prev, savedPage].sort((a, b) => a.sortOrder - b.sortOrder));
        await onPagesUpdated();
        executedNotes.push(`Halaman "${savedPage.title}" (/#page/${savedPage.slug}) diterbitkan`);
      }

      // 2b. Delete CMS Page
      if (typeof result.deletePageSlug === 'string' && result.deletePageSlug.trim()) {
        const needle = result.deletePageSlug.trim().toLowerCase();
        const matchPage = pages.find(
          (pg) =>
            pg.slug.toLowerCase() === needle ||
            pg.title.toLowerCase().includes(needle) ||
            pg.slug.toLowerCase().includes(needle),
        );
        if (matchPage) {
          await adminDeletePage(matchPage.id);
          setPages((prev) => prev.filter((pg) => pg.id !== matchPage.id));
          await onPagesUpdated();
          executedNotes.push(`Halaman "${matchPage.title}" dihapus dari website`);
        } else {
          executedNotes.push(`Halaman "${result.deletePageSlug}" tidak ditemukan`);
        }
      }

      // 3. Create Knowledge Base Entry
      if (result.createKnowledge && result.createKnowledge.title) {
        const k = result.createKnowledge;
        const savedKb = await saveKnowledgeEntry(
          {
            id: `kb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            category: (KNOWLEDGE_CATEGORIES.includes(k.category)
              ? k.category
              : 'Price Action & SMC') as KnowledgeCategory,
            agentIds: ['alpha_quant', 'price_action'],
            title: String(k.title || 'Materi Trading Baru'),
            keywords: Array.isArray(k.keywords) && k.keywords.length > 0 ? k.keywords : ['trading'],
            summary: String(k.summary || k.title || 'Ringkasan analisis pasar Solvee.'),
            insightMarkdown: String(
              k.insightMarkdown || k.summary || 'Strategi analisis multi-aset Solvee.',
            ),
            actionableTips: Array.isArray(k.actionableTips) ? k.actionableTips : [],
            relatedSymbols:
              Array.isArray(k.relatedSymbols) && k.relatedSymbols.length > 0
                ? k.relatedSymbols
                : ['BTC/USDT'],
            suggestedActionType: 'open_demo',
            suggestedActionSymbol:
              Array.isArray(k.relatedSymbols) && k.relatedSymbols[0] ? k.relatedSymbols[0] : 'BTC/USDT',
            suggestedActionLabel: 'Buka di Trading Live',
            source: 'Gemini Admin Copilot',
            hitCount: 0,
            isActive: true,
          },
          true,
          currentUserUid,
        );
        setKnowledgeEntries((prev) => [savedKb, ...prev]);
        executedNotes.push(`Materi Knowledge Base "${savedKb.title}" aktif untuk AI Chat`);
      }

      // 3b. Create Payment Method
      if (result.createPaymentMethod && result.createPaymentMethod.name) {
        const pm = result.createPaymentMethod;
        const validTypes: PaymentMethodType[] = ['qris', 'bank_transfer', 'ewallet', 'card_gateway', 'crypto'];
        const safeType: PaymentMethodType = validTypes.includes(pm.type) ? pm.type : 'bank_transfer';
        const savedPm = await adminSavePaymentMethod(
          {
            id: `pm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: String(pm.name || 'Metode Pembayaran Baru'),
            code: String(pm.code || `PM_${Date.now().toString().slice(-4)}`),
            type: safeType,
            accountNumber: String(pm.accountNumber || '0000000000'),
            accountHolder: String(pm.accountHolder || 'Solvee Digital'),
            instructions: String(pm.instructions || 'Lakukan transfer sesuai nominal dan unggah konfirmasi.'),
            isActive: true,
            sortOrder: paymentMethods.length + 1,
          },
          true,
        );
        setPaymentMethods((prev) => [...prev, savedPm].sort((a, b) => a.sortOrder - b.sortOrder));
        await onPaymentMethodsUpdated();
        executedNotes.push(`Metode pembayaran "${savedPm.name}" ditambahkan & diaktifkan`);
      }

      // 3c. Post Community Thread
      if (result.createCommunityThread && result.createCommunityThread.title && auth.currentUser) {
        const th = result.createCommunityThread;
        const authorProf = await ensureHumanCommunityProfile(
          auth.currentUser,
          currentUserEmail.split('@')[0] || 'Admin Solvee',
        );
        const validCats: CommunityCategory[] = [
          'Crypto & Web3',
          'Saham IDX',
          'Saham US',
          'Forex & Emas',
          'Analisa & Setup',
          'Curhat Trader',
        ];
        const validBiases: ThreadBias[] = ['Bullish', 'Bearish', 'Diskusi'];
        const createdThread = await createCommunityThread(authorProf, currentUserUid, {
          category: validCats.includes(th.category) ? th.category : 'Analisa & Setup',
          ticker: String(th.ticker || 'BTC/USDT'),
          bias: validBiases.includes(th.bias) ? th.bias : 'Diskusi',
          title: String(th.title),
          body: String(th.body || th.title),
        });
        executedNotes.push(`Thread komunitas "${createdThread.title}" diterbitkan secara live`);
      }

      // 4. User account & topup management action
      if (result.userAction?.type) {
        const actionType = result.userAction.type;
        const qLower = String(result.userAction.targetQuery || '').trim().toLowerCase();

        if (actionType === 'approve_topups') {
          const matchingTopups = pendingTopups.filter((reqItem) => {
            if (!qLower || qLower === 'all' || qLower === 'semua') return true;
            return (
              reqItem.userEmail.toLowerCase().includes(qLower) ||
              reqItem.userDisplayName.toLowerCase().includes(qLower) ||
              reqItem.id.toLowerCase() === qLower
            );
          });
          if (matchingTopups.length === 0) {
            executedNotes.push('Tidak ada pengajuan top up pending yang cocok untuk disetujui');
          } else {
            let approvedCount = 0;
            for (const item of matchingTopups) {
              const { topup: updatedTopup } = await adminApproveTopupRequest(
                item.id,
                currentUserEmail,
                'Disetujui otomatis melalui Gemini AI Copilot',
              );
              setTopupRequests((prev) =>
                prev.map((r) => (r.id === item.id ? updatedTopup : r)),
              );
              approvedCount++;
            }
            executedNotes.push(`${approvedCount} pengajuan top up pending berhasil disetujui`);
          }
        } else if (qLower) {
          const target = users.find(
            (u) =>
              u.email.toLowerCase() === qLower ||
              u.uid.toLowerCase() === qLower ||
              u.email.toLowerCase().includes(qLower) ||
              u.displayName.toLowerCase().includes(qLower),
          );
          if (!target) {
            executedNotes.push(`Pengguna dengan kata kunci ${result.userAction.targetQuery} tidak ditemukan`);
          } else if (actionType === 'reset_quota') {
            const today = getTodayDateStr();
            await fetch('/api/admin/reset-user-quota', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({ targetUid: target.uid }),
            });
            await adminUpdateUserAccount(target.uid, {
              dailyScanCount: 0,
              dailyScanDate: today,
              dailyChatCount: 0,
              dailyChatDate: today,
            });
            setUsers((prev) =>
              prev.map((u) =>
                u.uid === target.uid
                  ? { ...u, dailyScanCount: 0, dailyScanDate: today, dailyChatCount: 0, dailyChatDate: today }
                  : u,
              ),
            );
            executedNotes.push(`Kuota scan & chat ${target.email} direset ke 0`);
          } else if (actionType === 'grant_pro') {
            const gRes = await fetch('/api/admin/grant-pro-receipt', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({ targetUid: target.uid, durationDays: 30 }),
            });
            const gData = await gRes.json();
            if (!gRes.ok) throw new Error(gData.error || 'Gagal menerbitkan akses Pro.');
            await adminUpdateUserAccount(target.uid, {
              planTier: 'pro',
              proReceipt: gData.proReceipt,
              proExpiresAt: gData.proExpiresAt,
              paymentRef: gData.paymentRef,
            });
            setUsers((prev) =>
              prev.map((u) =>
                u.uid === target.uid
                  ? {
                      ...u,
                      planTier: 'pro',
                      proReceipt: gData.proReceipt,
                      proExpiresAt: gData.proExpiresAt,
                      paymentRef: gData.paymentRef,
                    }
                  : u,
              ),
            );
            executedNotes.push(`Akun ${target.email} diupgrade ke Pro selama 30 hari`);
          } else if (actionType === 'set_free') {
            const expiredIso = '2000-01-01T00:00:00.000Z';
            await adminUpdateUserAccount(target.uid, { planTier: 'free', proExpiresAt: expiredIso });
            setUsers((prev) =>
              prev.map((u) =>
                u.uid === target.uid ? { ...u, planTier: 'free', proExpiresAt: expiredIso } : u,
              ),
            );
            executedNotes.push(`Akun ${target.email} dikembalikan ke paket Free`);
          } else if (actionType === 'block_chat' || actionType === 'unblock_chat') {
            const blocked = actionType === 'block_chat';
            await adminUpdateUserAccount(target.uid, { isChatBlocked: blocked });
            setUsers((prev) =>
              prev.map((u) => (u.uid === target.uid ? { ...u, isChatBlocked: blocked } : u)),
            );
            executedNotes.push(`Status chat ${target.email} diubah menjadi ${blocked ? 'Diblokir' : 'Aktif'}`);
          }
        }
      }

      // 5. Analytics Report
      let analyticsText = '';
      if (result.analyticsReport) {
        analyticsText = [
          `Ringkasan Data Langsung Solvee:`,
          `- Total Pengguna: ${dashboardStats.totalUsers} (Pro: ${dashboardStats.proUsers}, Free: ${dashboardStats.freeUsers}, Konversi: ${dashboardStats.conversionPct.toFixed(1)}%)`,
          `- Total Pemindaian Hari Ini: ${dashboardStats.scansToday}x`,
          `- Total Pendapatan Order: ${formatIdr(dashboardStats.totalRevenueIdr)} (${dashboardStats.orderCount} transaksi)`,
          `- Top Up Pending: ${pendingTopups.length} pengajuan menunggu persetujuan`,
          `- Konten & Sistem: ${dashboardStats.publishedPageCount} halaman terbit, ${knowledgeEntries.length} materi Knowledge Base, ${dashboardStats.activePaymentCount} metode pembayaran aktif`,
        ].join('\n');
      }

      const rawSummary = String(result.summary || 'Perintah Gemini AI Copilot berhasil diterapkan.')
        .replace(/\*\*/g, '')
        .replace(/`/g, '');
      const actionItems: string[] =
        executedNotes.length > 0
          ? executedNotes
          : Array.isArray(result.actionsList)
          ? result.actionsList
          : [];

      const replyText = analyticsText ? `${rawSummary}\n\n${analyticsText}` : rawSummary;
      const metaLabel =
        quotaUsed === 0
          ? `${modelUsed} · Teknologi AI Canggih (${providerLabel})`
          : totalTokens
          ? `Gemini Cadangan · ${modelUsed} · ${totalTokens.toLocaleString('id-ID')} token`
          : `Gemini Cadangan · ${modelUsed}`;

      setCopilotHistory((prev) => [
        ...prev,
        {
          role: 'copilot',
          text: replyText,
          actionItems: actionItems.length > 0 ? actionItems : undefined,
          metaLabel,
        },
      ]);
      if (executedNotes.length > 0) {
        flashStatus('Perubahan AI Copilot langsung diterapkan ke seluruh website.');
      }
    } catch (err: any) {
      setCopilotHistory((prev) => [
        ...prev,
        {
          role: 'copilot',
          text: `Gagal menjalankan Gemini Copilot: ${err?.message || 'Unknown error'}`,
        },
      ]);
    } finally {
      setIsCopilotRunning(false);
    }
  };

  // Add co-admin form
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');

  useEffect(() => {
    setSettingsDraft(appSettings);
  }, [appSettings]);

  const loadAdminData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [uList, oList, pmList, pgList, admList, kbList, topupList, liveAppList, marketSubList] = await Promise.all([
        adminListUsers(),
        adminListBillingOrders(),
        adminListAllPaymentMethods(),
        adminListAllPages(),
        adminListMembers(),
        listKnowledgeEntries(true).catch(() => [] as KnowledgeEntry[]),
        adminListAllTopupRequests().catch(() => [] as TopupRequestRecord[]),
        adminListAllLiveTradingApplications().catch(() => [] as LiveTradingApplicationRecord[]),
        adminListAllMarketSubmissions().catch(() => [] as MarketSubmissionRecord[]),
      ]);
      setUsers(uList);
      setOrders(oList);
      setPaymentMethods(pmList);
      setPages(pgList);
      setAdminMembers(admList);
      setKnowledgeEntries(kbList);
      setTopupRequests(topupList);
      setLiveApplications(liveAppList);
      setMarketSubmissions(marketSubList);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal memuat data admin dari database.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
    setErrorMessage(null);
    setTimeout(() => {
      setStatusMessage((cur) => (cur === msg ? null : cur));
    }, 3500);
  };

  // Dashboard metrics
  const dashboardStats = useMemo(() => {
    const totalUsers = users.length;
    const proUsers = users.filter((u) => {
      if (u.planTier !== 'pro') return false;
      if (!u.proExpiresAt) return true;
      return new Date(u.proExpiresAt).getTime() > Date.now();
    }).length;
    const freeUsers = totalUsers - proUsers;
    const today = getTodayDateStr();
    const scansToday = users.reduce(
      (sum, u) => sum + (u.dailyScanDate === today ? u.dailyScanCount : 0),
      0,
    );
    const totalRevenueIdr = orders.reduce((sum, o) => sum + o.amountIdr, 0);
    const activePaymentCount = paymentMethods.filter((pm) => pm.isActive).length;
    const publishedPageCount = pages.filter((pg) => pg.status === 'published').length;
    const conversionPct = totalUsers > 0 ? (proUsers / totalUsers) * 100 : 0;

    return {
      totalUsers,
      proUsers,
      freeUsers,
      scansToday,
      totalRevenueIdr,
      orderCount: orders.length,
      activePaymentCount,
      publishedPageCount,
      conversionPct,
    };
  }, [users, orders, paymentMethods, pages]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      const matchesTier = userTierFilter === 'all' || u.planTier === userTierFilter;
      const matchesQuery =
        !q ||
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q);
      return matchesTier && matchesQuery;
    });
  }, [users, userSearch, userTierFilter]);

  const filteredPages = useMemo(() => {
    const q = pageSearch.trim().toLowerCase();
    return pages.filter((p) => {
      const matchesStatus = pageStatusFilter === 'all' || p.status === pageStatusFilter;
      const matchesQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [pages, pageSearch, pageStatusFilter]);

  const filteredKnowledge = useMemo(() => {
    const q = knowledgeSearch.trim().toLowerCase();
    return knowledgeEntries.filter((k) => {
      const matchesCat = knowledgeCategoryFilter === 'all' || k.category === knowledgeCategoryFilter;
      const matchesQuery =
        !q ||
        k.title.toLowerCase().includes(q) ||
        k.summary.toLowerCase().includes(q) ||
        k.keywords.some((kw) => kw.toLowerCase().includes(q)) ||
        k.relatedSymbols.some((sym) => sym.toLowerCase().includes(q));
      return matchesCat && matchesQuery;
    });
  }, [knowledgeEntries, knowledgeSearch, knowledgeCategoryFilter]);

  const handleToggleUserTier = async (target: UserProfileData) => {
    setBusyUid(target.uid);
    setErrorMessage(null);
    try {
      if (target.planTier === 'free') {
        const token = await getIdToken();
        const res = await fetch('/api/admin/grant-pro-receipt', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ targetUid: target.uid, durationDays: 30 }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menerbitkan akses Pro.');

        await adminUpdateUserAccount(target.uid, {
          planTier: 'pro',
          proReceipt: data.proReceipt,
          proExpiresAt: data.proExpiresAt,
          paymentRef: data.paymentRef,
        });
        setUsers((prev) =>
          prev.map((u) =>
            u.uid === target.uid
              ? {
                  ...u,
                  planTier: 'pro',
                  proReceipt: data.proReceipt,
                  proExpiresAt: data.proExpiresAt,
                  paymentRef: data.paymentRef,
                }
              : u,
          ),
        );
        flashStatus(`Akun ${target.email} diaktifkan ke Paket Pro (30 hari).`);
      } else {
        const expiredIso = '2000-01-01T00:00:00.000Z';
        await adminUpdateUserAccount(target.uid, {
          planTier: 'free',
          proExpiresAt: expiredIso,
        });
        setUsers((prev) =>
          prev.map((u) =>
            u.uid === target.uid ? { ...u, planTier: 'free', proExpiresAt: expiredIso } : u,
          ),
        );
        flashStatus(`Akun ${target.email} dikembalikan ke Paket Gratis.`);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal memperbarui paket pengguna.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleToggleUserLiveAccess = async (
    target: UserProfileData,
    scope: 'trade' | 'bot' | 'binance',
  ) => {
    setBusyUid(target.uid);
    setErrorMessage(null);
    const key =
      scope === 'trade'
        ? 'liveTradingAllowedUsers'
        : scope === 'bot'
          ? 'liveBotAllowedUsers'
          : 'binanceBotAllowedUsers';
    const identifier = (target.email || target.uid).trim().toLowerCase();
    const uidLower = target.uid.trim().toLowerCase();
    const currentFeatures = settingsDraft.siteFeatures || appSettings.siteFeatures || {};
    const existingList = Array.isArray(currentFeatures[key])
      ? currentFeatures[key]!.map((x) => String(x).trim().toLowerCase()).filter(Boolean)
      : [];
    const hasAccess = existingList.includes(identifier) || existingList.includes(uidLower);
    const nextList = hasAccess
      ? existingList.filter((x) => x !== identifier && x !== uidLower)
      : Array.from(new Set([...existingList, identifier]));

    try {
      const saved = await adminSaveAppSettings({
        ...settingsDraft,
        siteFeatures: {
          ...currentFeatures,
          [key]: nextList,
        },
        updatedBy: currentUserEmail,
      });

      const token = await getIdToken();
      await fetch('/api/admin/sync-settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          binanceBotAllowedUsers: saved.siteFeatures?.binanceBotAllowedUsers || [],
          adminEmails: adminMembers.map((m) => m.email),
        }),
      }).catch(() => {});

      setSettingsDraft(saved);
      onSettingsUpdated(saved);
      const scopeLabel =
        scope === 'trade'
          ? 'Trading Live'
          : scope === 'bot'
            ? 'Bot Trading Live'
            : 'Bot Connect Binance API';
      flashStatus(
        hasAccess
          ? `Akses ${scopeLabel} untuk ${target.email || target.displayName} dicabut.`
          : `Akses ${scopeLabel} untuk ${target.email || target.displayName} diaktifkan.`,
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal memperbarui izin fitur pengguna.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleResetUserQuota = async (target: UserProfileData) => {
    setBusyUid(target.uid);
    setErrorMessage(null);
    const today = getTodayDateStr();
    try {
      const token = await getIdToken();
      await fetch('/api/admin/reset-user-quota', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ targetUid: target.uid }),
      });

      await adminUpdateUserAccount(target.uid, {
        dailyScanCount: 0,
        dailyScanDate: today,
        dailyChatCount: 0,
        dailyChatDate: today,
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === target.uid
            ? { ...u, dailyScanCount: 0, dailyScanDate: today, dailyChatCount: 0, dailyChatDate: today }
            : u,
        ),
      );
      flashStatus(`Kuota harian scan & chat ${target.email} berhasil direset.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal mereset kuota pengguna.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleToggleChatBlock = async (target: UserProfileData) => {
    setBusyUid(target.uid);
    setErrorMessage(null);
    const nextBlocked = !target.isChatBlocked;
    try {
      await adminUpdateUserAccount(target.uid, {
        isChatBlocked: nextBlocked,
      });
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, isChatBlocked: nextBlocked } : u)),
      );
      flashStatus(`Status blokir chat ${target.email} diubah menjadi: ${nextBlocked ? 'Diblokir' : 'Aktif'}`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal mengubah status blokir chat.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleSavePaymentMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPayment) return;
    setIsSavingPayment(true);
    setErrorMessage(null);
    try {
      const saved = await adminSavePaymentMethod(editingPayment, editingPayment.isNew);
      setPaymentMethods((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        const next = exists
          ? prev.map((p) => (p.id === saved.id ? { ...p, ...saved } : p))
          : [...prev, saved];
        return next.sort((a, b) => a.sortOrder - b.sortOrder);
      });
      setEditingPayment(null);
      await onPaymentMethodsUpdated();
      flashStatus(`Metode pembayaran "${saved.name}" tersimpan.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menyimpan metode pembayaran.');
    } finally {
      setIsSavingPayment(false);
    }
  };

  const handleUploadQrisImage = async (file: File | null) => {
    if (!file || !editingPayment) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErrorMessage('Format gambar QRIS harus PNG, JPG, atau WebP.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage('Ukuran file gambar QRIS maksimal 2 MB.');
      return;
    }
    setIsUploadingQris(true);
    setErrorMessage(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
        reader.readAsDataURL(file);
      });
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        throw new Error('Sesi admin tidak aktif. Silakan masuk ulang.');
      }
      const res = await fetch('/api/admin/payment-methods/upload-qris', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ dataUrl }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        imageUrl?: string;
        error?: string;
      };
      if (!res.ok || !payload.imageUrl) {
        throw new Error(payload.error || 'Gagal mengunggah gambar QRIS.');
      }
      const safeUrl = sanitizeQrImageUrl(payload.imageUrl);
      setEditingPayment((prev) => (prev ? { ...prev, qrImageUrl: safeUrl } : prev));
      flashStatus('Gambar QRIS berhasil diunggah. Jangan lupa klik Simpan Metode Top Up.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal mengunggah gambar QRIS.');
    } finally {
      setIsUploadingQris(false);
    }
  };

  const handleTogglePaymentActive = async (pm: PaymentMethodConfig) => {
    try {
      const saved = await adminSavePaymentMethod({ ...pm, isActive: !pm.isActive }, false);
      setPaymentMethods((prev) => prev.map((item) => (item.id === pm.id ? { ...item, ...saved } : item)));
      await onPaymentMethodsUpdated();
      flashStatus(`Metode "${pm.name}" ${!pm.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal mengubah status metode bayar.');
    }
  };

  const handleDeletePaymentMethod = async (methodId: string) => {
    try {
      await adminDeletePaymentMethod(methodId);
      setPaymentMethods((prev) => prev.filter((p) => p.id !== methodId));
      await onPaymentMethodsUpdated();
      flashStatus('Metode pembayaran dihapus.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menghapus metode pembayaran.');
    }
  };

  const handleSeedPayments = async () => {
    setIsSavingPayment(true);
    try {
      const seeded = await adminSeedDefaultPaymentMethods();
      setPaymentMethods((prev) => {
        const map = new Map(prev.map((p) => [p.id, p]));
        for (const s of seeded) map.set(s.id, s);
        return Array.from(map.values()).sort((a, b) => a.sortOrder - b.sortOrder);
      });
      await onPaymentMethodsUpdated();
      flashStatus('Preset metode pembayaran default berhasil dimuat.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal memuat preset metode pembayaran.');
    } finally {
      setIsSavingPayment(false);
    }
  };

  const handleSavePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPage) return;
    setIsSavingPage(true);
    setErrorMessage(null);
    try {
      const saved = await adminSavePage(editingPage, editingPage.isNew, currentUserUid);
      setPages((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        const next = exists
          ? prev.map((p) => (p.id === saved.id ? { ...p, ...saved } : p))
          : [...prev, saved];
        return next.sort((a, b) => a.sortOrder - b.sortOrder);
      });
      setEditingPage(null);
      await onPagesUpdated();
      flashStatus(`Halaman "${saved.title}" berhasil disimpan.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menyimpan halaman.');
    } finally {
      setIsSavingPage(false);
    }
  };

  const handleTogglePageStatus = async (page: CustomPageItem) => {
    const nextStatus: CustomPageStatus = page.status === 'published' ? 'draft' : 'published';
    try {
      const saved = await adminSavePage({ ...page, status: nextStatus }, false, currentUserUid);
      setPages((prev) => prev.map((p) => (p.id === page.id ? { ...p, ...saved } : p)));
      await onPagesUpdated();
      flashStatus(
        `Halaman "${page.title}" sekarang berstatus ${nextStatus === 'published' ? 'Terbit' : 'Draf'}.`,
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal mengubah status halaman.');
    }
  };

  const handleDeletePage = async (pageId: string) => {
    try {
      await adminDeletePage(pageId);
      setPages((prev) => prev.filter((p) => p.id !== pageId));
      await onPagesUpdated();
      flashStatus('Halaman berhasil dihapus.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menghapus halaman.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    setErrorMessage(null);
    try {
      const saved = await adminSaveAppSettings({
        ...settingsDraft,
        freeDailyScanLimit: settingsDraft.freeDailyScanLimit,
        freeDailyChatLimit: settingsDraft.freeDailyChatLimit ?? 10,
        proMonthlyPriceIdr: settingsDraft.proMonthlyPriceIdr,
        proYearlyPriceIdr: settingsDraft.proYearlyPriceIdr,
        maintenanceBanner: settingsDraft.maintenanceBanner,
        allowCustomAssetLookup: settingsDraft.allowCustomAssetLookup,
        allowCustomAiSkills: settingsDraft.allowCustomAiSkills ?? true,
        updatedBy: currentUserEmail,
      });

      const token = await getIdToken();
      await fetch('/api/admin/sync-settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          freeDailyScanLimit: saved.freeDailyScanLimit,
          freeDailyChatLimit: saved.freeDailyChatLimit,
          proMonthlyPriceIdr: saved.proMonthlyPriceIdr,
          proYearlyPriceIdr: saved.proYearlyPriceIdr,
          allowCustomAssetLookup: saved.allowCustomAssetLookup,
          allowCustomAiSkills: saved.allowCustomAiSkills,
          binanceBotAllowedUsers: saved.siteFeatures?.binanceBotAllowedUsers || [],
          adminEmails: adminMembers.map((m) => m.email),
        }),
      });

      onSettingsUpdated(saved);
      flashStatus('Pengaturan platform berhasil diperbarui dan disinkronkan ke server.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleAddCoAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminUid.trim() || !newAdminEmail.trim()) return;
    try {
      await adminAddMember(newAdminUid.trim(), newAdminEmail.trim(), currentUserUid);
      const updated = await adminListMembers();
      setAdminMembers(updated);
      const token = await getIdToken();
      await fetch('/api/admin/sync-settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ adminEmails: updated.map((m) => m.email) }),
      });
      setNewAdminUid('');
      setNewAdminEmail('');
      flashStatus('Admin tambahan berhasil didaftarkan.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menambahkan admin.');
    }
  };

  const handleRemoveCoAdmin = async (uid: string) => {
    try {
      await adminRemoveMember(uid);
      const remaining = adminMembers.filter((m) => m.uid !== uid);
      setAdminMembers(remaining);
      const token = await getIdToken();
      await fetch('/api/admin/sync-settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ adminEmails: remaining.map((m) => m.email) }),
      });
      flashStatus('Akses admin dicabut.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal mencabut akses admin.');
    }
  };

  const handleSeedKnowledge = async (overwrite = true) => {
    setIsSeedingKnowledge(true);
    setErrorMessage(null);
    try {
      const all = await seedDefaultKnowledgeBase(currentUserUid, overwrite);
      setKnowledgeEntries(all);
      flashStatus(
        `${all.length} Knowledge Base & Insight niche Solvee berhasil disinkronkan ke Firestore (AI Chat kini ditenagai teknologi AI canggih).`,
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menyinkronkan Knowledge Base.');
    } finally {
      setIsSeedingKnowledge(false);
    }
  };

  const handleSaveKnowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingKnowledge) return;
    setIsSavingKnowledge(true);
    setErrorMessage(null);
    try {
      const keywords = editingKnowledge.keywordsText
        .split(',')
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean);
      const actionableTips = editingKnowledge.actionableTipsText
        .split('\n')
        .map((t) => t.trim())
        .filter(Boolean);
      const relatedSymbols = editingKnowledge.relatedSymbolsText
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);

      const saved = await saveKnowledgeEntry(
        {
          id: editingKnowledge.id,
          category: editingKnowledge.category,
          agentIds: editingKnowledge.agentIds.length > 0 ? editingKnowledge.agentIds : ['alpha_quant'],
          title: editingKnowledge.title,
          keywords: keywords.length > 0 ? keywords : ['trading'],
          summary: editingKnowledge.summary,
          insightMarkdown: editingKnowledge.insightMarkdown,
          actionableTips,
          relatedSymbols,
          suggestedActionType: editingKnowledge.suggestedActionType,
          suggestedActionSymbol: editingKnowledge.suggestedActionSymbol,
          suggestedActionLabel: editingKnowledge.suggestedActionLabel,
          source: editingKnowledge.source,
          hitCount: editingKnowledge.hitCount,
          isActive: editingKnowledge.isActive,
          createdByUid: editingKnowledge.createdByUid || currentUserUid,
        },
        editingKnowledge.isNew,
        currentUserUid,
      );

      setKnowledgeEntries((prev) => {
        const exists = prev.some((k) => k.id === saved.id);
        return exists ? prev.map((k) => (k.id === saved.id ? saved : k)) : [saved, ...prev];
      });
      setEditingKnowledge(null);
      flashStatus(`Insight Knowledge "${saved.title}" berhasil disimpan ke database.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menyimpan insight knowledge.');
    } finally {
      setIsSavingKnowledge(false);
    }
  };

  const handleToggleKnowledgeActive = async (entry: KnowledgeEntry) => {
    try {
      const saved = await saveKnowledgeEntry(
        { ...entry, isActive: !entry.isActive },
        false,
        currentUserUid,
      );
      setKnowledgeEntries((prev) => prev.map((item) => (item.id === entry.id ? saved : item)));
      flashStatus(`Insight "${entry.title}" ${!entry.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal mengubah status insight.');
    }
  };

  const handleDeleteKnowledge = async (entryId: string) => {
    try {
      await deleteKnowledgeEntry(entryId);
      setKnowledgeEntries((prev) => prev.filter((k) => k.id !== entryId));
      flashStatus('Insight Knowledge Base dihapus dari Firestore.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menghapus insight.');
    }
  };

  const pendingTopupsCount = useMemo(
    () => topupRequests.filter((r) => r.status === 'pending').length,
    [topupRequests],
  );

  const filteredTopups = useMemo(() => {
    let list = topupRequests;
    if (topupStatusFilter !== 'all') {
      list = list.filter((r) => r.status === topupStatusFilter);
    }
    const q = topupSearch.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (r) =>
          r.userEmail.toLowerCase().includes(q) ||
          r.userDisplayName.toLowerCase().includes(q) ||
          r.senderName.toLowerCase().includes(q) ||
          r.paymentMethodName.toLowerCase().includes(q) ||
          r.transferNote.toLowerCase().includes(q),
      );
    }
    return list;
  }, [topupRequests, topupStatusFilter, topupSearch]);

  const handleApproveTopup = async (req: TopupRequestRecord) => {
    if (processingTopupId) return;
    setProcessingTopupId(req.id);
    setErrorMessage(null);
    try {
      const res = await adminApproveTopupRequest(
        req.id,
        currentUserEmail,
        'Disetujui Admin - Saldo otomatis dikreditkan',
      );
      setTopupRequests((prev) =>
        prev.map((r) => (r.id === req.id ? res.topup : r)),
      );
      flashStatus(
        `Top up ${req.currency === 'IDR' ? formatIdr(req.amount) : `$${req.amount}`} untuk ${req.userEmail} berhasil disetujui! Saldo $${res.newBalanceUsd.toFixed(2)} USD telah aktif.`,
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menyetujui pengajuan top up.');
    } finally {
      setProcessingTopupId(null);
    }
  };

  const handleRejectTopup = async (req: TopupRequestRecord) => {
    if (processingTopupId) return;
    const reason = window.prompt(
      `Masukkan alasan penolakan top up untuk ${req.userEmail}:`,
      'Bukti transfer belum valid / belum diterima di mutasi rekening',
    );
    if (reason === null) return;
    setProcessingTopupId(req.id);
    setErrorMessage(null);
    try {
      const rejected = await adminRejectTopupRequest(
        req.id,
        currentUserEmail,
        reason.trim() || 'Ditolak Admin',
      );
      setTopupRequests((prev) =>
        prev.map((r) => (r.id === req.id ? rejected : r)),
      );
      flashStatus(`Pengajuan top up untuk ${req.userEmail} ditolak.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menolak top up.');
    } finally {
      setProcessingTopupId(null);
    }
  };

  const pendingLiveAppsCount = useMemo(
    () => liveApplications.filter((a) => a.status === 'pending').length,
    [liveApplications],
  );

  const pendingMarketSubsCount = useMemo(
    () => marketSubmissions.filter((s) => s.status === 'pending').length,
    [marketSubmissions],
  );

  const filteredLiveApplications = useMemo(() => {
    if (liveAppStatusFilter === 'all') return liveApplications;
    return liveApplications.filter((a) => a.status === liveAppStatusFilter);
  }, [liveApplications, liveAppStatusFilter]);

  const filteredMarketSubmissions = useMemo(() => {
    return marketSubmissions.filter((s) => {
      if (marketSubTypeFilter !== 'all' && s.submissionType !== marketSubTypeFilter) return false;
      if (marketSubStatusFilter !== 'all' && s.status !== marketSubStatusFilter) return false;
      return true;
    });
  }, [marketSubmissions, marketSubTypeFilter, marketSubStatusFilter]);

  const handleReviewLiveApp = async (
    app: LiveTradingApplicationRecord,
    status: 'approved' | 'rejected',
  ) => {
    if (processingLiveAppId) return;
    setProcessingLiveAppId(app.id);
    setErrorMessage(null);
    const note =
      liveAppNoteDraft[app.id]?.trim() ||
      (status === 'approved'
        ? 'KYC & Perjanjian Hukum terverifikasi — Akses Trading Live diaktifkan.'
        : 'Dokumen / identitas belum memenuhi ketentuan verifikasi KYC.');
    try {
      const updated = await adminUpdateLiveTradingApplicationStatus(
        app,
        status,
        currentUserEmail,
        note,
      );
      setLiveApplications((prev) => prev.map((item) => (item.id === app.id ? updated : item)));
      if (status === 'approved' && app.userEmail) {
        const emailLower = app.userEmail.trim().toLowerCase();
        const existingAllowed = settingsDraft.siteFeatures?.liveTradingAllowedUsers || [];
        if (emailLower && !existingAllowed.some((e) => e.toLowerCase() === emailLower)) {
          const nextSettings: AppSettingsData = {
            ...settingsDraft,
            siteFeatures: {
              ...(settingsDraft.siteFeatures || {}),
              liveTradingAllowedUsers: [...existingAllowed, emailLower],
            },
          };
          setSettingsDraft(nextSettings);
          onSettingsUpdated(nextSettings);
        }
      }
      flashStatus(
        status === 'approved'
          ? `Pengajuan Trading Live atas nama ${app.fullName} disetujui & email ditambahkan ke akses Live!`
          : `Pengajuan Trading Live atas nama ${app.fullName} ditolak.`,
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal memproses pengajuan Trading Live.');
    } finally {
      setProcessingLiveAppId(null);
    }
  };

  const handleReviewMarketSub = async (
    sub: MarketSubmissionRecord,
    status: 'approved' | 'rejected',
  ) => {
    if (processingMarketSubId) return;
    setProcessingMarketSubId(sub.id);
    setErrorMessage(null);
    const note =
      marketSubNoteDraft[sub.id]?.trim() ||
      (status === 'approved'
        ? 'Disetujui untuk tayang di katalog publik Solvee.'
        : 'Ditolak — informasi atau tautan sumber resmi belum lengkap.');
    try {
      const updated = await adminUpdateMarketSubmissionStatus(
        sub,
        status,
        currentUserEmail,
        note,
      );
      setMarketSubmissions((prev) => prev.map((item) => (item.id === sub.id ? updated : item)));
      flashStatus(
        status === 'approved'
          ? `${sub.submissionType.toUpperCase()} "${sub.title}" disetujui & tayang ke publik!`
          : `${sub.submissionType.toUpperCase()} "${sub.title}" ditolak.`,
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal memperbarui status moderasi.');
    } finally {
      setProcessingMarketSubId(null);
    }
  };

  const handleDeleteMarketSub = async (sub: MarketSubmissionRecord) => {
    if (processingMarketSubId) return;
    setProcessingMarketSubId(sub.id);
    setErrorMessage(null);
    try {
      await adminDeleteMarketSubmission(sub.id);
      setMarketSubmissions((prev) => prev.filter((item) => item.id !== sub.id));
      flashStatus(`Entri ${sub.submissionType.toUpperCase()} "${sub.title}" dihapus permanen.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menghapus pengajuan.');
    } finally {
      setProcessingMarketSubId(null);
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; group: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Dashboard', group: 'Ringkasan', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
    {
      id: 'topups',
      label: pendingTopupsCount > 0 ? `Top Up (${pendingTopupsCount})` : 'Persetujuan Top Up',
      group: 'Ringkasan',
      icon: <Wallet className="w-4 h-4 shrink-0 text-emerald-500" />,
    },
    {
      id: 'live_apps',
      label: pendingLiveAppsCount > 0 ? `Pengajuan Live (${pendingLiveAppsCount})` : 'Pengajuan Trading Live',
      group: 'Ringkasan',
      icon: <ShieldCheck className="w-4 h-4 shrink-0 text-sky-500" />,
    },
    {
      id: 'market_subs',
      label: pendingMarketSubsCount > 0 ? `Moderasi IPO/Airdrop (${pendingMarketSubsCount})` : 'Moderasi IPO & Airdrop',
      group: 'Ringkasan',
      icon: <Layers className="w-4 h-4 shrink-0 text-amber-500" />,
    },
    {
      id: 'payments',
      label: 'Kustom Metode Top Up',
      group: 'Ringkasan',
      icon: <CreditCard className="w-4 h-4 shrink-0 text-indigo-500" />,
    },
    { id: 'site_design', label: 'Branding, Tema & CSS', group: 'Tampilan & Desain', icon: <Palette className="w-4 h-4 shrink-0" /> },
    { id: 'site_hero', label: 'Hero, Promo & Footer', group: 'Tampilan & Desain', icon: <Megaphone className="w-4 h-4 shrink-0" /> },
    { id: 'site_nav', label: 'Menu & Mobile Bar', group: 'Konten & Navigasi', icon: <Menu className="w-4 h-4 shrink-0" /> },
    { id: 'site_landing', label: 'Landing Page CMS', group: 'Konten & Navigasi', icon: <Layout className="w-4 h-4 shrink-0" /> },
    { id: 'pages', label: 'Halaman Kustom (CMS)', group: 'Konten & Navigasi', icon: <FileText className="w-4 h-4 shrink-0" /> },
    { id: 'site_contact', label: 'Kontak & Sosmed', group: 'Konten & Navigasi', icon: <Mail className="w-4 h-4 shrink-0" /> },
    { id: 'site_seo', label: 'SEO & Meta Tags', group: 'Konten & Navigasi', icon: <Globe className="w-4 h-4 shrink-0" /> },
    { id: 'site_features', label: 'Fitur & Modul Global', group: 'Fitur, AI & Bisnis', icon: <Sliders className="w-4 h-4 shrink-0" /> },
    { id: 'knowledge', label: 'Knowledge Base AI', group: 'Fitur, AI & Bisnis', icon: <Database className="w-4 h-4 shrink-0 text-emerald-500" /> },
    { id: 'academy', label: 'Trader Academy & Langganan', group: 'Fitur, AI & Bisnis', icon: <GraduationCap className="w-4 h-4 shrink-0 text-amber-500" /> },
    { id: 'users', label: 'List User', group: 'Fitur, AI & Bisnis', icon: <Users className="w-4 h-4 shrink-0" /> },
    { id: 'settings', label: 'Kuota, Harga & Admin', group: 'Fitur, AI & Bisnis', icon: <Settings className="w-4 h-4 shrink-0" /> },
    { id: 'ai_copilot', label: 'AI Code Copilot', group: 'Fitur, AI & Bisnis', icon: <Sparkles className="w-4 h-4 shrink-0 text-indigo-400" /> },
  ];

  const navGroups = ['Ringkasan', 'Tampilan & Desain', 'Konten & Navigasi', 'Fitur, AI & Bisnis'];
  const isSiteControlTab =
    activeTab === 'site_design' ||
    activeTab === 'site_hero' ||
    activeTab === 'site_nav' ||
    activeTab === 'site_landing' ||
    activeTab === 'site_contact' ||
    activeTab === 'site_seo' ||
    activeTab === 'site_features';

  const isSettingsDirty = useMemo(
    () => JSON.stringify(settingsDraft) !== JSON.stringify(appSettings),
    [settingsDraft, appSettings],
  );

  const handleSaveSiteControl = async () => {
    setIsSavingSettings(true);
    setErrorMessage(null);
    try {
      const saved = await adminSaveAppSettings({
        ...settingsDraft,
        updatedBy: currentUserEmail,
      });
      setSettingsDraft(saved);
      onSettingsUpdated(saved);
      flashStatus('Semua perubahan tampilan & konfigurasi website langsung diterapkan secara live!');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Gagal menyimpan konfigurasi website.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const isPrimaryAdmin = currentUserEmail.toLowerCase() === PRIMARY_ADMIN_EMAIL;

  return (
    <div className="space-y-6">
      {/* Contextual Top Bar */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
            <span>Admin Console</span>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {navItems.find((n) => n.id === activeTab)?.label}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono truncate">{currentUserEmail}</span>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-1">
            Panel Administrasi
          </h1>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void loadAdminData()}
            disabled={isLoading}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Segarkan Data</span>
          </button>
          <button
            type="button"
            onClick={onExitAdmin}
            className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Aplikasi</span>
          </button>
        </div>
      </section>

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2"
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-medium text-rose-800 dark:text-rose-200"
        >
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Navigation (240px-ish on desktop, scrollable horizontal on mobile/tablet) */}
        <aside className="lg:col-span-3 min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5">
          <ScrollableSubMenu
            as="nav"
            ariaLabel="Menu Admin Panel"
            className="lg:hidden"
            trackClassName="gap-1"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 text-left ${
                    isActive
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </ScrollableSubMenu>
          <nav className="hidden lg:flex lg:flex-col gap-3">
            {navGroups.map((group) => (
              <div key={group} className="space-y-1">
                <div className="px-3 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {group}
                </div>
                {navItems
                  .filter((item) => item.group === group)
                  .map((item) => {
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveTab(item.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 text-left cursor-pointer ${
                          isActive
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
              </div>
            ))}
          </nav>
        </aside>

        {/* Main Workspace */}
        <div className="lg:col-span-9 min-w-0 space-y-6">
          {isSiteControlTab && (
            <AdminSiteControlPanels
              activeTab={activeTab as SiteControlTabId}
              draft={settingsDraft}
              isDirty={isSettingsDirty}
              isSaving={isSavingSettings}
              onChangeDraft={setSettingsDraft}
              onSave={handleSaveSiteControl}
              onResetVisual={handleResetVisualOverrides}
            />
          )}

          {/* 1. DASHBOARD OVERVIEW */}
          {activeTab === 'dashboard' && (
            <>
              <section className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Total Pengguna</div>
                  <div className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                    {dashboardStats.totalUsers}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                    {dashboardStats.freeUsers} Gratis · {dashboardStats.proUsers} Pro
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Konversi Paket Pro</div>
                  <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
                    {dashboardStats.conversionPct.toFixed(1)}%
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                    {dashboardStats.proUsers} pelanggan aktif
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Pemindaian Hari Ini</div>
                  <div className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                    {dashboardStats.scansToday}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                    Batas gratis {appSettings.freeDailyScanLimit}x/hari
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Pendapatan Tercatat</div>
                  <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1 truncate">
                    {formatIdr(dashboardStats.totalRevenueIdr)}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                    {dashboardStats.orderCount} transaksi · {dashboardStats.activePaymentCount} metode aktif
                  </div>
                </div>
              </section>

              {/* Quick Actions */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Aksi Cepat Admin
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {dashboardStats.publishedPageCount} halaman kustom terbit ·{' '}
                    {dashboardStats.activePaymentCount} metode pembayaran aktif
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('pages');
                      setEditingPage({
                        id: `page_${Date.now()}`,
                        slug: '',
                        title: '',
                        subtitle: '',
                        category: 'Panduan',
                        content: '## Pendahuluan\n\nTulis isi halaman di sini.',
                        status: 'published',
                        showInNav: true,
                        sortOrder: pages.length + 1,
                        isNew: true,
                      });
                    }}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Halaman Baru</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('knowledge')}
                    className="px-3.5 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Database className="w-3.5 h-3.5" />
                    <span>Knowledge Base AI ({knowledgeEntries.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('payments')}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    Kelola Payment Method
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('users')}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    Kelola User
                  </button>
                </div>
              </section>

              {/* Recent Billing Orders */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Riwayat Pembayaran Paket Pro Terbaru
                  </h2>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {orders.length} Transaksi
                  </span>
                </div>
                {orders.length === 0 ? (
                  <div className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    Belum ada transaksi pembayaran Pro yang tercatat.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 text-slate-500 dark:text-slate-400">
                          <th className="py-2.5 pl-5 pr-2">Pengguna</th>
                          <th className="py-2.5 px-2">Metode Bayar</th>
                          <th className="py-2.5 px-2">Referensi</th>
                          <th className="py-2.5 px-2 text-right">Nominal</th>
                          <th className="py-2.5 pl-2 pr-5 text-right">Tanggal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {orders.slice(0, 15).map((ord) => (
                          <tr key={ord.id}>
                            <td className="py-2.5 pl-5 pr-2">
                              <div className="font-medium text-slate-900 dark:text-slate-100">
                                {ord.userDisplayName}
                              </div>
                              <div className="text-[11px] text-slate-500">{ord.userEmail}</div>
                            </td>
                            <td className="py-2.5 px-2 text-slate-700 dark:text-slate-300">
                              {ord.paymentMethod}
                            </td>
                            <td className="py-2.5 px-2 font-mono text-slate-500">
                              {ord.paymentRef}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                              {formatIdr(ord.amountIdr)}
                            </td>
                            <td className="py-2.5 pl-2 pr-5 text-right font-mono text-slate-500 tabular-nums">
                              {new Date(ord.createdAt).toLocaleDateString('id-ID')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {/* PERSATUAN TOP UP & APPROVAL SALDO */}
          {activeTab === 'topups' && (
            <div className="space-y-6">
              {/* Quick Shortcut Banner to Custom Top-Up Method Studio */}
              <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/70 dark:bg-indigo-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-700 dark:text-slate-300">
                  <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                    Ingin menambah / mengubah rekening, QRIS, E-Wallet, atau USDT TRC-20 untuk Top Up Saldo?
                  </span>{' '}
                  Atur semua saluran secara bebas di menu Kustom Metode Top Up.
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('payments')}
                  className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Kelola Metode Top Up ({paymentMethods.filter((p) => p.isActive).length} Aktif)</span>
                </button>
              </div>

              {/* Header & KPI Summary */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Pengajuan</div>
                  <div className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100 mt-1">
                    {topupRequests.length}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">Semua riwayat top up</div>
                </div>

                <div className="rounded-xl border border-amber-300 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-4">
                  <div className="text-xs font-medium text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    Menunggu Persetujuan
                  </div>
                  <div className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-1">
                    {pendingTopupsCount}
                  </div>
                  <div className="text-[11px] text-amber-600/80 dark:text-amber-500/80 mt-0.5">
                    Membutuhkan verifikasi admin
                  </div>
                </div>

                <div className="rounded-xl border border-emerald-300 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-4">
                  <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Disetujui & Aktif
                  </div>
                  <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                    {topupRequests.filter((r) => r.status === 'approved').length}
                  </div>
                  <div className="text-[11px] text-emerald-600/80 dark:text-emerald-500/80 mt-0.5">
                    Saldo trading telah dikreditkan
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Dana Disetujui</div>
                  <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                    ${topupRequests
                      .filter((r) => r.status === 'approved')
                      .reduce((sum, r) => sum + r.amountUsd, 0)
                      .toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">USD Ekivalen siap ditradingkan</div>
                </div>
              </div>

              {/* Top Up List Section */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>Persetujuan Top Up Saldo Real Trading ({filteredTopups.length})</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Verifikasi mutasi rekening/e-wallet lalu setujui untuk menambahkan saldo real trading user
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={topupSearch}
                        onChange={(e) => setTopupSearch(e.target.value)}
                        placeholder="Cari user, pengirim, catatan..."
                        className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-56 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>
                    <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
                      {(
                        [
                          { id: 'all', label: 'Semua' },
                          { id: 'pending', label: 'Menunggu' },
                          { id: 'approved', label: 'Disetujui' },
                          { id: 'rejected', label: 'Ditolak' },
                        ] as const
                      ).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setTopupStatusFilter(item.id)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                            topupStatusFilter === item.id
                              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {filteredTopups.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    Tidak ada permohonan top up yang sesuai dengan filter.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 text-slate-500 dark:text-slate-400">
                          <th className="py-2.5 pl-5 pr-2">Pengguna</th>
                          <th className="py-2.5 px-2">Nominal Top Up</th>
                          <th className="py-2.5 px-2">Metode Pembayaran</th>
                          <th className="py-2.5 px-2">Info Pengirim & Catatan</th>
                          <th className="py-2.5 px-2">Waktu Pengajuan</th>
                          <th className="py-2.5 px-2">Status</th>
                          <th className="py-2.5 pl-2 pr-5 text-right">Aksi Verifikasi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {filteredTopups.map((req) => (
                          <tr key={req.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="py-3 pl-5 pr-2">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                {req.userDisplayName}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono">{req.userEmail}</div>
                              <div className="text-[10px] text-slate-400 font-mono">UID: {req.userId.slice(0, 10)}...</div>
                            </td>
                            <td className="py-3 px-2">
                              <div className="font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400">
                                {req.currency === 'IDR' ? formatIdr(req.amount) : `$${req.amount.toFixed(2)} USD`}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                ≈ ${req.amountUsd.toFixed(2)} USD Saldo
                              </div>
                            </td>
                            <td className="py-3 px-2">
                              <div className="font-medium text-slate-800 dark:text-slate-200">
                                {req.paymentMethodName}
                              </div>
                              <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                {req.paymentMethodCode}
                              </span>
                            </td>
                            <td className="py-3 px-2 max-w-xs">
                              <div className="text-slate-900 dark:text-slate-100 font-medium">
                                Pengirim: <span className="font-mono">{req.senderName}</span>
                              </div>
                              {req.transferNote ? (
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                  &ldquo;{req.transferNote}&rdquo;
                                </div>
                              ) : (
                                <div className="text-[10px] text-slate-400 italic mt-0.5">Tanpa catatan</div>
                              )}
                            </td>
                            <td className="py-3 px-2 text-slate-500 font-mono text-[11px]">
                              <div>{new Date(req.createdAt).toLocaleDateString('id-ID')}</div>
                              <div className="text-[10px] text-slate-400">
                                {new Date(req.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                              </div>
                            </td>
                            <td className="py-3 px-2">
                              {req.status === 'pending' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                                  <Clock className="w-3 h-3 animate-spin text-amber-600 dark:text-amber-400" />
                                  Menunggu
                                </span>
                              )}
                              {req.status === 'approved' && (
                                <div>
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                    Disetujui
                                  </span>
                                  {req.approvedBy && (
                                    <div className="text-[10px] text-slate-400 mt-1">Oleh: {req.approvedBy}</div>
                                  )}
                                </div>
                              )}
                              {req.status === 'rejected' && (
                                <div>
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                                    <XCircle className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                                    Ditolak
                                  </span>
                                  {req.adminNote && (
                                    <div className="text-[10px] text-rose-500/80 mt-1 max-w-[150px] truncate" title={req.adminNote}>
                                      {req.adminNote}
                                    </div>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="py-3 pl-2 pr-5 text-right">
                              {req.status === 'pending' ? (
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => void handleApproveTopup(req)}
                                    disabled={processingTopupId === req.id}
                                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-colors disabled:opacity-50 flex items-center gap-1"
                                  >
                                    {processingTopupId === req.id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Check className="w-3.5 h-3.5" />
                                    )}
                                    Setujui Saldo
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleRejectTopup(req)}
                                    disabled={processingTopupId === req.id}
                                    className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 transition-colors disabled:opacity-50"
                                  >
                                    Tolak
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-400 italic">Selesai diverifikasi</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* PENGAJUAN TRADING LIVE (KYC & LEGAL) */}
          {activeTab === 'live_apps' && (
            <div className="space-y-5">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-sky-500 shrink-0" />
                      <span>Verifikasi KYC &amp; Pengajuan Trading Live ({filteredLiveApplications.length})</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Menyetujui permohonan otomatis menambahkan email pengguna ke whitelist akses Trading Live.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs shrink-0">
                    {(
                      [
                        { id: 'all', label: 'Semua' },
                        { id: 'pending', label: `Pending (${pendingLiveAppsCount})` },
                        { id: 'approved', label: 'Disetujui' },
                        { id: 'rejected', label: 'Ditolak' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setLiveAppStatusFilter(f.id)}
                        className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                          liveAppStatusFilter === f.id
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredLiveApplications.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Belum ada pengajuan Trading Live yang sesuai dengan filter.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredLiveApplications.map((app) => (
                      <div key={app.id} className="p-5 space-y-3">
                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                {app.fullName}
                              </span>
                              <span className="text-xs font-mono text-slate-500">{app.userEmail}</span>
                              {app.status === 'pending' && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300">
                                  Menunggu Verifikasi
                                </span>
                              )}
                              {app.status === 'approved' && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300">
                                  Disetujui
                                </span>
                              )}
                              {app.status === 'rejected' && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300">
                                  Ditolak
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap gap-x-4 gap-y-1">
                              <span>
                                Identitas: <strong className="font-mono">{app.idType} · {app.idNumber}</strong>
                              </span>
                              <span>HP: <strong className="font-mono">{app.phoneNumber}</strong></span>
                              <span>Domisili: {app.city}, {app.province}, {app.country}</span>
                              <span>Pengalaman: {app.tradingExperience} ({app.riskTolerance})</span>
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              Sumber Dana: {app.sourceOfFunds} · Penghasilan: {app.annualIncomeRange} · Rencana Modal: {app.initialCapitalPlan}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-3">
                              <span>Instrumen: {(app.interestedInstruments || []).join(', ')}</span>
                              <span>·</span>
                              <span className="font-mono">Legal: {app.termsVersion}</span>
                              <span>·</span>
                              <span>Tanda Tangan Elektronik: <strong className="text-slate-800 dark:text-slate-200">{app.electronicSignature}</strong></span>
                              <span>·</span>
                              <span>Diajukan: {new Date(app.createdAt).toLocaleString('id-ID')}</span>
                            </div>
                            {app.notes && (
                              <div className="text-xs italic text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/60 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800">
                                Catatan Pemohon: &ldquo;{app.notes}&rdquo;
                              </div>
                            )}
                          </div>

                          <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-2 shrink-0 md:w-72">
                            <input
                              type="text"
                              value={liveAppNoteDraft[app.id] ?? app.adminNote ?? ''}
                              onChange={(e) =>
                                setLiveAppNoteDraft((prev) => ({ ...prev, [app.id]: e.target.value }))
                              }
                              placeholder="Catatan kurator / alasan keputusan..."
                              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={processingLiveAppId === app.id}
                                onClick={() => void handleReviewLiveApp(app, 'approved')}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Setujui Live
                              </button>
                              <button
                                type="button"
                                disabled={processingLiveAppId === app.id}
                                onClick={() => void handleReviewLiveApp(app, 'rejected')}
                                className="px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                              >
                                Tolak
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* MODERASI IPO & AIRDROP PUBLIK */}
          {activeTab === 'market_subs' && (
            <div className="space-y-5">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <Layers className="w-4 h-4 text-amber-500 shrink-0" />
                      <span>Moderasi Pengajuan IPO &amp; Airdrop Komunitas ({filteredMarketSubmissions.length})</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Hanya pengajuan berstatus Disetujui yang tampil di halaman publik IPO Hub dan Airdrop &amp; Event.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
                      {(['all', 'ipo', 'airdrop'] as const).map((tp) => (
                        <button
                          key={tp}
                          type="button"
                          onClick={() => setMarketSubTypeFilter(tp)}
                          className={`px-2.5 py-1 rounded-md font-medium uppercase cursor-pointer ${
                            marketSubTypeFilter === tp
                              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {tp === 'all' ? 'Semua' : tp}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
                      {(
                        [
                          { id: 'all', label: 'Semua Status' },
                          { id: 'pending', label: `Pending (${pendingMarketSubsCount})` },
                          { id: 'approved', label: 'Tayang' },
                          { id: 'rejected', label: 'Ditolak' },
                        ] as const
                      ).map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setMarketSubStatusFilter(st.id)}
                          className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                            marketSubStatusFilter === st.id
                              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {filteredMarketSubmissions.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Tidak ada pengajuan IPO atau Airdrop komunitas yang cocok dengan filter.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredMarketSubmissions.map((sub) => (
                      <div key={sub.id} className="p-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                              {sub.submissionType}
                            </span>
                            <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                              {sub.ticker} — {sub.title}
                            </span>
                            {sub.status === 'pending' && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300">
                                Menunggu Review
                              </span>
                            )}
                            {sub.status === 'approved' && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300">
                                Tayang Publik
                              </span>
                            )}
                            {sub.status === 'rejected' && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300">
                                Ditolak
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap gap-x-3 gap-y-1">
                            <span>Pasar/Jaringan: <strong>{sub.marketOrNetwork}</strong></span>
                            <span>Kategori: {sub.categoryOrSector}</span>
                            <span>Tahap/Status: {sub.stageOrStatus}</span>
                            <span>Biaya/Kurs: {sub.costOrCurrency} ({sub.numericLow} – {sub.numericHigh})</span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                            {sub.summary}
                          </p>
                          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-3">
                            <span>Pengirim: <strong>{sub.submittedByName}</strong></span>
                            <span>·</span>
                            <span>{new Date(sub.createdAt).toLocaleString('id-ID')}</span>
                            {sub.officialUrl && (
                              <>
                                <span>·</span>
                                <a
                                  href={sub.officialUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                                >
                                  <span>Verifikasi Sumber Resmi</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2 shrink-0 md:w-72">
                          <input
                            type="text"
                            value={marketSubNoteDraft[sub.id] ?? sub.adminNote ?? ''}
                            onChange={(e) =>
                              setMarketSubNoteDraft((prev) => ({ ...prev, [sub.id]: e.target.value }))
                            }
                            placeholder="Catatan moderasi..."
                            className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                          />
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={processingMarketSubId === sub.id}
                              onClick={() => void handleReviewMarketSub(sub, 'approved')}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Setujui
                            </button>
                            <button
                              type="button"
                              disabled={processingMarketSubId === sub.id}
                              onClick={() => void handleReviewMarketSub(sub, 'rejected')}
                              className="px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                            >
                              Tolak
                            </button>
                            <button
                              type="button"
                              disabled={processingMarketSubId === sub.id}
                              onClick={() => void handleDeleteMarketSub(sub)}
                              className="px-2.5 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Hapus
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* 2. LIST USER */}
          {activeTab === 'users' && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Daftar Pengguna ({filteredUsers.length})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Kelola status langganan Pro dan kuota pemindaian harian tiap pengguna
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Cari nama, email, UID..."
                      className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-52"
                    />
                  </div>
                  <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                    {(['all', 'free', 'pro'] as const).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setUserTierFilter(tier)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                          userTierFilter === tier
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {tier === 'all' ? 'Semua' : tier === 'free' ? 'Gratis' : 'Pro'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="px-5 py-10 text-center text-xs text-slate-500">
                  Tidak ada pengguna yang cocok dengan filter.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 text-slate-500 dark:text-slate-400">
                        <th className="py-2.5 pl-5 pr-2">Pengguna</th>
                        <th className="py-2.5 px-2">Paket</th>
                        <th className="py-2.5 px-2">Izin Fitur &amp; Binance</th>
                        <th className="py-2.5 px-2 text-right">Pindai Hari Ini</th>
                        <th className="py-2.5 px-2">Masa Berlaku Pro</th>
                        <th className="py-2.5 pl-2 pr-5 text-right">Aksi Admin</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {filteredUsers.map((u) => {
                        const isBusy = busyUid === u.uid;
                        const feat = settingsDraft.siteFeatures || appSettings.siteFeatures || {};
                        const emailLow = (u.email || '').trim().toLowerCase();
                        const uidLow = u.uid.trim().toLowerCase();
                        const canLiveTrade = (feat.liveTradingAllowedUsers || []).some(
                          (x) => {
                            const v = String(x).trim().toLowerCase();
                            return v === emailLow || v === uidLow;
                          },
                        );
                        const canLiveBot = (feat.liveBotAllowedUsers || []).some(
                          (x) => {
                            const v = String(x).trim().toLowerCase();
                            return v === emailLow || v === uidLow;
                          },
                        );
                        const canBinanceApi = (feat.binanceBotAllowedUsers || []).some(
                          (x) => {
                            const v = String(x).trim().toLowerCase();
                            return v === emailLow || v === uidLow;
                          },
                        );
                        return (
                          <tr key={u.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="py-3 pl-5 pr-2">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                {u.displayName}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {u.email} · <span className="font-mono">{u.uid.slice(0, 10)}</span>
                              </div>
                            </td>
                            <td className="py-3 px-2 font-medium">
                              <span
                                className={
                                  u.planTier === 'pro'
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-slate-600 dark:text-slate-400'
                                }
                              >
                                {u.planTier === 'pro' ? 'Pro Unlimited' : 'Gratis'}
                              </span>
                            </td>
                            <td className="py-3 px-2 whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5 flex-wrap">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleToggleUserLiveAccess(u, 'trade')}
                                  title="Klik untuk izinkan / cabut mode Trading Live (Akun Real)"
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                                    canLiveTrade
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                                  }`}
                                >
                                  {canLiveTrade ? 'Trade Live: ON' : 'Trade: Demo'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleToggleUserLiveAccess(u, 'bot')}
                                  title="Klik untuk izinkan / cabut mode Bot Trading Live (Akun Real)"
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                                    canLiveBot
                                      ? 'bg-sky-600 text-white border-sky-600'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-sky-500'
                                  }`}
                                >
                                  {canLiveBot ? 'Bot Live: ON' : 'Bot: Demo'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleToggleUserLiveAccess(u, 'binance')}
                                  title="Klik untuk izinkan / cabut akses Bot Trading Connect Binance API"
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                                    canBinanceApi
                                      ? 'bg-amber-600 text-white border-amber-600'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-amber-500'
                                  }`}
                                >
                                  {canBinanceApi ? 'Binance API: ON' : 'Binance: Off'}
                                </button>
                              </div>
                            </td>
                            <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                              {u.dailyScanCount} /{' '}
                              {u.planTier === 'pro' ? '∞' : appSettings.freeDailyScanLimit}
                            </td>
                            <td className="py-3 px-2 font-mono text-[11px] text-slate-500 tabular-nums">
                              {u.planTier === 'pro' && u.proExpiresAt
                                ? new Date(u.proExpiresAt).toLocaleDateString('id-ID')
                                : '—'}
                            </td>
                            <td className="py-3 pl-2 pr-5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleToggleUserTier(u)}
                                  className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium text-slate-700 dark:text-slate-200 disabled:opacity-50 inline-flex items-center gap-1"
                                >
                                  <Sparkles className="w-3 h-3 text-emerald-600" />
                                  <span>
                                    {u.planTier === 'free' ? 'Jadikan Pro' : 'Set Gratis'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleResetUserQuota(u)}
                                  title="Reset kuota pemindaian hari ini ke 0"
                                  className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium text-slate-600 dark:text-slate-300 disabled:opacity-50 inline-flex items-center gap-1"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Reset Kuota</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* 3. KUSTOM METODE TOP UP SALDO & PEMBAYARAN CHECKOUT */}
          {activeTab === 'payments' && (
            <div className="space-y-5">
              {/* Top KPI Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Total Saluran Top Up</div>
                  <div className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100 mt-1">
                    {paymentMethods.length}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">Tersimpan di Firestore</div>
                </div>
                <div className="rounded-xl border border-emerald-300 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-4">
                  <div className="text-xs text-emerald-700 dark:text-emerald-400">Aktif di Top Up & Checkout</div>
                  <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                    {paymentMethods.filter((p) => p.isActive).length}
                  </div>
                  <div className="text-[11px] text-emerald-600/80 dark:text-emerald-500/80 mt-0.5">
                    Langsung tampil ke trader
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Midtrans</div>
                  <div className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100 mt-1">
                    {paymentMethods.filter((p) => p.code.toUpperCase().includes('MIDTRANS') || p.name.toUpperCase().includes('MIDTRANS')).length}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">Snap (QRIS, VA, GoPay, OVO, Kartu)</div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Stripe</div>
                  <div className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100 mt-1">
                    {paymentMethods.filter((p) => p.code.toUpperCase().includes('STRIPE') || p.name.toUpperCase().includes('STRIPE')).length}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">Kartu kredit / debit internasional</div>
                </div>
              </div>

              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Metode Pembayaran &amp; Top Up Saldo ({paymentMethods.length})
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Aplikasi publik hanya menampilkan metode <strong>Midtrans</strong> dan <strong>Stripe</strong> di modal <strong>Top Up Saldo</strong>, <strong>Academy</strong>, dan <strong>Checkout Pro</strong>.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('topups')}
                      className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Lihat Pengajuan ({pendingTopupsCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSeedPayments()}
                      disabled={isSavingPayment}
                      className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Muat Preset Default
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingPayment({
                          id: `pm_${Date.now()}`,
                          name: '',
                          code: '',
                          type: 'card_gateway',
                          accountNumber: '',
                          accountHolder: '',
                          instructions: '',
                          isActive: true,
                          sortOrder: paymentMethods.length + 1,
                          isNew: true,
                        })
                      }
                      className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Metode Kustom</span>
                    </button>
                  </div>
                </div>

                {/* Midtrans & Stripe Payment Gateway Status Info */}
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-emerald-50/40 dark:bg-emerald-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                      <span>Metode Aktif Publik: Midtrans &amp; Stripe</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                          midtransGatewayStatus?.enabled
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {midtransGatewayStatus?.enabled
                          ? `MIDTRANS AKTIF (${midtransGatewayStatus.isProduction ? 'PRODUCTION' : 'SANDBOX'})`
                          : 'MIDTRANS MENUNGGU SECRETS'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Metode QRIS manual, Virtual Account, transfer bank, e-wallet manual, dan USDT otomatis disembunyikan dari pengguna. Webhook Midtrans:{' '}
                      <code className="font-mono text-slate-900 dark:text-slate-200 break-all">
                        {typeof window !== 'undefined'
                          ? `${window.location.origin}/api/billing/midtrans/notification`
                          : '/api/billing/midtrans/notification'}
                      </code>
                    </p>
                  </div>
                </div>

                {/* 1-Click Quick Template Presets */}
                <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/30 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Template Cepat 1-Klik (klik untuk mengisi form otomatis lalu sesuaikan detail Anda):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Midtrans (QRIS, VA, GoPay, OVO, Kartu)', code: 'MIDTRANS', type: 'card_gateway' as PaymentMethodType, acc: 'Auto-Checkout Snap Gateway', holder: 'Midtrans Payment Gateway', instr: 'Bayar instan melalui Midtrans Snap (QRIS, GoPay, OVO, DANA, ShopeePay, Virtual Account Bank, atau Kartu Kredit/Debit).' },
                      { label: 'Stripe (Kartu Kredit / Debit)', code: 'STRIPE', type: 'card_gateway' as PaymentMethodType, acc: 'Secure Stripe Checkout', holder: 'Stripe Global Payments', instr: 'Selesaikan pembayaran kartu kredit/debit Visa atau Mastercard melalui Stripe Checkout.' },
                    ].map((tpl) => (
                      <button
                        key={tpl.code}
                        type="button"
                        onClick={() =>
                          setEditingPayment({
                            id: `pm_${tpl.code.toLowerCase()}_${Date.now().toString().slice(-4)}`,
                            name: tpl.label,
                            code: tpl.code,
                            type: tpl.type,
                            accountNumber: tpl.acc,
                            accountHolder: tpl.holder,
                            instructions: tpl.instr,
                            isActive: true,
                            sortOrder: paymentMethods.length + 1,
                            isNew: true,
                          })
                        }
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 text-[11px] font-medium text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                      >
                        + {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>

                {editingPayment && (
                  <form
                    onSubmit={handleSavePaymentMethod}
                    className="p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {editingPayment.isNew ? 'Buat Metode Top Up Baru' : `Edit Metode: ${editingPayment.name}`}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setEditingPayment(null)}
                        className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                      <div className="lg:col-span-2 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div>
                            <label className="block text-slate-600 dark:text-slate-400 mb-1">
                              Nama Tampil
                            </label>
                            <input
                              required
                              type="text"
                              value={editingPayment.name}
                              onChange={(e) =>
                                setEditingPayment({ ...editingPayment, name: e.target.value })
                              }
                              placeholder="cth: Bank BCA / USDT TRC-20"
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                            />
                          </div>
                          <div>
                            <label className="block text-slate-600 dark:text-slate-400 mb-1">
                              Kode Unik
                            </label>
                            <input
                              required
                              type="text"
                              value={editingPayment.code}
                              onChange={(e) =>
                                setEditingPayment({
                                  ...editingPayment,
                                  code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '_'),
                                })
                              }
                              placeholder="cth: TRF_BCA"
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
                            />
                          </div>
                          <div>
                            <label className="block text-slate-600 dark:text-slate-400 mb-1">
                              Kategori Saluran
                            </label>
                            <select
                              value={editingPayment.type}
                              onChange={(e) =>
                                setEditingPayment({
                                  ...editingPayment,
                                  type: e.target.value as PaymentMethodType,
                                })
                              }
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                            >
                              <option value="card_gateway">Midtrans / Stripe (Gateway Pembayaran)</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-slate-600 dark:text-slate-400 mb-1">
                              No. Rekening / HP / Wallet / Link
                            </label>
                            <input
                              type="text"
                              value={editingPayment.accountNumber}
                              onChange={(e) =>
                                setEditingPayment({ ...editingPayment, accountNumber: e.target.value })
                              }
                              placeholder="cth: 880102991820 / 0812..."
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
                            />
                          </div>
                          <div>
                            <label className="block text-slate-600 dark:text-slate-400 mb-1">
                              Atas Nama / Jaringan
                            </label>
                            <input
                              type="text"
                              value={editingPayment.accountHolder}
                              onChange={(e) =>
                                setEditingPayment({ ...editingPayment, accountHolder: e.target.value })
                              }
                              placeholder="cth: PT Solvee Indonesia / TRC-20"
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                            />
                          </div>
                          <div>
                            <label className="block text-slate-600 dark:text-slate-400 mb-1">
                              Urutan Tampil
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={1000}
                              value={editingPayment.sortOrder}
                              onChange={(e) =>
                                setEditingPayment({
                                  ...editingPayment,
                                  sortOrder: Number(e.target.value),
                                })
                              }
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
                            />
                          </div>
                        </div>

                        <div className="text-xs">
                          <label className="block text-slate-600 dark:text-slate-400 mb-1">
                            Instruksi Top Up untuk Pengguna (maks 400 karakter)
                          </label>
                          <textarea
                            required
                            maxLength={400}
                            rows={2}
                            value={editingPayment.instructions}
                            onChange={(e) =>
                              setEditingPayment({ ...editingPayment, instructions: e.target.value })
                            }
                            placeholder="Jelaskan langkah transfer, jaringan wallet, atau scan QRIS bagi trader."
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          />
                        </div>

                        {/* QRIS Image Upload */}
                        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 space-y-2.5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                              <QrCode className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                              <span>
                                Gambar QRIS {editingPayment.type === 'qris' ? '(Disarankan)' : '(Opsional)'}
                              </span>
                            </div>
                            {editingPayment.qrImageUrl && (
                              <button
                                type="button"
                                onClick={() => setEditingPayment({ ...editingPayment, qrImageUrl: '' })}
                                className="text-[11px] font-medium text-rose-600 hover:underline cursor-pointer"
                              >
                                Hapus Gambar
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                            <label className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-dashed border-emerald-400 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/30 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 font-semibold cursor-pointer transition-colors">
                              {isUploadingQris ? (
                                <>
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                  <span>Mengunggah...</span>
                                </>
                              ) : (
                                <>
                                  <Upload className="w-4 h-4" />
                                  <span>Upload Gambar QRIS (PNG/JPG/WebP)</span>
                                </>
                              )}
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                disabled={isUploadingQris}
                                className="sr-only"
                                onChange={(e) => {
                                  const f = e.target.files?.[0] || null;
                                  void handleUploadQrisImage(f);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            <input
                              type="text"
                              value={editingPayment.qrImageUrl || ''}
                              onChange={(e) =>
                                setEditingPayment({
                                  ...editingPayment,
                                  qrImageUrl: e.target.value,
                                })
                              }
                              placeholder="Atau tempel URL https://... gambar QRIS"
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-[11px] text-slate-900 dark:text-slate-100"
                            />
                          </div>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            Maksimal 2 MB. File diverifikasi otomatis di server dan ditampilkan di seluruh modal Top Up & Upgrade Pro.
                          </p>
                        </div>
                      </div>

                      {/* Live Preview of how it renders in User Top-Up Modal */}
                      <div className="rounded-xl border border-emerald-300 dark:border-emerald-800/70 bg-white dark:bg-slate-900 p-4 space-y-2.5 text-xs self-start">
                        <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-bold">
                          Preview Modal Top Up Trader
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                            {editingPayment.name || 'Nama Metode Top Up'}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-600 dark:text-slate-300">
                            {editingPayment.code || 'KODE'}
                          </span>
                        </div>
                        {sanitizeQrImageUrl(editingPayment.qrImageUrl) && (
                          <QrisImageBox
                            url={editingPayment.qrImageUrl}
                            label={editingPayment.name || 'QRIS'}
                            accountHolder={editingPayment.accountHolder}
                            compact
                          />
                        )}
                        <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5 space-y-1">
                          <div className="text-[10px] text-slate-500">Rekening / Tujuan Transfer</div>
                          <div className="font-mono font-bold text-slate-900 dark:text-emerald-300 break-all">
                            {editingPayment.accountNumber || '0000-0000-0000'}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400">
                            a.n. {editingPayment.accountHolder || 'Nama Penerima'}
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                          {editingPayment.instructions || 'Instruksi transfer Anda akan muncul di sini.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editingPayment.isActive}
                          onChange={(e) =>
                            setEditingPayment({ ...editingPayment, isActive: e.target.checked })
                          }
                          className="accent-emerald-600 rounded"
                        />
                        <span>Aktifkan pada Modal Top Up Saldo & Halaman Checkout Pro</span>
                      </label>
                      <button
                        type="submit"
                        disabled={isSavingPayment}
                        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {isSavingPayment && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>Simpan Metode Top Up</span>
                      </button>
                    </div>
                  </form>
                )}

                {paymentMethods.length === 0 ? (
                  <div className="px-5 py-10 text-center space-y-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Belum ada metode top up tersimpan di database. Pilih salah satu <strong>Template Cepat 1-Klik</strong> di atas atau klik <strong>Tambah Metode Kustom</strong>.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 text-slate-500 dark:text-slate-400">
                          <th className="py-2.5 pl-5 pr-2">Urut</th>
                          <th className="py-2.5 px-2">Metode & Kode</th>
                          <th className="py-2.5 px-2">Kategori</th>
                          <th className="py-2.5 px-2">Rekening / Tujuan</th>
                          <th className="py-2.5 px-2">Status</th>
                          <th className="py-2.5 pl-2 pr-5 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {paymentMethods.map((pm, idx) => (
                          <tr key={pm.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="py-3 pl-5 pr-2 font-mono text-slate-500">
                              <div className="inline-flex items-center gap-1">
                                <span>{pm.sortOrder}</span>
                                <div className="flex flex-col leading-none">
                                  <button
                                    type="button"
                                    disabled={idx === 0 || isSavingPayment}
                                    onClick={async () => {
                                      const prevPm = paymentMethods[idx - 1];
                                      if (!prevPm) return;
                                      setIsSavingPayment(true);
                                      try {
                                        await Promise.all([
                                          adminSavePaymentMethod({ ...pm, sortOrder: Math.max(0, prevPm.sortOrder) }, false),
                                          adminSavePaymentMethod({ ...prevPm, sortOrder: pm.sortOrder + 1 }, false),
                                        ]);
                                        const refreshed = await adminListAllPaymentMethods();
                                        setPaymentMethods(refreshed);
                                        await onPaymentMethodsUpdated();
                                      } finally {
                                        setIsSavingPayment(false);
                                      }
                                    }}
                                    className="text-[9px] hover:text-emerald-600 disabled:opacity-30 cursor-pointer"
                                    title="Naikkan Urutan"
                                  >
                                    ▲
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === paymentMethods.length - 1 || isSavingPayment}
                                    onClick={async () => {
                                      const nextPm = paymentMethods[idx + 1];
                                      if (!nextPm) return;
                                      setIsSavingPayment(true);
                                      try {
                                        await Promise.all([
                                          adminSavePaymentMethod({ ...pm, sortOrder: nextPm.sortOrder + 1 }, false),
                                          adminSavePaymentMethod({ ...nextPm, sortOrder: Math.max(0, pm.sortOrder) }, false),
                                        ]);
                                        const refreshed = await adminListAllPaymentMethods();
                                        setPaymentMethods(refreshed);
                                        await onPaymentMethodsUpdated();
                                      } finally {
                                        setIsSavingPayment(false);
                                      }
                                    }}
                                    className="text-[9px] hover:text-emerald-600 disabled:opacity-30 cursor-pointer"
                                    title="Turunkan Urutan"
                                  >
                                    ▼
                                  </button>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-2">
                              <div className="flex items-center gap-2">
                                {sanitizeQrImageUrl(pm.qrImageUrl) && (
                                  <img
                                    src={sanitizeQrImageUrl(pm.qrImageUrl)}
                                    alt={`QR ${pm.name}`}
                                    className="w-8 h-8 rounded border border-slate-200 dark:border-slate-700 bg-white object-contain p-0.5 shrink-0"
                                  />
                                )}
                                <div>
                                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                                    {pm.name}
                                  </div>
                                  <div className="font-mono text-[11px] text-slate-500">
                                    {pm.code}
                                    {sanitizeQrImageUrl(pm.qrImageUrl) ? ' · QR Terunggah' : ''}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-2">
                              <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-700 dark:text-slate-300">
                                {pm.type === 'bank_transfer'
                                  ? 'BANK / VA'
                                  : pm.type === 'qris'
                                  ? 'QRIS'
                                  : pm.type === 'ewallet'
                                  ? 'E-WALLET'
                                  : 'GATEWAY / CRYPTO'}
                              </span>
                            </td>
                            <td className="py-3 px-2">
                              <div className="font-mono text-slate-800 dark:text-slate-200 max-w-[200px] truncate">
                                {pm.accountNumber || '—'}
                              </div>
                              <div className="text-[11px] text-slate-500">{pm.accountHolder}</div>
                            </td>
                            <td className="py-3 px-2">
                              <button
                                type="button"
                                onClick={() => void handleTogglePaymentActive(pm)}
                                className={`text-xs font-semibold hover:underline cursor-pointer ${
                                  pm.isActive
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-slate-400'
                                }`}
                              >
                                {pm.isActive ? '● Aktif' : '○ Nonaktif'}
                              </button>
                            </td>
                            <td className="py-3 pl-2 pr-5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingPayment({
                                      id: `pm_copy_${Date.now()}`,
                                      name: `${pm.name} (Salinan)`,
                                      code: `${pm.code}_2`.slice(0, 38),
                                      type: pm.type,
                                      accountNumber: pm.accountNumber,
                                      accountHolder: pm.accountHolder,
                                      instructions: pm.instructions,
                                      qrImageUrl: pm.qrImageUrl,
                                      isActive: false,
                                      sortOrder: paymentMethods.length + 1,
                                      isNew: true,
                                    })
                                  }
                                  title="Duplikasi Metode"
                                  className="p-1 text-slate-400 hover:text-indigo-500 cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingPayment({ ...pm, isNew: false })}
                                  aria-label={`Edit ${pm.name}`}
                                  className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeletePaymentMethod(pm.id)}
                                  aria-label={`Hapus ${pm.name}`}
                                  className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* 4. LIST PAGES (CUSTOM PAGES BUILDER) */}
          {activeTab === 'pages' && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Daftar Halaman ({filteredPages.length})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Buat, sunting, dan terbitkan halaman baru (Panduan, Edukasi, Legal, Pengumuman) ke aplikasi
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={pageSearch}
                      onChange={(e) => setPageSearch(e.target.value)}
                      placeholder="Cari judul / slug..."
                      className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-44"
                    />
                  </div>
                  <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                    {(['all', 'published', 'draft'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setPageStatusFilter(st)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                          pageStatusFilter === st
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {st === 'all' ? 'Semua' : st === 'published' ? 'Terbit' : 'Draf'}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingPage({
                        id: `page_${Date.now()}`,
                        slug: '',
                        title: '',
                        subtitle: '',
                        category: 'Panduan',
                        content:
                          '## Ringkasan\n\nJelaskan panduan atau informasi penting bagi trader di sini.\n\n- Poin pertama\n- Poin kedua',
                        status: 'published',
                        showInNav: true,
                        sortOrder: pages.length + 1,
                        isNew: true,
                      })
                    }
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Halaman</span>
                  </button>
                </div>
              </div>

              {editingPage && (
                <form
                  onSubmit={handleSavePage}
                  className="p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {editingPage.isNew ? 'Buat Halaman Baru' : 'Sunting Halaman'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingPage(null)}
                      className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      Batal
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-600 dark:text-slate-400 mb-1">
                        Judul Halaman
                      </label>
                      <input
                        required
                        type="text"
                        value={editingPage.title}
                        onChange={(e) => {
                          const title = e.target.value;
                          setEditingPage({
                            ...editingPage,
                            title,
                            slug: editingPage.isNew ? toSlug(title) : editingPage.slug,
                          });
                        }}
                        placeholder="cth: Panduan Manajemen Risiko"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 dark:text-slate-400 mb-1">
                        Slug URL (/page/...)
                      </label>
                      <input
                        required
                        type="text"
                        value={editingPage.slug}
                        onChange={(e) =>
                          setEditingPage({
                            ...editingPage,
                            slug: toSlug(e.target.value),
                          })
                        }
                        placeholder="panduan-risiko"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="sm:col-span-2">
                      <label className="block text-slate-600 dark:text-slate-400 mb-1">
                        Subjudul / Ringkasan Singkat
                      </label>
                      <input
                        type="text"
                        value={editingPage.subtitle}
                        onChange={(e) =>
                          setEditingPage({ ...editingPage, subtitle: e.target.value })
                        }
                        placeholder="Deskripsi singkat di bawah judul halaman"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 dark:text-slate-400 mb-1">
                        Kategori
                      </label>
                      <select
                        value={editingPage.category}
                        onChange={(e) =>
                          setEditingPage({
                            ...editingPage,
                            category: e.target.value as CustomPageCategory,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      >
                        <option value="Panduan">Panduan</option>
                        <option value="Edukasi">Edukasi</option>
                        <option value="Produk">Produk</option>
                        <option value="Pengumuman">Pengumuman</option>
                        <option value="Legal">Legal</option>
                      </select>
                    </div>
                  </div>

                  <div className="text-xs">
                    <label className="block text-slate-600 dark:text-slate-400 mb-1">
                      Konten Halaman (gunakan ## untuk subjudul, - untuk daftar poin)
                    </label>
                    <textarea
                      required
                      rows={7}
                      value={editingPage.content}
                      onChange={(e) =>
                        setEditingPage({ ...editingPage, content: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-xs leading-relaxed"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <select
                        value={editingPage.status}
                        onChange={(e) =>
                          setEditingPage({
                            ...editingPage,
                            status: e.target.value as CustomPageStatus,
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      >
                        <option value="published">Terbitkan (Published)</option>
                        <option value="draft">Simpan sebagai Draf</option>
                      </select>

                      <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editingPage.showInNav}
                          onChange={(e) =>
                            setEditingPage({ ...editingPage, showInNav: e.target.checked })
                          }
                          className="accent-emerald-600 rounded"
                        />
                        <span>Tampilkan di bilah navigasi halaman</span>
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={isSavingPage}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      {isSavingPage && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Simpan Halaman</span>
                    </button>
                  </div>
                </form>
              )}

              {filteredPages.length === 0 ? (
                <div className="px-5 py-10 text-center space-y-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Belum ada halaman kustom. Klik Tambah Halaman untuk membuat halaman baru yang bisa langsung dibuka pengguna.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 text-slate-500 dark:text-slate-400">
                        <th className="py-2.5 pl-5 pr-2">Judul & Slug</th>
                        <th className="py-2.5 px-2">Kategori</th>
                        <th className="py-2.5 px-2">Navigasi</th>
                        <th className="py-2.5 px-2">Status</th>
                        <th className="py-2.5 pl-2 pr-5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {filteredPages.map((pg) => (
                        <tr key={pg.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 pl-5 pr-2">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {pg.title}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500">
                              /page/{pg.slug}
                            </div>
                          </td>
                          <td className="py-3 px-2 text-slate-600 dark:text-slate-300">
                            {pg.category}
                          </td>
                          <td className="py-3 px-2 text-slate-600 dark:text-slate-300">
                            {pg.showInNav ? 'Tampil' : 'Tersembunyi'}
                          </td>
                          <td className="py-3 px-2">
                            <button
                              type="button"
                              onClick={() => void handleTogglePageStatus(pg)}
                              className={`font-medium hover:underline ${
                                pg.status === 'published'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {pg.status === 'published' ? 'Terbit' : 'Draf'}
                            </button>
                          </td>
                          <td className="py-3 pl-2 pr-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onOpenCustomPage(pg)}
                                className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>Buka</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPage({ ...pg, isNew: false })}
                                aria-label={`Edit ${pg.title}`}
                                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeletePage(pg.id)}
                                aria-label={`Hapus ${pg.title}`}
                                className="p-1 text-slate-400 hover:text-rose-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {activeTab === 'academy' && (
            <AdminAcademyPanel
              getIdToken={getIdToken}
              onNotice={flashStatus}
              onError={(msg) => setErrorMessage(msg)}
            />
          )}

          {/* 4B. KNOWLEDGE BASE AI (ZERO-QUOTA CHAT ENGINE) */}
          {activeTab === 'knowledge' && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-emerald-500" />
                      <span>Database Knowledge & Insight Niche ({knowledgeEntries.length})</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Seluruh percakapan AI Agent mengambil jawaban terverifikasi dari koleksi Firestore ini dengan dukungan teknologi AI canggih.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isSeedingKnowledge}
                      onClick={() => void handleSeedKnowledge(true)}
                      className="px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      {isSeedingKnowledge ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Database className="w-3.5 h-3.5" />
                      )}
                      <span>Kumpulkan & Sinkronkan 20 Insight Niche</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingKnowledge({
                          id: `kb_${Date.now()}`,
                          category: 'Quant & StatArb',
                          agentIds: ['alpha_quant'],
                          title: '',
                          keywordsText: 'trading, setup, strategi',
                          summary: '',
                          insightMarkdown: '### Analisis & Strategi\n\nTulis insight mendalam di sini...',
                          actionableTipsText: 'Gunakan manajemen risiko 1-2% per posisi.',
                          relatedSymbolsText: 'BTCUSDT, BBCA.JK',
                          suggestedActionType: 'open_demo',
                          suggestedActionSymbol: 'BTCUSDT',
                          suggestedActionLabel: 'Buka di Trading Live',
                          source: 'Solvee Research Desk',
                          hitCount: 0,
                          isActive: true,
                          createdByUid: currentUserUid,
                          isNew: true,
                        })
                      }
                      className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Knowledge</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={knowledgeSearch}
                      onChange={(e) => setKnowledgeSearch(e.target.value)}
                      placeholder="Cari judul, kata kunci, ticker..."
                      className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-56"
                    />
                  </div>
                  <select
                    value={knowledgeCategoryFilter}
                    onChange={(e) =>
                      setKnowledgeCategoryFilter(e.target.value as 'all' | KnowledgeCategory)
                    }
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="all">Semua Kategori ({knowledgeEntries.length})</option>
                    {KNOWLEDGE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {editingKnowledge && (
                <form
                  onSubmit={handleSaveKnowledge}
                  className="p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-4 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {editingKnowledge.isNew ? 'Tambah Insight Knowledge Base' : 'Sunting Insight Knowledge Base'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingKnowledge(null)}
                      className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      Batal
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-slate-600 dark:text-slate-400 mb-1">Judul Insight</label>
                      <input
                        required
                        type="text"
                        value={editingKnowledge.title}
                        onChange={(e) =>
                          setEditingKnowledge({ ...editingKnowledge, title: e.target.value })
                        }
                        placeholder="cth: Strategi Breakout Volume & Order Block Crypto 4H"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 dark:text-slate-400 mb-1">Kategori</label>
                      <select
                        value={editingKnowledge.category}
                        onChange={(e) =>
                          setEditingKnowledge({
                            ...editingKnowledge,
                            category: e.target.value as KnowledgeCategory,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      >
                        {KNOWLEDGE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-600 dark:text-slate-400 mb-1">
                      AI Agent Terkait (pilih minimal 1)
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {AGENT_PERSONA_OPTIONS.map((ag) => {
                        const checked = editingKnowledge.agentIds.includes(ag.id);
                        return (
                          <label
                            key={ag.id}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer ${
                              checked
                                ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...editingKnowledge.agentIds, ag.id]
                                  : editingKnowledge.agentIds.filter((id) => id !== ag.id);
                                setEditingKnowledge({
                                  ...editingKnowledge,
                                  agentIds: next.length > 0 ? next : [ag.id],
                                });
                              }}
                              className="accent-emerald-600"
                            />
                            <span>{ag.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-600 dark:text-slate-400 mb-1">
                        Kata Kunci Pencarian (pisahkan dengan koma)
                      </label>
                      <input
                        required
                        type="text"
                        value={editingKnowledge.keywordsText}
                        onChange={(e) =>
                          setEditingKnowledge({ ...editingKnowledge, keywordsText: e.target.value })
                        }
                        placeholder="z-score, breakout, btc, eth, risk"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 dark:text-slate-400 mb-1">
                        Ticker Aset Terkait (pisahkan koma)
                      </label>
                      <input
                        type="text"
                        value={editingKnowledge.relatedSymbolsText}
                        onChange={(e) =>
                          setEditingKnowledge({
                            ...editingKnowledge,
                            relatedSymbolsText: e.target.value,
                          })
                        }
                        placeholder="BTCUSDT, ETHUSDT, BBCA.JK"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-600 dark:text-slate-400 mb-1">
                      Ringkasan Singkat (min. 10 karakter)
                    </label>
                    <input
                      required
                      type="text"
                      value={editingKnowledge.summary}
                      onChange={(e) =>
                        setEditingKnowledge({ ...editingKnowledge, summary: e.target.value })
                      }
                      placeholder="Ringkasan inti insight yang langsung dibaca user..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 dark:text-slate-400 mb-1">
                      Konten Insight Markdown (min. 20 karakter)
                    </label>
                    <textarea
                      required
                      rows={6}
                      value={editingKnowledge.insightMarkdown}
                      onChange={(e) =>
                        setEditingKnowledge({
                          ...editingKnowledge,
                          insightMarkdown: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-600 dark:text-slate-400 mb-1">
                        Tips Praktis (1 baris per poin)
                      </label>
                      <textarea
                        rows={3}
                        value={editingKnowledge.actionableTipsText}
                        onChange={(e) =>
                          setEditingKnowledge({
                            ...editingKnowledge,
                            actionableTipsText: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-slate-600 dark:text-slate-400">
                        Tombol Aksi & Sumber Referensi
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={editingKnowledge.suggestedActionType}
                          onChange={(e) =>
                            setEditingKnowledge({
                              ...editingKnowledge,
                              suggestedActionType: e.target.value as KnowledgeEntry['suggestedActionType'],
                            })
                          }
                          className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        >
                          <option value="none">Tanpa Tombol</option>
                          <option value="open_demo">Trading Demo</option>
                          <option value="open_quant">Quant Lab</option>
                          <option value="open_report">Laporan Keuangan</option>
                        </select>
                        <input
                          type="text"
                          value={editingKnowledge.suggestedActionSymbol}
                          onChange={(e) =>
                            setEditingKnowledge({
                              ...editingKnowledge,
                              suggestedActionSymbol: e.target.value.toUpperCase(),
                            })
                          }
                          placeholder="Simbol (BTCUSDT)"
                          className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <input
                        type="text"
                        value={editingKnowledge.source}
                        onChange={(e) =>
                          setEditingKnowledge({ ...editingKnowledge, source: e.target.value })
                        }
                        placeholder="Sumber (cth: Solvee Quant Desk)"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingKnowledge.isActive}
                        onChange={(e) =>
                          setEditingKnowledge({ ...editingKnowledge, isActive: e.target.checked })
                        }
                        className="accent-emerald-600 rounded"
                      />
                      <span>Aktif digunakan oleh AI Agents</span>
                    </label>
                    <button
                      type="submit"
                      disabled={isSavingKnowledge}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      {isSavingKnowledge && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Simpan Knowledge</span>
                    </button>
                  </div>
                </form>
              )}

              {filteredKnowledge.length === 0 ? (
                <div className="px-5 py-10 text-center space-y-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Belum ada data Knowledge Base di Firestore atau filter tidak cocok. Klik tombol{" "}
                    <span className="font-semibold text-emerald-500">Kumpulkan & Sinkronkan 20 Insight Niche</span>{" "}
                    untuk mengisi database secara instan.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 text-slate-500 dark:text-slate-400">
                        <th className="py-2.5 pl-5 pr-2">Judul & Kata Kunci</th>
                        <th className="py-2.5 px-2">Kategori</th>
                        <th className="py-2.5 px-2 text-right">Hit Chat</th>
                        <th className="py-2.5 px-2">Status</th>
                        <th className="py-2.5 pl-2 pr-5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {filteredKnowledge.map((kb) => (
                        <tr key={kb.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 pl-5 pr-2 max-w-md">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {kb.title}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate mt-0.5">
                              {kb.keywords.slice(0, 6).join(', ')}
                            </div>
                          </td>
                          <td className="py-3 px-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {kb.category}
                          </td>
                          <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {kb.hitCount}
                          </td>
                          <td className="py-3 px-2">
                            <button
                              type="button"
                              onClick={() => void handleToggleKnowledgeActive(kb)}
                              className={`font-medium hover:underline ${
                                kb.isActive
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-400'
                              }`}
                            >
                              {kb.isActive ? 'Aktif' : 'Nonaktif'}
                            </button>
                          </td>
                          <td className="py-3 pl-2 pr-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingKnowledge({
                                    id: kb.id,
                                    category: kb.category,
                                    agentIds: kb.agentIds,
                                    title: kb.title,
                                    keywordsText: kb.keywords.join(', '),
                                    summary: kb.summary,
                                    insightMarkdown: kb.insightMarkdown,
                                    actionableTipsText: kb.actionableTips.join('\n'),
                                    relatedSymbolsText: kb.relatedSymbols.join(', '),
                                    suggestedActionType: kb.suggestedActionType,
                                    suggestedActionSymbol: kb.suggestedActionSymbol,
                                    suggestedActionLabel: kb.suggestedActionLabel,
                                    source: kb.source,
                                    hitCount: kb.hitCount,
                                    isActive: kb.isActive,
                                    createdByUid: kb.createdByUid,
                                    isNew: false,
                                  })
                                }
                                aria-label={`Edit ${kb.title}`}
                                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteKnowledge(kb.id)}
                                aria-label={`Hapus ${kb.title}`}
                                className="p-1 text-slate-400 hover:text-rose-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* 5. SETTINGS & ADMIN ACCESS */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              <form
                onSubmit={handleSaveSettings}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Pengaturan Kuota, Harga & Aplikasi
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Perubahan batas harian dan harga paket Pro langsung berlaku pada server dan halaman checkout
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block text-slate-600 dark:text-slate-400 mb-1">
                      Batas Pindai Gratis / Hari
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={settingsDraft.freeDailyScanLimit}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          freeDailyScanLimit: Math.max(1, Math.min(50, Number(e.target.value))),
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 dark:text-slate-400 mb-1">
                      Batas Chat AI Gratis / Hari (Default: 10)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={settingsDraft.freeDailyChatLimit ?? 10}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          freeDailyChatLimit: Math.max(1, Math.min(100, Number(e.target.value))),
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 dark:text-slate-400 mb-1">
                      Harga Pro Bulanan (IDR)
                    </label>
                    <input
                      type="number"
                      min={1000}
                      step={1000}
                      value={settingsDraft.proMonthlyPriceIdr}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          proMonthlyPriceIdr: Math.max(1000, Number(e.target.value)),
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 dark:text-slate-400 mb-1">
                      Harga Pro Tahunan (IDR)
                    </label>
                    <input
                      type="number"
                      min={1000}
                      step={1000}
                      value={settingsDraft.proYearlyPriceIdr}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          proYearlyPriceIdr: Math.max(1000, Number(e.target.value)),
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.allowCustomAiSkills ?? true}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          allowCustomAiSkills: e.target.checked,
                        })
                      }
                      className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                    />
                    <span>Izinkan Pengguna Membuat Custom AI Skills di Halaman Agent Chat</span>
                  </label>
                </div>

                <div className="text-xs">
                  <label className="block text-slate-600 dark:text-slate-400 mb-1">
                    Banner Pengumuman Global (opsional, kosongkan jika tidak dipakai)
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={settingsDraft.maintenanceBanner}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, maintenanceBanner: e.target.value })
                    }
                    placeholder="cth: Promo Diskon Paket Pro Tahunan tersedia minggu ini."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsDraft.allowCustomAssetLookup}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        allowCustomAssetLookup: e.target.checked,
                      })
                    }
                    className="accent-emerald-600 rounded"
                  />
                  <span>Izinkan pengguna Paket Gratis memakai fitur Analisa Aset Kustom</span>
                </label>

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={isSavingSettings}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    {isSavingSettings && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Simpan Pengaturan Platform</span>
                  </button>
                </div>
              </form>

              {/* Co-Admins Management */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-emerald-600" />
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Hak Akses Admin
                  </h2>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Admin utama permanen: <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{PRIMARY_ADMIN_EMAIL}</span>
                </p>

                {isPrimaryAdmin && (
                  <form onSubmit={handleAddCoAdmin} className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <input
                      required
                      type="text"
                      value={newAdminUid}
                      onChange={(e) => setNewAdminUid(e.target.value)}
                      placeholder="UID pengguna Firebase"
                      className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-slate-900 dark:text-slate-100"
                    />
                    <input
                      required
                      type="email"
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder="Email Google terverifikasi"
                      className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold"
                    >
                      Tambah Co-Admin
                    </button>
                  </form>
                )}

                {adminMembers.length > 0 && (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {adminMembers.map((adm) => (
                      <div key={adm.uid} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {adm.email}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">{adm.uid}</div>
                        </div>
                        {isPrimaryAdmin && (
                          <button
                            type="button"
                            onClick={() => void handleRemoveCoAdmin(adm.uid)}
                            className="text-xs text-rose-600 hover:underline"
                          >
                            Cabut Akses
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* 6. AI FEATURE & CODE COPILOT */}
          {activeTab === 'ai_copilot' && (
            <div className="rounded-xl border border-indigo-500/30 bg-slate-900 text-slate-100 p-6 space-y-6 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-emerald-400" /> AI Code & Feature Copilot (API AI Publik Gratis)
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Menggunakan pool API AI publik gratis (Groq, OpenRouter, GitHub Models, OVHcloud Free, Pollinations Free, LLM7 Free). Setiap prompt langsung mengubah tampilan, tema warna, CSS, judul hero, widget promo, menu, halaman CMS, hingga aturan platform secara live.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <select
                    value={copilotProvider}
                    onChange={(e) => setCopilotProvider(e.target.value)}
                    aria-label="Pilih Provider AI Copilot"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800 text-[11px] font-medium text-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="auto">API AI Publik Gratis (Auto)</option>
                    <option value="ovh_free">OVHcloud Free</option>
                    <option value="pollinations_free">Pollinations Free</option>
                    <option value="llm7_free">LLM7 Free</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleResetVisualOverrides()}
                    disabled={isCopilotRunning}
                    className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Tampilan Default</span>
                  </button>
                  <span className="text-xs font-mono text-emerald-300">
                    API AI Publik Gratis
                  </span>
                </div>
              </div>

              {/* Active Live Override Summary */}
              {(settingsDraft.customCss ||
                (settingsDraft.accentColor && settingsDraft.accentColor !== 'emerald') ||
                (settingsDraft.surfaceTheme && settingsDraft.surfaceTheme !== 'auto') ||
                settingsDraft.promoWidgetTitle ||
                settingsDraft.heroTitleOverride ||
                settingsDraft.maintenanceBanner ||
                settingsDraft.hiddenNavCsv) && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-4 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-emerald-200">
                  <span className="font-semibold text-emerald-300">Modifikasi Live Aktif:</span>
                  {settingsDraft.brandName && settingsDraft.brandName !== 'Solvee' && (
                    <span>Brand: {settingsDraft.brandName}</span>
                  )}
                  {settingsDraft.accentColor && settingsDraft.accentColor !== 'emerald' && (
                    <span>Aksen: {settingsDraft.accentColor}</span>
                  )}
                  {settingsDraft.surfaceTheme && settingsDraft.surfaceTheme !== 'auto' && (
                    <span>Tema: {settingsDraft.surfaceTheme}</span>
                  )}
                  {settingsDraft.promoWidgetTitle && (
                    <span>Widget: {settingsDraft.promoWidgetTitle}</span>
                  )}
                  {settingsDraft.customCss && (
                    <span>Custom CSS ({settingsDraft.customCss.length} char)</span>
                  )}
                  {settingsDraft.hiddenNavCsv && (
                    <span>Menu Tersembunyi: {settingsDraft.hiddenNavCsv}</span>
                  )}
                </div>
              )}

              {/* Chat History Feed */}
              <div className="space-y-4 max-h-[420px] overflow-y-auto pr-2">
                {copilotHistory.map((h, i) => {
                  const isAdminMsg = h.role === 'admin';
                  return (
                    <div key={i} className={`flex gap-3 ${isAdminMsg ? 'justify-end' : 'justify-start'}`}>
                      {!isAdminMsg && (
                        <div className="w-8 h-8 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0 mt-1">
                          <Sparkles className="w-4 h-4" />
                        </div>
                      )}
                      <div className={`max-w-[85%] rounded-2xl p-4 space-y-2 text-xs leading-relaxed ${
                        isAdminMsg
                          ? 'bg-indigo-600 text-white rounded-tr-none'
                          : 'bg-slate-950 border border-slate-800 text-slate-200 rounded-tl-none shadow-lg'
                      }`}>
                        <div className="whitespace-pre-wrap font-sans">{h.text}</div>
                        {h.actionItems && h.actionItems.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-slate-800 space-y-1 text-[11px] text-emerald-300">
                            {h.actionItems.map((note, idx) => (
                              <div key={idx} className="flex items-start gap-1.5">
                                <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>{note}</span>
                              </div>
                            ))}
                          </div>
                        )}
                        {h.metaLabel && (
                          <div className="pt-1 text-[10px] font-mono text-slate-500">
                            {h.metaLabel}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                {isCopilotRunning && (
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 animate-spin">
                      <Loader2 className="w-4 h-4" />
                    </div>
                    <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 text-xs text-slate-400">
                      AI Copilot sedang memproses prompt dan menyuntikkan perubahan langsung ke website...
                    </div>
                  </div>
                )}
              </div>

              {/* Quick Prompts */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-400">Contoh Prompt Instan (Klik untuk isi):</p>
                <div className="flex flex-wrap gap-2">
                  {[
                    'Ubah tema website jadi hitam pekat OLED dengan aksen ungu neon dan tambahkan efek glow halus di semua card',
                    'Ganti judul hero menjadi Terminal Trading AI Institusional dan pasang widget promo Diskon VIP Pro 40% dengan tombol ke Upgrade Pro',
                    'Pasang banner pengumuman hijau: Sinyal Altcoin & Makro FOMC Minggu Ini Telah Rilis!',
                    'Ubah batas chat gratis jadi 25x, harga Pro bulanan jadi 79rb, dan buat thread komunitas bullish tentang BTCUSDT',
                    'Setujui semua top up pending dan laporkan statistik platform saat ini',
                    'Kembalikan semua tampilan visual dan CSS ke pengaturan default',
                  ].map((qp, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCopilotPrompt(qp)}
                      className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1.5 rounded-xl border border-slate-700 transition-colors text-left cursor-pointer"
                    >
                      {qp}
                    </button>
                  ))}
                </div>
              </div>

              {/* Prompt Input Form */}
              <form onSubmit={handleRunAiCopilot} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-800">
                <input
                  type="text"
                  value={copilotPrompt}
                  onChange={(e) => setCopilotPrompt(e.target.value)}
                  placeholder="Ketik perintah apa saja untuk mengubah tampilan, fitur, konten, atau aturan website secara instan..."
                  className="flex-1 min-w-0 bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  disabled={isCopilotRunning}
                />
                <button
                  type="submit"
                  disabled={isCopilotRunning || !copilotPrompt.trim()}
                  className="px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 text-white font-medium text-xs shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <span>Terapkan Instan</span>
                  <Sparkles className="w-4 h-4" />
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
