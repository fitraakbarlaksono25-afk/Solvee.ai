export type InsiderTxKind =
  | 'OPEN_BUY'
  | 'AUTO_BUY'
  | 'OPEN_SELL'
  | 'AUTO_SELL'
  | 'OPTION_EXERCISE'
  | 'NON_OPEN_ACQ'
  | 'NON_OPEN_DISP'
  | 'OTHER';

export interface InsiderTransactionRecord {
  id: string;
  symbol: string;
  companyName: string;
  sector: string;
  insiderName: string;
  relation: string; // Officer, Director, 10% Owner, Beneficial Owner
  isExecutive: boolean;
  tradeDate: string; // MM/DD/YYYY
  tradeDateIso: string; // YYYY-MM-DD
  transactionTypeRaw: string;
  txKind: InsiderTxKind;
  formCode: 'P' | 'S' | 'S*' | 'P*' | 'M' | 'A' | 'D' | 'X';
  ownershipType: 'Direct' | 'Indirect' | string;
  sharesTraded: number;
  pricePerShare: number;
  totalValueUsd: number;
  sharesHeldAfter: number;
  stakeChangePct: number; // positive = added, negative = trimmed
  profileUrl: string;
}

export interface InsiderTickerSummary {
  symbol: string;
  companyName: string;
  sector: string;
  buys3m: number;
  sells3m: number;
  buys12m: number;
  sells12m: number;
  sharesBought3m: number;
  sharesSold3m: number;
  netShares3m: number;
  openBuyValueUsd: number;
  sellValueUsd: number;
  netDollarFlowUsd: number;
  distinctBuyers: number;
  distinctSellers: number;
  distinctRecentExecSellers: number;
  buyRatioPct: number;
  clusterLabel: 'CLUSTER BUY' | 'ACCUMULATION' | 'MIXED' | 'DISTRIBUTION' | 'HEAVY SELL';
  latestDateIso: string;
}

export interface InsiderSectorFlow {
  sector: string;
  txCount: number;
  buyCount: number;
  sellCount: number;
  buyValueUsd: number;
  sellValueUsd: number;
  netValueUsd: number;
}

export interface InsiderTerminalStats {
  totalTransactions: number;
  trackedTickers: number;
  openMarketBuys: number;
  autoBuys: number;
  totalSells: number;
  autoSells10b5_1: number;
  optionExercises: number;
  totalBuyValueUsd: number;
  totalSellValueUsd: number;
  netFlowUsd: number;
  buyToSellRatioPct: number;
  clusterBuyTickers: number;
  heavySellTickers: number;
  largestBuyUsd: number;
  largestBuySymbol: string;
  largestSellUsd: number;
  largestSellSymbol: string;
}

export interface InsiderTerminalPayload {
  updatedAt: string;
  sourceLabel: string;
  stats: InsiderTerminalStats;
  transactions: InsiderTransactionRecord[];
  tickerSummaries: InsiderTickerSummary[];
  sectorFlow: InsiderSectorFlow[];
}

export interface InstitutionalHolderRow {
  ownerName: string;
  dateReported: string;
  sharesHeld: number;
  sharesChange: number;
  sharesChangePct: number;
  marketValueUsd: number;
  url: string;
}

export interface InsiderActivityPeriodRow {
  label: string;
  months3: string;
  months12: string;
}

export interface InsiderCompanyDeepDive {
  symbol: string;
  updatedAt: string;
  sourceLabel: string;
  numberOfTrades: InsiderActivityPeriodRow[];
  numberOfSharesTraded: InsiderActivityPeriodRow[];
  transactions: InsiderTransactionRecord[];
  institutionalSummary: {
    ownershipPct: string;
    totalSharesOutM: string;
    totalHoldingsValueM: string;
  };
  institutionalHolders: InstitutionalHolderRow[];
  signals: {
    openBuysCount: number;
    openSellsCount: number;
    autoSellsCount: number;
    buyValueUsd: number;
    sellValueUsd: number;
    netValueUsd: number;
    distinctBuyers: number;
    distinctSellers: number;
    convictionLabel: string;
  };
}
