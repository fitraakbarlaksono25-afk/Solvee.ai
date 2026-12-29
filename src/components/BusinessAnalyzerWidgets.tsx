import React from 'react';
import { ArrowRight, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  formatMoney,
  formatPct,
  type BusinessCurrency,
  type BusinessMetrics,
  type ComputedProductMargin,
  type ProductMarginItem,
  type SensitivityCell,
  type TargetProfitPlan,
  type CashflowForecastRow,
} from '../utils/businessAnalysis';

/* -------------------------------------------------------------------------- */
/*  BEP Crossover SVG Chart                                                   */
/* -------------------------------------------------------------------------- */

interface BepCrossoverChartProps {
  metrics: BusinessMetrics;
  currency: BusinessCurrency;
}

export const BepCrossoverChart: React.FC<BepCrossoverChartProps> = ({ metrics, currency }) => {
  const width = 560;
  const height = 210;
  const padL = 62;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const bep = metrics.breakEvenRevenue ?? 0;
  const maxX = Math.max(metrics.netRevenue * 1.35, bep * 1.35, metrics.totalFixedCost * 2, 1_000_000);
  const varSlope = metrics.netRevenue > 0 ? metrics.totalVariableCost / metrics.netRevenue : 0;
  const maxCostAtX = metrics.totalFixedCost + maxX * varSlope;
  const maxY = Math.max(maxX, maxCostAtX, 1);

  const sx = (x: number) => padL + (Math.max(0, Math.min(maxX, x)) / maxX) * plotW;
  const sy = (y: number) => padT + plotH - (Math.max(0, Math.min(maxY, y)) / maxY) * plotH;

  const revX2 = maxX;
  const revY2 = maxX;
  const costX2 = maxX;
  const costY2 = maxCostAtX;

  const bepValid = metrics.breakEvenRevenue !== null && metrics.breakEvenRevenue <= maxX;
  const curValid = metrics.netRevenue > 0;
  const curCost = metrics.totalFixedCost + metrics.totalVariableCost;

  const yTicks = [0, 0.5, 1].map((t) => maxY * t);
  const xTicks = [0, 0.5, 1].map((t) => maxX * t);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          Grafik Batas Impas (Pendapatan vs Total Biaya)
        </span>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-emerald-600 inline-block" />
            Uang Masuk
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-rose-500 inline-block" />
            Total Biaya
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-t border-dashed border-slate-400 inline-block" />
            Biaya Rutin
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[360px]"
          role="img"
          aria-label="Grafik batas impas pendapatan dibandingkan total biaya"
        >
          {/* Horizontal gridlines */}
          {yTicks.map((val, i) => (
            <g key={`y-${i}`}>
              <line
                x1={padL}
                y1={sy(val)}
                x2={width - padR}
                y2={sy(val)}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeWidth={1}
              />
              <text
                x={padL - 8}
                y={sy(val) + 3.5}
                textAnchor="end"
                className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px]"
              >
                {formatMoney(val, currency, true)}
              </text>
            </g>
          ))}

          {/* X-axis labels */}
          {xTicks.map((val, i) => (
            <text
              key={`x-${i}`}
              x={sx(val)}
              y={height - 10}
              textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}
              className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px]"
            >
              {formatMoney(val, currency, true)}
            </text>
          ))}

          {/* Fixed cost baseline */}
          <line
            x1={sx(0)}
            y1={sy(metrics.totalFixedCost)}
            x2={sx(maxX)}
            y2={sy(metrics.totalFixedCost)}
            className="stroke-slate-400 dark:stroke-slate-600"
            strokeDasharray="4 4"
            strokeWidth={1.25}
          />

          {/* Total Cost Line */}
          <line
            x1={sx(0)}
            y1={sy(metrics.totalFixedCost)}
            x2={sx(costX2)}
            y2={sy(costY2)}
            className="stroke-rose-500"
            strokeWidth={2}
          />

          {/* Total Revenue Line */}
          <line
            x1={sx(0)}
            y1={sy(0)}
            x2={sx(revX2)}
            y2={sy(revY2)}
            className="stroke-emerald-600"
            strokeWidth={2.25}
          />

          {/* BEP Intersection Marker */}
          {bepValid && (
            <g>
              <line
                x1={sx(bep)}
                y1={sy(bep)}
                x2={sx(bep)}
                y2={sy(0)}
                className="stroke-slate-500/60"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
              <circle
                cx={sx(bep)}
                cy={sy(bep)}
                r={4.5}
                className="fill-slate-900 dark:fill-white stroke-white dark:stroke-slate-900"
                strokeWidth={1.5}
              />
              <text
                x={sx(bep)}
                y={Math.max(12, sy(bep) - 9)}
                textAnchor="middle"
                className="fill-slate-800 dark:fill-slate-200 font-semibold text-[10px]"
              >
                Impas (BEP)
              </text>
            </g>
          )}

          {/* Current Position Marker */}
          {curValid && (
            <g>
              <circle
                cx={sx(metrics.netRevenue)}
                cy={sy(metrics.netRevenue)}
                r={4}
                className="fill-emerald-600 stroke-white dark:stroke-slate-900"
                strokeWidth={1.5}
              />
              <circle
                cx={sx(metrics.netRevenue)}
                cy={sy(curCost)}
                r={3.5}
                className="fill-rose-500 stroke-white dark:stroke-slate-900"
                strokeWidth={1.25}
              />
              <line
                x1={sx(metrics.netRevenue)}
                y1={sy(metrics.netRevenue)}
                x2={sx(metrics.netRevenue)}
                y2={sy(curCost)}
                className={metrics.operatingProfit >= 0 ? 'stroke-emerald-600/60' : 'stroke-rose-500/60'}
                strokeWidth={2}
              />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Product / Menu HPP & Margin Tab                                           */
/* -------------------------------------------------------------------------- */

interface ProductMarginPanelProps {
  products: ProductMarginItem[];
  computed: ComputedProductMargin[];
  currency: BusinessCurrency;
  onChange: (next: ProductMarginItem[]) => void;
  onSyncToMain: () => void;
}

export const ProductMarginPanel: React.FC<ProductMarginPanelProps> = ({
  products,
  computed,
  currency,
  onChange,
  onSyncToMain,
}) => {
  const totalNetRev = computed.reduce((s, p) => s + p.monthlyNetRevenue, 0);
  const totalCogs = computed.reduce((s, p) => s + p.monthlyCogs, 0);
  const totalFee = computed.reduce((s, p) => s + p.monthlyFee, 0);
  const totalGrossProfit = computed.reduce((s, p) => s + p.monthlyGrossProfit, 0);
  const lossCount = computed.filter((p) => p.unitProfit < 0).length;
  const thinCount = computed.filter((p) => p.unitProfit >= 0 && p.unitMarginPct < 18).length;

  const updateItem = <K extends keyof ProductMarginItem>(
    id: string,
    key: K,
    value: ProductMarginItem[K],
  ) => {
    onChange(products.map((item) => (item.id === id ? { ...item, [key]: value } : item)));
  };

  const addItem = () => {
    onChange([
      ...products,
      {
        id: `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: `Produk ${products.length + 1}`,
        unitCost: 0,
        sellingPrice: 0,
        monthlyUnits: 1,
        marketplaceFeePct: 0,
        promoDiscountPct: 0,
      },
    ]);
  };

  const removeItem = (id: string) => {
    onChange(products.filter((item) => item.id !== id));
  };

  const numParse = (raw: string) => {
    const cleaned = raw.replace(/[^\d.]/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Cek Untung per Produk atau Menu
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Masukkan modal bahan dan harga jual per barang. Sistem akan menghitung sisa untung bersih setelah diskon dan potongan aplikasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={addItem}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Item
          </button>
          <button
            type="button"
            onClick={onSyncToMain}
            disabled={products.length === 0}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white text-xs font-medium hover:bg-slate-800 dark:hover:bg-emerald-500 disabled:opacity-40 whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Pakai Angka Ini ke Analisa
          </button>
        </div>
      </div>

      {/* Summary line */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-3 border-b border-slate-100 dark:border-slate-800 text-xs">
        <div>
          <div className="text-slate-500 dark:text-slate-400">Penjualan Bersih</div>
          <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {formatMoney(totalNetRev, currency, true)}
          </div>
        </div>
        <div>
          <div className="text-slate-500 dark:text-slate-400">Total Modal Barang</div>
          <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {formatMoney(totalCogs, currency, true)}
          </div>
        </div>
        <div>
          <div className="text-slate-500 dark:text-slate-400">Potongan Aplikasi / Komisi</div>
          <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {formatMoney(totalFee, currency, true)}
          </div>
        </div>
        <div>
          <div className="text-slate-500 dark:text-slate-400">Untung Kotor Produk</div>
          <div
            className={`font-mono font-semibold tabular-nums mt-0.5 ${
              totalGrossProfit >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {formatMoney(totalGrossProfit, currency, true)}
          </div>
        </div>
      </div>

      {(lossCount > 0 || thinCount > 0) && (
        <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
          {lossCount > 0 && (
            <span className="font-semibold text-rose-700 dark:text-rose-400">
              {lossCount} item rugi tiap kali terjual
            </span>
          )}
          {lossCount > 0 && thinCount > 0 && ' · '}
          {thinCount > 0 && (
            <span className="font-semibold text-amber-700 dark:text-amber-400">
              {thinCount} item untungnya sangat tipis (&lt; 18%)
            </span>
          )}
          <span> — cek harga jual atau kurangi diskon pada item tersebut.</span>
        </div>
      )}

      {products.length === 0 ? (
        <div className="py-8 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Belum ada produk atau layanan
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tambahkan menu atau barang dagangan Anda untuk melihat untung bersih per satuan secara otomatis.
          </p>
          <button
            type="button"
            onClick={addItem}
            className="inline-flex items-center gap-1.5 mt-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Produk Pertama
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-2 text-left font-medium">Nama Produk / Jasa</th>
                <th className="py-2 px-1.5 text-right font-medium">Modal / Unit</th>
                <th className="py-2 px-1.5 text-right font-medium">Harga Jual</th>
                <th className="py-2 px-1.5 text-right font-medium">Diskon %</th>
                <th className="py-2 px-1.5 text-right font-medium">Pot. Aplikasi %</th>
                <th className="py-2 px-1.5 text-right font-medium">Laku / Bln</th>
                <th className="py-2 px-2 text-right font-medium">Untung / Unit</th>
                <th className="py-2 px-2 text-right font-medium">Status</th>
                <th className="py-2 pl-1 w-7" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {computed.map((p) => {
                const statusColor =
                  p.statusSeverity === 'kritis'
                    ? 'text-rose-700 dark:text-rose-400'
                    : p.statusSeverity === 'perlu_perhatian'
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400';
                const friendlyStatus =
                  p.statusLabel === 'Untung Utama'
                    ? 'Paling Cuan'
                    : p.statusLabel === 'Rugi per Unit'
                    ? 'Rugi Tiap Jual'
                    : p.statusLabel === 'Margin Tipis'
                    ? 'Untung Tipis'
                    : 'Untung Sehat';
                return (
                  <tr key={p.id}>
                    <td className="py-2 pr-2">
                      <input
                        type="text"
                        value={p.name}
                        aria-label="Nama produk"
                        onChange={(e) => updateItem(p.id, 'name', e.target.value)}
                        className="w-36 sm:w-40 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                      />
                    </td>
                    <td className="py-2 px-1.5 text-right">
                      <input
                        type="number"
                        min={0}
                        value={p.unitCost || ''}
                        aria-label="Modal unit"
                        onChange={(e) => updateItem(p.id, 'unitCost', numParse(e.target.value))}
                        className="w-20 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-1.5 py-1 text-right font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
                      />
                    </td>
                    <td className="py-2 px-1.5 text-right">
                      <input
                        type="number"
                        min={0}
                        value={p.sellingPrice || ''}
                        aria-label="Harga jual unit"
                        onChange={(e) => updateItem(p.id, 'sellingPrice', numParse(e.target.value))}
                        className="w-20 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-1.5 py-1 text-right font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
                      />
                    </td>
                    <td className="py-2 px-1.5 text-right">
                      <input
                        type="number"
                        min={0}
                        max={90}
                        value={p.promoDiscountPct || ''}
                        aria-label="Diskon persen"
                        onChange={(e) => updateItem(p.id, 'promoDiscountPct', numParse(e.target.value))}
                        className="w-12 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-1.5 py-1 text-right font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
                      />
                    </td>
                    <td className="py-2 px-1.5 text-right">
                      <input
                        type="number"
                        min={0}
                        max={80}
                        value={p.marketplaceFeePct || ''}
                        aria-label="Potongan aplikasi persen"
                        onChange={(e) => updateItem(p.id, 'marketplaceFeePct', numParse(e.target.value))}
                        className="w-12 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-1.5 py-1 text-right font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
                      />
                    </td>
                    <td className="py-2 px-1.5 text-right">
                      <input
                        type="number"
                        min={0}
                        value={p.monthlyUnits || ''}
                        aria-label="Unit terjual per bulan"
                        onChange={(e) => updateItem(p.id, 'monthlyUnits', numParse(e.target.value))}
                        className="w-16 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-1.5 py-1 text-right font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
                      />
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                      <div className={p.unitProfit >= 0 ? 'text-slate-900 dark:text-slate-100 font-medium' : 'text-rose-700 dark:text-rose-400 font-semibold'}>
                        {formatMoney(p.unitProfit, currency, true)}
                      </div>
                      <div className="text-[10px] text-slate-400">{formatPct(p.unitMarginPct)}</div>
                    </td>
                    <td className="py-2 px-2 text-right whitespace-nowrap">
                      <div className={`font-semibold text-[11px] ${statusColor}`}>{friendlyStatus}</div>
                      {p.profitSharePct > 0 && (
                        <div className="text-[10px] font-mono tabular-nums text-slate-400">
                          {p.profitSharePct.toFixed(0)}% sumbangan
                        </div>
                      )}
                    </td>
                    <td className="py-2 pl-1 text-right">
                      <button
                        type="button"
                        onClick={() => removeItem(p.id)}
                        aria-label={`Hapus ${p.name}`}
                        className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
        Setelah daftar selesai diisi, klik <strong>Pakai Angka Ini ke Analisa</strong> agar total penjualan, diskon, modal barang, dan potongan aplikasi langsung mengisi perhitungan laba rugi utama.
      </p>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Target Profit Reverse Calculator                                          */
/* -------------------------------------------------------------------------- */

interface TargetProfitCardProps {
  plan: TargetProfitPlan;
  targetProfit: number;
  includeDebt: boolean;
  currency: BusinessCurrency;
  onTargetChange: (val: number) => void;
  onIncludeDebtChange: (val: boolean) => void;
}

export const TargetProfitCard: React.FC<TargetProfitCardProps> = ({
  plan,
  targetProfit,
  includeDebt,
  currency,
  onTargetChange,
  onIncludeDebtChange,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Ingin Untung Berapa per Bulan?
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Masukkan target untung bersih bulanan Anda, lalu lihat target omzet dan jumlah pembeli per hari yang dibutuhkan.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={includeDebt}
            onChange={(e) => onIncludeDebtChange(e.target.checked)}
            className="rounded accent-emerald-600"
          />
          Sudah termasuk bayar cicilan
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
        <div className="space-y-1">
          <label htmlFor="target-profit-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Target Untung / Bulan ({currency === 'IDR' ? 'Rp' : '$'})
          </label>
          <input
            id="target-profit-input"
            type="number"
            min={0}
            step={currency === 'IDR' ? 1_000_000 : 100}
            value={targetProfit || ''}
            onChange={(e) => {
              const n = Number(e.target.value);
              onTargetChange(Number.isFinite(n) && n >= 0 ? n : 0);
            }}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(currency === 'IDR'
            ? [10_000_000, 20_000_000, 35_000_000, 50_000_000]
            : [1_000, 2_500, 5_000, 10_000]
          ).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => onTargetChange(preset)}
              className={`px-2.5 py-2 rounded-lg text-[11px] font-mono tabular-nums border transition-colors ${
                targetProfit === preset
                  ? 'bg-slate-900 dark:bg-emerald-600 text-white border-transparent'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {formatMoney(preset, currency, true)}
            </button>
          ))}
        </div>
      </div>

      {plan.isFeasible && plan.requiredRevenue !== null ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="py-2.5 border-y border-slate-100 dark:border-slate-800">
              <div className="text-slate-500 dark:text-slate-400">Target Omzet Bulanan</div>
              <div className="text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {formatMoney(plan.requiredRevenue, currency, true)}
              </div>
              {plan.revenueGap !== null && (
                <div className={`text-[11px] font-mono tabular-nums ${plan.revenueGap <= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                  {plan.revenueGap <= 0
                    ? 'Sudah tercapai'
                    : `Kurang +${formatMoney(plan.revenueGap, currency, true)} lagi`}
                </div>
              )}
            </div>

            <div className="py-2.5 border-y border-slate-100 dark:border-slate-800">
              <div className="text-slate-500 dark:text-slate-400">Target Pembeli / Hari</div>
              <div className="text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {plan.requiredTransactionsPerDay !== null
                  ? `±${plan.requiredTransactionsPerDay.toLocaleString('id-ID')} transaksi / hari`
                  : '—'}
              </div>
              {plan.requiredTransactions !== null && (
                <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  Total {plan.requiredTransactions.toLocaleString('id-ID')} transaksi / bulan
                </div>
              )}
            </div>

            <div className="py-2.5 border-y border-slate-100 dark:border-slate-800">
              <div className="text-slate-500 dark:text-slate-400">Jika Harga Naik 5%</div>
              <div className="text-base font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                {plan.withPriceUp5Revenue !== null
                  ? formatMoney(plan.withPriceUp5Revenue, currency, true)
                  : '—'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Omzet yang dibutuhkan lebih ringan
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-400 flex items-start gap-1.5">
            <ArrowRight className="w-3.5 h-3.5 mt-0.5 shrink-0 text-emerald-600" />
            <span>{plan.note}</span>
          </p>
        </div>
      ) : (
        <p className="text-xs text-rose-700 dark:text-rose-400">{plan.note}</p>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Sensitivity Matrix (Price x Volume)                                       */
/* -------------------------------------------------------------------------- */

interface SensitivityMatrixCardProps {
  priceSteps: number[];
  volumeSteps: number[];
  rows: SensitivityCell[][];
  currency: BusinessCurrency;
}

export const SensitivityMatrixCard: React.FC<SensitivityMatrixCardProps> = ({
  priceSteps,
  volumeSteps,
  rows,
  currency,
}) => {
  const [expanded, setExpanded] = React.useState(false);

  return (
    <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full flex items-center justify-between gap-3 text-left"
      >
        <div className="space-y-0.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Tabel Kombinasi Harga × Jumlah Pembeli (Lanjutan)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Bandingkan 25 skenario sekaligus jika harga jual atau jumlah penjualan naik/turun.
          </p>
        </div>
        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
          {expanded ? 'Tutup Tabel' : 'Lihat Tabel'}
        </span>
      </button>

      {expanded && (
        <div className="overflow-x-auto pt-1">
          <table className="w-full text-[11px] font-mono tabular-nums min-w-[460px] border-separate border-spacing-1">
            <thead>
              <tr>
                <th className="py-1.5 px-2 text-left font-sans font-medium text-slate-500 dark:text-slate-400">
                  Harga \ Pembeli
                </th>
                {volumeSteps.map((v) => (
                  <th key={v} className="py-1.5 px-2 text-center font-medium text-slate-600 dark:text-slate-300">
                    {v > 0 ? `+${v}%` : `${v}%`}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr key={priceSteps[ri]}>
                  <th className="py-1.5 px-2 text-left font-medium text-slate-600 dark:text-slate-300">
                    {priceSteps[ri] > 0 ? `+${priceSteps[ri]}%` : `${priceSteps[ri]}%`}
                  </th>
                  {row.map((cell) => {
                    const isBase = cell.priceDeltaPct === 0 && cell.volumeDeltaPct === 0;
                    const tone =
                      cell.operatingProfit > 0
                        ? cell.operatingMarginPct >= 12
                          ? 'bg-emerald-100/80 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                          : 'bg-amber-50 dark:bg-amber-950/35 text-amber-800 dark:text-amber-300'
                        : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300';
                    return (
                      <td
                        key={`${cell.priceDeltaPct}-${cell.volumeDeltaPct}`}
                        className={`py-2 px-1.5 text-center rounded ${tone} ${
                          isBase ? 'ring-1 ring-slate-900 dark:ring-white font-semibold' : ''
                        }`}
                        title={`Margin untung: ${formatPct(cell.operatingMarginPct)}`}
                      >
                        <div>{formatMoney(cell.operatingProfit, currency, true)}</div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  6 / 12-Month Cashflow Forecast                                            */
/* -------------------------------------------------------------------------- */

interface CashflowForecastPanelProps {
  rows: CashflowForecastRow[];
  months: 6 | 12;
  growthPct: number;
  currency: BusinessCurrency;
  onMonthsChange: (m: 6 | 12) => void;
  onGrowthChange: (g: number) => void;
}

export const CashflowForecastPanel: React.FC<CashflowForecastPanelProps> = ({
  rows,
  months,
  growthPct,
  currency,
  onMonthsChange,
  onGrowthChange,
}) => {
  const cashOutMonth = rows.find((r) => r.isCashOut);
  const paybackMonth = rows.find((r) => r.isPaybackReached);
  const maxAbs = Math.max(1, ...rows.map((r) => Math.abs(r.endingCash)));

  return (
    <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Proyeksi Saldo Kas Usaha ({months} Bulan)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Simulasi pertumbuhan omzet bulanan untuk memantau kapan kas habis atau modal awal kembali.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950">
            {([6, 12] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onMonthsChange(m)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                  months === m
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {m} Bln
              </button>
            ))}
          </div>
          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
            <span>Tumbuh</span>
            <input
              type="number"
              min={-20}
              max={40}
              step={1}
              value={growthPct}
              onChange={(e) => {
                const n = Number(e.target.value);
                onGrowthChange(Number.isFinite(n) ? Math.max(-20, Math.min(40, n)) : 0);
              }}
              className="w-14 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-1.5 py-1 text-right font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
            />
            <span>%/bln</span>
          </label>
        </div>
      </div>

      {(cashOutMonth || paybackMonth) && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {cashOutMonth && (
            <span className="font-semibold text-rose-700 dark:text-rose-400">
              Peringatan: kas berpotensi habis pada {cashOutMonth.label} ({formatMoney(cashOutMonth.endingCash, currency, true)}).
            </span>
          )}
          {paybackMonth && (
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              Estimasi modal awal kembali pada {paybackMonth.label}.
            </span>
          )}
        </div>
      )}

      {/* Simple bar strip */}
      <div className={`grid gap-1.5 items-end h-28 pt-2 ${months === 6 ? 'grid-cols-6' : 'grid-cols-12'}`}>
        {rows.map((r) => {
          const pct = Math.max(6, (Math.abs(r.endingCash) / maxAbs) * 100);
          return (
            <div key={r.month} className="flex flex-col items-center gap-1 h-full">
              <div className="w-full flex-1 flex items-end justify-center">
                <div
                  className={`w-full max-w-[26px] rounded-t ${
                    r.endingCash >= 0 ? 'bg-emerald-600/85' : 'bg-rose-500/85'
                  }`}
                  style={{ height: `${pct}%` }}
                  title={`${r.label}: Saldo kas ${formatMoney(r.endingCash, currency)}`}
                />
              </div>
              <span className="text-[10px] font-mono tabular-nums text-slate-400">
                {months === 12 ? r.month : r.label}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
        <span>
          Saldo kas akhir {rows[rows.length - 1]?.label}:{' '}
          <strong
            className={
              (rows[rows.length - 1]?.endingCash ?? 0) >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }
          >
            {formatMoney(rows[rows.length - 1]?.endingCash ?? 0, currency, true)}
          </strong>
        </span>
        <span>
          Omzet {rows[rows.length - 1]?.label}: {formatMoney(rows[rows.length - 1]?.netRevenue ?? 0, currency, true)}
        </span>
      </div>
    </div>
  );
};
