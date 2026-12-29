import type { MacroComparisonRow, MacroCountrySnapshot } from '../types/macro';

export type EconomicRegime = 'goldilocks' | 'reflation' | 'stagflation' | 'slowdown';
export type MacroAiPersona = 'investor' | 'business' | 'family' | 'economist';
export type RiskProfile = 'conservative' | 'moderate' | 'aggressive';

export interface MacroComputedAnalytics {
  realRatePct: number;
  realBond10yPct: number;
  termSpreadPct: number; // 10Y Bond - Policy Rate
  isCurveInverted: boolean;
  inflationGapPct: number;
  miseryIndex: number; // Inflation + Unemployment
  taylorRuleRatePct: number;
  taylorGapBps: number; // Policy - Taylor Rule in bps (+ = tighter than rule)
  macroHealthScore: number; // 0-100 composite
  macroHealthGrade: 'A' | 'B+' | 'B' | 'C+' | 'C' | 'D';
  regime: EconomicRegime;
  regimeLabelId: string;
  regimeLabelEn: string;
  regimeSummaryId: string;
  regimeSummaryEn: string;
  demographicMomentumScore: number; // 0-100
  agingPressureLabelId: string;
  agingPressureLabelEn: string;
  estimatedDividendYearsLeft: number; // 0 if already aged
  carryVsUs10yBps: number;
  fiscalRiskScore: number; // 0-100 (higher = riskier)
}

export interface DemographicProjectionPoint {
  year: number;
  populationM: number;
  workingAgePct: number;
  elderlyPct: number;
  youthPct: number;
  dependencyRatio: number;
}

export interface MacroCalendarItem {
  id: string;
  eventId: string;
  eventEn: string;
  institution: string;
  cadenceId: string;
  cadenceEn: string;
  impact: 'High' | 'Medium';
  watchMetricId: string;
  watchMetricEn: string;
  hawkishCueId: string;
  hawkishCueEn: string;
}

export interface PortfolioAllocationSlice {
  id: 'cash' | 'bonds' | 'equities' | 'gold' | 'fx';
  labelId: string;
  labelEn: string;
  weightPct: number;
  expectedNominalPct: number;
  color: string;
  rationaleId: string;
  rationaleEn: string;
}

export function classifyRegime(gdpGrowthPct: number, inflationPct: number, inflationTargetPct = 2.5): EconomicRegime {
  const highGrowth = gdpGrowthPct >= 2.2;
  const highInf = inflationPct > inflationTargetPct + 0.5 || inflationPct >= 3.2;
  if (highGrowth && !highInf) return 'goldilocks';
  if (highGrowth && highInf) return 'reflation';
  if (!highGrowth && highInf) return 'stagflation';
  return 'slowdown';
}

export function getRegimeMeta(regime: EconomicRegime) {
  switch (regime) {
    case 'goldilocks':
      return {
        labelId: 'Goldilocks (Ekspansi Sehat)',
        labelEn: 'Goldilocks (Healthy Expansion)',
        summaryId: 'Pertumbuhan solid dengan inflasi terkendali — kondusif bagi saham bertumbuh dan obligasi berdurasi menengah.',
        summaryEn: 'Solid growth alongside contained inflation — supportive for quality equities and intermediate bonds.',
        color: '#10b981',
      };
    case 'reflation':
      return {
        labelId: 'Reflasi / Ekspansi Panas',
        labelEn: 'Reflation / Overheating',
        summaryId: 'Pertumbuhan kuat disertai tekanan harga tinggi — aset riil, komoditas, dan kas berbunga tinggi cenderung unggul.',
        summaryEn: 'Strong growth paired with elevated inflation — real assets, commodities, and floating yield tend to outperform.',
        color: '#f59e0b',
      };
    case 'stagflation':
      return {
        labelId: 'Stagflasi (Tekanan Tinggi)',
        labelEn: 'Stagflation (High Pressure)',
        summaryId: 'Pertumbuhan melambat sementara inflasi bertahan tinggi — prioritaskan proteksi daya beli, emas, dan likuiditas.',
        summaryEn: 'Slowing growth with sticky inflation — prioritize purchasing-power protection, gold, and liquidity buffers.',
        color: '#f43f5e',
      };
    case 'slowdown':
      return {
        labelId: 'Disinflasi / Perlambatan',
        labelEn: 'Disinflation / Slowdown',
        summaryId: 'Tekanan inflasi mereda namun aktivitas melambat — obligasi pemerintah jangka panjang dan defensif biasanya diuntungkan.',
        summaryEn: 'Easing inflation with cooler activity — sovereign duration and defensive quality stocks typically benefit.',
        color: '#0ea5e9',
      };
  }
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function computeMacroAnalytics(snapshot: MacroCountrySnapshot, us10yBenchmark = 4.35): MacroComputedAnalytics {
  const m = snapshot.metrics;
  const d = snapshot.demographics;

  const realRatePct = Number((m.policyRatePct - m.inflationPct).toFixed(2));
  const realBond10yPct = Number((m.bond10yPct - m.inflationPct).toFixed(2));
  const termSpreadPct = Number((m.bond10yPct - m.policyRatePct).toFixed(2));
  const isCurveInverted = termSpreadPct < -0.05;
  const inflationGapPct = Number((m.inflationPct - m.inflationTargetPct).toFixed(2));
  const miseryIndex = Number((m.inflationPct + m.unemploymentPct).toFixed(2));

  // Simplified Taylor Rule: r* (1.5% EM / 0.75% DM proxy via gdpPerCapita) + π + 0.5*(π − π*) + 0.5*(g − g*)
  const rStar = m.gdpPerCapitaUsd < 20000 ? 2.0 : 1.0;
  const potentialGrowth = m.gdpPerCapitaUsd < 20000 ? 4.2 : 1.8;
  const outputGapProxy = m.gdpGrowthPct - potentialGrowth;
  const taylorRuleRatePct = Number(
    clamp(rStar + m.inflationPct + 0.5 * (m.inflationPct - m.inflationTargetPct) + 0.5 * outputGapProxy, 0, 22).toFixed(2),
  );
  const taylorGapBps = Math.round((m.policyRatePct - taylorRuleRatePct) * 100);

  // Composite Macro Health Score (0-100)
  const growthScore = clamp((m.gdpGrowthPct + 1) * 13, 0, 100);
  const inflationScore = clamp(100 - Math.abs(inflationGapPct) * 22, 0, 100);
  const laborScore = clamp(100 - Math.max(0, m.unemploymentPct - 2) * 9, 0, 100);
  const fiscalScore = clamp(100 - Math.max(0, m.debtToGdpPct - 30) * 0.55 - Math.max(0, -m.fiscalBalancePct - 2) * 6, 0, 100);
  const externalScore = clamp(65 + m.currentAccountPctGdp * 7, 10, 100);
  const demoScore = clamp((d.workingAgePct - 50) * 4.2 - Math.max(0, d.medianAge - 38) * 1.4, 15, 100);

  const macroHealthScore = Math.round(
    growthScore * 0.24 +
      inflationScore * 0.22 +
      laborScore * 0.16 +
      fiscalScore * 0.16 +
      externalScore * 0.1 +
      demoScore * 0.12,
  );
  const macroHealthGrade: MacroComputedAnalytics['macroHealthGrade'] =
    macroHealthScore >= 78
      ? 'A'
      : macroHealthScore >= 70
      ? 'B+'
      : macroHealthScore >= 62
      ? 'B'
      : macroHealthScore >= 54
      ? 'C+'
      : macroHealthScore >= 46
      ? 'C'
      : 'D';

  const regime = classifyRegime(m.gdpGrowthPct, m.inflationPct, m.inflationTargetPct);
  const rMeta = getRegimeMeta(regime);

  const demographicMomentumScore = Math.round(
    clamp(d.workingAgePct * 1.15 + Math.max(0, d.populationGrowthPct) * 14 - Math.max(0, d.elderlyPct - 10) * 2.1, 12, 98),
  );
  const estimatedDividendYearsLeft =
    d.medianAge >= 42 || d.elderlyPct >= 20
      ? 0
      : Math.max(2, Math.round((41 - d.medianAge) * 1.8));
  const agingPressureLabelId =
    d.elderlyPct >= 20
      ? 'Tekanan Penuaan Tinggi'
      : d.elderlyPct >= 14
      ? 'Transisi Menua'
      : d.elderlyPct >= 9
      ? 'Penuaan Terkendali'
      : 'Bonus Demografi Muda';
  const agingPressureLabelEn =
    d.elderlyPct >= 20
      ? 'High Aging Pressure'
      : d.elderlyPct >= 14
      ? 'Aging Transition'
      : d.elderlyPct >= 9
      ? 'Moderate Aging'
      : 'Young Dividend Phase';

  const carryVsUs10yBps = Math.round((m.bond10yPct - us10yBenchmark) * 100);
  const fiscalRiskScore = Math.round(clamp(m.debtToGdpPct * 0.48 + Math.max(0, -m.fiscalBalancePct) * 7.2, 8, 98));

  return {
    realRatePct,
    realBond10yPct,
    termSpreadPct,
    isCurveInverted,
    inflationGapPct,
    miseryIndex,
    taylorRuleRatePct,
    taylorGapBps,
    macroHealthScore,
    macroHealthGrade,
    regime,
    regimeLabelId: rMeta.labelId,
    regimeLabelEn: rMeta.labelEn,
    regimeSummaryId: rMeta.summaryId,
    regimeSummaryEn: rMeta.summaryEn,
    demographicMomentumScore,
    agingPressureLabelId,
    agingPressureLabelEn,
    estimatedDividendYearsLeft,
    carryVsUs10yBps,
    fiscalRiskScore,
  };
}

export function buildDemographicProjection(snapshot: MacroCountrySnapshot): DemographicProjectionPoint[] {
  const d = snapshot.demographics;
  const years = [2025, 2030, 2035, 2040, 2045, 2050];
  const basePopM = d.populationTotal / 1e6;
  // Smooth cohort drift calibrated from fertility rate vs replacement (2.1)
  const fertGap = d.fertilityRate - 2.1;

  return years.map((year, idx) => {
    const step = idx; // 5-year intervals
    const annualGrowthShift = d.populationGrowthPct - step * 0.08 * (fertGap < 0 ? 1.25 : 0.7);
    const cumFactor = Math.pow(1 + clamp(annualGrowthShift / 100, -0.018, 0.025), step * 5);
    const popM = Number((basePopM * cumFactor).toFixed(1));

    const elderlyDelta = step * clamp((2.3 - d.fertilityRate) * 1.9 + 0.9, 0.6, 3.2);
    const youthDelta = step * clamp(fertGap * 1.15 - 0.5, -2.4, 0.6);

    const elderlyPct = Number(clamp(d.elderlyPct + elderlyDelta, 4, 42).toFixed(1));
    const youthPct = Number(clamp(d.youthPct + youthDelta, 7, 38).toFixed(1));
    const workingAgePct = Number(clamp(100 - elderlyPct - youthPct, 45, 74).toFixed(1));
    const dependencyRatio = Number((((youthPct + elderlyPct) / Math.max(1, workingAgePct)) * 100).toFixed(1));

    return {
      year,
      populationM: popM,
      workingAgePct,
      elderlyPct,
      youthPct,
      dependencyRatio,
    };
  });
}

export function getMacroCalendar(snapshot: MacroCountrySnapshot): MacroCalendarItem[] {
  const cb = snapshot.metrics.centralBank;
  const rateLbl = snapshot.metrics.policyRateLabel;
  const map: Record<string, { cpi: string; gdp: string; fxNoteId: string; fxNoteEn: string }> = {
    ID: {
      cpi: 'BPS (Badan Pusat Statistik)',
      gdp: 'BPS Triwulanan',
      fxNoteId: 'Pantau intervensi DNDF BI & arah arus asing SBN saat USD/IDR bergejolak.',
      fxNoteEn: 'Watch BI DNDF operations and foreign SBN inflows on USD/IDR swings.',
    },
    US: {
      cpi: 'Bureau of Labor Statistics (BLS)',
      gdp: 'Bureau of Economic Analysis (BEA)',
      fxNoteId: 'Rilis Dot Plot & NFP menggerakkan DXY, emas, dan likuiditas global.',
      fxNoteEn: 'FOMC Dot Plot & Non-Farm Payrolls drive DXY, gold, and global liquidity.',
    },
    JP: {
      cpi: 'Statistics Bureau of Japan',
      gdp: 'Cabinet Office of Japan',
      fxNoteId: 'Normalisasi suku bunga BoJ memengaruhi unwind carry trade yen global.',
      fxNoteEn: 'BoJ rate normalization affects global yen carry-trade positioning.',
    },
    CN: {
      cpi: 'National Bureau of Statistics (NBS)',
      gdp: 'NBS Quarterly Release',
      fxNoteId: 'Perhatikan paket stimulus fiskal, TSF (Total Social Financing), dan kredit properti.',
      fxNoteEn: 'Track fiscal stimulus rollouts, Total Social Financing, and property credit.',
    },
    SG: {
      cpi: 'MAS & SingStat',
      gdp: 'MTI Singapore',
      fxNoteId: 'MAS mengelola kebijakan melalui pita nilai tukar S$NEER, bukan suku bunga langsung.',
      fxNoteEn: 'MAS steers policy via the S$NEER FX band rather than a benchmark interest rate.',
    },
    DE: {
      cpi: 'Destatis & Eurostat',
      gdp: 'Destatis',
      fxNoteId: 'Data PMI manufaktur dan energi Jerman jadi barometer utama kawasan Euro.',
      fxNoteEn: 'German manufacturing PMI and energy costs set the tone for the Eurozone.',
    },
    GB: {
      cpi: 'Office for National Statistics (ONS)',
      gdp: 'ONS UK',
      fxNoteId: 'Inflasi jasa & pertumbuhan upah Inggris menentukan kecepatan pemangkasan BoE.',
      fxNoteEn: 'UK services inflation and wage growth dictate the BoE easing pace.',
    },
  };
  const info = map[snapshot.code] || {
    cpi: `${snapshot.nameEn} Statistical Office`,
    gdp: `${snapshot.nameEn} National Accounts`,
    fxNoteId: `Perhatikan selisih imbal hasil obligasi 10Y terhadap US Treasury untuk arah ${snapshot.currencyCode}.`,
    fxNoteEn: `Monitor 10Y yield spreads vs US Treasuries for ${snapshot.currencyCode} directional cues.`,
  };

  return [
    {
      id: 'cb',
      eventId: `Keputusan Suku Bunga (${rateLbl})`,
      eventEn: `Policy Rate Decision (${rateLbl})`,
      institution: cb,
      cadenceId: '8–12x per tahun',
      cadenceEn: '8–12x per year',
      impact: 'High',
      watchMetricId: 'Nada pernyataan & proyeksi suku bunga terminal',
      watchMetricEn: 'Statement tone & terminal rate guidance',
      hawkishCueId: 'Hawkish menopang mata uang, namun menekan valuasi saham & obligasi durasi panjang.',
      hawkishCueEn: 'Hawkish surprise supports FX but pressures equities and long-duration bonds.',
    },
    {
      id: 'cpi',
      eventId: 'Rilis Inflasi IHK / CPI & Inflasi Inti',
      eventEn: 'CPI Headline & Core Inflation Release',
      institution: info.cpi,
      cadenceId: 'Bulanan',
      cadenceEn: 'Monthly',
      impact: 'High',
      watchMetricId: `Target saat ini: ${snapshot.metrics.inflationTargetPct.toFixed(1)}% YoY`,
      watchMetricEn: `Current target: ${snapshot.metrics.inflationTargetPct.toFixed(1)}% YoY`,
      hawkishCueId: 'Kejutan di atas konsensus berisiko menunda pelonggaran suku bunga.',
      hawkishCueEn: 'Above-consensus print risks delaying monetary easing cycles.',
    },
    {
      id: 'm2',
      eventId: 'Statistik Uang Beredar (M2) & Kredit',
      eventEn: 'M2 Money Supply & Credit Growth',
      institution: cb,
      cadenceId: 'Bulanan',
      cadenceEn: 'Monthly',
      impact: 'Medium',
      watchMetricId: `Tren saat ini: ${snapshot.metrics.m2GrowthYoyPct > 0 ? '+' : ''}${snapshot.metrics.m2GrowthYoyPct.toFixed(1)}% YoY`,
      watchMetricEn: `Current pace: ${snapshot.metrics.m2GrowthYoyPct > 0 ? '+' : ''}${snapshot.metrics.m2GrowthYoyPct.toFixed(1)}% YoY`,
      hawkishCueId: 'Percepatan M2 sering mendahului penguatan aset berisiko 3–9 bulan ke depan.',
      hawkishCueEn: 'Accelerating M2 often leads risk-asset momentum by 3–9 months.',
    },
    {
      id: 'gdp',
      eventId: 'Pertumbuhan PDB & Pasar Tenaga Kerja',
      eventEn: 'GDP Growth & Labor Report',
      institution: info.gdp,
      cadenceId: 'Kuartalan',
      cadenceEn: 'Quarterly',
      impact: 'High',
      watchMetricId: `PDB ${snapshot.metrics.gdpGrowthPct.toFixed(2)}% · Pengangguran ${snapshot.metrics.unemploymentPct.toFixed(1)}%`,
      watchMetricEn: `GDP ${snapshot.metrics.gdpGrowthPct.toFixed(2)}% · Unemp. ${snapshot.metrics.unemploymentPct.toFixed(1)}%`,
      hawkishCueId: info.fxNoteId,
      hawkishCueEn: info.fxNoteEn,
    },
  ];
}

export function computePortfolioAllocation(
  snapshot: MacroCountrySnapshot,
  riskProfile: RiskProfile,
): PortfolioAllocationSlice[] {
  const m = snapshot.metrics;
  const a = computeMacroAnalytics(snapshot);

  // Base weights by risk profile
  let cash = riskProfile === 'conservative' ? 28 : riskProfile === 'moderate' ? 16 : 8;
  let bonds = riskProfile === 'conservative' ? 40 : riskProfile === 'moderate' ? 28 : 14;
  let equities = riskProfile === 'conservative' ? 14 : riskProfile === 'moderate' ? 36 : 56;
  let gold = riskProfile === 'conservative' ? 10 : riskProfile === 'moderate' ? 12 : 12;
  let fx = riskProfile === 'conservative' ? 8 : riskProfile === 'moderate' ? 8 : 10;

  // Macro tilts
  if (a.realRatePct >= 2.5) {
    bonds += 6;
    cash += 2;
    gold -= 3;
    equities -= 5;
  } else if (a.realRatePct <= 0.2) {
    gold += 7;
    equities += 3;
    bonds -= 6;
    cash -= 4;
  }

  if (m.m2GrowthYoyPct >= 7) {
    equities += 5;
    gold += 3;
    cash -= 8;
  } else if (m.m2GrowthYoyPct < 2) {
    cash += 6;
    bonds += 2;
    equities -= 8;
  }

  if (a.fiscalRiskScore >= 65 || m.currentAccountPctGdp < -2) {
    fx += snapshot.code === 'US' ? 0 : 6;
    gold += 2;
    bonds -= snapshot.code === 'US' ? 2 : 8;
  }

  if (snapshot.code === 'US') {
    equities += fx;
    fx = 0;
  }

  // Clamp and normalize to 100
  const raw = [
    Math.max(4, cash),
    Math.max(5, bonds),
    Math.max(8, equities),
    Math.max(5, gold),
    snapshot.code === 'US' ? 0 : Math.max(4, fx),
  ];
  const sum = raw.reduce((acc, x) => acc + x, 0);
  const pcts = raw.map((x) => Math.round((x / sum) * 100));
  const diff = 100 - pcts.reduce((acc, x) => acc + x, 0);
  pcts[2] = Math.max(0, pcts[2] + diff);

  const slices: PortfolioAllocationSlice[] = [
    {
      id: 'cash',
      labelId: 'Kas & Pasar Uang',
      labelEn: 'Cash & Money Market',
      weightPct: pcts[0],
      expectedNominalPct: Number(Math.max(0.5, m.policyRatePct - 0.35).toFixed(2)),
      color: '#64748b',
      rationaleId:
        a.realRatePct > 1
          ? 'Imbal hasil kas riil positif melindungi likuiditas darurat.'
          : 'Jaga porsi minimal agar tidak tergerus inflasi.',
      rationaleEn:
        a.realRatePct > 1
          ? 'Positive real cash yields cushion dry powder.'
          : 'Keep buffer lean to limit inflation drag.',
    },
    {
      id: 'bonds',
      labelId: 'Obligasi Negara 10Y',
      labelEn: '10Y Sovereign Bonds',
      weightPct: pcts[1],
      expectedNominalPct: Number(m.bond10yPct.toFixed(2)),
      color: '#0ea5e9',
      rationaleId:
        a.realBond10yPct >= 2.0
          ? `Real yield obligasi +${a.realBond10yPct.toFixed(1)}% sangat kompetitif.`
          : 'Durasi menengah untuk diversifikasi volatilitas.',
      rationaleEn:
        a.realBond10yPct >= 2.0
          ? `Real 10Y yield of +${a.realBond10yPct.toFixed(1)}% is compelling.`
          : 'Intermediate duration dampens portfolio swings.',
    },
    {
      id: 'equities',
      labelId: 'Saham / Ekuitas',
      labelEn: 'Equities / Growth',
      weightPct: pcts[2],
      expectedNominalPct: Number(clamp(m.gdpGrowthPct + m.inflationPct + 3.2, 4.5, 16).toFixed(2)),
      color: '#10b981',
      rationaleId:
        snapshot.demographics.workingAgePct >= 65
          ? 'Didukung bonus demografi dan pertumbuhan konsumsi domestik.'
          : 'Fokus kualitas laba & emiten berdaya saing ekspor.',
      rationaleEn:
        snapshot.demographics.workingAgePct >= 65
          ? 'Backed by strong working-age consumption tailwinds.'
          : 'Tilt toward quality earnings and global exporters.',
    },
    {
      id: 'gold',
      labelId: 'Emas & Komoditas',
      labelEn: 'Gold & Real Assets',
      weightPct: pcts[3],
      expectedNominalPct: Number(clamp(m.inflationPct + 2.8, 3.0, 10.5).toFixed(2)),
      color: '#f59e0b',
      rationaleId: 'Lindung nilai struktural terhadap ekspansi M2 dan risiko geopolitik.',
      rationaleEn: 'Structural hedge against M2 dilution and geopolitical shocks.',
    },
  ];

  if (snapshot.code !== 'US' && pcts[4] > 0) {
    slices.push({
      id: 'fx',
      labelId: 'Lindung Nilai USD',
      labelEn: 'USD / FX Hedge',
      weightPct: pcts[4],
      expectedNominalPct: Number((4.25 + (a.inflationGapPct > 0.5 ? 1.0 : 0.0)).toFixed(2)),
      color: '#8b5cf6',
      rationaleId: `Mitigasi risiko pelemahan ${snapshot.currencyCode} saat likuiditas global ketat.`,
      rationaleEn: `Cushions ${snapshot.currencyCode} depreciation during global tightening.`,
    });
  }

  return slices;
}

export function triggerTextDownload(filename: string, content: string, mime = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildCountryCsv(snapshot: MacroCountrySnapshot): string {
  const m = snapshot.metrics;
  const d = snapshot.demographics;
  const a = computeMacroAnalytics(snapshot);
  const lines = [
    'Section,Metric,Value',
    `Profile,Country,${snapshot.nameEn} (${snapshot.code})`,
    `Profile,Currency,${snapshot.currencyCode}`,
    `Profile,Central Bank,${m.centralBank}`,
    `Profile,Data Year,${snapshot.dataYear}`,
    `Macro,Policy Rate (%),${m.policyRatePct}`,
    `Macro,Inflation YoY (%),${m.inflationPct}`,
    `Macro,Core Inflation (%),${m.coreInflationPct}`,
    `Macro,CPI Index (${m.cpiBaseYear}),${m.cpiIndex}`,
    `Macro,Real Rate (%),${a.realRatePct}`,
    `Macro,Taylor Rule Implied (%),${a.taylorRuleRatePct}`,
    `Macro,M2 Money Supply (USD B),${m.m2SupplyUsdB}`,
    `Macro,M2 Growth YoY (%),${m.m2GrowthYoyPct}`,
    `Macro,M2 to GDP (%),${m.m2ToGdpPct}`,
    `Macro,10Y Bond Yield (%),${m.bond10yPct}`,
    `Macro,Term Spread 10Y-Policy (%),${a.termSpreadPct}`,
    `Macro,GDP Nominal (USD B),${m.gdpUsdB}`,
    `Macro,GDP Growth YoY (%),${m.gdpGrowthPct}`,
    `Macro,GDP per Capita (USD),${m.gdpPerCapitaUsd}`,
    `Macro,Unemployment (%),${m.unemploymentPct}`,
    `Macro,Misery Index,${a.miseryIndex}`,
    `Macro,Debt to GDP (%),${m.debtToGdpPct}`,
    `Macro,Fiscal Balance (%),${m.fiscalBalancePct}`,
    `Macro,Current Account (%),${m.currentAccountPctGdp}`,
    `Macro,Health Score (0-100),${a.macroHealthScore}`,
    `Demographics,Population Total,${d.populationTotal}`,
    `Demographics,Population Growth (%),${d.populationGrowthPct}`,
    `Demographics,Median Age,${d.medianAge}`,
    `Demographics,Fertility Rate,${d.fertilityRate}`,
    `Demographics,Life Expectancy,${d.lifeExpectancy}`,
    `Demographics,Urbanization (%),${d.urbanizationPct}`,
    `Demographics,Working Age 15-64 (%),${d.workingAgePct}`,
    `Demographics,Dependency Ratio,${d.dependencyRatio}`,
    `Demographics,Gini Index,${d.giniIndex}`,
    '',
    'Year,PolicyRatePct,InflationPct,CpiIndex,M2GrowthPct,GdpGrowthPct,UnemploymentPct',
    ...snapshot.history.map(
      (h) => `${h.year},${h.policyRatePct},${h.inflationPct},${h.cpiIndex},${h.m2GrowthPct},${h.gdpGrowthPct},${h.unemploymentPct}`,
    ),
  ];
  return lines.join('\n');
}

export function buildComparisonCsv(rows: MacroComparisonRow[]): string {
  const header = 'Code,Country,Currency,PolicyRatePct,InflationPct,RealRatePct,M2GrowthYoyPct,GdpGrowthPct,UnemploymentPct,Bond10yPct,DebtToGdpPct,MedianAge,PopulationTotal,Stance';
  const body = rows.map(
    (r) =>
      `${r.code},"${r.nameEn}",${r.currencyCode},${r.policyRatePct},${r.inflationPct},${r.realRatePct},${r.m2GrowthYoyPct},${r.gdpGrowthPct},${r.unemploymentPct},${r.bond10yPct},${r.debtToGdpPct},${r.medianAge},${r.populationTotal},${r.policyStance}`,
  );
  return [header, ...body].join('\n');
}

export function buildExecutiveBrief(snapshot: MacroCountrySnapshot, isEn: boolean): string {
  const m = snapshot.metrics;
  const d = snapshot.demographics;
  const a = computeMacroAnalytics(snapshot);
  if (isEn) {
    return [
      `${snapshot.flag} ${snapshot.nameEn} Macro & Demographic Brief (${snapshot.dataYear})`,
      `Regime: ${a.regimeLabelEn} | Health Score: ${a.macroHealthScore}/100 (${a.macroHealthGrade})`,
      `Monetary: ${m.policyRateLabel} ${m.policyRatePct.toFixed(2)}% | Inflation ${m.inflationPct.toFixed(2)}% (CPI ${m.cpiIndex}) | Real Rate ${a.realRatePct >= 0 ? '+' : ''}${a.realRatePct.toFixed(2)}%`,
      `Liquidity & Curve: M2 $${m.m2SupplyUsdB}B (${m.m2GrowthYoyPct >= 0 ? '+' : ''}${m.m2GrowthYoyPct.toFixed(2)}% YoY) | 10Y Bond ${m.bond10yPct.toFixed(2)}% (Spread ${a.termSpreadPct >= 0 ? '+' : ''}${a.termSpreadPct.toFixed(2)}%)`,
      `Growth & Risk: GDP ${m.gdpGrowthPct >= 0 ? '+' : ''}${m.gdpGrowthPct.toFixed(2)}% | Unemp ${m.unemploymentPct.toFixed(2)}% | Misery ${a.miseryIndex.toFixed(1)} | Debt/GDP ${m.debtToGdpPct.toFixed(1)}%`,
      `Demographics: Pop ${(d.populationTotal / 1e6).toFixed(1)}M | Median Age ${d.medianAge} | Working Age ${d.workingAgePct}% (${d.dividendPhaseEn})`,
      `Source: ${snapshot.sourceNote}`,
    ].join('\n');
  }
  return [
    `${snapshot.flag} Ringkasan Makro & Demografi ${snapshot.nameId} (${snapshot.dataYear})`,
    `Rezim: ${a.regimeLabelId} | Skor Kesehatan: ${a.macroHealthScore}/100 (${a.macroHealthGrade})`,
    `Moneter: ${m.policyRateLabel} ${m.policyRatePct.toFixed(2)}% | Inflasi ${m.inflationPct.toFixed(2)}% (CPI ${m.cpiIndex}) | Real Rate ${a.realRatePct >= 0 ? '+' : ''}${a.realRatePct.toFixed(2)}%`,
    `Likuiditas & Kurva: M2 $${m.m2SupplyUsdB}B (${m.m2GrowthYoyPct >= 0 ? '+' : ''}${m.m2GrowthYoyPct.toFixed(2)}% YoY) | Obligasi 10Y ${m.bond10yPct.toFixed(2)}% (Spread ${a.termSpreadPct >= 0 ? '+' : ''}${a.termSpreadPct.toFixed(2)}%)`,
    `Pertumbuhan & Risiko: PDB ${m.gdpGrowthPct >= 0 ? '+' : ''}${m.gdpGrowthPct.toFixed(2)}% | Pengangguran ${m.unemploymentPct.toFixed(2)}% | Misery ${a.miseryIndex.toFixed(1)} | Utang/PDB ${m.debtToGdpPct.toFixed(1)}%`,
    `Demografi: Pop ${(d.populationTotal / 1e6).toFixed(1)} jt | Usia Median ${d.medianAge} th | Produktif ${d.workingAgePct}% (${d.dividendPhaseId})`,
    `Sumber: ${snapshot.sourceNote}`,
  ].join('\n');
}
