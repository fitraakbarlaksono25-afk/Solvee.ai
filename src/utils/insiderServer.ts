import crypto from 'crypto';
import type {
  InsiderActivityPeriodRow,
  InsiderCompanyDeepDive,
  InsiderSectorFlow,
  InsiderTerminalPayload,
  InsiderTerminalStats,
  InsiderTickerSummary,
  InsiderTransactionRecord,
  InsiderTxKind,
  InstitutionalHolderRow,
} from '../types/insider.ts';

// Curated high-liquidity US universe tracked for live market-wide Form 4 aggregation
const INSIDER_UNIVERSE: Array<{ symbol: string; name: string; sector: string }> = [
  { symbol: 'NVDA', name: 'NVIDIA Corporation', sector: 'Semiconductors' },
  { symbol: 'AAPL', name: 'Apple Inc.', sector: 'Technology' },
  { symbol: 'MSFT', name: 'Microsoft Corporation', sector: 'Technology' },
  { symbol: 'META', name: 'Meta Platforms Inc.', sector: 'Communication' },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', sector: 'Consumer' },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', sector: 'Communication' },
  { symbol: 'TSLA', name: 'Tesla Inc.', sector: 'Auto & EV' },
  { symbol: 'AMD', name: 'Advanced Micro Devices', sector: 'Semiconductors' },
  { symbol: 'AVGO', name: 'Broadcom Inc.', sector: 'Semiconductors' },
  { symbol: 'PLTR', name: 'Palantir Technologies', sector: 'Software & AI' },
  { symbol: 'COIN', name: 'Coinbase Global Inc.', sector: 'Crypto & Fintech' },
  { symbol: 'MSTR', name: 'MicroStrategy Inc.', sector: 'Crypto & Fintech' },
  { symbol: 'HOOD', name: 'Robinhood Markets', sector: 'Crypto & Fintech' },
  { symbol: 'SOFI', name: 'SoFi Technologies', sector: 'Crypto & Fintech' },
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.', sector: 'Financials' },
  { symbol: 'GS', name: 'Goldman Sachs Group', sector: 'Financials' },
  { symbol: 'BAC', name: 'Bank of America Corp.', sector: 'Financials' },
  { symbol: 'NFLX', name: 'Netflix Inc.', sector: 'Communication' },
  { symbol: 'CRM', name: 'Salesforce Inc.', sector: 'Software & AI' },
  { symbol: 'ORCL', name: 'Oracle Corporation', sector: 'Software & AI' },
  { symbol: 'UBER', name: 'Uber Technologies', sector: 'Consumer' },
  { symbol: 'MU', name: 'Micron Technology', sector: 'Semiconductors' },
  { symbol: 'INTC', name: 'Intel Corporation', sector: 'Semiconductors' },
  { symbol: 'LLY', name: 'Eli Lilly & Co.', sector: 'Healthcare' },
  { symbol: 'UNH', name: 'UnitedHealth Group', sector: 'Healthcare' },
  { symbol: 'XOM', name: 'Exxon Mobil Corp.', sector: 'Energy' },
  { symbol: 'WMT', name: 'Walmart Inc.', sector: 'Consumer' },
  { symbol: 'DIS', name: 'Walt Disney Co.', sector: 'Communication' },
];

const UNIVERSE_META = new Map(INSIDER_UNIVERSE.map((u) => [u.symbol, u]));

const NASDAQ_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  Accept: 'application/json, text/plain, */*',
  'Accept-Language': 'en-US,en;q=0.9',
};

function parseNum(raw: unknown): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  const s = String(raw ?? '').trim();
  if (!s || s === 'N/A' || s === '--') return 0;
  const isParenNeg = s.startsWith('(') && s.endsWith(')');
  const cleaned = s.replace(/[$,%()\s,]/g, '');
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return 0;
  return isParenNeg ? -Math.abs(n) : n;
}

function parseUsDateToIso(raw: string): string {
  const m = String(raw || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return '2000-01-01';
  return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
}

function classifyTx(rawType: string): { kind: InsiderTxKind; formCode: InsiderTransactionRecord['formCode'] } {
  const t = String(rawType || '').toLowerCase();
  if (t.includes('automatic buy') || (t.includes('buy') && t.includes('10b5'))) {
    return { kind: 'AUTO_BUY', formCode: 'P*' };
  }
  if (t.includes('open market buy') || t === 'buy' || t.includes('purchase')) {
    return { kind: 'OPEN_BUY', formCode: 'P' };
  }
  if (t.includes('automatic sell') || (t.includes('sell') && t.includes('10b5'))) {
    return { kind: 'AUTO_SELL', formCode: 'S*' };
  }
  if (t.includes('sell') || t.includes('sale')) {
    return { kind: 'OPEN_SELL', formCode: 'S' };
  }
  if (t.includes('option')) {
    return { kind: 'OPTION_EXERCISE', formCode: 'M' };
  }
  if (t.includes('acquisition')) {
    return { kind: 'NON_OPEN_ACQ', formCode: 'A' };
  }
  if (t.includes('disposition')) {
    return { kind: 'NON_OPEN_DISP', formCode: 'D' };
  }
  return { kind: 'OTHER', formCode: 'X' };
}

interface NasdaqInsiderResponse {
  data?: {
    numberOfTrades?: { rows?: Array<{ insiderTrade?: string; months3?: string; months12?: string }> };
    numberOfSharesTraded?: { rows?: Array<{ insiderTrade?: string; months3?: string; months12?: string }> };
    transactionTable?: {
      table?: {
        rows?: Array<{
          insider?: string;
          relation?: string;
          lastDate?: string;
          transactionType?: string;
          ownType?: string;
          sharesTraded?: string;
          lastPrice?: string;
          sharesHeld?: string;
          url?: string;
        }>;
      };
    };
  };
}

interface NasdaqInstResponse {
  data?: {
    ownershipSummary?: {
      SharesOutstandingPCT?: { value?: string };
      ShareoutstandingTotal?: { value?: string };
      TotalHoldingsValue?: { value?: string };
    };
    holdingsTransactions?: {
      table?: {
        rows?: Array<{
          ownerName?: string;
          date?: string;
          sharesHeld?: string;
          sharesChange?: string;
          sharesChangePCT?: string;
          marketValue?: string;
          url?: string;
        }>;
      };
    };
  };
}

function mapRawRow(
  symbol: string,
  companyName: string,
  sector: string,
  r: NonNullable<NonNullable<NonNullable<NasdaqInsiderResponse['data']>['transactionTable']>['table']>['rows'] extends Array<infer T> | undefined ? T : never,
  idx: number,
): InsiderTransactionRecord {
  const sharesTraded = Math.abs(parseNum(r.sharesTraded));
  const pricePerShare = parseNum(r.lastPrice);
  const sharesHeldAfter = Math.max(0, parseNum(r.sharesHeld));
  const totalValueUsd = sharesTraded * pricePerShare;
  const { kind, formCode } = classifyTx(r.transactionType || '');
  const isDisposal = kind === 'OPEN_SELL' || kind === 'AUTO_SELL' || kind === 'NON_OPEN_DISP';
  const prevShares = isDisposal ? sharesHeldAfter + sharesTraded : Math.max(0, sharesHeldAfter - sharesTraded);
  const rawPct = prevShares > 0 ? (sharesTraded / prevShares) * 100 : sharesTraded > 0 ? 100 : 0;
  const stakeChangePct = Number(((isDisposal ? -1 : 1) * Math.min(rawPct, 999)).toFixed(2));
  const relation = String(r.relation || 'Insider').trim();
  const isExecutive = /officer|ceo|cfo|coo|president|chief|executive|vp|counsel/i.test(relation);
  const tradeDate = String(r.lastDate || '').trim();
  const tradeDateIso = parseUsDateToIso(tradeDate);
  const insiderName = String(r.insider || 'Unknown Insider').trim();
  const urlPath = String(r.url || '');
  const profileUrl = urlPath.startsWith('http')
    ? urlPath
    : urlPath.startsWith('/')
      ? `https://www.nasdaq.com${urlPath}`
      : `https://www.nasdaq.com/market-activity/stocks/${symbol.toLowerCase()}/insider-activity`;

  const hash = crypto
    .createHash('sha1')
    .update(`${symbol}|${insiderName}|${tradeDate}|${r.transactionType}|${sharesTraded}|${idx}`)
    .digest('hex')
    .slice(0, 14);

  return {
    id: `ins_${symbol}_${hash}`,
    symbol,
    companyName,
    sector,
    insiderName,
    relation,
    isExecutive,
    tradeDate,
    tradeDateIso,
    transactionTypeRaw: String(r.transactionType || 'Form 4').trim(),
    txKind: kind,
    formCode,
    ownershipType: String(r.ownType || 'Direct').trim(),
    sharesTraded,
    pricePerShare,
    totalValueUsd,
    sharesHeldAfter,
    stakeChangePct,
    profileUrl,
  };
}

async function fetchNasdaqInsiderJson(symbol: string, limit = 15): Promise<NasdaqInsiderResponse | null> {
  try {
    const cleanSym = encodeURIComponent(symbol.trim().toUpperCase().replace(/\./g, '.'));
    const resp = await fetch(
      `https://api.nasdaq.com/api/company/${cleanSym}/insider-trades?limit=${limit}&type=ALL`,
      {
        headers: NASDAQ_HEADERS,
        signal: AbortSignal.timeout(5500),
      },
    );
    if (!resp.ok) return null;
    return (await resp.json()) as NasdaqInsiderResponse;
  } catch {
    return null;
  }
}

function extractActivityCounts(json: NasdaqInsiderResponse | null) {
  const tradeRows = json?.data?.numberOfTrades?.rows || [];
  const shareRows = json?.data?.numberOfSharesTraded?.rows || [];
  const findTrade = (key: string) => tradeRows.find((r) => (r.insiderTrade || '').toLowerCase().includes(key));
  const findShare = (key: string) => shareRows.find((r) => (r.insiderTrade || '').toLowerCase().includes(key));
  return {
    buys3m: parseNum(findTrade('buy')?.months3),
    sells3m: parseNum(findTrade('sell')?.months3),
    buys12m: parseNum(findTrade('buy')?.months12),
    sells12m: parseNum(findTrade('sell')?.months12),
    sharesBought3m: parseNum(findShare('bought')?.months3),
    sharesSold3m: parseNum(findShare('sold')?.months3),
    netShares3m: parseNum(findShare('net activity')?.months3),
  };
}

let terminalCache: { expiresAt: number; payload: InsiderTerminalPayload | null } = {
  expiresAt: 0,
  payload: null,
};
let terminalInflight: Promise<InsiderTerminalPayload> | null = null;

export async function fetchInsiderTerminal(force = false): Promise<InsiderTerminalPayload> {
  if (!force && terminalCache.payload && terminalCache.expiresAt > Date.now()) {
    return terminalCache.payload;
  }
  if (terminalInflight) return terminalInflight;

  terminalInflight = (async () => {
    try {
      const batchSize = 7;
      const allTx: InsiderTransactionRecord[] = [];
      const tickerSummaries: InsiderTickerSummary[] = [];

      for (let i = 0; i < INSIDER_UNIVERSE.length; i += batchSize) {
        const chunk = INSIDER_UNIVERSE.slice(i, i + batchSize);
        const results = await Promise.all(
          chunk.map(async (meta) => ({
            meta,
            json: await fetchNasdaqInsiderJson(meta.symbol, 14),
          })),
        );

        for (const { meta, json } of results) {
          const rows = json?.data?.transactionTable?.table?.rows || [];
          const mapped = rows.map((r, idx) => mapRawRow(meta.symbol, meta.name, meta.sector, r, idx));
          allTx.push(...mapped);

          const counts = extractActivityCounts(json);
          const buyerNames = new Set<string>();
          const sellerNames = new Set<string>();
          const execSellerNames = new Set<string>();
          let openBuyValueUsd = 0;
          let sellValueUsd = 0;
          let latestDateIso = '2000-01-01';

          for (const tx of mapped) {
            if (tx.tradeDateIso > latestDateIso) latestDateIso = tx.tradeDateIso;
            if (tx.txKind === 'OPEN_BUY' || tx.txKind === 'AUTO_BUY') {
              openBuyValueUsd += tx.totalValueUsd;
              buyerNames.add(tx.insiderName.toUpperCase());
            } else if (tx.txKind === 'OPEN_SELL' || tx.txKind === 'AUTO_SELL') {
              sellValueUsd += tx.totalValueUsd;
              sellerNames.add(tx.insiderName.toUpperCase());
              if (tx.isExecutive) execSellerNames.add(tx.insiderName.toUpperCase());
            }
          }

          const totalActivity = counts.buys3m + counts.sells3m;
          const buyRatioPct = totalActivity > 0 ? Math.round((counts.buys3m / totalActivity) * 100) : 50;
          const netDollarFlowUsd = openBuyValueUsd - sellValueUsd;

          let clusterLabel: InsiderTickerSummary['clusterLabel'] = 'MIXED';
          if (buyerNames.size >= 2 || (counts.buys3m >= 3 && buyRatioPct >= 55)) {
            clusterLabel = 'CLUSTER BUY';
          } else if (netDollarFlowUsd > 0 || buyRatioPct >= 60) {
            clusterLabel = 'ACCUMULATION';
          } else if (sellerNames.size >= 3 && counts.buys3m === 0 && sellValueUsd >= 5_000_000) {
            clusterLabel = 'HEAVY SELL';
          } else if (buyRatioPct <= 25 && sellValueUsd > openBuyValueUsd) {
            clusterLabel = 'DISTRIBUTION';
          }

          if (mapped.length > 0 || totalActivity > 0) {
            tickerSummaries.push({
              symbol: meta.symbol,
              companyName: meta.name,
              sector: meta.sector,
              ...counts,
              openBuyValueUsd,
              sellValueUsd,
              netDollarFlowUsd,
              distinctBuyers: buyerNames.size,
              distinctSellers: sellerNames.size,
              distinctRecentExecSellers: execSellerNames.size,
              buyRatioPct,
              clusterLabel,
              latestDateIso,
            });
          }
        }
      }

      // Sort transactions newest first, then highest USD value
      allTx.sort((a, b) => {
        if (b.tradeDateIso !== a.tradeDateIso) return b.tradeDateIso.localeCompare(a.tradeDateIso);
        return b.totalValueUsd - a.totalValueUsd;
      });

      // Sector aggregation
      const sectorMap = new Map<string, InsiderSectorFlow>();
      for (const tx of allTx) {
        const entry = sectorMap.get(tx.sector) || {
          sector: tx.sector,
          txCount: 0,
          buyCount: 0,
          sellCount: 0,
          buyValueUsd: 0,
          sellValueUsd: 0,
          netValueUsd: 0,
        };
        entry.txCount += 1;
        if (tx.txKind === 'OPEN_BUY' || tx.txKind === 'AUTO_BUY') {
          entry.buyCount += 1;
          entry.buyValueUsd += tx.totalValueUsd;
        } else if (tx.txKind === 'OPEN_SELL' || tx.txKind === 'AUTO_SELL') {
          entry.sellCount += 1;
          entry.sellValueUsd += tx.totalValueUsd;
        }
        entry.netValueUsd = entry.buyValueUsd - entry.sellValueUsd;
        sectorMap.set(tx.sector, entry);
      }
      const sectorFlow = Array.from(sectorMap.values()).sort((a, b) => Math.abs(b.netValueUsd) - Math.abs(a.netValueUsd));

      // Global stats
      let openMarketBuys = 0;
      let autoBuys = 0;
      let totalSells = 0;
      let autoSells10b5_1 = 0;
      let optionExercises = 0;
      let totalBuyValueUsd = 0;
      let totalSellValueUsd = 0;
      let largestBuyUsd = 0;
      let largestBuySymbol = '';
      let largestSellUsd = 0;
      let largestSellSymbol = '';

      for (const tx of allTx) {
        if (tx.txKind === 'OPEN_BUY') {
          openMarketBuys += 1;
          totalBuyValueUsd += tx.totalValueUsd;
          if (tx.totalValueUsd > largestBuyUsd) {
            largestBuyUsd = tx.totalValueUsd;
            largestBuySymbol = tx.symbol;
          }
        } else if (tx.txKind === 'AUTO_BUY') {
          autoBuys += 1;
          totalBuyValueUsd += tx.totalValueUsd;
          if (tx.totalValueUsd > largestBuyUsd) {
            largestBuyUsd = tx.totalValueUsd;
            largestBuySymbol = tx.symbol;
          }
        } else if (tx.txKind === 'OPEN_SELL' || tx.txKind === 'AUTO_SELL') {
          totalSells += 1;
          if (tx.txKind === 'AUTO_SELL') autoSells10b5_1 += 1;
          totalSellValueUsd += tx.totalValueUsd;
          if (tx.totalValueUsd > largestSellUsd) {
            largestSellUsd = tx.totalValueUsd;
            largestSellSymbol = tx.symbol;
          }
        } else if (tx.txKind === 'OPTION_EXERCISE') {
          optionExercises += 1;
        }
      }

      const buyCountAll = openMarketBuys + autoBuys;
      const stats: InsiderTerminalStats = {
        totalTransactions: allTx.length,
        trackedTickers: tickerSummaries.length,
        openMarketBuys,
        autoBuys,
        totalSells,
        autoSells10b5_1,
        optionExercises,
        totalBuyValueUsd,
        totalSellValueUsd,
        netFlowUsd: totalBuyValueUsd - totalSellValueUsd,
        buyToSellRatioPct: buyCountAll + totalSells > 0 ? Math.round((buyCountAll / (buyCountAll + totalSells)) * 100) : 0,
        clusterBuyTickers: tickerSummaries.filter((t) => t.clusterLabel === 'CLUSTER BUY').length,
        heavySellTickers: tickerSummaries.filter((t) => t.clusterLabel === 'HEAVY SELL').length,
        largestBuyUsd,
        largestBuySymbol,
        largestSellUsd,
        largestSellSymbol,
      };

      const payload: InsiderTerminalPayload = {
        updatedAt: new Date().toISOString(),
        sourceLabel: 'SEC Form 4 via Nasdaq Live Feed',
        stats,
        transactions: allTx,
        tickerSummaries,
        sectorFlow,
      };

      if (allTx.length > 0) {
        terminalCache = { expiresAt: Date.now() + 90 * 1000, payload };
      }
      return payload;
    } finally {
      terminalInflight = null;
    }
  })();

  return terminalInflight;
}

const companyCache = new Map<string, { expiresAt: number; payload: InsiderCompanyDeepDive }>();

export async function fetchInsiderCompanyDeepDive(rawSymbol: string): Promise<InsiderCompanyDeepDive> {
  const symbol = rawSymbol.trim().toUpperCase().replace(/[^A-Z0-9.-]/g, '').replace(/\.JK$/i, '');
  if (!symbol) throw new Error('Simbol ticker tidak valid.');

  const cached = companyCache.get(symbol);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.payload;
  }

  const meta = UNIVERSE_META.get(symbol);
  const [insRes, instRes] = await Promise.all([
    fetchNasdaqInsiderJson(symbol, 40),
    fetch(
      `https://api.nasdaq.com/api/company/${encodeURIComponent(symbol)}/institutional-holdings?limit=25&type=TOTAL&sortColumn=marketValue&sortOrder=DESC`,
      { headers: NASDAQ_HEADERS, signal: AbortSignal.timeout(5500) },
    )
      .then((r) => (r.ok ? (r.json() as Promise<NasdaqInstResponse>) : null))
      .catch(() => null),
  ]);

  const txRows = insRes?.data?.transactionTable?.table?.rows || [];
  const transactions = txRows
    .map((r, idx) => mapRawRow(symbol, meta?.name || symbol, meta?.sector || 'US Equity', r, idx))
    .sort((a, b) => b.tradeDateIso.localeCompare(a.tradeDateIso));

  const numberOfTrades: InsiderActivityPeriodRow[] = (insRes?.data?.numberOfTrades?.rows || []).map((r) => ({
    label: String(r.insiderTrade || ''),
    months3: String(r.months3 || '0'),
    months12: String(r.months12 || '0'),
  }));

  const numberOfSharesTraded: InsiderActivityPeriodRow[] = (insRes?.data?.numberOfSharesTraded?.rows || []).map((r) => ({
    label: String(r.insiderTrade || ''),
    months3: String(r.months3 || '0'),
    months12: String(r.months12 || '0'),
  }));

  const instSummaryRaw = instRes?.data?.ownershipSummary;
  const institutionalHolders: InstitutionalHolderRow[] = (
    instRes?.data?.holdingsTransactions?.table?.rows || []
  ).map((h) => {
    const rawUrl = String(h.url || '');
    return {
      ownerName: String(h.ownerName || 'Institution').trim(),
      dateReported: String(h.date || '').trim(),
      sharesHeld: parseNum(h.sharesHeld),
      sharesChange: parseNum(h.sharesChange),
      sharesChangePct: parseNum(h.sharesChangePCT),
      marketValueUsd: parseNum(h.marketValue) * 1000, // Nasdaq reports marketValue in $ thousands
      url: rawUrl.startsWith('http')
        ? rawUrl
        : rawUrl.startsWith('/')
          ? `https://www.nasdaq.com${rawUrl}`
          : '',
    };
  });

  const buyers = new Set<string>();
  const sellers = new Set<string>();
  let openBuysCount = 0;
  let openSellsCount = 0;
  let autoSellsCount = 0;
  let buyValueUsd = 0;
  let sellValueUsd = 0;

  for (const tx of transactions) {
    if (tx.txKind === 'OPEN_BUY' || tx.txKind === 'AUTO_BUY') {
      openBuysCount += 1;
      buyValueUsd += tx.totalValueUsd;
      buyers.add(tx.insiderName.toUpperCase());
    } else if (tx.txKind === 'OPEN_SELL') {
      openSellsCount += 1;
      sellValueUsd += tx.totalValueUsd;
      sellers.add(tx.insiderName.toUpperCase());
    } else if (tx.txKind === 'AUTO_SELL') {
      autoSellsCount += 1;
      sellValueUsd += tx.totalValueUsd;
      sellers.add(tx.insiderName.toUpperCase());
    }
  }

  const netValueUsd = buyValueUsd - sellValueUsd;
  const convictionLabel =
    buyers.size >= 2
      ? 'CLUSTER BUY (Bullish Tinggi)'
      : openBuysCount > 0 && netValueUsd >= 0
        ? 'Akumulasi Insider'
        : openSellsCount > 0 && openBuysCount === 0
          ? 'Tekanan Jual Diskresioner'
          : autoSellsCount > 0 && openBuysCount === 0
            ? 'Dominan Penjualan 10b5-1 (Rutin)'
            : 'Netral / Campuran';

  const payload: InsiderCompanyDeepDive = {
    symbol,
    updatedAt: new Date().toISOString(),
    sourceLabel: 'SEC Form 4 & Form 13F via Nasdaq Live Feed',
    numberOfTrades,
    numberOfSharesTraded,
    transactions,
    institutionalSummary: {
      ownershipPct: String(instSummaryRaw?.SharesOutstandingPCT?.value || '—'),
      totalSharesOutM: String(instSummaryRaw?.ShareoutstandingTotal?.value || '—'),
      totalHoldingsValueM: String(instSummaryRaw?.TotalHoldingsValue?.value || '—'),
    },
    institutionalHolders,
    signals: {
      openBuysCount,
      openSellsCount,
      autoSellsCount,
      buyValueUsd,
      sellValueUsd,
      netValueUsd,
      distinctBuyers: buyers.size,
      distinctSellers: sellers.size,
      convictionLabel,
    },
  };

  companyCache.set(symbol, { expiresAt: Date.now() + 120 * 1000, payload });
  return payload;
}
