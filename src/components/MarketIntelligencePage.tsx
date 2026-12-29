import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CandlestickChart,
  Flame,
  Landmark,
  Layers,
  RefreshCw,
  Search,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import type {
  AssetDetailType,
  CryptoDerivativeAsset,
  EtfBasketCategory,
  MarketIntelligencePayload,
} from '../types/marketIntelligence';
import { useWorkspaceSettings } from '../utils/i18n';
import { ScrollableSubMenu } from './ScrollableSubMenu';
import { AssetDetailView } from './AssetDetailView';

interface MarketIntelligencePageProps {
  onOpenTickerInDemo: (symbol: string) => void;
  isAdmin?: boolean;
  onRequestManualRefresh?: (isManual: boolean) => Promise<Record<string, string> | null>;
}

type IntelTab = 'crypto' | 'etf' | 'bonds' | 'cross';
type CryptoSortKey = 'openInterestUsd' | 'estLiq24hTotalUsd' | 'fundingRatePct' | 'longShortRatio' | 'change24hPct';

function formatCompactUsd(amountUsd: number): string {
  if (!Number.isFinite(amountUsd)) return '—';
  const abs = Math.abs(amountUsd);
  const sign = amountUsd < 0 ? '-' : '';
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
  return `${sign}$${abs.toFixed(0)}`;
}

const MiniSparkline: React.FC<{ values: number[]; positive: boolean }> = ({ values, positive }) => {
  if (!values || values.length < 2) return <span className="text-xs text-slate-500">—</span>;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1e-6, max - min);
  const w = 72;
  const h = 24;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - 2 - ((v - min) / span) * (h - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const stroke = positive ? '#10b981' : '#f43f5e';
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="inline-block shrink-0" aria-hidden="true">
      <polyline fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" points={pts} />
    </svg>
  );
};

const MARKET_INTEL_STORAGE_KEY = 'bullscope_market_intel_cache_v2';

function readCachedMarketIntel(): MarketIntelligencePayload | null {
  try {
    const raw = window.localStorage.getItem(MARKET_INTEL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MarketIntelligencePayload;
    if (parsed && Array.isArray(parsed.cryptoDerivatives) && parsed.cryptoDerivatives.length > 0) {
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

export const MarketIntelligencePage: React.FC<MarketIntelligencePageProps> = ({
  onOpenTickerInDemo,
  isAdmin = false,
  onRequestManualRefresh,
}) => {
  const { language, formatPriceGlobal, formatMoneyGlobal } = useWorkspaceSettings();
  const isEn = language === 'en';

  const [data, setData] = useState<MarketIntelligencePayload | null>(() => readCachedMarketIntel());
  const [isLoading, setIsLoading] = useState<boolean>(() => readCachedMarketIntel() === null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<IntelTab>('crypto');
  const [selectedCoinSymbol, setSelectedCoinSymbol] = useState<string>('BTCUSDT');
  const [cryptoSearch, setCryptoSearch] = useState<string>('');
  const [cryptoSector, setCryptoSector] = useState<string>('all');
  const [cryptoSort, setCryptoSort] = useState<CryptoSortKey>('openInterestUsd');
  const [showAllCrypto, setShowAllCrypto] = useState<boolean>(false);

  const [etfFilter, setEtfFilter] = useState<'all' | EtfBasketCategory>('all');
  const [etfSearch, setEtfSearch] = useState<string>('');
  const [showAllEtfs, setShowAllEtfs] = useState<boolean>(false);

  const [bondGroup, setBondGroup] = useState<string>('all');
  const [bondSearch, setBondSearch] = useState<string>('');
  const [sovereignRegion, setSovereignRegion] = useState<string>('all');
  const [sovereignSearch, setSovereignSearch] = useState<string>('');

  const [countdownLabel, setCountdownLabel] = useState<string>('—');
  const [selectedDetailAsset, setSelectedDetailAsset] = useState<{
    type: AssetDetailType;
    symbol: string;
  } | null>(null);

  const openAssetDetail = useCallback((type: AssetDetailType, symbol: string) => {
    setSelectedDetailAsset({ type, symbol: symbol.toUpperCase() });
  }, []);

  const loadData = useCallback(async (forceRefresh = false, isManual = false) => {
    let extraHeaders: Record<string, string> = {};
    if (isManual && onRequestManualRefresh) {
      const hdrs = await onRequestManualRefresh(true);
      if (!hdrs) return;
      extraHeaders = hdrs;
    }
    const hasExistingData = Boolean(readCachedMarketIntel());
    if (forceRefresh || hasExistingData) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);
    try {
      const resp = await fetch(`/api/market-intelligence${forceRefresh ? '?refresh=1' : ''}`, {
        cache: 'no-store',
        headers: extraHeaders,
      });
      const json = (await resp.json()) as MarketIntelligencePayload & { error?: string };
      if (!resp.ok) {
        throw new Error(json.error || 'Failed to load market intelligence feed.');
      }
      setData(json);
      try {
        window.localStorage.setItem(MARKET_INTEL_STORAGE_KEY, JSON.stringify(json));
      } catch {
        // Ignore storage quota errors
      }
    } catch (err) {
      if (!hasExistingData) {
        setError(err instanceof Error ? err.message : 'Gagal memuat data derivatif, ETF, dan obligasi.');
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [onRequestManualRefresh]);

  useEffect(() => {
    void loadData(false, false);
    const interval = setInterval(() => void loadData(true, false), 45_000);
    return () => clearInterval(interval);
  }, [loadData]);

  const selectedCoin: CryptoDerivativeAsset | null = useMemo(() => {
    if (!data?.cryptoDerivatives?.length) return null;
    return (
      data.cryptoDerivatives.find((c) => c.symbol === selectedCoinSymbol) ||
      data.cryptoDerivatives[0]
    );
  }, [data, selectedCoinSymbol]);

  useEffect(() => {
    if (!selectedCoin?.nextFundingTime) return;
    const updateCountdown = () => {
      const diff = Math.max(0, selectedCoin.nextFundingTime - Date.now());
      const h = Math.floor(diff / 3_600_000);
      const m = Math.floor((diff % 3_600_000) / 60_000);
      const s = Math.floor((diff % 60_000) / 1000);
      setCountdownLabel(
        `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`,
      );
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [selectedCoin?.nextFundingTime]);

  const filteredCoins = useMemo(() => {
    const list = data?.cryptoDerivatives || [];
    const q = cryptoSearch.trim().toLowerCase();
    return [...list]
      .filter((c) => {
        if (cryptoSector !== 'all' && (c.sector || 'Layer 1') !== cryptoSector) return false;
        if (!q) return true;
        return (
          c.symbol.toLowerCase().includes(q) ||
          c.baseAsset.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          (c.sector || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Math.abs(b[cryptoSort]) - Math.abs(a[cryptoSort]));
  }, [data, cryptoSearch, cryptoSector, cryptoSort]);

  const displayedCoins = useMemo(() => {
    if (showAllCrypto || cryptoSearch.trim().length > 0 || cryptoSector !== 'all') {
      return filteredCoins;
    }
    return filteredCoins.slice(0, 35);
  }, [filteredCoins, showAllCrypto, cryptoSearch, cryptoSector]);

  const filteredEtfs = useMemo(() => {
    const list = data?.etfs || [];
    const q = etfSearch.trim().toLowerCase();
    return list.filter((e) => {
      if (etfFilter !== 'all' && e.category !== etfFilter) return false;
      if (!q) return true;
      return (
        e.symbol.toLowerCase().includes(q) ||
        e.name.toLowerCase().includes(q) ||
        e.issuer.toLowerCase().includes(q) ||
        e.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [data, etfFilter, etfSearch]);

  const displayedEtfs = useMemo(() => {
    if (showAllEtfs || etfSearch.trim().length > 0 || etfFilter !== 'all') {
      return filteredEtfs;
    }
    return filteredEtfs.slice(0, 40);
  }, [filteredEtfs, showAllEtfs, etfSearch, etfFilter]);

  const etfCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: data?.etfs?.length || 0 };
    for (const e of data?.etfs || []) {
      counts[e.category] = (counts[e.category] || 0) + 1;
    }
    return counts;
  }, [data]);

  const cryptoSectorCounts = useMemo(() => {
    const counts: Record<string, number> = { all: data?.cryptoDerivatives?.length || 0 };
    for (const c of data?.cryptoDerivatives || []) {
      const s = c.sector || 'Layer 1';
      counts[s] = (counts[s] || 0) + 1;
    }
    return counts;
  }, [data]);

  const filteredBondBenchmarks = useMemo(() => {
    const list = data?.bondBenchmarks || [];
    const q = bondSearch.trim().toLowerCase();
    return list.filter((b) => {
      if (bondGroup !== 'all' && b.group !== bondGroup) return false;
      if (!q) return true;
      return (
        b.symbol.toLowerCase().includes(q) ||
        b.name.toLowerCase().includes(q) ||
        b.group.toLowerCase().includes(q)
      );
    });
  }, [data, bondGroup, bondSearch]);

  const filteredSovereignYields = useMemo(() => {
    const list = data?.sovereignYields || [];
    const q = sovereignSearch.trim().toLowerCase();
    return list.filter((s) => {
      if (sovereignRegion !== 'all' && (s.region || 'Global') !== sovereignRegion) return false;
      if (!q) return true;
      return (
        s.country.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.bondName.toLowerCase().includes(q)
      );
    });
  }, [data, sovereignRegion, sovereignSearch]);

  if (isLoading && !data) {
    return (
      <div className="w-full space-y-5 animate-pulse">
        <div className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
          ))}
        </div>
        <div className="h-96 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-6 text-center space-y-3">
        <ShieldAlert className="w-6 h-6 text-rose-500 mx-auto" />
        <p className="text-sm text-rose-700 dark:text-rose-200">{error}</p>
        <button
          type="button"
          onClick={() => void loadData(true, true)}
          className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
        >
          {isEn ? 'Retry Feed' : 'Muat Ulang Data'}
        </button>
      </div>
    );
  }

  const cs = data?.cryptoSummary;
  const es = data?.etfSummary;
  const bs = data?.bondSummary;

  const maxBandLiquidity = selectedCoin
    ? Math.max(1, ...selectedCoin.liquidationBands.flatMap((b) => [b.longPoolUsd, b.shortPoolUsd]))
    : 1;

  if (selectedDetailAsset) {
    return (
      <div className="w-full space-y-5">
        <AssetDetailView
          assetType={selectedDetailAsset.type}
          symbol={selectedDetailAsset.symbol}
          isAdmin={Boolean(isAdmin)}
          onBack={() => setSelectedDetailAsset(null)}
          onSelectAsset={openAssetDetail}
          onOpenTickerInDemo={onOpenTickerInDemo}
          onRequestManualRefresh={onRequestManualRefresh}
        />
      </div>
    );
  }

  return (
    <div className="w-full space-y-5">
      {/* Header Bar */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
            <span>{isEn ? 'Cross-Asset Derivatives & Macro Terminal' : 'Terminal Derivatif, ETF & Obligasi Global'}</span>
            <span aria-hidden="true">·</span>
            <span>Binance Futures · Alternative.me · Yahoo Fixed-Income & ETFs</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-600 dark:text-emerald-400">
              {isEn ? 'Advanced AI Technology' : 'Teknologi AI Canggih'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            {isEn
              ? 'Crypto Open Interest, Liquidations, Global ETFs & Bond Yields'
              : 'Analisa Crypto Derivatif (Open Interest & Likuidasi), ETF & Obligasi Global'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            {isEn
              ? 'Monitor perpetual futures Open Interest, leverage liquidation clusters, funding rates, Long/Short sentiment, Spot BTC/ETH ETF flows, and sovereign yield curves in one workspace.'
              : 'Pantau Open Interest perpetual futures, peta klaster likuidasi leverage, funding rate, rasio Long/Short, arus ETF Bitcoin/Global, dan kurva imbal hasil obligasi negara secara real-time.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {data?.updatedAt && (
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mr-1 tabular-nums">
              {isEn ? 'Updated' : 'Diperbarui'}{' '}
              {new Date(data.updatedAt).toLocaleTimeString(isEn ? 'en-US' : 'id-ID', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadData(true, true)}
            disabled={isRefreshing}
            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? (isEn ? 'Refreshing...' : 'Menyegarkan...') : (isEn ? 'Refresh Live Data' : 'Segarkan Live')}</span>
          </button>
        </div>
      </section>

      {/* Top 5 Cross-Asset Telemetry KPIs */}
      {cs && es && bs && (
        <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>
                {isEn
                  ? `Total Crypto OI (${data?.cryptoDerivatives?.length || 0})`
                  : `Total Open Interest (${data?.cryptoDerivatives?.length || 0} Koin)`}
              </span>
              <Layers className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="text-lg sm:text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
              {formatCompactUsd(cs.totalOpenInterestUsd)}
            </div>
            <div className="text-[11px] font-mono tabular-nums flex items-center gap-1.5">
              <span className={cs.avgOiChange24hPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                {cs.avgOiChange24hPct >= 0 ? '+' : ''}{cs.avgOiChange24hPct}% 24h
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-500 dark:text-slate-400">BTC {cs.btcDominanceOiPct}%</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>{isEn ? 'Est. 24h Liquidations' : 'Estimasi Likuidasi 24J'}</span>
              <Flame className="w-3.5 h-3.5 text-rose-500" />
            </div>
            <div className="text-lg sm:text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
              {formatCompactUsd(cs.estTotalLiq24hUsd)}
            </div>
            <div className="text-[11px] font-mono tabular-nums flex items-center gap-1.5">
              <span className="text-emerald-600 dark:text-emerald-400">L {formatCompactUsd(cs.estLongLiq24hUsd)}</span>
              <span className="text-slate-500">/</span>
              <span className="text-rose-600 dark:text-rose-400">S {formatCompactUsd(cs.estShortLiq24hUsd)}</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>{isEn ? 'Fear & Greed / L:S Ratio' : 'Fear & Greed / L:S Rasio'}</span>
              <Activity className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <div className="text-lg sm:text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
              {cs.fearGreedCurrent.value} <span className="text-xs font-sans font-medium text-slate-500 dark:text-slate-400">({cs.fearGreedCurrent.classification})</span>
            </div>
            <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              L/S {cs.avgLongShortRatio.toFixed(2)}x · Funding {cs.avgFundingRatePct >= 0 ? '+' : ''}{cs.avgFundingRatePct.toFixed(4)}%
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>{isEn ? 'Spot BTC ETF Est. Flow' : 'Arus ETF BTC Spot (Proxy)'}</span>
              <BarChart3 className="w-3.5 h-3.5 text-indigo-500" />
            </div>
            <div
              className={`text-lg sm:text-xl font-bold font-mono tabular-nums ${
                es.btcSpotEstFlowMUsd >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {es.btcSpotEstFlowMUsd >= 0 ? '+' : ''}${es.btcSpotEstFlowMUsd.toFixed(1)}M
            </div>
            <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              Top: {es.topGainerSymbol} ({es.topGainerPct >= 0 ? '+' : ''}{es.topGainerPct}%)
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1 col-span-2 md:col-span-1">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>{isEn ? 'US 10Y Treasury Yield' : 'Yield Obligasi US 10Y'}</span>
              <Landmark className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <div className="text-lg sm:text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
              {bs.us10yYieldPct.toFixed(3)}%
            </div>
            <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              10Y-2Y {bs.spread10y2yBps >= 0 ? '+' : ''}{bs.spread10y2yBps} bps · HYG/LQD {bs.hygLqdRatio.toFixed(3)}
            </div>
          </div>
        </section>
      )}

      {/* Segmented Navigation Tabs */}
      <ScrollableSubMenu
        className="p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950"
        trackClassName="gap-1.5"
        ariaLabel="Sub-menu Market Intelligence"
      >
        {(
          [
            { id: 'crypto', label: isEn ? 'Crypto Derivatives (CoinGlass)' : 'Crypto Derivatif (OI & Likuidasi)' },
            { id: 'etf', label: isEn ? 'Crypto & Global ETFs' : 'Analisa ETF (Spot BTC, ETH & Global)' },
            { id: 'bonds', label: isEn ? 'Bonds & Yield Curve' : 'Obligasi & Kurva Imbal Hasil' },
            { id: 'cross', label: isEn ? 'Cross-Asset Regime' : 'Radar Korelasi Lintas Aset' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </ScrollableSubMenu>

      {/* ===================================================================== */}
      {/* TAB 1: CRYPTO DERIVATIVES (COINGLASS ENGINE)                          */}
      {/* ===================================================================== */}
      {activeTab === 'crypto' && selectedCoin && (
        <div className="space-y-5">
          {/* Quick Coin Switcher Bar */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
            <div className="flex-1 min-w-0">
              <ScrollableSubMenu trackClassName="gap-1.5 py-0.5" ariaLabel="Pilih aset kripto derivatif">
                {(data?.cryptoDerivatives || []).map((coin) => {
                  const active = coin.symbol === selectedCoin.symbol;
                  return (
                    <button
                      key={coin.symbol}
                      type="button"
                      onClick={() => setSelectedCoinSymbol(coin.symbol)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40'
                      }`}
                    >
                      {coin.baseAsset}{' '}
                      <span className={active ? 'text-emerald-100' : coin.change24hPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                        {coin.change24hPct >= 0 ? '+' : ''}{coin.change24hPct.toFixed(1)}%
                      </span>
                    </button>
                  );
                })}
              </ScrollableSubMenu>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => openAssetDetail('crypto', selectedCoin.symbol)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{isEn ? `${selectedCoin.baseAsset} Detail & Memo` : `Detail & Analisa ${selectedCoin.baseAsset}`}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenTickerInDemo(`${selectedCoin.baseAsset}/USDT`)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <CandlestickChart className="w-3.5 h-3.5" />
                <span>{isEn ? `Trade ${selectedCoin.baseAsset} Live` : `Buka Chart ${selectedCoin.baseAsset}`}</span>
              </button>
            </div>
          </div>

          {/* Selected Coin CoinGlass Deep Telemetry Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: 24h Open Interest Chart + Long/Short + Taker Dominance */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {selectedCoin.symbol} Perpetual · Mark {formatPriceGlobal(selectedCoin.markPrice, 'USD')} · Index {formatPriceGlobal(selectedCoin.indexPrice, 'USD')} · Basis {selectedCoin.basisPct >= 0 ? '+' : ''}{selectedCoin.basisPct}%
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {selectedCoin.name} ({selectedCoin.baseAsset}) — {isEn ? 'Open Interest & Positioning' : 'Open Interest & Posisi Leverage'}
                  </h2>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Next Funding ({countdownLabel})</div>
                  <div
                    className={`text-sm font-bold ${
                      selectedCoin.fundingRatePct >= 0.01
                        ? 'text-amber-500'
                        : selectedCoin.fundingRatePct < 0
                        ? 'text-emerald-500'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {selectedCoin.fundingRatePct >= 0 ? '+' : ''}{selectedCoin.fundingRatePct.toFixed(4)}% ({selectedCoin.fundingAnnualizedPct >= 0 ? '+' : ''}{selectedCoin.fundingAnnualizedPct.toFixed(1)}% APR)
                  </div>
                </div>
              </div>

              {/* 4 Coin Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Open Interest (USD)</div>
                  <div className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                    {formatCompactUsd(selectedCoin.openInterestUsd)}
                  </div>
                  <div className={`text-[11px] font-mono tabular-nums ${selectedCoin.oiChange24hPct >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                    24h: {selectedCoin.oiChange24hPct >= 0 ? '+' : ''}{selectedCoin.oiChange24hPct}% · 1h: {selectedCoin.oiChange1hPct >= 0 ? '+' : ''}{selectedCoin.oiChange1hPct}%
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Open Interest (Coins)</div>
                  <div className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                    {selectedCoin.openInterestCoins.toLocaleString('en-US')} {selectedCoin.baseAsset}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    4h: {selectedCoin.oiChange4hPct >= 0 ? '+' : ''}{selectedCoin.oiChange4hPct}%
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">24h Perp Volume</div>
                  <div className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                    {formatCompactUsd(selectedCoin.quoteVolume24hUsd)}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    Taker B/S: {selectedCoin.takerBuySellRatio.toFixed(2)}x
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{isEn ? 'Crowding Signal' : 'Sinyal Posisi'}</div>
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100 mt-1">
                    {selectedCoin.crowdingSignal}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    L/S: {selectedCoin.longShortRatio.toFixed(2)}x
                  </div>
                </div>
              </div>

              {/* 24h Open Interest Bar Chart */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {isEn ? '24-Hour Open Interest Progression (1H Bars)' : 'Grafik Open Interest 24 Jam Terakhir (Per Jam)'}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {selectedCoin.oiHistory24h.length} bars · {formatCompactUsd(selectedCoin.openInterestUsd)}
                  </span>
                </div>
                <div className="h-36 flex items-end gap-1 pt-4 pb-1 px-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                  {(() => {
                    const pts = selectedCoin.oiHistory24h;
                    if (pts.length === 0) {
                      return <div className="w-full text-center text-xs text-slate-500 self-center">No OI history available</div>;
                    }
                    const minVal = Math.min(...pts.map((p) => p.oiUsd)) * 0.985;
                    const maxVal = Math.max(...pts.map((p) => p.oiUsd));
                    const span = Math.max(1, maxVal - minVal);
                    return pts.map((pt, idx) => {
                      const prev = idx > 0 ? pts[idx - 1].oiUsd : pt.oiUsd;
                      const isUp = pt.oiUsd >= prev;
                      const pctHeight = Math.max(14, Math.min(100, ((pt.oiUsd - minVal) / span) * 100));
                      return (
                        <div
                          key={pt.timestamp + '-' + idx}
                          className="flex-1 flex flex-col justify-end h-full group relative"
                          title={`${new Date(pt.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}: ${formatCompactUsd(pt.oiUsd)}`}
                        >
                          <div
                            style={{ height: `${pctHeight}%` }}
                            className={`w-full rounded-t transition-opacity group-hover:opacity-80 ${
                              isUp ? 'bg-emerald-500/80' : 'bg-rose-500/75'
                            }`}
                          />
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>

              {/* Long vs Short Ratios + Taker Buy/Sell Bars */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] font-mono tabular-nums">
                    <span className="text-emerald-600 dark:text-emerald-400">Accounts Long {selectedCoin.longAccountPct}%</span>
                    <span className="text-rose-600 dark:text-rose-400">Short {selectedCoin.shortAccountPct}%</span>
                  </div>
                  <div className="h-2.5 rounded-full overflow-hidden bg-rose-500/30 flex">
                    <div style={{ width: `${selectedCoin.longAccountPct}%` }} className="bg-emerald-500 h-full" />
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isEn ? 'Global Accounts L/S Ratio' : 'Rasio Akun Global'}: <strong className="font-mono text-slate-800 dark:text-slate-200">{selectedCoin.longShortRatio.toFixed(2)}</strong>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] font-mono tabular-nums">
                    <span className="text-emerald-600 dark:text-emerald-400">Whale Long {selectedCoin.topTraderLongPct}%</span>
                    <span className="text-rose-600 dark:text-rose-400">Short {selectedCoin.topTraderShortPct}%</span>
                  </div>
                  <div className="h-2.5 rounded-full overflow-hidden bg-rose-500/30 flex">
                    <div style={{ width: `${selectedCoin.topTraderLongPct}%` }} className="bg-emerald-500 h-full" />
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isEn ? 'Top Trader Positions (Whale)' : 'Posisi Trader Teratas (Whale)'}
                  </div>
                </div>

                <div className="space-y-1.5">
                  {(() => {
                    const tot = Math.max(1, selectedCoin.takerBuyVolUsd + selectedCoin.takerSellVolUsd);
                    const buyPct = Number(((selectedCoin.takerBuyVolUsd / tot) * 100).toFixed(1));
                    return (
                      <>
                        <div className="flex justify-between text-[11px] font-mono tabular-nums">
                          <span className="text-emerald-600 dark:text-emerald-400">Taker Buy {buyPct}%</span>
                          <span className="text-rose-600 dark:text-rose-400">Sell {(100 - buyPct).toFixed(1)}%</span>
                        </div>
                        <div className="h-2.5 rounded-full overflow-hidden bg-rose-500/30 flex">
                          <div style={{ width: `${buyPct}%` }} className="bg-emerald-500 h-full" />
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {isEn ? 'Taker Buy/Sell Vol Ratio' : 'Rasio Agresivitas Taker'}: <strong className="font-mono text-slate-800 dark:text-slate-200">{selectedCoin.takerBuySellRatio.toFixed(2)}x</strong>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* Right: Liquidation Heatmap & Venue Funding Matrix */}
            <div className="lg:col-span-5 space-y-5">
              {/* Liquidation Clusters Card */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {isEn ? `${selectedCoin.baseAsset} Liquidation Leverage Map` : `Peta Klaster Likuidasi Leverage (${selectedCoin.baseAsset})`}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isEn
                        ? 'Estimated Long & Short liquidation price zones around current Mark Price'
                        : 'Zona harga likuidasi Long (bawah) & Short (atas) di sekitar Mark Price saat ini'}
                    </p>
                  </div>
                  <div className="text-right font-mono text-[11px] tabular-nums">
                    <div className="text-slate-500 dark:text-slate-400">24h Est. Liq</div>
                    <div className="font-bold text-rose-500">{formatCompactUsd(selectedCoin.estLiq24hTotalUsd)}</div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {selectedCoin.liquidationBands.map((band) => {
                    const longW = Math.max(8, Math.round((band.longPoolUsd / maxBandLiquidity) * 100));
                    const shortW = Math.max(8, Math.round((band.shortPoolUsd / maxBandLiquidity) * 100));
                    return (
                      <div key={band.leverage} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                          <span className="text-emerald-600 dark:text-emerald-400">
                            L {formatPriceGlobal(band.longLiqPrice, 'USD')} ({formatCompactUsd(band.longPoolUsd)})
                          </span>
                          <span className="font-bold text-slate-600 dark:text-slate-300">
                            {band.leverage} (±{band.distanceFromMarkPct.toFixed(1)}%)
                          </span>
                          <span className="text-rose-600 dark:text-rose-400">
                            S {formatPriceGlobal(band.shortLiqPrice, 'USD')} ({formatCompactUsd(band.shortPoolUsd)})
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 items-center">
                          <div className="h-2 rounded-l bg-slate-100 dark:bg-slate-950 flex justify-end overflow-hidden">
                            <div style={{ width: `${longW}%` }} className="bg-emerald-500/80 h-full" />
                          </div>
                          <div className="h-2 rounded-r bg-slate-100 dark:bg-slate-950 flex justify-start overflow-hidden">
                            <div style={{ width: `${shortW}%` }} className="bg-rose-500/80 h-full" />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Multi-Exchange Funding Comparison */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isEn ? `Funding & OI by Exchange (${selectedCoin.baseAsset})` : `Perbandingan Funding Rate & OI Bursa (${selectedCoin.baseAsset})`}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-left">
                        <th className="py-1.5 font-medium">Exchange</th>
                        <th className="py-1.5 font-medium text-right">8h Funding</th>
                        <th className="py-1.5 font-medium text-right">APR %</th>
                        <th className="py-1.5 font-medium text-right">Est. OI</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono tabular-nums">
                      {selectedCoin.venueComparison.map((v) => (
                        <tr key={v.exchange} className="hover:bg-slate-50 dark:hover:bg-slate-950/60">
                          <td className="py-2 font-sans font-medium text-slate-800 dark:text-slate-200">{v.exchange}</td>
                          <td className={`py-2 text-right ${v.fundingRatePct >= 0.01 ? 'text-amber-500' : v.fundingRatePct < 0 ? 'text-emerald-500' : 'text-slate-700 dark:text-slate-300'}`}>
                            {v.fundingRatePct >= 0 ? '+' : ''}{v.fundingRatePct.toFixed(4)}%
                          </td>
                          <td className="py-2 text-right text-slate-600 dark:text-slate-400">
                            {v.annualizedAprPct >= 0 ? '+' : ''}{v.annualizedAprPct.toFixed(1)}%
                          </td>
                          <td className="py-2 text-right text-slate-900 dark:text-slate-100">
                            {formatCompactUsd(v.oiUsd)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          {/* Full Crypto Derivatives Screener Table */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {isEn
                    ? `Crypto Perpetual Futures Matrix (${data?.cryptoDerivatives.length || 0} Assets)`
                    : `Matriks Derivatif Perpetual Crypto (${data?.cryptoDerivatives.length || 0} Aset)`}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isEn
                    ? `Showing ${displayedCoins.length} of ${filteredCoins.length} contracts · Click any row for full fundamentals, interactive chart, technicals & public analysis.`
                    : `Menampilkan ${displayedCoins.length} dari ${filteredCoins.length} kontrak · Klik koin mana saja untuk fundamental, grafik, teknikal, narasi & analisa publik.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={cryptoSearch}
                    onChange={(e) => setCryptoSearch(e.target.value)}
                    placeholder={isEn ? 'Filter coin or sector...' : 'Cari koin / sektor...'}
                    className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <select
                  value={cryptoSort}
                  onChange={(e) => setCryptoSort(e.target.value as CryptoSortKey)}
                  aria-label="Sort crypto derivatives"
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none"
                >
                  <option value="openInterestUsd">{isEn ? 'Sort: Open Interest' : 'Urut: Open Interest'}</option>
                  <option value="estLiq24hTotalUsd">{isEn ? 'Sort: 24h Liquidations' : 'Urut: Likuidasi 24J'}</option>
                  <option value="fundingRatePct">{isEn ? 'Sort: Funding Rate' : 'Urut: Funding Rate'}</option>
                  <option value="longShortRatio">{isEn ? 'Sort: L/S Ratio' : 'Urut: L/S Ratio'}</option>
                  <option value="change24hPct">{isEn ? 'Sort: 24h % Move' : 'Urut: Perubahan 24J'}</option>
                </select>
              </div>
            </div>

            <ScrollableSubMenu trackClassName="gap-1.5 py-0.5" ariaLabel="Filter sektor crypto">
              {(['all', 'Layer 1', 'Layer 2', 'DeFi & RWA', 'AI & DePIN', 'Meme', 'Gaming', 'Privacy & Pay'] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setCryptoSector(sec)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cryptoSector === sec
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {sec === 'all' ? (isEn ? 'All' : 'Semua') : sec} ({cryptoSectorCounts[sec] || 0})
                </button>
              ))}
            </ScrollableSubMenu>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-left">
                    <th className="py-2 pr-3 font-medium">Asset</th>
                    <th className="py-2 px-2 font-medium text-right">Mark Price</th>
                    <th className="py-2 px-2 font-medium text-right">24h %</th>
                    <th className="py-2 px-2 font-medium text-right">Open Interest</th>
                    <th className="py-2 px-2 font-medium text-right">OI 24h %</th>
                    <th className="py-2 px-2 font-medium text-right">Funding (8h)</th>
                    <th className="py-2 px-2 font-medium text-right">L/S Ratio</th>
                    <th className="py-2 px-2 font-medium text-right">24h Est. Liq</th>
                    <th className="py-2 px-2 font-medium">Regime</th>
                    <th className="py-2 pl-2 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 tabular-nums">
                  {displayedCoins.map((c) => {
                    const isSel = c.symbol === selectedCoin.symbol;
                    return (
                      <tr
                        key={c.symbol}
                        onClick={() => {
                          setSelectedCoinSymbol(c.symbol);
                          openAssetDetail('crypto', c.symbol);
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSel
                            ? 'bg-emerald-500/10 dark:bg-emerald-950/30 hover:bg-emerald-500/15'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-950/60'
                        }`}
                      >
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <div className="font-bold text-slate-900 dark:text-slate-100">{c.baseAsset}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{c.name}</div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {formatPriceGlobal(c.markPrice, 'USD')}
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-mono font-semibold whitespace-nowrap ${
                            c.change24hPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {c.change24hPct >= 0 ? '+' : ''}{c.change24hPct.toFixed(2)}%
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {formatCompactUsd(c.openInterestUsd)}
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-mono whitespace-nowrap ${
                            c.oiChange24hPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {c.oiChange24hPct >= 0 ? '+' : ''}{c.oiChange24hPct.toFixed(2)}%
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-mono whitespace-nowrap ${
                            c.fundingRatePct >= 0.01
                              ? 'text-amber-500'
                              : c.fundingRatePct < 0
                              ? 'text-emerald-500'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {c.fundingRatePct >= 0 ? '+' : ''}{c.fundingRatePct.toFixed(4)}%
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {c.longShortRatio.toFixed(2)}x ({c.longAccountPct}%)
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-rose-600 dark:text-rose-400 whitespace-nowrap">
                          {formatCompactUsd(c.estLiq24hTotalUsd)}
                        </td>
                        <td className="py-2.5 px-2 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {c.crowdingSignal}
                        </td>
                        <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenTickerInDemo(`${c.baseAsset}/USDT`);
                            }}
                            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 text-[11px] font-medium transition-colors"
                          >
                            Trade
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {!cryptoSearch.trim() && cryptoSector === 'all' && filteredCoins.length > 35 && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => setShowAllCrypto((v) => !v)}
                  className="px-4 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-950 cursor-pointer"
                >
                  {showAllCrypto
                    ? isEn ? 'Show top 35' : 'Tampilkan 35 teratas'
                    : isEn ? `Show all ${filteredCoins.length} contracts` : `Tampilkan semua ${filteredCoins.length} koin`}
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: CRYPTO SPOT ETFs & GLOBAL ETFs FLOW                            */}
      {/* ===================================================================== */}
      {activeTab === 'etf' && data && (
        <div className="space-y-5">
          {/* Spot Bitcoin ETF Visual Flow Bar Chart */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {isEn ? 'US Spot Bitcoin & Ethereum ETFs — Institutional Liquidity & Flow Proxy' : 'ETF Bitcoin & Ethereum Spot AS — Likuiditas & Estimasi Arus Modal'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isEn
                    ? 'Comparing IBIT, FBTC, GBTC, ARKB, BITB, HODL alongside ETHA, FETH, ETHE live market performance & volume spikes.'
                    : 'Membandingkan kinerja harga harian, AUM, rasio lonjakan volume, dan proksi arus modal institusi pada ETF Spot Crypto utama.'}
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
                <span>
                  BTC ETF Est Flow:{' '}
                  <strong className={data.etfSummary.btcSpotEstFlowMUsd >= 0 ? 'text-emerald-500' : 'text-rose-500'}>
                    {data.etfSummary.btcSpotEstFlowMUsd >= 0 ? '+' : ''}${data.etfSummary.btcSpotEstFlowMUsd.toFixed(1)}M
                  </strong>
                </span>
                <span>
                  ETH ETF Est Flow:{' '}
                  <strong className={data.etfSummary.ethSpotEstFlowMUsd >= 0 ? 'text-emerald-500' : 'text-rose-500'}>
                    {data.etfSummary.ethSpotEstFlowMUsd >= 0 ? '+' : ''}${data.etfSummary.ethSpotEstFlowMUsd.toFixed(1)}M
                  </strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.etfs
                .filter((e) => e.category === 'btc_spot')
                .map((etf) => {
                  const pos = etf.estNetFlowUsdM >= 0;
                  const barPct = Math.min(100, Math.max(8, Math.abs(etf.estNetFlowUsdM) * 3.5));
                  return (
                    <div
                      key={etf.symbol}
                      onClick={() => openAssetDetail('etf', etf.symbol)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(ev) => {
                        if (ev.key === 'Enter' || ev.key === ' ') {
                          ev.preventDefault();
                          openAssetDetail('etf', etf.symbol);
                        }
                      }}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 hover:border-emerald-500/60 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-2 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-bold text-sm text-slate-900 dark:text-slate-100">
                            {etf.symbol} <span className="text-xs font-normal text-slate-500">· {etf.issuer}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            AUM ${etf.aumBillionUsd.toFixed(1)}B · Fee {etf.expenseRatioPct.toFixed(2)}%
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {formatPriceGlobal(etf.price, 'USD')}
                          </div>
                          <div className={`text-xs ${etf.change1dPct >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                            {etf.change1dPct >= 0 ? '+' : ''}{etf.change1dPct.toFixed(2)}%
                          </div>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          <span>Est. Flow: <strong className={pos ? 'text-emerald-500' : 'text-rose-500'}>{pos ? '+' : ''}${etf.estNetFlowUsdM.toFixed(1)}M</strong></span>
                          <span>Vol {etf.volumeRatio.toFixed(2)}x Avg</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div style={{ width: `${barPct}%` }} className={`h-full ${pos ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </section>

          {/* All ETFs Filterable Screener */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 min-w-0">
              <div className="flex-1 min-w-0">
                <ScrollableSubMenu trackClassName="gap-1.5 py-0.5" ariaLabel="Filter kategori ETF">
                  {(
                    [
                      { id: 'all', label: `${isEn ? 'All ETFs' : 'Semua ETF'} (${etfCategoryCounts.all || 0})` },
                      { id: 'btc_spot', label: `BTC Spot (${etfCategoryCounts.btc_spot || 0})` },
                      { id: 'eth_spot', label: `ETH Spot (${etfCategoryCounts.eth_spot || 0})` },
                      { id: 'equity_index', label: `${isEn ? 'US Index' : 'Indeks AS'} (${etfCategoryCounts.equity_index || 0})` },
                      { id: 'equity_sector', label: `${isEn ? 'Sectors & Tech' : 'Sektor & Tech'} (${etfCategoryCounts.equity_sector || 0})` },
                      { id: 'international', label: `${isEn ? 'Global & IDX' : 'Global & RI'} (${etfCategoryCounts.international || 0})` },
                      { id: 'dividend_factor', label: `${isEn ? 'Dividend & Factor' : 'Dividen & Faktor'} (${etfCategoryCounts.dividend_factor || 0})` },
                      { id: 'bond_fixed_income', label: `${isEn ? 'Bonds' : 'Obligasi'} (${etfCategoryCounts.bond_fixed_income || 0})` },
                      { id: 'commodity_currency', label: `${isEn ? 'Commodities & FX' : 'Komoditas & FX'} (${etfCategoryCounts.commodity_currency || 0})` },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setEtfFilter(cat.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        etfFilter === cat.id
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </ScrollableSubMenu>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={etfSearch}
                  onChange={(e) => setEtfSearch(e.target.value)}
                  placeholder={isEn ? 'Search ETF ticker or issuer...' : 'Cari ticker ETF atau penerbit...'}
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-left">
                    <th className="py-2 pr-3 font-medium">ETF</th>
                    <th className="py-2 px-2 font-medium">Category / Issuer</th>
                    <th className="py-2 px-2 font-medium text-right">Price</th>
                    <th className="py-2 px-2 font-medium text-right">1D %</th>
                    <th className="py-2 px-2 font-medium text-right">5D %</th>
                    <th className="py-2 px-2 font-medium text-right">1M %</th>
                    <th className="py-2 px-2 font-medium text-right">Dollar Vol</th>
                    <th className="py-2 px-2 font-medium text-right">Vol Ratio</th>
                    <th className="py-2 px-2 font-medium text-right">AUM ($B)</th>
                    <th className="py-2 px-2 font-medium text-center">14D Trend</th>
                    <th className="py-2 pl-2 font-medium text-right">Chart</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 tabular-nums">
                  {displayedEtfs.map((e) => (
                    <tr
                      key={e.symbol}
                      onClick={() => openAssetDetail('etf', e.symbol)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-950/60 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-slate-900 dark:text-slate-100">{e.symbol}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 max-w-[200px] truncate">{e.name}</div>
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        <div>{e.categoryLabel}</div>
                        <div className="text-[11px] text-slate-500">{e.issuer} · Fee {e.expenseRatioPct.toFixed(2)}%</div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatPriceGlobal(e.price, 'USD')}
                      </td>
                      <td className={`py-2.5 px-2 text-right font-mono font-semibold whitespace-nowrap ${e.change1dPct >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {e.change1dPct >= 0 ? '+' : ''}{e.change1dPct.toFixed(2)}%
                      </td>
                      <td className={`py-2.5 px-2 text-right font-mono whitespace-nowrap ${e.change5dPct >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {e.change5dPct >= 0 ? '+' : ''}{e.change5dPct.toFixed(2)}%
                      </td>
                      <td className={`py-2.5 px-2 text-right font-mono whitespace-nowrap ${e.change1mPct >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {e.change1mPct >= 0 ? '+' : ''}{e.change1mPct.toFixed(2)}%
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {formatCompactUsd(e.dollarVolumeUsd)}
                      </td>
                      <td className={`py-2.5 px-2 text-right font-mono whitespace-nowrap ${e.volumeRatio >= 1.3 ? 'text-amber-500 font-semibold' : 'text-slate-600 dark:text-slate-400'}`}>
                        {e.volumeRatio.toFixed(2)}x
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        ${e.aumBillionUsd.toFixed(1)}B
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <MiniSparkline values={e.sparkline} positive={e.change1mPct >= 0} />
                      </td>
                      <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            onOpenTickerInDemo(e.symbol);
                          }}
                          className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 text-[11px] font-medium transition-colors"
                        >
                          Trade
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!etfSearch.trim() && etfFilter === 'all' && filteredEtfs.length > 40 && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => setShowAllEtfs((v) => !v)}
                  className="px-4 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-950 cursor-pointer"
                >
                  {showAllEtfs
                    ? isEn ? 'Show top 40' : 'Tampilkan 40 teratas'
                    : isEn ? `Show all ${filteredEtfs.length} ETFs` : `Tampilkan semua ${filteredEtfs.length} ETF`}
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: BONDS, TREASURY YIELD CURVE & CREDIT SPREADS                   */}
      {/* ===================================================================== */}
      {activeTab === 'bonds' && data && (
        <div className="space-y-5">
          {/* US Treasury Yield Curve Chart + Key Fixed-Income Metrics */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {isEn ? 'Live US Treasury Yield Curve (3M – 30Y)' : 'Kurva Imbal Hasil Obligasi Pemerintah AS Live (3M – 30Y)'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isEn ? 'Curve Shape Regime:' : 'Rezim Kurva Yield:'}{' '}
                    <strong className="text-slate-900 dark:text-slate-100">{data.bondSummary.curveRegime}</strong> · Spread 10Y–2Y{' '}
                    <span className="font-mono">{data.bondSummary.spread10y2yBps >= 0 ? '+' : ''}{data.bondSummary.spread10y2yBps} bps</span> · 10Y–3M{' '}
                    <span className="font-mono">{data.bondSummary.spread10y3mBps >= 0 ? '+' : ''}{data.bondSummary.spread10y3mBps} bps</span>
                  </p>
                </div>
              </div>

              {/* SVG Yield Curve */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                {(() => {
                  const pts = data.yieldCurve;
                  const minY = Math.min(...pts.map((p) => p.yieldPct)) - 0.25;
                  const maxY = Math.max(...pts.map((p) => p.yieldPct)) + 0.25;
                  const spanY = Math.max(0.5, maxY - minY);
                  const w = 560;
                  const h = 180;
                  const padX = 48;
                  const padY = 26;
                  const coords = pts.map((p, idx) => {
                    const x = padX + (idx / Math.max(1, pts.length - 1)) * (w - padX * 2);
                    const y = h - padY - ((p.yieldPct - minY) / spanY) * (h - padY * 2);
                    return { ...p, x, y };
                  });
                  const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');
                  const area = `${coords[0].x},${h - padY} ${polyline} ${coords[coords.length - 1].x},${h - padY}`;
                  return (
                    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-48 overflow-visible">
                      <defs>
                        <linearGradient id="yieldFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
                          <stop offset="100%" stopColor="#10b981" stopOpacity="0.01" />
                        </linearGradient>
                      </defs>
                      <polygon points={area} fill="url(#yieldFill)" />
                      <polyline fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={polyline} />
                      {coords.map((c) => (
                        <g key={c.tenor}>
                          <circle cx={c.x} cy={c.y} r="4.5" fill="#10b981" stroke="#000000" strokeWidth="1.5" />
                          <text x={c.x} y={c.y - 11} textAnchor="middle" className="fill-slate-900 dark:fill-slate-100 text-[11px] font-mono font-bold">
                            {c.yieldPct.toFixed(2)}%
                          </text>
                          <text x={c.x} y={h - 6} textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono">
                            {c.tenor}
                          </text>
                        </g>
                      ))}
                    </svg>
                  );
                })()}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {data.yieldCurve.map((pt) => (
                  <div key={pt.tenor} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5 font-mono tabular-nums">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{pt.tenor}</div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{pt.yieldPct.toFixed(2)}%</div>
                    <div className={`text-[10px] ${pt.change1dBps >= 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                      1D: {pt.change1dBps >= 0 ? '+' : ''}{pt.change1dBps} bps
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Right: Global Sovereign 10Y Bonds (28 Countries) */}
            <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {isEn
                    ? `Global Sovereign 10Y Bonds (${data.sovereignYields.length} Countries)`
                    : `Obligasi Pemerintah 10Y Global (${data.sovereignYields.length} Negara)`}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isEn ? 'Real yields (10Y minus CPI) and spread vs US Treasury 10Y' : 'Yield riil setelah inflasi & selisih (spread) terhadap US Treasury 10Y'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[140px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={sovereignSearch}
                    onChange={(e) => setSovereignSearch(e.target.value)}
                    placeholder={isEn ? 'Search country...' : 'Cari negara...'}
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <select
                  value={sovereignRegion}
                  onChange={(e) => setSovereignRegion(e.target.value)}
                  aria-label="Filter sovereign region"
                  className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none"
                >
                  <option value="all">{isEn ? 'All Regions' : 'Semua Kawasan'}</option>
                  <option value="Asia-Pacific">Asia-Pacific</option>
                  <option value="Europe">Europe</option>
                  <option value="Americas">Americas</option>
                  <option value="Middle East & Africa">MEA</option>
                </select>
              </div>
              <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-white dark:bg-slate-900 z-10">
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-left">
                      <th className="py-1.5 font-medium">Country</th>
                      <th className="py-1.5 font-medium text-right">10Y Yield</th>
                      <th className="py-1.5 font-medium text-right">Policy</th>
                      <th className="py-1.5 font-medium text-right">Real Yield</th>
                      <th className="py-1.5 font-medium text-right">vs US10Y</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 tabular-nums font-mono">
                    {filteredSovereignYields.map((row) => (
                      <tr
                        key={row.code}
                        onClick={() => openAssetDetail('sovereign', row.code)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-950/60 cursor-pointer transition-colors"
                        title={row.outlook}
                      >
                        <td className="py-2 font-sans">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {row.flag ? <span className="mr-1.5">{row.flag}</span> : null}
                            {row.country} {row.isLiveQuote && <span className="text-[10px] text-emerald-500 font-mono">LIVE</span>}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate max-w-[165px]">{row.bondName}</div>
                        </td>
                        <td className="py-2 text-right font-bold text-slate-900 dark:text-slate-100">{row.yield10yPct.toFixed(2)}%</td>
                        <td className="py-2 text-right text-slate-600 dark:text-slate-400">{row.policyRatePct.toFixed(2)}%</td>
                        <td className={`py-2 text-right ${row.realYieldPct >= 1 ? 'text-emerald-500' : row.realYieldPct < 0 ? 'text-rose-500' : 'text-amber-500'}`}>
                          {row.realYieldPct >= 0 ? '+' : ''}{row.realYieldPct.toFixed(2)}%
                        </td>
                        <td className="py-2 text-right text-slate-700 dark:text-slate-300">
                          {row.spreadVsUs10yBps === 0 ? 'Base' : `${row.spreadVsUs10yBps > 0 ? '+' : ''}${row.spreadVsUs10yBps} bps`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* Bond Futures, Treasury, TIPS, Muni, Corporate Credit & EM/Global Benchmarks Table */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {isEn
                    ? `Treasury Futures, Fixed-Income, Credit & Global Bonds (${data.bondBenchmarks.length})`
                    : `Futures Obligasi AS, ETF Treasury, Kredit & Obligasi Global (${data.bondBenchmarks.length})`}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isEn ? 'Credit Appetite Regime:' : 'Status Selera Kredit:'}{' '}
                  <strong className="text-slate-900 dark:text-slate-100">{data.bondSummary.creditRegime}</strong> · Ratio HYG/LQD{' '}
                  <span className="font-mono">{data.bondSummary.hygLqdRatio.toFixed(4)}</span>
                </p>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={bondSearch}
                  onChange={(e) => setBondSearch(e.target.value)}
                  placeholder={isEn ? 'Search bond ticker...' : 'Cari ticker obligasi...'}
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>

            <ScrollableSubMenu trackClassName="gap-1.5 py-0.5" ariaLabel="Filter kelompok obligasi">
              {(['all', 'Treasury Futures', 'US Bond ETF', 'TIPS & Inflation', 'Muni & Aggregate', 'Corporate & Credit', 'EM & Global Bonds'] as const).map((grp) => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setBondGroup(grp)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    bondGroup === grp
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {grp === 'all' ? (isEn ? 'All Bonds' : 'Semua Obligasi') : grp}
                </button>
              ))}
            </ScrollableSubMenu>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-left">
                    <th className="py-2 pr-3 font-medium">Instrument</th>
                    <th className="py-2 px-2 font-medium">Group</th>
                    <th className="py-2 px-2 font-medium text-right">Duration</th>
                    <th className="py-2 px-2 font-medium text-right">Price</th>
                    <th className="py-2 px-2 font-medium text-right">1D %</th>
                    <th className="py-2 px-2 font-medium text-right">1M %</th>
                    <th className="py-2 px-2 font-medium text-right">Implied Yield</th>
                    <th className="py-2 px-2 font-medium text-center">Trend</th>
                    <th className="py-2 pl-2 font-medium text-right">Trade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 tabular-nums">
                  {filteredBondBenchmarks.map((b) => (
                    <tr
                      key={b.symbol}
                      onClick={() => openAssetDetail('bond', b.symbol)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-950/60 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-slate-900 dark:text-slate-100">{b.symbol}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{b.name}</div>
                      </td>
                      <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">{b.group}</td>
                      <td className="py-2.5 px-2 text-right font-mono text-slate-600 dark:text-slate-400">{b.durationLabel}</td>
                      <td className="py-2.5 px-2 text-right font-mono text-slate-900 dark:text-slate-100">{formatPriceGlobal(b.price, 'USD')}</td>
                      <td className={`py-2.5 px-2 text-right font-mono font-semibold ${b.change1dPct >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {b.change1dPct >= 0 ? '+' : ''}{b.change1dPct.toFixed(2)}%
                      </td>
                      <td className={`py-2.5 px-2 text-right font-mono ${b.change1mPct >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {b.change1mPct >= 0 ? '+' : ''}{b.change1mPct.toFixed(2)}%
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-amber-500 font-semibold">{b.impliedYieldPct.toFixed(2)}%</td>
                      <td className="py-2.5 px-2 text-center">
                        <MiniSparkline values={b.sparkline} positive={b.change1mPct >= 0} />
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            onOpenTickerInDemo(b.symbol);
                          }}
                          className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 text-[11px] font-medium transition-colors"
                        >
                          Trade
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

      {/* ===================================================================== */}
      {/* TAB 4: CROSS-ASSET MACRO & DERIVATIVES CORRELATION RADAR              */}
      {/* ===================================================================== */}
      {activeTab === 'cross' && data && (
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                  {isEn ? 'Live Cross-Asset Regime Synthesis' : 'Sintesis Rezim Lintas Aset Real-Time'}
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {data.crossAssetRegime.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-4xl">
                  {data.crossAssetRegime.summary}
                </p>
              </div>
              <TrendingUp className="w-6 h-6 text-emerald-500 shrink-0" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-2">
              {data.crossAssetRegime.signals.map((sig) => (
                <div
                  key={sig.label}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>{sig.label}</span>
                    {sig.tone === 'bullish' ? (
                      <ArrowUpRight className="w-4 h-4 text-emerald-500" />
                    ) : sig.tone === 'bearish' ? (
                      <ArrowDownRight className="w-4 h-4 text-rose-500" />
                    ) : null}
                  </div>
                  <div
                    className={`text-sm font-bold font-mono tabular-nums ${
                      sig.tone === 'bullish'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : sig.tone === 'bearish'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {sig.value}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 7-Day Fear & Greed History + Playbook Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {isEn ? 'Crypto Fear & Greed 7-Day Trajectory' : 'Trajektori Indeks Fear & Greed Crypto (7 Hari)'}
              </h3>
              <div className="space-y-2.5">
                {data.cryptoSummary.fearGreedHistory.map((pt) => (
                  <div key={pt.timestamp} className="flex items-center gap-3 text-xs font-mono tabular-nums">
                    <span className="w-24 text-slate-500 dark:text-slate-400 shrink-0">{pt.timestamp}</span>
                    <div className="flex-1 h-2.5 rounded-full bg-slate-100 dark:bg-slate-950 overflow-hidden">
                      <div
                        style={{ width: `${pt.value}%` }}
                        className={`h-full ${
                          pt.value <= 25
                            ? 'bg-rose-500'
                            : pt.value <= 45
                            ? 'bg-amber-500'
                            : pt.value <= 65
                            ? 'bg-emerald-500'
                            : 'bg-indigo-500'
                        }`}
                      />
                    </div>
                    <span className="w-8 text-right font-bold text-slate-900 dark:text-slate-100">{pt.value}</span>
                    <span className="w-28 text-right text-slate-500 dark:text-slate-400 font-sans truncate">{pt.classification}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {isEn ? 'Institutional Playbook: Bonds ↔ ETFs ↔ Crypto OI' : 'Panduan Membaca Sinyal Obligasi ↔ ETF ↔ Open Interest'}
              </h3>
              <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <p>
                  <strong className="text-slate-900 dark:text-slate-100">1. Open Interest Naik + Harga Naik + Funding Netral:</strong>{' '}
                  {isEn
                    ? 'Healthy organic spot + institutional futures accumulation without extreme retail leverage crowding.'
                    : 'Akumulasi tren sehat; uang baru masuk ke kontrak futures tanpa euforia leverage berlebih.'}
                </p>
                <p>
                  <strong className="text-slate-900 dark:text-slate-100">2. L/S Ratio Ekstrem (&gt;2.2x) + Funding Tinggi:</strong>{' '}
                  {isEn
                    ? 'Crowded longs increase the probability of a sharp downward liquidation cascade toward 25x–50x Long liquidation bands.'
                    : 'Posisi Long ritel terlalu padat; pasar rentan mengalami long squeeze menuju klaster likuidasi 25x–50x.'}
                </p>
                <p>
                  <strong className="text-slate-900 dark:text-slate-100">3. US 10Y Yield Turun + TLT Reli + IBIT Volume Surge:</strong>{' '}
                  {isEn
                    ? 'Global liquidity eases, lowering discount rates on tech equities (QQQ) and Spot Bitcoin/Ethereum ETFs.'
                    : 'Tekanan biaya modal turun; memicu rotasi arus masuk institusi ke ETF teknologi (QQQ), emas (GLD), dan Spot BTC ETF (IBIT).'}
                </p>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-1">
                  Display Currency: {formatMoneyGlobal(1000, 'USD')} = $1,000 USD
                </p>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
