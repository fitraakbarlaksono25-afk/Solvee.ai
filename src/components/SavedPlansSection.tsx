import React from 'react';
import { Play, Trash2 } from 'lucide-react';
import type { SavedTradePlan, SavedTradeStatus } from '../types/trading';
import { computeEffectiveTakeProfit, formatMoney, formatPrice } from '../utils/tradeMath';

/**
 * Ringkasan parameter lengkap dari Rencana Trade untuk ditampilkan sebagai tooltip pada
 * tombol "Eksekusi" — agar trader tahu bahwa modal, leverage, rasio, fee & mode margin
 * ikut diterapkan ke Terminal Trading saat dieksekusi.
 */
function buildExecutionTooltip(plan: SavedTradePlan): string {
  const { params } = plan;
  const parts: string[] = [
    `Modal: ${formatMoney(params.capital, params.currency)}`,
    `Leverage: ${params.leverage}x`,
    `Mode Margin: ${params.marginMode === 'isolated' ? 'Isolated' : 'Cross'}`,
    `Rasio Target: 1 : ${params.targetRatio.toFixed(2)}`,
    `Fee Bursa: ${params.feePercent}% / sisi`,
    `Risk-Adjusted Sizing: ${params.useRiskAdjustedSizing ? `Aktif (${params.riskPercent}% modal)` : 'Nonaktif'}`,
  ];
  return `Eksekusi ke Terminal dengan parameter lengkap:\n${parts.join('\n')}`;
}

interface SavedPlansSectionProps {
  plans: SavedTradePlan[];
  isSignedIn: boolean;
  onSignIn: () => void;
  onLoadPlan: (plan: SavedTradePlan) => void;
  onExecutePlanInDemo?: (plan: SavedTradePlan) => void;
  onUpdateStatus: (id: string, status: SavedTradeStatus) => void;
  onDeletePlan: (id: string) => void;
}

const STATUS_OPTIONS: SavedTradeStatus[] = ['Menunggu Entry', 'Aktif', 'Hit TP', 'Hit SL'];

export const SavedPlansSection: React.FC<SavedPlansSectionProps> = ({
  plans,
  isSignedIn,
  onSignIn,
  onLoadPlan,
  onExecutePlanInDemo,
  onUpdateStatus,
  onDeletePlan,
}) => {
  return (
    <section
      id="rencana-tersimpan"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Rencana Trade Tersimpan & Eksekusi Instan
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Setiap rencana tersimpan dapat dimuat ke kalkulator atau langsung dieksekusi secara instan ke Terminal Trading Demo
          </p>
        </div>
        <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0">
          {isSignedIn ? `${plans.length} Rencana` : 'Belum Masuk'}
        </span>
      </div>

      {!isSignedIn ? (
        <div className="px-5 py-10 text-center space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Masuk dengan akun Google untuk menyimpan dan mengeksekusi rencana trade Anda secara privat di semua perangkat.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
          >
            Masuk dengan Google
          </button>
        </div>
      ) : plans.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Belum ada rencana trade yang disimpan pada akun Anda. Atur modal, leverage, TP/SL di kalkulator lalu klik Simpan Rencana Trade.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pl-5 pr-2">Aset & Timeframe</th>
                <th className="py-2.5 px-2 text-right">Modal / Lev</th>
                <th className="py-2.5 px-2 text-right">Entry</th>
                <th className="py-2.5 px-2 text-right">Take Profit</th>
                <th className="py-2.5 px-2 text-right">Stop Loss</th>
                <th className="py-2.5 px-2 text-right">Rasio</th>
                <th className="py-2.5 px-2 text-right">Est. Profit</th>
                <th className="py-2.5 px-2">Status</th>
                <th className="py-2.5 pl-2 pr-5 text-right">Aksi Eksekusi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {plans.map((plan) => {
                const { params, metrics } = plan;
                const tp = computeEffectiveTakeProfit(params);
                const isTerminal = plan.status === 'Hit TP' || plan.status === 'Hit SL';
                return (
                  <tr
                    key={plan.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-2.5 pl-5 pr-2">
                      <div className="flex items-center gap-1.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                        <span>{params.symbol}</span>
                        <span
                          className={`text-[10px] font-bold ${
                            params.side === 'SHORT' || tp < params.entryPrice
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {params.side === 'SHORT' || tp < params.entryPrice ? 'SHORT' : 'LONG'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {params.timeframe} · {plan.patternName}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                      {formatMoney(params.capital, params.currency)} · {params.leverage}x
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-blue-600 dark:text-blue-400 tabular-nums whitespace-nowrap">
                      {formatPrice(params.entryPrice, params.currency)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                      {formatPrice(tp, params.currency)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap">
                      {formatPrice(params.stopLossPrice, params.currency)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                      1 : {metrics.actualRatio.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                      +{formatMoney(metrics.netProfit, params.currency)}
                    </td>
                    <td className="py-2.5 px-2">
                      <select
                        value={plan.status}
                        disabled={isTerminal}
                        title={
                          isTerminal
                            ? 'Status akhir (Hit TP / Hit SL) sudah terkunci'
                            : 'Ubah status eksekusi'
                        }
                        onChange={(e) =>
                          onUpdateStatus(plan.id, e.target.value as SavedTradeStatus)
                        }
                        aria-label={`Ubah status untuk ${params.symbol}`}
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 text-xs disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 pl-2 pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {onExecutePlanInDemo && (
                          <button
                            type="button"
                            onClick={() => onExecutePlanInDemo(plan)}
                            className="px-2.5 py-1 text-xs font-semibold rounded-md bg-emerald-600 hover:bg-emerald-700 text-white transition-colors inline-flex items-center gap-1 shadow-xs"
                            title="Eksekusi langsung ke trading live"
                          >
                            <Play className="w-3 h-3 fill-white" />
                            <span>Eksekusi</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onLoadPlan(plan)}
                          className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                        >
                          Muat
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePlan(plan.id)}
                          aria-label={`Hapus rencana ${params.symbol}`}
                          className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
