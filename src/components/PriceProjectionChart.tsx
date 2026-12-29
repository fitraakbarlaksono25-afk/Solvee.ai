import React from 'react';
import type { BullishAssetPick } from '../types/trading';
import { formatPrice } from '../utils/tradeMath';

interface PriceProjectionChartProps {
  asset: BullishAssetPick;
  activeEntry?: number;
  activeTp?: number;
  activeSl?: number;
  liquidationPrice?: number | null;
}

export const PriceProjectionChart: React.FC<PriceProjectionChartProps> = ({
  asset,
  activeEntry,
  activeTp,
  activeSl,
  liquidationPrice,
}) => {
  const entry = activeEntry && activeEntry > 0 ? activeEntry : asset.entryPrice;
  const tp = activeTp && activeTp > 0 ? activeTp : asset.takeProfit2;
  const sl = activeSl && activeSl > 0 ? activeSl : asset.stopLoss;
  const isShort = asset.direction === 'short' || tp < entry;

  const path = asset.pricePath && asset.pricePath.length >= 6
    ? asset.pricePath
    : [
        asset.currentPrice * 0.94,
        asset.currentPrice * 0.955,
        asset.currentPrice * 0.95,
        asset.currentPrice * 0.97,
        asset.currentPrice * 0.985,
        asset.currentPrice,
        (asset.currentPrice + asset.takeProfit1) / 2,
        asset.takeProfit1,
        asset.takeProfit2,
      ];

  const allValues = [
    ...path,
    entry,
    tp,
    sl,
    asset.takeProfit1,
    asset.takeProfit3,
    ...(liquidationPrice && liquidationPrice > 0 ? [liquidationPrice] : []),
  ].filter((v) => Number.isFinite(v) && v > 0);

  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const pad = (rawMax - rawMin) * 0.08 || rawMax * 0.02;
  const minPrice = Math.max(0, rawMin - pad);
  const maxPrice = rawMax + pad;
  const range = Math.max(1e-9, maxPrice - minPrice);

  const width = 760;
  const height = 270;
  const leftPad = 14;
  const rightPad = 112;
  const topPad = 18;
  const bottomPad = 26;
  const plotWidth = width - leftPad - rightPad;
  const plotHeight = height - topPad - bottomPad;

  const toX = (idx: number, total: number) =>
    leftPad + (idx / Math.max(1, total - 1)) * plotWidth;
  const toY = (price: number) =>
    topPad + ((maxPrice - price) / range) * plotHeight;

  const splitIdx = Math.min(path.length - 1, Math.max(1, Math.floor(path.length * 0.6)));
  const historyPoints = path.slice(0, splitIdx + 1);
  const forecastPoints = path.slice(splitIdx);

  const historyPathD = historyPoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(idx, path.length).toFixed(1)} ${toY(p).toFixed(1)}`)
    .join(' ');

  const forecastPathD = forecastPoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(splitIdx + idx, path.length).toFixed(1)} ${toY(p).toFixed(1)}`)
    .join(' ');

  const areaPathD = `${historyPathD} L ${toX(splitIdx, path.length).toFixed(1)} ${(topPad + plotHeight).toFixed(1)} L ${toX(0, path.length).toFixed(1)} ${(topPad + plotHeight).toFixed(1)} Z`;

  const levels = [
    { label: 'TP Target', value: tp, color: '#10b981', dashed: true },
    { label: 'TP 1', value: asset.takeProfit1, color: '#34d399', dashed: true },
    { label: 'Entry', value: entry, color: '#3b82f6', dashed: false },
    { label: 'Stop Loss', value: sl, color: '#ef4444', dashed: true },
  ];

  if (liquidationPrice && liquidationPrice > minPrice && liquidationPrice < maxPrice) {
    levels.push({
      label: 'Likuidasi',
      value: liquidationPrice,
      color: '#f59e0b',
      dashed: true,
    });
  }

  const currentX = toX(splitIdx, path.length);
  const currentY = toY(path[splitIdx]);

  const forecastColor = isShort ? '#f43f5e' : '#10b981';

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-slate-800 dark:bg-slate-200 inline-block" />
            Struktur Harga
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`w-3 h-0.5 border-t-2 border-dashed inline-block ${
                isShort ? 'border-rose-500' : 'border-emerald-500'
              }`}
            />
            {isShort ? 'Proyeksi Bearish (Short)' : 'Proyeksi Bullish (Long)'}
          </span>
        </div>
        <span className="font-mono tabular-nums">
          Zone Entry: {formatPrice(asset.entryZoneLow, asset.currency)} – {formatPrice(asset.entryZoneHigh, asset.currency)}
        </span>
      </div>

      <div className="w-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto block"
          role="img"
          aria-label={`Grafik proyeksi harga ${asset.symbol}`}
        >
          <defs>
            <linearGradient id="bullScopeArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={forecastColor} stopOpacity="0.18" />
              <stop offset="100%" stopColor={forecastColor} stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Subtle horizontal grid */}
          {[0.2, 0.4, 0.6, 0.8].map((ratio) => {
            const y = topPad + ratio * plotHeight;
            return (
              <line
                key={ratio}
                x1={leftPad}
                x2={leftPad + plotWidth}
                y1={y}
                y2={y}
                className="stroke-slate-200/70 dark:stroke-slate-800/80"
                strokeWidth="1"
              />
            );
          })}

          {/* Entry zone band */}
          <rect
            x={leftPad}
            width={plotWidth}
            y={Math.min(toY(asset.entryZoneHigh), toY(asset.entryZoneLow))}
            height={Math.max(4, Math.abs(toY(asset.entryZoneLow) - toY(asset.entryZoneHigh)))}
            fill="#3b82f6"
            fillOpacity="0.08"
          />

          {/* Historical area & line */}
          <path d={areaPathD} fill="url(#bullScopeArea)" />
          <path
            d={historyPathD}
            fill="none"
            className="stroke-slate-800 dark:stroke-slate-200"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Forecast trajectory */}
          <path
            d={forecastPathD}
            fill="none"
            stroke={forecastColor}
            strokeWidth="2.2"
            strokeDasharray="5 4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Horizontal trading levels */}
          {levels.map((lvl) => {
            const y = toY(lvl.value);
            return (
              <g key={lvl.label}>
                <line
                  x1={leftPad}
                  x2={leftPad + plotWidth}
                  y1={y}
                  y2={y}
                  stroke={lvl.color}
                  strokeWidth="1.2"
                  strokeDasharray={lvl.dashed ? '4 4' : undefined}
                  opacity="0.85"
                />
                <text
                  x={leftPad + plotWidth + 8}
                  y={y + 3.5}
                  fontSize="10.5"
                  fontFamily="JetBrains Mono, monospace"
                  fill={lvl.color}
                  fontWeight="600"
                >
                  {lvl.label}: {formatPrice(lvl.value, asset.currency)}
                </text>
              </g>
            );
          })}

          {/* Current price marker */}
          <circle cx={currentX} cy={currentY} r="4.5" fill={forecastColor} stroke="#ffffff" strokeWidth="1.5" />

          {/* Bottom axis labels */}
          <text
            x={leftPad}
            y={height - 8}
            fontSize="10"
            className="fill-slate-400 dark:fill-slate-500"
            fontFamily="DM Sans, sans-serif"
          >
            Struktur Sebelumnya
          </text>
          <text
            x={currentX}
            y={height - 8}
            textAnchor="middle"
            fontSize="10"
            className={isShort ? 'fill-rose-600 dark:fill-rose-400' : 'fill-emerald-600 dark:fill-emerald-400'}
            fontFamily="DM Sans, sans-serif"
            fontWeight="600"
          >
            Harga Saat Ini
          </text>
          <text
            x={leftPad + plotWidth}
            y={height - 8}
            textAnchor="end"
            fontSize="10"
            className="fill-slate-400 dark:fill-slate-500"
            fontFamily="DM Sans, sans-serif"
          >
            Proyeksi Target ({formatPrice(asset.takeProfit2, asset.currency)})
          </text>
        </svg>
      </div>
    </div>
  );
};
