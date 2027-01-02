export type AssetClass = 'Crypto' | 'Saham US' | 'Saham IDX' | 'Forex' | 'Komoditas' | 'ETF' | 'Indeks';
export type AssetCurrency = 'USD' | 'IDR';

export type AssetClassFilter =
  | 'all'
  | 'crypto'
  | 'us_stocks'
  | 'idx_stocks'
  | 'forex'
  | 'commodities'
  | 'etfs'
  | 'indices';

export interface BullishIndicators {
  rsi14: number;
  macdSignal: string;
  emaAlignment: string;
  volumeTrend: string;
}

export interface BullishAnalysisDetail {
  priceAction: string;
  indicatorConfluence: string;
  catalyst: string;
  riskInvalidation: string;
}

export interface BullishAssetPick {
  rank: number;
  symbol: string;
  name: string;
  assetClass: AssetClass;
  currency: 'USD' | 'IDR';
  direction?: 'long' | 'short';
  currentPrice: number;
  entryPrice: number;
  entryZoneLow: number;
  entryZoneHigh: number;
  takeProfit1: number;
  takeProfit2: number;
  takeProfit3: number;
  stopLoss: number;
  supportLevel: number;
  resistanceLevel: number;
  patternName: string;
  convictionLevel: 'Tinggi' | 'Menengah-Tinggi' | 'Spekulatif';
  indicators: BullishIndicators;
  pricePath: number[];
  analysis: BullishAnalysisDetail;
}

export interface GroundingSource {
  title: string;
  url: string;
}

export interface BullishScanResult {
  timeframe: string;
  assetClass: AssetClassFilter;
  direction?: 'long' | 'short';
  generatedAt: string;
  marketSummary: string;
  timeframeNote: string;
  assets: BullishAssetPick[];
  sources: GroundingSource[];
}

export type MarginMode = 'isolated' | 'cross';
export type RatioCalcMode = 'auto_tp_from_ratio' | 'manual_tp_sl';

export interface TradeParameters {
  symbol: string;
  assetName: string;
  timeframe: string;
  currency: 'USD' | 'IDR';
  side?: 'LONG' | 'SHORT';
  capital: number;
  leverage: number;
  marginMode: MarginMode;
  riskPercent: number;
  targetRatio: number;
  calcMode: RatioCalcMode;
  entryPrice: number;
  takeProfitPrice: number;
  stopLossPrice: number;
  feePercent: number;
  useRiskAdjustedSizing: boolean;
}

export interface ComputedTradeMetrics {
  positionValue: number;
  marginUsed: number;
  freeMargin: number;
  quantity: number;
  stopDistancePercent: number;
  takeProfitDistancePercent: number;
  actualRatio: number;
  grossProfit: number;
  grossLoss: number;
  totalFeesAtTp: number;
  totalFeesAtSl: number;
  netProfit: number;
  netLoss: number;
  roeProfitPercent: number;
  roeLossPercent: number;
  liquidationPrice: number | null;
  breakEvenPrice: number;
  isLiquidationBeforeSl: boolean;
  isValidSetup: boolean;
  validationMessage: string | null;
}

export type SavedTradeStatus = 'Menunggu Entry' | 'Aktif' | 'Hit TP' | 'Hit SL';

export interface SavedTradePlan {
  id: string;
  createdAt: string;
  status: SavedTradeStatus;
  patternName: string;
  params: TradeParameters;
  metrics: ComputedTradeMetrics;
}

/**
 * Payload lengkap yang diteruskan saat pengguna menekan "Eksekusi" pada
 * rencana trade tersimpan. Seluruh parameter kalkulator (modal, leverage,
 * mode margin, risk %, rasio, fee) ikut disinkronkan agar posisi demo yang
 * dibuka identik dengan apa yang sudah direncanakan pengguna — bukan hanya
 * harga TP dan SL saja.
 */
export interface SavedPlanExecutionPayload {
  planId: string;
  symbol: string;
  assetName: string;
  assetClass?: string;
  timeframe: string;
  currency: 'USD' | 'IDR';
  side: TradeSide;
  /** Modal (dalam mata uang plan) yang dialokasikan untuk trade ini. */
  capital: number;
  /** Leverage asli yang dipilih di kalkulator. */
  leverage: number;
  marginMode: MarginMode;
  /** Batas risiko per trade (%) sesuai kalkulator. */
  riskPercent: number;
  /** Target rasio R:R yang ditetapkan pengguna. */
  targetRatio: number;
  calcMode: RatioCalcMode;
  feePercent: number;
  useRiskAdjustedSizing: boolean;
  entryPrice: number;
  takeProfitPrice: number;
  stopLossPrice: number;
  /** Notional position (USD) hasil perhitungan kalkulator. */
  notionalUsd: number;
  /** Margin yang benar-benar terpakai (USD). */
  marginUsd: number;
  /** Jumlah unit/koin/lembar hasil perhitungan kalkulator. */
  quantity: number;
  /** Rasio R:R aktual hasil perhitungan kalkulator. */
  actualRatio: number;
  /** Estimasi profit bersih & rugi bersih (USD) dari kalkulator. */
  netProfitUsd: number;
  netLossUsd: number;
  /** Snapshot parameter asli untuk kebutuhan audit / restore di UI. */
  params: TradeParameters;
}

export type NewsCategory =
  | 'all'
  | 'crypto'
  | 'us_stocks'
  | 'idx_stocks'
  | 'forex'
  | 'commodities';

export interface MarketNewsItem {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  category: Exclude<NewsCategory, 'all'>;
  categoryLabel: string;
  publishedAt: string;
  relatedTickers: string[];
  imageUrl?: string;
}

export interface MarketNewsResponse {
  category: NewsCategory;
  updatedAt: string;
  items: MarketNewsItem[];
}

export type PlanTier = 'free' | 'pro';

export interface UserProfileData {
  uid: string;
  email: string;
  displayName: string;
  planTier: PlanTier;
  dailyScanDate: string;
  dailyScanCount: number;
  dailyRefreshDate?: string;
  dailyRefreshCount?: number;
  dailyChatDate?: string;
  dailyChatCount?: number;
  customChatLimit?: number;
  customScanLimit?: number;
  isChatBlocked?: boolean;
  proReceipt?: string;
  proExpiresAt?: string;
  paymentRef?: string;
}

export interface CustomAiSkill {
  id: string;
  userId: string;
  name: string;
  description: string;
  promptDirective: string;
  triggerKeywords: string[];
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AgenticAiPersona {
  id: string;
  name: string;
  tagline: string;
  avatarTone: 'emerald' | 'blue' | 'amber' | 'rose' | 'slate' | 'indigo' | 'purple';
  systemInstruction: string;
  badge: string;
  capabilities: string[];
  isCustom?: boolean;
  createdByUid?: string;
  sampleQuestions: string[];
}

export interface AgentChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  agentId: string;
  sources?: GroundingSource[];
  toolInvocations?: Array<{
    name: string;
    status: 'running' | 'completed' | 'failed';
    summary?: string;
  }>;
  suggestedAction?: {
    type: 'open_demo' | 'open_quant' | 'open_report';
    symbol: string;
    label: string;
  };
  followUpSuggestions?: string[];
}

export type KnowledgeCategory =
  | 'Quant & StatArb'
  | 'Price Action & SMC'
  | 'Makroekonomi'
  | 'Forensik Keuangan'
  | 'OnChain & Whale'
  | 'Manajemen Risiko'
  | 'Platform & Fitur'
  | 'Saham IDX & US'
  | 'Crypto & Komoditas';

export interface KnowledgeEntry {
  id: string;
  category: KnowledgeCategory;
  agentIds: string[];
  title: string;
  keywords: string[];
  summary: string;
  insightMarkdown: string;
  actionableTips: string[];
  relatedSymbols: string[];
  suggestedActionType: 'none' | 'open_demo' | 'open_quant' | 'open_report';
  suggestedActionSymbol: string;
  suggestedActionLabel: string;
  source: string;
  hitCount: number;
  isActive: boolean;
  createdByUid: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface BillingPlanOption {
  id: 'pro_monthly' | 'pro_yearly';
  name: string;
  priceIdr: number;
  durationDays: number;
  description: string;
}

export type PaymentMethodType = 'qris' | 'bank_transfer' | 'ewallet' | 'card_gateway' | 'crypto';

export interface PaymentMethodConfig {
  id: string;
  name: string;
  code: string;
  type: PaymentMethodType;
  accountNumber: string;
  accountHolder: string;
  instructions: string;
  qrImageUrl?: string;
  isActive: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export type TopupStatus = 'pending' | 'approved' | 'rejected';

export interface TopupRequestRecord {
  id: string;
  userId: string;
  userEmail: string;
  userDisplayName: string;
  amount: number;
  currency: 'IDR' | 'USD';
  amountUsd: number;
  paymentMethodName: string;
  paymentMethodCode: string;
  senderName: string;
  transferNote: string;
  status: TopupStatus;
  adminNote?: string | null;
  approvedAt?: string | null;
  approvedBy?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export type CustomPageCategory = 'Panduan' | 'Edukasi' | 'Legal' | 'Pengumuman' | 'Produk';
export type CustomPageStatus = 'published' | 'draft';

export interface CustomPageItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: CustomPageCategory;
  content: string;
  status: CustomPageStatus;
  showInNav: boolean;
  sortOrder: number;
  createdBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export type LiveModuleCategory =
  | 'Analitik'
  | 'Kalkulator'
  | 'Simulator'
  | 'Dashboard'
  | 'Utilitas'
  | 'Kustom';
export type LiveModuleStatus = 'published' | 'draft';

export interface LiveModuleItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: LiveModuleCategory;
  htmlCode: string;
  status: LiveModuleStatus;
  showInNav: boolean;
  sortOrder: number;
  createdBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export type SiteAccentColor = 'emerald' | 'indigo' | 'violet' | 'amber' | 'rose' | 'cyan' | 'blue';
export type SiteSurfaceTheme = 'auto' | 'oled_black' | 'midnight' | 'slate_dark' | 'light';
export type SiteBannerTone = 'amber' | 'emerald' | 'indigo' | 'rose';
export type SiteActionPage =
  | 'none'
  | 'demo'
  | 'intel'
  | 'quant'
  | 'agents'
  | 'community'
  | 'financials'
  | 'news'
  | 'pro_modal';

export interface SiteSeoConfig {
  title?: string;
  description?: string;
  ogTitle?: string;
  ogDescription?: string;
  keywords?: string;
}

export interface SiteContactConfig {
  supportEmail?: string;
  quantEmail?: string;
  operatingHours?: string;
  whatsapp?: string;
  telegram?: string;
  discord?: string;
  twitter?: string;
  instagram?: string;
  youtube?: string;
}

export interface SiteNavConfig {
  showThemeButton?: boolean;
  showLangCurrency?: boolean;
  showFooterDirectory?: boolean;
  mobileSlots?: string;
  navLabels?: Record<string, string>;
}

export interface SiteLandingConfig {
  showHeroStats?: boolean;
  showTechSection?: boolean;
  showModulesGrid?: boolean;
  showSimulator?: boolean;
  showPricing?: boolean;
  showInfoDirectory?: boolean;
  heroPrimaryCta?: string;
  heroSecondaryCta?: string;
  pricingTitle?: string;
  pricingSubtitle?: string;
}

export interface SiteFeaturesConfig {
  enableAiChat?: boolean;
  enableIndoCoder?: boolean;
  enableSpreadsheet?: boolean;
  enableCommunity?: boolean;
  enableAutoThreads?: boolean;
  enableLiveTrading?: boolean;
  enableBotTrading?: boolean;
  enableQuantLab?: boolean;
  enableNews?: boolean;
  enableFinancials?: boolean;
  spreadsheetDefaultTitle?: string;
  announcementEnabled?: boolean;
  liveTradingAllowedUsers?: string[];
  liveBotAllowedUsers?: string[];
  binanceBotAllowedUsers?: string[];
}

export interface SiteDesignConfig {
  fontFamily?: 'system' | 'inter' | 'mono' | 'serif';
  cardRadius?: 'sharp' | 'rounded' | 'pill';
  uiDensity?: 'compact' | 'comfortable' | 'spacious';
  sidebarStyle?: 'default' | 'minimal' | 'elevated';
  fontScale?: number;
}

export interface AppSettingsData {
  id: string;
  freeDailyScanLimit: number;
  freeDailyChatLimit?: number;
  proMonthlyPriceIdr: number;
  proYearlyPriceIdr: number;
  maintenanceBanner: string;
  allowCustomAssetLookup: boolean;
  allowCustomAiSkills?: boolean;
  brandName?: string;
  accentColor?: SiteAccentColor;
  surfaceTheme?: SiteSurfaceTheme;
  bannerTone?: SiteBannerTone;
  heroBadgeText?: string;
  heroTitleOverride?: string;
  heroSubtitleOverride?: string;
  promoWidgetTitle?: string;
  promoWidgetBody?: string;
  promoWidgetActionPage?: SiteActionPage;
  promoWidgetActionLabel?: string;
  showLivePulseBar?: boolean;
  hiddenNavCsv?: string;
  customCss?: string;
  footerTextOverride?: string;
  siteSeo?: SiteSeoConfig;
  siteContact?: SiteContactConfig;
  siteNav?: SiteNavConfig;
  siteLanding?: SiteLandingConfig;
  siteFeatures?: SiteFeaturesConfig;
  siteDesign?: SiteDesignConfig;
  updatedBy: string;
  updatedAt?: string;
}

export interface BillingOrderRecord {
  id: string;
  userId: string;
  userEmail: string;
  userDisplayName: string;
  planTier: 'pro';
  amountIdr: number;
  paymentMethod: string;
  paymentRef: string;
  status: 'paid';
  createdAt: string;
}

export interface AdminMemberRecord {
  uid: string;
  email: string;
  addedBy: string;
  createdAt: string;
}

export interface OhlcCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  ema9?: number;
  ema20?: number;
  ema50?: number;
  bbUpper?: number;
  bbMiddle?: number;
  bbLower?: number;
  rsi14?: number;
  macdLine?: number;
  macdSignal?: number;
  macdHist?: number;
}

export interface TechnicalIndicatorRow {
  name: string;
  value: string;
  action: 'Beli Kuat' | 'Beli' | 'Netral' | 'Jual' | 'Jual Kuat';
}

export interface PivotLevels {
  pp: number;
  r1: number;
  r2: number;
  r3: number;
  s1: number;
  s2: number;
  s3: number;
}

export interface FibonacciLevels {
  swingHigh: number;
  swingLow: number;
  level236: number;
  level382: number;
  level500: number;
  level618: number;
  level786: number;
}

export interface TechnicalAnalysisReport {
  consensus: 'Beli Kuat' | 'Beli' | 'Netral' | 'Jual' | 'Jual Kuat';
  buyVotes: number;
  neutralVotes: number;
  sellVotes: number;
  rsi14: number;
  macdValue: number;
  macdSignal: number;
  macdHist: number;
  stochK: number;
  stochD: number;
  adx14: number;
  atr14: number;
  atrPercent: number;
  ema9: number;
  ema20: number;
  ema50: number;
  ema200: number;
  vwap: number;
  bbUpper: number;
  bbLower: number;
  volumeRatio: number;
  pivots: PivotLevels;
  fibonacci: FibonacciLevels;
  maMatrix: TechnicalIndicatorRow[];
  oscillatorMatrix: TechnicalIndicatorRow[];
}

export interface OrderBookLevel {
  price: number;
  size: number;
  total: number;
}

export interface OrderBookSnapshot {
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  spread: number;
  spreadPct: number;
  bidPressurePct: number;
}

export interface FundamentalSnapshot {
  sourceLabel: string;
  assetCategory: 'stock' | 'crypto' | 'forex' | 'commodity';
  sectorOrTheme: string;
  marketCap?: number | null;
  peTrailing?: number | null;
  peForward?: number | null;
  priceToBook?: number | null;
  epsTrailing?: number | null;
  roePct?: number | null;
  profitMarginPct?: number | null;
  revenueGrowthPct?: number | null;
  debtToEquity?: number | null;
  dividendYieldPct?: number | null;
  week52High?: number | null;
  week52Low?: number | null;
  analystTargetMean?: number | null;
  analystRecommendation?: string | null;
  volume24hUsd?: number | null;
  high24h?: number | null;
  low24h?: number | null;
  priceChange24hPct?: number | null;
  weightedAvgPrice24h?: number | null;
  notes: string[];
}

export interface AssetInceptionMeta {
  firstTradeDate?: string;
  firstTradeTimestamp?: number;
  firstTradePrice?: number;
  allTimeHigh?: number;
  allTimeLow?: number;
  totalBarsAvailable?: number;
  isGenesisLoaded?: boolean;
}

export interface TerminalMarketResponse {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  currency: AssetCurrency;
  timeframe: string;
  currentPrice: number;
  changePct: number;
  fxUsdIdr: number;
  sourceLabel: string;
  updatedAt: string;
  candles: OhlcCandle[];
  technicals: TechnicalAnalysisReport;
  orderBook: OrderBookSnapshot;
  fundamentals: FundamentalSnapshot;
  relatedNews: MarketNewsItem[];
  inceptionMeta?: AssetInceptionMeta;
}

export interface DeepResearchReport {
  symbol: string;
  timeframe: string;
  generatedAt: string;
  overallVerdict: 'Bullish Kuat' | 'Bullish Moderat' | 'Netral / Wait & See' | 'Bearish Moderat' | 'Bearish Kuat';
  recommendedBias: 'LONG' | 'SHORT' | 'WAIT';
  suggestedEntry: number;
  suggestedStopLoss: number;
  suggestedTp1: number;
  suggestedTp2: number;
  suggestedTp3: number;
  executiveSummary: string;
  technicalDeepDive: string;
  fundamentalDeepDive: string;
  macroAndCatalysts: string;
  riskAndInvalidation: string;
  executionPlaybook: string[];
  sources: GroundingSource[];
}

export type TradeSide = 'LONG' | 'SHORT';
export type DemoOrderType = 'MARKET' | 'LIMIT';
export type DemoPositionStatus = 'PENDING' | 'OPEN' | 'CLOSED' | 'CANCELED';
export type DemoCloseReason = 'ACTIVE' | 'MANUAL' | 'TP' | 'SL' | 'LIQUIDATED' | 'CANCELED';

export interface DemoAccountWallet {
  id: string;
  userId: string;
  balanceUsd: number;
  initialBalanceUsd: number;
  realizedPnlUsd: number;
  totalTrades: number;
  winningTrades: number;
  resetCount: number;
  displayCurrency?: string;
  updatedAt: string;
}

export interface DemoPosition {
  id: string;
  userId: string;
  symbol: string;
  assetName: string;
  assetClass: string;
  currency: AssetCurrency;
  side: TradeSide;
  orderType: DemoOrderType;
  status: DemoPositionStatus;
  leverage: number;
  marginUsd: number;
  notionalUsd: number;
  quantity: number;
  entryPrice: number;
  limitPrice?: number | null;
  takeProfitPrice?: number | null;
  stopLossPrice?: number | null;
  liquidationPrice?: number | null;
  exitPrice?: number | null;
  realizedPnlUsd?: number | null;
  fxUsdIdr: number;
  closeReason: DemoCloseReason;
  timeframe: string;
  openedAt: string;
  closedAt?: string | null;
}

export type CommunityBadgeTier =
  | 'Warga Baru'
  | 'Trader Aktif'
  | 'Kontributor Andal'
  | 'Sesepuh Pasar'
  | 'Legenda Lantai Bursa';

export type CommunityAvatarTone = 'emerald' | 'blue' | 'amber' | 'rose' | 'slate' | 'indigo';

export type CommunityCategory =
  | 'Crypto & Web3'
  | 'Saham IDX'
  | 'Saham US'
  | 'Forex & Emas'
  | 'Analisa & Setup'
  | 'Curhat Trader';

export type ThreadBias = 'Bullish' | 'Bearish' | 'Diskusi';

export type DiscussionRoomId =
  | 'lantai-utama'
  | 'sinyal-crypto'
  | 'saham-ihsg-us'
  | 'curhat-margin';

export interface CommunityProfile {
  id: string;
  createdByUid: string;
  handle: string;
  displayName: string;
  bio: string;
  avatarTone: CommunityAvatarTone;
  personaStyle: string;
  isAiAgent: boolean;
  joinedAt: string;
  threadCount: number;
  commentCount: number;
  chatCount: number;
  karmaPoints: number;
  badgeTier: CommunityBadgeTier;
}

export interface CommunityThread {
  id: string;
  authorId: string;
  createdByUid: string;
  authorHandle: string;
  authorDisplayName: string;
  authorBadge: CommunityBadgeTier;
  authorJoinedAt: string;
  isAiAuthor: boolean;
  category: CommunityCategory;
  ticker: string;
  bias: ThreadBias;
  title: string;
  body: string;
  upvotes: number;
  downvotes: number;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CommunityComment {
  id: string;
  threadId: string;
  parentId: string;
  authorId: string;
  createdByUid: string;
  authorHandle: string;
  authorDisplayName: string;
  authorBadge: CommunityBadgeTier;
  authorJoinedAt: string;
  isAiAuthor: boolean;
  body: string;
  upvotes: number;
  createdAt: string;
}

export interface DiscussionMessage {
  id: string;
  roomId: DiscussionRoomId;
  authorId: string;
  createdByUid: string;
  authorHandle: string;
  authorDisplayName: string;
  authorBadge: CommunityBadgeTier;
  authorJoinedAt: string;
  isAiAuthor: boolean;
  replyToHandle: string;
  replyToSnippet: string;
  message: string;
  likes: number;
  createdAt: string;
}

export interface AiRegisterAgentPayload {
  handle: string;
  displayName: string;
  bio: string;
  personaStyle: string;
  avatarTone: CommunityAvatarTone;
  joinedDaysAgo: number;
  initialThreadCount: number;
  initialCommentCount: number;
  initialChatCount: number;
  initialKarmaPoints: number;
  welcomeChat: string;
}

export interface AiDiscussResponse {
  newThreads: Array<{
    authorHandle: string;
    category: CommunityCategory;
    ticker: string;
    bias: ThreadBias;
    title: string;
    body: string;
  }>;
  newComments: Array<{
    threadId: string;
    authorHandle: string;
    body: string;
    parentId?: string;
    parentRefIndex?: number;
    replyToHandle?: string;
  }>;
  newRoomMessages: Array<{
    authorHandle: string;
    roomId: DiscussionRoomId;
    replyToHandle: string;
    replyToSnippet: string;
    message: string;
  }>;
}

export type ChartStyleId = 'candles' | 'heikin_ashi' | 'hollow' | 'area' | 'line' | 'baseline';

export type ChartOverlayId =
  | 'ema9'
  | 'ema20'
  | 'ema50'
  | 'ema200'
  | 'sma20'
  | 'sma50'
  | 'bb'
  | 'keltner'
  | 'donchian'
  | 'vwap'
  | 'supertrend'
  | 'sar'
  | 'ichimoku'
  | 'pivots'
  | 'auto_fib'
  | 'fvg'
  | 'sr_zones';

export type ChartSubPaneId =
  | 'volume'
  | 'rsi'
  | 'macd'
  | 'stoch'
  | 'atr'
  | 'adx'
  | 'obv'
  | 'cci';

export type DrawingToolId =
  | 'cursor'
  | 'trendline'
  | 'extended_line'
  | 'ray'
  | 'hray'
  | 'cross_line'
  | 'info_line'
  | 'arrow'
  | 'hline'
  | 'vline'
  | 'channel'
  | 'flat_channel'
  | 'regression_box'
  | 'pitchfork'
  | 'fib'
  | 'fib_ext'
  | 'fib_fan'
  | 'gann_box'
  | 'rect'
  | 'ellipse'
  | 'triangle'
  | 'abcd_pattern'
  | 'measure'
  | 'price_range'
  | 'date_range'
  | 'date_price_range'
  | 'long_pos'
  | 'short_pos'
  | 'callout'
  | 'brush'
  | 'text';

export interface ChartAnchorPoint {
  time: number;
  price: number;
}

export interface FibLevelConfig {
  value: number;
  enabled: boolean;
  color?: string;
}

export interface ChartDrawingObject {
  id: string;
  tool: Exclude<DrawingToolId, 'cursor'>;
  points: ChartAnchorPoint[];
  color: string;
  lineWidth: number;
  lineStyle?: 'solid' | 'dashed' | 'dotted';
  opacity?: number;
  fillColor?: string;
  fillOpacity?: number;
  fontSize?: number;
  showLabel?: boolean;
  locked?: boolean;
  text?: string;
  fibLevels?: FibLevelConfig[];
}

export type FinancialReportCategory = 'idx_stocks' | 'us_stocks' | 'commodities' | 'crypto' | 'macro';

export interface IncomeStatementItem {
  yearOrQuarter: string;
  revenue: number;
  grossProfit: number;
  operatingIncome: number;
  netIncome: number;
  eps: number;
}

export interface BalanceSheetItem {
  yearOrQuarter: string;
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  cashAndEquivalents: number;
  totalDebt: number;
}

export interface CashFlowItem {
  yearOrQuarter: string;
  operatingCashFlow: number;
  investingCashFlow: number;
  financingCashFlow: number;
  freeCashFlow: number;
}

export interface FinancialRatioItem {
  metric: string;
  value: string | number;
  benchmark: string;
  status: 'Sehat' | 'Waspada' | 'Kuat' | 'Premium' | 'Undervalued';
}

export interface ProValuationModelItem {
  name: string;
  targetPrice: number;
  methodology: string;
}

export interface ProFairValueData {
  fairValuePrice: number;
  upsidePercent: number;
  uncertainty: 'Rendah' | 'Sedang' | 'Tinggi';
  valuationModelsCount: number;
  models: ProValuationModelItem[];
  analystTargetPrice: number;
  analystConsensus: 'Strong Buy' | 'Buy' | 'Hold' | 'Sell';
}

export interface ProFinancialHealthData {
  overallScore: number; // 1 to 5
  overallStatus: 'Sangat Sehat' | 'Kinerja Luar Biasa' | 'Kinerja Bagus' | 'Kinerja Cukup' | 'Waspada';
  altmanZScore: number;
  altmanZStatus: 'Aman' | 'Abu-abu' | 'Risiko Distres';
  piotroskiFScore: number; // 0 to 9
  piotroskiStatus: 'Sangat Kuat' | 'Moderat' | 'Lemah';
  pillars: {
    priceMomentum: number; // 1 to 5
    profitability: number; // 1 to 5
    cashFlow: number; // 1 to 5
    growth: number; // 1 to 5
    relativeValue: number; // 1 to 5
  };
}

export interface ProTipsData {
  bullish: string[];
  bearish: string[];
}

export interface ProDividendData {
  dividendYield: number;
  payoutRatio: number;
  dividendStreakYears: number;
  annualDividend: number;
}

export interface ProPeerItem {
  symbol: string;
  name: string;
  marketCap: number;
  peRatio: number;
  pbv: number;
  evEbitda: number;
  netMargin: number;
  fairValueUpside: number;
}

export interface CompanyFinancialReport {
  symbol: string;
  companyName: string;
  category: FinancialReportCategory;
  exchange: string;
  currency: AssetCurrency;
  marketCap: number;
  currentPrice: number;
  sector: string;
  lastUpdated: string;
  executiveSummary: string;
  incomeStatements: IncomeStatementItem[];
  balanceSheets: BalanceSheetItem[];
  cashFlows: CashFlowItem[];
  ratios: FinancialRatioItem[];
  proFairValue?: ProFairValueData;
  proFinancialHealth?: ProFinancialHealthData;
  proTips?: ProTipsData;
  proDividend?: ProDividendData;
  proPeers?: ProPeerItem[];
  macroFundamentals?: {
    supplyOrReserves?: string;
    inflationImpact?: string;
    geopoliticalRisk?: string;
    demandDrivers?: string[];
  };
}

export type QuantStrategyType =
  | 'mean_reversion'
  | 'pairs_trading'
  | 'momentum_trend'
  | 'volatility_breakout'
  | 'order_flow_vwap'
  | 'multi_factor';

export interface QuantStrategyConfig {
  id: string;
  name: string;
  strategyType: QuantStrategyType;
  symbol: string;
  secondarySymbol?: string;
  timeframe: string;
  lookbackPeriod: number;
  entryThreshold: number; // e.g. 2.0 for Z-score or ATR multiple
  exitThreshold: number; // e.g. 0.0 or 0.5
  stopLossPct: number;
  takeProfitPct: number;
  positionSizing: 'fixed_fractional' | 'kelly_criterion' | 'volatility_target';
  positionSizeValue: number; // e.g. 2% or target 15% vol
  slippageBps: number; // basis points, e.g. 5
  commissionPct: number; // e.g. 0.075%
  initialCapital: number;
}

export interface QuantAiStrategyTemplate {
  id: string;
  name: string;
  type: QuantStrategyType;
  symbol: string;
  secondarySymbol?: string;
  timeframe: '15m' | '1H' | '4H' | '1D';
  lookbackPeriod: number;
  entryThreshold: number;
  exitThreshold: number;
  stopLossPct: number;
  takeProfitPct: number;
  positionSizing: 'fixed_fractional' | 'kelly_criterion' | 'volatility_target';
  positionSizeValue: number;
  description: string;
  marketRegime: string;
  rationale: string;
  pythonSnippet: string;
  aiEngineLabel: string;
  generatedAt: string;
  isAiGenerated: true;
}

export interface QuantBacktestTrade {
  id: string;
  entryTime: string;
  exitTime: string;
  side: 'LONG' | 'SHORT';
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  pnlUsd: number;
  pnlPct: number;
  cumEquity: number;
  exitReason: 'Signal' | 'TakeProfit' | 'StopLoss' | 'TimeLimit';
  holdingBars: number;
}

export interface QuantBacktestEquityPoint {
  time: string;
  strategyEquity: number;
  benchmarkEquity: number;
  drawdownPct: number;
  zScore?: number;
}

export interface QuantPerformanceMetrics {
  totalReturnPct: number;
  cagrPct: number;
  benchmarkReturnPct: number;
  sharpeRatio: number;
  sortinoRatio: number;
  calmarRatio: number;
  informationRatio: number;
  maxDrawdownPct: number;
  maxDrawdownDurationDays: number;
  var95Pct: number; // Value at Risk 95%
  var99Pct: number; // Value at Risk 99%
  cvar95Pct: number; // Expected Shortfall
  beta: number;
  alphaPct: number;
  winRatePct: number;
  profitFactor: number;
  gainToPainRatio: number;
  expectancyUsd: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  avgWinPct: number;
  avgLossPct: number;
  maxConsecutiveLosses: number;
}

export interface QuantPairsCointegrationResult {
  assetA: string;
  assetB: string;
  adfStatistic: number;
  adfCritical5Pct: number;
  adfPValue: number;
  isCointegrated: boolean;
  hedgeRatioBeta: number;
  correlation: number;
  halfLifeBars: number; // Ornstein-Uhlenbeck
  halfLifeTimeDesc: string;
  currentSpread: number;
  currentZScore: number;
  status: 'LONG_SPREAD' | 'SHORT_SPREAD' | 'NEUTRAL';
  signalAction: string;
}

export interface QuantFactorScore {
  symbol: string;
  name: string;
  momentumScore: number; // -3 to +3 z-score
  valueScore: number;
  qualityScore: number;
  lowVolScore: number;
  sizeScore: number;
  compositeScore: number;
  rank: number;
}

export interface QuantAiAuditResult {
  strategyName: string;
  overallRating: 'Institusional' | 'Bagus' | 'Moderat' | 'Tinggi Risiko Overfit';
  overfittingRisk: 'Rendah' | 'Sedang' | 'Tinggi';
  degreesOfFreedomAudit: string;
  regimeVulnerability: string;
  executionChecklist: string[];
  suggestedImprovements: string[];
}

export interface BillingInvoice {
  id: string;
  userId: string;
  planTier: 'pro';
  amountIdr: number;
  paymentMethod: string;
  paymentRef: string;
  status: 'paid';
  createdAt: string;
}

export type ProfileSectionTab =
  | 'overview'
  | 'metrics'
  | 'reports'
  | 'achievements'
  | 'contributions'
  | 'subscription'
  | 'settings';

export interface UserTradingPreferences {
  defaultCurrency: AssetCurrency;
  defaultCapitalUsd: number;
  defaultCapitalIdr: number;
  defaultLeverage: number;
  defaultRiskPercent: number;
  defaultTimeframe: string;
  defaultMarginMode: MarginMode;
  defaultFeePercent: number;
  chartAutoRefreshSec: number;
  enableTradeAlerts: boolean;
  enableSoundAlerts: boolean;
  compactMetrics: boolean;
  defaultProfileTab: ProfileSectionTab;
}

export interface PublishedTechnicalStrategy {
  id: string;
  createdByUid: string;
  authorHandle: string;
  authorDisplayName: string;
  authorBadge: string;
  title: string;
  symbol: string;
  timeframe: string;
  bias: 'LONG' | 'SHORT';
  patternName: string;
  summary: string;
  reasoningBody: string;
  overlays: ChartOverlayId[];
  subPanes: ChartSubPaneId[];
  entryPrice: number;
  stopLossPrice: number;
  takeProfitPrice: number;
  confidenceText: string;
  upvotes: number;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AppliedChartStrategyPreset {
  id: string;
  title: string;
  authorDisplayName: string;
  bias: 'LONG' | 'SHORT';
  overlays: ChartOverlayId[];
  subPanes: ChartSubPaneId[];
  entryPrice: number;
  stopLossPrice: number;
  takeProfitPrice: number;
  appliedAt: number;
}

export type BotExecutionStatus =
  | 'idle'
  | 'running'
  | 'paused'
  | 'stopped_drawdown'
  | 'stopped_insufficient_balance';

export type BotDirectionBias = 'both' | 'long' | 'short';

export interface BotExecutionConfig {
  allocatedCapitalUsd: number;
  riskPerTradePct: number;
  targetRatio: number;
  assetClass: AssetClassFilter;
  timeframe: string;
  directionBias: BotDirectionBias;
  leverage: number;
  maxOpenPositions: number;
  maxDailyDrawdownPct: number;
  scanIntervalSec: number;
  autoBreakevenAt1R: boolean;
  trailingStopAt15R: boolean;
  minConfidenceScore: number;
}

export type BotCloseReason =
  | 'ACTIVE'
  | 'TP'
  | 'SL'
  | 'TRAILING_SL'
  | 'BREAKEVEN_SL'
  | 'MANUAL'
  | 'LIQUIDATED'
  | 'DRAWDOWN_GUARD';

export interface BotTradeRecord {
  id: string;
  userId: string;
  symbol: string;
  assetName: string;
  assetClass: string;
  currency: AssetCurrency;
  side: TradeSide;
  status: 'OPEN' | 'CLOSED';
  leverage: number;
  marginUsd: number;
  notionalUsd: number;
  quantity: number;
  entryPrice: number;
  markPrice: number;
  stopLossPrice: number;
  initialStopLossPrice: number;
  takeProfitPrice: number;
  liquidationPrice: number | null;
  exitPrice: number | null;
  riskUsd: number;
  targetRewardUsd: number;
  targetRatio: number;
  realizedPnlUsd: number | null;
  realizedRMultiple: number | null;
  closeReason: BotCloseReason;
  movedToBreakeven: boolean;
  strategyPattern: string;
  rsiAtEntry: number;
  timeframe: string;
  fxUsdIdr: number;
  openedAt: string;
  closedAt: string | null;
}

export interface BotStateRecord {
  id: string;
  userId: string;
  status: BotExecutionStatus;
  allocatedCapitalUsd: number;
  riskPerTradePct: number;
  targetRatio: number;
  assetClass: AssetClassFilter;
  timeframe: string;
  directionBias: BotDirectionBias;
  leverage: number;
  maxOpenPositions: number;
  maxDailyDrawdownPct: number;
  scanIntervalSec: number;
  autoBreakevenAt1R: boolean;
  trailingStopAt15R: boolean;
  minConfidenceScore: number;
  botRealizedPnlUsd: number;
  botTotalTrades: number;
  botWinningTrades: number;
  dailyPnlUsd: number;
  dailyDate: string;
  consecutiveWins: number;
  consecutiveLosses: number;
  bestTradeUsd: number;
  worstTradeUsd: number;
  updatedAt: string;
}

export interface BotScanCandidate {
  symbol: string;
  name: string;
  assetClass: string;
  currency: AssetCurrency;
  side: TradeSide;
  currentPrice: number;
  entryPrice: number;
  stopLossPrice: number;
  takeProfitPrice: number;
  ratio: number;
  rsi14: number;
  ema9: number;
  ema20: number;
  atrPct: number;
  changePct: number;
  score: number;
  patternName: string;
  reasonSummary: string;
  sourceLabel: string;
  decision?: 'READY' | 'EXECUTED' | 'SKIPPED';
  skipReason?: string;
}

export interface BotScanResponse {
  assetClass: string;
  timeframe: string;
  directionBias: BotDirectionBias;
  targetRatio: number;
  scannedCount: number;
  generatedAt: string;
  fxUsdIdr: number;
  candidates: BotScanCandidate[];
  markPrices: Record<string, { price: number; currency: AssetCurrency; sourceLabel: string }>;
}

export type BotLogLevel =
  | 'SCAN'
  | 'OPEN'
  | 'BE_MOVE'
  | 'TRAILING'
  | 'TP_CLOSE'
  | 'SL_CLOSE'
  | 'GUARD'
  | 'TOPUP'
  | 'SYSTEM';

export interface BotExecutionLog {
  id: string;
  timestamp: string;
  level: BotLogLevel;
  symbol?: string;
  title: string;
  detail: string;
  pnlUsd?: number;
}

export type AcademyCourseLevel = 'Pemula' | 'Menengah' | 'Mahir' | 'Institusional';
export type AcademyLessonFormat = 'video' | 'article' | 'quiz' | 'walkthrough';
export type AcademyAccessMode = 'free' | 'subscription' | 'hybrid';
export type AcademyPlanId = 'monthly' | 'yearly' | 'lifetime';

export interface AcademyVideoChapter {
  id: string;
  timestampSec: number;
  label: string;
  headline: string;
  bulletPoints: string[];
  chartCue?: string;
}

export interface AcademyQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AcademyLesson {
  id: string;
  title: string;
  format: AcademyLessonFormat;
  durationMinutes: number;
  isFreePreview?: boolean;
  summary: string;
  targetPage?: 'dashboard' | 'demo' | 'intel' | 'airdrops' | 'bot' | 'quant' | 'agents' | 'coder' | 'spreadsheet' | 'financials' | 'news' | 'community';
  videoUrl?: string;
  videoChapters?: AcademyVideoChapter[];
  articleMarkdown?: string;
  keyTakeaways?: string[];
  quizQuestions?: AcademyQuizQuestion[];
}

export interface AcademyCourse {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  level: AcademyCourseLevel;
  instructorName: string;
  instructorRole: string;
  coverTone: 'emerald' | 'indigo' | 'amber' | 'rose' | 'cyan' | 'slate';
  thumbnailUrl?: string;
  isFeatured?: boolean;
  isPublished: boolean;
  isPremium: boolean;
  sortOrder: number;
  estimatedHours: number;
  tags: string[];
  lessons: AcademyLesson[];
  createdAt: string;
  updatedAt: string;
}

export interface AcademyInsight {
  id: string;
  title: string;
  category: string;
  format: 'artikel' | 'video' | 'playbook';
  authorName: string;
  authorRole: string;
  readMinutes: number;
  summary: string;
  bodyMarkdown: string;
  keyLevels?: string[];
  videoUrl?: string;
  videoChapters?: AcademyVideoChapter[];
  quizQuestion?: AcademyQuizQuestion;
  relatedTicker?: string;
  targetPage?: AcademyLesson['targetPage'];
  isPremium?: boolean;
  publishedAt: string;
}

export interface AcademyPlanOption {
  id: AcademyPlanId;
  name: string;
  priceIdr: number;
  priceUsd: number;
  durationDays: number;
  badge?: string;
  description: string;
}

export interface AcademySubscriptionConfig {
  accessMode: AcademyAccessMode;
  headline: string;
  subtitle: string;
  promoBadge: string;
  freePreviewLessons: number;
  benefits: string[];
  plans: AcademyPlanOption[];
  autoPublishEnabled: boolean;
  autoPublishIntervalHours: number;
  autoCourseEnabled?: boolean;
  autoCourseIntervalHours?: number;
  updatedAt: string;
}

export type AcademySubscriptionStatus = 'pending' | 'active' | 'rejected' | 'expired';

export interface AcademySubscriptionRecord {
  id: string;
  userId: string;
  userEmail: string;
  userDisplayName: string;
  planId: AcademyPlanId;
  planName: string;
  amountIdr: number;
  paymentMethodName: string;
  paymentMethodCode: string;
  senderName: string;
  transferNote: string;
  status: AcademySubscriptionStatus;
  expiresAt?: string | null;
  adminNote?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AcademyStateResponse {
  courses: AcademyCourse[];
  insights: AcademyInsight[];
  subscriptionConfig: AcademySubscriptionConfig;
  lastPublishedAt: string;
  nextPublishAt: string;
  lastCoursePublishedAt?: string;
  nextCoursePublishAt?: string;
  userSubscription?: AcademySubscriptionRecord | null;
  hasActiveAccess: boolean;
}

export type LiveTradingApplicationStatus = 'pending' | 'approved' | 'rejected';
export type LiveTradingIdType = 'KTP' | 'PASPOR' | 'SIM';

export interface LiveTradingApplicationRecord {
  id: string;
  userId: string;
  userEmail: string;
  fullName: string;
  phoneNumber: string;
  birthDate: string;
  nationality: string;
  country: string;
  province: string;
  city: string;
  address: string;
  idType: LiveTradingIdType;
  idNumber: string;
  occupation: string;
  sourceOfFunds: string;
  annualIncomeRange: string;
  tradingExperience: string;
  riskTolerance: 'Konservatif' | 'Moderat' | 'Agresif';
  interestedInstruments: string[];
  initialCapitalPlan: string;
  notes: string;
  termsVersion: string;
  agreeTerms: boolean;
  agreeRisk: boolean;
  agreeNonBroker: boolean;
  agreeDataTruth: boolean;
  electronicSignature: string;
  status: LiveTradingApplicationStatus;
  adminNote?: string | null;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export type MarketSubmissionType = 'ipo' | 'airdrop';
export type MarketSubmissionStatus = 'pending' | 'approved' | 'rejected';

export interface MarketSubmissionRecord {
  id: string;
  submissionType: MarketSubmissionType;
  status: MarketSubmissionStatus;
  submittedByUid: string;
  submittedByName: string;
  title: string;
  ticker: string;
  marketOrNetwork: string;
  categoryOrSector: string;
  stageOrStatus: string;
  costOrCurrency: string;
  numericLow: number;
  numericHigh: number;
  officialUrl: string;
  summary: string;
  adminNote?: string | null;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export type CompetitionParticipantType = 'human' | 'ai_bot';
export type CompetitionAssetClass = 'crypto' | 'forex' | 'commodities' | 'us_stocks' | 'idx_stocks';

export interface CompetitionStrategyPreset {
  name: string;
  style: string;
  summary: string;
  timeframe: string;
  bias: TradeSide;
  leverage: number;
  riskPercent: number;
  targetRatio: number;
  stopLossPct: number;
  takeProfitPct: number;
  overlays: ChartOverlayId[];
  subPanes: ChartSubPaneId[];
  entryRules: string[];
}

export interface CompetitionParticipant {
  id: string;
  roundDate: string;
  userId?: string;
  displayName: string;
  handle: string;
  participantType: CompetitionParticipantType;
  avatarTone: string;
  isCrypto247: boolean;
  primarySymbol: string;
  assetClass: CompetitionAssetClass;
  basePriceUsd: number;
  initialCapitalUsd: number;
  currentEquityUsd: number;
  roiPct: number;
  winRatePct: number;
  totalTrades: number;
  maxDrawdownPct: number;
  profitFactor: number;
  strategy: CompetitionStrategyPreset;
  joinedAt: string;
  isLiveActive: boolean;
  streamNote: string;
  isDemoSeed?: boolean;
}

export interface CompetitionEntryDoc {
  id: string;
  roundDate: string;
  userId: string;
  displayName: string;
  participantType: 'human';
  primarySymbol: string;
  assetClass: CompetitionAssetClass;
  strategyName: string;
  strategyStyle: string;
  strategySummary: string;
  timeframe: string;
  bias: TradeSide;
  leverage: number;
  riskPercent: number;
  targetRatio: number;
  initialCapitalUsd: number;
  currentEquityUsd: number;
  roiPct: number;
  winRatePct: number;
  totalTrades: number;
  maxDrawdownPct: number;
  profitFactor: number;
  createdAt: string;
  updatedAt?: string;
}

export interface CompetitionCopyPayload {
  symbol: string;
  timeframe: string;
  capitalUsd: number;
  currency: 'USD' | 'IDR';
  leverage: number;
  riskPercent: number;
  side: TradeSide;
  entryPrice: number;
  stopLossPrice: number;
  takeProfitPrice: number;
  strategyName: string;
  authorName: string;
  overlays: ChartOverlayId[];
  subPanes: ChartSubPaneId[];
}
