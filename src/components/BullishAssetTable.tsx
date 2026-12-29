import React, { useMemo, useState } from 'react';
import { ArrowUpDown, ArrowUpRight, Search } from 'lucide-react';
import type { BullishAssetPick } from '../types/trading';
import { useWorkspaceSettings } from '../utils/i18n';

interface BullishAssetTableProps {
  assets: BullishAssetPick[];
  selectedSymbol: string | null;
  onSelectAsset: (asset: BullishAssetPick) => void;
  isLoading: boolean;
  timeframe: string;
  direction?: 'long' | 'short';
}

type SortKey = 'rank' | 'rr' | 'targetPct' | 'rsi';

export const BullishAssetTable: React.FC<BullishAssetTableProps> = ({
  assets,
  selectedSymbol,
  onSelectAsset,
  isLoading,
  timeframe,
  direction = 'long',
}) => {
  const { formatPriceGlobal, language } = useWorkspaceSettings();
  const [searchTerm, setSearchTerm] = useState('');
  const [convictionFilter, setConvictionFilter] = useState<string>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortKey>('rank');
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [showAll, setShowAll] = useState<boolean>(false);

  const isShortBoard = direction === 'short';

  const assetClassesAvailable = useMemo(() => {
    const set = new Set<string>();
    for (const a of assets) {
      if (a.assetClass) set.add(a.assetClass);
    }
    return Array.from(set);
  }, [assets]);

  const computeMetrics = (asset: BullishAssetPick) => {
    const entry = Number(asset.entryPrice);
    if (!Number.isFinite(entry) || entry <= 0) {
      return { isShort: asset.direction === 'short', rr: 0, targetMovePct: 0 };
    }
    const isShort = asset.direction === 'short' || asset.takeProfit2 < entry;
    const risk = Math.max(
      1e-9,
      isShort ? asset.stopLoss - entry : entry - asset.stopLoss,
    );
    const reward = Math.max(
      0,
      isShort ? entry - asset.takeProfit2 : asset.takeProfit2 - entry,
    );
    const rr = reward / risk;
    const targetMovePct = isShort
      ? ((entry - asset.takeProfit2) / entry) * 100
      : ((asset.takeProfit2 - entry) / entry) * 100;
    return { isShort, rr, targetMovePct };
  };

  const filteredAssets = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = assets.filter((item) => {
      const matchesQuery =
        !q ||
        item.symbol.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.assetClass.toLowerCase().includes(q) ||
        item.patternName.toLowerCase().includes(q);
      const matchesConviction =
        convictionFilter === 'all' || item.convictionLevel === convictionFilter;
      const matchesClass = classFilter === 'all' || item.assetClass === classFilter;
      return matchesQuery && matchesConviction && matchesClass;
    });

    const sorted = [...list].sort((a, b) => {
      let diff = 0;
      if (sortBy === 'rank') diff = a.rank - b.rank;
      else if (sortBy === 'rr') diff = computeMetrics(a).rr - computeMetrics(b).rr;
      else if (sortBy === 'targetPct')
        diff = computeMetrics(a).targetMovePct - computeMetrics(b).targetMovePct;
      else if (sortBy === 'rsi') diff = (a.indicators?.rsi14 || 50) - (b.indicators?.rsi14 || 50);
      return sortAsc ? diff : -diff;
    });
    return sorted;
  }, [assets, searchTerm, convictionFilter, classFilter, sortBy, sortAsc]);

  const visibleAssets = showAll ? filteredAssets : filteredAssets.slice(0, 20);
  const hasMoreRows = filteredAssets.length > 20;

  const handleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(key);
      setSortAsc(key === 'rank');
    }
  };

  const displayCount = assets.length > 0 ? assets.length : 50;

  return (
    <section
      id="pemindai-pasar"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {isShortBoard
                ? language === 'en'
                  ? `${displayCount} Short (Bearish) Opportunities`
                  : `${displayCount} Peluang Aset Short (Bearish)`
                : language === 'en'
                  ? `${displayCount} Long (Bullish) Opportunities`
                  : `${displayCount} Peluang Aset Long (Bullish)`}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Timeframe {timeframe} ·{' '}
              {language === 'en'
                ? `Showing ${filteredAssets.length} of ${assets.length || 50} assets · Click any row for full analysis`
                : `Menampilkan ${filteredAssets.length} dari ${assets.length || 50} aset · Klik baris untuk analisa lengkap & kalkulator`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari simbol, kelas, pola..."
                aria-label="Cari simbol atau pola"
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 w-48"
              />
            </div>

            <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
              {[
                { id: 'all', label: 'Semua' },
                { id: 'Tinggi', label: 'Tinggi' },
                { id: 'Menengah-Tinggi', label: 'Menengah' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setConvictionFilter(opt.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    convictionFilter === opt.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {assetClassesAvailable.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800/70">
            <button
              type="button"
              onClick={() => setClassFilter('all')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                classFilter === 'all'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Semua ({assets.length})
            </button>
            {assetClassesAvailable.map((cls) => {
              const count = assets.filter((a) => a.assetClass === cls).length;
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setClassFilter(cls)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    classFilter === cls
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {cls} ({count})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {Array.from({ length: 12 }).map((_, idx) => (
            <div key={idx} className="px-5 py-3 flex items-center justify-between gap-4 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="w-5 h-4 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="w-28 h-4 bg-slate-200 dark:bg-slate-800 rounded" />
              </div>
              <div className="w-20 h-4 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="w-20 h-4 bg-slate-200 dark:bg-slate-800 rounded hidden md:block" />
              <div className="w-20 h-4 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="w-14 h-4 bg-slate-200 dark:bg-slate-800 rounded" />
            </div>
          ))}
        </div>
      ) : assets.length === 0 ? (
        <div className="px-5 py-12 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Belum ada hasil pemindaian. Klik tombol Pindai untuk menampilkan peluang {isShortBoard ? 'short (bearish)' : 'long (bullish)'} real-time.
          </p>
        </div>
      ) : filteredAssets.length === 0 ? (
        <div className="px-5 py-12 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Tidak ada aset yang cocok dengan filter pencarian Anda.
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pl-5 pr-2 w-10">
                    <button
                      type="button"
                      onClick={() => handleSort('rank')}
                      className={`inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer ${
                        sortBy === 'rank' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : ''
                      }`}
                    >
                      # {sortBy === 'rank' ? (sortAsc ? '↑' : '↓') : ''}
                    </button>
                  </th>
                  <th className="py-2.5 px-2">Aset</th>
                  <th className="py-2.5 px-2 text-right">Harga Kini</th>
                  <th className="py-2.5 px-2 text-right">Entry Ideal</th>
                  <th className="py-2.5 px-2 text-right">Target TP2</th>
                  <th className="py-2.5 px-2 text-right">Stop Loss</th>
                  <th className="py-2.5 px-2 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('rsi')}
                      className={`inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer ${
                        sortBy === 'rsi' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : ''
                      }`}
                    >
                      RSI {sortBy === 'rsi' ? (sortAsc ? '↑' : '↓') : <ArrowUpDown className="w-3 h-3" />}
                    </button>
                  </th>
                  <th className="py-2.5 px-2 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('rr')}
                      className={`inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer ${
                        sortBy === 'rr' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : ''
                      }`}
                    >
                      R:R {sortBy === 'rr' ? (sortAsc ? '↑' : '↓') : <ArrowUpDown className="w-3 h-3" />}
                    </button>
                  </th>
                  <th className="py-2.5 px-2 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('targetPct')}
                      className={`inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer ${
                        sortBy === 'targetPct' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : ''
                      }`}
                    >
                      {isShortBoard ? 'Drop' : 'Upside'} {sortBy === 'targetPct' ? (sortAsc ? '↑' : '↓') : <ArrowUpDown className="w-3 h-3" />}
                    </button>
                  </th>
                  <th className="py-2.5 pl-2 pr-5 text-right">Keyakinan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {visibleAssets.map((asset) => {
                  const isSelected = selectedSymbol === asset.symbol;
                  const { isShort, rr, targetMovePct } = computeMetrics(asset);
                  const rsiVal = Number(asset.indicators?.rsi14 ?? 50);

                  return (
                    <tr
                      key={asset.symbol}
                      onClick={() => onSelectAsset(asset)}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectAsset(asset);
                        }
                      }}
                      className={`cursor-pointer transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600 ${
                        isSelected
                          ? isShort
                            ? 'bg-rose-50/70 dark:bg-rose-950/25'
                            : 'bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="py-2.5 pl-5 pr-2 font-mono text-xs text-slate-400 tabular-nums">
                        {String(asset.rank).padStart(2, '0')}
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 font-mono">
                            {asset.symbol}
                          </span>
                          <span
                            className={`text-[10px] font-mono font-semibold ${
                              isShort
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {isShort ? 'SHORT' : 'LONG'}
                          </span>
                          {isSelected && (
                            <ArrowUpRight
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isShort
                                  ? 'text-rose-600 dark:text-rose-400 rotate-90'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            />
                          )}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                          {asset.name} · {asset.assetClass}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        {formatPriceGlobal(asset.currentPrice, asset.currency)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-xs font-medium text-blue-600 dark:text-blue-400 tabular-nums whitespace-nowrap">
                        {formatPriceGlobal(asset.entryPrice, asset.currency)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-xs font-medium text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                        {formatPriceGlobal(asset.takeProfit2, asset.currency)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-xs text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap">
                        {formatPriceGlobal(asset.stopLoss, asset.currency)}
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-mono text-xs tabular-nums whitespace-nowrap ${
                          rsiVal >= 68
                            ? 'text-rose-600 dark:text-rose-400 font-semibold'
                            : rsiVal <= 35
                              ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                              : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {rsiVal.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        1 : {rr.toFixed(2)}
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                          isShort
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {isShort ? `-${targetMovePct.toFixed(1)}%` : `+${targetMovePct.toFixed(1)}%`}
                      </td>
                      <td className="py-2.5 pl-2 pr-5 text-right text-xs whitespace-nowrap">
                        <span
                          className={
                            asset.convictionLevel === 'Tinggi'
                              ? isShort
                                ? 'font-medium text-rose-700 dark:text-rose-400'
                                : 'font-medium text-emerald-700 dark:text-emerald-400'
                              : asset.convictionLevel === 'Menengah-Tinggi'
                              ? 'font-medium text-amber-700 dark:text-amber-400'
                              : 'font-medium text-slate-600 dark:text-slate-400'
                          }
                        >
                          {asset.convictionLevel}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {hasMoreRows && (
            <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {visibleAssets.length} / {filteredAssets.length} aset ditampilkan
              </span>
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
              >
                {showAll
                  ? 'Ringkas ke 20 Aset Teratas'
                  : `Tampilkan Semua ${filteredAssets.length} Aset`}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
};
