import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  FALLBACK_FX_RATES_FROM_USD,
  POPULAR_CURRENCIES,
  getFxRateFromUsd,
  normalizeCurrencyCode,
} from './currency';

export type AppLanguage = 'id' | 'en';

export const STORAGE_LANG_KEY = 'bullscope_lang_v1';
export const STORAGE_DISPLAY_CURRENCY_KEY = 'bullscope_display_currency_v1';

const TRANSLATIONS: Record<AppLanguage, Record<string, string>> = {
  id: {
    'nav.landing': 'Beranda & Overview',
    'nav.scanner': 'Pemindai & Kalkulator',
    'nav.intel': 'Crypto, ETF & Obligasi',
    'nav.macro': 'Makro & Demografi',
    'nav.reports': 'Laporan & Makro',
    'nav.quant': 'Quant Lab',
    'nav.chat': 'AI Chat',
    'nav.news': 'Insider Trading',
    'nav.marketNews': 'Berita Pasar',
    'nav.community': 'Komunitas',
    'nav.demo': 'Trading Demo',
    'nav.competition': 'Lomba Trading',
    'nav.bot': 'Bot Trading',
    'nav.coder': 'Terminal Koding AI',
    'nav.spreadsheet': 'Spreadsheet',
    'nav.businessAnalyzer': 'Analisa Bisnis',
    'nav.savedBusinesses': 'Bisnis Tersimpan',
    'nav.airdrops': 'Airdrop & Event',
    'nav.ipo': 'IPO & e-IPO',
    'nav.studio': 'Studio Video',
    'nav.riskProb': 'Analitik Bola & Parlay',
    'nav.academy': 'Trader Academy',
    'nav.profile': 'Profil',
    'nav.admin': 'Admin',
    'sidebar.controlCenter': 'Pusat Kontrol',
    'sidebar.globalSettings': 'Bahasa & Mata Uang',
    'sidebar.language': 'Bahasa',
    'sidebar.currency': 'Mata Uang',
    'sidebar.scannerVars': 'Variabel Pemindai',
    'sidebar.riskCalcVars': 'Variabel Kalkulator',
    'sidebar.marketScope': 'Pasar Aset',
    'sidebar.timeframe': 'Timeframe',
    'sidebar.direction': 'Arah Sinyal',
    'sidebar.directionLong': 'Long / Bullish',
    'sidebar.directionShort': 'Short / Bearish',
    'sidebar.riskProfile': 'Profil Risiko',
    'sidebar.capital': 'Modal Trading',
    'sidebar.leverage': 'Leverage',
    'sidebar.riskPerTrade': 'Risiko / Trade',
    'sidebar.strategyTitle': 'Strategi AI Otonom',
    'sidebar.strategySub': 'Terbit tiap 3 jam · AI Canggih',
    'sidebar.openChart': 'Pakai di Chart Live',
    'header.signIn': 'Masuk Google',
    'header.upgrade': 'Pro',
    'header.profile': 'Profil',
    'header.light': 'Mode Terang',
    'header.dark': 'Mode Hitam',
    'scanner.eyebrowLong': 'Pemindai Multi-Aset Live (Instan)',
    'scanner.eyebrowShort': 'Pemindai Peluang Short / Bearish (Instan)',
    'scanner.titleLong': '50 Peluang Bullish & Kalkulator Posisi',
    'scanner.titleShort': '50 Peluang Short & Kalkulator Posisi',
    'scanner.subtitle':
      'Saring 50+ aset kripto teratas, saham US, saham IDX, forex, dan komoditas dalam hitungan milidetik beserta Entry, SL, TP1–TP3, dan kalkulator risiko real-time.',
    'scanner.scanBtn': 'Pindai 50 Aset Instan',
    'scanner.scanning': 'Memindai...',
    'scanner.customPlaceholder': 'Analisa cepat aset (contoh: BTC/USDT, BBCA.JK, NVDA, XAU/USD)',
    'scanner.analyzeBtn': 'Analisa Instan',
    'scanner.kpiTopPick': 'Peringkat #1',
    'scanner.kpiAvgRr': 'Rata-rata R:R (TP2)',
    'scanner.kpiBestMom': 'Momentum Tertinggi',
    'scanner.kpiAvgRsi': 'Rata-rata RSI(14)',
    'reports.eyebrow': 'Riset Fundamental & Makroekonomi Global',
    'reports.title': 'Laporan Keuangan & Terminal Makro',
    'reports.subtitle':
      'Valuasi Fair Value, skor kesehatan Piotroski/Altman, laporan laba rugi visual, suku bunga bank sentral, indeks global live, dan kalender ekonomi.',
    'reports.macroTapeTitle': 'Radar Indeks Makro Global Live',
    'reports.centralBankTitle': 'Suku Bunga Acuan Bank Sentral',
    'reports.calendarTitle': 'Kalender Ekonomi & Rilis Makro Penting',
    'reports.exportCsv': 'Unduh CSV Laporan',
    'quant.eyebrow': 'Quant Lab Terminal',
    'quant.title': 'Terminal Riset & Backtesting Kuantitatif',
    'quant.subtitle':
      'Backtest data historis nyata, simulasi Monte Carlo (1.000 jalur), uji Walk-Forward Out-of-Sample, heatmap sensitivitas parameter, Pairs ADF, & audit overfitting.',
    'community.title': 'Komunitas Trader & Warga AI',
    'community.subtitle':
      'Diskusi santai lintas aset, sinyal setup komunitas, warga AI otomatis aktif, dan ruang obrolan pasar real-time.',
    'community.registerAi': 'Daftarkan Warga AI',
    'community.aiDiscuss': 'Buat Thread & Diskusi AI',
    'chat.title': 'AI Chat',
    'chat.subtitle': 'Asisten AI serba bisa · API AI Publik Gratis (Keyless)',
  },
  en: {
    'nav.landing': 'Home & Overview',
    'nav.scanner': 'Scanner & Calculator',
    'nav.intel': 'Crypto, ETF & Bonds',
    'nav.macro': 'Macro & Demographics',
    'nav.reports': 'Reports & Macro',
    'nav.quant': 'Quant Lab',
    'nav.chat': 'AI Chat',
    'nav.news': 'Insider Trading',
    'nav.marketNews': 'Market News',
    'nav.community': 'Community',
    'nav.demo': 'Demo Trading',
    'nav.competition': 'Trading Contest',
    'nav.bot': 'Trading Bot',
    'nav.coder': 'Indonesian Code IDE',
    'nav.spreadsheet': 'Spreadsheet',
    'nav.businessAnalyzer': 'Business Analyzer',
    'nav.savedBusinesses': 'Saved Businesses',
    'nav.airdrops': 'Airdrops & Events',
    'nav.ipo': 'IPO & e-IPO',
    'nav.studio': 'Video Studio',
    'nav.riskProb': 'Football & Parlay Lab',
    'nav.academy': 'Trader Academy',
    'nav.profile': 'Profile',
    'nav.admin': 'Admin',
    'sidebar.controlCenter': 'Control Center',
    'sidebar.globalSettings': 'Language & Currency',
    'sidebar.language': 'Language',
    'sidebar.currency': 'Currency',
    'sidebar.scannerVars': 'Scanner Variables',
    'sidebar.riskCalcVars': 'Calculator Variables',
    'sidebar.marketScope': 'Market Scope',
    'sidebar.timeframe': 'Timeframe',
    'sidebar.direction': 'Signal Bias',
    'sidebar.directionLong': 'Long / Bullish',
    'sidebar.directionShort': 'Short / Bearish',
    'sidebar.riskProfile': 'Risk Profile',
    'sidebar.capital': 'Trading Capital',
    'sidebar.leverage': 'Leverage',
    'sidebar.riskPerTrade': 'Risk / Trade',
    'sidebar.strategyTitle': 'Autonomous AI Strategy',
    'sidebar.strategySub': 'Published every 3h (0 Quota)',
    'sidebar.openChart': 'Apply on Live Chart',
    'header.signIn': 'Sign in Google',
    'header.upgrade': 'Pro',
    'header.profile': 'Profile',
    'header.light': 'Light Mode',
    'header.dark': 'Pitch Black',
    'scanner.eyebrowLong': 'Live Multi-Asset Scanner (Instant)',
    'scanner.eyebrowShort': 'Short / Bearish Opportunity Scanner (Instant)',
    'scanner.titleLong': '50 Bullish Setups & Position Calculator',
    'scanner.titleShort': '50 Short Setups & Position Calculator',
    'scanner.subtitle':
      'Screen 50+ top crypto assets, US stocks, IDX equities, forex, and commodities in milliseconds with Entry, SL, TP1–TP3 levels and live risk sizing.',
    'scanner.scanBtn': 'Scan 50 Assets Instant',
    'scanner.scanning': 'Scanning...',
    'scanner.customPlaceholder': 'Quick analyze ticker (e.g. BTC/USDT, BBCA.JK, NVDA, XAU/USD)',
    'scanner.analyzeBtn': 'Analyze Instant',
    'scanner.kpiTopPick': 'Top Ranked #1',
    'scanner.kpiAvgRr': 'Avg R:R (TP2)',
    'scanner.kpiBestMom': 'Top Momentum',
    'scanner.kpiAvgRsi': 'Average RSI(14)',
    'reports.eyebrow': 'Global Fundamental Research & Macro',
    'reports.title': 'Financial Reports & Macro Terminal',
    'reports.subtitle':
      'Fair Value models, Piotroski/Altman financial health, visual multi-year statements, central bank rates, live global indices, and economic calendar.',
    'reports.macroTapeTitle': 'Live Global Macro Radar',
    'reports.centralBankTitle': 'Central Bank Policy Rates',
    'reports.calendarTitle': 'Key Economic Calendar Events',
    'reports.exportCsv': 'Download CSV Statements',
    'quant.eyebrow': 'Quant Lab Terminal',
    'quant.title': 'Quantitative Research & Backtesting Terminal',
    'quant.subtitle':
      'Real historical OHLCV backtesting, 1,000-path Monte Carlo bootstrap, Walk-Forward OOS validation, parameter sensitivity heatmap, ADF Pairs, & overfitting audit.',
    'community.title': 'Trader Community & AI Citizens',
    'community.subtitle':
      'Multi-asset discussions, community trade ideas, instant autonomous AI citizens, and live market chat rooms.',
    'community.registerAi': 'Register AI Citizens',
    'community.aiDiscuss': 'Create AI Thread & Chat',
    'chat.title': 'Universal AI Chat',
    'chat.subtitle': 'All-purpose AI assistant · High precision & 0 Gemini API quota',
  },
};

interface WorkspaceSettingsContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  displayCurrency: string;
  setDisplayCurrency: (code: string) => void;
  fxRates: Record<string, number>;
  convertAmount: (amount: number, sourceCurrency?: 'USD' | 'IDR' | string, targetCurrency?: string) => number;
  formatMoneyGlobal: (amount: number, sourceCurrency?: 'USD' | 'IDR' | string, showSign?: boolean) => string;
  formatPriceGlobal: (price: number, sourceCurrency?: 'USD' | 'IDR' | string) => string;
  t: (key: string) => string;
}

const WorkspaceSettingsContext = createContext<WorkspaceSettingsContextValue | null>(null);

export const WorkspaceSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LANG_KEY);
      return saved === 'en' ? 'en' : 'id';
    } catch {
      return 'id';
    }
  });

  const [displayCurrency, setDisplayCurrencyState] = useState<string>(() => {
    try {
      return normalizeCurrencyCode(localStorage.getItem(STORAGE_DISPLAY_CURRENCY_KEY) || 'USD');
    } catch {
      return 'USD';
    }
  });

  const [fxRates, setFxRates] = useState<Record<string, number>>(FALLBACK_FX_RATES_FROM_USD);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(STORAGE_LANG_KEY, lang);
      document.documentElement.lang = lang;
    } catch {
      // ignore storage errors
    }
  }, []);

  const setDisplayCurrency = useCallback((code: string) => {
    const clean = normalizeCurrencyCode(code);
    setDisplayCurrencyState(clean);
    try {
      localStorage.setItem(STORAGE_DISPLAY_CURRENCY_KEY, clean);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const fetchRates = async () => {
      try {
        const resp = await fetch(`/api/fx/rates?code=${encodeURIComponent(displayCurrency)}`);
        if (!resp.ok || cancelled) return;
        const json = (await resp.json()) as { rates?: Record<string, number> };
        if (!cancelled && json?.rates) {
          setFxRates((prev) => ({ ...prev, ...json.rates, USD: 1 }));
        }
      } catch {
        // Keep fallback FX rates silently
      }
    };
    void fetchRates();
    const timer = setInterval(() => void fetchRates(), 10 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [displayCurrency]);

  const convertAmount = useCallback(
    (amount: number, sourceCurrency: 'USD' | 'IDR' | string = 'USD', targetCurrency?: string): number => {
      if (!Number.isFinite(amount)) return 0;
      const src = normalizeCurrencyCode(sourceCurrency);
      const dst = normalizeCurrencyCode(targetCurrency || displayCurrency);
      if (src === dst) return amount;
      const srcRate = getFxRateFromUsd(src, fxRates);
      const dstRate = getFxRateFromUsd(dst, fxRates);
      if (srcRate <= 0) return amount;
      return (amount / srcRate) * dstRate;
    },
    [displayCurrency, fxRates],
  );

  const formatMoneyGlobal = useCallback(
    (amount: number, sourceCurrency: 'USD' | 'IDR' | string = 'USD', showSign = false): string => {
      if (!Number.isFinite(amount)) return '-';
      const dst = displayCurrency;
      const val = convertAmount(amount, sourceCurrency, dst);
      const abs = Math.abs(val);
      const zeroDec = dst === 'IDR' || dst === 'JPY' || dst === 'KRW' || dst === 'VND';
      const decimals = zeroDec ? 0 : abs >= 100000 ? 0 : 2;
      const sign = val < 0 ? '-' : showSign && val > 0 ? '+' : '';
      const locale = dst === 'IDR' ? 'id-ID' : 'en-US';
      const numStr = new Intl.NumberFormat(locale, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(abs);
      const meta = POPULAR_CURRENCIES.find((c) => c.code === dst);
      return meta ? `${sign}${meta.symbol}${numStr}` : `${sign}${dst} ${numStr}`;
    },
    [convertAmount, displayCurrency],
  );

  const formatPriceGlobal = useCallback(
    (price: number, sourceCurrency: 'USD' | 'IDR' | string = 'USD'): string => {
      if (!Number.isFinite(price)) return '-';
      const dst = displayCurrency;
      const val = convertAmount(price, sourceCurrency, dst);
      const abs = Math.abs(val);
      const zeroDec = dst === 'IDR' || dst === 'JPY' || dst === 'KRW' || dst === 'VND';
      let decimals = 2;
      if (zeroDec) decimals = abs < 100 ? 2 : 0;
      else if (abs < 0.01) decimals = 6;
      else if (abs < 1) decimals = 4;
      else if (abs < 10) decimals = 3;
      const locale = dst === 'IDR' ? 'id-ID' : 'en-US';
      const numStr = new Intl.NumberFormat(locale, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(val);
      const meta = POPULAR_CURRENCIES.find((c) => c.code === dst);
      return meta ? `${meta.symbol}${numStr}` : `${dst} ${numStr}`;
    },
    [convertAmount, displayCurrency],
  );

  const t = useCallback(
    (key: string): string => {
      return TRANSLATIONS[language]?.[key] || TRANSLATIONS.id[key] || key;
    },
    [language],
  );

  const value = useMemo<WorkspaceSettingsContextValue>(
    () => ({
      language,
      setLanguage,
      displayCurrency,
      setDisplayCurrency,
      fxRates,
      convertAmount,
      formatMoneyGlobal,
      formatPriceGlobal,
      t,
    }),
    [language, setLanguage, displayCurrency, setDisplayCurrency, fxRates, convertAmount, formatMoneyGlobal, formatPriceGlobal, t],
  );

  return (
    <WorkspaceSettingsContext.Provider value={value}>
      {children}
    </WorkspaceSettingsContext.Provider>
  );
};

export function useWorkspaceSettings(): WorkspaceSettingsContextValue {
  const ctx = useContext(WorkspaceSettingsContext);
  if (!ctx) {
    return {
      language: 'id',
      setLanguage: () => {},
      displayCurrency: 'USD',
      setDisplayCurrency: () => {},
      fxRates: FALLBACK_FX_RATES_FROM_USD,
      convertAmount: (amount) => amount,
      formatMoneyGlobal: (amount, src = 'USD') =>
        src === 'IDR'
          ? `Rp ${Math.round(amount).toLocaleString('id-ID')}`
          : `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      formatPriceGlobal: (price, src = 'USD') =>
        src === 'IDR'
          ? `Rp ${Math.round(price).toLocaleString('id-ID')}`
          : `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`,
      t: (key) => TRANSLATIONS.id[key] || key,
    };
  }
  return ctx;
}
