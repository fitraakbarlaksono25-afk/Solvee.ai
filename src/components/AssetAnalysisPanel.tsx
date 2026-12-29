import React from 'react';
import { ExternalLink } from 'lucide-react';
import type { BullishAssetPick, GroundingSource } from '../types/trading';
import { useWorkspaceSettings } from '../utils/i18n';
import { PriceProjectionChart } from './PriceProjectionChart';

interface AssetAnalysisPanelProps {
  asset: BullishAssetPick | null;
  timeframe: string;
  activeEntry?: number;
  activeTp?: number;
  activeSl?: number;
  liquidationPrice?: number | null;
  sources: GroundingSource[];
  onApplyPresetTp: (tpValue: number) => void;
  onOpenDemoTrade?: (asset: BullishAssetPick) => void;
}

export const AssetAnalysisPanel: React.FC<AssetAnalysisPanelProps> = ({
  asset,
  timeframe,
  activeEntry,
  activeTp,
  activeSl,
  liquidationPrice,
  sources,
  onApplyPresetTp,
  onOpenDemoTrade,
}) => {
  const { formatPriceGlobal } = useWorkspaceSettings();

  if (!asset) {
    return (
      <section
        id="analisa-detail"
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center"
      >
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Pilih salah satu dari 50 aset di atas untuk melihat grafik proyeksi harga dan analisa teknikal lengkap.
        </p>
      </section>
    );
  }

  const isShort = asset.direction === 'short' || asset.takeProfit2 < asset.entryPrice;

  return (
    <section
      id="analisa-detail"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-6"
    >
      {/* Header without pill badge clutter */}
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 font-mono">
              {asset.symbol}
            </h2>
            <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
              {asset.name}
            </span>
            <span
              className={`text-xs font-mono font-bold ${
                isShort ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {isShort ? 'SHORT' : 'LONG'}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {asset.assetClass} · Timeframe {timeframe} · Pola: {asset.patternName} · Keyakinan {asset.convictionLevel}
          </p>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-4">
          {onOpenDemoTrade && (
            <button
              type="button"
              onClick={() => onOpenDemoTrade(asset)}
              className={`px-3 py-1.5 rounded-lg text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isShort
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {isShort ? 'Eksekusi Short Live' : 'Eksekusi Long Live'}
            </button>
          )}
          <div className="sm:text-right">
            <div className="text-xs text-slate-500 dark:text-slate-400">Harga Pasar Saat Ini</div>
            <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
              {formatPriceGlobal(asset.currentPrice, asset.currency)}
            </div>
          </div>
        </div>
      </div>

      {/* Price Projection Chart */}
      <PriceProjectionChart
        asset={asset}
        activeEntry={activeEntry}
        activeTp={activeTp}
        activeSl={activeSl}
        liquidationPrice={liquidationPrice}
      />

      {/* Target Ladder & Support/Resistance Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-1">
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isShort ? 'Resistance / SL' : 'Support / SL'}
          </div>
          <div className="font-mono text-sm font-semibold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
            {formatPriceGlobal(asset.stopLoss, asset.currency)}
          </div>
          <div className="font-mono text-[11px] text-slate-400 tabular-nums">
            {isShort ? `Res: ${formatPriceGlobal(asset.resistanceLevel, asset.currency)}` : `Sup: ${formatPriceGlobal(asset.supportLevel, asset.currency)}`}
          </div>
        </div>

        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
          <div className="text-xs text-slate-500 dark:text-slate-400">Entry Rekomendasi</div>
          <div className="font-mono text-sm font-semibold text-blue-600 dark:text-blue-400 tabular-nums mt-0.5">
            {formatPriceGlobal(asset.entryPrice, asset.currency)}
          </div>
          <div className="font-mono text-[11px] text-slate-400 tabular-nums">
            {isShort ? `Sup: ${formatPriceGlobal(asset.supportLevel, asset.currency)}` : `Res: ${formatPriceGlobal(asset.resistanceLevel, asset.currency)}`}
          </div>
        </div>

        {[
          { label: 'Target TP 1', value: asset.takeProfit1 },
          { label: 'Target TP 2', value: asset.takeProfit2 },
          { label: 'Target TP 3', value: asset.takeProfit3 },
        ].map((tp) => {
          const pct = isShort
            ? ((asset.entryPrice - tp.value) / asset.entryPrice) * 100
            : ((tp.value - asset.entryPrice) / asset.entryPrice) * 100;
          return (
            <button
              key={tp.label}
              type="button"
              onClick={() => onApplyPresetTp(tp.value)}
              className="text-left p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-500/60 transition-colors group"
              title="Klik untuk gunakan sebagai target TP di kalkulator"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{tp.label}</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {isShort ? `-${pct.toFixed(1)}%` : `+${pct.toFixed(1)}%`}
                </span>
              </div>
              <div className="font-mono text-sm font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                {formatPriceGlobal(tp.value, asset.currency)}
              </div>
              <div className="text-[11px] text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                Pakai ke kalkulator
              </div>
            </button>
          );
        })}
      </div>

      {/* Technical Indicators Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-3 border-y border-slate-200 dark:border-slate-800">
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">RSI (14)</div>
          <div className="text-sm font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
            {Number(asset.indicators?.rsi14 || 58).toFixed(1)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Sinyal MACD</div>
          <div className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-0.5">
            {asset.indicators?.macdSignal || 'Bullish Crossover'}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Struktur EMA</div>
          <div className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-0.5">
            {asset.indicators?.emaAlignment || 'Harga di atas EMA 20/50'}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Volume & Likuiditas</div>
          <div className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-0.5">
            {asset.indicators?.volumeTrend || 'Akumulasi Meningkat'}
          </div>
        </div>
      </div>

      {/* 4 Clear Analytical Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-1.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            01. Struktur Harga & Price Action
          </h3>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {asset.analysis.priceAction}
          </p>
        </div>

        <div className="space-y-1.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            02. Konfluensi Indikator Teknikal
          </h3>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {asset.analysis.indicatorConfluence}
          </p>
        </div>

        <div className="space-y-1.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            03. Katalis & Sentimen Pasar
          </h3>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {asset.analysis.catalyst}
          </p>
        </div>

        <div className="space-y-1.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            04. Skenario Invalidasi & Batas Risiko
          </h3>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {asset.analysis.riskInvalidation}
          </p>
        </div>
      </div>

      {/* Grounding Sources */}
      {sources.length > 0 && (
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
            Referensi Data Pasar Terkini
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5">
            {sources.map((src) => (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 underline-offset-2 hover:underline"
              >
                <span className="truncate max-w-[220px]">{src.title}</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
