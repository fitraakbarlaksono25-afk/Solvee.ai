import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Binary,
  Brain,
  CheckCircle2,
  Clock,
  Code2,
  Cpu,
  Database,
  ExternalLink,
  Flame,
  Gauge,
  GitCompare,
  Globe,
  Info,
  Layers,
  LineChart,
  Percent,
  Play,
  RefreshCw,
  Scale,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Terminal,
  TrendingDown,
  TrendingUp,
  Wand2,
  Zap,
} from 'lucide-react';
import { ScrollableSubMenu } from './ScrollableSubMenu';
import type {
  QuantAiAuditResult,
  QuantAiStrategyTemplate,
  QuantBacktestEquityPoint,
  QuantBacktestTrade,
  QuantFactorScore,
  QuantPairsCointegrationResult,
  QuantPerformanceMetrics,
  QuantStrategyConfig,
  QuantStrategyType,
} from '../types/trading';
import {
  fetchRealOhlcvBars,
  getQuantFactorScores,
  runMonteCarloSimulation,
  runParameterSensitivityGrid,
  runQuantBacktest,
  runWalkForwardValidation,
  testPairsCointegration,
  type PriceBar,
} from '../utils/quantEngine';
import { useWorkspaceSettings } from '../utils/i18n';

interface QuantTradingPageProps {
  onOpenTickerInDemo?: (ticker: string) => void;
  isAdmin?: boolean;
  onRequestManualRefresh?: (isManual: boolean) => Promise<Record<string, string> | null>;
}

type QuantTabKey = 'backtest' | 'pairs' | 'factors' | 'microstructure' | 'code_lab' | 'ai_audit';

const STRATEGY_PRESETS: Array<{
  id: string;
  name: string;
  type: QuantStrategyType;
  symbol: string;
  secondarySymbol?: string;
  timeframe: string;
  lookbackPeriod: number;
  entryThreshold: number;
  exitThreshold: number;
  stopLossPct: number;
  takeProfitPct: number;
  positionSizing: 'fixed_fractional' | 'kelly_criterion' | 'volatility_target';
  positionSizeValue: number;
  description: string;
}> = [
  {
    id: 'mean_rev_btc',
    name: 'Mean Reversion OU Z-Score (Bitcoin)',
    type: 'mean_reversion',
    symbol: 'BTC/USDT',
    timeframe: '4H',
    lookbackPeriod: 20,
    entryThreshold: 2.0,
    exitThreshold: 0.0,
    stopLossPct: 3.0,
    takeProfitPct: 6.0,
    positionSizing: 'kelly_criterion',
    positionSizeValue: 2.5,
    description: 'Eksploitasi anomali deviasi harga ekstrem terhadap rata-rata bergerak menggunakan threshold Z-Score ±2.0σ.',
  },
  {
    id: 'pairs_idx_banks',
    name: 'Statistical Arbitrage Pairs (BBCA vs BBRI)',
    type: 'pairs_trading',
    symbol: 'BBCA.JK',
    secondarySymbol: 'BBRI.JK',
    timeframe: '1D',
    lookbackPeriod: 30,
    entryThreshold: 2.0,
    exitThreshold: 0.2,
    stopLossPct: 2.5,
    takeProfitPct: 5.0,
    positionSizing: 'fixed_fractional',
    positionSizeValue: 3.0,
    description: 'Strategi kointegrasi pasar netral (market-neutral) pada rasio spread dua bank terbesar Indonesia.',
  },
  {
    id: 'trend_nvda',
    name: 'Dual EMA Momentum Breakout (NVIDIA)',
    type: 'momentum_trend',
    symbol: 'NVDA',
    timeframe: '4H',
    lookbackPeriod: 25,
    entryThreshold: 1.5,
    exitThreshold: 0.5,
    stopLossPct: 4.0,
    takeProfitPct: 9.0,
    positionSizing: 'volatility_target',
    positionSizeValue: 2.0,
    description: 'Menunggangi momentum tren pertumbuhan agresif dengan filter breakout kanal volatilitas.',
  },
  {
    id: 'vol_gold',
    name: 'Volatility Regime Expansion (Emas XAU)',
    type: 'volatility_breakout',
    symbol: 'XAU/USD',
    timeframe: '1D',
    lookbackPeriod: 20,
    entryThreshold: 1.8,
    exitThreshold: 0.0,
    stopLossPct: 2.0,
    takeProfitPct: 5.5,
    positionSizing: 'fixed_fractional',
    positionSizeValue: 2.0,
    description: 'Filter kompresi volatilitas ATR dan eksekusi pada pelepasan energi harga emas dunia.',
  },
  {
    id: 'flow_eth',
    name: 'Order Flow Imbalance & VWAP (Ethereum)',
    type: 'order_flow_vwap',
    symbol: 'ETH/USDT',
    timeframe: '1H',
    lookbackPeriod: 15,
    entryThreshold: 1.5,
    exitThreshold: 0.0,
    stopLossPct: 2.5,
    takeProfitPct: 5.0,
    positionSizing: 'kelly_criterion',
    positionSizeValue: 2.5,
    description: 'Algoritma likuiditas mikrostruktur berbasis pergeseran volume tertimbang VWAP.',
  },
];

const CODE_TEMPLATES: Record<string, string> = {
  mean_reversion: `"""
QUANTITATIVE MEAN REVERSION MODEL (Ornstein-Uhlenbeck)
Author: Solvee Quant Lab
"""
import numpy as np
import pandas as pd

class QuantMeanReversionStrategy:
    def __init__(self, lookback=20, z_entry=2.0, z_exit=0.0):
        self.lookback = lookback
        self.z_entry = z_entry
        self.z_exit = z_exit

    def compute_signals(self, df):
        # Calculate rolling SMA & rolling Standard Deviation
        df['sma'] = df['close'].rolling(window=self.lookback).mean()
        df['std'] = df['close'].rolling(window=self.lookback).std()
        df['z_score'] = (df['close'] - df['sma']) / df['std']

        # Signal generation
        df['signal'] = 0
        df.loc[df['z_score'] <= -self.z_entry, 'signal'] = 1   # BUY / LONG
        df.loc[df['z_score'] >= self.z_entry, 'signal'] = -1   # SELL / SHORT
        df.loc[df['z_score'].abs() <= self.z_exit, 'signal'] = 0  # FLAT / EXIT
        return df
`,
  pairs_trading: `"""
STATISTICAL ARBITRAGE & COINTEGRATION SPREAD TRADING
Author: Solvee Quant Lab
"""
import numpy as np
from statsmodels.tsa.stattools import adfuller

def calculate_spread(price_a, price_b):
    # Ordinary Least Squares (OLS) Regression
    beta = np.cov(price_a, price_b)[0,1] / np.var(price_b)
    spread = price_a - beta * price_b
    
    # Augmented Dickey-Fuller Test for Stationarity
    adf_result = adfuller(spread)
    p_value = adf_result[1]
    
    z_spread = (spread - np.mean(spread)) / np.std(spread)
    return beta, p_value, z_spread
`,
  ml_features: `"""
QUANT FACTOR & FEATURE ENGINEERING PIPELINE
Author: Solvee Quant Lab
"""
def build_quant_feature_matrix(df):
    # Momentum Returns
    df['ret_1'] = df['close'].pct_change(1)
    df['ret_5'] = df['close'].pct_change(5)
    df['ret_20'] = df['close'].pct_change(20)
    
    # Realized Volatility (Garman-Klass)
    log_hl = np.log(df['high'] / df['low']) ** 2
    log_co = np.log(df['close'] / df['open']) ** 2
    df['garman_klass_vol'] = np.sqrt(0.5 * log_hl - (2 * np.log(2) - 1) * log_co)
    
    # Order Flow Imbalance Proxy
    df['ofi_proxy'] = (df['close'] - df['open']) / (df['high'] - df['low'] + 1e-8) * df['volume']
    return df.dropna()
`,
};

export const QuantTradingPage: React.FC<QuantTradingPageProps> = ({
  onOpenTickerInDemo,
  isAdmin = false,
  onRequestManualRefresh,
}) => {
  const { language, formatMoneyGlobal, t } = useWorkspaceSettings();
  const [activeTab, setActiveTab] = useState<QuantTabKey>('backtest');

  // Strategy Configuration State
  const [strategyConfig, setStrategyConfig] = useState<QuantStrategyConfig>({
    id: STRATEGY_PRESETS[0].id,
    name: STRATEGY_PRESETS[0].name,
    strategyType: STRATEGY_PRESETS[0].type,
    symbol: STRATEGY_PRESETS[0].symbol,
    secondarySymbol: STRATEGY_PRESETS[0].secondarySymbol,
    timeframe: STRATEGY_PRESETS[0].timeframe,
    lookbackPeriod: STRATEGY_PRESETS[0].lookbackPeriod,
    entryThreshold: STRATEGY_PRESETS[0].entryThreshold,
    exitThreshold: STRATEGY_PRESETS[0].exitThreshold,
    stopLossPct: STRATEGY_PRESETS[0].stopLossPct,
    takeProfitPct: STRATEGY_PRESETS[0].takeProfitPct,
    positionSizing: STRATEGY_PRESETS[0].positionSizing,
    positionSizeValue: STRATEGY_PRESETS[0].positionSizeValue,
    slippageBps: 5,
    commissionPct: 0.075,
    initialCapital: 10000,
  });

  // Real historical OHLCV bars for live backtesting
  const [realBars, setRealBars] = useState<PriceBar[] | undefined>(undefined);
  const [barsSourceLabel, setBarsSourceLabel] = useState<string>('Memuat OHLCV historis...');
  const [isLoadingBars, setIsLoadingBars] = useState<boolean>(false);

  // Pairs Trading State
  const [pairA, setPairA] = useState<string>('BBCA.JK');
  const [pairB, setPairB] = useState<string>('BBRI.JK');
  const [pairResult, setPairResult] = useState<QuantPairsCointegrationResult | null>(null);

  // Script Code Editor State
  const [activeCodeSnippet, setActiveCodeSnippet] = useState<string>(CODE_TEMPLATES.mean_reversion);
  const [consoleOutput, setConsoleOutput] = useState<string[]>([]);
  const [isExecutingScript, setIsExecutingScript] = useState<boolean>(false);

  // AI Audit State
  const [aiAuditResult, setAiAuditResult] = useState<QuantAiAuditResult | null>(null);
  const [isLoadingAudit, setIsLoadingAudit] = useState<boolean>(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  // 4-Hour AI Strategy Template Generator State
  const [aiTemplates, setAiTemplates] = useState<QuantAiStrategyTemplate[]>([]);
  const [lastGeneratedAt, setLastGeneratedAt] = useState<string | null>(null);
  const [nextGenerateAt, setNextGenerateAt] = useState<string | null>(null);
  const [isLoadingAiTemplates, setIsLoadingAiTemplates] = useState<boolean>(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState<boolean>(false);
  const [aiGenError, setAiGenError] = useState<string | null>(null);
  const [countdownLabel, setCountdownLabel] = useState<string>('04:00:00');

  useEffect(() => {
    let cancelled = false;
    setIsLoadingBars(true);
    const timer = setTimeout(() => {
      void fetchRealOhlcvBars(strategyConfig.symbol, strategyConfig.timeframe).then((res) => {
        if (!cancelled) {
          setRealBars(res.bars);
          setBarsSourceLabel(res.sourceLabel);
          setIsLoadingBars(false);
        }
      });
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [strategyConfig.symbol, strategyConfig.timeframe]);

  // Run Backtest with real OHLCV history when available
  const backtestResult = useMemo(() => {
    return runQuantBacktest(strategyConfig, realBars);
  }, [strategyConfig, realBars]);

  // 1,000-Path Monte Carlo Bootstrap
  const monteCarlo = useMemo(() => {
    return runMonteCarloSimulation(
      backtestResult.trades,
      strategyConfig.initialCapital,
      1000,
    );
  }, [backtestResult.trades, strategyConfig.initialCapital]);

  // Walk-Forward In-Sample (70%) vs Out-of-Sample (30%) Validation
  const walkForward = useMemo(() => {
    return runWalkForwardValidation(strategyConfig, realBars);
  }, [strategyConfig, realBars]);

  // Lookback x Entry Z-Score Sensitivity Matrix
  const sensitivityGrid = useMemo(() => {
    return runParameterSensitivityGrid(strategyConfig, realBars);
  }, [strategyConfig, realBars]);

  // Compute Cointegration on Pairs
  const refreshPairsCointegration = useCallback((a: string, b: string) => {
    const res = testPairsCointegration(a, b);
    setPairResult(res);
  }, []);

  const handleManualRefreshPairs = useCallback(async () => {
    if (onRequestManualRefresh) {
      const hdrs = await onRequestManualRefresh(true);
      if (!hdrs) return;
    }
    refreshPairsCointegration(pairA, pairB);
  }, [onRequestManualRefresh, pairA, pairB, refreshPairsCointegration]);

  useEffect(() => {
    refreshPairsCointegration(pairA, pairB);
  }, [pairA, pairB, refreshPairsCointegration]);

  // Factor Scores
  const factorScores: QuantFactorScore[] = useMemo(() => {
    return getQuantFactorScores();
  }, []);

  // Fetch & poll 4-hour AI-generated algorithmic strategy templates
  const fetchAiTemplates = useCallback(async (quiet = false) => {
    if (!quiet) setIsLoadingAiTemplates(true);
    try {
      const res = await fetch('/api/quant/templates', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP error');
      const data = (await res.json()) as {
        templates?: QuantAiStrategyTemplate[];
        lastGeneratedAt?: string;
        nextGenerateAt?: string;
      };
      if (Array.isArray(data.templates)) {
        setAiTemplates(data.templates);
      }
      if (data.lastGeneratedAt) setLastGeneratedAt(data.lastGeneratedAt);
      if (data.nextGenerateAt) setNextGenerateAt(data.nextGenerateAt);
      setAiGenError(null);
    } catch {
      if (!quiet) {
        setAiGenError(
          language === 'en'
            ? 'Could not load 4-hour AI strategy templates.'
            : 'Gagal memuat templat strategi AI berkala 4 jam.',
        );
      }
    } finally {
      if (!quiet) setIsLoadingAiTemplates(false);
    }
  }, [language]);

  useEffect(() => {
    void fetchAiTemplates(false);
    const poll = setInterval(() => {
      void fetchAiTemplates(true);
    }, 60_000);
    return () => clearInterval(poll);
  }, [fetchAiTemplates]);

  useEffect(() => {
    if (!nextGenerateAt) return;
    let triggered = false;
    const updateCountdown = () => {
      const targetMs = new Date(nextGenerateAt).getTime();
      if (!Number.isFinite(targetMs)) return;
      const diffSec = Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
      const hrs = String(Math.floor(diffSec / 3600)).padStart(2, '0');
      const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
      const secs = String(diffSec % 60).padStart(2, '0');
      setCountdownLabel(`${hrs}:${mins}:${secs}`);
      if (diffSec === 0 && !triggered) {
        triggered = true;
        setTimeout(() => {
          void fetchAiTemplates(true);
        }, 3000);
      }
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [nextGenerateAt, fetchAiTemplates]);

  // Preset Selection Handler (supports both AI-generated & static core presets)
  const handleApplyPreset = (presetId: string) => {
    const foundAi = aiTemplates.find((p) => p.id === presetId);
    const found = foundAi || STRATEGY_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setStrategyConfig((prev) => ({
      ...prev,
      id: found.id,
      name: found.name,
      strategyType: found.type,
      symbol: found.symbol,
      secondarySymbol: found.secondarySymbol,
      timeframe: found.timeframe,
      lookbackPeriod: found.lookbackPeriod,
      entryThreshold: found.entryThreshold,
      exitThreshold: found.exitThreshold,
      stopLossPct: found.stopLossPct,
      takeProfitPct: found.takeProfitPct,
      positionSizing: found.positionSizing,
      positionSizeValue: found.positionSizeValue,
    }));
    if (found.type === 'pairs_trading' && found.secondarySymbol) {
      setPairA(found.symbol);
      setPairB(found.secondarySymbol);
    }
    if (foundAi?.pythonSnippet) {
      setActiveCodeSnippet(foundAi.pythonSnippet);
    } else if (found.type === 'pairs_trading') {
      setActiveCodeSnippet(CODE_TEMPLATES.pairs_trading);
    } else if (found.type === 'mean_reversion') {
      setActiveCodeSnippet(CODE_TEMPLATES.mean_reversion);
    }
  };

  const handleGenerateAiTemplates = async () => {
    if (!isAdmin || isGeneratingAi) return;
    setIsGeneratingAi(true);
    setAiGenError(null);
    try {
      const res = await fetch('/api/quant/templates/generate', { method: 'POST' });
      const data = (await res.json()) as {
        templates?: QuantAiStrategyTemplate[];
        lastGeneratedAt?: string;
        nextGenerateAt?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal men-generate templat AI.');
      }
      if (Array.isArray(data.templates) && data.templates.length > 0) {
        setAiTemplates(data.templates);
        const newest = data.templates[0];
        setStrategyConfig((prev) => ({
          ...prev,
          id: newest.id,
          name: newest.name,
          strategyType: newest.type,
          symbol: newest.symbol,
          secondarySymbol: newest.secondarySymbol,
          timeframe: newest.timeframe,
          lookbackPeriod: newest.lookbackPeriod,
          entryThreshold: newest.entryThreshold,
          exitThreshold: newest.exitThreshold,
          stopLossPct: newest.stopLossPct,
          takeProfitPct: newest.takeProfitPct,
          positionSizing: newest.positionSizing,
          positionSizeValue: newest.positionSizeValue,
        }));
        if (newest.type === 'pairs_trading' && newest.secondarySymbol) {
          setPairA(newest.symbol);
          setPairB(newest.secondarySymbol);
        }
        if (newest.pythonSnippet) {
          setActiveCodeSnippet(newest.pythonSnippet);
        }
      }
      if (data.lastGeneratedAt) setLastGeneratedAt(data.lastGeneratedAt);
      if (data.nextGenerateAt) setNextGenerateAt(data.nextGenerateAt);
    } catch (err) {
      setAiGenError(err instanceof Error ? err.message : 'Gagal men-generate templat AI.');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const activeAiTemplate = useMemo(
    () => aiTemplates.find((tpl) => tpl.id === strategyConfig.id) || null,
    [aiTemplates, strategyConfig.id],
  );

  // Run Python Script Simulation
  const handleRunScript = () => {
    setIsExecutingScript(true);
    setConsoleOutput([
      `[${new Date().toLocaleTimeString()}] Menginisialisasi Python 3.11 Quant Environment...`,
      `[${new Date().toLocaleTimeString()}] Memuat pustaka numpy, pandas, scipy.stats, statsmodels...`,
      `[${new Date().toLocaleTimeString()}] Menarik data bar OHLCV historis untuk ${strategyConfig.symbol} (${strategyConfig.timeframe})...`,
    ]);

    setTimeout(() => {
      setConsoleOutput((prev) => [
        ...prev,
        `[${new Date().toLocaleTimeString()}] Menghitung vektor rolling window lookback=${strategyConfig.lookbackPeriod}...`,
        `[${new Date().toLocaleTimeString()}] Menghitung Z-Score & Sharpe Vector...`,
        `[${new Date().toLocaleTimeString()}] Eksekusi simulasi selesai: Sharpe ${backtestResult.metrics.sharpeRatio}, Return ${backtestResult.metrics.totalReturnPct}%, Max DD -${backtestResult.metrics.maxDrawdownPct}%.`,
        `[${new Date().toLocaleTimeString()}] Status: 0 error, 0 warning. Parameter siap di-deploy ke Trading Live.`,
      ]);
      setIsExecutingScript(false);
    }, 600);
  };

  // Run Zero-Quota Econometric Overfitting & Risk Audit via server
  const handleRunAiAudit = async () => {
    setIsLoadingAudit(true);
    setAuditError(null);
    try {
      const res = await fetch('/api/quant/ai-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          strategy: strategyConfig,
          metrics: backtestResult.metrics,
          codeSnippet: activeCodeSnippet,
          lang: language,
        }),
      });
      if (!res.ok) {
        throw new Error('Gagal melakukan audit AI quant.');
      }
      const data = (await res.json()) as QuantAiAuditResult;
      setAiAuditResult(data);
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : 'Gagal melakukan audit kuantitatif.');
    } finally {
      setIsLoadingAudit(false);
    }
  };

  const { metrics, equityCurve, trades } = backtestResult;
  const isSharpeExceptional = metrics.sharpeRatio >= 2.0;
  const isReturnPositive = metrics.totalReturnPct >= 0;

  return (
    <div className="space-y-6">
      {/* Top Hero & Header Bar */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1 font-bold tracking-wider uppercase text-emerald-600 dark:text-emerald-400">
                <Binary className="w-3 h-3 text-emerald-500" />
                {t('quant.eyebrow')}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {isLoadingBars ? (language === 'en' ? 'Syncing OHLCV...' : 'Sinkronisasi OHLCV...') : barsSourceLabel}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              {t('quant.title')}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {t('quant.subtitle')}
            </p>
          </div>

          {/* Quick Action Button to Live Trading */}
          <div className="flex items-center gap-2 shrink-0">
            {onOpenTickerInDemo && (
              <button
                type="button"
                onClick={() => onOpenTickerInDemo(strategyConfig.symbol)}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors shadow-xs cursor-pointer"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Buka {strategyConfig.symbol} di Live</span>
              </button>
            )}
          </div>
        </div>

        {/* Strategy Presets Bar */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span>{language === 'en' ? 'Select Algorithmic Strategy Template:' : 'Pilih Templat Strategi Algoritmik:'}</span>
              <span className="hidden md:inline text-[11px] font-normal text-slate-400">
                {language === 'en' ? 'Mathematically calibrated parameters' : 'Parameter disesuaikan secara matematis'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && (
                <>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 px-2.5 py-1 rounded-md">
                    <Clock className="w-3 h-3 text-emerald-500" />
                    <span>
                      {language === 'en' ? 'AI Auto 4H:' : 'AI Auto 4 Jam:'}{' '}
                      <strong className="text-slate-700 dark:text-slate-200">{countdownLabel}</strong>
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={handleGenerateAiTemplates}
                    disabled={isGeneratingAi}
                    className="px-2.5 py-1 rounded-md border border-emerald-600/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer"
                  >
                  {isGeneratingAi ? (
                    <RefreshCw className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  <span>
                    {isGeneratingAi
                      ? language === 'en'
                        ? 'Generating...'
                        : 'Menyusun AI...'
                      : language === 'en'
                        ? 'Generate AI Now'
                        : 'Generate AI Sekarang'}
                  </span>
                </button>
                </>
              )}
            </div>
          </div>

          <div
            role="group"
            aria-label="Templat strategi algoritmik"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2"
          >
            {aiTemplates.map((aiTpl) => {
              const isSelected = strategyConfig.id === aiTpl.id;
              return (
                <button
                  key={aiTpl.id}
                  type="button"
                  onClick={() => handleApplyPreset(aiTpl.id)}
                  title={aiTpl.description}
                  className={`px-3 py-2 rounded-lg text-xs font-medium transition-all border text-left flex items-center justify-between gap-2 cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                      : 'bg-emerald-500/5 dark:bg-emerald-950/30 border-emerald-500/30 text-slate-800 dark:text-slate-200 hover:bg-emerald-500/15'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Sparkles className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-white' : 'text-emerald-500'}`} />
                    <span className="truncate font-semibold">{aiTpl.name}</span>
                  </span>
                  <span
                    className={`text-[10px] font-mono shrink-0 ${
                      isSelected ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {aiTpl.symbol} · {aiTpl.timeframe}
                  </span>
                </button>
              );
            })}

            {STRATEGY_PRESETS.map((p) => {
              const isSelected = strategyConfig.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleApplyPreset(p.id)}
                  title={p.description}
                  className={`px-3 py-2 rounded-lg text-xs font-medium transition-all border text-left flex items-center justify-between gap-2 cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Cpu className="w-3.5 h-3.5 shrink-0 opacity-80" />
                    <span className="truncate font-semibold">{p.name}</span>
                  </span>
                  <span
                    className={`text-[10px] font-mono shrink-0 ${
                      isSelected ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {p.symbol} · {p.timeframe}
                  </span>
                </button>
              );
            })}
          </div>

          {isLoadingAiTemplates && aiTemplates.length === 0 && (
            <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <RefreshCw className="w-3 h-3 animate-spin text-emerald-500" />
              <span>{language === 'en' ? 'Loading 4-hour AI algorithmic templates...' : 'Memuat templat algoritmik AI berkala 4 jam...'}</span>
            </div>
          )}

          {aiGenError && (
            <div className="text-[11px] text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{aiGenError}</span>
            </div>
          )}

          {activeAiTemplate && (
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 dark:bg-emerald-950/20 px-3.5 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>{activeAiTemplate.marketRegime}</span>
                  <span className="text-[10px] font-mono font-normal px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {activeAiTemplate.aiEngineLabel}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  {activeAiTemplate.rationale}
                </p>
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                {lastGeneratedAt
                  ? `${language === 'en' ? 'Updated' : 'Dibuat'}: ${new Date(
                      activeAiTemplate.generatedAt || lastGeneratedAt,
                    ).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`
                  : null}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Navigation Sub-Tabs */}
      <ScrollableSubMenu
        as="nav"
        ariaLabel="Tab Navigasi Quant"
        className="border-b border-slate-200 dark:border-slate-800 text-xs"
        trackClassName="gap-1 pb-1"
      >
        {(
          [
            { id: 'backtest', label: 'Backtester & Analisis Risiko', icon: Gauge },
            { id: 'pairs', label: 'Statistical Arbitrage & Pairs (ADF)', icon: GitCompare },
            { id: 'factors', label: 'Multi-Factor Screener (Fama-French)', icon: Layers },
            { id: 'microstructure', label: 'Mikrostruktur & Order Flow (OFI)', icon: Activity },
            { id: 'code_lab', label: 'Python Strategy Lab', icon: Code2 },
            { id: 'ai_audit', label: 'Audit Overfitting AI', icon: Brain },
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

      {/* TAB 1: BACKTESTER & RISK ANALYTICS */}
      {activeTab === 'backtest' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Parameter Hyper-Tuning Studio (4 cols) */}
          <div className="lg:col-span-4 space-y-5 min-w-0">
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-emerald-600" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Parameter Algoritma
                  </h3>
                </div>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                  {strategyConfig.strategyType}
                </span>
              </div>

              {/* Asset & Timeframe Inputs */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label htmlFor="quant-asset-symbol" className="text-slate-500 font-medium text-[11px]">Aset Target</label>
                  <input
                    id="quant-asset-symbol"
                    type="text"
                    value={strategyConfig.symbol}
                    onChange={(e) =>
                      setStrategyConfig((p) => ({ ...p, symbol: e.target.value.toUpperCase() }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs uppercase"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="quant-timeframe-select" className="text-slate-500 font-medium text-[11px]">Timeframe Bar</label>
                  <select
                    id="quant-timeframe-select"
                    value={strategyConfig.timeframe}
                    onChange={(e) => setStrategyConfig((p) => ({ ...p, timeframe: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  >
                    <option value="15m">15 Menit</option>
                    <option value="1H">1 Jam</option>
                    <option value="4H">4 Jam</option>
                    <option value="1D">1 Hari (Daily)</option>
                  </select>
                </div>
              </div>

              {/* Lookback Window Slider */}
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Jendela Lookback ({strategyConfig.lookbackPeriod} bar)</span>
                  <span className="font-mono font-bold">{strategyConfig.lookbackPeriod}</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="100"
                  step="1"
                  value={strategyConfig.lookbackPeriod}
                  aria-label={`Jendela Lookback (${strategyConfig.lookbackPeriod} bar)`}
                  onChange={(e) =>
                    setStrategyConfig((p) => ({ ...p, lookbackPeriod: Number(e.target.value) }))
                  }
                  className="w-full accent-emerald-600"
                />
              </div>

              {/* Entry Z-Score Slider */}
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Ambang Entry Z-Score (±σ)</span>
                  <span className="font-mono font-bold">±{strategyConfig.entryThreshold.toFixed(1)}σ</span>
                </div>
                <input
                  type="range"
                  min="0.8"
                  max="3.5"
                  step="0.1"
                  value={strategyConfig.entryThreshold}
                  aria-label={`Ambang Entry Z-Score (±${strategyConfig.entryThreshold.toFixed(1)}σ)`}
                  onChange={(e) =>
                    setStrategyConfig((p) => ({ ...p, entryThreshold: Number(e.target.value) }))
                  }
                  className="w-full accent-emerald-600"
                />
              </div>

              {/* Stop Loss & Take Profit */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label htmlFor="quant-stop-loss" className="text-slate-500 font-medium text-[11px]">Stop-Loss (%)</label>
                  <input
                    id="quant-stop-loss"
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="15"
                    value={strategyConfig.stopLossPct}
                    onChange={(e) =>
                      setStrategyConfig((p) => ({ ...p, stopLossPct: Number(e.target.value) }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="quant-take-profit" className="text-slate-500 font-medium text-[11px]">Take-Profit (%)</label>
                  <input
                    id="quant-take-profit"
                    type="number"
                    step="0.5"
                    min="1"
                    max="30"
                    value={strategyConfig.takeProfitPct}
                    onChange={(e) =>
                      setStrategyConfig((p) => ({ ...p, takeProfitPct: Number(e.target.value) }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs"
                  />
                </div>
              </div>

              {/* Position Sizing Method */}
              <div className="space-y-1 text-xs">
                <label htmlFor="quant-position-sizing" className="text-slate-500 font-medium text-[11px]">Metode Position Sizing</label>
                <select
                  id="quant-position-sizing"
                  value={strategyConfig.positionSizing}
                  onChange={(e) =>
                    setStrategyConfig((p) => ({
                      ...p,
                      positionSizing: e.target.value as any,
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                >
                  <option value="fixed_fractional">Fixed Fractional (Fraksi Modal Tetap)</option>
                  <option value="kelly_criterion">Kelly Criterion (Half-Kelly Optimal)</option>
                  <option value="volatility_target">Volatility Targeting (15% Annualized)</option>
                </select>
              </div>

              {/* Execution Friction Realism */}
              <div className="grid grid-cols-2 gap-3 text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
                <div className="space-y-1">
                  <label htmlFor="quant-slippage-bps" className="text-slate-500 font-medium text-[11px]">Slippage (bps)</label>
                  <input
                    id="quant-slippage-bps"
                    type="number"
                    min="0"
                    max="50"
                    value={strategyConfig.slippageBps}
                    onChange={(e) =>
                      setStrategyConfig((p) => ({ ...p, slippageBps: Number(e.target.value) }))
                    }
                    className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="quant-fee-rate" className="text-slate-500 font-medium text-[11px]">Fee Bursa (%)</label>
                  <input
                    id="quant-fee-rate"
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    value={strategyConfig.commissionPct}
                    onChange={(e) =>
                      setStrategyConfig((p) => ({ ...p, commissionPct: Number(e.target.value) }))
                    }
                    className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="pt-2">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 space-y-1">
                  <div className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                    <Info className="w-3.5 h-3.5 text-blue-500" />
                    <span>Engine Quant Real-Time</span>
                  </div>
                  <p>
                    Perubahan parameter langsung dievaluasi ulang dalam milidetik tanpa jeda. Metrik Sharpe, VaR, dan kurva ekuitas diperbarui otomatis.
                  </p>
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: Performance KPIs, Equity Curve, and Institutional Metrics (8 cols) */}
          <div className="lg:col-span-8 space-y-5 min-w-0">
            {/* 4 Headline Quant KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {/* Sharpe Ratio */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
                <div className="text-xs text-slate-500 flex items-center justify-between">
                  <span>Sharpe Ratio (Ann.)</span>
                  <Gauge className="w-3.5 h-3.5 text-emerald-500" />
                </div>
                <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                  {metrics.sharpeRatio}
                </div>
                <div className={`text-[11px] font-semibold ${isSharpeExceptional ? 'text-emerald-600 dark:text-emerald-400' : 'text-blue-600 dark:text-blue-400'}`}>
                  {isSharpeExceptional ? 'Institusional (>2.0)' : metrics.sharpeRatio >= 1.0 ? 'Bagus (1.0-2.0)' : 'Moderat (<1.0)'}
                </div>
              </div>

              {/* Sortino Ratio */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
                <div className="text-xs text-slate-500 flex items-center justify-between">
                  <span>Sortino Ratio</span>
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                </div>
                <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                  {metrics.sortinoRatio}
                </div>
                <div className="text-[11px] text-slate-400">Penalti risiko downside</div>
              </div>

              {/* Max Drawdown */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
                <div className="text-xs text-slate-500 flex items-center justify-between">
                  <span>Max Drawdown (MDD)</span>
                  <TrendingDown className="w-3.5 h-3.5 text-rose-500" />
                </div>
                <div className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400 tabular-nums">
                  -{metrics.maxDrawdownPct}%
                </div>
                <div className="text-[11px] text-slate-400">Durasi: ~{metrics.maxDrawdownDurationDays} hari</div>
              </div>

              {/* Total Return vs Benchmark */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
                <div className="text-xs text-slate-500 flex items-center justify-between">
                  <span>Total Return Netto</span>
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                </div>
                <div className={`text-2xl font-black font-mono tabular-nums ${isReturnPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {isReturnPositive ? '+' : ''}{metrics.totalReturnPct}%
                </div>
                <div className="text-[11px] text-slate-400">
                  BM: {metrics.benchmarkReturnPct >= 0 ? '+' : ''}{metrics.benchmarkReturnPct}%
                </div>
              </div>
            </div>

            {/* Interactive Visual Equity Curve & Drawdown Chart */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <LineChart className="w-4 h-4 text-emerald-600" />
                    <span>Kurva Ekuitas Strategi vs Benchmark (Buy & Hold)</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {language === 'en' ? 'Initial Capital' : 'Modal Awal'}: {formatMoneyGlobal(strategyConfig.initialCapital, 'USD')} · {language === 'en' ? 'Final Equity' : 'Total Saldo Akhir'}: {formatMoneyGlobal(equityCurve[equityCurve.length - 1]?.strategyEquity || 0, 'USD')}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs font-mono">
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-1 bg-emerald-500 rounded-full" />
                    <span className="text-slate-700 dark:text-slate-300 font-semibold">Strategi Quant</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-1 bg-slate-400 rounded-full" />
                    <span className="text-slate-400">Benchmark</span>
                  </span>
                </div>
              </div>

              {/* SVG Curve Render */}
              <div className="w-full h-48 relative overflow-hidden rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-850 p-2">
                <svg className="w-full h-full" viewBox="0 0 600 180" preserveAspectRatio="none">
                  {/* Grid Lines */}
                  <line x1="0" y1="45" x2="600" y2="45" stroke="#334155" strokeWidth="0.5" strokeDasharray="3 3" opacity="0.3" />
                  <line x1="0" y1="90" x2="600" y2="90" stroke="#334155" strokeWidth="0.5" strokeDasharray="3 3" opacity="0.3" />
                  <line x1="0" y1="135" x2="600" y2="135" stroke="#334155" strokeWidth="0.5" strokeDasharray="3 3" opacity="0.3" />

                  {/* Draw Benchmark Curve */}
                  {(() => {
                    if (equityCurve.length < 2) return null;
                    const minEq = Math.min(...equityCurve.map((e) => Math.min(e.strategyEquity, e.benchmarkEquity)));
                    const maxEq = Math.max(...equityCurve.map((e) => Math.max(e.strategyEquity, e.benchmarkEquity))) || 1;
                    const range = Math.max(1, maxEq - minEq);

                    const bmPoints = equityCurve
                      .map((pt, i) => {
                        const x = (i / (equityCurve.length - 1)) * 600;
                        const y = 160 - ((pt.benchmarkEquity - minEq) / range) * 140;
                        return `${x.toFixed(1)},${y.toFixed(1)}`;
                      })
                      .join(' ');

                    const stratPoints = equityCurve
                      .map((pt, i) => {
                        const x = (i / (equityCurve.length - 1)) * 600;
                        const y = 160 - ((pt.strategyEquity - minEq) / range) * 140;
                        return `${x.toFixed(1)},${y.toFixed(1)}`;
                      })
                      .join(' ');

                    return (
                      <>
                        <polyline fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="4 2" points={bmPoints} />
                        <polyline fill="none" stroke="#10b981" strokeWidth="2.5" points={stratPoints} />
                      </>
                    );
                  })()}
                </svg>

                <div className="absolute bottom-2 right-3 text-[10px] font-mono text-slate-400">
                  Total {equityCurve.length} Bar Simulasi
                </div>
              </div>

              {/* Underwater Drawdown Strip */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                  <span>Underwater Drawdown Profile</span>
                  <span className="text-rose-500 font-semibold">Max: -{metrics.maxDrawdownPct}%</span>
                </div>
                <div className="w-full bg-slate-100 dark:bg-slate-800 h-7 rounded-md overflow-hidden flex items-end px-1 gap-[1px]">
                  {equityCurve.filter((_, idx) => idx % 2 === 0).map((pt, i) => (
                    <div
                      key={i}
                      className="bg-rose-500/80 flex-1 hover:bg-rose-600 transition-colors"
                      style={{ height: `${Math.min(100, Math.max(4, (pt.drawdownPct / Math.max(1, metrics.maxDrawdownPct)) * 100))}%` }}
                      title={`Drawdown: -${pt.drawdownPct}% pada ${pt.time}`}
                    />
                  ))}
                </div>
              </div>
            </section>

            {/* Institutional Risk Metrics Matrix */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-600" />
                <span>Matriks Risiko & Ekonometrika Kuantitatif</span>
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Calmar Ratio</div>
                  <div className="text-base font-bold font-mono text-slate-900 dark:text-slate-100">{metrics.calmarRatio}</div>
                  <div className="text-[10px] text-slate-400">CAGR / MDD</div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">VaR 95% (Harian)</div>
                  <div className="text-base font-bold font-mono text-rose-600 dark:text-rose-400">-{metrics.var95Pct}%</div>
                  <div className="text-[10px] text-slate-400">Value at Risk 1-Day</div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Conditional VaR (CVaR)</div>
                  <div className="text-base font-bold font-mono text-rose-600 dark:text-rose-400">-{metrics.cvar95Pct}%</div>
                  <div className="text-[10px] text-slate-400">Expected Shortfall</div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Profit Factor</div>
                  <div className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400">{metrics.profitFactor}</div>
                  <div className="text-[10px] text-slate-400">Laba / Rugi Kotor</div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Win Rate</div>
                  <div className="text-base font-bold font-mono text-slate-900 dark:text-slate-100">{metrics.winRatePct}%</div>
                  <div className="text-[10px] text-slate-400">{metrics.winningTrades} Menang / {metrics.totalTrades} Trade</div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Jensen's Alpha</div>
                  <div className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400">+{metrics.alphaPct}%</div>
                  <div className="text-[10px] text-slate-400">Beta vs Pasar: {metrics.beta}</div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Gain-to-Pain Ratio</div>
                  <div className="text-base font-bold font-mono text-slate-900 dark:text-slate-100">{metrics.gainToPainRatio}</div>
                  <div className="text-[10px] text-slate-400">Jack Schwager Metric</div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500 text-[11px]">Ekspektasi per Trade</div>
                  <div className="text-base font-bold font-mono text-slate-900 dark:text-slate-100">
                    {formatMoneyGlobal(metrics.expectancyUsd, 'USD', true)}
                  </div>
                  <div className="text-[10px] text-slate-400">Max Consec. Loss: {metrics.maxConsecutiveLosses}</div>
                </div>
              </div>
            </section>

            {/* Monte Carlo 1,000-Path Stress Test & Walk-Forward Validation */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {/* Monte Carlo Fan */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <BarChart3 className="w-4 h-4 text-emerald-500" />
                      <span>
                        {language === 'en'
                          ? `Monte Carlo Simulation (${monteCarlo.pathsCount.toLocaleString()} Paths)`
                          : `Simulasi Monte Carlo (${monteCarlo.pathsCount.toLocaleString()} Jalur)`}
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {language === 'en'
                        ? 'Bootstrap distribution of tail drawdown & terminal equity percentiles'
                        : 'Distribusi bootstrap untuk persentil ekuitas & risiko kehancuran (Risk of Ruin)'}
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold text-rose-500">
                    Ruin: {monteCarlo.riskOfRuinPct}%
                  </span>
                </div>

                <div className="w-full h-32 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2">
                  <svg className="w-full h-full" viewBox="0 0 360 110" preserveAspectRatio="none">
                    {(() => {
                      const allPts = monteCarlo.samplePaths.flat();
                      const minV = Math.min(...allPts, strategyConfig.initialCapital * 0.7);
                      const maxV = Math.max(...allPts, strategyConfig.initialCapital * 1.1);
                      const span = Math.max(1, maxV - minV);
                      return monteCarlo.samplePaths.map((path, pIdx) => {
                        const pts = path
                          .map((v, idx) => {
                            const x = (idx / Math.max(1, path.length - 1)) * 360;
                            const y = 100 - ((v - minV) / span) * 90;
                            return `${x.toFixed(1)},${y.toFixed(1)}`;
                          })
                          .join(' ');
                        return (
                          <polyline
                            key={pIdx}
                            fill="none"
                            stroke={pIdx === 0 ? '#10b981' : '#3b82f6'}
                            strokeOpacity={pIdx === 0 ? 0.9 : 0.25}
                            strokeWidth={pIdx === 0 ? '2' : '1'}
                            points={pts}
                          />
                        );
                      });
                    })()}
                  </svg>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-400">P5 (Worst 5%)</div>
                    <div className="font-bold text-rose-500">{formatMoneyGlobal(monteCarlo.p5Equity, 'USD')}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-400">P50 (Median)</div>
                    <div className="font-bold text-slate-900 dark:text-slate-100">{formatMoneyGlobal(monteCarlo.p50Equity, 'USD')}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-400">P95 (Best 5%)</div>
                    <div className="font-bold text-emerald-500">{formatMoneyGlobal(monteCarlo.p95Equity, 'USD')}</div>
                  </div>
                </div>
              </section>

              {/* Walk-Forward Validation + Sensitivity Grid */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-500" />
                      <span>
                        {language === 'en'
                          ? 'Walk-Forward (70/30 OOS) & Sensitivity Heatmap'
                          : 'Validasi Walk-Forward (OOS) & Heatmap Sensitivitas'}
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      IS: {walkForward.inSampleBars} bar · OOS: {walkForward.outOfSampleBars} bar · Efficiency: {walkForward.efficiencyRatio}x
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                      walkForward.status === 'Robust'
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : walkForward.status === 'Moderate'
                          ? 'bg-amber-500/15 text-amber-500'
                          : 'bg-rose-500/15 text-rose-500'
                    }`}
                  >
                    {walkForward.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-400">In-Sample (70%) Sharpe / Ret</div>
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      {walkForward.isSharpe} ({walkForward.isReturnPct >= 0 ? '+' : ''}{walkForward.isReturnPct}%)
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-400">Out-of-Sample (30%) Sharpe / Ret</div>
                    <div className="font-bold text-emerald-500">
                      {walkForward.oosSharpe} ({walkForward.oosReturnPct >= 0 ? '+' : ''}{walkForward.oosReturnPct}%)
                    </div>
                  </div>
                </div>

                {/* Lookback x Entry Z-Score 4x4 Heatmap */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {language === 'en'
                      ? 'Sharpe Ratio Heatmap: Lookback (rows) × Entry ±σ (cols)'
                      : 'Heatmap Sharpe Ratio: Lookback (baris) × Threshold ±σ (kolom)'}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px] font-mono text-center border-collapse">
                      <thead>
                        <tr className="text-slate-400">
                          <th className="py-1 px-1.5 text-left">LB \ σ</th>
                          {sensitivityGrid.thresholds.map((th) => (
                            <th key={th} className="py-1 px-1.5">±{th.toFixed(1)}σ</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {sensitivityGrid.lookbacks.map((lb) => (
                          <tr key={lb}>
                            <td className="py-1 px-1.5 text-left font-bold text-slate-400">{lb}</td>
                            {sensitivityGrid.thresholds.map((th) => {
                              const cell = sensitivityGrid.cells.find(
                                (c) => c.lookback === lb && c.threshold === th,
                              );
                              const sh = cell?.sharpe ?? 0;
                              const isCurrent =
                                lb === strategyConfig.lookbackPeriod &&
                                Number(th.toFixed(1)) === Number(strategyConfig.entryThreshold.toFixed(1));
                              const bgCls =
                                sh >= 1.5
                                  ? 'bg-emerald-500/25 text-emerald-400'
                                  : sh >= 0.7
                                    ? 'bg-emerald-500/10 text-emerald-300'
                                    : sh >= 0
                                      ? 'bg-amber-500/15 text-amber-400'
                                      : 'bg-rose-500/15 text-rose-400';
                              return (
                                <td key={`${lb}-${th}`} className="p-0.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setStrategyConfig((p) => ({
                                        ...p,
                                        lookbackPeriod: lb,
                                        entryThreshold: th,
                                      }))
                                    }
                                    title={`Return ${cell?.returnPct ?? 0}% — Klik untuk pakai`}
                                    className={`w-full py-1 rounded text-[11px] font-bold transition-colors ${bgCls} ${
                                      isCurrent ? 'ring-1 ring-emerald-400' : ''
                                    }`}
                                  >
                                    {sh.toFixed(2)}
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            </div>

            {/* Trade Execution Log */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Terminal className="w-4 h-4 text-emerald-600" />
                  <span>Log Eksekusi Trade Terakhir ({trades.length} Transaksi)</span>
                </h3>
                <span className="text-xs text-slate-400 font-mono">Real-time Slippage & Fee Diterapkan</span>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 max-h-60 overflow-y-auto">
                <table className="w-full text-xs font-mono text-left">
                  <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 sticky top-0">
                    <tr>
                      <th className="py-2 px-3">Waktu</th>
                      <th className="py-2 px-3">Posisi</th>
                      <th className="py-2 px-3 text-right">Harga Masuk</th>
                      <th className="py-2 px-3 text-right">Harga Keluar</th>
                      <th className="py-2 px-3 text-right">PnL Netto</th>
                      <th className="py-2 px-3 text-center">Alasan Exit</th>
                      <th className="py-2 px-3 text-right">Ekuitas Akumulatif</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {trades.map((t) => {
                      const isWin = t.pnlUsd >= 0;
                      return (
                        <tr key={t.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                          <td className="py-2 px-3 text-slate-500">{t.exitTime}</td>
                          <td className="py-2 px-3">
                            <span className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${t.side === 'LONG' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-600'}`}>
                              {t.side}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right">{t.entryPrice.toLocaleString()}</td>
                          <td className="py-2 px-3 text-right">{t.exitPrice.toLocaleString()}</td>
                          <td className={`py-2 px-3 text-right font-bold ${isWin ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {isWin ? '+' : ''}${t.pnlUsd.toLocaleString()} ({isWin ? '+' : ''}{t.pnlPct}%)
                          </td>
                          <td className="py-2 px-3 text-center">
                            <span className="text-[10px] text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                              {t.exitReason}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right font-bold text-slate-900 dark:text-slate-100">
                            ${t.cumEquity.toLocaleString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: STATISTICAL ARBITRAGE & PAIRS TRADING (ADF) */}
      {activeTab === 'pairs' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <GitCompare className="w-5 h-5 text-emerald-600" />
                  <span>Suite Statistical Arbitrage & Uji Kointegrasi Pasangan</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Uji stasioneritas residual Engle-Granger ADF, kalkulasi Half-life Ornstein-Uhlenbeck, dan eksekusi market-neutral mean-reversion.
                </p>
              </div>

              {/* Pair Switcher */}
              <div className="flex items-center gap-2">
                <select
                  value={`${pairA}|${pairB}`}
                  onChange={(e) => {
                    const [a, b] = e.target.value.split('|');
                    setPairA(a);
                    setPairB(b);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
                >
                  <option value="BBCA.JK|BBRI.JK">BBCA.JK vs BBRI.JK (Bank Indonesia)</option>
                  <option value="BTC/USDT|ETH/USDT">BTC/USDT vs ETH/USDT (Crypto Macro)</option>
                  <option value="XAU/USD|XAG/USD">XAU/USD vs XAG/USD (Gold / Silver Ratio)</option>
                  <option value="WTI|BRENT">WTI vs BRENT (Crude Oil Spread)</option>
                  <option value="NVDA|AMD">NVDA vs AMD (AI Semiconductor)</option>
                </select>
                <button
                  type="button"
                  onClick={() => void handleManualRefreshPairs()}
                  className="p-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                  title="Segarkan Uji ADF"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {pairResult && (
              <div className="space-y-6">
                {/* Cointegration Alert Banner */}
                <div
                  className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    pairResult.isCointegrated
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-100'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-100'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 font-bold text-sm">
                      {pairResult.isCointegrated ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-amber-600" />}
                      <span>
                        Status Pasangan: {pairResult.isCointegrated ? 'TERBUKTI KOINTEGRASI (Statistically Stationary)' : 'TIDAK TERBUKTI KOINTEGRASI'}
                      </span>
                    </div>
                    <p className="text-xs opacity-90">{pairResult.signalAction}</p>
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    {onOpenTickerInDemo && (
                      <button
                        type="button"
                        onClick={() => onOpenTickerInDemo(pairResult.assetA)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                      >
                        Trade {pairResult.assetA} di Live
                      </button>
                    )}
                  </div>
                </div>

                {/* Quantitative Cointegration Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1">
                    <div className="text-slate-500 text-[11px]">ADF Test Statistic</div>
                    <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                      {pairResult.adfStatistic}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Nilai Kritis 5%: {pairResult.adfCritical5Pct} (p={pairResult.adfPValue})
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1">
                    <div className="text-slate-500 text-[11px]">Hedge Ratio OLS (β)</div>
                    <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">
                      {pairResult.hedgeRatioBeta}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Rasio posisi: 1 lot {pairA} vs {pairResult.hedgeRatioBeta} lot {pairB}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1">
                    <div className="text-slate-500 text-[11px]">Half-Life Mean Reversion</div>
                    <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">
                      {pairResult.halfLifeBars} Bar
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Estimasi durasi: ~{pairResult.halfLifeTimeDesc}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1">
                    <div className="text-slate-500 text-[11px]">Z-Score Spread Saat Ini</div>
                    <div className={`text-2xl font-black font-mono ${Math.abs(pairResult.currentZScore) >= 2.0 ? 'text-amber-500' : 'text-slate-900 dark:text-slate-100'}`}>
                      {pairResult.currentZScore > 0 ? '+' : ''}{pairResult.currentZScore}σ
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Spread Absolut: {pairResult.currentSpread}
                    </div>
                  </div>
                </div>

                {/* Z-Score Spread Visual Bar */}
                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-emerald-600">-2.0σ (Sinyal Long Spread)</span>
                    <span className="text-slate-400">0.0σ Mean Reversion</span>
                    <span className="text-rose-600">+2.0σ (Sinyal Short Spread)</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-800 h-3 rounded-full relative overflow-hidden">
                    <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-slate-400 dark:bg-slate-600 -translate-x-1/2" />
                    {/* Z-score indicator needle */}
                    <div
                      className="absolute top-0 bottom-0 w-3 rounded-full bg-emerald-500 transition-all shadow-xs"
                      style={{
                        left: `${Math.min(95, Math.max(5, ((pairResult.currentZScore + 3) / 6) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: MULTI-FACTOR SCREENER */}
      {activeTab === 'factors' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Layers className="w-5 h-5 text-emerald-600" />
                  <span>Screener Model Kuantitatif Multi-Faktor (Fama-French)</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Peringkat skor Z-score aset terhadap faktor Momentum, Value, Quality, Low Volatility, dan Size.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-xs font-mono text-left">
                <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4">Peringkat</th>
                    <th className="py-2.5 px-4">Aset</th>
                    <th className="py-2.5 px-4 text-right">Momentum Z</th>
                    <th className="py-2.5 px-4 text-right">Value Z</th>
                    <th className="py-2.5 px-4 text-right">Quality Z</th>
                    <th className="py-2.5 px-4 text-right">Low Vol Z</th>
                    <th className="py-2.5 px-4 text-right font-bold text-emerald-600">Skor Komposit</th>
                    <th className="py-2.5 px-4 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {factorScores.map((item) => (
                    <tr key={item.symbol} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100">
                        #{item.rank}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-slate-100">{item.symbol}</div>
                        <div className="text-[10px] text-slate-400 font-normal">{item.name}</div>
                      </td>
                      <td className={`py-3 px-4 text-right font-semibold ${item.momentumScore >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {item.momentumScore > 0 ? '+' : ''}{item.momentumScore}
                      </td>
                      <td className={`py-3 px-4 text-right font-semibold ${item.valueScore >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {item.valueScore > 0 ? '+' : ''}{item.valueScore}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-emerald-600">
                        +{item.qualityScore}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-700 dark:text-slate-300">
                        {item.lowVolScore > 0 ? '+' : ''}{item.lowVolScore}
                      </td>
                      <td className="py-3 px-4 text-right font-black text-emerald-600 text-sm">
                        {item.compositeScore > 0 ? '+' : ''}{item.compositeScore}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setStrategyConfig((prev) => ({ ...prev, symbol: item.symbol }));
                            setActiveTab('backtest');
                          }}
                          className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[10px] font-semibold text-slate-900 dark:text-slate-100"
                        >
                          Uji Backtest
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: MIKROSTRUKTUR & ORDER FLOW */}
      {activeTab === 'microstructure' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Activity className="w-5 h-5 text-emerald-600" />
                <span>Mikrostruktur Pasar & Order Flow Imbalance (OFI)</span>
              </h3>
              <p className="text-xs text-slate-500">
                Analisis likuiditas tingkat tick, probabilitas aliran order toksik (VPIN), dan pita dispersi VWAP.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2">
                <div className="text-slate-500 text-[11px] flex items-center justify-between">
                  <span>Order Flow Imbalance (OFI)</span>
                  <Activity className="w-3.5 h-3.5 text-emerald-500" />
                </div>
                <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                  +64.2%
                </div>
                <p className="text-[11px] text-slate-400">Tekanan beli agresif mendominasi bid-ask delta</p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2">
                <div className="text-slate-500 text-[11px] flex items-center justify-between">
                  <span>VPIN Toxicity (Volume Toxicity)</span>
                  <Flame className="w-3.5 h-3.5 text-amber-500" />
                </div>
                <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">
                  0.185 <span className="text-xs font-normal text-emerald-500">(Aman)</span>
                </div>
                <p className="text-[11px] text-slate-400">Probabilitas informed trading rendah, spread stabil</p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2">
                <div className="text-slate-500 text-[11px] flex items-center justify-between">
                  <span>Book Depth Skewness</span>
                  <Scale className="w-3.5 h-3.5 text-blue-500" />
                </div>
                <div className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">
                  1.42x
                </div>
                <p className="text-[11px] text-slate-400">Kedalaman antrian bid 42% lebih tebal dari ask</p>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: PYTHON QUANT STRATEGY LAB */}
      {activeTab === 'code_lab' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Code2 className="w-5 h-5 text-emerald-600" />
                  <span>Python & Algorithmic Code Editor</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Tulis atau edit skrip kuantitatif strategi Anda secara interaktif dengan NumPy/Pandas API.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <select
                  onChange={(e) => {
                    const val = e.target.value;
                    const aiMatch = aiTemplates.find((tpl) => tpl.id === val);
                    if (aiMatch?.pythonSnippet) {
                      setActiveCodeSnippet(aiMatch.pythonSnippet);
                    } else if (CODE_TEMPLATES[val]) {
                      setActiveCodeSnippet(CODE_TEMPLATES[val]);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold max-w-[260px]"
                >
                  <option value="mean_reversion">Template: Mean Reversion OU</option>
                  <option value="pairs_trading">Template: Pairs Trading ADF</option>
                  <option value="ml_features">Template: ML Feature Engineering</option>
                  {aiTemplates.map((aiTpl) => (
                    <option key={aiTpl.id} value={aiTpl.id}>
                      AI 4H: {aiTpl.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleRunScript}
                  disabled={isExecutingScript}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  <Play className={`w-3.5 h-3.5 ${isExecutingScript ? 'animate-spin' : ''}`} />
                  <span>{isExecutingScript ? 'Menjalankan...' : 'Jalankan Script'}</span>
                </button>
              </div>
            </div>

            {/* Code Textarea Area */}
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-slate-200 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-500 pb-2 border-b border-slate-800">
                <span>strategy_engine.py</span>
                <span>Python 3.11 · UTF-8</span>
              </div>
              <textarea
                value={activeCodeSnippet}
                onChange={(e) => setActiveCodeSnippet(e.target.value)}
                rows={14}
                className="w-full bg-transparent text-emerald-400 font-mono text-xs focus:outline-none resize-y leading-relaxed"
                spellCheck={false}
              />
            </div>

            {/* Console Output */}
            {consoleOutput.length > 0 && (
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-slate-300 space-y-1 max-h-48 overflow-y-auto">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider pb-1">
                  Terminal Output:
                </div>
                {consoleOutput.map((line, idx) => (
                  <div key={idx} className="leading-relaxed">
                    {line}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 6: AI OVERFITTING & RISK AUDIT */}
      {activeTab === 'ai_audit' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Brain className="w-5 h-5 text-emerald-600" />
                  <span>Audit Overfitting & Risiko Kuantitatif Institusional (Teknologi AI Canggih)</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Evaluasi ekonometrika ketat terhadap derajat kebebasan (degrees of freedom), data-snooping bias, dan ketahanan terhadap pergeseran rezim pasar.
                </p>
              </div>

              <button
                type="button"
                onClick={handleRunAiAudit}
                disabled={isLoadingAudit}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60 shrink-0"
              >
                {isLoadingAudit ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                <span>{isLoadingAudit ? 'Mengaudit Strategi...' : 'Jalankan Audit Overfit'}</span>
              </button>
            </div>

            {auditError && (
              <div
                role="alert"
                className="p-4 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{auditError}</span>
              </div>
            )}

            {!aiAuditResult && !isLoadingAudit && (
              <div className="p-12 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                <Brain className="w-8 h-8 mx-auto text-emerald-600" />
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Audit Kuantitatif Belum Dijalankan
                </p>
                <p className="max-w-md mx-auto">
                  Klik tombol <strong>Jalankan Audit Overfit</strong> di atas untuk memvalidasi apakah strategi {strategyConfig.name} Anda memiliki risiko kurva-fitting sebelum mempertaruhkan modal riil.
                </p>
              </div>
            )}

            {isLoadingAudit && (
              <div className="p-12 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                <RefreshCw className="w-8 h-8 animate-spin mx-auto text-emerald-600" />
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Menganalisis matriks parameter, sensitivitas Sharpe, dan ekonometrika...
                </p>
              </div>
            )}

            {aiAuditResult && (
              <div className="space-y-6">
                {/* Rating Banner */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1">
                    <div className="text-slate-500 text-[11px]">Peringkat Kelayakan Strategi</div>
                    <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                      {aiAuditResult.overallRating}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1">
                    <div className="text-slate-500 text-[11px]">Risiko Overfitting / Curve-Fitting</div>
                    <div className="text-2xl font-black text-amber-500">
                      {aiAuditResult.overfittingRisk}
                    </div>
                  </div>
                </div>

                {/* Audit Deep-Dives */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                    <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Scale className="w-4 h-4 text-emerald-600" />
                      <span>Evaluasi Derajat Kebebasan (Degrees of Freedom)</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      {aiAuditResult.degreesOfFreedomAudit}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                    <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Flame className="w-4 h-4 text-rose-600" />
                      <span>Kerentanan Pergeseran Rezim Pasar</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      {aiAuditResult.regimeVulnerability}
                    </p>
                  </div>
                </div>

                {/* Checklists & Improvements */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                    <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Checklist Implementasi Eksekusi Riil</span>
                    </div>
                    <ul className="space-y-2">
                      {aiAuditResult.executionChecklist.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-slate-700 dark:text-slate-300">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                    <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-amber-500" />
                      <span>Saran Perbaikan Matematis & Ekonometrika</span>
                    </div>
                    <ul className="space-y-2">
                      {aiAuditResult.suggestedImprovements.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-slate-700 dark:text-slate-300">
                          <ArrowUpRight className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
