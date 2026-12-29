import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Calculator,
  Coins,
  Layers,
  Scale,
  ShieldCheck,
  Target,
  TrendingUp,
} from 'lucide-react';
import type { AssetCurrency, CompanyFinancialReport, ProFinancialHealthData } from '../../types/trading';

interface FormatFn {
  (amount: number, currency: AssetCurrency): string;
}

/**
 * Interactive 2-Stage DCF Valuation Calculator + 5x5 Sensitivity Matrix
 * Computed strictly from the asset's real FCF / Net Income, Debt, Cash, Market Cap & Price.
 */
export const InteractiveDcfCalculator: React.FC<{
  report: CompanyFinancialReport;
  formatMoney: FormatFn;
  isEn: boolean;
}> = ({ report, formatMoney, isEn }) => {
  const baseData = useMemo(() => {
    const latestCf = report.cashFlows[0];
    const latestInc = report.incomeStatements[0];
    const latestBs = report.balanceSheets[0];

    const fcfRaw = latestCf?.freeCashFlow && latestCf.freeCashFlow > 0
      ? latestCf.freeCashFlow
      : latestInc?.netIncome && latestInc.netIncome > 0
      ? latestInc.netIncome * 0.85
      : Math.max(1, report.marketCap * 0.04);

    const cash = latestBs?.cashAndEquivalents ?? 0;
    const debt = latestBs?.totalDebt ?? 0;
    const shares = report.currentPrice > 0 && report.marketCap > 0
      ? report.marketCap / report.currentPrice
      : 1;

    return { fcf: fcfRaw, cash, debt, shares };
  }, [report]);

  const [growthPct, setGrowthPct] = useState<number>(10);
  const [waccPct, setWaccPct] = useState<number>(10.5);
  const [terminalPct, setTerminalPct] = useState<number>(2.5);
  const [mosPct, setMosPct] = useState<number>(20);

  const calcDcfPerShare = (g: number, w: number, t: number): number => {
    const safeW = Math.max(t + 1, w) / 100;
    const gRate = g / 100;
    const tRate = t / 100;
    let pvSum = 0;
    let fcf = baseData.fcf;
    for (let yr = 1; yr <= 5; yr += 1) {
      fcf *= 1 + gRate;
      pvSum += fcf / (1 + safeW) ** yr;
    }
    const terminalValue = (fcf * (1 + tRate)) / Math.max(0.01, safeW - tRate);
    const pvTerminal = terminalValue / (1 + safeW) ** 5;
    const enterpriseValue = pvSum + pvTerminal;
    const equityValue = enterpriseValue + baseData.cash - baseData.debt;
    return Math.max(0, equityValue / Math.max(1e-6, baseData.shares));
  };

  const result = useMemo(() => {
    const safeW = Math.max(terminalPct + 1, waccPct);
    const gRate = growthPct / 100;
    const tRate = terminalPct / 100;
    const wRate = safeW / 100;

    const projections: Array<{ year: number; fcf: number; pv: number }> = [];
    let fcf = baseData.fcf;
    let pvFcfSum = 0;
    for (let yr = 1; yr <= 5; yr += 1) {
      fcf *= 1 + gRate;
      const pv = fcf / (1 + wRate) ** yr;
      pvFcfSum += pv;
      projections.push({ year: yr, fcf, pv });
    }
    const tv = (fcf * (1 + tRate)) / Math.max(0.01, wRate - tRate);
    const pvTv = tv / (1 + wRate) ** 5;
    const ev = pvFcfSum + pvTv;
    const equity = ev + baseData.cash - baseData.debt;
    const intrinsic = Math.max(0, equity / Math.max(1e-6, baseData.shares));
    const buyPrice = intrinsic * (1 - mosPct / 100);
    const upsidePct = report.currentPrice > 0 ? ((intrinsic - report.currentPrice) / report.currentPrice) * 100 : 0;

    const waccSteps = [safeW - 2, safeW - 1, safeW, safeW + 1, safeW + 2].map((v) => Math.max(4, v));
    const termSteps = [terminalPct - 1, terminalPct - 0.5, terminalPct, terminalPct + 0.5, terminalPct + 1].map((v) => Math.max(0.5, v));

    return {
      projections,
      pvFcfSum,
      pvTv,
      ev,
      equity,
      intrinsic,
      buyPrice,
      upsidePct,
      waccSteps,
      termSteps,
    };
  }, [baseData, growthPct, waccPct, terminalPct, mosPct, report.currentPrice]);

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Calculator className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <span>{isEn ? 'Interactive DCF & Sensitivity Calculator' : 'Kalkulator DCF Interaktif & Matriks Sensitivitas'}</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isEn
              ? `Auto-seeded from latest FCF (${formatMoney(baseData.fcf, report.currency)}), Cash & Debt.`
              : `Diisi otomatis dari FCF terakhir (${formatMoney(baseData.fcf, report.currency)}), Kas & Total Utang emiten.`}
          </p>
        </div>
        <div className="text-left md:text-right font-mono tabular-nums">
          <div className="text-[10px] font-sans uppercase tracking-wider text-slate-500">
            {isEn ? 'DCF Intrinsic Value' : 'Nilai Intrinsik DCF'}
          </div>
          <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {formatMoney(result.intrinsic, report.currency)}
          </div>
          <div className={`text-xs font-semibold ${result.upsidePct >= 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
            {result.upsidePct >= 0 ? '+' : ''}
            {result.upsidePct.toFixed(1)}% vs {isEn ? 'market' : 'pasar'}
          </div>
        </div>
      </div>

      {/* Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <label className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
          <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
            <span>{isEn ? 'FCF Growth (Y1–5)' : 'Tumbuh FCF (Th 1–5)'}</span>
            <span className="font-mono text-emerald-600 dark:text-emerald-400">{growthPct.toFixed(1)}%</span>
          </div>
          <input
            type="range"
            min={-5}
            max={35}
            step={0.5}
            value={growthPct}
            onChange={(e) => setGrowthPct(Number(e.target.value))}
            className="w-full accent-emerald-600"
          />
        </label>

        <label className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
          <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
            <span>WACC / Diskonto</span>
            <span className="font-mono text-sky-600 dark:text-sky-400">{waccPct.toFixed(1)}%</span>
          </div>
          <input
            type="range"
            min={6}
            max={18}
            step={0.5}
            value={waccPct}
            onChange={(e) => setWaccPct(Number(e.target.value))}
            className="w-full accent-sky-600"
          />
        </label>

        <label className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
          <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
            <span>Terminal Growth</span>
            <span className="font-mono text-indigo-600 dark:text-indigo-400">{terminalPct.toFixed(1)}%</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={5}
            step={0.25}
            value={terminalPct}
            onChange={(e) => setTerminalPct(Number(e.target.value))}
            className="w-full accent-indigo-600"
          />
        </label>

        <label className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
          <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
            <span>Margin of Safety</span>
            <span className="font-mono text-amber-600 dark:text-amber-400">{mosPct}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={50}
            step={5}
            value={mosPct}
            onChange={(e) => setMosPct(Number(e.target.value))}
            className="w-full accent-amber-500"
          />
        </label>
      </div>

      {/* EV -> Equity bridge summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div className="font-sans text-[10px] text-slate-500">PV FCF (5Y)</div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{formatMoney(result.pvFcfSum, report.currency)}</div>
        </div>
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div className="font-sans text-[10px] text-slate-500">PV Terminal Value</div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{formatMoney(result.pvTv, report.currency)}</div>
        </div>
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div className="font-sans text-[10px] text-slate-500">{isEn ? 'Net Cash / (Debt)' : 'Kas Bersih / (Utang)'}</div>
          <div className={`text-sm font-bold ${baseData.cash - baseData.debt >= 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
            {formatMoney(baseData.cash - baseData.debt, report.currency)}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30">
          <div className="font-sans text-[10px] text-amber-700 dark:text-amber-300">{isEn ? 'Buy Zone (MoS)' : 'Zona Beli (MoS)'}</div>
          <div className="text-sm font-bold text-amber-700 dark:text-amber-300">{formatMoney(result.buyPrice, report.currency)}</div>
        </div>
      </div>

      {/* 5x5 Sensitivity Matrix */}
      <div className="space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {isEn ? 'Sensitivity Matrix (WACC vs Terminal Growth)' : 'Matriks Sensitivitas Harga Wajar (WACC vs Terminal Growth)'}
        </div>
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-[11px] font-mono tabular-nums text-center">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="py-2 px-2 text-left">WACC \ g</th>
                {result.termSteps.map((tg) => (
                  <th key={tg} className="py-2 px-2">{tg.toFixed(1)}%</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {result.waccSteps.map((wc) => (
                <tr key={wc}>
                  <td className="py-2 px-2 text-left font-bold text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950">
                    {wc.toFixed(1)}%
                  </td>
                  {result.termSteps.map((tg) => {
                    const val = calcDcfPerShare(growthPct, wc, tg);
                    const up = report.currentPrice > 0 ? ((val - report.currentPrice) / report.currentPrice) * 100 : 0;
                    const cellTone =
                      up >= 15
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold'
                        : up >= -5
                        ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                        : 'bg-rose-500/10 text-rose-700 dark:text-rose-300';
                    return (
                      <td key={`${wc}-${tg}`} className={`py-2 px-2 ${cellTone}`}>
                        <div>{formatMoney(val, report.currency)}</div>
                        <div className="text-[9px] opacity-80">{up >= 0 ? '+' : ''}{up.toFixed(0)}%</div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

/**
 * DuPont 3-Factor Decomposition, Margin Efficiency & Visual Distress Gauges
 */
export const DuPontAndSolvencyPanel: React.FC<{
  report: CompanyFinancialReport;
  proHealth: ProFinancialHealthData;
  isEn: boolean;
}> = ({ report, proHealth, isEn }) => {
  const rows = useMemo(() => {
    return report.incomeStatements.map((inc, idx) => {
      const bs = report.balanceSheets[idx];
      const cf = report.cashFlows[idx];
      const rev = Math.max(1e-9, inc.revenue || 0);
      const assets = Math.max(1e-9, bs?.totalAssets || 0);
      const equity = Math.max(1e-9, bs?.totalEquity || 0);
      const netMargin = (inc.netIncome / rev) * 100;
      const grossMargin = (inc.grossProfit / rev) * 100;
      const opMargin = (inc.operatingIncome / rev) * 100;
      const assetTurnover = bs && bs.totalAssets > 0 ? inc.revenue / assets : 0;
      const eqMultiplier = bs && bs.totalEquity > 0 ? assets / equity : 0;
      const roe = bs && bs.totalEquity > 0 ? (inc.netIncome / equity) * 100 : 0;
      const debtToEquity = bs && bs.totalEquity > 0 ? (bs.totalDebt / equity) : 0;
      const fcfConversion = cf && inc.netIncome > 0 ? (cf.freeCashFlow / inc.netIncome) * 100 : 0;

      return {
        period: inc.yearOrQuarter,
        grossMargin,
        opMargin,
        netMargin,
        assetTurnover,
        eqMultiplier,
        roe,
        debtToEquity,
        fcfConversion,
      };
    });
  }, [report]);

  const zPct = Math.min(100, Math.max(0, (proHealth.altmanZScore / 6) * 100));
  const fPct = Math.min(100, Math.max(0, (proHealth.piotroskiFScore / 9) * 100));

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{isEn ? 'DuPont ROE Decomposition & Margin Quality' : 'Dekomposisi ROE DuPont, Margin & Konversi Kas'}</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ROE = Net Margin × Asset Turnover × Equity Multiplier ({isEn ? 'computed from statements' : 'dihitung dari 3 dokumen laporan'}).
          </p>
        </div>
      </div>

      {/* Visual Score Bars for Altman Z & Piotroski F */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-emerald-500" />
              Altman Z-Score Gauge
            </span>
            <span className="font-mono font-bold text-slate-900 dark:text-slate-100">{proHealth.altmanZScore}</span>
          </div>
          <div className="relative h-3 rounded-full overflow-hidden flex">
            <div className="w-[30%] bg-rose-500/70" title="Distress (<1.81)" />
            <div className="w-[20%] bg-amber-400/80" title="Grey (1.81–2.99)" />
            <div className="w-[50%] bg-emerald-500/80" title="Safe (>2.99)" />
            <div
              className="absolute top-0 bottom-0 w-1 bg-slate-950 dark:bg-white shadow"
              style={{ left: `calc(${zPct}% - 2px)` }}
            />
          </div>
          <div className="flex justify-between text-[10px] font-mono text-slate-500">
            <span>0 Distress</span>
            <span>1.81</span>
            <span>2.99 Safe</span>
            <span>6.0+</span>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-emerald-500" />
              Piotroski F-Score Meter
            </span>
            <span className="font-mono font-bold text-slate-900 dark:text-slate-100">{proHealth.piotroskiFScore} / 9</span>
          </div>
          <div className="grid grid-cols-9 gap-1 h-3">
            {Array.from({ length: 9 }).map((_, idx) => {
              const filled = idx < proHealth.piotroskiFScore;
              const col = idx < 3 ? 'bg-rose-500' : idx < 6 ? 'bg-amber-400' : 'bg-emerald-500';
              return (
                <div
                  key={idx}
                  className={`rounded-xs ${filled ? col : 'bg-slate-200 dark:bg-slate-800'}`}
                />
              );
            })}
          </div>
          <div className="flex justify-between text-[10px] font-mono text-slate-500">
            <span>{isEn ? 'Weak (0–3)' : 'Lemah (0–3)'}</span>
            <span>{isEn ? 'Moderate (4–6)' : 'Moderat (4–6)'}</span>
            <span>{isEn ? 'Strong (7–9)' : 'Kuat (7–9)'}</span>
            <span className="sr-only">{fPct}%</span>
          </div>
        </div>
      </div>

      {/* DuPont & Efficiency table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
        <table className="w-full text-xs font-mono tabular-nums text-left">
          <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th className="py-2.5 px-3 font-sans font-semibold">{isEn ? 'Period' : 'Periode'}</th>
              <th className="py-2.5 px-3 text-right">Gross %</th>
              <th className="py-2.5 px-3 text-right">Op. %</th>
              <th className="py-2.5 px-3 text-right">Net %</th>
              <th className="py-2.5 px-3 text-right">Asset Turn.</th>
              <th className="py-2.5 px-3 text-right">Eq. Mult.</th>
              <th className="py-2.5 px-3 text-right">ROE %</th>
              <th className="py-2.5 px-3 text-right">D/E</th>
              <th className="py-2.5 px-3 text-right">FCF/NI %</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((r) => (
              <tr key={r.period} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                <td className="py-2.5 px-3 font-sans font-semibold text-slate-900 dark:text-slate-100">{r.period}</td>
                <td className="py-2.5 px-3 text-right">{r.grossMargin.toFixed(1)}%</td>
                <td className="py-2.5 px-3 text-right">{r.opMargin.toFixed(1)}%</td>
                <td className={`py-2.5 px-3 text-right font-semibold ${r.netMargin >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                  {r.netMargin.toFixed(1)}%
                </td>
                <td className="py-2.5 px-3 text-right">{r.assetTurnover.toFixed(2)}x</td>
                <td className="py-2.5 px-3 text-right">{r.eqMultiplier.toFixed(2)}x</td>
                <td className="py-2.5 px-3 text-right font-bold text-sky-600 dark:text-sky-400">{r.roe.toFixed(1)}%</td>
                <td className={`py-2.5 px-3 text-right ${r.debtToEquity > 1.5 ? 'text-amber-500' : 'text-slate-700 dark:text-slate-300'}`}>
                  {r.debtToEquity.toFixed(2)}x
                </td>
                <td className={`py-2.5 px-3 text-right ${r.fcfConversion >= 80 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}`}>
                  {r.fcfConversion > 0 ? `${r.fcfConversion.toFixed(0)}%` : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

/**
 * Interactive Dividend Reinvestment (DRIP) & Compounding Simulator
 */
export const DividendCompoundingSimulator: React.FC<{
  report: CompanyFinancialReport;
  formatMoney: FormatFn;
  isEn: boolean;
}> = ({ report, formatMoney, isEn }) => {
  const initialYield = report.proDividend?.dividendYield && report.proDividend.dividendYield > 0
    ? report.proDividend.dividendYield
    : 3.5;

  const [initialAmt, setInitialAmt] = useState<number>(report.currency === 'IDR' ? 50_000_000 : 10_000);
  const [monthlyAmt, setMonthlyAmt] = useState<number>(report.currency === 'IDR' ? 2_000_000 : 500);
  const [divYieldPct, setDivYieldPct] = useState<number>(Number(initialYield.toFixed(2)));
  const [divGrowthPct, setDivGrowthPct] = useState<number>(6);
  const [priceGrowthPct, setPriceGrowthPct] = useState<number>(5);
  const [years, setYears] = useState<number>(10);
  const [drip, setDrip] = useState<boolean>(true);

  const sim = useMemo(() => {
    const series: Array<{ year: number; contributed: number; portfolio: number; annualDiv: number }> = [];
    let contributed = initialAmt;
    let portfolio = initialAmt;
    let yieldNow = divYieldPct / 100;
    let cumDivCash = 0;

    for (let yr = 1; yr <= years; yr += 1) {
      const annualContribution = monthlyAmt * 12;
      contributed += annualContribution;
      portfolio += annualContribution;
      const annualDiv = portfolio * yieldNow;
      if (drip) {
        portfolio += annualDiv;
      } else {
        cumDivCash += annualDiv;
      }
      portfolio *= 1 + priceGrowthPct / 100;
      yieldNow *= (1 + divGrowthPct / 100) / (1 + priceGrowthPct / 100);
      yieldNow = Math.min(0.25, Math.max(0.002, yieldNow));
      series.push({ year: yr, contributed, portfolio: portfolio + (drip ? 0 : cumDivCash), annualDiv });
    }
    const last = series[series.length - 1] || { contributed: initialAmt, portfolio: initialAmt, annualDiv: 0 };
    const yocPct = last.contributed > 0 ? (last.annualDiv / last.contributed) * 100 : 0;
    const maxVal = Math.max(1, ...series.map((s) => s.portfolio));
    return { series, last, yocPct, maxVal };
  }, [initialAmt, monthlyAmt, divYieldPct, divGrowthPct, priceGrowthPct, years, drip]);

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Coins className="w-4 h-4 text-amber-500" />
            <span>{isEn ? 'DRIP & Dividend Growth Simulator' : 'Simulasi Compounding Dividen (DRIP)'}</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Estimate future passive income and yield-on-cost over time.'
              : 'Proyeksikan nilai portofolio, dividen tahunan, dan Yield on Cost.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDrip((v) => !v)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
            drip
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
          }`}
        >
          DRIP: {drip ? (isEn ? 'ON (Reinvest)' : 'AKTIF (Reinvestasi)') : isEn ? 'OFF' : 'NONAKTIF'}
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
        <label className="space-y-1">
          <span className="text-[10px] text-slate-500">{isEn ? 'Initial Capital' : 'Modal Awal'}</span>
          <input
            type="number"
            value={initialAmt}
            onChange={(e) => setInitialAmt(Math.max(0, Number(e.target.value) || 0))}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[10px] text-slate-500">{isEn ? 'Monthly Add' : 'Top-Up / Bln'}</span>
          <input
            type="number"
            value={monthlyAmt}
            onChange={(e) => setMonthlyAmt(Math.max(0, Number(e.target.value) || 0))}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[10px] text-slate-500">Yield %</span>
          <input
            type="number"
            step="0.25"
            value={divYieldPct}
            onChange={(e) => setDivYieldPct(Math.max(0, Number(e.target.value) || 0))}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[10px] text-slate-500">{isEn ? 'Div Growth %' : 'Tumbuh Div %'}</span>
          <input
            type="number"
            step="0.5"
            value={divGrowthPct}
            onChange={(e) => setDivGrowthPct(Number(e.target.value) || 0)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[10px] text-slate-500">{isEn ? 'Price CAGR %' : 'Apresiasi %'}</span>
          <input
            type="number"
            step="0.5"
            value={priceGrowthPct}
            onChange={(e) => setPriceGrowthPct(Number(e.target.value) || 0)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[10px] text-slate-500">{isEn ? 'Years' : 'Tenor (Th)'}</span>
          <input
            type="number"
            min={1}
            max={30}
            value={years}
            onChange={(e) => setYears(Math.min(30, Math.max(1, Number(e.target.value) || 10)))}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
          />
        </label>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono tabular-nums">
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div className="font-sans text-[10px] text-slate-500">{isEn ? 'Total Contributed' : 'Total Modal Disetor'}</div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{formatMoney(sim.last.contributed, report.currency)}</div>
        </div>
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
          <div className="font-sans text-[10px] text-emerald-700 dark:text-emerald-300">{isEn ? `Projected Value (Y${years})` : `Nilai Akhir (Th ${years})`}</div>
          <div className="text-sm font-bold text-emerald-700 dark:text-emerald-300">{formatMoney(sim.last.portfolio, report.currency)}</div>
        </div>
        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30">
          <div className="font-sans text-[10px] text-amber-700 dark:text-amber-300">{isEn ? 'Annual Dividend' : 'Dividen Tahunan'}</div>
          <div className="text-sm font-bold text-amber-700 dark:text-amber-300">{formatMoney(sim.last.annualDiv, report.currency)}</div>
        </div>
        <div className="p-3 rounded-lg bg-sky-500/10 border border-sky-500/30">
          <div className="font-sans text-[10px] text-sky-700 dark:text-sky-300">Yield on Cost</div>
          <div className="text-sm font-bold text-sky-700 dark:text-sky-300">{sim.yocPct.toFixed(2)}%</div>
        </div>
      </div>

      {/* Stacked SVG growth bars */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
        <div className="flex items-end gap-1.5 h-32">
          {sim.series.map((pt) => {
            const totH = Math.max(4, (pt.portfolio / sim.maxVal) * 100);
            const baseH = Math.min(totH, (pt.contributed / sim.maxVal) * 100);
            return (
              <div
                key={pt.year}
                className="flex-1 h-full flex flex-col justify-end group relative"
                title={`Th ${pt.year}: ${formatMoney(pt.portfolio, report.currency)} (Div ${formatMoney(pt.annualDiv, report.currency)}/th)`}
              >
                <div className="w-full rounded-t bg-emerald-500/85 flex flex-col justify-end overflow-hidden" style={{ height: `${totH}%` }}>
                  <div className="w-full bg-slate-400/70 dark:bg-slate-600/80" style={{ height: `${Math.max(0, (baseH / totH) * 100)}%` }} />
                </div>
                {(pt.year === 1 || pt.year === years || pt.year % Math.max(1, Math.floor(years / 5)) === 0) && (
                  <span className="text-[9px] font-mono text-slate-400 text-center mt-1">T{pt.year}</span>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-4 text-[10px] text-slate-500 mt-2">
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-slate-400/70" /> {isEn ? 'Principal Contributed' : 'Modal Disetor'}</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-emerald-500/85" /> {isEn ? 'Compounded Gain + Dividends' : 'Pertumbuhan + Dividen'}</span>
        </div>
      </div>
    </section>
  );
};

/**
 * Multi-Period Growth CAGR Strip (Revenue, Net Income, Free Cash Flow)
 */
export const GrowthCagrStrip: React.FC<{
  report: CompanyFinancialReport;
  isEn: boolean;
}> = ({ report, isEn }) => {
  const cagr = useMemo(() => {
    const calc = (arr: number[]) => {
      if (arr.length < 2) return null;
      const latest = arr[0];
      const oldest = arr[arr.length - 1];
      if (!Number.isFinite(latest) || !Number.isFinite(oldest) || oldest <= 0 || latest <= 0) return null;
      const n = arr.length - 1;
      return ((latest / oldest) ** (1 / n) - 1) * 100;
    };
    const revArr = report.incomeStatements.map((r) => r.revenue);
    const niArr = report.incomeStatements.map((r) => r.netIncome);
    const fcfArr = report.cashFlows.map((r) => r.freeCashFlow);
    const assetArr = report.balanceSheets.map((r) => r.totalAssets);
    return {
      revCagr: calc(revArr),
      niCagr: calc(niArr),
      fcfCagr: calc(fcfArr),
      assetCagr: calc(assetArr),
      periods: revArr.length,
    };
  }, [report]);

  const items = [
    { label: isEn ? 'Revenue CAGR' : 'CAGR Pendapatan', val: cagr.revCagr, icon: BarChart3 },
    { label: isEn ? 'Net Income CAGR' : 'CAGR Laba Bersih', val: cagr.niCagr, icon: TrendingUp },
    { label: isEn ? 'FCF CAGR' : 'CAGR Free Cash Flow', val: cagr.fcfCagr, icon: Activity },
    { label: isEn ? 'Assets CAGR' : 'CAGR Total Aset', val: cagr.assetCagr, icon: Layers },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {items.map((it) => {
        const Icon = it.icon;
        const positive = (it.val ?? 0) >= 0;
        return (
          <div
            key={it.label}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-1"
          >
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>{it.label}</span>
              <Icon className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className={`text-lg font-bold font-mono tabular-nums ${
              it.val === null ? 'text-slate-400' : positive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
            }`}>
              {it.val === null ? '—' : `${positive ? '+' : ''}${it.val.toFixed(1)}%`}
            </div>
            <div className="text-[10px] text-slate-400 font-mono">
              {cagr.periods} {isEn ? 'periods annualized' : 'periode disetahunkan'}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/**
 * Bear / Base / Bull Valuation Scenario Matrix & Reverse-DCF Implied Growth
 */
export const ValuationScenarioMatrix: React.FC<{
  report: CompanyFinancialReport;
  formatMoney: FormatFn;
  isEn: boolean;
}> = ({ report, formatMoney, isEn }) => {
  const latestInc = report.incomeStatements[0];
  const latestCf = report.cashFlows[0];
  const latestBs = report.balanceSheets[0];

  const baseEps = latestInc?.eps && latestInc.eps > 0
    ? latestInc.eps
    : Math.max(0.01, report.currentPrice / 16);
  const currentPe = baseEps > 0 && report.currentPrice > 0 ? report.currentPrice / baseEps : 16;

  const [horizonYears, setHorizonYears] = useState<number>(3);
  const [bearGrowth, setBearGrowth] = useState<number>(2);
  const [baseGrowth, setBaseGrowth] = useState<number>(10);
  const [bullGrowth, setBullGrowth] = useState<number>(18);
  const [bearPe, setBearPe] = useState<number>(Number(Math.max(5, currentPe * 0.78).toFixed(1)));
  const [basePe, setBasePe] = useState<number>(Number(Math.max(6, currentPe).toFixed(1)));
  const [bullPe, setBullPe] = useState<number>(Number(Math.max(8, currentPe * 1.25).toFixed(1)));

  const scenarios = useMemo(() => {
    const build = (key: string, label: string, g: number, pe: number, tone: 'rose' | 'sky' | 'emerald') => {
      const futureEps = baseEps * (1 + g / 100) ** horizonYears;
      const targetPrice = futureEps * pe;
      const totalReturnPct = report.currentPrice > 0 ? ((targetPrice - report.currentPrice) / report.currentPrice) * 100 : 0;
      const cagrPct = report.currentPrice > 0 && targetPrice > 0
        ? ((targetPrice / report.currentPrice) ** (1 / horizonYears) - 1) * 100
        : 0;
      return { key, label, g, pe, futureEps, targetPrice, totalReturnPct, cagrPct, tone };
    };
    const list = [
      build('bear', isEn ? 'Bear Case' : 'Skenario Pesimis', bearGrowth, bearPe, 'rose'),
      build('base', isEn ? 'Base Case' : 'Skenario Dasar', baseGrowth, basePe, 'sky'),
      build('bull', isEn ? 'Bull Case' : 'Skenario Optimis', bullGrowth, bullPe, 'emerald'),
    ];
    const minP = Math.min(report.currentPrice, ...list.map((s) => s.targetPrice));
    const maxP = Math.max(report.currentPrice, ...list.map((s) => s.targetPrice));
    const span = Math.max(1e-6, maxP - minP);
    const marketPos = ((report.currentPrice - minP) / span) * 100;
    return { list, minP, maxP, span, marketPos };
  }, [baseEps, horizonYears, bearGrowth, baseGrowth, bullGrowth, bearPe, basePe, bullPe, report.currentPrice, isEn]);

  // Reverse-DCF implied 5Y FCF growth rate baked into current Market Cap (at 10.5% WACC, 2.5% terminal)
  const impliedGrowthPct = useMemo(() => {
    const fcf0 = latestCf?.freeCashFlow && latestCf.freeCashFlow > 0
      ? latestCf.freeCashFlow
      : latestInc?.netIncome && latestInc.netIncome > 0
      ? latestInc.netIncome * 0.85
      : Math.max(1, report.marketCap * 0.04);
    const netCash = (latestBs?.cashAndEquivalents ?? 0) - (latestBs?.totalDebt ?? 0);
    const targetEv = Math.max(1, report.marketCap - netCash);
    const w = 0.105;
    const t = 0.025;
    const calcEv = (g: number) => {
      let f = fcf0;
      let pv = 0;
      for (let yr = 1; yr <= 5; yr++) {
        f *= 1 + g;
        pv += f / (1 + w) ** yr;
      }
      const tv = (f * (1 + t)) / (w - t);
      return pv + tv / (1 + w) ** 5;
    };
    let lo = -0.25;
    let hi = 0.6;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (calcEv(mid) < targetEv) lo = mid;
      else hi = mid;
    }
    return ((lo + hi) / 2) * 100;
  }, [latestCf, latestInc, latestBs, report.marketCap]);

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Target className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <span>{isEn ? 'Bear / Base / Bull Scenario & Reverse-DCF' : 'Matriks Skenario Pesimis / Dasar / Optimis & Reverse-DCF'}</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isEn
              ? `Current P/E ≈ ${currentPe.toFixed(1)}x · Base EPS ${formatMoney(baseEps, report.currency)}`
              : `P/E saat ini ≈ ${currentPe.toFixed(1)}x · EPS Acuan ${formatMoney(baseEps, report.currency)}`}
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="px-3 py-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-right font-mono tabular-nums">
            <div className="font-sans text-[10px] text-indigo-700 dark:text-indigo-300">
              {isEn ? 'Market Implied FCF Growth' : 'Tumbuh FCF Tersirat (Reverse-DCF)'}
            </div>
            <div className="text-sm font-extrabold text-indigo-700 dark:text-indigo-300">
              {impliedGrowthPct >= 0 ? '+' : ''}{impliedGrowthPct.toFixed(1)}% / th
            </div>
          </div>
          <select
            value={horizonYears}
            onChange={(e) => setHorizonYears(Number(e.target.value))}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs"
            aria-label="Horizon proyeksi"
          >
            <option value={1}>1 {isEn ? 'Year' : 'Tahun'}</option>
            <option value={3}>3 {isEn ? 'Years' : 'Tahun'}</option>
            <option value={5}>5 {isEn ? 'Years' : 'Tahun'}</option>
          </select>
        </div>
      </div>

      {/* Price Range Bar */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-[10px] font-mono text-slate-500">
          <span>Min: {formatMoney(scenarios.minP, report.currency)}</span>
          <span className="font-bold text-slate-800 dark:text-slate-200">
            {isEn ? 'Current' : 'Harga Pasar'}: {formatMoney(report.currentPrice, report.currency)}
          </span>
          <span>Max: {formatMoney(scenarios.maxP, report.currency)}</span>
        </div>
        <div className="relative h-3 rounded-full bg-gradient-to-r from-rose-500/40 via-sky-500/40 to-emerald-500/50 border border-slate-200 dark:border-slate-800">
          <div
            className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-slate-950 dark:bg-white border-2 border-amber-400 shadow"
            style={{ left: `calc(${Math.min(97, Math.max(3, scenarios.marketPos))}% - 7px)` }}
            title={`Harga pasar: ${formatMoney(report.currentPrice, report.currency)}`}
          />
        </div>
      </div>

      {/* 3 Scenario Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        {scenarios.list.map((sc) => {
          const borderCls =
            sc.tone === 'rose'
              ? 'border-rose-500/35 bg-rose-500/5'
              : sc.tone === 'sky'
                ? 'border-sky-500/35 bg-sky-500/5'
                : 'border-emerald-500/35 bg-emerald-500/5';
          const textCls =
            sc.tone === 'rose'
              ? 'text-rose-600 dark:text-rose-400'
              : sc.tone === 'sky'
                ? 'text-sky-600 dark:text-sky-400'
                : 'text-emerald-600 dark:text-emerald-400';

          const setG = sc.key === 'bear' ? setBearGrowth : sc.key === 'base' ? setBaseGrowth : setBullGrowth;
          const setP = sc.key === 'bear' ? setBearPe : sc.key === 'base' ? setBasePe : setBullPe;

          return (
            <div key={sc.key} className={`rounded-xl border p-4 space-y-3 ${borderCls}`}>
              <div className="flex items-center justify-between">
                <span className={`font-bold text-sm ${textCls}`}>{sc.label}</span>
                <span className="font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {horizonYears}Y
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-500">{isEn ? 'EPS Growth %' : 'Tumbuh EPS %'}</span>
                  <input
                    type="number"
                    step={1}
                    value={sc.g}
                    onChange={(e) => setG(Number(e.target.value) || 0)}
                    className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-500">Exit P/E</span>
                  <input
                    type="number"
                    step={0.5}
                    value={sc.pe}
                    onChange={(e) => setP(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </label>
              </div>
              <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 font-mono tabular-nums space-y-0.5">
                <div className="text-[10px] font-sans text-slate-500">{isEn ? 'Target Price' : 'Estimasi Target Harga'}</div>
                <div className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                  {formatMoney(sc.targetPrice, report.currency)}
                </div>
                <div className={`text-xs font-semibold ${sc.totalReturnPct >= 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                  {sc.totalReturnPct >= 0 ? '+' : ''}{sc.totalReturnPct.toFixed(1)}% total ({sc.cagrPct >= 0 ? '+' : ''}{sc.cagrPct.toFixed(1)}% CAGR)
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

/**
 * Earnings Quality, Cash Conversion & Accruals Diagnostic Panel
 */
export const EarningsQualityPanel: React.FC<{
  report: CompanyFinancialReport;
  isEn: boolean;
}> = ({ report, isEn }) => {
  const analysis = useMemo(() => {
    const rows = report.incomeStatements.map((inc, idx) => {
      const cf = report.cashFlows[idx];
      const bs = report.balanceSheets[idx];
      const ocf = cf?.operatingCashFlow ?? 0;
      const fcf = cf?.freeCashFlow ?? 0;
      const capexProxy = Math.max(0, ocf - fcf);
      const rev = Math.max(1e-9, inc.revenue || 0);
      const assets = Math.max(1e-9, bs?.totalAssets || 0);

      const ocfToNi = inc.netIncome > 0 ? (ocf / inc.netIncome) * 100 : 0;
      const fcfMargin = (fcf / rev) * 100;
      const accrualsRatio = ((inc.netIncome - ocf) / assets) * 100;
      const capexIntensity = (capexProxy / rev) * 100;
      const netDebt = (bs?.totalDebt ?? 0) - (bs?.cashAndEquivalents ?? 0);
      const netDebtToOp = inc.operatingIncome > 0 ? netDebt / inc.operatingIncome : 0;

      return {
        period: inc.yearOrQuarter,
        ocfToNi,
        fcfMargin,
        accrualsRatio,
        capexIntensity,
        netDebtToOp,
      };
    });

    const latest = rows[0];
    let score = 0;
    if (latest) {
      if (latest.ocfToNi >= 100) score += 2;
      else if (latest.ocfToNi >= 75) score += 1;
      if (latest.fcfMargin >= 12) score += 2;
      else if (latest.fcfMargin >= 5) score += 1;
      if (latest.accrualsRatio <= 2) score += 2;
      else if (latest.accrualsRatio <= 5) score += 1;
      if (latest.netDebtToOp <= 1.5) score += 2;
      else if (latest.netDebtToOp <= 3.0) score += 1;
    }
    const grade = score >= 7 ? 'A' : score >= 5 ? 'B' : score >= 3 ? 'C' : 'D';
    const gradeCls =
      grade === 'A'
        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
        : grade === 'B'
          ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40'
          : grade === 'C'
            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40';
    return { rows, latest, score, grade, gradeCls };
  }, [report]);

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-500" />
            <span>{isEn ? 'Earnings Quality & Cash Conversion' : 'Kualitas Laba, Konversi Kas & Akrual'}</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Checks whether reported net income is backed by real operating & free cash flow.'
              : 'Memverifikasi apakah laba bersih akuntansi benar-benar didukung arus kas riil.'}
          </p>
        </div>
        <div className={`px-3 py-1.5 rounded-lg border font-mono text-xs font-bold ${analysis.gradeCls}`}>
          Grade {analysis.grade} ({analysis.score}/8)
        </div>
      </div>

      {analysis.latest && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="font-sans text-[10px] text-slate-500">OCF / Net Income</div>
            <div className={`text-base font-bold ${analysis.latest.ocfToNi >= 90 ? 'text-emerald-600' : 'text-amber-500'}`}>
              {analysis.latest.ocfToNi.toFixed(0)}%
            </div>
            <div className="font-sans text-[10px] text-slate-400">{isEn ? 'Ideal ≥ 100%' : 'Ideal ≥ 100%'}</div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="font-sans text-[10px] text-slate-500">FCF Margin</div>
            <div className={`text-base font-bold ${analysis.latest.fcfMargin >= 10 ? 'text-emerald-600' : 'text-slate-800 dark:text-slate-200'}`}>
              {analysis.latest.fcfMargin.toFixed(1)}%
            </div>
            <div className="font-sans text-[10px] text-slate-400">{isEn ? 'Cash left per revenue' : 'Kas bebas / pendapatan'}</div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="font-sans text-[10px] text-slate-500">Accruals Ratio</div>
            <div className={`text-base font-bold ${analysis.latest.accrualsRatio <= 2 ? 'text-emerald-600' : 'text-rose-500'}`}>
              {analysis.latest.accrualsRatio.toFixed(2)}%
            </div>
            <div className="font-sans text-[10px] text-slate-400">{isEn ? 'Lower = cleaner' : 'Makin rendah makin bersih'}</div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="font-sans text-[10px] text-slate-500">CapEx Intensity</div>
            <div className="text-base font-bold text-slate-900 dark:text-slate-100">
              {analysis.latest.capexIntensity.toFixed(1)}%
            </div>
            <div className="font-sans text-[10px] text-slate-400">CapEx / Revenue</div>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
        <table className="w-full text-xs font-mono tabular-nums text-left">
          <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th className="py-2 px-3 font-sans font-semibold">{isEn ? 'Period' : 'Periode'}</th>
              <th className="py-2 px-3 text-right">OCF / NI %</th>
              <th className="py-2 px-3 text-right">FCF Margin</th>
              <th className="py-2 px-3 text-right">Accruals %</th>
              <th className="py-2 px-3 text-right">CapEx % Rev</th>
              <th className="py-2 px-3 text-right">Net Debt / EBIT</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {analysis.rows.map((r) => (
              <tr key={r.period} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                <td className="py-2 px-3 font-sans font-semibold text-slate-900 dark:text-slate-100">{r.period}</td>
                <td className={`py-2 px-3 text-right font-semibold ${r.ocfToNi >= 90 ? 'text-emerald-600' : 'text-amber-500'}`}>
                  {r.ocfToNi > 0 ? `${r.ocfToNi.toFixed(0)}%` : '—'}
                </td>
                <td className="py-2 px-3 text-right">{r.fcfMargin.toFixed(1)}%</td>
                <td className={`py-2 px-3 text-right ${r.accrualsRatio <= 2 ? 'text-emerald-600' : 'text-rose-500'}`}>
                  {r.accrualsRatio.toFixed(2)}%
                </td>
                <td className="py-2 px-3 text-right">{r.capexIntensity.toFixed(1)}%</td>
                <td className="py-2 px-3 text-right">{r.netDebtToOp.toFixed(2)}x</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

/**
 * Visual Multi-Period Margin & Profitability Comparison Bars
 */
export const MarginEfficiencyChartPanel: React.FC<{
  report: CompanyFinancialReport;
  isEn: boolean;
}> = ({ report, isEn }) => {
  const series = useMemo(() => {
    return [...report.incomeStatements].reverse().map((inc, idx, arr) => {
      const origIdx = arr.length - 1 - idx;
      const bs = report.balanceSheets[origIdx];
      const rev = Math.max(1e-9, inc.revenue || 0);
      const eq = Math.max(1e-9, bs?.totalEquity || 0);
      return {
        period: inc.yearOrQuarter,
        gross: Math.max(-20, Math.min(100, (inc.grossProfit / rev) * 100)),
        op: Math.max(-20, Math.min(100, (inc.operatingIncome / rev) * 100)),
        net: Math.max(-20, Math.min(100, (inc.netIncome / rev) * 100)),
        roe: bs && bs.totalEquity > 0 ? Math.max(-20, Math.min(100, (inc.netIncome / eq) * 100)) : 0,
      };
    });
  }, [report]);

  const maxPct = Math.max(25, ...series.flatMap((s) => [Math.abs(s.gross), Math.abs(s.op), Math.abs(s.net), Math.abs(s.roe)]));

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-indigo-500" />
            <span>{isEn ? 'Multi-Period Margin & ROE Progression' : 'Tren Visual Margin Laba & ROE Multi-Periode'}</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isEn ? 'Gross, Operating, Net Margin and ROE side-by-side.' : 'Perbandingan Gross, Operating, Net Margin & ROE tiap periode.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-[10px] text-slate-500">
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-indigo-500" />Gross %</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-sky-500" />Op. %</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />Net %</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-amber-500" />ROE %</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {series.map((pt) => (
          <div key={pt.period} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-2">
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100 font-mono">{pt.period}</div>
            {[
              { label: 'Gross', val: pt.gross, cls: 'bg-indigo-500' },
              { label: 'Oper.', val: pt.op, cls: 'bg-sky-500' },
              { label: 'Net', val: pt.net, cls: 'bg-emerald-500' },
              { label: 'ROE', val: pt.roe, cls: 'bg-amber-500' },
            ].map((bar) => (
              <div key={bar.label} className="space-y-0.5 text-[10px] font-mono">
                <div className="flex justify-between">
                  <span className="text-slate-500">{bar.label}</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{bar.val.toFixed(1)}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${bar.val < 0 ? 'bg-rose-500' : bar.cls}`}
                    style={{ width: `${Math.min(100, Math.max(2, (Math.abs(bar.val) / maxPct) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
};

