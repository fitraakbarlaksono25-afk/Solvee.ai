export interface CryptoLiquidationBand {
  leverage: string;
  longLiqPrice: number;
  shortLiqPrice: number;
  longPoolUsd: number;
  shortPoolUsd: number;
  distanceFromMarkPct: number;
}

export interface CryptoVenueFunding {
  exchange: string;
  fundingRatePct: number;
  annualizedAprPct: number;
  openInterestSharePct: number;
  oiUsd: number;
}

export interface CryptoDerivativeAsset {
  symbol: string;
  baseAsset: string;
  name: string;
  sector?: string;
  markPrice: number;
  indexPrice: number;
  basisPct: number;
  change24hPct: number;
  high24h: number;
  low24h: number;
  quoteVolume24hUsd: number;
  openInterestCoins: number;
  openInterestUsd: number;
  oiChange1hPct: number;
  oiChange4hPct: number;
  oiChange24hPct: number;
  fundingRatePct: number;
  fundingAnnualizedPct: number;
  nextFundingTime: number;
  longAccountPct: number;
  shortAccountPct: number;
  longShortRatio: number;
  topTraderLongPct: number;
  topTraderShortPct: number;
  takerBuySellRatio: number;
  takerBuyVolUsd: number;
  takerSellVolUsd: number;
  estLiq24hLongUsd: number;
  estLiq24hShortUsd: number;
  estLiq24hTotalUsd: number;
  crowdingSignal: 'Overheated Long' | 'Short Squeeze Watch' | 'Balanced' | 'Long Flush / Oversold';
  oiHistory24h: Array<{ timestamp: number; oiUsd: number; oiCoins: number }>;
  longShortHistory: Array<{ timestamp: number; longPct: number; shortPct: number; ratio: number }>;
  liquidationBands: CryptoLiquidationBand[];
  venueComparison: CryptoVenueFunding[];
}

export interface FearGreedPoint {
  value: number;
  classification: string;
  timestamp: string;
}

export type EtfBasketCategory =
  | 'btc_spot'
  | 'eth_spot'
  | 'equity_index'
  | 'equity_sector'
  | 'international'
  | 'dividend_factor'
  | 'bond_fixed_income'
  | 'commodity_currency'
  | 'bond_commodity';

export interface EtfMarketItem {
  symbol: string;
  name: string;
  issuer: string;
  category: EtfBasketCategory;
  categoryLabel: string;
  expenseRatioPct: number;
  aumBillionUsd: number;
  price: number;
  change1dPct: number;
  change5dPct: number;
  change1mPct: number;
  volume: number;
  avgVolume20d: number;
  volumeRatio: number;
  dollarVolumeUsd: number;
  dayHigh: number;
  dayLow: number;
  estNetFlowUsdM: number;
  premiumDiscountPct: number;
  sparkline: number[];
}

export interface YieldCurvePoint {
  tenor: string;
  years: number;
  yieldPct: number;
  change1dBps: number;
  change1mBps: number;
  sourceSymbol: string;
}

export interface BondBenchmarkItem {
  symbol: string;
  name: string;
  group:
    | 'Treasury Futures'
    | 'US Bond ETF'
    | 'Corporate & Credit'
    | 'TIPS & Inflation'
    | 'EM & Global Bonds'
    | 'Muni & Aggregate';
  durationLabel: string;
  price: number;
  change1dPct: number;
  change1mPct: number;
  impliedYieldPct: number;
  dollarVolumeUsd: number;
  sparkline: number[];
}

export interface SovereignYieldRow {
  country: string;
  code: string;
  flag?: string;
  region?: string;
  bondName: string;
  yield10yPct: number;
  policyRatePct: number;
  inflationPct: number;
  realYieldPct: number;
  spreadVsUs10yBps: number;
  isLiveQuote: boolean;
  outlook: string;
}

export interface MarketIntelligencePayload {
  updatedAt: string;
  quotaUsed: number;
  cryptoSummary: {
    totalOpenInterestUsd: number;
    avgOiChange24hPct: number;
    totalVolume24hUsd: number;
    estTotalLiq24hUsd: number;
    estLongLiq24hUsd: number;
    estShortLiq24hUsd: number;
    avgFundingRatePct: number;
    avgLongShortRatio: number;
    btcDominanceOiPct: number;
    fearGreedCurrent: FearGreedPoint;
    fearGreedHistory: FearGreedPoint[];
  };
  cryptoDerivatives: CryptoDerivativeAsset[];
  etfSummary: {
    totalDollarVolumeUsd: number;
    btcSpotEstFlowMUsd: number;
    ethSpotEstFlowMUsd: number;
    topGainerSymbol: string;
    topGainerPct: number;
    avgBtcEtfChange1dPct: number;
  };
  etfs: EtfMarketItem[];
  bondSummary: {
    us10yYieldPct: number;
    us3mYieldPct: number;
    us2yYieldPct: number;
    us30yYieldPct: number;
    spread10y2yBps: number;
    spread10y3mBps: number;
    curveRegime: 'Normal (Upward)' | 'Flat' | 'Inverted (Recession Watch)';
    hygLqdRatio: number;
    creditRegime: 'Risk-On (Tight Spreads)' | 'Neutral Credit' | 'Credit Stress Watch';
  };
  yieldCurve: YieldCurvePoint[];
  bondBenchmarks: BondBenchmarkItem[];
  sovereignYields: SovereignYieldRow[];
  crossAssetRegime: {
    title: string;
    summary: string;
    signals: Array<{ label: string; value: string; tone: 'bullish' | 'bearish' | 'neutral' }>;
  };
}

export type AssetDetailType = 'crypto' | 'etf' | 'bond' | 'sovereign';

export interface AssetCandlePoint {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface AssetFundamentalMetric {
  label: string;
  value: string;
  sublabel?: string;
  tone?: 'positive' | 'negative' | 'neutral' | 'amber';
}

export interface AssetDeskKeyLevels {
  support: string;
  resistance: string;
  invalidation: string;
}

export interface AssetDeskAnalysis {
  id: string;
  editionNumber: number;
  assetType: AssetDetailType;
  symbol: string;
  lang: 'id' | 'en';
  authorName: string;
  authorRole: string;
  headline: string;
  stance: 'Bullish' | 'Neutral' | 'Bearish';
  conviction: number;
  horizon: string;
  tldr: string;
  technicalView: string;
  fundamentalView: string;
  narrativeView: string;
  positioningRead: string;
  keyLevels: AssetDeskKeyLevels;
  catalysts: string[];
  riskNote: string;
  actionIdea: string;
  generatedAt: string;
  nextUpdateAt: string;
  generatedAtMs: number;
  nextUpdateAtMs: number;
  deskNoteSource: 'live-desk' | 'quant-desk';
}

export interface AssetRelatedItem {
  type: AssetDetailType;
  symbol: string;
  label: string;
  subtitle: string;
  priceText: string;
  changePct: number;
}

export interface AssetDetailPayload {
  type: AssetDetailType;
  symbol: string;
  displaySymbol: string;
  name: string;
  categoryLabel: string;
  subtitle: string;
  flag?: string;
  price: number;
  priceUnit: 'USD' | 'PCT';
  change1dPct: number;
  changeSecondaryLabel?: string;
  changeSecondaryPct?: number;
  high24h?: number;
  low24h?: number;
  demoSymbol: string;
  interval: string;
  availableIntervals: string[];
  candles: AssetCandlePoint[];
  fundamentals: AssetFundamentalMetric[];
  narrative: {
    sectorTheme: string;
    thesisSummary: string;
    macroDrivers: string[];
    institutionalAngle: string;
  };
  cryptoExtras?: {
    liquidationBands: CryptoLiquidationBand[];
    venueComparison: CryptoVenueFunding[];
    crowdingSignal: string;
    nextFundingTime: number;
  };
  sovereignExtras?: {
    country: string;
    bondName: string;
    policyRatePct: number;
    inflationPct: number;
    realYieldPct: number;
    spreadVsUs10yBps: number;
    gdpGrowthPct?: number | null;
    debtToGdpPct?: number | null;
    outlook: string;
  };
  relatedAssets: AssetRelatedItem[];
  analysis: AssetDeskAnalysis;
  analysisHistory: AssetDeskAnalysis[];
  updatedAt: string;
}

