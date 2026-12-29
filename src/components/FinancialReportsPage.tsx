import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Building2,
  CheckCircle2,
  Coins,
  DollarSign,
  Download,
  ExternalLink,
  Flame,
  Gauge,
  Globe,
  Layers,
  LineChart,
  Percent,
  PieChart,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { ScrollableSubMenu } from './ScrollableSubMenu';
import type {
  CompanyFinancialReport,
  FinancialReportCategory,
  ProFairValueData,
  ProFinancialHealthData,
  ProPeerItem,
  ProTipsData,
} from '../types/trading';
import { Check, Copy } from 'lucide-react';
import { useWorkspaceSettings } from '../utils/i18n';
import {
  DividendCompoundingSimulator,
  DuPontAndSolvencyPanel,
  EarningsQualityPanel,
  GrowthCagrStrip,
  InteractiveDcfCalculator,
  MarginEfficiencyChartPanel,
  ValuationScenarioMatrix,
} from './financial/FinancialAdvancedPanels';

interface FinancialReportsPageProps {
  onOpenTickerInDemo?: (ticker: string) => void;
  onRequestManualRefresh?: (isManual: boolean) => Promise<Record<string, string> | null>;
}

type ProTabKey =
  | 'ringkasan'
  | 'nilai_wajar'
  | 'kesehatan'
  | 'protips'
  | 'laporan'
  | 'dividen'
  | 'peer'
  | 'makro';

interface PresetAsset {
  symbol: string;
  name: string;
  cat: FinancialReportCategory;
  tag: string;
}

const PRESET_ASSETS: PresetAsset[] = [
  // IDX Tbk
  { symbol: 'BBCA.JK', name: 'Bank Central Asia Tbk', cat: 'idx_stocks', tag: 'IDX Perbankan' },
  { symbol: 'BBRI.JK', name: 'Bank Rakyat Indonesia Tbk', cat: 'idx_stocks', tag: 'IDX Perbankan' },
  { symbol: 'BMRI.JK', name: 'Bank Mandiri Tbk', cat: 'idx_stocks', tag: 'IDX Perbankan' },
  { symbol: 'BBNI.JK', name: 'Bank Negara Indonesia Tbk', cat: 'idx_stocks', tag: 'IDX Perbankan' },
  { symbol: 'TLKM.JK', name: 'Telkom Indonesia Tbk', cat: 'idx_stocks', tag: 'IDX Telco' },
  { symbol: 'ASII.JK', name: 'Astra International Tbk', cat: 'idx_stocks', tag: 'IDX Konglomerat' },
  { symbol: 'ICBP.JK', name: 'Indofood CBP Sukses Makmur Tbk', cat: 'idx_stocks', tag: 'IDX Konsumer' },
  { symbol: 'UNVR.JK', name: 'Unilever Indonesia Tbk', cat: 'idx_stocks', tag: 'IDX Konsumer' },
  { symbol: 'ADRO.JK', name: 'Adaro Energy Indonesia Tbk', cat: 'idx_stocks', tag: 'IDX Energi' },
  { symbol: 'PTBA.JK', name: 'Bukit Asam Tbk', cat: 'idx_stocks', tag: 'IDX Energi' },
  { symbol: 'ANTM.JK', name: 'Aneka Tambang Tbk', cat: 'idx_stocks', tag: 'IDX Tambang' },
  { symbol: 'MDKA.JK', name: 'Merdeka Copper Gold Tbk', cat: 'idx_stocks', tag: 'IDX Emas/Tembaga' },
  { symbol: 'PGAS.JK', name: 'Perusahaan Gas Negara Tbk', cat: 'idx_stocks', tag: 'IDX Gas' },
  { symbol: 'KLBF.JK', name: 'Kalbe Farma Tbk', cat: 'idx_stocks', tag: 'IDX Farmasi' },
  { symbol: 'GOTO.JK', name: 'GoTo Gojek Tokopedia Tbk', cat: 'idx_stocks', tag: 'IDX Teknologi' },
  { symbol: 'AMMN.JK', name: 'Amman Mineral Internasional Tbk', cat: 'idx_stocks', tag: 'IDX Tambang' },

  // US Global Equities
  { symbol: 'AAPL', name: 'Apple Inc.', cat: 'us_stocks', tag: 'US Tech' },
  { symbol: 'NVDA', name: 'NVIDIA Corporation', cat: 'us_stocks', tag: 'US AI & Chips' },
  { symbol: 'MSFT', name: 'Microsoft Corporation', cat: 'us_stocks', tag: 'US Software' },
  { symbol: 'GOOGL', name: 'Alphabet Inc. (Google)', cat: 'us_stocks', tag: 'US Tech' },
  { symbol: 'AMZN', name: 'Amazon.com, Inc.', cat: 'us_stocks', tag: 'US E-Commerce' },
  { symbol: 'TSLA', name: 'Tesla, Inc.', cat: 'us_stocks', tag: 'US EV & Robotik' },
  { symbol: 'META', name: 'Meta Platforms, Inc.', cat: 'us_stocks', tag: 'US Social Media' },
  { symbol: 'TSM', name: 'Taiwan Semiconductor Mfg.', cat: 'us_stocks', tag: 'Semikonduktor' },
  { symbol: 'AMD', name: 'Advanced Micro Devices', cat: 'us_stocks', tag: 'US Chips' },
  { symbol: 'BRK.B', name: 'Berkshire Hathaway Inc.', cat: 'us_stocks', tag: 'US Holding' },
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.', cat: 'us_stocks', tag: 'US Finansial' },
  { symbol: 'LLY', name: 'Eli Lilly and Company', cat: 'us_stocks', tag: 'US Pharma' },
  { symbol: 'KO', name: 'The Coca-Cola Company', cat: 'us_stocks', tag: 'US Dividen Aristokrat' },

  // Komoditas & Logam Global
  { symbol: 'XAU/USD', name: 'Gold Spot (Emas Murni Dunia)', cat: 'commodities', tag: 'Logam Mulia' },
  { symbol: 'XAG/USD', name: 'Silver Spot (Perak Murni)', cat: 'commodities', tag: 'Logam Industri' },
  { symbol: 'WTI', name: 'WTI Crude Oil (Minyak Mentah)', cat: 'commodities', tag: 'Energi Fosil' },
  { symbol: 'BRENT', name: 'Brent Crude Oil (Minyak Laut Utara)', cat: 'commodities', tag: 'Energi Global' },
  { symbol: 'NG', name: 'Natural Gas (Gas Alam Henry Hub)', cat: 'commodities', tag: 'Energi Gas' },
  { symbol: 'HG', name: 'Copper Futures (Tembaga)', cat: 'commodities', tag: 'Logam Industri' },

  // Kripto & Web3
  { symbol: 'BTC/USDT', name: 'Bitcoin Network', cat: 'crypto', tag: 'Digital Gold' },
  { symbol: 'ETH/USDT', name: 'Ethereum Smart Contract', cat: 'crypto', tag: 'Layer 1' },
  { symbol: 'SOL/USDT', name: 'Solana High Speed Chain', cat: 'crypto', tag: 'Layer 1' },
  { symbol: 'XRP/USDT', name: 'XRP Ledger (Ripple)', cat: 'crypto', tag: 'Cross-Border' },
  { symbol: 'BNB/USDT', name: 'BNB Chain Network', cat: 'crypto', tag: 'Exchange Ecosystem' },

  // Indeks Makro Global
  { symbol: 'IHSG', name: 'Indeks Harga Saham Gabungan (IDX)', cat: 'macro', tag: 'Indeks Domestik' },
  { symbol: 'S&P 500', name: 'S&P 500 Index (US Top 500)', cat: 'macro', tag: 'Indeks Wall St' },
  { symbol: 'Nasdaq 100', name: 'Nasdaq 100 Tech Composite', cat: 'macro', tag: 'Indeks Teknologi' },
  { symbol: 'DXY', name: 'US Dollar Index (Kekuatan Dolar)', cat: 'macro', tag: 'Valas & Moneter' },
  { symbol: 'US 10Y', name: 'US 10-Year Treasury Yield', cat: 'macro', tag: 'Obligasi & Suku Bunga' },
];

interface ReportSearchSuggestion {
  symbol: string;
  name: string;
  tag: string;
  cat?: string;
}

const REPORT_SEARCH_ALIASES: Record<string, string[]> = {
  'BBCA.JK': ['bca', 'bank central asia'],
  'BBRI.JK': ['bri', 'bank rakyat indonesia'],
  'BMRI.JK': ['mandiri', 'bank mandiri'],
  'BBNI.JK': ['bni', 'bank negara indonesia'],
  'TLKM.JK': ['telkom', 'telekomunikasi'],
  'ASII.JK': ['astra'],
  'ICBP.JK': ['indofood'],
  'UNVR.JK': ['unilever'],
  'ADRO.JK': ['adaro', 'batubara'],
  'PTBA.JK': ['bukit asam', 'batubara'],
  'ANTM.JK': ['antam', 'aneka tambang'],
  'MDKA.JK': ['merdeka', 'tembaga'],
  'PGAS.JK': ['pgas', 'pgn', 'gas'],
  'KLBF.JK': ['kalbe', 'farma'],
  'GOTO.JK': ['goto', 'gojek', 'tokopedia'],
  'AMMN.JK': ['amman', 'mineral'],
  'XAU/USD': ['gold', 'emas', 'logam mulia', 'xau'],
  'XAG/USD': ['silver', 'perak', 'xag'],
  WTI: ['oil', 'minyak', 'crude', 'wti'],
  BRENT: ['brent', 'minyak brent'],
  NG: ['gas alam', 'natural gas'],
  HG: ['copper', 'tembaga'],
  'BTC/USDT': ['bitcoin', 'btc', 'kripto'],
  'ETH/USDT': ['ethereum', 'eth'],
  'SOL/USDT': ['solana', 'sol'],
  'XRP/USDT': ['ripple', 'xrp'],
  'BNB/USDT': ['binance', 'bnb'],
  IHSG: ['ihsg', 'jakarta composite', 'indeks indonesia', 'idx', 'jkse'],
  'S&P 500': ['sp500', 's&p', 'spx', 'wall street'],
  'Nasdaq 100': ['nasdaq', 'ndx', 'qqq', 'tech'],
  DXY: ['dxy', 'dolar', 'dollar index', 'usd index'],
  'US 10Y': ['us10y', 'obligasi', 'treasury', 'yield', 'suku bunga'],
};

interface MacroOverviewPayload {
  benchmarks: Array<{
    symbol: string;
    label: string;
    region: string;
    price: number;
    changePct: number;
    unit: string;
    bias: string;
  }>;
  centralBanks: Array<{
    bank: string;
    currency: string;
    rate: string;
    stance: string;
    nextMeeting: string;
    impact: string;
  }>;
  economicCalendar: Array<{
    time: string;
    currency: string;
    event: string;
    impact: string;
    consensus: string;
    previous: string;
  }>;
  updatedAt?: string;
}

export const FinancialReportsPage: React.FC<FinancialReportsPageProps> = ({
  onOpenTickerInDemo,
  onRequestManualRefresh,
}) => {
  const { language, displayCurrency, formatMoneyGlobal, t } = useWorkspaceSettings();
  const [selectedSymbol, setSelectedSymbol] = useState<string>('BBCA.JK');
  const [customSymbolInput, setCustomSymbolInput] = useState<string>('BBCA.JK');
  const [activeCategory, setActiveCategory] = useState<FinancialReportCategory | 'all'>('all');
  const [activeTab, setActiveTab] = useState<ProTabKey>('ringkasan');

  const [report, setReport] = useState<CompanyFinancialReport | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [macroOverview, setMacroOverview] = useState<MacroOverviewPayload | null>(null);
  const [isLoadingMacro, setIsLoadingMacro] = useState<boolean>(false);
  const [statementViewMode, setStatementViewMode] = useState<'nominal' | 'yoy' | 'common_size'>('nominal');
  const [calendarImpactFilter, setCalendarImpactFilter] = useState<'all' | 'High' | 'Medium'>('all');
  const [calendarSearch, setCalendarSearch] = useState<string>('');
  const [copiedReportBrief, setCopiedReportBrief] = useState<boolean>(false);

  // Auto-fill asset & macro search state
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState<boolean>(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState<number>(-1);
  const [remoteSuggestions, setRemoteSuggestions] = useState<ReportSearchSuggestion[]>([]);
  const [isSearchingAssets, setIsSearchingAssets] = useState<boolean>(false);

  const localSuggestions = useMemo<ReportSearchSuggestion[]>(() => {
    const q = customSymbolInput.trim().toLowerCase();
    if (!q) {
      return PRESET_ASSETS.slice(0, 8).map((p) => ({
        symbol: p.symbol,
        name: p.name,
        tag: p.tag,
        cat: p.cat,
      }));
    }
    return PRESET_ASSETS.map((p) => {
      const sym = p.symbol.toLowerCase();
      const symPlain = sym.replace('/', '').replace('.jk', '').replace(/\s+/g, '');
      const name = p.name.toLowerCase();
      const tag = p.tag.toLowerCase();
      const aliases = REPORT_SEARCH_ALIASES[p.symbol] || [];
      let score = 0;
      if (sym === q || symPlain === q || aliases.some((a) => a === q)) score = 120;
      else if (sym.startsWith(q) || symPlain.startsWith(q) || name.startsWith(q)) score = 95;
      else if (aliases.some((a) => a.startsWith(q))) score = 88;
      else if (sym.includes(q) || name.includes(q) || tag.includes(q) || aliases.some((a) => a.includes(q))) {
        score = 68;
      }
      return {
        suggestion: { symbol: p.symbol, name: p.name, tag: p.tag, cat: p.cat },
        score,
      };
    })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((x) => x.suggestion);
  }, [customSymbolInput]);

  const combinedSuggestions = useMemo<ReportSearchSuggestion[]>(() => {
    const merged: ReportSearchSuggestion[] = [...localSuggestions];
    const seen = new Set(merged.map((m) => m.symbol.toUpperCase()));
    for (const r of remoteSuggestions) {
      if (!seen.has(r.symbol.toUpperCase())) {
        seen.add(r.symbol.toUpperCase());
        merged.push(r);
      }
    }
    return merged.slice(0, 10);
  }, [localSuggestions, remoteSuggestions]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setIsSearchDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const q = customSymbolInput.trim();
    if (!isSearchDropdownOpen || q.length < 2) {
      setRemoteSuggestions([]);
      setIsSearchingAssets(false);
      return;
    }
    let cancelled = false;
    setIsSearchingAssets(true);
    const timer = setTimeout(async () => {
      try {
        const resp = await fetch(`/api/terminal/search?q=${encodeURIComponent(q)}`);
        if (!resp.ok || cancelled) return;
        const json = (await resp.json()) as {
          results?: Array<{ symbol: string; name: string; assetClass?: string; exchange?: string }>;
        };
        if (!cancelled && Array.isArray(json.results)) {
          setRemoteSuggestions(
            json.results.map((item) => ({
              symbol: item.symbol,
              name: item.name,
              tag: item.exchange || item.assetClass || 'Pasar Global',
              cat: item.assetClass,
            })),
          );
        }
      } catch {
        // Keep local suggestions quietly
      } finally {
        if (!cancelled) setIsSearchingAssets(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [customSymbolInput, isSearchDropdownOpen]);

  const formatMoney = useCallback(
    (amount: number, sourceCurrency: 'USD' | 'IDR' = 'USD') =>
      formatMoneyGlobal(amount, sourceCurrency),
    [formatMoneyGlobal],
  );

  const fetchReport = useCallback(
    async (sym: string, force = false, isManual = false) => {
      let extraHeaders: Record<string, string> = {};
      if (isManual && onRequestManualRefresh) {
        const hdrs = await onRequestManualRefresh(true);
        if (!hdrs) return;
        extraHeaders = hdrs;
      }
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/financial-report?symbol=${encodeURIComponent(sym)}&lang=${encodeURIComponent(language)}${force ? '&refresh=1' : ''}`,
          { cache: 'no-store', headers: extraHeaders },
        );
        const data = (await res.json()) as CompanyFinancialReport & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Gagal memuat laporan keuangan InvestingPro.');
        }
        setReport(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memuat laporan keuangan & fundamental.');
      } finally {
        setIsLoading(false);
      }
    },
    [language, onRequestManualRefresh],
  );

  const fetchMacroOverview = useCallback(
    async (force = false, isManual = false) => {
      let extraHeaders: Record<string, string> = {};
      if (isManual && onRequestManualRefresh) {
        const hdrs = await onRequestManualRefresh(true);
        if (!hdrs) return;
        extraHeaders = hdrs;
      }
      setIsLoadingMacro(true);
      try {
        const res = await fetch(
          `/api/macro/overview?lang=${encodeURIComponent(language)}${force ? '&refresh=1' : ''}`,
          { cache: 'no-store', headers: extraHeaders },
        );
        if (res.ok) {
          const data = (await res.json()) as MacroOverviewPayload;
          setMacroOverview(data);
        }
      } catch {
        // Keep previous macro overview quietly
      } finally {
        setIsLoadingMacro(false);
      }
    },
    [language, onRequestManualRefresh],
  );

  useEffect(() => {
    void fetchReport(selectedSymbol, false, false);
  }, [selectedSymbol, fetchReport]);

  useEffect(() => {
    void fetchMacroOverview(false, false);
  }, [fetchMacroOverview]);

  const handleSelectReportSymbol = (nextSymbol: string) => {
    const clean = nextSymbol.trim();
    if (!clean) return;
    setSelectedSymbol(clean);
    setCustomSymbolInput(clean);
    setIsSearchDropdownOpen(false);
    setActiveSuggestionIdx(-1);
  };

  const handleSubmitReportSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeSuggestionIdx >= 0 && combinedSuggestions[activeSuggestionIdx]) {
      handleSelectReportSymbol(combinedSuggestions[activeSuggestionIdx].symbol);
      return;
    }
    const raw = customSymbolInput.trim();
    if (!raw) return;
    const upper = raw.toUpperCase();
    const exactMatch = combinedSuggestions.find(
      (s) =>
        s.symbol.toUpperCase() === upper ||
        s.symbol.replace('/', '').replace('.JK', '').toUpperCase() === upper,
    );
    if (exactMatch) {
      handleSelectReportSymbol(exactMatch.symbol);
      return;
    }
    if (combinedSuggestions.length > 0) {
      handleSelectReportSymbol(combinedSuggestions[0].symbol);
      return;
    }
    handleSelectReportSymbol(upper);
  };

  const filteredPresets = useMemo(() => {
    if (activeCategory === 'all') return PRESET_ASSETS;
    return PRESET_ASSETS.filter((p) => p.cat === activeCategory);
  }, [activeCategory]);

  // Derived InvestingPro Values with safe guards
  const proFairValue: ProFairValueData = useMemo(() => {
    if (report?.proFairValue) return report.proFairValue;
    const cp = report?.currentPrice || 1000;
    return {
      fairValuePrice: Math.round(cp * 1.15),
      upsidePercent: 15.0,
      uncertainty: 'Sedang',
      valuationModelsCount: 6,
      models: [
        { name: 'DCF 5-Tahun Cash Flow', targetPrice: Math.round(cp * 1.18), methodology: 'Proyeksi Arus Kas Terdiskon WACC 8.5%' },
        { name: 'Multiple P/E Historis', targetPrice: Math.round(cp * 1.12), methodology: 'P/E Rata-rata Historis 5 Tahun' },
        { name: 'EV/EBITDA Sektoral', targetPrice: Math.round(cp * 1.16), methodology: 'Kelipatan Median Industri Sejenis' },
        { name: 'P/B vs ROE Regression', targetPrice: Math.round(cp * 1.14), methodology: 'Regresi PBV terhadap Imbal Hasil Ekuitas' },
      ],
      analystTargetPrice: Math.round(cp * 1.14),
      analystConsensus: 'Buy',
    };
  }, [report]);

  const proHealth: ProFinancialHealthData = useMemo(() => {
    if (report?.proFinancialHealth) return report.proFinancialHealth;
    return {
      overallScore: 4,
      overallStatus: 'Kinerja Luar Biasa',
      altmanZScore: 3.42,
      altmanZStatus: 'Aman',
      piotroskiFScore: 8,
      piotroskiStatus: 'Sangat Kuat',
      pillars: {
        priceMomentum: 4,
        profitability: 5,
        cashFlow: 4,
        growth: 4,
        relativeValue: 3,
      },
    };
  }, [report]);

  const proTips: ProTipsData = useMemo(() => {
    if (report?.proTips) return report.proTips;
    return {
      bullish: [
        'Arus kas operasional yang sangat solid mampu mendanai seluruh kebutuhan capex dan dividen.',
        'Membayar dividen secara konsisten dengan rekam jejak pertumbuhan imbal hasil stabil.',
        'Margin profitabilitas berada di persentil 15% teratas dalam sektor industri sejenis.',
      ],
      bearish: [
        'Valuasi kelipatan laba saat ini mencerminkan valuasi premium relatif terhadap rata-rata historis.',
        'Pertumbuhan pendapatan kuartalan menunjukkan konsolidasi wajar setelah periode ekspansi tinggi.',
      ],
    };
  }, [report]);

  const isUpsidePositive = proFairValue.upsidePercent >= 0;

  return (
    <div className="space-y-6">
      {/* InvestingPro Header Bar */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1 font-bold tracking-wider uppercase text-amber-600 dark:text-amber-400">
                <Sparkles className="w-3 h-3 text-amber-500" />
                {t('reports.eyebrow')}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {displayCurrency} · {language.toUpperCase()}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              {t('reports.title')}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {t('reports.subtitle')}
            </p>
          </div>

          {/* Auto-Fill Search Box */}
          <div ref={searchBoxRef} className="relative shrink-0 w-full xl:w-auto">
            <form onSubmit={handleSubmitReportSearch} className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-72">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  role="combobox"
                  aria-expanded={isSearchDropdownOpen}
                  aria-autocomplete="list"
                  aria-label="Cari emiten, aset, atau indeks makro dengan auto-fill"
                  value={customSymbolInput}
                  onFocus={() => setIsSearchDropdownOpen(true)}
                  onChange={(e) => {
                    setCustomSymbolInput(e.target.value);
                    setIsSearchDropdownOpen(true);
                    setActiveSuggestionIdx(-1);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setIsSearchDropdownOpen(false);
                      return;
                    }
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setIsSearchDropdownOpen(true);
                      setActiveSuggestionIdx((prev) =>
                        combinedSuggestions.length === 0
                          ? -1
                          : prev < combinedSuggestions.length - 1
                            ? prev + 1
                            : 0,
                      );
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setActiveSuggestionIdx((prev) =>
                        combinedSuggestions.length === 0
                          ? -1
                          : prev > 0
                            ? prev - 1
                            : combinedSuggestions.length - 1,
                      );
                    }
                  }}
                  placeholder="Ketik nama aset (cth: BCA, Emas, IHSG, Nvidia)..."
                  className="w-full pl-8 pr-8 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
                {customSymbolInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomSymbolInput('');
                      setIsSearchDropdownOpen(true);
                      setActiveSuggestionIdx(-1);
                    }}
                    aria-label="Hapus pencarian"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={isLoading}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-60 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                {isLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                <span>Analisis</span>
              </button>
            </form>

            {isSearchDropdownOpen && (combinedSuggestions.length > 0 || isSearchingAssets) && (
              <div
                role="listbox"
                className="absolute right-0 left-0 sm:left-auto sm:w-96 mt-1.5 z-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg overflow-hidden"
              >
                <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Auto-Fill Emiten & Makro</span>
                  {isSearchingAssets && (
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      Mencari...
                    </span>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {combinedSuggestions.map((item, idx) => {
                    const isActive = idx === activeSuggestionIdx;
                    const isCurrent = selectedSymbol.toUpperCase() === item.symbol.toUpperCase();
                    return (
                      <button
                        key={`${item.symbol}-${idx}`}
                        type="button"
                        role="option"
                        aria-selected={isActive || isCurrent}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectReportSymbol(item.symbol);
                        }}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                          isActive
                            ? 'bg-emerald-50 dark:bg-emerald-950/50'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold font-mono text-slate-900 dark:text-slate-100">
                              {item.symbol}
                            </span>
                            {isCurrent && (
                              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                                Aktif
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {item.name}
                          </div>
                        </div>
                        <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                          {item.tag}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Category Filters */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3 min-w-0">
          <div className="flex-1 min-w-0">
            <ScrollableSubMenu
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs"
              trackClassName="gap-1"
              ariaLabel="Filter kategori aset laporan keuangan"
            >
              {(
                [
                  { id: 'all', label: 'Semua Aset' },
                  { id: 'idx_stocks', label: 'Saham IDX Tbk' },
                  { id: 'us_stocks', label: 'Saham US Global' },
                  { id: 'commodities', label: 'Komoditas & Logam' },
                  { id: 'crypto', label: 'Kripto & Web3' },
                  { id: 'macro', label: 'Indeks Makro' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeCategory === cat.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </ScrollableSubMenu>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
            Menampilkan <span className="font-semibold text-slate-900 dark:text-slate-100">{filteredPresets.length}</span> aset pilihan InvestingPro
          </div>
        </div>

        {/* Preset Aset Buttons */}
        <ScrollableSubMenu trackClassName="gap-1.5 py-0.5" ariaLabel="Daftar preset aset InvestingPro">
          {filteredPresets.map((preset) => {
            const isSelected = selectedSymbol.toUpperCase() === preset.symbol.toUpperCase();
            return (
              <button
                key={preset.symbol}
                type="button"
                onClick={() => {
                  setSelectedSymbol(preset.symbol);
                  setCustomSymbolInput(preset.symbol);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-mono font-medium transition-all whitespace-nowrap shrink-0 border cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {preset.symbol}
              </button>
            );
          })}
        </ScrollableSubMenu>
      </section>

      {/* Live Global Macro Radar Strip */}
      {macroOverview && macroOverview.benchmarks.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
              <Globe className="w-4 h-4 text-emerald-500" />
              <span>{t('reports.macroTapeTitle')}</span>
            </div>
            <button
              type="button"
              onClick={() => void fetchMacroOverview(true, true)}
              disabled={isLoadingMacro}
              className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
            >
              <RefreshCw className={`w-3 h-3 ${isLoadingMacro ? 'animate-spin' : ''}`} />
              <span>{language === 'en' ? 'Refresh Macro' : 'Segarkan Makro'}</span>
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            {macroOverview.benchmarks.map((bm) => {
              const isPos = bm.changePct >= 0;
              return (
                <button
                  key={bm.symbol}
                  type="button"
                  onClick={() => handleSelectReportSymbol(bm.symbol)}
                  className="text-left p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-emerald-500/60 transition-colors"
                >
                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                    {bm.symbol}
                  </div>
                  <div className="text-xs font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-0.5 truncate">
                    {bm.unit === 'Rp'
                      ? `Rp${Math.round(bm.price).toLocaleString('id-ID')}`
                      : bm.unit === '$'
                        ? `$${bm.price.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
                        : bm.unit === '%'
                          ? `${bm.price.toFixed(2)}%`
                          : bm.price.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                  </div>
                  <div
                    className={`text-[10px] font-mono font-semibold tabular-nums ${
                      isPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {isPos ? '+' : ''}
                    {bm.changePct.toFixed(2)}%
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-5 py-4 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchReport(selectedSymbol, true, true)}
            className="px-3 py-1 rounded bg-rose-200 dark:bg-rose-900 text-rose-900 dark:text-rose-100 font-semibold text-[11px]"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {isLoading && !report && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-14 text-center text-sm text-slate-500 dark:text-slate-400 space-y-3">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto text-emerald-600" />
          <p className="font-semibold text-slate-900 dark:text-slate-100">
            Mengagregasi data InvestingPro untuk {selectedSymbol}...
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Menghitung model valuasi DCF, kelipatan P/E & EV/EBITDA, skor kesehatan finansial, Altman Z-Score, Piotroski F-Score, serta metrik komparasi kompetitor.
          </p>
        </div>
      )}

      {report && (
        <div className="space-y-6">
          {/* Main Hero Header */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                    {report.symbol}
                  </span>
                  <span>·</span>
                  <span>{report.exchange}</span>
                  <span>·</span>
                  <span>Sektor: <strong className="text-slate-900 dark:text-slate-100">{report.sector}</strong></span>
                  <span>·</span>
                  <span className="text-[11px] font-mono text-slate-400">
                    Diperbarui: {new Date(report.lastUpdated).toLocaleDateString('id-ID')}
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                  {report.companyName}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                  {report.executiveSummary}
                </p>
              </div>

              {/* Price & Action Block */}
              <div className="flex flex-col lg:items-end gap-2 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-slate-800">
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl sm:text-3xl font-extrabold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatMoney(report.currentPrice, report.currency)}
                  </span>
                  <span className="text-xs font-semibold text-slate-400 font-mono uppercase">
                    {displayCurrency}
                  </span>
                </div>
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  Kapitalisasi Pasar: <strong className="text-slate-900 dark:text-slate-100">{formatMoney(report.marketCap, report.currency)}</strong>
                </div>

                <div className="flex items-center gap-2 mt-1">
                  {onOpenTickerInDemo && (
                    <button
                      type="button"
                      onClick={() => onOpenTickerInDemo(report.symbol)}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-xs"
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Trading Demo</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const summaryText = [
                        `${report.symbol} — ${report.companyName} (${report.exchange})`,
                        `Harga: ${formatMoney(report.currentPrice, report.currency)} | Market Cap: ${formatMoney(report.marketCap, report.currency)}`,
                        `Fair Value: ${formatMoney(proFairValue.fairValuePrice, report.currency)} (${proFairValue.upsidePercent >= 0 ? '+' : ''}${proFairValue.upsidePercent.toFixed(1)}%) | Konsensus: ${proFairValue.analystConsensus}`,
                        `Health Score: ${proHealth.overallScore}/5 (${proHealth.overallStatus}) | Altman Z: ${proHealth.altmanZScore} | Piotroski F: ${proHealth.piotroskiFScore}/9`,
                      ].join('\n');
                      navigator.clipboard?.writeText(summaryText).then(() => {
                        setCopiedReportBrief(true);
                        setTimeout(() => setCopiedReportBrief(false), 2000);
                      }).catch(() => {});
                    }}
                    title={language === 'en' ? 'Copy Summary Brief' : 'Salin Ringkasan'}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedReportBrief ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedReportBrief ? (language === 'en' ? 'Copied' : 'Tersalin') : language === 'en' ? 'Brief' : 'Salin'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void fetchReport(selectedSymbol, true, true)}
                    disabled={isLoading}
                    title="Perbarui Data"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Pro Highlighting Row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
              {/* Fair Value Teaser */}
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-3 border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="text-slate-500 text-[11px] font-medium flex items-center justify-between">
                  <span>Nilai Wajar InvestingPro</span>
                  <Sparkles className="w-3 h-3 text-amber-500" />
                </div>
                <div className="text-base font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatMoney(proFairValue.fairValuePrice, report.currency)}
                </div>
                <div className={`text-[11px] font-semibold flex items-center gap-1 ${isUpsidePositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {isUpsidePositive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                  <span>{isUpsidePositive ? '+' : ''}{proFairValue.upsidePercent.toFixed(1)}% ({isUpsidePositive ? 'Undervalued' : 'Overvalued'})</span>
                </div>
              </div>

              {/* Health Score Teaser */}
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-3 border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="text-slate-500 text-[11px] font-medium flex items-center justify-between">
                  <span>Kesehatan Finansial</span>
                  <Gauge className="w-3 h-3 text-emerald-500" />
                </div>
                <div className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <span className="font-mono">{proHealth.overallScore}/5</span>
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    ({proHealth.overallStatus})
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Z-Score: <strong className="text-slate-700 dark:text-slate-300 font-mono">{proHealth.altmanZScore}</strong> · F-Score: <strong className="text-slate-700 dark:text-slate-300 font-mono">{proHealth.piotroskiFScore}/9</strong>
                </div>
              </div>

              {/* Pro Analyst Target */}
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-3 border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="text-slate-500 text-[11px] font-medium flex items-center justify-between">
                  <span>Target Konsensus Analis</span>
                  <Users className="w-3 h-3 text-blue-500" />
                </div>
                <div className="text-base font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatMoney(proFairValue.analystTargetPrice, report.currency)}
                </div>
                <div className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1">
                  <span>Konsensus: {proFairValue.analystConsensus}</span>
                </div>
              </div>

              {/* Pro Dividend */}
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-3 border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="text-slate-500 text-[11px] font-medium flex items-center justify-between">
                  <span>Imbal Hasil Dividen (Yield)</span>
                  <Coins className="w-3 h-3 text-amber-500" />
                </div>
                <div className="text-base font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                  {report.proDividend?.dividendYield ? `${report.proDividend.dividendYield}%` : 'N/A'}
                </div>
                <div className="text-[11px] text-slate-400">
                  {report.proDividend?.dividendStreakYears
                    ? `Berturut-turut ${report.proDividend.dividendStreakYears} tahun`
                    : 'Payout wajar'}
                </div>
              </div>
            </div>
          </section>

          {/* InvestingPro Navigation Tabs */}
          <ScrollableSubMenu
            as="nav"
            ariaLabel="Tab Navigasi InvestingPro"
            className="border-b border-slate-200 dark:border-slate-800 text-xs"
            trackClassName="gap-1 pb-1"
          >
            {(
              [
                { id: 'ringkasan', label: 'Ringkasan Pro', icon: Sparkles },
                { id: 'nilai_wajar', label: 'Nilai Wajar & Valuasi', icon: Gauge },
                { id: 'kesehatan', label: 'Kesehatan Finansial (Z & F-Score)', icon: ShieldCheck },
                { id: 'protips', label: 'Wawasan ProTips', icon: Zap },
                { id: 'laporan', label: 'Laporan Keuangan 3 Dokumen', icon: BarChart3 },
                { id: 'dividen', label: 'Dividen & Modal', icon: Coins },
                { id: 'peer', label: 'Komparasi Peer / Pesaing', icon: Users },
                { id: 'makro', label: 'Makro & Pasokan', icon: Globe },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2 font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors border-b-2 -mb-[1px] cursor-pointer ${
                    isActive
                      ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400 font-bold'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </ScrollableSubMenu>

          {/* TAB 1: RINGKASAN PRO */}
          {activeTab === 'ringkasan' && (
            <div className="space-y-6">
              {/* Section 1: Split Fair Value & Health */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Fair Value Card */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                        <Gauge className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          Nilai Wajar InvestingPro (Fair Value)
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Berdasarkan {proFairValue.valuationModelsCount || proFairValue.models.length} model valuasi finansial
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                      Ketidakpastian: <strong>{proFairValue.uncertainty}</strong>
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between pt-2">
                    <div>
                      <div className="text-xs text-slate-400">Harga Terkini</div>
                      <div className="text-lg font-bold font-mono text-slate-900 dark:text-slate-100">
                        {formatMoney(report.currentPrice, report.currency)}
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-xs text-slate-400">Target Nilai Wajar</div>
                      <div className="text-2xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
                        {formatMoney(proFairValue.fairValuePrice, report.currency)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-400">Potensi Kenaikan</div>
                      <div className={`text-lg font-bold font-mono ${isUpsidePositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {isUpsidePositive ? '+' : ''}{proFairValue.upsidePercent.toFixed(1)}%
                      </div>
                    </div>
                  </div>

                  {/* Range Bar Graphic */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex justify-between text-[11px] text-slate-400 font-mono">
                      <span>Harga Pasar: {formatMoney(report.currentPrice, report.currency)}</span>
                      <span>Target: {formatMoney(proFairValue.fairValuePrice, report.currency)}</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden flex">
                      <div
                        className="bg-slate-400 dark:bg-slate-600 h-full"
                        style={{ width: `${Math.min(100, Math.max(20, (report.currentPrice / proFairValue.fairValuePrice) * 70))}%` }}
                      />
                      <div
                        className="bg-emerald-500 h-full transition-all"
                        style={{ width: `${Math.min(80, Math.max(10, Math.abs(proFairValue.upsidePercent)))}%` }}
                      />
                    </div>
                  </div>

                  {/* Mini models breakdown */}
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs pt-2">
                    {proFairValue.models.slice(0, 3).map((m, i) => (
                      <div key={i} className="py-2 flex items-center justify-between">
                        <span className="text-slate-600 dark:text-slate-400">{m.name}</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          {formatMoney(m.targetPrice, report.currency)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab('nilai_wajar')}
                    className="w-full py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100 transition-colors"
                  >
                    Lihat Rincian Seluruh Model Valuasi →
                  </button>
                </div>

                {/* Financial Health 5-Pillar Card */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          Kesehatan Finansial InvestingPro
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Evaluasi komprehensif lebih dari 100 metrik keuangan
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold text-xs">
                      <Award className="w-3.5 h-3.5" />
                      <span>{proHealth.overallScore} / 5</span>
                    </div>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    {[
                      { label: 'Momentum Harga', val: proHealth.pillars.priceMomentum },
                      { label: 'Profitabilitas (Profitability)', val: proHealth.pillars.profitability },
                      { label: 'Arus Kas (Cash Flow)', val: proHealth.pillars.cashFlow },
                      { label: 'Pertumbuhan (Growth)', val: proHealth.pillars.growth },
                      { label: 'Nilai Relatif (Relative Value)', val: proHealth.pillars.relativeValue },
                    ].map((p, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-600 dark:text-slate-400">{p.label}</span>
                          <span className="font-mono font-bold text-slate-900 dark:text-slate-100">{p.val} / 5</span>
                        </div>
                        <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden flex gap-1">
                          {[1, 2, 3, 4, 5].map((step) => (
                            <div
                              key={step}
                              className={`h-full flex-1 rounded-xs ${
                                step <= p.val
                                  ? step >= 4
                                    ? 'bg-emerald-500'
                                    : step === 3
                                      ? 'bg-amber-500'
                                      : 'bg-rose-500'
                                  : 'bg-transparent'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-2.5 border border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] text-slate-400">Altman Z-Score</div>
                      <div className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">
                        {proHealth.altmanZScore}
                      </div>
                      <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                        Status: {proHealth.altmanZStatus}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-2.5 border border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] text-slate-400">Piotroski F-Score</div>
                      <div className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">
                        {proHealth.piotroskiFScore} / 9
                      </div>
                      <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                        Status: {proHealth.piotroskiStatus}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 2: ProTips Preview */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      <Zap className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        Wawasan Kilat ProTips (InvestingPro Insights)
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Fakta kuantitatif dan sinyal fundamental terpenting yang wajib diketahui
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('protips')}
                    className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    Buka Detail ProTips →
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  {/* Bullish */}
                  <div className="rounded-lg border border-emerald-200 dark:border-emerald-950/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-bold">
                      <ArrowUpRight className="w-4 h-4" />
                      <span>Kekuatan & Katalis Positif ({proTips.bullish.length})</span>
                    </div>
                    <ul className="space-y-2">
                      {proTips.bullish.slice(0, 3).map((tip, i) => (
                        <li key={i} className="flex items-start gap-2 text-slate-700 dark:text-slate-300">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Bearish */}
                  <div className="rounded-lg border border-rose-200 dark:border-rose-950/60 bg-rose-50/50 dark:bg-rose-950/20 p-4 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-rose-700 dark:text-rose-300 font-bold">
                      <ArrowDownRight className="w-4 h-4" />
                      <span>Faktor Risiko & Kewaspadaan ({proTips.bearish.length})</span>
                    </div>
                    <ul className="space-y-2">
                      {proTips.bearish.slice(0, 3).map((tip, i) => (
                        <li key={i} className="flex items-start gap-2 text-slate-700 dark:text-slate-300">
                          <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Section 3: Financial Ratios Grid */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                  <LineChart className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Rasio Finansial Inti vs Benchmark Industri</span>
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {report.ratios.map((r, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-1.5"
                    >
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{r.metric}</div>
                      <div className="text-base font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                        {r.value}
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[10px] pt-1 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-slate-400 truncate">BM: {r.benchmark}</span>
                        <span
                          className={`font-semibold shrink-0 ${
                            r.status === 'Sehat' || r.status === 'Kuat' || r.status === 'Undervalued'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : r.status === 'Waspada'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-sky-600 dark:text-sky-400'
                          }`}
                        >
                          {r.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: NILAI WAJAR & VALUASI */}
          {activeTab === 'nilai_wajar' && (
            <div className="space-y-6">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <Gauge className="w-5 h-5 text-emerald-600" />
                      <span>Model Valuasi Nilai Wajar InvestingPro (Fair Value)</span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      Rata-rata tertimbang dari berbagai metodologi valuasi arus kas diskonto, kelipatan laba, dan regresi nilai buku.
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-400">Target Konsensus Model</div>
                    <div className="text-2xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatMoney(proFairValue.fairValuePrice, report.currency)}
                    </div>
                    <div className="text-xs font-semibold text-slate-500">
                      Potensi {isUpsidePositive ? 'Kenaikan' : 'Penurunan'}: <span className={isUpsidePositive ? 'text-emerald-600' : 'text-rose-600'}>{proFairValue.upsidePercent.toFixed(1)}%</span>
                    </div>
                  </div>
                </div>

                {/* Valuation Models Table */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                    Rincian Model Valuasi yang Digunakan
                  </h4>
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono">
                        <tr>
                          <th className="py-2.5 px-4 font-semibold">Model Valuasi</th>
                          <th className="py-2.5 px-4 font-semibold">Metodologi & Parameter</th>
                          <th className="py-2.5 px-4 text-right font-semibold">Estimasi Harga</th>
                          <th className="py-2.5 px-4 text-right font-semibold">Deviasi vs Harga Pasar</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {proFairValue.models.map((m, idx) => {
                          const diff = ((m.targetPrice - report.currentPrice) / report.currentPrice) * 100;
                          const isPos = diff >= 0;
                          return (
                            <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                              <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                                {m.name}
                              </td>
                              <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                                {m.methodology}
                              </td>
                              <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                                {formatMoney(m.targetPrice, report.currency)}
                              </td>
                              <td className={`py-3 px-4 text-right font-mono font-semibold ${isPos ? 'text-emerald-600' : 'text-rose-600'}`}>
                                {isPos ? '+' : ''}{diff.toFixed(1)}%
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Wall Street / IDX Analyst Consensus Comparison */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="text-slate-400">Konsensus Analis</div>
                    <div className="text-lg font-bold text-blue-600 dark:text-blue-400">
                      {proFairValue.analystConsensus}
                    </div>
                    <div className="text-[11px] text-slate-500">Berdasarkan konsensus analis sekuritas</div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="text-slate-400">Target Rata-Rata Analis</div>
                    <div className="text-lg font-bold font-mono text-slate-900 dark:text-slate-100">
                      {formatMoney(proFairValue.analystTargetPrice, report.currency)}
                    </div>
                    <div className="text-[11px] text-slate-500">Estimasi 12 bulan ke depan</div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="text-slate-400">Tingkat Ketidakpastian Valuasi</div>
                    <div className="text-lg font-bold text-slate-900 dark:text-slate-100">
                      {proFairValue.uncertainty}
                    </div>
                    <div className="text-[11px] text-slate-500">Kesesuaian antar model matematis</div>
                  </div>
                </div>
              </section>

              {/* Interactive 2-Stage DCF Calculator & 5x5 Sensitivity Matrix */}
              <InteractiveDcfCalculator
                report={report}
                formatMoney={formatMoney}
                isEn={language === 'en'}
              />

              {/* Bear / Base / Bull Scenario Matrix & Reverse-DCF Implied Growth */}
              <ValuationScenarioMatrix
                report={report}
                formatMoney={formatMoney}
                isEn={language === 'en'}
              />
            </div>
          )}

          {/* TAB 3: KESEHATAN FINANSIAL (Z & F-SCORE) */}
          {activeTab === 'kesehatan' && (
            <div className="space-y-6">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-emerald-600" />
                      <span>Skor Kesehatan Finansial 5 Pilar InvestingPro</span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      Algoritma penilaian kesehatan perusahaan terhadap lebih dari 100 metrik keuangan relatif terhadap rekan industri.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-extrabold text-xl font-mono">
                      {proHealth.overallScore} / 5
                    </div>
                  </div>
                </div>

                {/* 5 Pillars Detail Grid */}
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                  {[
                    { label: 'Momentum Harga', val: proHealth.pillars.priceMomentum, desc: 'Kekuatan tren harga relatif terhadap indeks pasar' },
                    { label: 'Profitabilitas', val: proHealth.pillars.profitability, desc: 'Margin laba kotor, operasi, dan imbal hasil ekuitas' },
                    { label: 'Arus Kas', val: proHealth.pillars.cashFlow, desc: 'Kemampuan konversi laba ke kas bebas (FCF)' },
                    { label: 'Pertumbuhan', val: proHealth.pillars.growth, desc: 'Laju ekspansi pendapatan dan EPS per tahun' },
                    { label: 'Nilai Relatif', val: proHealth.pillars.relativeValue, desc: 'Daya tarik valuasi dibanding kelipatan sektor' },
                  ].map((p, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2"
                    >
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">{p.label}</div>
                      <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">{p.val} <span className="text-xs text-slate-400 font-normal">/ 5</span></div>
                      <p className="text-[11px] text-slate-500 leading-tight">{p.desc}</p>
                      <div className="w-full bg-slate-200 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-emerald-500 h-full rounded-full"
                          style={{ width: `${(p.val / 5) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Advanced Institutional Distress & Quality Models */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100 dark:border-slate-800">
                  {/* Altman Z-Score Card */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-3 bg-slate-50 dark:bg-slate-950">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Scale className="w-4 h-4 text-emerald-600" />
                        <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">Altman Z-Score (Model Risiko Kebangkrutan)</h4>
                      </div>
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                        {proHealth.altmanZStatus}
                      </span>
                    </div>
                    <div className="text-3xl font-black font-mono text-slate-900 dark:text-slate-100">
                      {proHealth.altmanZScore}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Z-Score di atas 2.99 menunjukkan perusahaan berada di <strong>Zona Aman</strong> dengan probabilitas distres finansial atau kebangkrutan yang sangat minim dalam 2 tahun ke depan.
                    </p>
                  </div>

                  {/* Piotroski F-Score Card */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-3 bg-slate-50 dark:bg-slate-950">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Award className="w-4 h-4 text-emerald-600" />
                        <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">Piotroski F-Score (Skor Kualitas Fundamental)</h4>
                      </div>
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                        {proHealth.piotroskiStatus}
                      </span>
                    </div>
                    <div className="text-3xl font-black font-mono text-slate-900 dark:text-slate-100">
                      {proHealth.piotroskiFScore} <span className="text-sm text-slate-400 font-normal">/ 9</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Skor F-Score berkisar antara 0 hingga 9. Skor 7–9 mencerminkan perbaikan kualitas neraca, margin laba, dan efisiensi operasional yang sangat solid secara historis.
                    </p>
                  </div>
                </div>
              </section>

              {/* DuPont 3-Factor ROE Decomposition & Visual Distress Gauges */}
              <DuPontAndSolvencyPanel
                report={report}
                proHealth={proHealth}
                isEn={language === 'en'}
              />

              {/* Earnings Quality, Cash Conversion & Accruals Diagnostic */}
              <EarningsQualityPanel
                report={report}
                isEn={language === 'en'}
              />
            </div>
          )}

          {/* TAB 4: PROTIPS */}
          {activeTab === 'protips' && (
            <div className="space-y-6">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Zap className="w-5 h-5 text-amber-500" />
                    <span>Wawasan Kilat ProTips (InvestingPro ProTips)</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Sintesis kuantitatif instan yang merangkum kekuatan fundamental dan risiko kritis yang wajib diperhatikan investor.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                  {/* Bullish ProTips */}
                  <div className="space-y-3">
                    <h4 className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 text-sm">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Sinyal Bullish & Keunggulan ({proTips.bullish.length})</span>
                    </h4>
                    <div className="space-y-2.5">
                      {proTips.bullish.map((item, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 flex items-start gap-2.5 text-slate-800 dark:text-slate-200"
                        >
                          <ArrowUpRight className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Bearish ProTips */}
                  <div className="space-y-3">
                    <h4 className="font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5 text-sm">
                      <ShieldAlert className="w-4 h-4" />
                      <span>Sinyal Waspada & Risiko ({proTips.bearish.length})</span>
                    </h4>
                    <div className="space-y-2.5">
                      {proTips.bearish.map((item, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 flex items-start gap-2.5 text-slate-800 dark:text-slate-200"
                        >
                          <ArrowDownRight className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* TAB 5: LAPORAN KEUANGAN 3 DOKUMEN */}
          {activeTab === 'laporan' && (
            <div className="space-y-6">
              {/* Annualized Growth CAGR Strip */}
              <GrowthCagrStrip report={report} isEn={language === 'en'} />

              {/* Multi-Period Margin & ROE Progression Bars */}
              <MarginEfficiencyChartPanel report={report} isEn={language === 'en'} />

              {/* Visual Multi-Period Revenue, Net Income & FCF Snapshot + CSV Export */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                      <PieChart className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>
                        {language === 'en'
                          ? 'Visual Revenue, Net Income & Free Cash Flow Trajectory'
                          : 'Grafik Visual Tren Pendapatan, Laba Bersih & Free Cash Flow'}
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {language === 'en'
                        ? `Displayed in ${displayCurrency} · Base reporting ${report.currency}`
                        : `Ditampilkan dalam ${displayCurrency} · Basis pelaporan ${report.currency}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-[11px] font-semibold">
                      {(
                        [
                          { id: 'nominal', label: language === 'en' ? 'Nominal' : 'Nominal' },
                          { id: 'yoy', label: '% YoY' },
                          { id: 'common_size', label: language === 'en' ? 'Common-Size' : '% Rasio' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setStatementViewMode(m.id)}
                          className={`px-2.5 py-1.5 cursor-pointer transition-colors ${
                            statementViewMode === m.id
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const csvRows = [
                          ['Statement', 'Period', 'Metric1', 'Metric2', 'Metric3', 'Metric4', 'Currency'].join(','),
                          ...report.incomeStatements.map((r) =>
                            ['Income', r.yearOrQuarter, r.revenue, r.grossProfit, r.operatingIncome, r.netIncome, report.currency].join(','),
                          ),
                          ...report.balanceSheets.map((r) =>
                            ['BalanceSheet', r.yearOrQuarter, r.totalAssets, r.totalLiabilities, r.totalEquity, r.cashAndEquivalents, report.currency].join(','),
                          ),
                          ...report.cashFlows.map((r) =>
                            ['CashFlow', r.yearOrQuarter, r.operatingCashFlow, r.investingCashFlow, r.financingCashFlow, r.freeCashFlow, report.currency].join(','),
                          ),
                        ].join('\n');
                        const blob = new Blob([csvRows], { type: 'text/csv;charset=utf-8;' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `${report.symbol.replace(/[^A-Za-z0-9]/g, '_')}_financials.csv`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t('reports.exportCsv')}</span>
                    </button>
                  </div>
                </div>

                {(() => {
                  const maxRev = Math.max(
                    1,
                    ...report.incomeStatements.map((i) => Math.abs(i.revenue || 0)),
                  );
                  return (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                      {report.incomeStatements.map((item, idx) => {
                        const cf = report.cashFlows[idx];
                        const revPct = Math.min(100, Math.max(8, (Math.abs(item.revenue) / maxRev) * 100));
                        const netPct = Math.min(100, Math.max(4, (Math.abs(item.netIncome) / maxRev) * 100));
                        const fcfPct = cf ? Math.min(100, Math.max(4, (Math.abs(cf.freeCashFlow) / maxRev) * 100)) : 0;
                        return (
                          <div
                            key={idx}
                            className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2.5"
                          >
                            <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                              {item.yearOrQuarter}
                            </div>
                            <div className="space-y-1">
                              <div className="flex justify-between text-[11px]">
                                <span className="text-slate-500">Revenue</span>
                                <span className="font-mono font-semibold">{formatMoney(item.revenue, report.currency)}</span>
                              </div>
                              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                <div className="h-full bg-blue-500 rounded-full" style={{ width: `${revPct}%` }} />
                              </div>
                            </div>
                            <div className="space-y-1">
                              <div className="flex justify-between text-[11px]">
                                <span className="text-slate-500">Net Income</span>
                                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                                  {formatMoney(item.netIncome, report.currency)}
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${netPct}%` }} />
                              </div>
                            </div>
                            {cf && (
                              <div className="space-y-1">
                                <div className="flex justify-between text-[11px]">
                                  <span className="text-slate-500">Free Cash Flow</span>
                                  <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                                    {formatMoney(cf.freeCashFlow, report.currency)}
                                  </span>
                                </div>
                                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                  <div className="h-full bg-amber-500 rounded-full" style={{ width: `${fcfPct}%` }} />
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </section>

              {/* Income Statement */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 overflow-x-auto">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                    <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Laporan Laba Rugi (Income Statement)</span>
                  </h3>
                  <span className="text-xs font-mono text-slate-400">Mata Uang: {displayCurrency}</span>
                </div>
                <table className="w-full text-xs font-mono text-left">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2.5 pr-4">Periode</th>
                      <th className="py-2.5 px-4 text-right">Pendapatan</th>
                      <th className="py-2.5 px-4 text-right">Laba Kotor</th>
                      <th className="py-2.5 px-4 text-right">Laba Operasional</th>
                      <th className="py-2.5 px-4 text-right">Laba Bersih</th>
                      <th className="py-2.5 pl-4 text-right">EPS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {report.incomeStatements.map((item, i) => {
                      const prev = report.incomeStatements[i + 1];
                      const fmtCell = (val: number, prevVal?: number, baseVal?: number) => {
                        if (statementViewMode === 'common_size' && baseVal && baseVal !== 0) {
                          return `${((val / baseVal) * 100).toFixed(1)}%`;
                        }
                        if (statementViewMode === 'yoy') {
                          if (!prevVal || prevVal === 0) return '—';
                          const pct = ((val - prevVal) / Math.abs(prevVal)) * 100;
                          return `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
                        }
                        return formatMoney(val, report.currency);
                      };
                      return (
                        <tr key={i} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                          <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-slate-100">
                            {item.yearOrQuarter}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums">
                            {fmtCell(item.revenue, prev?.revenue, item.revenue)}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums">
                            {fmtCell(item.grossProfit, prev?.grossProfit, item.revenue)}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums">
                            {fmtCell(item.operatingIncome, prev?.operatingIncome, item.revenue)}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-emerald-600 dark:text-emerald-400 font-bold">
                            {fmtCell(item.netIncome, prev?.netIncome, item.revenue)}
                          </td>
                          <td className="py-3 pl-4 text-right tabular-nums font-semibold">
                            {statementViewMode === 'yoy'
                              ? fmtCell(item.eps, prev?.eps)
                              : item.eps.toLocaleString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>

              {/* Balance Sheet */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 overflow-x-auto">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Neraca Keuangan (Balance Sheet)</span>
                  </h3>
                  <span className="text-xs font-mono text-slate-400">Mata Uang: {report.currency}</span>
                </div>
                <table className="w-full text-xs font-mono text-left">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2.5 pr-4">Periode</th>
                      <th className="py-2.5 px-4 text-right">Total Aset</th>
                      <th className="py-2.5 px-4 text-right">Total Liabilitas</th>
                      <th className="py-2.5 px-4 text-right">Ekuitas Bersih</th>
                      <th className="py-2.5 px-4 text-right">Kas & Setara Kas</th>
                      <th className="py-2.5 pl-4 text-right">Total Utang</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {report.balanceSheets.map((item, i) => {
                      const prev = report.balanceSheets[i + 1];
                      const fmtCell = (val: number, prevVal?: number) => {
                        if (statementViewMode === 'common_size' && item.totalAssets !== 0) {
                          return `${((val / item.totalAssets) * 100).toFixed(1)}%`;
                        }
                        if (statementViewMode === 'yoy') {
                          if (!prevVal || prevVal === 0) return '—';
                          const pct = ((val - prevVal) / Math.abs(prevVal)) * 100;
                          return `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
                        }
                        return formatMoney(val, report.currency);
                      };
                      return (
                        <tr key={i} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                          <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-slate-100">
                            {item.yearOrQuarter}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums font-semibold">
                            {fmtCell(item.totalAssets, prev?.totalAssets)}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-rose-600 dark:text-rose-400">
                            {fmtCell(item.totalLiabilities, prev?.totalLiabilities)}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums font-bold text-slate-900 dark:text-slate-100">
                            {fmtCell(item.totalEquity, prev?.totalEquity)}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                            {fmtCell(item.cashAndEquivalents, prev?.cashAndEquivalents)}
                          </td>
                          <td className="py-3 pl-4 text-right tabular-nums">
                            {fmtCell(item.totalDebt, prev?.totalDebt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>

              {/* Cash Flow Statement */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 overflow-x-auto">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                    <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Laporan Arus Kas (Cash Flow Statement)</span>
                  </h3>
                  <span className="text-xs font-mono text-slate-400">Mata Uang: {report.currency}</span>
                </div>
                <table className="w-full text-xs font-mono text-left">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2.5 pr-4">Periode</th>
                      <th className="py-2.5 px-4 text-right">Arus Kas Operasi</th>
                      <th className="py-2.5 px-4 text-right">Arus Kas Investasi</th>
                      <th className="py-2.5 px-4 text-right">Arus Kas Pendanaan</th>
                      <th className="py-2.5 pl-4 text-right">Arus Kas Bebas (FCF)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {report.cashFlows.map((item, i) => {
                      const prev = report.cashFlows[i + 1];
                      const revBase = report.incomeStatements[i]?.revenue || 0;
                      const fmtCell = (val: number, prevVal?: number) => {
                        if (statementViewMode === 'common_size' && revBase !== 0) {
                          return `${((val / revBase) * 100).toFixed(1)}%`;
                        }
                        if (statementViewMode === 'yoy') {
                          if (!prevVal || prevVal === 0) return '—';
                          const pct = ((val - prevVal) / Math.abs(prevVal)) * 100;
                          return `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
                        }
                        return formatMoney(val, report.currency);
                      };
                      return (
                        <tr key={i} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                          <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-slate-100">
                            {item.yearOrQuarter}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                            {fmtCell(item.operatingCashFlow, prev?.operatingCashFlow)}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-slate-600 dark:text-slate-400">
                            {fmtCell(item.investingCashFlow, prev?.investingCashFlow)}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-slate-600 dark:text-slate-400">
                            {fmtCell(item.financingCashFlow, prev?.financingCashFlow)}
                          </td>
                          <td className="py-3 pl-4 text-right tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                            {fmtCell(item.freeCashFlow, prev?.freeCashFlow)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            </div>
          )}

          {/* TAB 6: DIVIDEN & MODAL */}
          {activeTab === 'dividen' && (
            <div className="space-y-6">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Coins className="w-5 h-5 text-amber-500" />
                    <span>Dividen & Pengembalian Modal Pemegang Saham</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Profil pembagian keuntungan, kesinambungan dividen tahunan, dan rasio pembayaran (payout ratio).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1">
                    <div className="text-slate-500 text-[11px]">Imbal Hasil Dividen (Yield)</div>
                    <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                      {report.proDividend?.dividendYield ? `${report.proDividend.dividendYield}%` : 'N/A'}
                    </div>
                    <p className="text-[11px] text-slate-400">Yield tahunan terhadap harga pasar saat ini</p>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1">
                    <div className="text-slate-500 text-[11px]">Rasio Pembayaran (Payout Ratio)</div>
                    <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">
                      {report.proDividend?.payoutRatio ? `${report.proDividend.payoutRatio}%` : 'N/A'}
                    </div>
                    <p className="text-[11px] text-slate-400">Persentase laba bersih yang dibagikan</p>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1">
                    <div className="text-slate-500 text-[11px]">Rekam Jejak Kenaikan Dividen</div>
                    <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">
                      {report.proDividend?.dividendStreakYears || 5} Tahun
                    </div>
                    <p className="text-[11px] text-slate-400">Berturut-turut tanpa pemotongan</p>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1">
                    <div className="text-slate-500 text-[11px]">Dividen Tahunan per Lembar</div>
                    <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">
                      {report.proDividend?.annualDividend
                        ? formatMoney(report.proDividend.annualDividend, report.currency)
                        : formatMoney(report.currentPrice * 0.035, report.currency)}
                    </div>
                    <p className="text-[11px] text-slate-400">Estimasi dividen kumulatif tahunan</p>
                  </div>
                </div>
              </section>

              {/* Interactive DRIP & Dividend Compounding Simulator */}
              <DividendCompoundingSimulator
                report={report}
                formatMoney={formatMoney}
                isEn={language === 'en'}
              />
            </div>
          )}

          {/* TAB 7: KOMPARASI PEER / PESAING INDUSTRI */}
          {activeTab === 'peer' && (
            <div className="space-y-6">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <Users className="w-5 h-5 text-emerald-600" />
                      <span>Komparasi Peer & Kompetitor Sejenis (InvestingPro Peer Matrix)</span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      Perbandingan langsung valuasi, margin keuntungan, dan kapitalisasi pasar terhadap emiten sekelas dalam sektor yang sama.
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-xs text-left font-mono">
                    <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Emiten / Peer</th>
                        <th className="py-2.5 px-4 text-right font-semibold">Kapitalisasi Pasar</th>
                        <th className="py-2.5 px-4 text-right font-semibold">P/E Ratio</th>
                        <th className="py-2.5 px-4 text-right font-semibold">PBV</th>
                        <th className="py-2.5 px-4 text-right font-semibold">EV/EBITDA</th>
                        <th className="py-2.5 px-4 text-right font-semibold">Net Margin</th>
                        <th className="py-2.5 px-4 text-right font-semibold">Upside Nilai Wajar</th>
                        <th className="py-2.5 px-4 text-center font-semibold">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {/* Current Company Row */}
                      <tr className="bg-emerald-50/40 dark:bg-emerald-950/20 font-bold">
                        <td className="py-3 px-4 text-emerald-700 dark:text-emerald-300">
                          {report.symbol} (Aset Ini)
                        </td>
                        <td className="py-3 px-4 text-right">
                          {formatMoney(report.marketCap, report.currency)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {report.ratios.find((r) => r.metric.includes('P/E') || r.metric.includes('PER'))?.value || '18.4x'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {report.ratios.find((r) => r.metric.includes('PBV') || r.metric.includes('P/B'))?.value || '3.2x'}
                        </td>
                        <td className="py-3 px-4 text-right">12.5x</td>
                        <td className="py-3 px-4 text-right text-emerald-600">28.4%</td>
                        <td className="py-3 px-4 text-right text-emerald-600 font-bold">
                          +{proFairValue.upsidePercent.toFixed(1)}%
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="text-[10px] uppercase font-bold text-emerald-600">Terpilih</span>
                        </td>
                      </tr>

                      {/* Peer List */}
                      {(report.proPeers || [
                        { symbol: 'BBRI.JK', name: 'Bank Rakyat Indonesia', marketCap: 750000000000000, peRatio: 12.4, pbv: 2.1, evEbitda: 9.8, netMargin: 24.5, fairValueUpside: 22.0 },
                        { symbol: 'BMRI.JK', name: 'Bank Mandiri Tbk', marketCap: 620000000000000, peRatio: 11.2, pbv: 1.9, evEbitda: 8.9, netMargin: 26.2, fairValueUpside: 19.5 },
                        { symbol: 'BBNI.JK', name: 'Bank Negara Indonesia', marketCap: 205000000000000, peRatio: 9.8, pbv: 1.3, evEbitda: 7.5, netMargin: 21.0, fairValueUpside: 28.0 },
                      ]).map((peer: ProPeerItem, idx: number) => (
                        <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                            <div>{peer.symbol}</div>
                            <div className="text-[10px] text-slate-400 font-normal">{peer.name}</div>
                          </td>
                          <td className="py-3 px-4 text-right text-slate-700 dark:text-slate-300">
                            {formatMoney(peer.marketCap, report.currency)}
                          </td>
                          <td className="py-3 px-4 text-right">{peer.peRatio.toFixed(1)}x</td>
                          <td className="py-3 px-4 text-right">{peer.pbv.toFixed(1)}x</td>
                          <td className="py-3 px-4 text-right">{peer.evEbitda.toFixed(1)}x</td>
                          <td className="py-3 px-4 text-right text-emerald-600 font-semibold">{peer.netMargin.toFixed(1)}%</td>
                          <td className="py-3 px-4 text-right font-bold text-emerald-600">
                            +{peer.fairValueUpside.toFixed(1)}%
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedSymbol(peer.symbol);
                                  setCustomSymbolInput(peer.symbol);
                                }}
                                className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[10px] font-semibold text-slate-900 dark:text-slate-100"
                              >
                                Analisis
                              </button>
                              {onOpenTickerInDemo && (
                                <button
                                  type="button"
                                  onClick={() => onOpenTickerInDemo(peer.symbol)}
                                  title="Eksekusi di Trading Demo"
                                  className="p-1 rounded bg-emerald-600 text-white hover:bg-emerald-700 text-[10px]"
                                >
                                  <TrendingUp className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* TAB 8: MAKRO & PASOKAN */}
          {activeTab === 'makro' && (
            <div className="space-y-6">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
                    <Globe className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    <span>Fundamental Makro, Cadangan Pasokan & Geopolitik</span>
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2">
                    <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-emerald-600" />
                      <span>Dinamika Cadangan & Pasokan</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      {report.macroFundamentals?.supplyOrReserves || 'Tingkat cadangan global dan elastisitas pasokan komoditas.'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2">
                    <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Percent className="w-4 h-4 text-blue-600" />
                      <span>Sensitivitas Inflasi & Suku Bunga</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      {report.macroFundamentals?.inflationImpact || 'Sensitivitas terhadap arah suku bunga acuan bank sentral (The Fed / BI).'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2">
                    <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Flame className="w-4 h-4 text-rose-600" />
                      <span>Eksposur Risiko Geopolitik</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      {report.macroFundamentals?.geopoliticalRisk || 'Dampak tensi geopolitik, rute logistik maritim, dan embargo dagang.'}
                    </p>
                  </div>
                </div>

                {report.macroFundamentals?.demandDrivers && report.macroFundamentals.demandDrivers.length > 0 && (
                  <div className="pt-3 space-y-2">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">Katalis Permintaan Utama:</div>
                    <div className="flex flex-wrap gap-2 text-xs">
                      {report.macroFundamentals.demandDrivers.map((d, i) => (
                        <div
                          key={i}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-medium"
                        >
                          {d}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {macroOverview && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Central Bank Policy Rates */}
                  <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 overflow-x-auto">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <Activity className="w-4 h-4 text-emerald-500" />
                      <span>{t('reports.centralBankTitle')}</span>
                    </h4>
                    <table className="w-full text-xs text-left">
                      <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono">
                        <tr>
                          <th className="py-2 pr-3">{language === 'en' ? 'Central Bank' : 'Bank Sentral'}</th>
                          <th className="py-2 px-3 text-right">{language === 'en' ? 'Policy Rate' : 'Suku Bunga'}</th>
                          <th className="py-2 px-3">{language === 'en' ? 'Stance' : 'Arah Kebijakan'}</th>
                          <th className="py-2 pl-3">{language === 'en' ? 'Key Impact' : 'Dampak Utama'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {macroOverview.centralBanks.map((cb, idx) => (
                          <tr key={idx}>
                            <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-slate-100">
                              <div>{cb.bank}</div>
                              <div className="text-[10px] font-mono text-slate-400">{cb.currency} · {cb.nextMeeting}</div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                              {cb.rate}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{cb.stance}</td>
                            <td className="py-2.5 pl-3 text-[11px] text-slate-500 dark:text-slate-400">{cb.impact}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </section>

                  {/* Economic Calendar */}
                  <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 overflow-x-auto">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        <DollarSign className="w-4 h-4 text-amber-500" />
                        <span>{t('reports.calendarTitle')}</span>
                      </h4>
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden font-semibold">
                          {(['all', 'High', 'Medium'] as const).map((lvl) => (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => setCalendarImpactFilter(lvl)}
                              className={`px-2 py-1 cursor-pointer ${
                                calendarImpactFilter === lvl
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {lvl === 'all' ? (language === 'en' ? 'All' : 'Semua') : lvl}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={calendarSearch}
                          onChange={(e) => setCalendarSearch(e.target.value)}
                          placeholder={language === 'en' ? 'Filter CCY / event...' : 'Cari mata uang / agenda...'}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-36 sm:w-44"
                        />
                      </div>
                    </div>
                    <table className="w-full text-xs text-left">
                      <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono">
                        <tr>
                          <th className="py-2 pr-3">{language === 'en' ? 'Time / CCY' : 'Waktu / Mata Uang'}</th>
                          <th className="py-2 px-3">{language === 'en' ? 'Macro Event' : 'Agenda Ekonomi'}</th>
                          <th className="py-2 px-3 text-center">{language === 'en' ? 'Impact' : 'Dampak'}</th>
                          <th className="py-2 pl-3 text-right">{language === 'en' ? 'Cons / Prev' : 'Kons / Sblm'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {macroOverview.economicCalendar
                          .filter((ev) => {
                            if (calendarImpactFilter !== 'all' && ev.impact !== calendarImpactFilter) return false;
                            const q = calendarSearch.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              ev.currency.toLowerCase().includes(q) ||
                              ev.event.toLowerCase().includes(q) ||
                              ev.time.toLowerCase().includes(q)
                            );
                          })
                          .map((ev, idx) => (
                            <tr key={idx}>
                              <td className="py-2.5 pr-3 font-mono whitespace-nowrap">
                                <div className="font-semibold text-slate-900 dark:text-slate-100">{ev.time}</div>
                                <div className="text-[10px] text-slate-400">{ev.currency}</div>
                              </td>
                              <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">
                                {ev.event}
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                    ev.impact === 'High'
                                      ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                                      : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                  }`}
                                >
                                  {ev.impact}
                                </span>
                              </td>
                              <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                                {ev.consensus} / <span className="text-slate-400">{ev.previous}</span>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </section>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
