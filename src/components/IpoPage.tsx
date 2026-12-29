import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  Building2,
  Calculator,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Landmark,
  Layers,
  LineChart,
  Newspaper,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { IPO_SECTORS, IPO_SEED_ITEMS } from '../data/ipoSeed';
import {
  GLOBAL_COUNTRY_IPOS,
  IPO_COUNTRIES_CATALOG,
  inferIpoCountryMeta,
} from '../data/ipoGlobalCountries';
import type {
  IpoCurrency,
  IpoItem,
  IpoLiveNewsItem,
  IpoLiveQuote,
  IpoMarket,
  IpoRegion,
  IpoStage,
  IpoWatchlistEntry,
} from '../types/ipo';
import type { MarketSubmissionRecord } from '../types/trading';
import {
  adminDeleteMarketSubmission,
  listApprovedMarketSubmissions,
  submitMarketSubmission,
} from '../lib/firebase';

const VALID_IPO_STAGES: IpoStage[] = ['Pre-IPO', 'Bookbuilding', 'Offering', 'Listed'];

function mapSubmissionToIpo(sub: MarketSubmissionRecord): IpoItem & { submissionId?: string } {
  const market: IpoMarket =
    sub.marketOrNetwork === 'IDX'
      ? 'IDX'
      : sub.marketOrNetwork === 'US'
        ? 'US'
        : 'Global';
  const stage: IpoStage = VALID_IPO_STAGES.includes(sub.stageOrStatus as IpoStage)
    ? (sub.stageOrStatus as IpoStage)
    : 'Bookbuilding';
  const currency: IpoCurrency =
    sub.costOrCurrency === 'IDR' || market === 'IDX' ? 'IDR' : 'USD';
  const safeUrl =
    safeExternalUrl(sub.officialUrl) ||
    (market === 'IDX' ? 'https://www.e-ipo.co.id' : 'https://www.sec.gov');
  const ticker = (sub.ticker || 'TBA').toUpperCase();

  return {
    id: sub.id,
    submissionId: sub.id,
    ticker,
    yahooSymbol: market === 'IDX' ? `${ticker.replace('*', '')}.JK` : ticker.replace('*', ''),
    companyName: sub.title || ticker,
    shortTagline: sub.summary || `Pengajuan IPO komunitas (${sub.submittedByName})`,
    market,
    exchange:
      market === 'IDX'
        ? 'BEI · e-IPO Komunitas'
        : market === 'US'
          ? 'NASDAQ/NYSE · Komunitas'
          : `${sub.marketOrNetwork || 'Bursa Global'} · Komunitas`,
    sector: sub.categoryOrSector || 'Umum',
    subSector: `Kontribusi ${sub.submittedByName || 'Komunitas'}`,
    stage,
    dataStatus: 'Estimasi Indikatif',
    listingDate: 'Sesuai jadwal prospektus',
    bookbuildingWindow: 'Pantau prospektus',
    offeringWindow: 'Pantau prospektus',
    hqLocation: market === 'IDX' ? 'Indonesia' : 'Global',
    websiteUrl: safeUrl,
    prospectusUrl: safeUrl,
    prospectusSourceLabel: market === 'IDX' ? 'e-IPO / Kurasi Komunitas' : 'Filing / Kurasi Komunitas',
    summary: sub.summary || `${sub.title} disetujui kurator untuk radar IPO publik Solvee.`,
    businessModel: 'Lengkapi rincian model bisnis setelah mengunduh prospektus resmi.',
    competitiveMoat: ['Pantau keunggulan kompetitif dan pangsa pasar pada dokumen prospektus.'],
    revenueMix: [{ segment: 'Segmen Utama', percent: 100 }],
    supportingNarratives: [
      {
        headline: 'Radar Kurasi Komunitas Solvee',
        catalyst: sub.summary || 'Menunggu rilis laporan keuangan dan harga final bookbuilding.',
        horizon: 'Menengah',
      },
    ],
    macroTailwinds: ['Selalu sesuaikan dengan siklus suku bunga dan sektor industri terkait.'],
    tamNote: 'Diverifikasi oleh tim kurator.',
    bullCase: ['Pantau pertumbuhan pendapatan & katalis prospektus.'],
    bearCase: ['Perhatikan risiko valuasi dan likuiditas pasca-listing.'],
    riskFactors: [
      {
        category: 'Kelengkapan Data',
        severity: 'Menengah',
        description: 'Selalu verifikasi informasi harga final & penjamin emisi pada prospektus resmi.',
      },
    ],
    useOfProceeds: [
      { label: 'Sesuai Prospektus Resmi', percent: 100, detail: 'Verifikasi porsi CAPEX vs modal kerja.' },
    ],
    offering: {
      priceLow: Number(sub.numericLow || 0),
      priceHigh: Number(sub.numericHigh || sub.numericLow || 0),
      currency,
      lotSize: market === 'IDX' ? 100 : 1,
      sharesOfferedLabel: 'Pantau prospektus',
      freeFloatPct: 0,
      grossProceedsLabel: 'Pantau prospektus',
      impliedValuationLabel: 'Belum dihitung',
      marketCapLabel: 'Pantau prospektus',
      boardOrExchange: market === 'IDX' ? 'BEI' : 'Global',
      lockUpPeriod: 'Pantau prospektus',
      greenshoeOption: 'Pantau prospektus',
      dividendPolicy: 'Pantau prospektus',
      underwriters: [{ name: 'Verifikasi di e-IPO / Filing', role: 'Lead', trackRecord: '-' }],
    },
    timeline: [
      { label: 'Disetujui Kurator', date: formatRelativeDate(sub.createdAt), status: 'done' },
      { label: 'Verifikasi Prospektus', date: 'Berikutnya', status: 'active' },
    ],
    financialUnitLabel: market === 'IDX' ? 'Miliar IDR' : 'Juta USD',
    financials: [],
    peers: [],
    founders: [],
    majorShareholders: [],
    milestones: [
      {
        year: String(new Date().getFullYear()),
        title: 'Tayang via Moderasi Kurator',
        detail: sub.summary || 'Diajukan oleh komunitas Solvee.',
        type: 'regulatory',
      },
    ],
    scorecard: { fundamental: 72, valuation: 72, underwriter: 70, industryGrowth: 74, governance: 72, liquidityRisk: 70 },
    analystVerdict: 'Gunakan tautan prospektus untuk memverifikasi valuasi, penggunaan dana, dan profil pengendali.',
    keyQuestion: 'Apakah harga penawaran memberikan margin of safety dibanding emiten sejenis?',
    isCustom: true,
    createdAt: sub.createdAt,
  };
}

const WATCHLIST_STORAGE_KEY = 'bullscope_ipo_watchlist_v1';
const AUTO_REFRESH_SECONDS = 45;

type MainTab = 'catalog' | 'countries' | 'watchlist' | 'calendar' | 'calculator' | 'news';
type DrawerTab = 'overview' | 'prospectus' | 'founders' | 'peers';

export interface IpoPageProps {
  user?: any;
  isAdmin?: boolean;
  onRequireSignIn?: () => void;
  onOpenTickerInScanner?: (ticker: string) => void;
  onOpenFinancials?: () => void;
  onRequestManualRefresh?: (isManual: boolean) => Promise<Record<string, string> | null>;
}

function safeExternalUrl(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function computeAvgScore(ipo: IpoItem): number {
  const s = ipo.scorecard;
  return Math.round(
    (s.fundamental + s.valuation + s.underwriter + s.industryGrowth + s.governance + s.liquidityRisk) / 6,
  );
}

const CURRENCY_SYMBOL_MAP: Record<string, string> = {
  IDR: 'Rp',
  USD: '$',
  HKD: 'HK$',
  GBP: '£',
  EUR: '€',
  JPY: '¥',
  CNY: '¥',
  INR: '₹',
  SGD: 'S$',
  AUD: 'A$',
  KRW: '₩',
  CAD: 'C$',
  CHF: 'CHF ',
  SAR: 'SAR ',
  AED: 'AED ',
  MYR: 'RM',
  THB: '฿',
  BRL: 'R$',
  TWD: 'NT$',
};

function formatPrice(val: number, currency: IpoCurrency | string): string {
  if (!Number.isFinite(val) || val <= 0) return 'Belum ditetapkan';
  const cur = String(currency || 'USD').toUpperCase();
  if (cur === 'IDR' || cur === 'JPY' || cur === 'KRW') {
    const sym = CURRENCY_SYMBOL_MAP[cur] || `${cur} `;
    return `${sym}${Math.round(val).toLocaleString(cur === 'IDR' ? 'id-ID' : 'en-US')}`;
  }
  const sym = CURRENCY_SYMBOL_MAP[cur] || `${cur} `;
  return `${sym}${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatRelativeDate(raw: string): string {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function stageTone(stage: IpoStage): string {
  switch (stage) {
    case 'Offering':
      return 'text-amber-700 dark:text-amber-400';
    case 'Bookbuilding':
      return 'text-sky-700 dark:text-sky-400';
    case 'Listed':
      return 'text-emerald-700 dark:text-emerald-400';
    default:
      return 'text-slate-600 dark:text-slate-400';
  }
}

function severityTone(sev: 'Tinggi' | 'Menengah' | 'Rendah'): string {
  if (sev === 'Tinggi') return 'text-rose-700 dark:text-rose-400';
  if (sev === 'Menengah') return 'text-amber-700 dark:text-amber-400';
  return 'text-emerald-700 dark:text-emerald-400';
}

function parseMemoLines(markdown: string): React.ReactNode[] {
  const lines = markdown.split('\n');
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-2" />;
    if (trimmed.startsWith('### ')) {
      return (
        <h4 key={i} className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-3 first:mt-0">
          {trimmed.slice(4)}
        </h4>
      );
    }
    if (trimmed.startsWith('#### ')) {
      return (
        <h5 key={i} className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-2.5">
          {trimmed.slice(5)}
        </h5>
      );
    }
    if (trimmed.startsWith('- ')) {
      const content = trimmed.slice(2);
      const parts = content.split(/(\*\*[^*]+\*\*)/g);
      return (
        <div key={i} className="flex gap-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          <span className="text-emerald-600 dark:text-emerald-400 shrink-0">•</span>
          <span>
            {parts.map((part, idx) =>
              part.startsWith('**') && part.endsWith('**') ? (
                <strong key={idx} className="font-semibold text-slate-900 dark:text-slate-100">
                  {part.slice(2, -2)}
                </strong>
              ) : (
                <React.Fragment key={idx}>{part}</React.Fragment>
              ),
            )}
          </span>
        </div>
      );
    }
    const italicOnly = trimmed.startsWith('_') && trimmed.endsWith('_') && trimmed.length > 2;
    if (italicOnly) {
      return (
        <p key={i} className="text-[11px] italic text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
          {trimmed.slice(1, -1)}
        </p>
      );
    }
    const parts = trimmed.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={i} className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
        {parts.map((part, idx) =>
          part.startsWith('**') && part.endsWith('**') ? (
            <strong key={idx} className="font-semibold text-slate-900 dark:text-slate-100">
              {part.slice(2, -2)}
            </strong>
          ) : (
            <React.Fragment key={idx}>{part}</React.Fragment>
          ),
        )}
      </p>
    );
  });
}

function downloadCsv(filename: string, rows: string[][]) {
  const escaped = rows
    .map((r) =>
      r
        .map((cell) => {
          const s = String(cell ?? '').replace(/"/g, '""');
          return `"${s}"`;
        })
        .join(','),
    )
    .join('\n');
  const blob = new Blob([escaped], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const IpoPage: React.FC<IpoPageProps> = ({
  user,
  isAdmin = false,
  onRequireSignIn,
  onOpenTickerInScanner,
  onOpenFinancials,
  onRequestManualRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<MainTab>('catalog');
  const [marketFilter, setMarketFilter] = useState<'ALL' | IpoMarket>('ALL');
  const [regionFilter, setRegionFilter] = useState<'ALL' | IpoRegion>('ALL');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'auto' | 'curated'>('ALL');
  const [stageFilter, setStageFilter] = useState<'ALL' | IpoStage>('ALL');
  const [sectorFilter, setSectorFilter] = useState<string>('Semua Sektor');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'score' | 'market' | 'stage' | 'name'>('score');
  const [newsMarketFilter, setNewsMarketFilter] = useState<'ALL' | 'IDX' | 'Global'>('ALL');

  const [marketIpos, setMarketIpos] = useState<IpoItem[]>([]);
  const [isSubmittingIpo, setIsSubmittingIpo] = useState(false);
  const [submissionNotice, setSubmissionNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listApprovedMarketSubmissions('ipo')
      .then((records) => {
        if (!active) return;
        setMarketIpos(records.map(mapSubmissionToIpo));
      })
      .catch((err) => {
        console.error('Failed to load approved IPO submissions:', err);
      });
    return () => {
      active = false;
    };
  }, []);

  const [watchlist, setWatchlist] = useState<Record<string, IpoWatchlistEntry>>(() => {
    try {
      const raw = localStorage.getItem(WATCHLIST_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore
    }
    // Starter watchlist for immediate value
    return {
      'idx-superbank': {
        ipoId: 'idx-superbank',
        addedAt: new Date().toISOString(),
        targetEntryPrice: 'Tunggu bookbuilding OJK',
        plannedLots: '50',
        note: 'Pantau tren NPL dan titik impas bulanan di prospektus awal.',
        alertStage: true,
      },
      'us-klarna': {
        ipoId: 'us-klarna',
        addedAt: new Date().toISOString(),
        targetEntryPrice: 'Bandingkan EV/Sales vs AFRM',
        plannedLots: '10',
        note: 'F-1 sudah diajukan; pantau pricing final NYSE.',
        alertStage: true,
      },
    };
  });

  const [selectedIpoId, setSelectedIpoId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('overview');
  const [showAddModal, setShowAddModal] = useState(false);

  // Live quotes, news & auto-detected global IPOs from backend
  const [liveQuotes, setLiveQuotes] = useState<Record<string, IpoLiveQuote>>({});
  const [liveNews, setLiveNews] = useState<IpoLiveNewsItem[]>([]);
  const [autoDetectedIpos, setAutoDetectedIpos] = useState<IpoItem[]>([]);
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState<boolean>(true);
  const [countdownSec, setCountdownSec] = useState<number>(AUTO_REFRESH_SECONDS);
  const [autoNotice, setAutoNotice] = useState<string | null>(null);
  const [isLoadingLive, setIsLoadingLive] = useState(false);
  const [liveUpdatedAt, setLiveUpdatedAt] = useState<string | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);

  // AI Memo state
  const [memoById, setMemoById] = useState<
    Record<string, { memo: string; engine: string; isFallback: boolean; generatedAt: string }>
  >({});
  const [memoLoadingId, setMemoLoadingId] = useState<string | null>(null);

  // Calculator state
  const [calcIpoId, setCalcIpoId] = useState<string>('idx-fore');
  const [calcMarketMode, setCalcMarketMode] = useState<'IDX' | 'US'>('IDX');
  const [calcOfferPrice, setCalcOfferPrice] = useState<string>('188');
  const [calcBudget, setCalcBudget] = useState<string>('10000000');
  const [calcAllotmentPct, setCalcAllotmentPct] = useState<number>(35);
  const [calcFeePct, setCalcFeePct] = useState<number>(0.25);

  // Custom IPO form state
  const [newTicker, setNewTicker] = useState('');
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newMarket, setNewMarket] = useState<IpoMarket>('IDX');
  const [newStage, setNewStage] = useState<IpoStage>('Bookbuilding');
  const [newSector, setNewSector] = useState('Teknologi');
  const [newPriceLow, setNewPriceLow] = useState('');
  const [newPriceHigh, setNewPriceHigh] = useState('');
  const [newProspectusUrl, setNewProspectusUrl] = useState('');
  const [newNote, setNewNote] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(watchlist));
    } catch {
      // ignore
    }
  }, [watchlist]);

  const allIpos = useMemo(() => {
    const mergedRaw = [...autoDetectedIpos, ...marketIpos, ...IPO_SEED_ITEMS, ...GLOBAL_COUNTRY_IPOS];
    const seen = new Set<string>();
    const out: IpoItem[] = [];
    for (const raw of mergedRaw) {
      if (!raw?.id || seen.has(raw.id)) continue;
      seen.add(raw.id);
      const meta = inferIpoCountryMeta(raw);
      out.push({
        ...raw,
        country: raw.country || meta.country,
        countryCode: raw.countryCode || meta.countryCode,
        region: raw.region || meta.region,
      });
    }
    return out;
  }, [autoDetectedIpos, marketIpos]);

  const selectedIpo = useMemo(
    () => allIpos.find((item) => item.id === selectedIpoId) || null,
    [allIpos, selectedIpoId],
  );

  const fetchLiveData = useCallback(async (forceRefresh = false, isManual = false) => {
    let extraHeaders: Record<string, string> = {};
    if (isManual && onRequestManualRefresh) {
      const hdrs = await onRequestManualRefresh(true);
      if (!hdrs) return;
      extraHeaders = hdrs;
    }
    setIsLoadingLive(true);
    setLiveError(null);
    try {
      const url = `/api/ipos/live${forceRefresh ? '?refresh=1' : ''}`;
      const res = await fetch(url, { cache: 'no-store', headers: extraHeaders });
      if (!res.ok) throw new Error('Gagal memuat umpan live IPO global');
      const data = await res.json();
      if (data?.quotes && typeof data.quotes === 'object') {
        setLiveQuotes(data.quotes);
      }
      if (Array.isArray(data?.news)) {
        setLiveNews(data.news);
      }
      if (Array.isArray(data?.autoDetectedIpos)) {
        setAutoDetectedIpos((prev) => {
          const prevIds = new Set(prev.map((p) => p.id));
          const incoming = data.autoDetectedIpos as IpoItem[];
          const brandNew = incoming.filter((i) => !prevIds.has(i.id));
          if (brandNew.length > 0 && prev.length > 0) {
            setAutoNotice(`${brandNew.length} IPO terbaru dari bursa global otomatis ditambahkan.`);
          } else if (Number(data?.newlyAddedCount) > 0 && prev.length === 0) {
            setAutoNotice(`${incoming.length} IPO live terbaru berhasil disinkronkan otomatis dari seluruh negara.`);
          }
          return incoming;
        });
      }
      setLiveUpdatedAt(data?.updatedAt || new Date().toISOString());
      setCountdownSec(AUTO_REFRESH_SECONDS);
    } catch (err: any) {
      setLiveError(err?.message || 'Umpan berita live sedang tidak tersedia.');
    } finally {
      setIsLoadingLive(false);
    }
  }, [onRequestManualRefresh]);

  useEffect(() => {
    void fetchLiveData(false, false);
  }, [fetchLiveData]);

  // Automatic live sync every 45 seconds to ingest newly announced/filed global IPOs
  useEffect(() => {
    if (!autoRefreshEnabled) return;
    const timer = setInterval(() => {
      setCountdownSec((prev) => {
        if (prev <= 1) {
          void fetchLiveData(true, false);
          return AUTO_REFRESH_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [autoRefreshEnabled, fetchLiveData]);

  const toggleWatchlist = useCallback((ipo: IpoItem) => {
    setWatchlist((prev) => {
      const next = { ...prev };
      if (next[ipo.id]) {
        delete next[ipo.id];
      } else {
        next[ipo.id] = {
          ipoId: ipo.id,
          addedAt: new Date().toISOString(),
          targetEntryPrice:
            ipo.offering.finalPrice && ipo.offering.finalPrice > 0
              ? String(ipo.offering.finalPrice)
              : ipo.offering.priceHigh > 0
                ? String(ipo.offering.priceHigh)
                : '',
          plannedLots: ipo.market === 'IDX' ? '20' : '5',
          note: '',
          alertStage: true,
        };
      }
      return next;
    });
  }, []);

  const updateWatchlistField = useCallback(
    (ipoId: string, field: keyof IpoWatchlistEntry, value: string | boolean) => {
      setWatchlist((prev) => {
        const existing = prev[ipoId];
        if (!existing) return prev;
        return {
          ...prev,
          [ipoId]: {
            ...existing,
            [field]: value,
          },
        };
      });
    },
    [],
  );

  const openIpoDetail = useCallback((ipo: IpoItem, initialTab: DrawerTab = 'overview') => {
    setSelectedIpoId(ipo.id);
    setDrawerTab(initialTab);
  }, []);

  const handleGenerateMemo = useCallback(async (ipo: IpoItem) => {
    setMemoLoadingId(ipo.id);
    try {
      const res = await fetch('/api/ipos/memo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ipo }),
      });
      if (!res.ok) throw new Error('Gagal membuat memo');
      const data = await res.json();
      setMemoById((prev) => ({
        ...prev,
        [ipo.id]: {
          memo: String(data.memo || ''),
          engine: String(data.engine || 'Analis Lokal'),
          isFallback: Boolean(data.isFallback),
          generatedAt: String(data.generatedAt || new Date().toISOString()),
        },
      }));
    } catch {
      setMemoById((prev) => ({
        ...prev,
        [ipo.id]: {
          memo: 'Memo riset belum dapat dimuat saat ini. Silakan coba beberapa saat lagi.',
          engine: 'Sistem',
          isFallback: true,
          generatedAt: new Date().toISOString(),
        },
      }));
    } finally {
      setMemoLoadingId(null);
    }
  }, []);

  const handleCreateCustomIpo = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTicker = newTicker.trim().toUpperCase().replace(/[^A-Z0-9.\-*]/g, '');
    const cleanName = newCompanyName.trim();
    if (!cleanTicker || !cleanName) return;

    if (!user) {
      onRequireSignIn?.();
      setSubmissionNotice('Silakan login terlebih dahulu untuk mengajukan atau menambahkan IPO ke radar publik.');
      return;
    }

    const pLow = Math.max(0, Number(newPriceLow) || 0);
    const pHigh = Math.max(pLow, Number(newPriceHigh) || pLow);
    const safeUrl = safeExternalUrl(newProspectusUrl) || (newMarket === 'IDX' ? 'https://www.e-ipo.co.id' : 'https://www.sec.gov');
    const id = `custom-${Date.now()}`;
    const newItem: IpoItem = {
      id,
      ticker: cleanTicker,
      yahooSymbol: newMarket === 'IDX' ? `${cleanTicker.replace('*', '')}.JK` : cleanTicker.replace('*', ''),
      companyName: cleanName,
      shortTagline: newNote.trim() || 'Entri IPO kustom yang ditambahkan ke radar pantauan pribadi.',
      market: newMarket,
      exchange: newMarket === 'IDX' ? 'BEI · e-IPO Kustom' : newMarket === 'US' ? 'NASDAQ/NYSE · Kustom' : 'Bursa Global · Kustom',
      sector: newSector.trim() || 'Umum',
      subSector: 'Pantauan Kustom',
      stage: newStage,
      dataStatus: 'Estimasi Indikatif',
      listingDate: 'Sesuai jadwal prospektus',
      bookbuildingWindow: 'Pantau prospektus',
      offeringWindow: 'Pantau prospektus',
      hqLocation: newMarket === 'IDX' ? 'Indonesia' : 'Global',
      websiteUrl: safeUrl,
      prospectusUrl: safeUrl,
      prospectusSourceLabel: newMarket === 'IDX' ? 'e-IPO / Sumber Kustom' : 'SEC / Sumber Kustom',
      summary: newNote.trim() || `${cleanName} ditambahkan secara manual ke watchlist IPO Solvee untuk pemantauan lanjutan.`,
      businessModel: 'Lengkapi rincian model bisnis setelah mengunduh prospektus awal.',
      competitiveMoat: ['Pantau keunggulan kompetitif dan pangsa pasar pada dokumen prospektus.'],
      revenueMix: [{ segment: 'Segmen Utama (Belum Diisi)', percent: 100 }],
      supportingNarratives: [
        {
          headline: 'Pantauan Kustom Pengguna',
          catalyst: newNote.trim() || 'Menunggu rilis laporan keuangan dan harga final bookbuilding.',
          horizon: 'Menengah',
        },
      ],
      macroTailwinds: ['Selalu sesuaikan dengan siklus suku bunga dan sektor industri terkait.'],
      tamNote: 'Belum dilengkapi.',
      bullCase: ['Isi katalis pertumbuhan utama berdasarkan riset prospektus.'],
      bearCase: ['Isi risiko utama dan sensitivitas valuasi.'],
      riskFactors: [
        {
          category: 'Kelengkapan Data',
          severity: 'Menengah',
          description: 'Entri kustom ini memerlukan verifikasi manual langsung dari dokumen resmi.',
        },
      ],
      useOfProceeds: [
        { label: 'Sesuai Prospektus Resmi', percent: 100, detail: 'Verifikasi porsi CAPEX vs pembayaran utang/modal kerja.' },
      ],
      offering: {
        priceLow: pLow,
        priceHigh: pHigh,
        currency: newMarket === 'IDX' ? 'IDR' : 'USD',
        lotSize: newMarket === 'IDX' ? 100 : 1,
        sharesOfferedLabel: 'Pantau prospektus',
        freeFloatPct: 0,
        grossProceedsLabel: 'Pantau prospektus',
        impliedValuationLabel: 'Belum dihitung',
        marketCapLabel: 'Pantau prospektus',
        boardOrExchange: newMarket === 'IDX' ? 'BEI' : 'US / Global',
        lockUpPeriod: 'Pantau prospektus',
        greenshoeOption: 'Pantau prospektus',
        dividendPolicy: 'Pantau prospektus',
        underwriters: [{ name: 'Verifikasi di e-IPO / Filing', role: 'Lead', trackRecord: '-' }],
      },
      timeline: [
        { label: 'Ditambahkan ke Radar', date: new Date().toLocaleDateString('id-ID'), status: 'done' },
        { label: 'Verifikasi Prospektus', date: 'Berikutnya', status: 'active' },
      ],
      financialUnitLabel: newMarket === 'IDX' ? 'Miliar IDR' : 'Juta USD',
      financials: [],
      peers: [],
      founders: [],
      majorShareholders: [],
      milestones: [
        { year: String(new Date().getFullYear()), title: 'Masuk Watchlist Kustom', detail: newNote.trim() || 'Ditambahkan pengguna.', type: 'regulatory' },
      ],
      scorecard: { fundamental: 70, valuation: 70, underwriter: 70, industryGrowth: 70, governance: 70, liquidityRisk: 70 },
      analystVerdict: 'Gunakan tautan prospektus untuk memverifikasi valuasi, penggunaan dana, dan profil pengendali.',
      keyQuestion: 'Apakah harga penawaran memberikan margin of safety dibanding emiten sejenis?',
      isCustom: true,
      createdAt: new Date().toISOString(),
    };

    setIsSubmittingIpo(true);
    try {
      const saved = await submitMarketSubmission({
        submissionType: 'ipo',
        submittedByUid: user.uid,
        submittedByName: user.displayName || user.email?.split('@')[0] || 'Investor Solvee',
        title: cleanName,
        ticker: cleanTicker,
        marketOrNetwork: newMarket,
        categoryOrSector: newSector.trim() || 'Umum',
        stageOrStatus: newStage,
        costOrCurrency: newMarket === 'IDX' ? 'IDR' : 'USD',
        numericLow: pLow,
        numericHigh: pHigh,
        officialUrl: safeUrl,
        summary: newNote.trim() || `IPO ${cleanTicker} (${newMarket}) diajukan untuk radar komunitas`,
        autoApprove: isAdmin,
        reviewerEmail: user.email || '',
      });

      const mapped = mapSubmissionToIpo(saved);

      if (saved.status === 'approved') {
        setMarketIpos((prev) => [mapped, ...prev]);
        setWatchlist((prev) => ({
          ...prev,
          [saved.id]: {
            ipoId: saved.id,
            addedAt: new Date().toISOString(),
            targetEntryPrice: pHigh > 0 ? String(pHigh) : '',
            plannedLots: newMarket === 'IDX' ? '20' : '5',
            note: newNote.trim(),
            alertStage: true,
          },
        }));
        setSubmissionNotice(`IPO ${cleanTicker} langsung disetujui & tayang publik (Admin Mode).`);
      } else {
        setSubmissionNotice(
          `Pengajuan IPO ${cleanTicker} berhasil dikirim ke antrean moderasi Admin sebelum tayang di radar publik.`,
        );
      }

      setNewTicker('');
      setNewCompanyName('');
      setNewPriceLow('');
      setNewPriceHigh('');
      setNewProspectusUrl('');
      setNewNote('');
      setShowAddModal(false);
    } catch (err: any) {
      console.error('Failed to submit market IPO:', err);
      setSubmissionNotice(`Gagal mengirim pengajuan IPO: ${err?.message || 'Terjadi kesalahan sistem'}`);
    } finally {
      setIsSubmittingIpo(false);
    }
  };

  const deleteCustomIpo = useCallback(async (id: string, submissionId?: string) => {
    if (!isAdmin) return;
    const targetId = submissionId || id;
    try {
      await adminDeleteMarketSubmission(targetId);
      setMarketIpos((prev) =>
        prev.filter((item) => item.id !== id && (item as any).submissionId !== targetId),
      );
      setWatchlist((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setSelectedIpoId((curr) => (curr === id ? null : curr));
      setSubmissionNotice('Entri IPO komunitas berhasil dihapus oleh Admin.');
    } catch (err: any) {
      console.error('Failed to delete market submission:', err);
      setSubmissionNotice(`Gagal menghapus IPO: ${err?.message || 'Terjadi kesalahan'}`);
    }
  }, [isAdmin]);

  const availableCountries = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of allIpos) {
      const c = item.country || 'Global';
      map.set(c, (map.get(c) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [allIpos]);

  const filteredIpos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allIpos.filter((item) => {
      if (marketFilter !== 'ALL' && item.market !== marketFilter) return false;
      if (regionFilter !== 'ALL' && item.region !== regionFilter) return false;
      if (countryFilter !== 'ALL' && item.country !== countryFilter) return false;
      if (sourceFilter === 'auto' && !item.isAutoDetected) return false;
      if (sourceFilter === 'curated' && item.isAutoDetected) return false;
      if (stageFilter !== 'ALL' && item.stage !== stageFilter) return false;
      if (sectorFilter !== 'Semua Sektor' && item.sector !== sectorFilter) return false;
      if (q) {
        const hay = `${item.ticker} ${item.companyName} ${item.country || ''} ${item.region || ''} ${item.exchange} ${item.sector} ${item.subSector} ${item.shortTagline} ${item.founders.map((f) => f.name).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const stageOrder: Record<IpoStage, number> = {
      Offering: 0,
      Bookbuilding: 1,
      'Pre-IPO': 2,
      Listed: 3,
    };

    return list.sort((a, b) => {
      if (sortBy === 'newest') {
        const ad = a.autoDetectedAt ? 1 : 0;
        const bd = b.autoDetectedAt ? 1 : 0;
        if (ad !== bd) return bd - ad;
        return String(b.listingDate || '').localeCompare(String(a.listingDate || ''));
      }
      if (sortBy === 'score') return computeAvgScore(b) - computeAvgScore(a);
      if (sortBy === 'stage') return stageOrder[a.stage] - stageOrder[b.stage];
      if (sortBy === 'market') return (a.country || a.market).localeCompare(b.country || b.market);
      return a.companyName.localeCompare(b.companyName);
    });
  }, [allIpos, marketFilter, regionFilter, countryFilter, sourceFilter, stageFilter, sectorFilter, searchQuery, sortBy]);

  const watchlistedIpos = useMemo(
    () => allIpos.filter((item) => Boolean(watchlist[item.id])),
    [allIpos, watchlist],
  );

  const filteredNews = useMemo(() => {
    if (newsMarketFilter === 'ALL') return liveNews;
    return liveNews.filter((n) => n.market === newsMarketFilter);
  }, [liveNews, newsMarketFilter]);

  const kpiStats = useMemo(() => {
    const idxCount = allIpos.filter((i) => i.market === 'IDX').length;
    const globalCount = allIpos.filter((i) => i.market !== 'IDX').length;
    const listedCount = allIpos.filter((i) => i.stage === 'Listed').length;
    const autoCount = allIpos.filter((i) => i.isAutoDetected).length;
    const countriesCount = new Set(allIpos.map((i) => i.country || i.market)).size;
    const watchlistCount = watchlistedIpos.length;
    return { total: allIpos.length, idxCount, globalCount, listedCount, autoCount, countriesCount, watchlistCount };
  }, [allIpos, watchlistedIpos]);

  const handleExportCatalogCsv = () => {
    const header = [
      'Ticker',
      'Perusahaan',
      'Negara',
      'Kawasan',
      'Bursa',
      'Tahap',
      'Sektor',
      'Mata Uang',
      'Valuasi',
      'Sumber',
      'Tautan',
    ];
    const rows = filteredIpos.map((ipo) => [
      ipo.ticker,
      ipo.companyName,
      ipo.country || ipo.market,
      ipo.region || '',
      ipo.exchange,
      ipo.stage,
      ipo.sector,
      ipo.offering.currency,
      ipo.offering.impliedValuationLabel,
      ipo.isAutoDetected ? 'Otomatis Live' : 'Kurasi',
      ipo.prospectusUrl,
    ]);
    downloadCsv('solvee-global-ipos.csv', [header, ...rows]);
  };

  // Apply IPO preset to calculator
  const handleSelectCalcIpo = (ipoId: string) => {
    setCalcIpoId(ipoId);
    const found = allIpos.find((i) => i.id === ipoId);
    if (!found) return;
    if (found.market === 'IDX') {
      setCalcMarketMode('IDX');
      const p = found.offering.finalPrice || found.offering.priceHigh || 200;
      setCalcOfferPrice(String(p));
      setCalcBudget('10000000');
      setCalcFeePct(0.25);
    } else {
      setCalcMarketMode('US');
      const p = found.offering.finalPrice || found.offering.priceHigh || 40;
      setCalcOfferPrice(String(p));
      setCalcBudget('2500');
      setCalcFeePct(0.1);
    }
  };

  const calcResult = useMemo(() => {
    const price = Math.max(0.01, Number(calcOfferPrice) || 0);
    const budget = Math.max(0, Number(calcBudget) || 0);
    const lotSize = calcMarketMode === 'IDX' ? 100 : 1;
    const costPerUnit = price * lotSize;
    const orderedUnits = costPerUnit > 0 ? Math.floor(budget / costPerUnit) : 0;
    const grossOrderValue = orderedUnits * costPerUnit;
    const allottedUnits = Math.max(orderedUnits > 0 ? 1 : 0, Math.round((orderedUnits * calcAllotmentPct) / 100));
    const allottedShares = allottedUnits * lotSize;
    const capitalUsed = allottedShares * price;
    const refundAmount = Math.max(0, grossOrderValue - capitalUsed);
    const currency: 'IDR' | 'USD' = calcMarketMode === 'IDX' ? 'IDR' : 'USD';

    const scenarios = [
      { label: 'Koreksi Tajam', pct: -15 },
      { label: 'Flat / Impas', pct: 0 },
      { label: 'ARA / Reli Moderat', pct: calcMarketMode === 'IDX' ? 25 : 20 },
      { label: 'ARA Penuh / Hype', pct: calcMarketMode === 'IDX' ? 35 : 45 },
      { label: 'Breakout Multi-Hari', pct: 60 },
    ].map((sc) => {
      const exitPrice = price * (1 + sc.pct / 100);
      const grossExit = allottedShares * exitPrice;
      const fee = grossExit * (calcFeePct / 100);
      const netProfit = grossExit - fee - capitalUsed;
      const netRoi = capitalUsed > 0 ? (netProfit / capitalUsed) * 100 : 0;
      return { ...sc, exitPrice, netProfit, netRoi };
    });

    return {
      currency,
      lotSize,
      orderedUnits,
      grossOrderValue,
      allottedUnits,
      allottedShares,
      capitalUsed,
      refundAmount,
      scenarios,
    };
  }, [calcOfferPrice, calcBudget, calcMarketMode, calcAllotmentPct, calcFeePct]);

  const handleExportWatchlistCsv = () => {
    const header = [
      'Ticker',
      'Perusahaan',
      'Pasar',
      'Tahap',
      'Sektor',
      'Valuasi Indikatif',
      'Target Entry',
      'Rencana Lot/Saham',
      'Catatan',
      'Tautan Prospektus',
    ];
    const rows = watchlistedIpos.map((ipo) => {
      const w = watchlist[ipo.id];
      return [
        ipo.ticker,
        ipo.companyName,
        ipo.market,
        ipo.stage,
        ipo.sector,
        ipo.offering.impliedValuationLabel,
        w?.targetEntryPrice || '',
        w?.plannedLots || '',
        w?.note || '',
        ipo.prospectusUrl,
      ];
    });
    downloadCsv('solvee-ipo-watchlist.csv', [header, ...rows]);
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <span>Pusat IPO &amp; e-IPO Seluruh Negara</span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="text-slate-600 dark:text-slate-400">
                BEI, Nasdaq, NYSE, TSE, NSE, HKEX, KRX, SGX, ASX, LSE, Euronext, Tadawul &amp; lainnya
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
              IPO Hub Global, Prospektus &amp; Radar Otomatis
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Pantau IPO saham dari {kpiStats.countriesCount} negara secara menyeluruh. Setiap ada IPO atau filing terbaru dari bursa dunia (Nasdaq Calendar, SEC EDGAR S-1, e-IPO BEI, Asia-Pasifik, Eropa &amp; Timur Tengah), sistem memasukkannya otomatis setiap {AUTO_REFRESH_SECONDS} detik.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAutoRefreshEnabled((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap font-mono tabular-nums cursor-pointer ${
                autoRefreshEnabled
                  ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
              title="Aktif/jeda sinkronisasi otomatis IPO terbaru"
            >
              <span>{autoRefreshEnabled ? `Auto ${countdownSec}d` : 'Auto Jeda'}</span>
            </button>
            <button
              type="button"
              onClick={() => void fetchLiveData(true, true)}
              disabled={isLoadingLive}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLive ? 'animate-spin' : ''}`} />
              {isLoadingLive ? 'Memindai...' : 'Segarkan Live'}
            </button>
            <button
              type="button"
              onClick={handleExportCatalogCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Kustom
            </button>
          </div>
        </div>

        {autoNotice && (
          <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/30 px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-emerald-800 dark:text-emerald-300">
            <span className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              {autoNotice}
            </span>
            <button
              type="button"
              onClick={() => setAutoNotice(null)}
              className="text-emerald-700 dark:text-emerald-300 hover:opacity-75 cursor-pointer"
              aria-label="Tutup pemberitahuan"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {submissionNotice && !showAddModal && (
          <div className="mt-3 rounded-lg border border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-950/30 px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-indigo-800 dark:text-indigo-300">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              {submissionNotice}
            </span>
            <button
              type="button"
              onClick={() => setSubmissionNotice(null)}
              className="text-indigo-700 dark:text-indigo-300 hover:opacity-75 cursor-pointer"
              aria-label="Tutup notifikasi pengajuan"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* KPI Strip */}
        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Total IPO Global</div>
            <div className="mt-0.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
              {kpiStats.total}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {kpiStats.listedCount} tercatat · {kpiStats.total - kpiStats.listedCount} pipeline
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Cakupan Negara</div>
            <div className="mt-0.5 text-xl font-bold font-mono tabular-nums text-indigo-700 dark:text-indigo-400">
              {kpiStats.countriesCount} Negara
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Asia, Amerika, Eropa &amp; MENA</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Otomatis Live</div>
            <div className="mt-0.5 text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {kpiStats.autoCount} Baru
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Nasdaq, SEC S-1 &amp; Wire Global</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">IDX / e-IPO</div>
            <div className="mt-0.5 text-xl font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400">
              {kpiStats.idxCount}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">BEI · {kpiStats.globalCount} global/AS</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Watchlist Saya</div>
            <div className="mt-0.5 text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
              {kpiStats.watchlistCount}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {liveUpdatedAt ? `Sinkron ${new Date(liveUpdatedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}` : 'Tersimpan lokal'}
            </div>
          </div>
        </div>
      </section>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
        {(
          [
            { id: 'catalog', label: 'Katalog & Radar Global', icon: Landmark, count: filteredIpos.length },
            { id: 'countries', label: 'Bursa & Negara Dunia', icon: Globe, count: IPO_COUNTRIES_CATALOG.length },
            { id: 'watchlist', label: 'Watchlist Saya', icon: Bookmark, count: watchlistedIpos.length },
            { id: 'calendar', label: 'Kalender & Prospektus', icon: Calendar, count: allIpos.length },
            { id: 'calculator', label: 'Kalkulator Lot & Return', icon: Calculator },
            { id: 'news', label: 'Berita IPO Global', icon: Newspaper, count: liveNews.length },
          ] as Array<{ id: MainTab; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="font-mono tabular-nums text-[11px] opacity-75">{tab.count}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Transparency Note */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 px-1">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            Label <strong>Prospektus Resmi / Filing Publik</strong> merujuk data penawaran terbuka; label <strong>Estimasi Indikatif</strong> adalah estimasi riset untuk kandidat Pre-IPO dan wajib diverifikasi di e-IPO BEI / SEC EDGAR.
          </span>
        </div>
        {liveError && <span className="text-amber-600 dark:text-amber-400">{liveError}</span>}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: CATALOG & RADAR                                            */}
      {/* ================================================================= */}
      {activeTab === 'catalog' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex flex-col xl:flex-row gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari ticker, emiten, pendiri, atau narasi (mis: RATU, Superbank, CoreWeave, AI)..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-xs">
                {(['ALL', 'IDX', 'US', 'Global'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMarketFilter(m)}
                    className={`px-3 py-1.5 font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      marketFilter === m
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {m === 'ALL' ? 'Semua Pasar' : m === 'IDX' ? 'Indonesia IDX' : m}
                  </button>
                ))}
              </div>

              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value as 'ALL' | IpoStage)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="ALL">Semua Tahap</option>
                <option value="Offering">Offering / Filing</option>
                <option value="Bookbuilding">Bookbuilding</option>
                <option value="Pre-IPO">Pre-IPO Watch</option>
                <option value="Listed">Sudah Listing</option>
              </select>

              <select
                value={sectorFilter}
                onChange={(e) => setSectorFilter(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                {IPO_SECTORS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>

              <select
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="ALL">Semua Negara ({availableCountries.length})</option>
                {availableCountries.map(([country, count]) => (
                  <option key={country} value={country}>
                    {country} ({count})
                  </option>
                ))}
              </select>

              <select
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value as 'ALL' | IpoRegion)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="ALL">Semua Kawasan</option>
                <option value="Asia-Pasifik">Asia-Pasifik</option>
                <option value="Amerika">Amerika</option>
                <option value="Eropa">Eropa</option>
                <option value="Timur Tengah & Afrika">Timur Tengah &amp; Afrika</option>
              </select>

              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value as 'ALL' | 'auto' | 'curated')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="ALL">Semua Sumber</option>
                <option value="auto">Otomatis Live ({kpiStats.autoCount})</option>
                <option value="curated">Kurasi Analis</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'newest' | 'score' | 'market' | 'stage' | 'name')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="score">Urut: Skor Riset</option>
                <option value="newest">Urut: Terbaru / Otomatis</option>
                <option value="stage">Urut: Tahap Pipeline</option>
                <option value="market">Urut: Negara</option>
                <option value="name">Urut: Nama A–Z</option>
              </select>
            </div>
          </div>

          {filteredIpos.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Tidak ada IPO yang sesuai filter saat ini.
              </p>
              <button
                type="button"
                onClick={() => {
                  setMarketFilter('ALL');
                  setRegionFilter('ALL');
                  setCountryFilter('ALL');
                  setSourceFilter('ALL');
                  setStageFilter('ALL');
                  setSectorFilter('Semua Sektor');
                  setSearchQuery('');
                }}
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Reset semua filter
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredIpos.map((ipo) => {
                const isSaved = Boolean(watchlist[ipo.id]);
                const avgScore = computeAvgScore(ipo);
                const quote = ipo.yahooSymbol ? liveQuotes[ipo.yahooSymbol] : undefined;
                const ipoPriceRef = ipo.offering.finalPrice || ipo.offering.priceHigh;
                const postIpoReturn =
                  quote && ipoPriceRef > 0
                    ? ((quote.price - ipoPriceRef) / ipoPriceRef) * 100
                    : null;

                return (
                  <article
                    key={ipo.id}
                    className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-500/60 dark:hover:border-emerald-500/50 transition-colors p-4 gap-3"
                  >
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-medium">
                          <span className="text-slate-700 dark:text-slate-300 font-semibold">
                            {ipo.countryCode ? `${ipo.countryCode} · ` : ''}{ipo.country || ipo.market}
                          </span>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className={stageTone(ipo.stage)}>{ipo.stage}</span>
                          {ipo.isAutoDetected && (
                            <>
                              <span className="text-slate-300 dark:text-slate-700">·</span>
                              <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                                BARU OTOMATIS
                              </span>
                            </>
                          )}
                          {!ipo.isAutoDetected && (
                            <>
                              <span className="text-slate-300 dark:text-slate-700">·</span>
                              <span className="text-slate-500 dark:text-slate-400">{ipo.dataStatus}</span>
                            </>
                          )}
                        </div>
                        <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-50 truncate">
                          {ipo.ticker}{' '}
                          <span className="font-normal text-sm text-slate-500 dark:text-slate-400">
                            — {ipo.companyName}
                          </span>
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {ipo.sector} · {ipo.exchange}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleWatchlist(ipo)}
                        title={isSaved ? 'Hapus dari Watchlist' : 'Simpan ke Watchlist'}
                        className={`shrink-0 p-2 rounded-lg border transition-colors cursor-pointer ${
                          isSaved
                            ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400'
                            : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400'
                        }`}
                      >
                        {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                      </button>
                    </div>

                    {/* Tagline */}
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                      {ipo.shortTagline}
                    </p>

                    {/* Key Metrics Grid (flat single-level divider) */}
                    <div className="grid grid-cols-2 gap-3 py-2.5 border-y border-slate-100 dark:border-slate-800 text-xs">
                      <div>
                        <div className="text-[10px] uppercase tracking-wide text-slate-400">
                          {ipo.stage === 'Listed' ? 'Harga IPO Final' : 'Rentang / Nilai Emisi'}
                        </div>
                        <div className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {ipo.offering.finalPrice
                            ? formatPrice(ipo.offering.finalPrice, ipo.offering.currency)
                            : ipo.offering.priceHigh > 0
                              ? `${formatPrice(ipo.offering.priceLow, ipo.offering.currency)}–${formatPrice(ipo.offering.priceHigh, ipo.offering.currency)}`
                              : ipo.offering.impliedValuationLabel}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] uppercase tracking-wide text-slate-400">
                          {quote ? 'Harga Live & vs IPO' : 'Skor Riset'}
                        </div>
                        {quote ? (
                          <div className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                            {formatPrice(quote.price, quote.currency || ipo.offering.currency)}{' '}
                            {postIpoReturn !== null && (
                              <span
                                className={
                                  postIpoReturn >= 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }
                              >
                                ({postIpoReturn >= 0 ? '+' : ''}
                                {postIpoReturn.toFixed(1)}%)
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="mt-0.5 font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                            {avgScore}/100
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Top Narrative */}
                    {ipo.supportingNarratives[0] && (
                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">Narasi Utama: </span>
                        {ipo.supportingNarratives[0].headline}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="mt-auto pt-1 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
                        {ipo.listingDate || ipo.offeringWindow}
                      </span>
                      <button
                        type="button"
                        onClick={() => openIpoDetail(ipo, 'overview')}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Prospektus &amp; Analisa
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: PERSONAL WATCHLIST                                         */}
      {/* ================================================================= */}
      {activeTab === 'watchlist' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                Watchlist IPO Pribadi ({watchlistedIpos.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Catat target harga masuk, rencana lot/lembar saham, dan catatan riset Anda. Semua perubahan otomatis tersimpan di browser ini.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportWatchlistCsv}
                disabled={watchlistedIpos.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Emiten
              </button>
            </div>
          </div>

          {watchlistedIpos.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
              <Bookmark className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Watchlist IPO Anda masih kosong
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Tekan ikon bookmark pada kartu IPO di tab Katalog &amp; Radar atau tambahkan kandidat e-IPO baru secara manual.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('catalog')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Jelajahi Katalog IPO
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {watchlistedIpos.map((ipo) => {
                const entry = watchlist[ipo.id];
                const quote = ipo.yahooSymbol ? liveQuotes[ipo.yahooSymbol] : undefined;
                return (
                  <div
                    key={ipo.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-medium">
                          <span className="font-semibold text-slate-700 dark:text-slate-300">{ipo.market}</span>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className={stageTone(ipo.stage)}>{ipo.stage}</span>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="text-slate-500 dark:text-slate-400">{ipo.sector}</span>
                          {ipo.isCustom && (
                            <>
                              <span className="text-slate-300 dark:text-slate-700">·</span>
                              <span className="text-sky-600 dark:text-sky-400">Kustom</span>
                            </>
                          )}
                        </div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
                          {ipo.ticker} — {ipo.companyName}
                        </h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {quote && (
                          <span className="text-xs font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200 pr-2 border-r border-slate-200 dark:border-slate-700">
                            Live: {formatPrice(quote.price, quote.currency === 'IDR' ? 'IDR' : 'USD')}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => openIpoDetail(ipo, 'prospectus')}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Prospektus
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleWatchlist(ipo)}
                          title="Hapus dari Watchlist"
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        {ipo.isCustom && isAdmin && (
                          <button
                            type="button"
                            onClick={() => void deleteCustomIpo(ipo.id, (ipo as any).submissionId)}
                            title="Hapus Permanen dari Katalog Publik (Admin)"
                            className="px-2 py-1 rounded-lg border border-rose-200 dark:border-rose-900/60 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            Hapus Publik
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                          Target Harga Masuk
                        </label>
                        <input
                          type="text"
                          value={entry?.targetEntryPrice || ''}
                          onChange={(e) => updateWatchlistField(ipo.id, 'targetEntryPrice', e.target.value)}
                          placeholder={ipo.market === 'IDX' ? 'Mis: Rp180 – Rp195' : 'Mis: $38 – $42'}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                          Rencana Alokasi ({ipo.market === 'IDX' ? 'Lot' : 'Saham'})
                        </label>
                        <input
                          type="text"
                          value={entry?.plannedLots || ''}
                          onChange={(e) => updateWatchlistField(ipo.id, 'plannedLots', e.target.value)}
                          placeholder={ipo.market === 'IDX' ? 'Mis: 50 lot' : 'Mis: 25 lembar'}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                          Catatan Pribadi / Pengingat
                        </label>
                        <input
                          type="text"
                          value={entry?.note || ''}
                          onChange={(e) => updateWatchlistField(ipo.id, 'note', e.target.value)}
                          placeholder="Tulis alasan entry, katalis, atau batasan risiko..."
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: CALENDAR & PROSPECTUS TABLE                                */}
      {/* ================================================================= */}
      {activeTab === 'calendar' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                Kalender Penawaran &amp; Direktori Prospektus
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Perbandingan ringkas jadwal bookbuilding, nilai emisi, free float, penjamin emisi utama, dan tautan resmi.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <a
                href="https://www.e-ipo.co.id"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                e-IPO BEI <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href="https://www.sec.gov/edgar"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-400 hover:underline"
              >
                SEC EDGAR <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Emiten</th>
                  <th className="py-2.5 px-3 font-semibold">Pasar</th>
                  <th className="py-2.5 px-3 font-semibold">Tahap</th>
                  <th className="py-2.5 px-3 font-semibold">Jadwal / Listing</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Nilai Emisi</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Free Float</th>
                  <th className="py-2.5 px-3 font-semibold">Underwriter Utama</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {allIpos.map((ipo) => {
                  const extUrl = safeExternalUrl(ipo.prospectusUrl);
                  return (
                    <tr
                      key={ipo.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-slate-100">{ipo.ticker}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 max-w-[200px] truncate">
                          {ipo.companyName}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {ipo.market}
                      </td>
                      <td className={`py-3 px-3 font-semibold whitespace-nowrap ${stageTone(ipo.stage)}`}>
                        {ipo.stage}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300 font-mono tabular-nums whitespace-nowrap">
                        {ipo.listingDate || ipo.offeringWindow}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {ipo.offering.grossProceedsLabel}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {ipo.offering.freeFloatPct > 0 ? `${ipo.offering.freeFloatPct.toFixed(1)}%` : '—'}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300 max-w-[190px] truncate">
                        {ipo.offering.underwriters[0]?.name || '—'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openIpoDetail(ipo, 'prospectus')}
                            className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            Buka
                          </button>
                          {extUrl && (
                            <a
                              href={extUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-slate-400 hover:text-sky-600 dark:hover:text-sky-400"
                              title="Tautan Resmi"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: LOT, ALLOTMENT & DAY-1 RETURN CALCULATOR                   */}
      {/* ================================================================= */}
      {activeTab === 'calculator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                Kalkulator Penjatahan &amp; Simulasi Day-1
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hitung estimasi lot yang didapat saat penjatahan pooling/fixed, dana refund, serta potensi untung/rugi bersih.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Pilih Preset Emiten IPO
                </label>
                <select
                  value={calcIpoId}
                  onChange={(e) => handleSelectCalcIpo(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                >
                  {allIpos.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.ticker} — {i.companyName} ({i.market})
                    </option>
                  ))}
                </select>
              </div>

              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden w-full">
                {(['IDX', 'US'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setCalcMarketMode(mode);
                      if (mode === 'IDX') {
                        setCalcOfferPrice('188');
                        setCalcBudget('10000000');
                        setCalcFeePct(0.25);
                      } else {
                        setCalcOfferPrice('40');
                        setCalcBudget('2500');
                        setCalcFeePct(0.1);
                      }
                    }}
                    className={`flex-1 py-2 font-semibold transition-colors cursor-pointer ${
                      calcMarketMode === mode
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {mode === 'IDX' ? 'IDX (1 Lot = 100 lbr)' : 'US / Global (Per Lembar)'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Harga IPO ({calcMarketMode === 'IDX' ? 'Rp' : 'USD'})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step={calcMarketMode === 'IDX' ? '1' : '0.5'}
                    value={calcOfferPrice}
                    onChange={(e) => setCalcOfferPrice(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Total Dana Pesan ({calcMarketMode === 'IDX' ? 'Rp' : 'USD'})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step={calcMarketMode === 'IDX' ? '500000' : '100'}
                    value={calcBudget}
                    onChange={(e) => setCalcBudget(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    Estimasi Rasio Penjatahan (Allotment)
                  </span>
                  <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                    {calcAllotmentPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={100}
                  value={calcAllotmentPct}
                  onChange={(e) => setCalcAllotmentPct(Number(e.target.value))}
                  className="w-full accent-emerald-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
                  <span>Oversubscribed ketat (1%–15%)</span>
                  <span>Penuh (100%)</span>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Estimasi Fee Jual Sekuritas (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="5"
                  step="0.05"
                  value={calcFeePct}
                  onChange={(e) => setCalcFeePct(Number(e.target.value) || 0)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
              Hasil Simulasi Penjatahan &amp; Skenario Listing
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Dipesan ({calcMarketMode === 'IDX' ? 'Lot' : 'Lembar'})
                </div>
                <div className="mt-0.5 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                  {calcResult.orderedUnits.toLocaleString('id-ID')}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Didapat ({calcMarketMode === 'IDX' ? 'Lot' : 'Lembar'})
                </div>
                <div className="mt-0.5 text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {calcResult.allottedUnits.toLocaleString('id-ID')}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Modal Terpakai</div>
                <div className="mt-0.5 text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                  {formatPrice(calcResult.capitalUsed, calcResult.currency)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Estimasi Refund</div>
                <div className="mt-0.5 text-base font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400">
                  {formatPrice(calcResult.refundAmount, calcResult.currency)}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">Skenario Harga</th>
                    <th className="py-2 px-3 font-semibold text-right">Perubahan</th>
                    <th className="py-2 px-3 font-semibold text-right">Harga Jual</th>
                    <th className="py-2 pl-3 font-semibold text-right">Est. Laba/Rugi Bersih</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {calcResult.scenarios.map((sc) => (
                    <tr key={sc.label}>
                      <td className="py-2.5 pr-3 font-medium text-slate-800 dark:text-slate-200">
                        {sc.label}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${
                          sc.pct > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : sc.pct < 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-500'
                        }`}
                      >
                        {sc.pct > 0 ? '+' : ''}
                        {sc.pct}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {formatPrice(sc.exitPrice, calcResult.currency)}
                      </td>
                      <td
                        className={`py-2.5 pl-3 text-right font-mono tabular-nums font-semibold ${
                          sc.netProfit > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : sc.netProfit < 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-500'
                        }`}
                      >
                        {sc.netProfit > 0 ? '+' : ''}
                        {formatPrice(sc.netProfit, calcResult.currency)} ({sc.netRoi.toFixed(1)}%)
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Simulasi bersifat edukatif. Batas ARA/ARB BEI mengikuti ketentuan fraksi harga Bursa Efek Indonesia yang berlaku.
            </p>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 5: LIVE IPO NEWS WIRE                                         */}
      {/* ================================================================= */}
      {activeTab === 'news' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-xs">
              {(['ALL', 'IDX', 'Global'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setNewsMarketFilter(m)}
                  className={`px-3.5 py-1.5 font-semibold cursor-pointer ${
                    newsMarketFilter === m
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {m === 'ALL' ? 'Semua Berita' : m === 'IDX' ? 'Indonesia (BEI)' : 'Global / US'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void fetchLiveData(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLive ? 'animate-spin' : ''}`} />
              Muat ulang RSS live
            </button>
          </div>

          {isLoadingLive && filteredNews.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/50 animate-pulse"
                />
              ))}
            </div>
          ) : filteredNews.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Belum ada berita IPO terbaru pada kategori ini. Klik muat ulang beberapa saat lagi.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredNews.map((item, idx) => {
                const url = safeExternalUrl(item.link);
                return (
                  <a
                    key={`${item.link}-${idx}`}
                    href={url || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-500/60 p-4 flex flex-col gap-2 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                        <span
                          className={`font-semibold ${
                            item.market === 'IDX'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-sky-700 dark:text-sky-400'
                          }`}
                        >
                          {item.market}
                        </span>
                        <span>·</span>
                        <span>{item.source}</span>
                      </div>
                      <span className="font-mono tabular-nums text-slate-400">
                        {formatRelativeDate(item.pubDate)}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 leading-snug">
                      {item.title}
                    </h3>
                    <div className="mt-auto inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      Baca sumber asli <ArrowUpRight className="w-3 h-3" />
                    </div>
                  </a>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB: GLOBAL EXCHANGES & COUNTRIES DIRECTORY                       */}
      {/* ================================================================= */}
      {activeTab === 'countries' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Direktori Bursa Saham &amp; Regulator IPO Seluruh Dunia
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Pilih negara untuk memfilter katalog IPO secara instan atau buka portal registrasi resmi bursa masing-masing negara.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {IPO_COUNTRIES_CATALOG.map((meta) => {
              const count = allIpos.filter((i) => i.countryCode === meta.code || i.country === meta.country).length;
              const autoCount = allIpos.filter(
                (i) => (i.countryCode === meta.code || i.country === meta.country) && i.isAutoDetected,
              ).length;
              return (
                <div
                  key={meta.code}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        {meta.code} · {meta.region}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {meta.currency}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                      {meta.country}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {meta.exchange} · {count} IPO terdata{autoCount > 0 ? ` (${autoCount} otomatis)` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setMarketFilter('ALL');
                        setRegionFilter('ALL');
                        setCountryFilter(meta.country);
                        setActiveTab('catalog');
                      }}
                      className="flex-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer"
                    >
                      Lihat IPO ({count})
                    </button>
                    <a
                      href={meta.regulatorUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                      title={`Buka ${meta.regulatorName}`}
                    >
                      <span>{meta.regulatorName.split(' ')[0]}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* DETAIL DRAWER / MODAL: PROSPECTUS, ANALYSIS, FOUNDERS, PEERS      */}
      {/* ================================================================= */}
      {selectedIpo && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setSelectedIpoId(null)}
        >
          <div
            className="relative w-full max-w-4xl h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 text-xs font-medium">
                  <span className="text-slate-700 dark:text-slate-300 font-semibold">{selectedIpo.market}</span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className={stageTone(selectedIpo.stage)}>{selectedIpo.stage}</span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="text-slate-500 dark:text-slate-400">{selectedIpo.dataStatus}</span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                    Skor {computeAvgScore(selectedIpo)}/100
                  </span>
                </div>
                <h2 className="mt-1 text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50">
                  {selectedIpo.ticker} — {selectedIpo.companyName}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedIpo.exchange} · {selectedIpo.hqLocation} · {selectedIpo.subSector}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleWatchlist(selectedIpo)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    watchlist[selectedIpo.id]
                      ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {watchlist[selectedIpo.id] ? (
                    <>
                      <BookmarkCheck className="w-3.5 h-3.5" /> Tersimpan
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-3.5 h-3.5" /> Watchlist
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIpoId(null)}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  aria-label="Tutup panel"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Sub-Tabs */}
            <div className="px-4 sm:px-5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 overflow-x-auto shrink-0 bg-slate-50/70 dark:bg-slate-950/40">
              {(
                [
                  { id: 'overview', label: 'Ringkasan & Narasi', icon: Layers },
                  { id: 'prospectus', label: 'Prospektus Lengkap', icon: FileText },
                  { id: 'founders', label: 'Pendiri & Track Record', icon: Users },
                  { id: 'peers', label: 'Valuasi & Peers', icon: LineChart },
                ] as Array<{ id: DrawerTab; label: string; icon: React.ComponentType<{ className?: string }> }>
              ).map((t) => {
                const Icon = t.icon;
                const active = drawerTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDrawerTab(t.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                        : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
              {/* SUB-TAB 1: OVERVIEW & NARRATIVES */}
              {drawerTab === 'overview' && (
                <>
                  <section className="space-y-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                      Ringkasan Emiten &amp; Model Bisnis
                    </h3>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {selectedIpo.summary}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      <strong className="text-slate-800 dark:text-slate-200">Cara Menghasilkan Uang: </strong>
                      {selectedIpo.businessModel}
                    </p>
                  </section>

                  {/* Revenue Mix + Competitive Moat */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                    <div className="space-y-2.5">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Komposisi Pendapatan (Mix)
                      </h4>
                      {selectedIpo.revenueMix.map((seg) => (
                        <div key={seg.segment} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-700 dark:text-slate-300">{seg.segment}</span>
                            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                              {seg.percent}%
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-emerald-600 rounded-full"
                              style={{ width: `${Math.min(100, Math.max(0, seg.percent))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Keunggulan Kompetitif (Moat)
                      </h4>
                      <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                        {selectedIpo.competitiveMoat.map((m, idx) => (
                          <li key={idx} className="flex gap-2 leading-relaxed">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                            <span>{m}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Supporting Narratives & Macro Tailwinds */}
                  <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                      Narasi Pendukung &amp; Katalis Industri
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {selectedIpo.supportingNarratives.map((nar, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                              Horizon {nar.horizon}
                            </span>
                          </div>
                          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {nar.headline}
                          </h4>
                          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                            {nar.catalyst}
                          </p>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      <strong className="text-slate-800 dark:text-slate-200">Ukuran Pasar (TAM): </strong>
                      {selectedIpo.tamNote}
                    </p>
                  </section>

                  {/* Bull vs Bear */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                    <div className="space-y-2">
                      <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                        <TrendingUp className="w-3.5 h-3.5" /> Tesis Bull (Optimis)
                      </h4>
                      <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                        {selectedIpo.bullCase.map((b, idx) => (
                          <li key={idx} className="flex gap-2 leading-relaxed">
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">+</span>
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-2">
                      <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-rose-700 dark:text-rose-400">
                        <TrendingDown className="w-3.5 h-3.5" /> Tesis Bear (Risiko)
                      </h4>
                      <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                        {selectedIpo.bearCase.map((b, idx) => (
                          <li key={idx} className="flex gap-2 leading-relaxed">
                            <span className="text-rose-600 dark:text-rose-400 font-bold">−</span>
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Institutional Scorecard */}
                  <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                        Scorecard Riset Institusional
                      </h3>
                      <span className="font-mono tabular-nums text-sm font-bold text-emerald-700 dark:text-emerald-400">
                        Rata-rata {computeAvgScore(selectedIpo)}/100
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
                      {[
                        { label: 'Kualitas Fundamental', val: selectedIpo.scorecard.fundamental },
                        { label: 'Valuasi vs Peers', val: selectedIpo.scorecard.valuation },
                        { label: 'Reputasi Underwriter', val: selectedIpo.scorecard.underwriter },
                        { label: 'Pertumbuhan Industri', val: selectedIpo.scorecard.industryGrowth },
                        { label: 'Tata Kelola & Pendiri', val: selectedIpo.scorecard.governance },
                        { label: 'Profil Likuiditas', val: selectedIpo.scorecard.liquidityRisk },
                      ].map((row) => (
                        <div key={row.label} className="space-y-1">
                          <div className="flex justify-between">
                            <span className="text-slate-600 dark:text-slate-400">{row.label}</span>
                            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                              {row.val}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                row.val >= 80
                                  ? 'bg-emerald-600'
                                  : row.val >= 65
                                    ? 'bg-sky-600'
                                    : 'bg-amber-500'
                              }`}
                              style={{ width: `${row.val}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed pt-1">
                      <strong className="text-slate-900 dark:text-slate-100">Kesimpulan Analis: </strong>
                      {selectedIpo.analystVerdict}
                    </p>
                    <p className="text-xs text-amber-800 dark:text-amber-300">
                      <strong>Pertanyaan Kunci: </strong>
                      {selectedIpo.keyQuestion}
                    </p>
                  </section>

                  {/* On-Demand AI Deep-Dive Memo */}
                  <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                          Memo Riset AI Instan
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Ringkasan tesis, risiko prospektus, dan checklist keputusan berbasis data emiten ini.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleGenerateMemo(selectedIpo)}
                        disabled={memoLoadingId === selectedIpo.id}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {memoLoadingId === selectedIpo.id ? 'Menyusun memo...' : 'Buat Memo Riset'}
                      </button>
                    </div>
                    {memoById[selectedIpo.id] && (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2">
                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pb-2 border-b border-slate-200 dark:border-slate-800">
                          <span>Sumber: {memoById[selectedIpo.id].engine}</span>
                          <span className="font-mono tabular-nums">
                            {new Date(memoById[selectedIpo.id].generatedAt).toLocaleTimeString('id-ID')}
                          </span>
                        </div>
                        <div className="space-y-1.5">{parseMemoLines(memoById[selectedIpo.id].memo)}</div>
                      </div>
                    )}
                  </section>
                </>
              )}

              {/* SUB-TAB 2: FULL PROSPECTUS VIEWER */}
              {drawerTab === 'prospectus' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                        Ringkasan Terstruktur Prospektus
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Sumber: {selectedIpo.prospectusSourceLabel} ({selectedIpo.dataStatus})
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {safeExternalUrl(selectedIpo.prospectusUrl) && (
                        <a
                          href={safeExternalUrl(selectedIpo.prospectusUrl)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                        >
                          Buka Sumber Resmi <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {safeExternalUrl(selectedIpo.websiteUrl) && (
                        <a
                          href={safeExternalUrl(selectedIpo.websiteUrl)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                        >
                          <Globe className="w-3.5 h-3.5" /> Website
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Use of Proceeds */}
                  <section className="space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Rencana Penggunaan Dana IPO (Use of Proceeds)
                    </h4>
                    <div className="space-y-3">
                      {selectedIpo.useOfProceeds.map((p, idx) => (
                        <div key={idx} className="space-y-1">
                          <div className="flex justify-between gap-2 text-xs">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{p.label}</span>
                            <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                              {p.percent}%
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-emerald-600 rounded-full"
                              style={{ width: `${Math.min(100, Math.max(0, p.percent))}%` }}
                            />
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">{p.detail}</p>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Offering Structure Grid */}
                  <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Struktur Penawaran &amp; Saham
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3 text-xs">
                      {[
                        { label: 'Saham Ditawarkan', val: selectedIpo.offering.sharesOfferedLabel },
                        {
                          label: 'Free Float',
                          val: selectedIpo.offering.freeFloatPct > 0 ? `${selectedIpo.offering.freeFloatPct}%` : 'Belum ditetapkan',
                        },
                        { label: 'Nilai Emisi (Gross)', val: selectedIpo.offering.grossProceedsLabel },
                        { label: 'Valuasi Indikatif', val: selectedIpo.offering.impliedValuationLabel },
                        { label: 'Papan / Bursa', val: selectedIpo.offering.boardOrExchange },
                        { label: 'Status Syariah', val: selectedIpo.offering.shariaStatus || 'N/A (Bursa Global)' },
                        { label: 'Masa Lock-Up', val: selectedIpo.offering.lockUpPeriod },
                        { label: 'Opsi Greenshoe', val: selectedIpo.offering.greenshoeOption },
                        { label: 'Kebijakan Dividen', val: selectedIpo.offering.dividendPolicy },
                      ].map((row) => (
                        <div key={row.label} className="pb-2 border-b border-slate-100 dark:border-slate-800">
                          <div className="text-[10px] uppercase tracking-wide text-slate-400">{row.label}</div>
                          <div className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">{row.val}</div>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Timeline */}
                  <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Jadwal Tahapan IPO
                    </h4>
                    <div className="space-y-2">
                      {selectedIpo.timeline.map((step, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-3 py-2 border-b border-slate-100 dark:border-slate-800 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2 h-2 rounded-full ${
                                step.status === 'done'
                                  ? 'bg-emerald-600'
                                  : step.status === 'active'
                                    ? 'bg-amber-500'
                                    : 'bg-slate-300 dark:bg-slate-600'
                              }`}
                            />
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{step.label}</span>
                          </div>
                          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {step.date}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* 3Y Financial Highlights */}
                  {selectedIpo.financials.length > 0 && (
                    <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          Ikhtisar Keuangan Prospektus
                        </h4>
                        <span className="text-[11px] text-slate-400">{selectedIpo.financialUnitLabel}</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                          <thead className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                            <tr>
                              <th className="py-2 pr-3 font-semibold">Periode</th>
                              <th className="py-2 px-3 font-semibold text-right">Pendapatan</th>
                              <th className="py-2 px-3 font-semibold text-right">Laba Bersih</th>
                              <th className="py-2 px-3 font-semibold text-right">Net Margin</th>
                              <th className="py-2 pl-3 font-semibold">Catatan</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {selectedIpo.financials.map((fy) => (
                              <tr key={fy.period}>
                                <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                                  {fy.period}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                                  {fy.revenue.toLocaleString('id-ID')}
                                </td>
                                <td
                                  className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${
                                    fy.netIncome >= 0
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  }`}
                                >
                                  {fy.netIncome.toLocaleString('id-ID')}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                                  {typeof fy.marginPct === 'number' ? `${fy.marginPct.toFixed(1)}%` : '—'}
                                </td>
                                <td className="py-2.5 pl-3 text-[11px] text-slate-500 dark:text-slate-400">
                                  {fy.note || '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  )}

                  {/* Underwriters */}
                  <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Penjamin Emisi (Underwriters) &amp; Profesi Penunjang
                    </h4>
                    <div className="space-y-2">
                      {selectedIpo.offering.underwriters.map((u, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                        >
                          <div>
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{u.name}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">{u.trackRecord}</div>
                          </div>
                          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                            {u.role}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Risk Factors */}
                  <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                    <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-rose-700 dark:text-rose-400">
                      <AlertTriangle className="w-3.5 h-3.5" /> Faktor Risiko Utama Prospektus
                    </h4>
                    <div className="space-y-2">
                      {selectedIpo.riskFactors.map((rf, idx) => (
                        <div key={idx} className="pb-2.5 border-b border-slate-100 dark:border-slate-800 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-800 dark:text-slate-200">{rf.category}</span>
                            <span className={`font-semibold text-[11px] ${severityTone(rf.severity)}`}>
                              Risiko {rf.severity}
                            </span>
                          </div>
                          <p className="mt-1 text-slate-600 dark:text-slate-400 leading-relaxed">{rf.description}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                </>
              )}

              {/* SUB-TAB 3: FOUNDERS & TRACK RECORD */}
              {drawerTab === 'founders' && (
                <>
                  <section className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                      Profil Pendiri, Pengendali &amp; Manajemen Kunci
                    </h3>
                    {selectedIpo.founders.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Belum ada data pendiri tercatat untuk entri kustom ini.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {selectedIpo.founders.map((f, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{f.name}</h4>
                                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{f.role}</p>
                              </div>
                              {f.ownershipPostIpo && (
                                <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
                                  {f.ownershipPostIpo}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                              {f.background}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                              <strong className="text-slate-700 dark:text-slate-200">Rekam Jejak: </strong>
                              {f.priorTrackRecord}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Major Shareholders */}
                  {selectedIpo.majorShareholders.length > 0 && (
                    <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Struktur Pemegang Saham Utama
                      </h4>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                          <thead className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                            <tr>
                              <th className="py-2 pr-3 font-semibold">Pemegang Saham</th>
                              <th className="py-2 px-3 font-semibold text-right">Porsi Pasca-IPO</th>
                              <th className="py-2 pl-3 font-semibold">Keterangan</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {selectedIpo.majorShareholders.map((sh, idx) => (
                              <tr key={idx}>
                                <td className="py-2.5 pr-3 font-semibold text-slate-800 dark:text-slate-200">
                                  {sh.name}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                                  {sh.postIpoPct}
                                </td>
                                <td className="py-2.5 pl-3 text-slate-500 dark:text-slate-400">{sh.note}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  )}

                  {/* Chronological Milestones */}
                  <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Track Record &amp; Tonggak Sejarah Perusahaan
                    </h4>
                    <div className="space-y-3">
                      {selectedIpo.milestones.map((ms, idx) => (
                        <div key={idx} className="flex gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
                          <div className="w-14 shrink-0 font-mono tabular-nums text-sm font-bold text-emerald-700 dark:text-emerald-400">
                            {ms.year}
                          </div>
                          <div className="space-y-0.5 text-xs">
                            <div className="font-bold text-slate-900 dark:text-slate-100">{ms.title}</div>
                            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{ms.detail}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </>
              )}

              {/* SUB-TAB 4: VALUATION & PEERS */}
              {drawerTab === 'peers' && (
                <>
                  {selectedIpo.yahooSymbol && liveQuotes[selectedIpo.yahooSymbol] && (
                    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          Harga Pasar Live ({selectedIpo.yahooSymbol})
                        </div>
                        <div className="mt-0.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                          {formatPrice(
                            liveQuotes[selectedIpo.yahooSymbol].price,
                            liveQuotes[selectedIpo.yahooSymbol].currency === 'IDR' ? 'IDR' : 'USD',
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {onOpenTickerInScanner && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedIpoId(null);
                              onOpenTickerInScanner(selectedIpo.yahooSymbol!);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-2 text-xs font-semibold text-white cursor-pointer"
                          >
                            <LineChart className="w-3.5 h-3.5" />
                            Analisa di Pemindai
                          </button>
                        )}
                        {onOpenFinancials && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedIpoId(null);
                              onOpenFinancials();
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            <Building2 className="w-3.5 h-3.5" />
                            Laporan Keuangan
                          </button>
                        )}
                      </div>
                    </section>
                  )}

                  <section className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                      Perbandingan Valuasi vs Emiten Sejenis (Peers)
                    </h3>
                    {selectedIpo.peers.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Belum ada data pembanding peers untuk entri ini.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                          <thead className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                            <tr>
                              <th className="py-2 pr-3 font-semibold">Emiten</th>
                              <th className="py-2 px-3 font-semibold">Pasar</th>
                              <th className="py-2 px-3 font-semibold text-right">P/E</th>
                              <th className="py-2 px-3 font-semibold text-right">P/B</th>
                              <th className="py-2 px-3 font-semibold text-right">EV/Sales</th>
                              <th className="py-2 px-3 font-semibold text-right">Growth</th>
                              <th className="py-2 pl-3 font-semibold text-right">Margin</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {selectedIpo.peers.map((peer) => (
                              <tr
                                key={peer.ticker}
                                className={
                                  peer.isSubject
                                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 font-semibold'
                                    : ''
                                }
                              >
                                <td className="py-2.5 pr-3">
                                  <div className="text-slate-900 dark:text-slate-100">{peer.ticker}</div>
                                  <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                                    {peer.name}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">{peer.market}</td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                                  {peer.pe || '—'}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                                  {peer.pb || '—'}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                                  {peer.evSales || '—'}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                                  {peer.growthPct || '—'}
                                </td>
                                <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                  {peer.marginPct || '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Tanda bintang (*) menandakan estimasi indikatif berbasis publikasi pasar/pendanaan terakhir. Selalu cek laporan keuangan auditan terbaru sebelum bertransaksi.
                    </p>
                  </section>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* ADD CUSTOM IPO MODAL                                              */}
      {/* ================================================================= */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleCreateCustomIpo}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
                Tambah IPO ke Radar &amp; Watchlist
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Ticker / Kode *</label>
                <input
                  type="text"
                  required
                  value={newTicker}
                  onChange={(e) => setNewTicker(e.target.value)}
                  placeholder="Mis: ABCD"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono uppercase text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Pasar</label>
                <select
                  value={newMarket}
                  onChange={(e) => setNewMarket(e.target.value as IpoMarket)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                >
                  <option value="IDX">Indonesia (IDX / e-IPO)</option>
                  <option value="US">Amerika Serikat (Nasdaq/NYSE)</option>
                  <option value="Global">Bursa Global Lainnya</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Nama Perusahaan *</label>
                <input
                  type="text"
                  required
                  value={newCompanyName}
                  onChange={(e) => setNewCompanyName(e.target.value)}
                  placeholder="Mis: PT Nusantara Teknologi Tbk"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Tahap</label>
                <select
                  value={newStage}
                  onChange={(e) => setNewStage(e.target.value as IpoStage)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                >
                  <option value="Pre-IPO">Pre-IPO Watch</option>
                  <option value="Bookbuilding">Bookbuilding</option>
                  <option value="Offering">Offering</option>
                  <option value="Listed">Sudah Listing</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Sektor</label>
                <input
                  type="text"
                  value={newSector}
                  onChange={(e) => setNewSector(e.target.value)}
                  placeholder="Mis: Energi, Fintech, Konsumer"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Harga Bawah ({newMarket === 'IDX' ? 'Rp' : 'USD'})
                </label>
                <input
                  type="number"
                  min="0"
                  value={newPriceLow}
                  onChange={(e) => setNewPriceLow(e.target.value)}
                  placeholder="Opsional"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Harga Atas ({newMarket === 'IDX' ? 'Rp' : 'USD'})
                </label>
                <input
                  type="number"
                  min="0"
                  value={newPriceHigh}
                  onChange={(e) => setNewPriceHigh(e.target.value)}
                  placeholder="Opsional"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Tautan Prospektus Resmi (http/https)
                </label>
                <input
                  type="url"
                  value={newProspectusUrl}
                  onChange={(e) => setNewProspectusUrl(e.target.value)}
                  placeholder="https://www.e-ipo.co.id/..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Narasi / Catatan Awal
                </label>
                <textarea
                  rows={2}
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Mengapa IPO ini menarik untuk dipantau?"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {submissionNotice && (
              <div className="p-3 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-xs text-indigo-800 dark:text-indigo-300 flex items-center justify-between">
                <span>{submissionNotice}</span>
                <button type="button" onClick={() => setSubmissionNotice(null)} className="cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {!user && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between">
                <span>Anda belum login. Pengajuan memerlukan akun agar dapat diverifikasi oleh kurator.</span>
                <button
                  type="button"
                  onClick={() => onRequireSignIn?.()}
                  className="font-bold underline cursor-pointer ml-2"
                >
                  Login
                </button>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmittingIpo}
                className="rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                {isSubmittingIpo
                  ? 'Mengirim...'
                  : isAdmin
                    ? 'Simpan & Tayang Publik (Admin)'
                    : 'Ajukan ke Kurator Publik'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
