import type {
  CompetitionAssetClass,
  CompetitionEntryDoc,
  CompetitionParticipant,
  TradeSide,
} from '../types/trading';

export const COMPETITION_DAILY_HUMAN_LIMIT = 15;

export const COMPETITION_PRIZES = [
  {
    rank: 1 as const,
    label: 'Juara 1',
    amountIdr: 0,
    amountFormatted: 'Gratis Pro',
    shortLabel: 'Gratis Pro',
    subtitle: 'Upgrade Pro Solvee Gratis',
    detail: 'Berlaku bagi Trader Real terverifikasi',
    accent: 'amber' as const,
  },
  {
    rank: 2 as const,
    label: 'Juara 2',
    amountIdr: 0,
    amountFormatted: 'Diskon 50%',
    shortLabel: 'Diskon 50%',
    subtitle: 'Voucher Upgrade Pro',
    detail: 'Potongan 50% untuk Trader Real',
    accent: 'slate' as const,
  },
  {
    rank: 3 as const,
    label: 'Juara 3',
    amountIdr: 0,
    amountFormatted: 'Diskon 30%',
    shortLabel: 'Diskon 30%',
    subtitle: 'Voucher Upgrade Pro',
    detail: 'Potongan 30% untuk Trader Real',
    accent: 'orange' as const,
  },
];

export interface CompetitionAssetOption {
  symbol: string;
  label: string;
  assetClass: CompetitionAssetClass;
  basePriceUsd: number;
  isCrypto247: boolean;
}

export const COMPETITION_ASSET_OPTIONS: CompetitionAssetOption[] = [
  { symbol: 'BTC/USDT', label: 'Bitcoin (24/7)', assetClass: 'crypto', basePriceUsd: 96400, isCrypto247: true },
  { symbol: 'ETH/USDT', label: 'Ethereum (24/7)', assetClass: 'crypto', basePriceUsd: 3320, isCrypto247: true },
  { symbol: 'SOL/USDT', label: 'Solana (24/7)', assetClass: 'crypto', basePriceUsd: 218.5, isCrypto247: true },
  { symbol: 'BNB/USDT', label: 'BNB (24/7)', assetClass: 'crypto', basePriceUsd: 678, isCrypto247: true },
  { symbol: 'XRP/USDT', label: 'XRP (24/7)', assetClass: 'crypto', basePriceUsd: 2.38, isCrypto247: true },
  { symbol: 'DOGE/USDT', label: 'Dogecoin (24/7)', assetClass: 'crypto', basePriceUsd: 0.365, isCrypto247: true },
  { symbol: 'AVAX/USDT', label: 'Avalanche (24/7)', assetClass: 'crypto', basePriceUsd: 41.2, isCrypto247: true },
  { symbol: 'XAU/USD', label: 'Gold / Emas', assetClass: 'commodities', basePriceUsd: 2648, isCrypto247: false },
  { symbol: 'EUR/USD', label: 'Euro / USD', assetClass: 'forex', basePriceUsd: 1.052, isCrypto247: false },
  { symbol: 'NVDA', label: 'NVIDIA (US)', assetClass: 'us_stocks', basePriceUsd: 138.4, isCrypto247: false },
  { symbol: 'BBCA.JK', label: 'Bank Central Asia (IDX)', assetClass: 'idx_stocks', basePriceUsd: 0.62, isCrypto247: false },
];

export function resolveCompetitionAssetMeta(symbol: string): CompetitionAssetOption {
  const normalized = symbol.trim().toUpperCase();
  const exact = COMPETITION_ASSET_OPTIONS.find((item) => item.symbol.toUpperCase() === normalized);
  if (exact) return exact;
  const looksCrypto =
    /(USDT|USDC|BTC|ETH|SOL|BNB|XRP|DOGE|ADA|AVAX|LINK|SUI|ARB|OP|PEPE|MATIC|TON)/i.test(normalized);
  if (looksCrypto) {
    return {
      symbol: normalized,
      label: `${normalized} (Crypto 24/7)`,
      assetClass: 'crypto',
      basePriceUsd: 120,
      isCrypto247: true,
    };
  }
  if (normalized.endsWith('.JK')) {
    return {
      symbol: normalized,
      label: `${normalized} (IDX)`,
      assetClass: 'idx_stocks',
      basePriceUsd: 1,
      isCrypto247: false,
    };
  }
  if (/^(XAU|XAG|WTI|BRENT|CL)/i.test(normalized)) {
    return {
      symbol: normalized,
      label: `${normalized} (Komoditas)`,
      assetClass: 'commodities',
      basePriceUsd: 2600,
      isCrypto247: false,
    };
  }
  if (/^(EUR|GBP|USD|JPY|AUD|CAD|CHF)/i.test(normalized) && normalized.includes('/')) {
    return {
      symbol: normalized,
      label: `${normalized} (Forex)`,
      assetClass: 'forex',
      basePriceUsd: 1.08,
      isCrypto247: false,
    };
  }
  return {
    symbol: normalized,
    label: normalized,
    assetClass: 'us_stocks',
    basePriceUsd: 100,
    isCrypto247: false,
  };
}

/**
 * Returns today's competition round date in WIB (Asia/Jakarta, UTC+7) as YYYY-MM-DD.
 */
export function getWibRoundDate(date = new Date()): string {
  const wibMs = date.getTime() + 7 * 60 * 60 * 1000;
  const wib = new Date(wibMs);
  const y = wib.getUTCFullYear();
  const m = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const d = String(wib.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns milliseconds remaining until next 00:00 WIB reset.
 */
export function getMsUntilNextWibMidnight(now = new Date()): number {
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const wibNow = now.getTime() + wibOffsetMs;
  const nextMidnightWib = (Math.floor(wibNow / 86400000) + 1) * 86400000;
  return Math.max(0, nextMidnightWib - wibNow);
}

/**
 * Deterministic pseudo-random helper for stable live simulation previews.
 */
export function hashStringSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Transparently labeled AI / Bot benchmark participants competing fairly on the demo leaderboard.
 * Real human traders are strictly ranked alongside bots purely by simulated ROI % — no rigging.
 */
export function buildAiBotParticipants(roundDate: string): CompetitionParticipant[] {
  const seedBase = hashStringSeed(`ai-round-${roundDate}`);
  const jitter = (idx: number, span: number) => {
    const r = seededRand(seedBase + idx * 97)();
    return (r - 0.5) * span;
  };

  const bots: Array<{
    id: string;
    displayName: string;
    handle: string;
    avatarTone: string;
    primarySymbol: string;
    assetClass: CompetitionAssetClass;
    basePriceUsd: number;
    isCrypto247: boolean;
    initialCapitalUsd: number;
    baseRoiPct: number;
    baseWinRatePct: number;
    totalTrades: number;
    maxDrawdownPct: number;
    profitFactor: number;
    strategy: CompetitionParticipant['strategy'];
    streamNote: string;
  }> = [
    {
      id: `bot_kronos_btc_${roundDate}`,
      displayName: 'Kronos Momentum v4',
      handle: '@bot_kronos_btc',
      avatarTone: 'from-emerald-500 to-teal-600',
      primarySymbol: 'BTC/USDT',
      assetClass: 'crypto',
      basePriceUsd: 96400,
      isCrypto247: true,
      initialCapitalUsd: 10000,
      baseRoiPct: 18.4,
      baseWinRatePct: 68.5,
      totalTrades: 42,
      maxDrawdownPct: 3.8,
      profitFactor: 2.34,
      strategy: {
        name: 'EMA Ribbon Breakout 24/7',
        style: 'Momentum Breakout',
        summary: 'Entry saat EMA 9/21 menembus EMA 55 diikuti lonjakan volume 1.4x pada sesi likuiditas tinggi.',
        timeframe: '15m',
        bias: 'LONG',
        leverage: 5,
        riskPercent: 1.5,
        targetRatio: 2.4,
        stopLossPct: 1.1,
        takeProfitPct: 2.64,
        overlays: ['ema20', 'ema50', 'vwap'],
        subPanes: ['volume', 'rsi'],
        entryRules: [
          'Harga bertahan di atas VWAP intraday dan EMA 20 mengarah naik.',
          'RSI(14) di rentang 54–70 tanpa divergensi bearish.',
          'Stop loss ketat di bawah swing low terakhir, trailing setelah +1.2R.',
        ],
      },
      streamNote: 'Simulasi eksekusi otomatis pair BTC/USDT 24/7.',
    },
    {
      id: `bot_sol_pulse_${roundDate}`,
      displayName: 'SolPulse Scalper AI',
      handle: '@bot_sol_pulse',
      avatarTone: 'from-indigo-500 to-violet-600',
      primarySymbol: 'SOL/USDT',
      assetClass: 'crypto',
      basePriceUsd: 218.5,
      isCrypto247: true,
      initialCapitalUsd: 10000,
      baseRoiPct: 15.1,
      baseWinRatePct: 64.0,
      totalTrades: 67,
      maxDrawdownPct: 4.9,
      profitFactor: 2.08,
      strategy: {
        name: 'VWAP Liquidity Reclaim',
        style: 'Intraday Scalping',
        summary: 'Menangkap pantulan setelah sweep likuiditas di bawah support minor dengan konfirmasi volume.',
        timeframe: '5m',
        bias: 'LONG',
        leverage: 5,
        riskPercent: 1.2,
        targetRatio: 2.2,
        stopLossPct: 1.25,
        takeProfitPct: 2.75,
        overlays: ['ema20', 'bb'],
        subPanes: ['volume', 'macd'],
        entryRules: [
          'Candle reclaim menembus kembali lower Bollinger Band + volume tinggi.',
          'Histogram MACD mulai berbalik positif.',
          'Take profit bertahap 50% di TP1, sisa menuju median VWAP.',
        ],
      },
      streamNote: 'Simulasi scalping volatilitas tinggi SOL/USDT.',
    },
    {
      id: `bot_eth_meanrev_${roundDate}`,
      displayName: 'EtherGrid MeanRev',
      handle: '@bot_eth_grid',
      avatarTone: 'from-sky-500 to-blue-600',
      primarySymbol: 'ETH/USDT',
      assetClass: 'crypto',
      basePriceUsd: 3320,
      isCrypto247: true,
      initialCapitalUsd: 10000,
      baseRoiPct: 11.8,
      baseWinRatePct: 72.2,
      totalTrades: 54,
      maxDrawdownPct: 2.9,
      profitFactor: 1.96,
      strategy: {
        name: 'Dynamic Bollinger MeanRev',
        style: 'Mean Reversion',
        summary: 'Eksekusi dua arah terukur ketika harga menyimpang >2 sigma dari rata-rata bergerak 1H.',
        timeframe: '1H',
        bias: 'LONG',
        leverage: 3,
        riskPercent: 1.0,
        targetRatio: 2.0,
        stopLossPct: 1.4,
        takeProfitPct: 2.8,
        overlays: ['bb', 'ema50'],
        subPanes: ['rsi', 'volume'],
        entryRules: [
          'Harga menyentuh pita bawah Bollinger dengan RSI(14) < 36.',
          'Hindari entry saat berita makro berdampak tinggi (CPI/FOMC).',
          'Target keluar di garis tengah SMA 20 atau upper band.',
        ],
      },
      streamNote: 'Simulasi grid mean-reversion ETH/USDT drawdown rendah.',
    },
    {
      id: `bot_bnb_swing_${roundDate}`,
      displayName: 'Vortex Trend BNB',
      handle: '@bot_vortex_bnb',
      avatarTone: 'from-amber-500 to-orange-600',
      primarySymbol: 'BNB/USDT',
      assetClass: 'crypto',
      basePriceUsd: 678,
      isCrypto247: true,
      initialCapitalUsd: 10000,
      baseRoiPct: 8.9,
      baseWinRatePct: 60.5,
      totalTrades: 28,
      maxDrawdownPct: 3.1,
      profitFactor: 1.81,
      strategy: {
        name: 'Supertrend Pullback 4H',
        style: 'Swing Trend',
        summary: 'Mengikuti tren utama 4H dan masuk pada pullback sehat ke area Fibonacci/EMA 50.',
        timeframe: '4H',
        bias: 'LONG',
        leverage: 3,
        riskPercent: 1.5,
        targetRatio: 2.5,
        stopLossPct: 1.8,
        takeProfitPct: 4.5,
        overlays: ['ema20', 'ema50', 'supertrend'],
        subPanes: ['volume', 'rsi'],
        entryRules: [
          'Supertrend 4H berstatus hijau dengan struktur higher low.',
          'Rejection wick bawah minimal 45% pada area EMA 20/50.',
          'Biarkan profit berjalan sampai resistance struktural berikutnya.',
        ],
      },
      streamNote: 'Simulasi swing trend multi-sesi BNB/USDT.',
    },
    {
      id: `bot_xrp_fade_${roundDate}`,
      displayName: 'DeltaHedge XRP',
      handle: '@bot_delta_xrp',
      avatarTone: 'from-rose-500 to-pink-600',
      primarySymbol: 'XRP/USDT',
      assetClass: 'crypto',
      basePriceUsd: 2.38,
      isCrypto247: true,
      initialCapitalUsd: 10000,
      baseRoiPct: 6.4,
      baseWinRatePct: 58.3,
      totalTrades: 36,
      maxDrawdownPct: 4.4,
      profitFactor: 1.62,
      strategy: {
        name: 'Short Resistance Rejection',
        style: 'Counter-Trend Short',
        summary: 'Mencari sinyal kelelahan beli pada area supply kuat dengan konfirmasi RSI overbought.',
        timeframe: '1H',
        bias: 'SHORT',
        leverage: 4,
        riskPercent: 1.0,
        targetRatio: 2.3,
        stopLossPct: 1.5,
        takeProfitPct: 3.45,
        overlays: ['ema20', 'bb'],
        subPanes: ['rsi', 'macd'],
        entryRules: [
          'RSI(14) > 72 disertai upper wick penolakan di zona supply.',
          'Close candle berada kembali di bawah upper Bollinger Band.',
          'Disiplin cut-loss bila terjadi breakout dengan volume 2x rata-rata.',
        ],
      },
      streamNote: 'Simulasi lindung nilai short pada pair XRP/USDT.',
    },
    {
      id: `bot_gold_macro_${roundDate}`,
      displayName: 'Aurum Quant XAU',
      handle: '@bot_aurum_xau',
      avatarTone: 'from-yellow-500 to-amber-600',
      primarySymbol: 'XAU/USD',
      assetClass: 'commodities',
      basePriceUsd: 2648,
      isCrypto247: false,
      initialCapitalUsd: 10000,
      baseRoiPct: 5.2,
      baseWinRatePct: 62.0,
      totalTrades: 19,
      maxDrawdownPct: 2.2,
      profitFactor: 1.78,
      strategy: {
        name: 'London-NY Session Break',
        style: 'Session Breakout',
        summary: 'Mengambil momentum breakout range Asia saat pembukaan sesi London dan New York.',
        timeframe: '1H',
        bias: 'LONG',
        leverage: 5,
        riskPercent: 1.0,
        targetRatio: 2.0,
        stopLossPct: 0.7,
        takeProfitPct: 1.4,
        overlays: ['ema50', 'vwap'],
        subPanes: ['volume', 'macd'],
        entryRules: [
          'Tunggu candle 1H close di luar range sesi Asia.',
          'Pastikan spread rendah dan arah DXY tidak berlawanan tajam.',
          'Stop loss di titik tengah range Asia.',
        ],
      },
      streamNote: 'Simulasi breakout sesi global XAU/USD (Emas).',
    },
  ];

  return bots.map((b, idx) => {
    const roi = Number((b.baseRoiPct + jitter(idx + 1, 2.4)).toFixed(2));
    const currentEquityUsd = Number((b.initialCapitalUsd * (1 + roi / 100)).toFixed(2));
    const winRatePct = Number(Math.max(45, Math.min(82, b.baseWinRatePct + jitter(idx + 11, 3.2))).toFixed(1));
    return {
      id: b.id,
      roundDate,
      displayName: b.displayName,
      handle: b.handle,
      participantType: 'ai_bot',
      avatarTone: b.avatarTone,
      isCrypto247: b.isCrypto247,
      primarySymbol: b.primarySymbol,
      assetClass: b.assetClass,
      basePriceUsd: b.basePriceUsd,
      initialCapitalUsd: b.initialCapitalUsd,
      currentEquityUsd,
      roiPct: roi,
      winRatePct,
      totalTrades: b.totalTrades,
      maxDrawdownPct: b.maxDrawdownPct,
      profitFactor: b.profitFactor,
      strategy: b.strategy,
      joinedAt: `${roundDate}T00:00:00+07:00`,
      isLiveActive: true,
      streamNote: b.streamNote,
      isDemoSeed: true,
    };
  });
}

const HUMAN_TONES = [
  'from-emerald-600 to-cyan-600',
  'from-teal-500 to-emerald-600',
  'from-blue-600 to-indigo-600',
  'from-violet-600 to-fuchsia-600',
  'from-amber-600 to-rose-600',
  'from-cyan-600 to-sky-600',
];

export function mapEntryDocToParticipant(entry: CompetitionEntryDoc): CompetitionParticipant {
  const assetMeta = resolveCompetitionAssetMeta(entry.primarySymbol);
  const seed = hashStringSeed(entry.id);
  const avatarTone = HUMAN_TONES[seed % HUMAN_TONES.length];
  const handleSlug = entry.displayName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 18);

  const stopLossPct = entry.riskPercent >= 2 ? 1.8 : 1.25;
  const takeProfitPct = Number((stopLossPct * entry.targetRatio).toFixed(2));

  return {
    id: entry.id,
    roundDate: entry.roundDate,
    userId: entry.userId,
    displayName: entry.displayName,
    handle: `@${handleSlug || 'trader'}`,
    participantType: 'human',
    avatarTone,
    isCrypto247: assetMeta.isCrypto247,
    primarySymbol: entry.primarySymbol,
    assetClass: entry.assetClass || assetMeta.assetClass,
    basePriceUsd: assetMeta.basePriceUsd,
    initialCapitalUsd: entry.initialCapitalUsd,
    currentEquityUsd: entry.currentEquityUsd,
    roiPct: entry.roiPct,
    winRatePct: entry.winRatePct,
    totalTrades: entry.totalTrades,
    maxDrawdownPct: entry.maxDrawdownPct,
    profitFactor: entry.profitFactor,
    strategy: {
      name: entry.strategyName,
      style: entry.strategyStyle,
      summary: entry.strategySummary,
      timeframe: entry.timeframe,
      bias: entry.bias,
      leverage: entry.leverage,
      riskPercent: entry.riskPercent,
      targetRatio: entry.targetRatio,
      stopLossPct,
      takeProfitPct,
      overlays: ['ema20', 'ema50'],
      subPanes: ['volume', 'rsi'],
      entryRules: [
        entry.strategySummary,
        `Timeframe fokus ${entry.timeframe} dengan arah utama ${entry.bias}.`,
        `Manajemen risiko ${entry.riskPercent}% per posisi, leverage ${entry.leverage}x, rasio R:R 1:${entry.targetRatio}.`,
      ],
    },
    joinedAt: entry.createdAt,
    isLiveActive: true,
    streamNote: `Pratinjau simulasi strategi ${entry.displayName} pada ${entry.primarySymbol}.`,
  };
}

/**
 * Computes strictly fair leaderboard ranking: purely by simulated ROI % descending.
 * Tie-breakers: profitFactor descending, winRatePct descending, joinedAt ascending.
 */
export function sortCompetitionLeaderboard(
  participants: CompetitionParticipant[],
): Array<CompetitionParticipant & { rank: number }> {
  const sorted = [...participants].sort((a, b) => {
    if (b.roiPct !== a.roiPct) return b.roiPct - a.roiPct;
    if (b.profitFactor !== a.profitFactor) return b.profitFactor - a.profitFactor;
    if (b.winRatePct !== a.winRatePct) return b.winRatePct - a.winRatePct;
    return Date.parse(a.joinedAt) - Date.parse(b.joinedAt);
  });
  return sorted.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

export interface SimulatedCandle {
  open: number;
  high: number;
  low: number;
  close: number;
  ema: number;
  volume: number;
}

export function generateLiveSimulatedSeries(
  participant: CompetitionParticipant,
  tick: number,
  barCount = 34,
): {
  candles: SimulatedCandle[];
  lastPrice: number;
  changePct: number;
  entryPrice: number;
  stopLossPrice: number;
  takeProfitPrice: number;
  equityCurve: number[];
  recentTrades: Array<{
    id: string;
    symbol: string;
    side: TradeSide;
    pnlPct: number;
    entry: number;
    exit: number;
    timeAgo: string;
  }>;
} {
  const seed = hashStringSeed(`${participant.id}-${participant.primarySymbol}`);
  const rng = seededRand(seed);
  const base = participant.basePriceUsd;
  const volScale = participant.isCrypto247 ? 0.0085 : 0.0038;
  const drift = participant.strategy.bias === 'LONG' ? 0.0012 : -0.001;

  const rawCandles: SimulatedCandle[] = [];
  let prev = base * (0.97 + rng() * 0.03);
  let ema = prev;

  for (let i = 0; i < barCount + (tick % 12); i += 1) {
    const stepWave = Math.sin((i + tick * 0.35) * 0.45) * volScale * 0.55;
    const delta = (rng() - 0.48) * volScale * 1.9 + drift + stepWave;
    const open = prev;
    const close = Math.max(base * 0.5, open * (1 + delta));
    const wickUp = rng() * volScale * 0.9 * open;
    const wickDn = rng() * volScale * 0.9 * open;
    const high = Math.max(open, close) + wickUp;
    const low = Math.min(open, close) - wickDn;
    ema = ema * 0.8 + close * 0.2;
    const volume = 30 + rng() * 70;
    rawCandles.push({ open, high, low, close, ema, volume });
    prev = close;
  }

  const candles = rawCandles.slice(-barCount);
  const livePulse = Math.sin(tick * 0.9 + (seed % 7)) * volScale * 0.28;
  const lastCandle = candles[candles.length - 1];
  const lastPrice = Number((lastCandle.close * (1 + livePulse)).toFixed(base < 10 ? 4 : 2));
  candles[candles.length - 1] = {
    ...lastCandle,
    close: lastPrice,
    high: Math.max(lastCandle.high, lastPrice),
    low: Math.min(lastCandle.low, lastPrice),
  };

  const firstOpen = candles[0].open;
  const changePct = Number((((lastPrice - firstOpen) / firstOpen) * 100).toFixed(2));
  const entryPrice = Number((lastPrice * (participant.strategy.bias === 'LONG' ? 0.996 : 1.004)).toFixed(base < 10 ? 4 : 2));
  const slFactor = participant.strategy.stopLossPct / 100;
  const tpFactor = participant.strategy.takeProfitPct / 100;
  const stopLossPrice = Number(
    (entryPrice * (participant.strategy.bias === 'LONG' ? 1 - slFactor : 1 + slFactor)).toFixed(
      base < 10 ? 4 : 2,
    ),
  );
  const takeProfitPrice = Number(
    (entryPrice * (participant.strategy.bias === 'LONG' ? 1 + tpFactor : 1 - tpFactor)).toFixed(
      base < 10 ? 4 : 2,
    ),
  );

  // Build equity curve ending at participant's real equity
  const equityCurve: number[] = [];
  let eq = participant.initialCapitalUsd;
  const targetEq = participant.currentEquityUsd;
  const eqSteps = 18;
  for (let i = 0; i < eqSteps; i += 1) {
    const progress = i / (eqSteps - 1);
    const smooth = eq + (targetEq - eq) * progress;
    const wobble = (rng() - 0.5) * Math.abs(targetEq - eq) * 0.35 * (1 - progress);
    equityCurve.push(Number((smooth + wobble).toFixed(2)));
  }
  equityCurve[equityCurve.length - 1] = targetEq;

  const tradeRng = seededRand(seed + 555);
  const minsAgo = ['2 mnt lalu', '14 mnt lalu', '38 mnt lalu', '1 jam lalu', '2 jam lalu'];
  const recentTrades = minsAgo.map((timeAgo, idx) => {
    const isWin = tradeRng() < participant.winRatePct / 100;
    const pnlPct = isWin
      ? Number((0.7 + tradeRng() * 2.8).toFixed(2))
      : Number((-(0.5 + tradeRng() * 1.4)).toFixed(2));
    const side: TradeSide =
      tradeRng() < 0.72 ? participant.strategy.bias : participant.strategy.bias === 'LONG' ? 'SHORT' : 'LONG';
    const e = Number((base * (0.985 + tradeRng() * 0.03)).toFixed(base < 10 ? 4 : 2));
    const exit = Number(
      (e * (1 + (side === 'LONG' ? pnlPct : -pnlPct) / 100)).toFixed(base < 10 ? 4 : 2),
    );
    return {
      id: `${participant.id}_t_${idx}`,
      symbol: participant.primarySymbol,
      side,
      pnlPct,
      entry: e,
      exit,
      timeAgo,
    };
  });

  return {
    candles,
    lastPrice,
    changePct,
    entryPrice,
    stopLossPrice,
    takeProfitPrice,
    equityCurve,
    recentTrades,
  };
}
