import type { ComputedTradeMetrics, TradeParameters } from '../types/trading';

export function getPriceDecimals(price: number, currency: 'USD' | 'IDR'): number {
  if (!Number.isFinite(price) || price <= 0) return currency === 'IDR' ? 0 : 2;
  if (currency === 'IDR') {
    if (price < 1) return 6;
    return price < 100 ? 2 : 0;
  }
  if (price >= 10) return 2;
  if (price >= 1) return 3;
  if (price >= 0.01) return 4;
  if (price >= 0.0001) return 6;
  if (price >= 0.000001) return 8;
  return 10;
}

export function formatPrice(price: number, currency: 'USD' | 'IDR'): string {
  if (!Number.isFinite(price)) return '-';
  const decimals = getPriceDecimals(price, currency);
  const minDecimals = price > 0 && price < 0.01 ? Math.min(decimals, 4) : decimals;
  if (currency === 'IDR') {
    return `Rp ${price.toLocaleString('id-ID', {
      minimumFractionDigits: minDecimals,
      maximumFractionDigits: decimals,
    })}`;
  }
  return `$${price.toLocaleString('en-US', {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatMoney(amount: number, currency: 'USD' | 'IDR'): string {
  if (!Number.isFinite(amount)) return '-';
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (currency === 'IDR') {
    return `${sign}Rp ${abs.toLocaleString('id-ID', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })}`;
  }
  return `${sign}$${abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatQuantity(qty: number): string {
  if (!Number.isFinite(qty) || qty <= 0) return '0';
  if (qty >= 1000) return qty.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (qty >= 1) return qty.toLocaleString('en-US', { maximumFractionDigits: 4 });
  return qty.toLocaleString('en-US', { maximumFractionDigits: 6 });
}

export function isShortTradeParams(params: Pick<TradeParameters, 'side' | 'entryPrice' | 'takeProfitPrice' | 'stopLossPrice'>): boolean {
  if (params.side === 'SHORT') return true;
  if (params.side === 'LONG') return false;
  return params.takeProfitPrice > 0 && params.entryPrice > 0 && params.takeProfitPrice < params.entryPrice;
}

export function computeEffectiveTakeProfit(params: TradeParameters): number {
  const isShort = isShortTradeParams(params);
  if (
    params.calcMode === 'auto_tp_from_ratio' &&
    params.entryPrice > 0 &&
    params.stopLossPrice > 0 &&
    params.targetRatio > 0
  ) {
    if (!isShort && params.stopLossPrice < params.entryPrice) {
      const riskPerUnit = params.entryPrice - params.stopLossPrice;
      const rawTp = params.entryPrice + riskPerUnit * params.targetRatio;
      const decimals = getPriceDecimals(params.entryPrice, params.currency);
      return Number(rawTp.toFixed(decimals));
    }
    if (isShort && params.stopLossPrice > params.entryPrice) {
      const riskPerUnit = params.stopLossPrice - params.entryPrice;
      const rawTp = Math.max(1e-9, params.entryPrice - riskPerUnit * params.targetRatio);
      const decimals = getPriceDecimals(params.entryPrice, params.currency);
      return Number(rawTp.toFixed(decimals));
    }
  }
  return params.takeProfitPrice;
}

/**
 * Menyalin SELURUH parameter dari rencana trade tersimpan (modal, leverage, rasio,
 * margin mode, risiko, fee, dan mode sizing) ke parameter kalkulator/eksekusi saat ini.
 *
 * Tujuan: memastikan saat user menekan "Eksekusi" pada Rencana Trade Tersimpan,
 * bukan hanya TP & SL yang diterapkan, tetapi seluruh konfigurasi manajemen risiko
 * yang sudah disetel sebelumnya (modal, leverage, R:R, dst) ikut tersalin 1:1.
 */
export function applySavedPlanToTradeParams(
  planParams: TradeParameters,
  base?: Partial<TradeParameters>,
): TradeParameters {
  const safeLeverage = Number.isFinite(planParams.leverage)
    ? Math.max(1, Math.min(100, Math.round(planParams.leverage)))
    : 1;
  const safeRisk = Number.isFinite(planParams.riskPercent)
    ? Math.max(0.1, Math.min(100, planParams.riskPercent))
    : 2;
  const safeRatio = Number.isFinite(planParams.targetRatio)
    ? Math.max(0.1, planParams.targetRatio)
    : 2;
  const safeFee = Number.isFinite(planParams.feePercent)
    ? Math.max(0, Math.min(5, planParams.feePercent))
    : 0.05;
  const safeCapital = Number.isFinite(planParams.capital)
    ? Math.max(0, planParams.capital)
    : 0;
  const effectiveTp = computeEffectiveTakeProfit({
    ...planParams,
    leverage: safeLeverage,
    riskPercent: safeRisk,
    targetRatio: safeRatio,
    feePercent: safeFee,
    capital: safeCapital,
  });

  return {
    ...(base || {}),
    symbol: planParams.symbol,
    assetName: planParams.assetName,
    timeframe: planParams.timeframe,
    currency: planParams.currency,
    side: planParams.side,
    capital: safeCapital,
    leverage: safeLeverage,
    marginMode: planParams.marginMode,
    riskPercent: safeRisk,
    targetRatio: safeRatio,
    calcMode: planParams.calcMode,
    entryPrice: planParams.entryPrice,
    takeProfitPrice: effectiveTp,
    stopLossPrice: planParams.stopLossPrice,
    feePercent: safeFee,
    useRiskAdjustedSizing: Boolean(planParams.useRiskAdjustedSizing),
  };
}

/**
 * Ringkasan singkat parameter rencana (modal, leverage, rasio, risiko) untuk tooltip / log.
 */
export function summarizeSavedPlanParams(planParams: TradeParameters): string {
  const cap = planParams.currency === 'IDR'
    ? `Rp ${Math.round(planParams.capital).toLocaleString('id-ID')}`
    : `$${planParams.capital.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  return `${cap} · ${planParams.leverage}x · R:R 1:${planParams.targetRatio} · Risiko ${planParams.riskPercent}%`;
}

export function computeTradeMetrics(params: TradeParameters): ComputedTradeMetrics {
  const capital = Math.max(0, Number(params.capital) || 0);
  const leverage = Math.max(1, Number(params.leverage) || 1);
  const riskPercent = Math.max(0.1, Math.min(100, Number(params.riskPercent) || 2));
  const entry = Number(params.entryPrice) || 0;
  const sl = Number(params.stopLossPrice) || 0;
  const tp = computeEffectiveTakeProfit(params);
  const feeRate = Math.max(0, (Number(params.feePercent) || 0) / 100);
  const isShort = isShortTradeParams(params);

  if (capital <= 0 || entry <= 0 || sl <= 0 || tp <= 0) {
    return {
      positionValue: 0,
      marginUsed: 0,
      freeMargin: capital,
      quantity: 0,
      stopDistancePercent: 0,
      takeProfitDistancePercent: 0,
      actualRatio: 0,
      grossProfit: 0,
      grossLoss: 0,
      totalFeesAtTp: 0,
      totalFeesAtSl: 0,
      netProfit: 0,
      netLoss: 0,
      roeProfitPercent: 0,
      roeLossPercent: 0,
      liquidationPrice: null,
      breakEvenPrice: entry,
      isLiquidationBeforeSl: false,
      isValidSetup: false,
      validationMessage: 'Masukkan modal, entry, take profit, dan stop loss yang valid (> 0).',
    };
  }

  if (!isShort && sl >= entry) {
    return {
      positionValue: 0,
      marginUsed: 0,
      freeMargin: capital,
      quantity: 0,
      stopDistancePercent: 0,
      takeProfitDistancePercent: ((tp - entry) / entry) * 100,
      actualRatio: 0,
      grossProfit: 0,
      grossLoss: 0,
      totalFeesAtTp: 0,
      totalFeesAtSl: 0,
      netProfit: 0,
      netLoss: 0,
      roeProfitPercent: 0,
      roeLossPercent: 0,
      liquidationPrice: null,
      breakEvenPrice: entry,
      isLiquidationBeforeSl: false,
      isValidSetup: false,
      validationMessage: 'Untuk posisi Bullish (Long), Stop Loss harus lebih rendah daripada Harga Entry.',
    };
  }

  if (!isShort && tp <= entry) {
    return {
      positionValue: 0,
      marginUsed: 0,
      freeMargin: capital,
      quantity: 0,
      stopDistancePercent: ((entry - sl) / entry) * 100,
      takeProfitDistancePercent: 0,
      actualRatio: 0,
      grossProfit: 0,
      grossLoss: 0,
      totalFeesAtTp: 0,
      totalFeesAtSl: 0,
      netProfit: 0,
      netLoss: 0,
      roeProfitPercent: 0,
      roeLossPercent: 0,
      liquidationPrice: null,
      breakEvenPrice: entry,
      isLiquidationBeforeSl: false,
      isValidSetup: false,
      validationMessage: 'Untuk posisi Bullish (Long), Take Profit harus lebih tinggi daripada Harga Entry.',
    };
  }

  if (isShort && sl <= entry) {
    return {
      positionValue: 0,
      marginUsed: 0,
      freeMargin: capital,
      quantity: 0,
      stopDistancePercent: 0,
      takeProfitDistancePercent: Math.max(0, ((entry - tp) / entry) * 100),
      actualRatio: 0,
      grossProfit: 0,
      grossLoss: 0,
      totalFeesAtTp: 0,
      totalFeesAtSl: 0,
      netProfit: 0,
      netLoss: 0,
      roeProfitPercent: 0,
      roeLossPercent: 0,
      liquidationPrice: null,
      breakEvenPrice: entry,
      isLiquidationBeforeSl: false,
      isValidSetup: false,
      validationMessage: 'Untuk posisi Bearish (Short), Stop Loss harus lebih tinggi daripada Harga Entry.',
    };
  }

  if (isShort && tp >= entry) {
    return {
      positionValue: 0,
      marginUsed: 0,
      freeMargin: capital,
      quantity: 0,
      stopDistancePercent: ((sl - entry) / entry) * 100,
      takeProfitDistancePercent: 0,
      actualRatio: 0,
      grossProfit: 0,
      grossLoss: 0,
      totalFeesAtTp: 0,
      totalFeesAtSl: 0,
      netProfit: 0,
      netLoss: 0,
      roeProfitPercent: 0,
      roeLossPercent: 0,
      liquidationPrice: null,
      breakEvenPrice: entry,
      isLiquidationBeforeSl: false,
      isValidSetup: false,
      validationMessage: 'Untuk posisi Bearish (Short), Take Profit harus lebih rendah daripada Harga Entry.',
    };
  }

  const stopDistance = isShort ? sl - entry : entry - sl;
  const rewardDistance = isShort ? entry - tp : tp - entry;
  const stopDistancePercent = (stopDistance / entry) * 100;
  const takeProfitDistancePercent = (rewardDistance / entry) * 100;
  const actualRatio = rewardDistance / Math.max(1e-9, stopDistance);

  const maxBuyingPower = capital * leverage;
  let positionValue = maxBuyingPower;

  if (params.useRiskAdjustedSizing) {
    const maxRiskAmount = capital * (riskPercent / 100);
    const slLossRate = stopDistance / entry + feeRate * (1 + sl / entry);
    const riskSizedPosition = slLossRate > 0 ? maxRiskAmount / slLossRate : maxBuyingPower;
    positionValue = Math.min(maxBuyingPower, riskSizedPosition);
  }

  const marginUsed = positionValue / leverage;
  const freeMargin = Math.max(0, capital - marginUsed);
  const quantity = positionValue / entry;

  const grossProfit = quantity * rewardDistance;
  const grossLoss = quantity * stopDistance;

  const entryFee = positionValue * feeRate;
  const exitFeeTp = quantity * tp * feeRate;
  const exitFeeSl = quantity * sl * feeRate;

  const totalFeesAtTp = entryFee + exitFeeTp;
  const totalFeesAtSl = entryFee + exitFeeSl;

  const netProfit = grossProfit - totalFeesAtTp;
  const netLoss = grossLoss + totalFeesAtSl;

  const roeProfitPercent = (netProfit / capital) * 100;
  const roeLossPercent = (netLoss / capital) * 100;

  let liquidationPrice: number | null = null;
  if (leverage > 1) {
    const maintenanceMarginRate = 0.005;
    if (params.marginMode === 'isolated') {
      const liq = isShort
        ? entry * (1 + 1 / leverage - maintenanceMarginRate)
        : entry * (1 - 1 / leverage + maintenanceMarginRate);
      liquidationPrice = Math.max(0, liq);
    } else {
      const effectiveLeverage = positionValue / capital;
      if (effectiveLeverage > 1) {
        const liq = isShort
          ? entry * (1 + 1 / effectiveLeverage - maintenanceMarginRate)
          : entry * (1 - 1 / effectiveLeverage + maintenanceMarginRate);
        liquidationPrice = Math.max(0, liq);
      }
    }
  }

  const isLiquidationBeforeSl =
    liquidationPrice !== null && (isShort ? liquidationPrice <= sl : liquidationPrice >= sl);
  const breakEvenPrice = isShort
    ? entry * ((1 - feeRate) / Math.max(0.0001, 1 + feeRate))
    : entry * ((1 + feeRate) / Math.max(0.0001, 1 - feeRate));

  return {
    positionValue,
    marginUsed,
    freeMargin,
    quantity,
    stopDistancePercent,
    takeProfitDistancePercent,
    actualRatio,
    grossProfit,
    grossLoss,
    totalFeesAtTp,
    totalFeesAtSl,
    netProfit,
    netLoss,
    roeProfitPercent,
    roeLossPercent,
    liquidationPrice,
    breakEvenPrice,
    isLiquidationBeforeSl,
    isValidSetup: true,
    validationMessage: isLiquidationBeforeSl
      ? isShort
        ? 'Peringatan: Harga likuidasi lebih rendah dari Stop Loss. Turunkan leverage atau dekatkan SL.'
        : 'Peringatan: Harga likuidasi lebih tinggi dari Stop Loss. Turunkan leverage atau dekatkan SL.'
      : null,
  };
}
