import type { AssetCandlePoint } from '../types/marketIntelligence';

export type SignalTone = 'bullish' | 'bearish' | 'neutral';

export interface IndicatorSignal {
  id: string;
  label: string;
  value: string;
  signal: SignalTone;
  detail: string;
}

export interface BollingerBandPoint {
  middle: number | null;
  upper: number | null;
  lower: number | null;
}

export interface AssetTechnicalSummary {
  ema20Series: Array<number | null>;
  ema50Series: Array<number | null>;
  sma20Series: Array<number | null>;
  bbSeries: BollingerBandPoint[];
  rsiSeries: Array<number | null>;
  macdSeries: Array<{ macd: number | null; signal: number | null; hist: number | null }>;
  latestPrice: number;
  firstPrice: number;
  periodChangePct: number;
  periodHigh: number;
  periodLow: number;
  rangePositionPct: number;
  recentSupport: number;
  recentResistance: number;
  ema20: number;
  ema50: number;
  sma20: number;
  rsi14: number;
  macd: number;
  macdSignal: number;
  macdHist: number;
  bbUpper: number;
  bbMiddle: number;
  bbLower: number;
  bbWidthPct: number;
  bbPercentB: number;
  atr14: number;
  atrPct: number;
  volumeRatio20: number | null;
  bullishCount: number;
  bearishCount: number;
  neutralCount: number;
  overallScore: number; // -100 to +100
  overallTone: SignalTone;
  signals: IndicatorSignal[];
  pivots: {
    r2: number;
    r1: number;
    p: number;
    s1: number;
    s2: number;
  };
  fibonacci: Array<{ ratio: string; price: number; label: string }>;
}

export function computeEmaSeries(values: number[], period: number): Array<number | null> {
  if (values.length === 0) return [];
  const k = 2 / (period + 1);
  const out: Array<number | null> = [];
  let ema = values[0];
  for (let i = 0; i < values.length; i += 1) {
    ema = i === 0 ? values[i] : values[i] * k + ema * (1 - k);
    out.push(i >= Math.min(2, period - 1) ? ema : null);
  }
  return out;
}

export function computeSmaSeries(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = [];
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) {
      out.push(sum / period);
    } else {
      out.push(null);
    }
  }
  return out;
}

export function computeBollingerSeries(
  closes: number[],
  period = 20,
  mult = 2,
): BollingerBandPoint[] {
  const out: BollingerBandPoint[] = [];
  for (let i = 0; i < closes.length; i += 1) {
    if (i < period - 1) {
      out.push({ middle: null, upper: null, lower: null });
      continue;
    }
    const slice = closes.slice(i - period + 1, i + 1);
    const mean = slice.reduce((acc, v) => acc + v, 0) / period;
    const variance = slice.reduce((acc, v) => acc + (v - mean) ** 2, 0) / period;
    const std = Math.sqrt(Math.max(0, variance));
    out.push({
      middle: mean,
      upper: mean + std * mult,
      lower: Math.max(0, mean - std * mult),
    });
  }
  return out;
}

export function computeRsiSeries(closes: number[], period = 14): Array<number | null> {
  const out: Array<number | null> = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;
  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i += 1) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gainSum += diff;
    else lossSum += Math.abs(diff);
  }
  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < closes.length; i += 1) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export function computeMacdSeries(
  closes: number[],
  fast = 12,
  slow = 26,
  signalPeriod = 9,
): Array<{ macd: number | null; signal: number | null; hist: number | null }> {
  if (closes.length === 0) return [];
  const kFast = 2 / (fast + 1);
  const kSlow = 2 / (slow + 1);
  const kSig = 2 / (signalPeriod + 1);

  let emaFast = closes[0];
  let emaSlow = closes[0];
  let emaSig: number | null = null;

  return closes.map((price, idx) => {
    emaFast = idx === 0 ? price : price * kFast + emaFast * (1 - kFast);
    emaSlow = idx === 0 ? price : price * kSlow + emaSlow * (1 - kSlow);
    const macd = emaFast - emaSlow;
    if (idx === 0) {
      emaSig = macd;
    } else {
      emaSig = macd * kSig + (emaSig ?? macd) * (1 - kSig);
    }
    const ready = idx >= Math.min(8, slow - 1);
    return {
      macd: ready ? macd : null,
      signal: ready ? emaSig : null,
      hist: ready ? macd - emaSig : null,
    };
  });
}

export function computeAtr14(candles: AssetCandlePoint[]): number {
  if (candles.length < 2) return 0;
  const trs: number[] = [];
  for (let i = 1; i < candles.length; i += 1) {
    const curr = candles[i];
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      curr.high - curr.low,
      Math.abs(curr.high - prevClose),
      Math.abs(curr.low - prevClose),
    );
    if (Number.isFinite(tr)) trs.push(tr);
  }
  if (trs.length === 0) return 0;
  const slice = trs.slice(-14);
  return slice.reduce((acc, v) => acc + v, 0) / slice.length;
}

export function analyzeCandles(
  candles: AssetCandlePoint[],
  fallbackPrice: number,
  isEn: boolean,
): AssetTechnicalSummary | null {
  if (!candles || candles.length < 3) return null;

  const closes = candles.map((c) => c.close);
  const latestPrice = closes[closes.length - 1] || fallbackPrice;
  const firstPrice = closes[0] || fallbackPrice;
  const periodChangePct = firstPrice > 0 ? ((latestPrice - firstPrice) / firstPrice) * 100 : 0;

  const periodHigh = Math.max(...candles.map((c) => c.high));
  const periodLow = Math.min(...candles.map((c) => c.low));
  const span = Math.max(1e-9, periodHigh - periodLow);
  const rangePositionPct = Math.min(100, Math.max(0, ((latestPrice - periodLow) / span) * 100));

  const recentSlice = candles.slice(-30);
  const recentSupport = Math.min(...recentSlice.map((c) => c.low));
  const recentResistance = Math.max(...recentSlice.map((c) => c.high));

  const ema20Series = computeEmaSeries(closes, 20);
  const ema50Series = computeEmaSeries(closes, 50);
  const sma20Series = computeSmaSeries(closes, Math.min(20, closes.length));
  const bbSeries = computeBollingerSeries(closes, Math.min(20, closes.length), 2);
  const rsiSeries = computeRsiSeries(closes, Math.min(14, Math.max(5, closes.length - 2)));
  const macdSeries = computeMacdSeries(closes);

  const ema20 = ema20Series[ema20Series.length - 1] ?? latestPrice;
  const ema50 = ema50Series[ema50Series.length - 1] ?? latestPrice;
  const sma20 = sma20Series[sma20Series.length - 1] ?? latestPrice;
  const lastRsi = rsiSeries[rsiSeries.length - 1] ?? 50;
  const lastMacd = macdSeries[macdSeries.length - 1] ?? { macd: 0, signal: 0, hist: 0 };
  const lastBb = bbSeries[bbSeries.length - 1] ?? {
    middle: latestPrice,
    upper: latestPrice * 1.02,
    lower: latestPrice * 0.98,
  };

  const bbMiddle = lastBb.middle ?? latestPrice;
  const bbUpper = lastBb.upper ?? latestPrice * 1.02;
  const bbLower = lastBb.lower ?? latestPrice * 0.98;
  const bbWidthPct = bbMiddle > 0 ? ((bbUpper - bbLower) / bbMiddle) * 100 : 0;
  const bbRange = Math.max(1e-9, bbUpper - bbLower);
  const bbPercentB = ((latestPrice - bbLower) / bbRange) * 100;

  const atr14 = computeAtr14(candles);
  const atrPct = latestPrice > 0 ? (atr14 / latestPrice) * 100 : 0;

  const hasVol = candles.some((c) => c.volume > 0);
  let volumeRatio20: number | null = null;
  if (hasVol) {
    const volSlice = candles.slice(-21, -1).map((c) => c.volume);
    const avgVol = volSlice.length > 0 ? volSlice.reduce((a, b) => a + b, 0) / volSlice.length : 0;
    const lastVol = candles[candles.length - 1].volume;
    if (avgVol > 0) volumeRatio20 = lastVol / avgVol;
  }

  // Classic Pivot Points using recent completed range
  const p = (recentResistance + recentSupport + latestPrice) / 3;
  const r1 = 2 * p - recentSupport;
  const s1 = 2 * p - recentResistance;
  const r2 = p + (recentResistance - recentSupport);
  const s2 = p - (recentResistance - recentSupport);

  // Fibonacci retracements from period High -> Low
  const fibLevels = [
    { ratio: '0.236', val: periodHigh - span * 0.236, label: isEn ? 'Shallow Pullback' : 'Koreksi Dangkal' },
    { ratio: '0.382', val: periodHigh - span * 0.382, label: isEn ? 'Key Retrace' : 'Retracement Awal' },
    { ratio: '0.500', val: periodHigh - span * 0.5, label: isEn ? 'Equilibrium' : 'Titik Tengah' },
    { ratio: '0.618', val: periodHigh - span * 0.618, label: isEn ? 'Golden Pocket' : 'Area Golden Pocket' },
    { ratio: '0.786', val: periodHigh - span * 0.786, label: isEn ? 'Deep Demand' : 'Area Demand Dalam' },
  ].map((f) => ({ ratio: f.ratio, price: f.val, label: f.label }));

  const macdVal = lastMacd.macd ?? 0;
  const macdSig = lastMacd.signal ?? 0;
  const macdHist = lastMacd.hist ?? 0;

  const signals: IndicatorSignal[] = [
    {
      id: 'ema20',
      label: isEn ? 'Price vs EMA 20' : 'Harga vs EMA 20',
      value: latestPrice >= ema20 ? (isEn ? 'Above' : 'Di Atas') : isEn ? 'Below' : 'Di Bawah',
      signal: latestPrice > ema20 * 1.001 ? 'bullish' : latestPrice < ema20 * 0.999 ? 'bearish' : 'neutral',
      detail: `${(((latestPrice - ema20) / Math.max(1e-9, ema20)) * 100).toFixed(2)}%`,
    },
    {
      id: 'ema50',
      label: isEn ? 'Price vs EMA 50' : 'Harga vs EMA 50',
      value: latestPrice >= ema50 ? (isEn ? 'Above' : 'Di Atas') : isEn ? 'Below' : 'Di Bawah',
      signal: latestPrice > ema50 * 1.001 ? 'bullish' : latestPrice < ema50 * 0.999 ? 'bearish' : 'neutral',
      detail: `${(((latestPrice - ema50) / Math.max(1e-9, ema50)) * 100).toFixed(2)}%`,
    },
    {
      id: 'emacross',
      label: isEn ? 'EMA 20 / 50 Trend' : 'Struktur EMA 20/50',
      value: ema20 > ema50 ? (isEn ? 'Bullish Stack' : 'Golden Stack') : ema20 < ema50 ? (isEn ? 'Bearish Stack' : 'Bearish Stack') : 'Flat',
      signal: ema20 > ema50 * 1.001 ? 'bullish' : ema20 < ema50 * 0.999 ? 'bearish' : 'neutral',
      detail: `${(((ema20 - ema50) / Math.max(1e-9, ema50)) * 100).toFixed(2)}%`,
    },
    {
      id: 'rsi',
      label: 'RSI (14)',
      value: lastRsi.toFixed(1),
      signal:
        lastRsi >= 55 && lastRsi < 72
          ? 'bullish'
          : lastRsi <= 45 && lastRsi > 28
          ? 'bearish'
          : lastRsi <= 28
          ? 'bullish'
          : lastRsi >= 72
          ? 'bearish'
          : 'neutral',
      detail:
        lastRsi >= 70
          ? isEn ? 'Overbought' : 'Jenuh Beli'
          : lastRsi <= 30
          ? isEn ? 'Oversold' : 'Jenuh Jual'
          : isEn ? 'Healthy Zone' : 'Area Normal',
    },
    {
      id: 'macd',
      label: 'MACD (12, 26, 9)',
      value: macdHist >= 0 ? (isEn ? 'Positive' : 'Positif') : isEn ? 'Negative' : 'Negatif',
      signal: macdVal > macdSig && macdHist > 0 ? 'bullish' : macdVal < macdSig && macdHist < 0 ? 'bearish' : 'neutral',
      detail: macdHist >= 0 ? `+${macdHist.toFixed(4)}` : macdHist.toFixed(4),
    },
    {
      id: 'bb',
      label: 'Bollinger %B (20,2)',
      value: `${bbPercentB.toFixed(0)}%`,
      signal:
        bbPercentB >= 55 && bbPercentB <= 92
          ? 'bullish'
          : bbPercentB <= 45 && bbPercentB >= 8
          ? 'bearish'
          : 'neutral',
      detail: `${isEn ? 'Width' : 'Lebar'} ${bbWidthPct.toFixed(2)}%`,
    },
  ];

  const bullishCount = signals.filter((s) => s.signal === 'bullish').length;
  const bearishCount = signals.filter((s) => s.signal === 'bearish').length;
  const neutralCount = signals.filter((s) => s.signal === 'neutral').length;
  const overallScore = Math.round(((bullishCount - bearishCount) / signals.length) * 100);
  const overallTone: SignalTone = overallScore >= 25 ? 'bullish' : overallScore <= -25 ? 'bearish' : 'neutral';

  return {
    ema20Series,
    ema50Series,
    sma20Series,
    bbSeries,
    rsiSeries,
    macdSeries,
    latestPrice,
    firstPrice,
    periodChangePct,
    periodHigh,
    periodLow,
    rangePositionPct,
    recentSupport,
    recentResistance,
    ema20,
    ema50,
    sma20,
    rsi14: lastRsi,
    macd: macdVal,
    macdSignal: macdSig,
    macdHist,
    bbUpper,
    bbMiddle,
    bbLower,
    bbWidthPct,
    bbPercentB,
    atr14,
    atrPct,
    volumeRatio20,
    bullishCount,
    bearishCount,
    neutralCount,
    overallScore,
    overallTone,
    signals,
    pivots: { r2, r1, p, s1, s2 },
    fibonacci: fibLevels,
  };
}
