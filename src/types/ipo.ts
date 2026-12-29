export type IpoMarket = 'IDX' | 'US' | 'Global';

export type IpoCurrency =
  | 'IDR'
  | 'USD'
  | 'HKD'
  | 'GBP'
  | 'EUR'
  | 'JPY'
  | 'INR'
  | 'SGD'
  | 'AUD'
  | 'KRW'
  | 'CAD'
  | 'CHF'
  | 'SAR'
  | 'AED'
  | 'MYR'
  | 'THB'
  | 'CNY'
  | 'BRL'
  | 'TWD';

export type IpoRegion =
  | 'Asia-Pasifik'
  | 'Amerika'
  | 'Eropa'
  | 'Timur Tengah & Afrika';

export type IpoStage = 'Pre-IPO' | 'Bookbuilding' | 'Offering' | 'Listed';

export type IpoDataStatus = 'Prospektus Resmi' | 'Filing Publik' | 'Estimasi Indikatif' | 'Otomatis Live';

export interface IpoFounder {
  name: string;
  role: string;
  background: string;
  ownershipPostIpo?: string;
  priorTrackRecord: string;
  linkedInOrSource?: string;
}

export interface IpoMilestone {
  year: string;
  title: string;
  detail: string;
  type: 'founding' | 'funding' | 'product' | 'expansion' | 'financial' | 'regulatory';
}

export interface IpoProceedItem {
  label: string;
  percent: number;
  detail: string;
}

export interface IpoFinancialYear {
  period: string;
  revenue: number; // in currencyUnit (e.g. Miliar Rp or Juta USD)
  ebitda?: number;
  netIncome: number;
  totalDebt?: number;
  equity?: number;
  marginPct?: number;
  note?: string;
}

export interface IpoPeerMetric {
  ticker: string;
  name: string;
  market: string;
  pe?: string;
  pb?: string;
  evSales?: string;
  growthPct?: string;
  marginPct?: string;
  isSubject?: boolean;
}

export interface IpoTimelineStep {
  label: string;
  date: string;
  status: 'done' | 'active' | 'upcoming';
}

export interface IpoScorecard {
  fundamental: number; // 0-100
  valuation: number;
  underwriter: number;
  industryGrowth: number;
  governance: number;
  liquidityRisk: number; // higher = better/safer liquidity profile
}

export interface IpoOfferingDetails {
  priceLow: number;
  priceHigh: number;
  finalPrice?: number;
  currency: IpoCurrency;
  lotSize: number; // 100 for IDX, 1 for US
  sharesOfferedLabel: string;
  freeFloatPct: number;
  grossProceedsLabel: string;
  impliedValuationLabel: string;
  marketCapLabel: string;
  boardOrExchange: string;
  shariaStatus?: 'Syariah' | 'Non-Syariah' | 'Review OJK';
  lockUpPeriod: string;
  greenshoeOption: string;
  dividendPolicy: string;
  warrantInfo?: string;
  underwriters: Array<{
    name: string;
    role: string;
    trackRecord: string;
  }>;
  auditor?: string;
  legalCounsel?: string;
}

export interface IpoItem {
  id: string;
  ticker: string;
  yahooSymbol?: string; // e.g. RATU.JK or CRWV for live post-IPO quote
  companyName: string;
  shortTagline: string;
  market: IpoMarket;
  country?: string;
  countryCode?: string;
  region?: IpoRegion;
  exchange: string;
  sector: string;
  subSector: string;
  stage: IpoStage;
  dataStatus: IpoDataStatus;
  listingDate?: string; // YYYY-MM-DD or indicative quarter
  bookbuildingWindow: string;
  offeringWindow: string;
  hqLocation: string;
  websiteUrl: string;
  prospectusUrl: string;
  prospectusSourceLabel: string;
  officialRegistrationUrl?: string;
  summary: string;
  businessModel: string;
  competitiveMoat: string[];
  revenueMix: Array<{ segment: string; percent: number }>;
  supportingNarratives: Array<{
    headline: string;
    catalyst: string;
    horizon: 'Jangka Pendek' | 'Menengah' | 'Struktural';
  }>;
  macroTailwinds: string[];
  tamNote: string;
  bullCase: string[];
  bearCase: string[];
  riskFactors: Array<{
    category: string;
    severity: 'Tinggi' | 'Menengah' | 'Rendah';
    description: string;
  }>;
  useOfProceeds: IpoProceedItem[];
  offering: IpoOfferingDetails;
  timeline: IpoTimelineStep[];
  financialUnitLabel: string; // e.g. "Miliar IDR" or "Juta USD"
  financials: IpoFinancialYear[];
  peers: IpoPeerMetric[];
  founders: IpoFounder[];
  majorShareholders: Array<{ name: string; postIpoPct: string; note: string }>;
  milestones: IpoMilestone[];
  scorecard: IpoScorecard;
  analystVerdict: string;
  keyQuestion: string;
  isCustom?: boolean;
  isAutoDetected?: boolean;
  autoDetectedAt?: string;
  autoSourceLabel?: string;
  createdAt?: string;
}

export interface IpoLiveQuote {
  symbol: string;
  price: number;
  changePct: number;
  currency: string;
  marketState?: string;
  updatedAt: string;
}

export interface IpoLiveNewsItem {
  title: string;
  link: string;
  pubDate: string;
  source: string;
  market: 'IDX' | 'Global';
  country?: string;
  region?: string;
  snippet?: string;
}

export interface IpoWatchlistEntry {
  ipoId: string;
  addedAt: string;
  targetEntryPrice: string;
  plannedLots: string;
  note: string;
  alertStage: boolean;
}
