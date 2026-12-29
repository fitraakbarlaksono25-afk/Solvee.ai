import React, { useState } from 'react';
import { AlertTriangle, BookmarkPlus, Check, Copy, Loader2, Search } from 'lucide-react';
import type {
  BullishAssetPick,
  ComputedTradeMetrics,
  TradeParameters,
} from '../types/trading';
import {
  computeEffectiveTakeProfit,
  formatQuantity,
  getPriceDecimals,
  isShortTradeParams,
} from '../utils/tradeMath';
import { useWorkspaceSettings } from '../utils/i18n';

interface TradeCalculatorPanelProps {
  params: TradeParameters;
  metrics: ComputedTradeMetrics;
  selectedAsset: BullishAssetPick | null;
  onChangeParams: (next: Partial<TradeParameters>) => void;
  onSavePlan: () => void;
  onLookupCustomAsset: (symbol: string) => Promise<void>;
  isLookingUpCustom: boolean;
}

export const TradeCalculatorPanel: React.FC<TradeCalculatorPanelProps> = ({
  params,
  metrics,
  selectedAsset,
  onChangeParams,
  onSavePlan,
  onLookupCustomAsset,
  isLookingUpCustom,
}) => {
  const { formatMoneyGlobal, formatPriceGlobal } = useWorkspaceSettings();
  const [customTicker, setCustomTicker] = useState('');
  const [copied, setCopied] = useState(false);

  const effectiveTp = computeEffectiveTakeProfit(params);
  const isShort = isShortTradeParams(params);
  const priceStep =
    params.entryPrice > 0
      ? Math.pow(10, -getPriceDecimals(params.entryPrice, params.currency))
      : 0.01;

  const handleCopySummary = async () => {
    const lines = [
      `RENCANA TRADE ${isShort ? 'SHORT (BEARISH)' : 'LONG (BULLISH)'} — ${params.symbol} (${params.timeframe})`,
      `Modal: ${formatMoneyGlobal(params.capital, params.currency)} | Leverage: ${params.leverage}x (${params.marginMode})`,
      `Entry: ${formatPriceGlobal(params.entryPrice, params.currency)}`,
      `Take Profit: ${formatPriceGlobal(effectiveTp, params.currency)} (${isShort ? '-' : '+'}${metrics.takeProfitDistancePercent.toFixed(2)}%)`,
      `Stop Loss: ${formatPriceGlobal(params.stopLossPrice, params.currency)} (${isShort ? '+' : '-'}${metrics.stopDistancePercent.toFixed(2)}%)`,
      `Rasio R:R: 1 : ${metrics.actualRatio.toFixed(2)}`,
      `Ukuran Posisi: ${formatMoneyGlobal(metrics.positionValue, params.currency)} (${formatQuantity(metrics.quantity)} unit)`,
      `Potensi Profit Bersih: +${formatMoneyGlobal(metrics.netProfit, params.currency)} (+${metrics.roeProfitPercent.toFixed(1)}% ROE)`,
      `Potensi Rugi Bersih: -${formatMoneyGlobal(metrics.netLoss, params.currency)} (-${metrics.roeLossPercent.toFixed(1)}% ROE)`,
      metrics.liquidationPrice !== null
        ? `Estimasi Likuidasi: ${formatPriceGlobal(metrics.liquidationPrice, params.currency)}`
        : `Likuidasi: Tidak ada (Spot 1x)`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for non-secure contexts or blocked Clipboard API
      try {
        const ta = document.createElement('textarea');
        ta.value = lines;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) {
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        }
      } catch {
        // Ignore if browser strictly blocks clipboard
      }
    }
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTicker.trim() || isLookingUpCustom) return;
    await onLookupCustomAsset(customTicker.trim());
    setCustomTicker('');
  };

  const capitalPresets =
    params.currency === 'IDR'
      ? [5_000_000, 15_000_000, 50_000_000, 100_000_000]
      : [500, 1000, 5000, 10000];

  return (
    <aside
      id="kalkulator-trade"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5 lg:sticky lg:top-5"
    >
      {/* Header */}
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Kalkulator & Manajemen Trade
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {params.symbol} · {params.assetName} · {params.timeframe}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(['LONG', 'SHORT'] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => {
                    if ((dir === 'SHORT') === isShort) return;
                    const refEntry = params.entryPrice > 0 ? params.entryPrice : 100;
                    const riskDist = Math.max(refEntry * 0.02, Math.abs(params.entryPrice - params.stopLossPrice) || refEntry * 0.03);
                    const rewardDist = Math.max(refEntry * 0.04, Math.abs(params.takeProfitPrice - params.entryPrice) || refEntry * 0.06);
                    const nextSl =
                      dir === 'SHORT'
                        ? Number((refEntry + riskDist).toFixed(getPriceDecimals(refEntry, params.currency)))
                        : Number(Math.max(1e-9, refEntry - riskDist).toFixed(getPriceDecimals(refEntry, params.currency)));
                    const nextTp =
                      dir === 'SHORT'
                        ? Number(Math.max(1e-9, refEntry - rewardDist).toFixed(getPriceDecimals(refEntry, params.currency)))
                        : Number((refEntry + rewardDist).toFixed(getPriceDecimals(refEntry, params.currency)));
                    onChangeParams({
                      side: dir,
                      stopLossPrice: nextSl,
                      takeProfitPrice: nextTp,
                    });
                  }}
                  className={`px-2 py-1 text-[11px] font-mono font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    (dir === 'SHORT') === isShort
                      ? dir === 'SHORT'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {dir}
                </button>
              ))}
            </div>
            <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(['USD', 'IDR'] as const).map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => onChangeParams({ currency: cur })}
                  className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    params.currency === cur
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {cur}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Custom Asset Quick Analyzer */}
        <form onSubmit={handleCustomSubmit} className="mt-3 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={customTicker}
              onChange={(e) => setCustomTicker(e.target.value)}
              placeholder="Cek aset lain (cth: SOL, BBCA.JK, TSLA)..."
              aria-label="Cek dan analisa aset kustom"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>
          <button
            type="submit"
            disabled={isLookingUpCustom || !customTicker.trim()}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
          >
            {isLookingUpCustom ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Analisa</span>
              </>
            ) : (
              <span>Analisa Aset</span>
            )}
          </button>
        </form>
      </div>

      {/* Capital & Leverage Inputs */}
      <div className="space-y-4">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="input-modal"
              className="text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Modal Trading ({params.currency})
            </label>
            <div className="flex items-center gap-1.5">
              {capitalPresets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeParams({ capital: preset })}
                  className="text-[11px] font-mono text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 tabular-nums"
                >
                  {params.currency === 'IDR'
                    ? `${preset / 1_000_000}jt`
                    : `$${preset >= 1000 ? `${preset / 1000}k` : preset}`}
                </button>
              ))}
            </div>
          </div>
          <input
            id="input-modal"
            type="number"
            min={0}
            step="any"
            value={params.capital || ''}
            onChange={(e) => onChangeParams({ capital: Math.max(0, Number(e.target.value)) })}
            className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
          />
        </div>

        {/* Leverage & Margin Mode */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="input-leverage"
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Leverage
              </label>
              <span className="text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {params.leverage}x
              </span>
            </div>
            <input
              id="input-leverage"
              type="range"
              min={1}
              max={100}
              step={1}
              value={params.leverage}
              onChange={(e) => onChangeParams({ leverage: Number(e.target.value) })}
              className="w-full accent-emerald-600 cursor-pointer"
            />
            <div className="flex items-center justify-between mt-1 gap-1">
              {[1, 5, 10, 25, 50].map((lev) => (
                <button
                  key={lev}
                  type="button"
                  onClick={() => onChangeParams({ leverage: lev })}
                  className={`flex-1 py-1 text-[11px] font-mono rounded transition-colors ${
                    params.leverage === lev
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {lev}x
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Mode Margin
              </span>
              <div className="grid grid-cols-2 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                {(['isolated', 'cross'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChangeParams({ marginMode: mode })}
                    className={`py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                      params.marginMode === mode
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="input-risk-pct"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Batas Risiko / Trade (%)
              </label>
              <input
                id="input-risk-pct"
                type="number"
                min={0.1}
                max={100}
                step={0.5}
                value={params.riskPercent}
                onChange={(e) =>
                  onChangeParams({ riskPercent: Math.max(0.1, Math.min(100, Number(e.target.value))) })
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
              />
            </div>
          </div>
        </div>

        {/* Toggle Risk-Adjusted Position Sizing */}
        <label className="flex items-start gap-2.5 cursor-pointer select-none pt-1">
          <input
            type="checkbox"
            checked={params.useRiskAdjustedSizing}
            onChange={(e) => onChangeParams({ useRiskAdjustedSizing: e.target.checked })}
            className="mt-0.5 rounded border-slate-300 dark:border-slate-700 accent-emerald-600"
          />
          <span className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
            Batasi ukuran posisi otomatis agar rugi maksimal di Stop Loss tepat{' '}
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
              {params.riskPercent}%
            </span>{' '}
            dari modal (Risk-Adjusted Sizing).
          </span>
        </label>
      </div>

      {/* Entry, SL, TP, Ratio Section */}
      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Pengaturan Rasio & Harga
          </span>
          <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => onChangeParams({ calcMode: 'manual_tp_sl' })}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                params.calcMode === 'manual_tp_sl'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Manual TP & SL
            </button>
            <button
              type="button"
              onClick={() => onChangeParams({ calcMode: 'auto_tp_from_ratio' })}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                params.calcMode === 'auto_tp_from_ratio'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Auto TP dari Rasio
            </button>
          </div>
        </div>

        {/* Target Ratio Input */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="input-ratio"
              className="text-xs text-slate-600 dark:text-slate-400"
            >
              {params.calcMode === 'auto_tp_from_ratio'
                ? 'Target Rasio Risk : Reward (1 : X)'
                : 'Rasio R:R Aktual'}
            </label>
            <div className="flex items-center gap-1.5">
              {[1.5, 2, 3, 5].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() =>
                    onChangeParams({ targetRatio: r, calcMode: 'auto_tp_from_ratio' })
                  }
                  className={`px-1.5 py-0.5 text-[11px] font-mono rounded ${
                    params.calcMode === 'auto_tp_from_ratio' && params.targetRatio === r
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  1:{r}
                </button>
              ))}
            </div>
          </div>

          {params.calcMode === 'auto_tp_from_ratio' ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-slate-500">1 :</span>
              <input
                id="input-ratio"
                type="number"
                min={0.1}
                step={0.1}
                value={params.targetRatio}
                onChange={(e) =>
                  onChangeParams({ targetRatio: Math.max(0.1, Number(e.target.value)) })
                }
                className="w-full px-3 py-1.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
              />
            </div>
          ) : (
            <div className="px-3 py-1.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 text-slate-900 dark:text-slate-100">
              1 : {metrics.actualRatio > 0 ? metrics.actualRatio.toFixed(2) : '0.00'}
            </div>
          )}
        </div>

        {/* Price Grid: Entry, TP, SL, Fee */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="input-entry"
              className="block text-xs text-slate-600 dark:text-slate-400 mb-1"
            >
              Harga Entry
            </label>
            <input
              id="input-entry"
              type="number"
              min={0}
              step={priceStep}
              value={params.entryPrice || ''}
              onChange={(e) => onChangeParams({ entryPrice: Math.max(0, Number(e.target.value)) })}
              className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>

          <div>
            <label
              htmlFor="input-fee"
              className="block text-xs text-slate-600 dark:text-slate-400 mb-1"
            >
              Fee Bursa / Sisi (%)
            </label>
            <input
              id="input-fee"
              type="number"
              min={0}
              max={5}
              step={0.01}
              value={params.feePercent}
              onChange={(e) => onChangeParams({ feePercent: Math.max(0, Number(e.target.value)) })}
              className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="input-tp"
                className="text-xs text-emerald-700 dark:text-emerald-400 font-medium"
              >
                Take Profit (TP)
              </label>
              <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                {isShort ? `-${metrics.takeProfitDistancePercent.toFixed(1)}%` : `+${metrics.takeProfitDistancePercent.toFixed(1)}%`}
              </span>
            </div>
            <input
              id="input-tp"
              type="number"
              min={0}
              step={priceStep}
              disabled={params.calcMode === 'auto_tp_from_ratio'}
              value={effectiveTp || ''}
              onChange={(e) =>
                onChangeParams({
                  calcMode: 'manual_tp_sl',
                  takeProfitPrice: Math.max(0, Number(e.target.value)),
                })
              }
              className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/30 text-slate-900 dark:text-slate-100 disabled:opacity-75 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
            {selectedAsset && (
              <div className="flex items-center gap-1.5 mt-1">
                {[
                  { label: 'TP1', val: selectedAsset.takeProfit1 },
                  { label: 'TP2', val: selectedAsset.takeProfit2 },
                  { label: 'TP3', val: selectedAsset.takeProfit3 },
                ].map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    onClick={() =>
                      onChangeParams({ calcMode: 'manual_tp_sl', takeProfitPrice: t.val })
                    }
                    className="text-[10px] font-mono text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400"
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="input-sl"
                className="text-xs text-rose-700 dark:text-rose-400 font-medium"
              >
                Stop Loss (SL)
              </label>
              <span className="text-[11px] font-mono text-rose-600 dark:text-rose-400 tabular-nums">
                {isShort ? `+${metrics.stopDistancePercent.toFixed(1)}%` : `-${metrics.stopDistancePercent.toFixed(1)}%`}
              </span>
            </div>
            <input
              id="input-sl"
              type="number"
              min={0}
              step={priceStep}
              value={params.stopLossPrice || ''}
              onChange={(e) =>
                onChangeParams({ stopLossPrice: Math.max(0, Number(e.target.value)) })
              }
              className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50/40 dark:bg-rose-950/30 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-600/30"
            />
            {selectedAsset && (
              <button
                type="button"
                onClick={() => onChangeParams({ stopLossPrice: selectedAsset.stopLoss })}
                className="text-[10px] font-mono text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 mt-1"
              >
                Reset ke SL AI ({formatPriceGlobal(selectedAsset.stopLoss, selectedAsset.currency)})
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Validation / Liquidation Warning */}
      {metrics.validationMessage && (
        <div
          role="alert"
          className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
            metrics.isValidSetup
              ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
              : 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{metrics.validationMessage}</span>
        </div>
      )}

      {/* Computed Trade Output Ticket */}
      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60">
            <div className="text-[11px] text-emerald-800 dark:text-emerald-300">
              Estimasi Profit Bersih
            </div>
            <div className="text-base font-bold font-mono text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
              +{formatMoneyGlobal(metrics.netProfit, params.currency)}
            </div>
            <div className="text-[11px] font-mono text-emerald-700/80 dark:text-emerald-400/80 tabular-nums">
              +{metrics.roeProfitPercent.toFixed(1)}% ROE · Fee {formatMoneyGlobal(metrics.totalFeesAtTp, params.currency)}
            </div>
          </div>

          <div className="p-3 rounded-lg bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/60">
            <div className="text-[11px] text-rose-800 dark:text-rose-300">
              Risiko Rugi Bersih (SL)
            </div>
            <div className="text-base font-bold font-mono text-rose-700 dark:text-rose-400 tabular-nums mt-0.5">
              -{formatMoneyGlobal(metrics.netLoss, params.currency)}
            </div>
            <div className="text-[11px] font-mono text-rose-700/80 dark:text-rose-400/80 tabular-nums">
              -{metrics.roeLossPercent.toFixed(1)}% ROE · Fee {formatMoneyGlobal(metrics.totalFeesAtSl, params.currency)}
            </div>
          </div>
        </div>

        {/* Visual Payoff Ladder */}
        {metrics.isValidSetup && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              <span>SL: {formatPriceGlobal(params.stopLossPrice, params.currency)}</span>
              <span>Entry: {formatPriceGlobal(params.entryPrice, params.currency)}</span>
              <span>TP: {formatPriceGlobal(effectiveTp, params.currency)}</span>
            </div>
            <div className="h-2 w-full rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800">
              <div
                className="bg-rose-500 h-full transition-all duration-150"
                style={{
                  width: `${Math.min(70, Math.max(12, (1 / (1 + metrics.actualRatio)) * 100))}%`,
                }}
              />
              <div
                className="bg-emerald-500 h-full flex-1 transition-all duration-150"
              />
            </div>
          </div>
        )}

        <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          <div className="py-2 flex items-center justify-between">
            <dt className="text-slate-500 dark:text-slate-400">Ukuran Posisi (Notional)</dt>
            <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {formatMoneyGlobal(metrics.positionValue, params.currency)}
            </dd>
          </div>
          <div className="py-2 flex items-center justify-between">
            <dt className="text-slate-500 dark:text-slate-400">Jumlah Unit / Koin / Lembar</dt>
            <dd className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
              {formatQuantity(metrics.quantity)}
            </dd>
          </div>
          <div className="py-2 flex items-center justify-between">
            <dt className="text-slate-500 dark:text-slate-400">Margin Terpakai / Sisa Modal</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
              {formatMoneyGlobal(metrics.marginUsed, params.currency)} / {formatMoneyGlobal(metrics.freeMargin, params.currency)}
            </dd>
          </div>
          <div className="py-2 flex items-center justify-between">
            <dt className="text-slate-500 dark:text-slate-400">Harga Break-Even (Setelah Fee)</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
              {formatPriceGlobal(metrics.breakEvenPrice, params.currency)}
            </dd>
          </div>
          <div className="py-2 flex items-center justify-between">
            <dt className="text-slate-500 dark:text-slate-400">Estimasi Harga Likuidasi</dt>
            <dd
              className={`font-mono font-semibold tabular-nums ${
                metrics.isLiquidationBeforeSl
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {metrics.liquidationPrice !== null
                ? formatPriceGlobal(metrics.liquidationPrice, params.currency)
                : 'Tidak Ada (Spot 1x)'}
            </dd>
          </div>
        </dl>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={onSavePlan}
          disabled={!metrics.isValidSetup}
          className="flex-1 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <BookmarkPlus className="w-4 h-4 shrink-0" />
          <span>Simpan Rencana Trade</span>
        </button>

        <button
          type="button"
          onClick={handleCopySummary}
          disabled={!metrics.isValidSetup}
          className="py-2.5 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span>Tersalin</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Salin</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
};
