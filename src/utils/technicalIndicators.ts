import type { OhlcCandle } from '../types/trading';

export interface ComputedIndicatorSeries {
  heikinAshi: OhlcCandle[];
  ema9: (number | null)[];
  ema20: (number | null)[];
  ema50: (number | null)[];
  ema200: (number | null)[];
  sma20: (number | null)[];
  sma50: (number | null)[];
  bbUpper: (number | null)[];
  bbMiddle: (number | null)[];
  bbLower: (number | null)[];
  vwap: (number | null)[];
  supertrend: { value: number | null; trend: 1 | -1 }[];
  parabolicSar: { value: number | null; isUp: boolean }[];
  ichimoku: {
    tenkan: (number | null)[];
    kijun: (number | null)[];
    senkouA: (number | null)[];
    senkouB: (number | null)[];
  };
  pivots: {
    pp: number;
    r1: number;
    r2: number;
    s1: number;
    s2: number;
  } | null;
  volumeMa20: (number | null)[];
  rsi14: (number | null)[];
  macdLine: (number | null)[];
  macdSignal: (number | null)[];
  macdHist: (number | null)[];
  stochK: (number | null)[];
  stochD: (number | null)[];
  atr14: (number | null)[];
  adx14: { adx: (number | null)[]; plusDi: (number | null)[]; minusDi: (number | null)[] };
  obv: (number | null)[];
  cci20: (number | null)[];
}

function calcSma(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = Array(values.length).fill(null);
  if (period <= 0) return out;
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

function calcEma(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = Array(values.length).fill(null);
  if (values.length === 0 || period <= 0) return out;
  const k = 2 / (period + 1);
  let ema: number | null = null;
  let seedSum = 0;
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) {
      seedSum += values[i];
    } else if (i === period - 1) {
      seedSum += values[i];
      ema = seedSum / period;
      out[i] = ema;
    } else if (ema !== null) {
      ema = values[i] * k + ema * (1 - k);
      out[i] = ema;
    }
  }
  return out;
}

function calcTrueRange(candles: OhlcCandle[]): number[] {
  return candles.map((c, i) => {
    if (i === 0) return Math.max(0, c.high - c.low);
    const prevClose = candles[i - 1].close;
    return Math.max(
      c.high - c.low,
      Math.abs(c.high - prevClose),
      Math.abs(c.low - prevClose),
    );
  });
}

function calcWilderAtr(candles: OhlcCandle[], period = 14): (number | null)[] {
  const tr = calcTrueRange(candles);
  const out: (number | null)[] = Array(candles.length).fill(null);
  if (candles.length < period) return out;
  let sum = 0;
  for (let i = 0; i < period; i++) sum += tr[i];
  let prevAtr = sum / period;
  out[period - 1] = prevAtr;
  for (let i = period; i < candles.length; i++) {
    prevAtr = (prevAtr * (period - 1) + tr[i]) / period;
    out[i] = prevAtr;
  }
  return out;
}

function calcHeikinAshi(candles: OhlcCandle[]): OhlcCandle[] {
  const out: OhlcCandle[] = [];
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const haClose = (c.open + c.high + c.low + c.close) / 4;
    const haOpen =
      i === 0 ? (c.open + c.close) / 2 : (out[i - 1].open + out[i - 1].close) / 2;
    const haHigh = Math.max(c.high, haOpen, haClose);
    const haLow = Math.min(c.low, haOpen, haClose);
    out.push({
      ...c,
      open: haOpen,
      high: haHigh,
      low: haLow,
      close: haClose,
    });
  }
  return out;
}

function calcBollinger(closes: number[], period = 20, mult = 2) {
  const middle = calcSma(closes, period);
  const upper: (number | null)[] = Array(closes.length).fill(null);
  const lower: (number | null)[] = Array(closes.length).fill(null);
  for (let i = period - 1; i < closes.length; i++) {
    const m = middle[i];
    if (m === null) continue;
    let sq = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const diff = closes[j] - m;
      sq += diff * diff;
    }
    const std = Math.sqrt(sq / period);
    upper[i] = m + mult * std;
    lower[i] = m - mult * std;
  }
  return { upper, middle, lower };
}

function calcVwap(candles: OhlcCandle[]): (number | null)[] {
  let cumPv = 0;
  let cumVol = 0;
  return candles.map((c) => {
    const typical = (c.high + c.low + c.close) / 3;
    const vol = Math.max(1e-6, c.volume || 1);
    cumPv += typical * vol;
    cumVol += vol;
    return cumVol > 0 ? cumPv / cumVol : typical;
  });
}

function calcSupertrend(
  candles: OhlcCandle[],
  atrPeriod = 10,
  multiplier = 3,
): { value: number | null; trend: 1 | -1 }[] {
  const atr = calcWilderAtr(candles, atrPeriod);
  const out: { value: number | null; trend: 1 | -1 }[] = candles.map(() => ({
    value: null,
    trend: 1,
  }));

  let finalUpper = 0;
  let finalLower = 0;
  let trend: 1 | -1 = 1;

  for (let i = 0; i < candles.length; i++) {
    const curAtr = atr[i];
    if (curAtr === null) continue;
    const hl2 = (candles[i].high + candles[i].low) / 2;
    const basicUpper = hl2 + multiplier * curAtr;
    const basicLower = hl2 - multiplier * curAtr;

    if (i === atrPeriod - 1 || finalUpper === 0) {
      finalUpper = basicUpper;
      finalLower = basicLower;
      trend = candles[i].close >= hl2 ? 1 : -1;
    } else {
      const prevClose = candles[i - 1].close;
      finalUpper = basicUpper < finalUpper || prevClose > finalUpper ? basicUpper : finalUpper;
      finalLower = basicLower > finalLower || prevClose < finalLower ? basicLower : finalLower;

      if (trend === 1 && candles[i].close < finalLower) {
        trend = -1;
      } else if (trend === -1 && candles[i].close > finalUpper) {
        trend = 1;
      }
    }

    out[i] = {
      value: trend === 1 ? finalLower : finalUpper,
      trend,
    };
  }
  return out;
}

function calcParabolicSar(
  candles: OhlcCandle[],
  step = 0.02,
  maxAf = 0.2,
): { value: number | null; isUp: boolean }[] {
  if (candles.length < 3) {
    return candles.map(() => ({ value: null, isUp: true }));
  }

  const out: { value: number | null; isUp: boolean }[] = Array(candles.length)
    .fill(null)
    .map(() => ({ value: null, isUp: true }));

  let isUp = candles[1].close >= candles[0].close;
  let af = step;
  let ep = isUp ? Math.max(candles[0].high, candles[1].high) : Math.min(candles[0].low, candles[1].low);
  let sar = isUp ? Math.min(candles[0].low, candles[1].low) : Math.max(candles[0].high, candles[1].high);

  for (let i = 2; i < candles.length; i++) {
    const prev1 = candles[i - 1];
    const prev2 = candles[i - 2];
    const curr = candles[i];

    let nextSar = sar + af * (ep - sar);
    if (isUp) {
      nextSar = Math.min(nextSar, prev1.low, prev2.low);
      if (curr.low < nextSar) {
        isUp = false;
        nextSar = ep;
        ep = curr.low;
        af = step;
      } else if (curr.high > ep) {
        ep = curr.high;
        af = Math.min(maxAf, af + step);
      }
    } else {
      nextSar = Math.max(nextSar, prev1.high, prev2.high);
      if (curr.high > nextSar) {
        isUp = true;
        nextSar = ep;
        ep = curr.high;
        af = step;
      } else if (curr.low < ep) {
        ep = curr.low;
        af = Math.min(maxAf, af + step);
      }
    }
    sar = nextSar;
    out[i] = { value: sar, isUp };
  }
  return out;
}

function calcDonchianMid(candles: OhlcCandle[], period: number): (number | null)[] {
  return candles.map((_, i) => {
    if (i < period - 1) return null;
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      if (candles[j].high > hi) hi = candles[j].high;
      if (candles[j].low < lo) lo = candles[j].low;
    }
    return (hi + lo) / 2;
  });
}

function calcIchimoku(candles: OhlcCandle[]) {
  const tenkan = calcDonchianMid(candles, 9);
  const kijun = calcDonchianMid(candles, 26);
  const senkouB = calcDonchianMid(candles, 52);
  const senkouA = candles.map((_, i) => {
    const t = tenkan[i];
    const k = kijun[i];
    if (t === null || k === null) return null;
    return (t + k) / 2;
  });
  return { tenkan, kijun, senkouA, senkouB };
}

function calcRsi(closes: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = Array(closes.length).fill(null);
  if (closes.length <= period) return out;
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) avgGain += diff;
    else avgLoss -= diff;
  }
  avgGain /= period;
  avgLoss /= period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

function calcMacd(closes: number[]) {
  const ema12 = calcEma(closes, 12);
  const ema26 = calcEma(closes, 26);
  const macdLine: (number | null)[] = closes.map((_, i) => {
    const a = ema12[i];
    const b = ema26[i];
    return a !== null && b !== null ? a - b : null;
  });

  const validValues: number[] = [];
  const validIndices: number[] = [];
  macdLine.forEach((v, i) => {
    if (v !== null) {
      validValues.push(v);
      validIndices.push(i);
    }
  });

  const sigCompact = calcEma(validValues, 9);
  const macdSignal: (number | null)[] = Array(closes.length).fill(null);
  sigCompact.forEach((v, j) => {
    macdSignal[validIndices[j]] = v;
  });

  const macdHist: (number | null)[] = closes.map((_, i) => {
    const m = macdLine[i];
    const s = macdSignal[i];
    return m !== null && s !== null ? m - s : null;
  });
  return { macdLine, macdSignal, macdHist };
}

function calcStochastic(candles: OhlcCandle[], kPeriod = 14, smoothK = 3, dPeriod = 3) {
  const rawK: number[] = [];
  const rawIndices: number[] = [];
  for (let i = kPeriod - 1; i < candles.length; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - kPeriod + 1; j <= i; j++) {
      if (candles[j].high > hi) hi = candles[j].high;
      if (candles[j].low < lo) lo = candles[j].low;
    }
    const span = Math.max(1e-9, hi - lo);
    rawK.push(((candles[i].close - lo) / span) * 100);
    rawIndices.push(i);
  }

  const smoothed = calcSma(rawK, smoothK);
  const stochK: (number | null)[] = Array(candles.length).fill(null);
  const validK: number[] = [];
  const validKIdx: number[] = [];
  smoothed.forEach((v, idx) => {
    if (v !== null) {
      const origIdx = rawIndices[idx];
      stochK[origIdx] = v;
      validK.push(v);
      validKIdx.push(origIdx);
    }
  });

  const dCompact = calcSma(validK, dPeriod);
  const stochD: (number | null)[] = Array(candles.length).fill(null);
  dCompact.forEach((v, idx) => {
    stochD[validKIdx[idx]] = v;
  });

  return { stochK, stochD };
}

function calcAdx(candles: OhlcCandle[], period = 14) {
  const n = candles.length;
  const plusDi: (number | null)[] = Array(n).fill(null);
  const minusDi: (number | null)[] = Array(n).fill(null);
  const adx: (number | null)[] = Array(n).fill(null);
  if (n < period * 2) return { adx, plusDi, minusDi };

  const tr = calcTrueRange(candles);
  const dmPlus: number[] = Array(n).fill(0);
  const dmMinus: number[] = Array(n).fill(0);
  for (let i = 1; i < n; i++) {
    const upMove = candles[i].high - candles[i - 1].high;
    const downMove = candles[i - 1].low - candles[i].low;
    dmPlus[i] = upMove > downMove && upMove > 0 ? upMove : 0;
    dmMinus[i] = downMove > upMove && downMove > 0 ? downMove : 0;
  }

  let smTr = 0;
  let smPlus = 0;
  let smMinus = 0;
  for (let i = 1; i <= period; i++) {
    smTr += tr[i];
    smPlus += dmPlus[i];
    smMinus += dmMinus[i];
  }

  const dxList: number[] = [];
  const dxIndices: number[] = [];

  for (let i = period; i < n; i++) {
    if (i > period) {
      smTr = smTr - smTr / period + tr[i];
      smPlus = smPlus - smPlus / period + dmPlus[i];
      smMinus = smMinus - smMinus / period + dmMinus[i];
    }
    const pdi = smTr > 0 ? (smPlus / smTr) * 100 : 0;
    const mdi = smTr > 0 ? (smMinus / smTr) * 100 : 0;
    plusDi[i] = pdi;
    minusDi[i] = mdi;
    const diSum = pdi + mdi;
    const dx = diSum > 0 ? (Math.abs(pdi - mdi) / diSum) * 100 : 0;
    dxList.push(dx);
    dxIndices.push(i);
  }

  if (dxList.length >= period) {
    let adxVal = 0;
    for (let j = 0; j < period; j++) adxVal += dxList[j];
    adxVal /= period;
    adx[dxIndices[period - 1]] = adxVal;
    for (let j = period; j < dxList.length; j++) {
      adxVal = (adxVal * (period - 1) + dxList[j]) / period;
      adx[dxIndices[j]] = adxVal;
    }
  }

  return { adx, plusDi, minusDi };
}

function calcObv(candles: OhlcCandle[]): (number | null)[] {
  let running = 0;
  return candles.map((c, i) => {
    if (i > 0) {
      if (c.close > candles[i - 1].close) running += c.volume || 0;
      else if (c.close < candles[i - 1].close) running -= c.volume || 0;
    }
    return running;
  });
}

function calcCci(candles: OhlcCandle[], period = 20): (number | null)[] {
  const tp = candles.map((c) => (c.high + c.low + c.close) / 3);
  const smaTp = calcSma(tp, period);
  const out: (number | null)[] = Array(candles.length).fill(null);
  for (let i = period - 1; i < candles.length; i++) {
    const mean = smaTp[i];
    if (mean === null) continue;
    let mad = 0;
    for (let j = i - period + 1; j <= i; j++) {
      mad += Math.abs(tp[j] - mean);
    }
    mad /= period;
    out[i] = mad > 0 ? (tp[i] - mean) / (0.015 * mad) : 0;
  }
  return out;
}

export function computeTechnicalIndicators(candles: OhlcCandle[]): ComputedIndicatorSeries {
  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume || 0);
  const bb = calcBollinger(closes, 20, 2);
  const macd = calcMacd(closes);
  const stoch = calcStochastic(candles, 14, 3, 3);

  let pivots: ComputedIndicatorSeries['pivots'] = null;
  if (candles.length >= 10) {
    const windowSlice = candles.slice(-Math.min(24, candles.length));
    const hi = Math.max(...windowSlice.map((c) => c.high));
    const lo = Math.min(...windowSlice.map((c) => c.low));
    const cl = windowSlice[windowSlice.length - 1].close;
    const pp = (hi + lo + cl) / 3;
    pivots = {
      pp,
      r1: 2 * pp - lo,
      r2: pp + (hi - lo),
      s1: 2 * pp - hi,
      s2: pp - (hi - lo),
    };
  }

  return {
    heikinAshi: calcHeikinAshi(candles),
    ema9: calcEma(closes, 9),
    ema20: calcEma(closes, 20),
    ema50: calcEma(closes, 50),
    ema200: calcEma(closes, 200),
    sma20: calcSma(closes, 20),
    sma50: calcSma(closes, 50),
    bbUpper: bb.upper,
    bbMiddle: bb.middle,
    bbLower: bb.lower,
    vwap: calcVwap(candles),
    supertrend: calcSupertrend(candles, 10, 3),
    parabolicSar: calcParabolicSar(candles, 0.02, 0.2),
    ichimoku: calcIchimoku(candles),
    pivots,
    volumeMa20: calcSma(volumes, 20),
    rsi14: calcRsi(closes, 14),
    macdLine: macd.macdLine,
    macdSignal: macd.macdSignal,
    macdHist: macd.macdHist,
    stochK: stoch.stochK,
    stochD: stoch.stochD,
    atr14: calcWilderAtr(candles, 14),
    adx14: calcAdx(candles, 14),
    obv: calcObv(candles),
    cci20: calcCci(candles, 20),
  };
}
