import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart2,
  Bot,
  Calculator,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  Globe,
  Layers,
  ShieldCheck,
  Table2,
  Terminal,
  TrendingUp,
} from 'lucide-react';

interface ProDeskTelemetryBarProps {
  activePage: string;
  onNavigate: (page: 'demo' | 'intel' | 'quant' | 'agents' | 'spreadsheet' | 'dashboard') => void;
}

interface MarketSessionStatus {
  code: string;
  label: string;
  open: boolean;
  windowLabel: string;
  liquidity: 'HIGH' | 'MED' | '24/7';
}

function computeGlobalSessions(now: Date): MarketSessionStatus[] {
  const utcDay = now.getUTCDay(); // 0=Sun, 6=Sat
  const utcMins = now.getUTCHours() * 60 + now.getUTCMinutes();
  const isWeekday = utcDay >= 1 && utcDay <= 5;

  // IDX (BEI): 02:00 - 09:00 UTC (09:00 - 16:00 WIB)
  const idxOpen = isWeekday && utcMins >= 120 && utcMins < 540;
  // Tokyo (TSE): 00:00 - 06:00 UTC
  const tyoOpen = isWeekday && utcMins >= 0 && utcMins < 360;
  // London (LSE): 08:00 - 16:30 UTC
  const ldnOpen = isWeekday && utcMins >= 480 && utcMins < 990;
  // New York (NYSE/NASDAQ): 14:30 - 21:00 UTC
  const nyOpen = isWeekday && utcMins >= 870 && utcMins < 1260;

  return [
    { code: 'IDX', label: 'BEI Jakarta', open: idxOpen, windowLabel: '09:00–16:00 WIB', liquidity: 'MED' },
    { code: 'TYO', label: 'Tokyo TSE', open: tyoOpen, windowLabel: '00:00–06:00 UTC', liquidity: 'MED' },
    { code: 'LDN', label: 'London LSE', open: ldnOpen, windowLabel: '08:00–16:30 UTC', liquidity: 'HIGH' },
    { code: 'NYC', label: 'New York NYSE', open: nyOpen, windowLabel: '14:30–21:00 UTC', liquidity: 'HIGH' },
    { code: 'DEX', label: 'Crypto Perps', open: true, windowLabel: '24/7 Continuous', liquidity: '24/7' },
  ];
}

const PAGE_MATRIX_META: Record<
  string,
  {
    deskCode: string;
    moduleTitle: string;
    executionEngine: string;
    analyticsLayer: string;
    riskFramework: string;
    dataPipeline: string;
    shortcuts: string;
  }
> = {
  dashboard: {
    deskCode: 'DESK-SCAN-50',
    moduleTitle: 'Multi-Asset Quantitative Screener',
    executionEngine: 'Confluence Matrix (EMA/RSI/MACD/VWAP)',
    analyticsLayer: '50-Asset Momentum & Breakout Ranker',
    riskFramework: 'ATR-Normalized Stop & R:R Scoring',
    dataPipeline: 'Binance Spot + Yahoo Equity/FX/IDX',
    shortcuts: 'Klik aset -> langsung eksekusi di Terminal Live',
  },
  demo: {
    deskCode: 'DESK-EXEC-PRO',
    moduleTitle: 'Institutional Order & Chart Terminal',
    executionEngine: 'SMART-SOR v4 · Limit / Market / 125x',
    analyticsLayer: 'All-Time Inception OHLCV + Order Book L2',
    riskFramework: 'Auto-Liquidation Guard & Isolated/Cross',
    dataPipeline: 'Live 5s Mark Price + Deep Historical Archive',
    shortcuts: 'Scroll/pinch zoom · ALL · INSEPSI · Tarik kiri tanpa batas',
  },
  intel: {
    deskCode: 'DESK-DERIV-CG',
    moduleTitle: 'Derivatives, ETF Flows & Sovereign Yield Desk',
    executionEngine: 'Perpetual Basis, Funding & OI Dispersion',
    analyticsLayer: 'Liquidation Band Matrix + Yield Curve 10Y-2Y',
    riskFramework: 'Crowding Risk & Credit Ratio (HYG/LQD)',
    dataPipeline: 'Binance FAPI + Alternative.me + Treasury Feed',
    shortcuts: 'SWR Instant Cache · Auto-refresh 45s',
  },
  airdrops: {
    deskCode: 'DESK-ALPHA-ONCHAIN',
    moduleTitle: 'Web3 Alpha, Testnet & TGE Catalyst Tracker',
    executionEngine: 'Eligibility Checklist & Campaign Prioritizer',
    analyticsLayer: 'Funding Tier, TVL Velocity & Risk Scoring',
    riskFramework: 'Anti-Sybil & Wallet Isolation Protocol',
    dataPipeline: 'Live Protocol TVL + Trending On-Chain Feed',
    shortcuts: 'Filter kategori -> ekspor jadwal klaim',
  },
  academy: {
    deskCode: 'DESK-ACADEMY-EDU',
    moduleTitle: 'Trader Academy & Research Curriculum',
    executionEngine: 'Interactive Video Decks, Playbooks & Quizzes',
    analyticsLayer: 'XP Tracking, Certification & 3h Desk Briefings',
    riskFramework: 'High-Probability Confluence & Capital Preservation',
    dataPipeline: 'Live Editorial Desk Feed · Dedicated Subscription',
    shortcuts: 'Tonton masterclass -> langsung praktik di Live Terminal',
  },
  bot: {
    deskCode: 'DESK-ALGO-BOT',
    moduleTitle: 'Autonomous Rule-Based Execution Engine',
    executionEngine: 'Multi-Leg Scanner + Auto Breakeven 1R',
    analyticsLayer: 'Trailing Stop 1.5R + Dynamic Entry Scoring',
    riskFramework: 'Hard Daily Drawdown Circuit Breaker',
    dataPipeline: 'Live Mark-to-Market PnL Reconciliation',
    shortcuts: 'Atur Max Positions & Drawdown Guard sebelum START',
  },
  quant: {
    deskCode: 'DESK-QUANT-LAB',
    moduleTitle: 'Statistical Arbitrage & Factor Research Lab',
    executionEngine: 'Event-Driven Backtest (Slippage + Fee Model)',
    analyticsLayer: 'Engle-Granger ADF, Half-Life OU & Z-Score',
    riskFramework: 'VaR 95/99%, CVaR, Sharpe, Sortino & Calmar',
    dataPipeline: 'Full Historical Covariance Matrix Engine',
    shortcuts: 'Uji kointegrasi -> Audit strategi otomatis',
  },
  agents: {
    deskCode: 'DESK-AI-OMEGA',
    moduleTitle: 'HYPERION-OMEGA v9.8.4-Δ Multi-Agent Console',
    executionEngine: 'Q-MoE-2.4T Sparse Tensor Orchestrator',
    analyticsLayer: 'Live Market Grounding (OI, ETF, Yield Curve)',
    riskFramework: 'Structured Playbook & Multi-Turn Memory',
    dataPipeline: 'Distributed Multi-Cluster Neural Mesh',
    shortcuts: 'Pilih persona spesialis + Custom Skill Directive',
  },
  coder: {
    deskCode: 'DESK-KRONOS-Ω',
    moduleTitle: 'KRONOS-CODEGEN v14.7-Ω · Pine/Python/JS IDE',
    executionEngine: 'SYNTHESIS-TENSOR-256X · AETHER-AST VM-ZERO',
    analyticsLayer: 'Pine Script v5, Python Backtrader, TS & SQL',
    riskFramework: 'HYPER-AST-NEXUS Σ12 Static Audit',
    dataPipeline: 'QUANT-VM-ORACLE v8.4 Zero-Latency Pipeline',
    shortcuts: 'Generate indikator -> salin langsung ke TradingView',
  },
  spreadsheet: {
    deskCode: 'DESK-SHEET-DCF',
    moduleTitle: 'Institutional Financial Modeling Workbook',
    executionEngine: 'Formula Engine (SUM, AVG, IRR, NPV, IF, VLOOKUP)',
    analyticsLayer: 'Multi-Sheet DCF, Risk Ledger & Portfolio Grid',
    riskFramework: 'Scenario Sensitivity & Cell Audit Trail',
    dataPipeline: 'Live CSV/XLSX Import-Export & AI Formula Fill',
    shortcuts: 'Gunakan rumus =SUM(...) langsung di formula bar',
  },
  financials: {
    deskCode: 'DESK-FUND-XBRL',
    moduleTitle: 'Forensic Valuation & Institutional Filing Suite',
    executionEngine: 'DCF Fair Value + Peer Multiples Comparator',
    analyticsLayer: 'Income Statement, Balance Sheet & Cash Flow',
    riskFramework: 'Piotroski F-Score & Altman Z-Score Audit',
    dataPipeline: 'IDX/US Equities + Crypto/Macro Fundamentals',
    shortcuts: 'Bandingkan Fair Value vs harga pasar live',
  },
  news: {
    deskCode: 'DESK-WIRE-MACRO',
    moduleTitle: 'Global Catalyst & Institutional News Wire',
    executionEngine: 'Real-Time Cross-Asset Headline Aggregator',
    analyticsLayer: 'Category Sentiment (Crypto, US, IDX, FX, Gold)',
    riskFramework: 'Event Volatility Awareness & Ticker Mapping',
    dataPipeline: 'Multi-Source Live RSS & Financial Search',
    shortcuts: 'Klik ticker terkait untuk buka grafik langsung',
  },
  community: {
    deskCode: 'DESK-FLOOR-LIVE',
    moduleTitle: 'Institutional Trading Floor & Thesis Exchange',
    executionEngine: 'Bias Tagging (Bullish/Bearish) & Room Streams',
    analyticsLayer: 'Community Setup Presets -> 1-Click Chart Apply',
    riskFramework: 'Reputation Karma & Peer Strategy Review',
    dataPipeline: 'Real-Time Cloud Synced Discussion Channels',
    shortcuts: 'Terapkan preset teknikal langsung ke Live Chart',
  },
  profile: {
    deskCode: 'DESK-RISK-ACCT',
    moduleTitle: 'Portfolio Ledger, Risk Metrics & Preferences',
    executionEngine: 'Performance Attribution & Achievement Engine',
    analyticsLayer: 'Win Rate, Profit Factor, Billing & Quota Logs',
    riskFramework: 'Default Leverage, Margin Mode & Currency Lock',
    dataPipeline: 'Cloud-Synced Trader Profile State',
    shortcuts: 'Atur modal default, mata uang & auto-refresh',
  },
};

export const ProDeskTelemetryBar: React.FC<ProDeskTelemetryBarProps> = ({
  activePage,
  onNavigate,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [expanded, setExpanded] = useState<boolean>(false);
  const [showCalc, setShowCalc] = useState<boolean>(false);

  // Real interactive institutional position sizing calculator
  const [calcCapital, setCalcCapital] = useState<string>('10000');
  const [calcRiskPct, setCalcRiskPct] = useState<string>('1.5');
  const [calcEntry, setCalcEntry] = useState<string>('95000');
  const [calcSl, setCalcSl] = useState<string>('93100');
  const [calcTp, setCalcTp] = useState<string>('100700');

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const meta = PAGE_MATRIX_META[activePage] || {
    deskCode: 'DESK-CORE-PRO',
    moduleTitle: 'Institutional Multi-Asset Terminal',
    executionEngine: 'Smart Order Routing & Risk Controls',
    analyticsLayer: 'Cross-Asset Telemetry Matrix',
    riskFramework: 'Dynamic Position Sizing',
    dataPipeline: 'Real-Time Market Feeds',
    shortcuts: 'Gunakan bar navigasi cepat di kanan',
  };

  const sessions = useMemo(() => computeGlobalSessions(now), [now]);
  const openCount = sessions.filter((s) => s.open).length;

  const utcStr = useMemo(
    () =>
      now.toLocaleTimeString('en-GB', {
        timeZone: 'UTC',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    [now],
  );
  const wibStr = useMemo(
    () =>
      now.toLocaleTimeString('en-GB', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    [now],
  );

  // Live position sizing calculations
  const sizing = useMemo(() => {
    const cap = Math.max(0, Number(calcCapital) || 0);
    const riskPct = Math.max(0, Number(calcRiskPct) || 0);
    const entry = Math.max(0, Number(calcEntry) || 0);
    const sl = Math.max(0, Number(calcSl) || 0);
    const tp = Math.max(0, Number(calcTp) || 0);

    const riskUsd = (cap * riskPct) / 100;
    const stopDist = Math.abs(entry - sl);
    const stopDistPct = entry > 0 ? (stopDist / entry) * 100 : 0;
    const rewardDist = Math.abs(tp - entry);
    const rrRatio = stopDist > 0 ? rewardDist / stopDist : 0;
    const qty = stopDist > 0 ? riskUsd / stopDist : 0;
    const notional = qty * entry;
    const estRewardUsd = qty * rewardDist;
    const impliedLev = cap > 0 ? notional / cap : 0;

    return { riskUsd, stopDistPct, rrRatio, qty, notional, estRewardUsd, impliedLev };
  }, [calcCapital, calcRiskPct, calcEntry, calcSl, calcTp]);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-200 overflow-hidden shadow-sm">
      {/* Top Institutional Execution Strip */}
      <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-[11px] font-mono border-b border-slate-800/90 bg-slate-900/90">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 font-bold tracking-wide shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {meta.deskCode}
          </span>
          <span className="text-slate-100 font-semibold truncate hidden sm:inline">
            {meta.moduleTitle}
          </span>
          <span className="text-slate-600 hidden md:inline">|</span>
          <span className="hidden md:inline-flex items-center gap-1 text-slate-400 whitespace-nowrap">
            <Clock className="w-3 h-3 text-indigo-400" />
            UTC <strong className="text-slate-200 tabular-nums">{utcStr}</strong>
            <span className="mx-1 text-slate-600">/</span>
            WIB <strong className="text-amber-300 tabular-nums">{wibStr}</strong>
          </span>
        </div>

        {/* Global Market Session Status Dots */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <div className="hidden xl:flex items-center gap-1.5 mr-1">
            {sessions.map((s) => (
              <span
                key={s.code}
                title={`${s.label} (${s.windowLabel}) — ${s.open ? 'OPEN' : 'CLOSED'}`}
                className={`px-1.5 py-0.5 rounded border text-[9px] font-bold tracking-wider ${
                  s.open
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-slate-800 bg-slate-950/60 text-slate-500'
                }`}
              >
                {s.code} {s.open ? '●' : '○'}
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowCalc((v) => !v)}
            className={`px-2 py-1 rounded border text-[10px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
              showCalc
                ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
                : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700'
            }`}
            title="Kalkulator Ukuran Posisi & Risiko Institusional"
          >
            <Calculator className="w-3 h-3" />
            <span className="hidden sm:inline">Risk Calc</span>
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="px-2 py-1 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            title="Buka/Tutup Matriks Telemetri Modul"
          >
            <Activity className="w-3 h-3 text-emerald-400" />
            <span className="hidden sm:inline">Pro Matrix</span>
            {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Expandable Institutional Module Spec Matrix */}
      {expanded && (
        <div className="px-3 py-3 bg-slate-950 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-[11px] font-mono border-b border-slate-800">
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 space-y-0.5">
            <div className="text-[9px] uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Cpu className="w-3 h-3 text-indigo-400" /> Execution Engine
            </div>
            <div className="text-slate-100 font-semibold leading-snug">{meta.executionEngine}</div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 space-y-0.5">
            <div className="text-[9px] uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-emerald-400" /> Analytics Kernel
            </div>
            <div className="text-slate-100 font-semibold leading-snug">{meta.analyticsLayer}</div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 space-y-0.5">
            <div className="text-[9px] uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-amber-400" /> Risk Architecture
            </div>
            <div className="text-slate-100 font-semibold leading-snug">{meta.riskFramework}</div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 space-y-0.5">
            <div className="text-[9px] uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Globe className="w-3 h-3 text-sky-400" /> Active Liquidity
            </div>
            <div className="text-emerald-300 font-semibold leading-snug">
              {openCount}/5 Bursa Buka · {meta.dataPipeline}
            </div>
          </div>

          {/* Quick Institutional Command Jump Bar */}
          <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/70">
            <span className="text-[10px] text-slate-400">
              TIP: <span className="text-slate-200">{meta.shortcuts}</span>
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'dashboard' as const, label: 'Scanner 50', icon: BarChart2 },
                { id: 'demo' as const, label: 'Terminal Live', icon: Terminal },
                { id: 'intel' as const, label: 'CoinGlass OI', icon: Layers },
                { id: 'quant' as const, label: 'Quant Lab', icon: Activity },
                { id: 'agents' as const, label: 'Hyperion AI', icon: Bot },
                { id: 'spreadsheet' as const, label: 'DCF Sheet', icon: Table2 },
              ].map((btn) => {
                const Icon = btn.icon;
                const isAct = activePage === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => onNavigate(btn.id)}
                    className={`px-2 py-1 rounded text-[10px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                      isAct
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{btn.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Inline Institutional Risk / Position Sizing Calculator Drawer */}
      {showCalc && (
        <div className="px-3 py-3 bg-slate-900/95 border-b border-slate-800 space-y-2.5 text-[11px] font-mono">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-bold text-amber-300 flex items-center gap-1.5">
              <Calculator className="w-3.5 h-3.5" />
              <span>INSTITUTIONAL POSITION SIZING & R:R CALCULATOR</span>
            </div>
            <span className="text-[10px] text-slate-400">
              Hitung lot, leverage efektif & risiko modal secara instan di halaman mana pun
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <label className="space-y-1">
              <span className="text-[9px] text-slate-400 uppercase">Modal (USD)</span>
              <input
                type="number"
                value={calcCapital}
                onChange={(e) => setCalcCapital(e.target.value)}
                className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[9px] text-slate-400 uppercase">Risk / Trade (%)</span>
              <input
                type="number"
                step="0.1"
                value={calcRiskPct}
                onChange={(e) => setCalcRiskPct(e.target.value)}
                className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[9px] text-slate-400 uppercase">Entry Price</span>
              <input
                type="number"
                value={calcEntry}
                onChange={(e) => setCalcEntry(e.target.value)}
                className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[9px] text-rose-400 uppercase">Stop Loss</span>
              <input
                type="number"
                value={calcSl}
                onChange={(e) => setCalcSl(e.target.value)}
                className="w-full px-2 py-1 rounded bg-slate-950 border border-rose-900/70 text-rose-200 focus:outline-none focus:border-rose-500"
              />
            </label>
            <label className="space-y-1 col-span-2 sm:col-span-1">
              <span className="text-[9px] text-emerald-400 uppercase">Take Profit</span>
              <input
                type="number"
                value={calcTp}
                onChange={(e) => setCalcTp(e.target.value)}
                className="w-full px-2 py-1 rounded bg-slate-950 border border-emerald-900/70 text-emerald-200 focus:outline-none focus:border-emerald-500"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
            <div className="rounded bg-slate-950 border border-slate-800 px-2.5 py-1.5">
              <div className="text-[9px] text-slate-500">MAX LOSS (1R)</div>
              <div className="text-rose-400 font-bold tabular-nums">-${sizing.riskUsd.toFixed(2)}</div>
            </div>
            <div className="rounded bg-slate-950 border border-slate-800 px-2.5 py-1.5">
              <div className="text-[9px] text-slate-500">EST. PROFIT (TP)</div>
              <div className="text-emerald-400 font-bold tabular-nums">+${sizing.estRewardUsd.toFixed(2)}</div>
            </div>
            <div className="rounded bg-slate-950 border border-slate-800 px-2.5 py-1.5">
              <div className="text-[9px] text-slate-500">RISK : REWARD</div>
              <div className={`font-bold tabular-nums ${sizing.rrRatio >= 2 ? 'text-emerald-400' : 'text-amber-300'}`}>
                1 : {sizing.rrRatio.toFixed(2)}
              </div>
            </div>
            <div className="rounded bg-slate-950 border border-slate-800 px-2.5 py-1.5">
              <div className="text-[9px] text-slate-500">QTY / NOTIONAL</div>
              <div className="text-slate-100 font-bold tabular-nums">
                {sizing.qty.toFixed(4)} (${sizing.notional.toLocaleString('en-US', { maximumFractionDigits: 0 })})
              </div>
            </div>
            <div className="rounded bg-slate-950 border border-slate-800 px-2.5 py-1.5 col-span-2 sm:col-span-1">
              <div className="text-[9px] text-slate-500">SL DIST / EFF. LEV</div>
              <div className="text-indigo-300 font-bold tabular-nums">
                {sizing.stopDistPct.toFixed(2)}% · {sizing.impliedLev.toFixed(2)}x
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
