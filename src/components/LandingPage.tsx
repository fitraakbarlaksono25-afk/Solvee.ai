import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart2,
  Bot,
  CandlestickChart,
  Check,
  Coins,
  Cpu,
  FileSpreadsheet,
  Globe,
  Layers,
  Lock,
  Newspaper,
  Palette,
  Shield,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import heroBullscopeImg from '../assets/images/hero_bullscope_command_1797652363731.jpg';
import aiQuantEngineImg from '../assets/images/ai_quant_engine_1797652362882.jpg';
import tradingDeskImg from '../assets/images/trading_execution_desk_1797652363607.jpg';
import communityHubImg from '../assets/images/community_quant_hub_1797652363529.jpg';
import type { AppSettingsData } from '../types/trading';
import { useWorkspaceSettings } from '../utils/i18n';
import { resolveSiteLanding } from '../utils/siteControl';
import { SolveeLogo } from './BullScopeLogo';

export type InfoPageSlug =
  | 'tentang'
  | 'teknologi'
  | 'panduan'
  | 'syarat'
  | 'privasi'
  | 'risiko'
  | 'keamanan'
  | 'kontak';

interface LandingPageProps {
  isSignedIn: boolean;
  isProActive: boolean;
  appSettings: AppSettingsData;
  freeDailyLimit: number;
  onSignIn: () => void;
  onOpenScanner: () => void;
  onOpenLiveTrading: (mode?: 'real' | 'demo') => void;
  onOpenBotTrading: () => void;
  onOpenQuantLab: () => void;
  onOpenIntel: () => void;
  onOpenFinancials: () => void;
  onOpenAiChat: () => void;
  onOpenCommunity: () => void;
  onOpenNews: () => void;
  onOpenThemeStudio: () => void;
  onOpenProModal: () => void;
  onOpenInfoPage: (slug: InfoPageSlug) => void;
}

const formatIdrCompact = (amount: number): string =>
  `Rp ${Math.max(0, Math.round(amount)).toLocaleString('id-ID')}`;

const FALLBACK_IMAGE_BOX =
  'w-full h-full bg-gradient-to-br from-slate-900 via-slate-950 to-emerald-950 flex flex-col items-center justify-center p-6 text-center text-slate-300';

export const LandingPage: React.FC<LandingPageProps> = ({
  isSignedIn,
  isProActive,
  appSettings,
  freeDailyLimit,
  onSignIn,
  onOpenScanner,
  onOpenLiveTrading,
  onOpenBotTrading,
  onOpenQuantLab,
  onOpenIntel,
  onOpenFinancials,
  onOpenAiChat,
  onOpenCommunity,
  onOpenNews,
  onOpenThemeStudio,
  onOpenProModal,
  onOpenInfoPage,
}) => {
  const { language } = useWorkspaceSettings();
  const isEn = language === 'en';
  const rawLandingBrand = (appSettings.brandName || '').trim();
  const brandName =
    rawLandingBrand && !/^bullscope$/i.test(rawLandingBrand) ? rawLandingBrand : 'Solvee';
  const landingCfg = resolveSiteLanding(appSettings);

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [aiImgFailed, setAiImgFailed] = useState(false);
  const [deskImgFailed, setDeskImgFailed] = useState(false);
  const [hubImgFailed, setHubImgFailed] = useState(false);

  // Interactive Discipline Expectancy Simulator
  const [simCapital, setSimCapital] = useState<number>(1000);
  const [simWinRate, setSimWinRate] = useState<number>(48);
  const [simRiskPct, setSimRiskPct] = useState<number>(1.5);
  const [simRrRatio, setSimRrRatio] = useState<number>(2.5);

  const expectancyStats = useMemo(() => {
    const winProb = simWinRate / 100;
    const lossProb = 1 - winProb;
    const expectedR = winProb * simRrRatio - lossProb * 1;
    const expectedGainPerTradePct = expectedR * simRiskPct;
    const riskFactor = simRiskPct / 100;
    const wins = Math.round(100 * winProb);
    const losses = 100 - wins;
    // Compounded equity after 100 disciplined trades
    const projectedEndCapital =
      simCapital *
      Math.pow(1 + riskFactor * simRrRatio, wins) *
      Math.pow(Math.max(0.01, 1 - riskFactor), losses);
    const netGrowthPct = ((projectedEndCapital - simCapital) / Math.max(1, simCapital)) * 100;
    return {
      expectedR,
      expectedGainPerTradePct,
      projectedEndCapital,
      netGrowthPct,
    };
  }, [simCapital, simWinRate, simRiskPct, simRrRatio]);

  const monthlyPrice = appSettings.proMonthlyPriceIdr || 149000;
  const yearlyPrice = appSettings.proYearlyPriceIdr || 1290000;
  const yearlyMonthlyEquivalent = Math.round(yearlyPrice / 12);
  const annualSavingsPct = Math.max(
    1,
    Math.round((1 - yearlyPrice / Math.max(1, monthlyPrice * 12)) * 100),
  );

  const modulesList: Array<{
    number: string;
    title: string;
    subtitle: string;
    techStack: string;
    benefit: string;
    actionLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    onClick: () => void;
    spanWide?: boolean;
  }> = [
    {
      number: '01',
      title: isEn ? 'Instant Multi-Asset Scanner & Risk Calculator' : 'Pemindai Multi-Aset Instan & Kalkulator Risiko',
      subtitle: isEn
        ? 'Screen the top 50 Long or Short opportunities across Crypto, US Stocks, IDX Equities, Forex, and Commodities in milliseconds.'
        : 'Saring 50 peluang Long maupun Short terbaik lintas Crypto, Saham US, Saham IDX, Forex, dan Komoditas dalam hitungan milidetik.',
      techStack: isEn ? 'RSI, ATR Volatility, Grounded Search, Auto Position Sizing' : 'Pemindaian RSI, Volatilitas ATR, Grounded Web Search, Sizing Otomatis',
      benefit: isEn
        ? 'Eliminates hours of manual chart flipping with ready-to-trade Entry, Stop Loss, TP1–TP3, and Liquidation guards.'
        : 'Pangkas jam kerja riset manual dengan level Entry, Stop Loss, TP1–TP3, serta batas likuidasi terukur.',
      actionLabel: isEn ? 'Open Scanner' : 'Buka Pemindai',
      icon: BarChart2,
      onClick: onOpenScanner,
      spanWide: true,
    },
    {
      number: '02',
      title: isEn ? 'Backtest Trading Terminal (Simulation & Free-Type Demo)' : 'Terminal Trading Backtest (Simulasi & Demo Ketik Bebas)',
      subtitle: isEn
        ? 'Interactive dark ProChart with unlimited pan & zoom, 6 candle styles, 20+ indicators, and drawing tools. Test strategies in Backtest Simulation and Demo Mode where you freely type any virtual balance.'
        : 'Chart gelap profesional dengan pan/zoom tanpa batas, 6 gaya candle, 20+ indikator & alat gambar. Uji strategi di mode Trading Backtest dan Akun Demo ketik saldo serta mata uang virtual bebas.',
      techStack: isEn ? 'Custom SVG Canvas Engine, Multi-Currency FX Feed, Isolated Demo Blotter' : 'Kanvas SVG Presisi, Kurs Multi-Mata Uang Live, Isolasi Posisi Simulasi',
      benefit: isEn
        ? 'Test bold sizing strategies risk-free in Backtest & Demo Mode before committing real capital elsewhere.'
        : 'Uji skenario modal dan strategi apa pun di mode Trading Backtest & Demo tanpa risiko kehilangan uang asli.',
      actionLabel: isEn ? 'Launch Backtest Chart' : 'Buka Trading Backtest',
      icon: CandlestickChart,
      onClick: () => onOpenLiveTrading('demo'),
    },
    {
      number: '03',
      title: isEn ? 'Demo Trading Bot (Simulation Only)' : 'Bot Trading Demo (Hanya Simulasi Virtual)',
      subtitle: isEn
        ? 'Strictly a demo trading bot for learning and strategy testing using virtual balance—never executes real money orders. Configure capital, risk per trade (%), R:R ratio, auto-breakeven at 1R, and trailing stop at 1.5R.'
        : 'Hanyalah bot trading demo berbasis simulasi saldo virtual untuk latihan dan uji strategi (bukan eksekusi uang asli). Tetapkan modal virtual, batas risiko per trade (%), rasio R:R target, auto-breakeven 1R, dan trailing stop 1.5R.',
      techStack: isEn ? 'Continuous Multi-Asset Radar, Drawdown Circuit Breaker, Advanced AI Technology' : 'Radar Pemindai Aset Kontinu, Circuit Breaker Drawdown, Teknologi AI Canggih',
      benefit: isEn
        ? 'Practice emotional discipline safely with a risk-free automated demo simulation running 24/7.'
        : 'Latih disiplin tanpa keraguan dan FOMO melalui simulasi bot demo otomatis yang bebas risiko uang sungguhan.',
      actionLabel: isEn ? 'Try Demo Bot' : 'Atur Bot Trading Demo',
      icon: Bot,
      onClick: onOpenBotTrading,
    },
    {
      number: '04',
      title: isEn ? 'Quant Lab & Monte Carlo Stress Tester' : 'Quant Lab & Penguji Ketahanan Monte Carlo',
      subtitle: isEn
        ? 'Institutional backtesting over real historical OHLCV bars with 1,000-path Monte Carlo bootstrap, Walk-Forward OOS split, and ADF Pairs Cointegration.'
        : 'Backtest data historis nyata dengan 1.000 jalur Monte Carlo bootstrap, uji Walk-Forward OOS, Heatmap Parameter, dan Kointegrasi Pairs ADF.',
      techStack: isEn ? '1,000-Path Bootstrap, Deflated Sharpe Ratio, Equity & Drawdown Engine' : '1.000 Jalur Monte Carlo, Deflated Sharpe Ratio, Audit Overfitting',
      benefit: isEn
        ? 'Verify whether a setup holds a genuine statistical edge before risking real money.'
        : 'Buktikan ketahanan strategi secara matematis sebelum mempertaruhkan modal sungguhan.',
      actionLabel: isEn ? 'Open Quant Lab' : 'Masuk Quant Lab',
      icon: Cpu,
      onClick: onOpenQuantLab,
    },
    {
      number: '05',
      title: isEn ? 'Crypto Derivatives, Spot ETF Flows & Global Bonds' : 'Intelijen Crypto Derivatif, ETF Spot & Obligasi',
      subtitle: isEn
        ? 'Track aggregated Open Interest, Funding Rates, Liquidation Heatmaps, BTC/ETH/SOL ETF net inflows, and sovereign bond yields.'
        : 'Pantau Open Interest agregat, Funding Rate, peta likuidasi, arus dana ETF Spot BTC/ETH/SOL, serta imbal hasil obligasi global.',
      techStack: isEn ? 'CoinGlass-Grade Derivative Telemetry & Institutional Flow Feed' : 'Telemetri Derivatif Real-Time & Radar Arus Institusional',
      benefit: isEn
        ? 'Spot crowded leverage squeezes and smart-money ETF rotation early.'
        : 'Deteksi potensi short/long squeeze dan rotasi dana institusi sebelum harga meledak.',
      actionLabel: isEn ? 'Explore Intel' : 'Buka Terminal Intel',
      icon: Layers,
      onClick: onOpenIntel,
    },
    {
      number: '06',
      title: isEn ? 'Fundamental Valuation & Global Macro Calendar' : 'Laporan Keuangan, Fair Value & Terminal Makro',
      subtitle: isEn
        ? 'Automated Fair Value estimation, Piotroski F-Score & Altman Z-Score, multi-year income trends, central bank rates, and macro calendar.'
        : 'Valuasi Fair Value, skor kesehatan Piotroski & Altman Z-Score, grafik laporan keuangan visual, suku bunga bank sentral, dan kalender ekonomi.',
      techStack: isEn ? 'Multi-Factor Fundamental Engine & Central Bank Policy Tracker' : 'Mesin Valuasi Multi-Faktor & Radar Kebijakan Bank Sentral',
      benefit: isEn
        ? 'Combine technical precision with rock-solid balance-sheet quality and macro awareness.'
        : 'Padukan presisi teknikal dengan kekuatan fundamental emiten dan sentimen suku bunga global.',
      actionLabel: isEn ? 'View Financials' : 'Buka Laporan & Makro',
      icon: FileSpreadsheet,
      onClick: onOpenFinancials,
    },
    {
      number: '07',
      title: isEn ? 'Solvee Universal AI Chat & Custom AI Skills' : 'Solvee Universal AI Chat & Keahlian AI Kustom',
      subtitle: isEn
        ? 'Conversational analyst powered by Solvee Knowledge Engine—answering setup questions, risk math, and strategies instantly using advanced AI technology.'
        : 'Asisten riset universal berbasis Solvee Knowledge Engine—menjawab strategi, setup, dan hitung risiko secara instan menggunakan teknologi AI canggih.',
      techStack: isEn ? 'Advanced AI Knowledge Indexing & User-Defined Prompt Directives' : 'Indeks Pengetahuan AI Canggih & Custom AI Skills Milik Pengguna',
      benefit: isEn
        ? 'Build your own personal trading persona and get structured insights on demand.'
        : 'Ciptakan asisten analis sesuai gaya trading pribadi Anda yang aktif kapan saja.',
      actionLabel: isEn ? 'Open AI Chat' : 'Buka AI Chat',
      icon: Sparkles,
      onClick: onOpenAiChat,
    },
    {
      number: '08',
      title: isEn ? 'Live Trader Community, Autonomous AI Citizens & News' : 'Komunitas Trader, Warga AI Otonom & Berita Imersif',
      subtitle: isEn
        ? 'Reddit-style forums where verified AI analysts publish persistent setups every 5 minutes, plus 4 live chat rooms and a full in-app news reader.'
        : 'Forum diskusi tempat warga AI aktif menerbitkan thread setup baru setiap 5 menit (tersimpan permanen), 4 ruang obrolan live, dan pembaca berita lengkap.',
      techStack: isEn ? '5-Minute Autonomous Thread Engine, Firestore Sync, Advanced AI Synthesis' : 'Penjadwal Thread AI 5-Menit Otonom, Arsip Permanen, Sintesis AI Canggih',
      benefit: isEn
        ? 'Stay plugged into fresh cross-asset market ideas around the clock without external noise.'
        : 'Dapatkan perspektif pasar segar setiap saat dari ekosistem komunitas dan agen AI aktif.',
      actionLabel: isEn ? 'Join Community' : 'Masuk Komunitas',
      icon: Users,
      onClick: onOpenCommunity,
    },
    {
      number: '09',
      title: isEn ? 'Creative Theme Studio & Personal Analytics' : 'Theme Studio Kreatif & Metrik Performa Pribadi',
      subtitle: isEn
        ? 'Customize accent gradients, obsidian/midnight/light canvas surfaces, corner geometry, card rim glow, and inspect full trade audit metrics.'
        : 'Sesuaikan warna aksen, gradien, kanvas gelap/terang, kelengkungan sudut kartu, efek kaca, sekaligus pantau statistik performa akun.',
      techStack: isEn ? 'Live CSS Token Engine, Instant Persistence, Multi-Currency Reporting' : 'Mesin CSS Token Real-Time, Simpan Preferensi Otomatis, Laporan Multi-Kurs',
      benefit: isEn
        ? 'Tailor your cockpit ergonomics for marathon market sessions without eye fatigue.'
        : 'Rancang ruang kerja senyaman mungkin untuk sesi analisa panjang tanpa kelelahan visual.',
      actionLabel: isEn ? 'Customize Theme' : 'Buka Theme Studio',
      icon: Palette,
      onClick: onOpenThemeStudio,
    },
  ];

  const comparisonRows: Array<{
    feature: string;
    free: string;
    pro: string;
    inst: string;
  }> = [
    {
      feature: isEn ? 'Daily AI Multi-Asset Scanner' : 'Kuota Pemindaian Pasar AI Harian',
      free: `${freeDailyLimit}x / hari`,
      pro: 'Unlimited (Tanpa Batas)',
      inst: 'Unlimited + Priority Queue',
    },
    {
      feature: isEn ? 'Backtest Trading (Simulation & Free-Type Demo)' : 'Terminal Trading Backtest (Simulasi & Demo Ketik Bebas)',
      free: 'Akses Penuh (Backtest & Demo Bebas)',
      pro: 'Akses Penuh + Eksekusi Simulasi Prioritas',
      inst: 'Multi-Workspace & Tim',
    },
    {
      feature: isEn ? 'Demo Trading Bot (Simulation Only)' : 'Bot Trading Demo (Hanya Simulasi Virtual)',
      free: 'Aktif (Hanya Demo · Teknologi AI Canggih)',
      pro: 'Aktif (Demo) + Radar Multi-Aset Cepat',
      inst: 'Kustom Parameter Simulasi & Risk Desk',
    },
    {
      feature: isEn ? 'Quant Lab (1,000-Path Monte Carlo)' : 'Quant Lab (Backtest & 1.000 Monte Carlo)',
      free: 'Akses Penuh Strategi Standar',
      pro: 'Semua Preset + Walk-Forward Audit Penuh',
      inst: 'Custom Strategy Modeling',
    },
    {
      feature: isEn ? 'Solvee Universal AI Chat' : 'Solvee Universal AI Chat (AI Canggih)',
      free: `${appSettings.freeDailyChatLimit ?? 10} pesan / hari`,
      pro: 'Unlimited + Custom AI Skills',
      inst: 'Unlimited + Custom Knowledge Base',
    },
    {
      feature: isEn ? 'Crypto Derivatives, ETF, Financials & Macro' : 'Intelijen Crypto, ETF, Laporan Keuangan & Makro',
      free: 'Akses Penuh + Ekspor CSV',
      pro: 'Akses Penuh + Sinyal Institusional',
      inst: 'Dedicated Institutional Briefing',
    },
    {
      feature: isEn ? 'Creative Theme Studio & Profile Audit' : 'Theme Studio Kreatif & Audit Profil',
      free: 'Semua 8 Preset & Kustom Hex Penuh',
      pro: 'Semua Fitur + Sinkronisasi Lintas Sesi',
      inst: 'Custom Branding & White-Label Settings',
    },
  ];

  return (
    <div className="space-y-12 pb-8">
      {/* 01. HERO SHOWCASE SECTION */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-stretch">
          <div className="xl:col-span-6 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <SolveeLogo brandName={brandName} subtitle="" size="md" />
                <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400 tracking-tight">
                  {appSettings.heroBadgeText?.trim() || `${brandName} · ${isEn ? 'Autonomous Multi-Asset Quantitative Terminal' : 'Terminal Riset Kuantitatif & Eksekusi Multi-Aset Berbasis AI'}`}
                </div>
              </div>
              <h1
                className="font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.12] text-balance"
                style={{ fontSize: 'clamp(1.85rem, 3.2vw, 3.1rem)' }}
              >
                {appSettings.heroTitleOverride?.trim() ||
                  (isEn
                    ? 'Institutional Market Scanning, Backtest Trading, and Demo Bot Simulation in One Cockpit.'
                    : 'Satu Terminal Canggih untuk Pemindaian AI, Trading Backtest, dan Bot Trading Demo 24/7.')}
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                {appSettings.heroSubtitleOverride?.trim() ||
                  (isEn
                    ? 'Stop guessing chart entries with scattered browser tabs. Solvee unifies real-time market scanning across Crypto, US Stocks, IDX Equities, Forex, and Commodities with backtest trading, a demo-only simulation trading bot (virtual balance, no real-money execution), 1,000-path Monte Carlo testing, and an active 24/7 AI analyst community.'
                    : 'Berhenti menebak arah pasar dengan puluhan tab terpisah. Solvee menyatukan pemindai multi-aset real-time (Crypto, Saham US, Saham IDX, Forex, Komoditas), chart Trading Backtest & Demo ketik bebas, Bot Trading Demo (hanya simulasi virtual untuk latihan strategi, bukan uang asli), Quant Lab Monte Carlo, hingga komunitas warga AI yang terus hidup.')}
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenScanner}
                  className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{landingCfg.heroPrimaryCta?.trim() || (isEn ? 'Launch Market Scanner' : 'Masuk Terminal Pemindai Gratis')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenLiveTrading('demo')}
                  className="px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {landingCfg.heroSecondaryCta?.trim() || (isEn ? 'Try Free-Type Demo Chart' : 'Coba Trading Demo (Ketik Saldo)')}
                </button>
                {!isSignedIn && (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="px-3 py-2 text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isEn ? 'Sign in with Google' : 'Masuk Akun Google'}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span>{isEn ? 'Crypto, IDX, US Stocks, Forex & Gold' : 'Crypto, Saham IDX, Saham US, Forex & Emas'}</span>
                <span aria-hidden="true">·</span>
                <span>{isEn ? 'Demo Bot & AI Chat Powered by Advanced AI' : 'Bot Demo & AI Chat Menggunakan Teknologi AI Canggih'}</span>
                <span aria-hidden="true">·</span>
                <span>{isEn ? 'Risk-Free Backtest & Demo Simulation' : 'Simulasi Backtest & Bot Trading Demo Bebas Risiko'}</span>
              </div>
            </div>
          </div>

          <div className="xl:col-span-6 flex flex-col">
            <div className="relative flex-1 min-h-[260px] xl:h-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950">
              {!heroImgFailed ? (
                <img
                  src={heroBullscopeImg}
                  alt="Meja riset kuantitatif Solvee menampilkan grafik harga multi-aset dan matriks risiko"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className={FALLBACK_IMAGE_BOX}>
                  <CandlestickChart className="w-10 h-10 text-emerald-500 mb-3" />
                  <p className="text-sm font-semibold text-white">Solvee Institutional Command Desk</p>
                  <p className="text-xs text-slate-400 mt-1">Multi-Asset Scanner · Backtest ProChart · Demo Bot Simulation</p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/95 via-slate-950/65 to-transparent p-5 text-white">
                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <div className="text-slate-300">{isEn ? 'Execution Speed' : 'Kecepatan Analisa'}</div>
                    <div className="font-mono font-bold text-emerald-400 tabular-nums mt-0.5">&lt; 250 ms</div>
                  </div>
                  <div>
                    <div className="text-slate-300">{isEn ? 'Simulations' : 'Uji Monte Carlo'}</div>
                    <div className="font-mono font-bold text-white tabular-nums mt-0.5">1.000 Jalur</div>
                  </div>
                  <div>
                    <div className="text-slate-300">{isEn ? 'AI Community' : 'Siklus Thread AI'}</div>
                    <div className="font-mono font-bold text-emerald-400 tabular-nums mt-0.5">Tiap 5 Menit</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-Column Quantified Strip below Hero Split */}
        {landingCfg.showHeroStats !== false && (
        <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {isEn ? 'Global Asset Classes' : 'Cakupan Kelas Aset Global'}
            </div>
            <div className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1">
              5 Pasar
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Crypto, Saham US, IDX, Forex, Komoditas
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {isEn ? 'Intelligent Architecture' : 'Arsitektur Kecerdasan Buatan'}
            </div>
            <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
              AI Canggih
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Untuk Bot Demo, AI Chat, & Warga AI
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {isEn ? 'Interactive ProChart Tools' : 'Indikator & Alat Gambar Chart'}
            </div>
            <div className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1">
              20+ Indikator
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              6 gaya candle · pan & zoom bebas
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {isEn ? 'Backtest Trading Modes' : 'Mode Simulasi Trading Backtest'}
            </div>
            <div className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1">
              Backtest & Demo
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Uji strategi historis & bot demo virtual
            </div>
          </div>
        </div>
        )}
      </section>

      {/* 02. CORE TECHNOLOGY & WHY TRADERS CHOOSE SOLVEE */}
      {landingCfg.showTechSection !== false && (
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 flex flex-col">
            <div className="flex-1 min-h-[260px] lg:h-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950">
              {!aiImgFailed ? (
                <img
                  src={aiQuantEngineImg}
                  alt="Ilustrasi arsitektur komputasi kuantitatif AI dan router data neural Solvee"
                  referrerPolicy="no-referrer"
                  onError={() => setAiImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className={FALLBACK_IMAGE_BOX}>
                  <Cpu className="w-10 h-10 text-emerald-500 mb-3" />
                  <p className="text-sm font-semibold text-white">Dual-Engine AI & Quant Compute Core</p>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                01. {isEn ? 'Advanced AI & Quantitative Architecture' : 'Teknologi Canggih & Mesin AI Berlapis'}
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
                {isEn
                  ? 'Why Rely on Gut Feeling When Dual-Engine AI and Institutional Math Work Around the Clock?'
                  : 'Tinggalkan Analisa Tebak-Tebakan: Gabungan Kecerdasan AI, Data Bursa Real-Time, & Matematika Hedge Fund.'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {isEn
                  ? 'Most retail apps show delayed charts and leave you alone with risk calculations. Solvee pairs real-time price ingestion with automated setup structuring, strict drawdown protection, and advanced AI technology so your research never stalls mid-session.'
                  : 'Sebagian besar platform hanya memberi grafik mentah lalu membiarkan trader kebingungan menghitung lot, SL, dan likuidasi. Solvee memproses data harga live, memvalidasi struktur tren dengan indikator teknikal & fundamental, lalu menyajikan simulasi siap pakai.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="space-y-1.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  01. Dual-Engine AI & Grounded Web Search
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Pemindaian aset dan lookup emiten menggabungkan konteks berita pasar aktual dengan pemetaan TP1–TP3 dan Stop Loss terstruktur.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  02. Teknologi AI Canggih & Bot Demo Virtual
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Chat AI, Bot Trading Demo (hanya simulasi virtual, bukan uang asli), dan Warga AI 5-menitan berjalan menggunakan teknologi AI canggih berkecepatan tinggi.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  03. Stress-Testing 1.000 Jalur Monte Carlo
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Quant Lab menguji ribuan skenario urutan menang-kalah acak, pemisahan Out-of-Sample, dan Deflated Sharpe Ratio untuk mencegah kurva overfitting.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  04. Simulasi Trading Backtest & Bot Demo Bebas Risiko
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Uji strategi lewat mode Trading Backtest dan Bot Trading Demo menggunakan saldo serta mata uang virtual yang bisa Anda ketik bebas tanpa mempertaruhkan dana riil.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* 03. COMPLETE PLATFORM CAPABILITIES BENTO GRID */}
      {landingCfg.showModulesGrid !== false && (
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2 max-w-2xl">
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              02. {isEn ? 'Complete Workspace Inventory' : 'Seluruh Fitur & Manfaat di Dalam Website Solvee'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              {isEn
                ? 'Nine Integrated Modules Built for Every Stage of Your Trade.'
                : '9 Modul Terintegrasi untuk Setiap Tahap Keputusan Trading Anda.'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenInfoPage('panduan')}
            className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4 whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
          >
            {isEn ? 'Read Step-by-Step Guide ->' : 'Baca Panduan Pemakaian Lengkap ->'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {modulesList.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.number}
                className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4 transition-colors hover:border-emerald-500/50 ${
                  mod.spanWide ? 'md:col-span-2 xl:col-span-2' : ''
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      Modul {mod.number}
                    </span>
                    <Icon className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 leading-snug">
                    {mod.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {mod.subtitle}
                  </p>
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5 text-xs">
                    <div className="text-slate-700 dark:text-slate-200">
                      <span className="font-semibold">Teknologi:</span>{' '}
                      <span className="text-slate-500 dark:text-slate-400">{mod.techStack}</span>
                    </div>
                    <div className="text-slate-700 dark:text-slate-200">
                      <span className="font-semibold">Manfaat:</span>{' '}
                      <span className="text-slate-500 dark:text-slate-400">{mod.benefit}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={mod.onClick}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-emerald-600 hover:border-emerald-600 hover:text-white dark:hover:bg-emerald-600 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <span>{mod.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      )}

      {/* 04. INTERACTIVE COMPOUNDING & RISK DISCIPLINE ESTIMATOR + REAL/DEMO SPOTLIGHT */}
      {landingCfg.showSimulator !== false && (
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                03. {isEn ? 'Interactive Compounding Proof' : 'Simulasi Imbal Hasil Disiplin Matematika'}
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
                {isEn
                  ? 'See How Strict Risk-to-Reward Beats Random Guessing Over 100 Trades.'
                  : 'Hitung Sendiri Kekuatan Disiplin R:R dan Risiko Ketat dalam 100 Eksekusi.'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {isEn
                  ? 'Adjust your starting capital, win rate, risk per trade, and target R:R below. Solvee’s Calculator and Demo Trading Bot (simulation only) enforce these exact ratios automatically.'
                  : 'Geser parameter modal, win rate, risiko per trade, dan target R:R di bawah untuk melihat mengapa trader yang menang di bawah 50% tetap bisa mencetak pertumbuhan akun positif bila rasio TP dan Stop Loss dijaga ketat di simulasi maupun Bot Trading Demo.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2">
              <label className="space-y-1.5 text-xs">
                <span className="flex justify-between font-medium text-slate-700 dark:text-slate-300">
                  <span>Modal Awal (USD)</span>
                  <span className="font-mono font-bold tabular-nums">${simCapital.toLocaleString('en-US')}</span>
                </span>
                <input
                  type="range"
                  min={100}
                  max={50000}
                  step={100}
                  value={simCapital}
                  onChange={(e) => setSimCapital(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </label>

              <label className="space-y-1.5 text-xs">
                <span className="flex justify-between font-medium text-slate-700 dark:text-slate-300">
                  <span>Win Rate</span>
                  <span className="font-mono font-bold tabular-nums">{simWinRate}%</span>
                </span>
                <input
                  type="range"
                  min={25}
                  max={80}
                  step={1}
                  value={simWinRate}
                  onChange={(e) => setSimWinRate(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </label>

              <label className="space-y-1.5 text-xs">
                <span className="flex justify-between font-medium text-slate-700 dark:text-slate-300">
                  <span>Risiko / Trade</span>
                  <span className="font-mono font-bold tabular-nums">{simRiskPct.toFixed(1)}%</span>
                </span>
                <input
                  type="range"
                  min={0.5}
                  max={5}
                  step={0.5}
                  value={simRiskPct}
                  onChange={(e) => setSimRiskPct(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </label>

              <label className="space-y-1.5 text-xs">
                <span className="flex justify-between font-medium text-slate-700 dark:text-slate-300">
                  <span>Target Rasio R:R</span>
                  <span className="font-mono font-bold tabular-nums">1 : {simRrRatio.toFixed(1)}</span>
                </span>
                <input
                  type="range"
                  min={1}
                  max={5}
                  step={0.5}
                  value={simRrRatio}
                  onChange={(e) => setSimRrRatio(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Expectancy / Trade</div>
                <div
                  className={`text-base sm:text-lg font-bold font-mono tabular-nums mt-1 ${
                    expectancyStats.expectedR >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {expectancyStats.expectedR >= 0 ? '+' : ''}
                  {expectancyStats.expectedR.toFixed(2)}R
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Proyeksi 100 Trade</div>
                <div className="text-base sm:text-lg font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1 truncate">
                  ${Math.round(expectancyStats.projectedEndCapital).toLocaleString('en-US')}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Pertumbuhan Bersih</div>
                <div
                  className={`text-base sm:text-lg font-bold font-mono tabular-nums mt-1 ${
                    expectancyStats.netGrowthPct >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {expectancyStats.netGrowthPct >= 0 ? '+' : ''}
                  {expectancyStats.netGrowthPct.toFixed(1)}%
                </div>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              *Simulasi matematis compounding bersifat edukatif berdasarkan parameter yang Anda pilih; hasil pasar sesungguhnya dipengaruhi spread, likuiditas, dan disiplin eksekusi.
            </p>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 flex flex-col">
              <div className="h-44 overflow-hidden">
                {!deskImgFailed ? (
                  <img
                    src={tradingDeskImg}
                    alt="Terminal Trading Backtest Solvee dengan multi-screen chart"
                    referrerPolicy="no-referrer"
                    onError={() => setDeskImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className={FALLBACK_IMAGE_BOX}>
                    <TrendingUp className="w-8 h-8 text-emerald-500 mb-2" />
                    <span className="text-xs">Trading Backtest Desk</span>
                  </div>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between bg-white dark:bg-slate-950/60 space-y-3">
                <div className="space-y-1">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Trading Backtest & Bot Demo Ketik Saldo
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Latihan bebas di mode Trading Backtest dan Bot Trading Demo (hanya simulasi virtual) dengan ketik nominal & mata uang apa saja tanpa risiko uang asli.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenLiveTrading('demo')}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4 inline-flex items-center gap-1 text-left cursor-pointer"
                >
                  <span>Coba Trading Backtest</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 flex flex-col">
              <div className="h-44 overflow-hidden">
                {!hubImgFailed ? (
                  <img
                    src={communityHubImg}
                    alt="Ruang riset komunitas trader dan warga AI Solvee"
                    referrerPolicy="no-referrer"
                    onError={() => setHubImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className={FALLBACK_IMAGE_BOX}>
                    <Users className="w-8 h-8 text-emerald-500 mb-2" />
                    <span className="text-xs">Research & Community Hub</span>
                  </div>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between bg-white dark:bg-slate-950/60 space-y-3">
                <div className="space-y-1">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Ekosistem Warga AI 24/7
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Thread setup baru terbit otomatis tiap 5 menit & tersimpan permanen di arsip komunitas, lengkap dengan voting & obrolan antar kanal.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenCommunity}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4 inline-flex items-center gap-1 text-left cursor-pointer"
                >
                  <span>Masuk Forum & Diskusi</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* 05. TRANSPARENT PRICING & PLANS SECTION (FREE / PRO / INSTITUTIONAL + REAL TOP-UP) */}
      {landingCfg.showPricing !== false && (
      <section id="paket-harga" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2 max-w-2xl">
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              04. {isEn ? 'Plans, Quotas & Capital Options' : 'Penjabaran Lengkap Paket Free, Pro & Institusional'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              {landingCfg.pricingTitle?.trim() ||
                (isEn
                  ? 'Start Free Today, Scale to Unlimited Pro Whenever You Ready.'
                  : 'Mulai Gratis Hari Ini, Upgrade ke Pro Tanpa Batas Kapan Saja.')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {landingCfg.pricingSubtitle?.trim() ||
                'Tidak ada biaya tersembunyi. Top up saldo untuk Akun Real diproses transparan melalui metode pembayaran resmi dan verifikasi Admin.'}
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 self-start md:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                billingCycle === 'monthly'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Bulanan
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('yearly')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                billingCycle === 'yearly'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Tahunan (Hemat {annualSavingsPct}%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* STARTER FREE */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Paket Starter Free
                </div>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                    Rp 0
                  </span>
                  <span className="text-xs text-slate-500">/ selamanya</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                  Cocok untuk trader mandiri yang ingin mencoba pemindai AI harian, kalkulator risiko, akun Demo ketik saldo, serta memantau pasar global.
                </p>
              </div>

              <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300 pt-2 border-t border-slate-200 dark:border-slate-800">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{freeDailyLimit}x Pemindaian Pasar AI Multi-Aset setiap hari</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{appSettings.freeDailyChatLimit ?? 10} pesan Solvee Universal AI Chat / hari</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Akses Terminal Trading Backtest (Simulasi & Akun Demo ketik bebas)</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Bot Trading Demo (hanya simulasi virtual) & Quant Lab Monte Carlo</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Simpan Rencana Trade privat di Cloud & Theme Studio penuh</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={isSignedIn ? onOpenScanner : onSignIn}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
            >
              {isSignedIn ? 'Gunakan Paket Free di Terminal' : 'Daftar & Mulai Gratis dengan Google'}
            </button>
          </div>

          {/* PRO TRADER */}
          <div className="rounded-xl border-2 border-emerald-600 dark:border-emerald-500 bg-white dark:bg-slate-950 p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    Paket Pro Trader · Paling Populer
                  </span>
                  {isProActive && (
                    <span className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      Aktif di Akun Anda
                    </span>
                  )}
                </div>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                    {billingCycle === 'yearly'
                      ? formatIdrCompact(yearlyMonthlyEquivalent)
                      : formatIdrCompact(monthlyPrice)}
                  </span>
                  <span className="text-xs text-slate-500">/ bulan</span>
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                  {billingCycle === 'yearly'
                    ? `Ditagih ${formatIdrCompact(yearlyPrice)} per tahun (hemat ${annualSavingsPct}%)`
                    : `Atau ${formatIdrCompact(yearlyPrice)}/tahun untuk penghematan maksimal`}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                  Dirancang untuk trader aktif & full-time yang membutuhkan pemindaian tak terbatas, Custom AI Skills pribadi, dan prioritas eksekusi.
                </p>
              </div>

              <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200 pt-2 border-t border-slate-200 dark:border-slate-800">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Unlimited</strong> Pemindaian AI Multi-Aset & Analisa Emiten Kustom setiap hari</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Unlimited</strong> Solvee Universal AI Chat + Custom AI Skills Builder</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Akses penuh Crypto Derivatif, ETF Spot Flow, Valuasi Fair Value & Ekspor CSV</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Prioritas antrean verifikasi Top-Up Akun Real & Aktivasi Instan via Tanda Terima Terenkripsi</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Dukungan penuh tim riset & akses awal fitur baru Solvee</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={isSignedIn ? onOpenProModal : onSignIn}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {isProActive
                ? 'Kelola Langganan Pro Anda'
                : isSignedIn
                  ? 'Upgrade ke Paket Pro Sekarang'
                  : 'Masuk & Aktifkan Paket Pro'}
            </button>
          </div>

          {/* INSTITUTIONAL & QUANT DESK */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Paket Institutional & Quant Desk
                </div>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold font-mono text-slate-900 dark:text-slate-100">
                    Kustom
                  </span>
                  <span className="text-xs text-slate-500">/ meja tim & komunitas</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                  Untuk kelompok riset, pengelola komunitas trading, edukator pasar modal, maupun desk kuantitatif yang butuh konfigurasi khusus.
                </p>
              </div>

              <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300 pt-2 border-t border-slate-200 dark:border-slate-800">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Multi-akun Pro terpusat untuk anggota tim analis atau member grup</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Kustomisasi aturan parameter Bot Trading Demo (simulasi) & White-Label Theme Studio</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Onboarding & pelatihan penggunaan Quant Lab Monte Carlo + Walk-Forward</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Dukungan SLA prioritas & konsultasi alur integrasi Firestore / Admin</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => onOpenInfoPage('kontak')}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
            >
              Hubungi Tim Institusional
            </button>
          </div>
        </div>

        {/* Comparison Table */}
        <div className="pt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-3 pr-4 font-semibold">Fitur & Kapabilitas</th>
                <th className="py-3 px-4 font-semibold">Starter Free</th>
                <th className="py-3 px-4 font-semibold text-emerald-700 dark:text-emerald-400">Pro Trader</th>
                <th className="py-3 pl-4 font-semibold">Institutional Desk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {comparisonRows.map((row) => (
                <tr key={row.feature} className="hover:bg-slate-50/70 dark:hover:bg-slate-950/40">
                  <td className="py-3 pr-4 font-medium text-slate-800 dark:text-slate-200">
                    {row.feature}
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                    {row.free}
                  </td>
                  <td className="py-3 px-4 text-slate-900 dark:text-slate-100 font-semibold font-mono tabular-nums">
                    {row.pro}
                  </td>
                  <td className="py-3 pl-4 text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                    {row.inst}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      )}

      {/* 06. DIRECTORY OF DEDICATED INFORMATION, LEGAL & SUPPORT PAGES */}
      {landingCfg.showInfoDirectory !== false && (
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            05. {isEn ? 'Governance, Documentation & Support' : 'Pusat Informasi, Legal & Layanan Resmi'}
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            Transparansi Penuh dari Cara Kerja AI hingga Perlindungan Pengguna.
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Pilih halaman di bawah untuk membaca profil lengkap platform, arsitektur keamanan, panduan pemakaian, syarat layanan, hingga menghubungi tim kami langsung.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {(
            [
              {
                slug: 'tentang' as InfoPageSlug,
                title: 'Tentang Solvee',
                desc: 'Visi, misi, filosofi riset kuantitatif, & tim arsitek sistem.',
                icon: Globe,
              },
              {
                slug: 'teknologi' as InfoPageSlug,
                title: 'Teknologi & AI',
                desc: 'Arsitektur Dual-Engine AI, Teknologi AI Canggih, & Monte Carlo.',
                icon: Zap,
              },
              {
                slug: 'panduan' as InfoPageSlug,
                title: 'Panduan & FAQ',
                desc: 'Langkah pakai Pemindai, Trading Backtest, Bot Demo, & Tema.',
                icon: SlidersHorizontal,
              },
              {
                slug: 'syarat' as InfoPageSlug,
                title: 'Syarat & Ketentuan',
                desc: 'Aturan layanan, paket Free/Pro, & prosedur Top Up Admin.',
                icon: FileSpreadsheet,
              },
              {
                slug: 'privasi' as InfoPageSlug,
                title: 'Kebijakan Privasi',
                desc: 'Perlindungan akun Google, isolasi data cloud, & preferensi lokal.',
                icon: Lock,
              },
              {
                slug: 'risiko' as InfoPageSlug,
                title: 'Pengungkapan Risiko',
                desc: 'Penafian risiko leverage, derivatif, & sifat edukatif sinyal.',
                icon: Shield,
              },
              {
                slug: 'keamanan' as InfoPageSlug,
                title: 'Keamanan Sistem',
                desc: 'Aturan Firestore 8-Pilar, verifikasi tanda terima Pro & audit.',
                icon: Coins,
              },
              {
                slug: 'kontak' as InfoPageSlug,
                title: 'Kontak & Bantuan',
                desc: 'Kirim pesan ke dukungan teknis, billing, atau kemitraan.',
                icon: Newspaper,
              },
            ]
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.slug}
                type="button"
                onClick={() => onOpenInfoPage(item.slug)}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:border-emerald-500/60 hover:bg-white dark:hover:bg-slate-900 text-left transition-colors space-y-2 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {item.title}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>
      )}
    </div>
  );
};
