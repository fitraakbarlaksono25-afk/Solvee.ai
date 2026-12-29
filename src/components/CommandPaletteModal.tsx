import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart2,
  BookmarkCheck,
  Bot,
  Briefcase,
  CandlestickChart,
  Command,
  Cpu,
  FileSpreadsheet,
  Gift,
  Globe,
  GraduationCap,
  Home,
  Landmark,
  Layers,
  Lock,
  Moon,
  Newspaper,
  Palette,
  Search,
  Shield,
  Sparkles,
  Sun,
  Table2,
  Terminal,
  TrendingUp,
  UserCircle,
  Users,
  Video,
  X,
} from 'lucide-react';

export type CommandPaletteCategory = 'page' | 'ticker' | 'action';

export interface CommandPaletteItem {
  id: string;
  title: string;
  subtitle: string;
  category: CommandPaletteCategory;
  keywords: string;
  badge?: string;
  locked?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: 'id' | 'en';
  isDarkActive: boolean;
  isAdmin: boolean;
  isSignedIn?: boolean;
  onToggleDark: () => void;
  onOpenThemeStudio: () => void;
  onSelectTicker: (ticker: string) => void;
  onNavigate: {
    landing: () => void;
    dashboard: () => void;
    demo: () => void;
    bot: () => void;
    quant: () => void;
    macro: () => void;
    intel: () => void;
    ipo: () => void;
    airdrops: () => void;
    academy: () => void;
    coder: () => void;
    spreadsheet: () => void;
    businessAnalyzer?: () => void;
    savedBusinesses?: () => void;
    agents: () => void;
    community: () => void;
    financials: () => void;
    news: () => void;
    marketNews: () => void;
    profile: () => void;
    studio?: () => void;
  };
}

const POPULAR_TICKERS: Array<{ ticker: string; name: string; region: string }> = [
  { ticker: 'BTC/USDT', name: 'Bitcoin Spot', region: 'Kripto' },
  { ticker: 'ETH/USDT', name: 'Ethereum Spot', region: 'Kripto' },
  { ticker: 'SOL/USDT', name: 'Solana Spot', region: 'Kripto' },
  { ticker: 'XAU/USD', name: 'Emas Spot Dunia', region: 'Komoditas' },
  { ticker: 'BBCA.JK', name: 'Bank Central Asia', region: 'Indonesia · IDX' },
  { ticker: 'BBRI.JK', name: 'Bank Rakyat Indonesia', region: 'Indonesia · IDX' },
  { ticker: 'TLKM.JK', name: 'Telkom Indonesia', region: 'Indonesia · IDX' },
  { ticker: 'NVDA', name: 'NVIDIA Corporation', region: 'AS · NASDAQ' },
  { ticker: 'AAPL', name: 'Apple Inc.', region: 'AS · NASDAQ' },
  { ticker: 'TSLA', name: 'Tesla Inc.', region: 'AS · NASDAQ' },
  { ticker: '9023.T', name: 'Tokyo Metro Co.', region: 'Jepang · TSE' },
  { ticker: 'HYUNDAI.NS', name: 'Hyundai Motor India', region: 'India · NSE' },
  { ticker: '0300.HK', name: 'Midea Group', region: 'Hong Kong · HKEX' },
  { ticker: 'RPI.L', name: 'Raspberry Pi Holdings', region: 'Inggris · LSE' },
];

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  language,
  isDarkActive,
  isAdmin,
  isSignedIn = true,
  onToggleDark,
  onOpenThemeStudio,
  onSelectTicker,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      const t = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [isOpen]);

  const baseItems = useMemo<CommandPaletteItem[]>(() => {
    const en = language === 'en';
    const pages: CommandPaletteItem[] = [
      {
        id: 'page-landing',
        title: en ? 'Home' : 'Beranda',
        subtitle: en ? 'Overview, features & global highlights' : 'Ringkasan fitur dan sorotan platform',
        category: 'page',
        keywords: 'home beranda landing solvee utama',
        icon: Home,
        onSelect: onNavigate.landing,
      },
      {
        id: 'page-dashboard',
        title: en ? 'Market Scanner' : 'Pemindai Pasar',
        subtitle: en ? 'Automated multi-asset technical scan' : 'Pemindaian teknikal saham, kripto & forex',
        category: 'page',
        keywords: 'scanner pemindai sinyal teknikal dashboard',
        icon: BarChart2,
        onSelect: onNavigate.dashboard,
      },
      {
        id: 'page-demo',
        title: en ? 'Trading Backtest & Chart' : 'Trading Backtest & Chart',
        subtitle: en ? 'Interactive chart with pan/zoom on all tools' : 'Chart interaktif, pan/zoom di semua tool',
        category: 'page',
        keywords: 'chart tradingview backtest demo grafik tool pan zoom',
        badge: 'Backtest',
        icon: CandlestickChart,
        onSelect: onNavigate.demo,
      },
      {
        id: 'page-ipo',
        title: en ? 'Global IPO & e-IPO Hub' : 'IPO & e-IPO Global',
        subtitle: en ? '21 countries, auto-ingestion & regulator directory' : '21 negara, deteksi otomatis & direktori bursa',
        category: 'page',
        keywords: 'ipo e-ipo saham baru global indonesia nasdaq sec jepang india hong kong',
        badge: 'Live Auto',
        icon: Landmark,
        onSelect: onNavigate.ipo,
      },
      {
        id: 'page-macro',
        title: en ? 'Macro & Demographics' : 'Makro & Demografi',
        subtitle: en ? 'Interest rates, CPI, M2 money supply & country selector' : 'Suku bunga, inflasi, CPI, M2 & pilih negara',
        category: 'page',
        keywords: 'makro demografi inflasi cpi m2 suku bunga fed bi ekonomi',
        icon: Globe,
        onSelect: onNavigate.macro,
      },
      {
        id: 'page-market-news',
        title: en ? 'Market News (30s Auto)' : 'Berita Pasar (Auto 30 dtk)',
        subtitle: en ? 'Read full articles in-app with auto-refresh' : 'Artikel pasar & ekonomi dibaca langsung di web',
        category: 'page',
        keywords: 'berita news artikel pasar ekonomi auto refresh',
        badge: '30 dtk',
        icon: Newspaper,
        onSelect: onNavigate.marketNews,
      },
      {
        id: 'page-news',
        title: 'Insider Trading',
        subtitle: en ? 'SEC filings, director trades & institutional flow' : 'Aktivitas direksi, transaksi insider & arus dana',
        category: 'page',
        keywords: 'insider trading direksi sec form 4 institusi',
        icon: Shield,
        onSelect: onNavigate.news,
      },
      {
        id: 'page-bot',
        title: en ? 'Demo Trading Bot' : 'Bot Trading Demo',
        subtitle: en ? 'Virtual simulation bot (not real money)' : 'Simulasi bot virtual, bukan uang asli',
        category: 'page',
        keywords: 'bot trading demo simulasi virtual otomatis',
        badge: 'Demo',
        icon: Bot,
        onSelect: onNavigate.bot,
      },
      {
        id: 'page-quant',
        title: 'Quant Lab',
        subtitle: en ? 'Quantitative strategies & multi-factor models' : 'Strategi kuantitatif & backtest multi-faktor',
        category: 'page',
        keywords: 'quant kuantitatif strategi backtest model',
        icon: Cpu,
        onSelect: onNavigate.quant,
      },
      {
        id: 'page-intel',
        title: 'Terminal Intel',
        subtitle: en ? 'Orderbook, flows & cross-market intelligence' : 'Intelijen lintas pasar, likuiditas & katalis',
        category: 'page',
        keywords: 'intel terminal orderbook likuiditas katalis',
        icon: Layers,
        onSelect: onNavigate.intel,
      },
      {
        id: 'page-academy',
        title: 'Trader Academy',
        subtitle: en ? 'Courses updated automatically every 5 hours' : 'Modul edukasi baru otomatis tiap 5 jam',
        category: 'page',
        keywords: 'academy kursus belajar edukasi course trader',
        icon: GraduationCap,
        onSelect: onNavigate.academy,
      },
      {
        id: 'page-financials',
        title: en ? 'Financial Reports' : 'Laporan Keuangan',
        subtitle: en ? 'Balance sheets, income statements & ratios' : 'Neraca, laba rugi, arus kas & rasio emiten',
        category: 'page',
        keywords: 'laporan keuangan fundamental neraca eps per pbv',
        icon: FileSpreadsheet,
        onSelect: onNavigate.financials,
      },
      {
        id: 'page-agents',
        title: 'AI Agents Studio',
        subtitle: en ? 'Multi-agent research & decision workspace' : 'Ruang riset & diskusi multi-agen pintar',
        category: 'page',
        keywords: 'ai agent chat riset analisis pintar',
        icon: Sparkles,
        onSelect: onNavigate.agents,
      },
      {
        id: 'page-community',
        title: en ? 'Community Forum' : 'Komunitas Trader',
        subtitle: en ? 'Share setups, threads & market theses' : 'Diskusi setup, thread & ide pasar bersama',
        category: 'page',
        keywords: 'komunitas forum diskusi thread trader',
        icon: Users,
        onSelect: onNavigate.community,
      },
      {
        id: 'page-spreadsheet',
        title: 'Spreadsheet',
        subtitle: en ? 'Portfolio journal & custom formula sheets' : 'Jurnal portofolio, kalkulator & tabel rumus',
        category: 'page',
        keywords: 'spreadsheet excel sheet tabel jurnal portofolio',
        icon: Table2,
        onSelect: onNavigate.spreadsheet,
      },
      {
        id: 'page-coder',
        title: 'IndoCode Terminal',
        subtitle: en ? 'Coding workspace for Pine/Python/TS scripts' : 'Ruang koding skrip indikator & utilitas data',
        category: 'page',
        keywords: 'code koding terminal pine python typescript',
        icon: Terminal,
        onSelect: onNavigate.coder,
      },
      {
        id: 'page-airdrops',
        title: 'Airdrop & Events',
        subtitle: en ? 'Curated web3 & exchange event tracker' : 'Pantau kampanye airdrop & jadwal event pasar',
        category: 'page',
        keywords: 'airdrop event promo web3 kripto',
        icon: Gift,
        onSelect: onNavigate.airdrops,
      },
      {
        id: 'page-profile',
        title: en ? 'Profile & Settings' : 'Profil & Pengaturan',
        subtitle: en ? 'Account, watchlist & saved trading plans' : 'Akun, watchlist & rencana trading tersimpan',
        category: 'page',
        keywords: 'profil akun settings pengaturan watchlist',
        icon: UserCircle,
        onSelect: onNavigate.profile,
      },
    ];

    if (onNavigate.businessAnalyzer) {
      pages.push({
        id: 'page-business-analyzer',
        title: en ? 'Business Analyzer' : 'Analisa Bisnis Mandiri',
        subtitle: en
          ? 'Profit/loss, BEP, benchmarks & action plan for owners'
          : 'Cek untung rugi, BEP, evaluasi & rencana perbaikan usaha',
        category: 'page',
        keywords: 'analisa bisnis umkm usaha untung rugi bep evaluasi modal hpp kas',
        icon: Briefcase,
        onSelect: onNavigate.businessAnalyzer,
      });
    }

    if (onNavigate.savedBusinesses) {
      pages.push({
        id: 'page-saved-businesses',
        title: en ? 'Saved Businesses' : 'Bisnis Tersimpan',
        subtitle: en
          ? 'Private business archive visible only to your account'
          : 'Arsip bisnis tersimpan privat khusus akun Anda',
        category: 'page',
        keywords: 'bisnis tersimpan arsip riwayat usaha privat akun',
        icon: BookmarkCheck,
        onSelect: onNavigate.savedBusinesses,
      });
    }

    if (isAdmin && onNavigate.studio) {
      pages.push({
        id: 'page-studio',
        title: 'Lemo-Opuscar Studio',
        subtitle: en ? 'Interactive motion & visual creation studio' : 'Studio animasi & kreasi visual interaktif',
        category: 'page',
        keywords: 'studio video animasi motion lemo opuscar',
        icon: Video,
        onSelect: onNavigate.studio,
      });
    }

    const unlockedPageIds = new Set(['page-landing', 'page-dashboard', 'page-community', 'page-market-news']);
    const pagesWithLock = pages.map((p) =>
      !isSignedIn && !unlockedPageIds.has(p.id)
        ? { ...p, locked: true, badge: p.badge || (en ? 'Login' : 'Login') }
        : p,
    );

    const tickers: CommandPaletteItem[] = POPULAR_TICKERS.map((entry) => ({
      id: `ticker-${entry.ticker}`,
      title: entry.ticker,
      subtitle: `${entry.name} · ${entry.region}`,
      category: 'ticker',
      keywords: `${entry.ticker} ${entry.name} ${entry.region} chart ticker saham kripto`,
      badge: 'Chart',
      locked: !isSignedIn,
      icon: TrendingUp,
      onSelect: () => onSelectTicker(entry.ticker),
    }));

    const actions: CommandPaletteItem[] = [
      {
        id: 'action-toggle-theme',
        title: isDarkActive
          ? en
            ? 'Switch to Light Mode'
            : 'Aktifkan Mode Terang'
          : en
            ? 'Switch to Dark Mode'
            : 'Aktifkan Mode Gelap',
        subtitle: en ? 'Toggle website appearance instantly' : 'Ubah tampilan gelap/terang secara instan',
        category: 'action',
        keywords: 'theme tema dark light gelap terang mode',
        icon: isDarkActive ? Sun : Moon,
        onSelect: onToggleDark,
      },
      {
        id: 'action-theme-studio',
        title: en ? 'Open Theme Studio' : 'Buka Theme Studio',
        subtitle: en ? 'Customize accent colors, backdrop & cards' : 'Kustomisasi warna aksen, latar & gaya kartu',
        category: 'action',
        keywords: 'warna palette kustomisasi theme studio',
        icon: Palette,
        onSelect: onOpenThemeStudio,
      },
    ];

    return [...pagesWithLock, ...tickers, ...actions];
  }, [language, isDarkActive, isAdmin, isSignedIn, onNavigate, onSelectTicker, onToggleDark, onOpenThemeStudio]);

  const filteredItems = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return baseItems;
    const matches = baseItems.filter((item) => {
      const hay = `${item.title} ${item.subtitle} ${item.keywords}`.toLowerCase();
      return hay.includes(trimmed);
    });

    const sanitizedTicker = query.trim().toUpperCase().replace(/[^A-Z0-9./\-_=]/g, '');
    const exactExists = matches.some((m) => m.title.toUpperCase() === sanitizedTicker);
    if (sanitizedTicker.length >= 2 && sanitizedTicker.length <= 16 && !exactExists) {
      matches.unshift({
        id: `custom-ticker-${sanitizedTicker}`,
        title:
          language === 'en'
            ? `Open chart for ${sanitizedTicker}`
            : `Buka chart untuk ${sanitizedTicker}`,
        subtitle:
          language === 'en'
            ? 'Launch directly in Trading Backtest workspace'
            : 'Langsung analisis di ruang Trading Backtest',
        category: 'ticker',
        keywords: sanitizedTicker,
        badge: 'Custom',
        icon: TrendingUp,
        onSelect: () => onSelectTicker(sanitizedTicker),
      });
    }
    return matches;
  }, [baseItems, query, language, onSelectTicker]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filteredItems.length > 0 ? (prev + 1) % filteredItems.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length > 0 ? (prev - 1 + filteredItems.length) % filteredItems.length : 0,
        );
      } else if (e.key === 'Enter') {
        const picked = filteredItems[activeIndex];
        if (picked) {
          e.preventDefault();
          picked.onSelect();
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, filteredItems, activeIndex, onClose]);

  useEffect(() => {
    if (!listRef.current) return;
    const el = listRef.current.querySelector(`[data-cmd-index="${activeIndex}"]`);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  if (!isOpen) return null;

  const grouped: Array<{ key: CommandPaletteCategory; label: string; items: Array<{ item: CommandPaletteItem; index: number }> }> = [];
  const labelMap: Record<CommandPaletteCategory, string> =
    language === 'en'
      ? { page: 'Pages & Workspaces', ticker: 'Quick Ticker Charts', action: 'Quick Actions' }
      : { page: 'Halaman & Modul', ticker: 'Buka Chart Ticker Cepat', action: 'Aksi Cepat' };

  filteredItems.forEach((item, index) => {
    let grp = grouped.find((g) => g.key === item.category);
    if (!grp) {
      grp = { key: item.category, label: labelMap[item.category], items: [] };
      grouped.push(grp);
    }
    grp.items.push({ item, index });
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-3 sm:px-4 bg-slate-950/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={language === 'en' ? 'Quick search and commands' : 'Pencarian & perintah cepat'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[76vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              language === 'en'
                ? 'Jump to a page, search ticker (e.g. BBCA.JK, NVDA, BTC/USDT), or action...'
                : 'Loncat ke halaman, cari ticker (mis. BBCA.JK, NVDA, BTC/USDT), atau aksi...'
            }
            className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pencarian cepat"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div ref={listRef} className="flex-1 overflow-y-auto py-2 px-2 space-y-3">
          {grouped.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {language === 'en'
                ? 'No matching pages or actions found.'
                : 'Tidak ada halaman atau aksi yang cocok.'}
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.key}>
                <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {group.label}
                </div>
                <div className="space-y-0.5">
                  {group.items.map(({ item, index }) => {
                    const Icon = item.icon;
                    const isActive = index === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-cmd-index={index}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => {
                          item.onSelect();
                          onClose();
                        }}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-200'
                            : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                            isActive
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold truncate">{item.title}</span>
                            {item.locked && (
                              <Lock className="w-3 h-3 text-amber-500 shrink-0" />
                            )}
                            {item.badge && (
                              <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                                {item.badge}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {item.subtitle}
                          </div>
                        </div>
                        <ArrowRight
                          className={`w-4 h-4 shrink-0 transition-opacity ${
                            isActive ? 'opacity-100 text-emerald-600 dark:text-emerald-400' : 'opacity-0'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px]">
                ↑↓
              </kbd>
              {language === 'en' ? 'Navigate' : 'Navigasi'}
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px]">
                Enter
              </kbd>
              {language === 'en' ? 'Open' : 'Buka'}
            </span>
            <span className="hidden sm:inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px]">
                Esc
              </kbd>
              {language === 'en' ? 'Close' : 'Tutup'}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-[10px]">
            <Command className="w-3 h-3" />
            Ctrl+K / Cmd+K
          </span>
        </div>
      </div>
    </div>
  );
};
