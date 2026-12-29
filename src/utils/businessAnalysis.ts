export type BusinessSectorId =
  | 'fnb'
  | 'retail'
  | 'services'
  | 'digital'
  | 'manufacturing'
  | 'general';

export type BusinessCurrency = 'IDR' | 'USD';

export type AnalysisVerdict =
  | 'untung_sehat'
  | 'untung_tipis'
  | 'impas'
  | 'rugi_operasional'
  | 'rugi_kritis';

export type FindingSeverity = 'kritis' | 'perlu_perhatian' | 'sehat';

export interface BusinessAnalysisInput {
  businessName: string;
  sector: BusinessSectorId;
  periodLabel: string;
  currency: BusinessCurrency;
  employeesCount: number;

  // Revenue
  monthlyRevenue: number;
  otherIncome: number;
  returnsAndDiscounts: number;
  transactionsPerMonth: number;
  repeatCustomerRatePct: number;

  // Variable costs (HPP & direct sales cost)
  cogs: number;
  variableMarketing: number;
  packagingAndDelivery: number;

  // Fixed operating costs (OPEX)
  payroll: number;
  rentAndUtilities: number;
  fixedMarketing: number;
  adminAndOther: number;

  // Capital, cash & obligations
  cashOnHand: number;
  initialInvestment: number;
  monthlyDebtPayment: number;
  totalDebt: number;
  receivables: number;
  payables: number;
  inventoryValue: number;
}

export interface SectorBenchmark {
  id: BusinessSectorId;
  label: string;
  description: string;
  grossMarginTargetPct: number;
  netMarginHealthyPct: number;
  maxVariableCostPct: number;
  maxPayrollPct: number;
  maxRentPct: number;
  maxMarketingPct: number;
  maxDiscountPct: number;
  maxFixedCostPct: number;
}

export interface BusinessMetrics {
  grossRevenue: number;
  netRevenue: number;
  totalVariableCost: number;
  totalFixedCost: number;
  totalMarketingCost: number;
  totalOperatingExpense: number;

  grossProfit: number;
  grossMarginPct: number;

  operatingProfit: number; // EBIT / Laba bersih operasional sebelum cicilan pokok hutang
  operatingMarginPct: number;

  cashAfterDebt: number; // Sisa kas bersih setelah cicilan pinjaman
  cashMarginPct: number;

  contributionMargin: number;
  contributionMarginRatio: number; // 0..1
  breakEvenRevenue: number | null;
  breakEvenWithDebt: number | null;
  bepGapAmount: number | null;
  bepGapTransactions: number | null;
  marginOfSafetyPct: number | null;

  aov: number | null;
  revenuePerEmployee: number | null;

  variableCostRatioPct: number;
  cogsRatioPct: number;
  fixedCostRatioPct: number;
  payrollRatioPct: number;
  rentRatioPct: number;
  marketingRatioPct: number;
  discountRatioPct: number;
  debtToRevenuePct: number;

  workingCapital: number;
  cashRunwayMonths: number | null; // Null jika arus kas bersih >= 0
  paybackMonths: number | null; // Null jika arus kas bersih <= 0 atau modal awal == 0
  annualizedRoiPct: number | null;
  profitPerEmployee: number | null;
  dscr: number | null; // Debt Service Coverage Ratio = EBIT / cicilan hutang
  dioDays: number | null; // Umur stok (hari)
  dsoDays: number | null; // Umur piutang (hari)
  dpoDays: number | null; // Umur hutang supplier (hari)
  cashConversionDays: number | null; // CCC = DIO + DSO - DPO
  emergencyFundMonths: number | null; // Saldo kas / biaya tetap bulanan

  verdict: AnalysisVerdict;
  verdictTitle: string;
  verdictSummary: string;
  biggestCostLabel: string;
  biggestCostAmount: number;
  biggestCostPct: number;
}

export interface ProductMarginItem {
  id: string;
  name: string;
  unitCost: number;
  sellingPrice: number;
  monthlyUnits: number;
  marketplaceFeePct: number; // % komisi marketplace/payment gateway
  promoDiscountPct: number; // % diskon rata-rata
}

export interface ComputedProductMargin extends ProductMarginItem {
  netUnitPrice: number;
  unitFeeAmount: number;
  unitDiscountAmount: number;
  unitProfit: number;
  unitMarginPct: number;
  monthlyGrossRevenue: number;
  monthlyDiscount: number;
  monthlyNetRevenue: number;
  monthlyCogs: number;
  monthlyFee: number;
  monthlyGrossProfit: number;
  profitSharePct: number;
  statusLabel: 'Untung Utama' | 'Sehat' | 'Margin Tipis' | 'Rugi per Unit';
  statusSeverity: FindingSeverity;
}

export interface TargetProfitPlan {
  targetMonthlyProfit: number;
  includeDebtPayment: boolean;
  requiredRevenue: number | null;
  revenueGap: number | null;
  requiredTransactions: number | null;
  requiredTransactionsPerDay: number | null;
  transactionsGap: number | null;
  withPriceUp5Revenue: number | null;
  withCogsDown5Revenue: number | null;
  isFeasible: boolean;
  note: string;
}

export interface SensitivityCell {
  priceDeltaPct: number;
  volumeDeltaPct: number;
  operatingProfit: number;
  operatingMarginPct: number;
  cashAfterDebt: number;
}

export interface CashflowForecastRow {
  month: number;
  label: string;
  netRevenue: number;
  operatingProfit: number;
  cashAfterDebt: number;
  endingCash: number;
  isCashOut: boolean;
  isPaybackReached: boolean;
}

export interface HealthChecklistItem {
  id: string;
  category: string;
  label: string;
  passed: boolean;
  statusText: string;
  note: string;
}

export interface BenchmarkComparisonRow {
  key: string;
  label: string;
  actualPct: number;
  targetText: string;
  status: FindingSeverity;
  statusLabel: string;
  note: string;
}

export interface EvaluationFinding {
  id: string;
  severity: FindingSeverity;
  area: 'Margin' | 'Biaya Tetap' | 'Harga & Diskon' | 'Arus Kas' | 'Pemasaran' | 'Modal & Hutang' | 'Pertumbuhan';
  title: string;
  detail: string;
  metricLabel: string;
}

export interface ActionPlanItem {
  id: string;
  priority: 'Tinggi' | 'Sedang' | 'Pertahankan';
  timeframe: '0–30 Hari' | '30–90 Hari' | 'Jangka Panjang';
  category: string;
  title: string;
  steps: string;
  estimatedMonthlyImpact: number | null;
  impactLabel: string;
}

export interface WhatIfScenarioInput {
  priceChangePct: number; // -20 .. +30
  volumeChangePct: number; // -40 .. +60
  variableCostChangePct: number; // -30 .. +25
  fixedCostChangePct: number; // -30 .. +25
}

export interface ProjectionMonthRow {
  month: number;
  label: string;
  baselineProfit: number;
  baselineCumulative: number;
  scenarioProfit: number;
  scenarioCumulative: number;
}

export interface SavedBusinessAnalysis {
  id: string;
  userId?: string;
  savedAt: string;
  updatedAt?: string;
  input: BusinessAnalysisInput;
  products?: ProductMarginItem[];
  completedActionIds: string[];
  summary: {
    netRevenue: number;
    operatingProfit: number;
    cashAfterDebt: number;
    operatingMarginPct: number;
    verdict: AnalysisVerdict;
    verdictTitle: string;
  };
}

export const DEFAULT_WHAT_IF: WhatIfScenarioInput = {
  priceChangePct: 0,
  volumeChangePct: 0,
  variableCostChangePct: 0,
  fixedCostChangePct: 0,
};

export const SECTOR_BENCHMARKS: Record<BusinessSectorId, SectorBenchmark> = {
  fnb: {
    id: 'fnb',
    label: 'Kuliner / F&B & Kafe',
    description: 'Patokan umum restoran, kedai kopi, katering, dan jajanan.',
    grossMarginTargetPct: 55,
    netMarginHealthyPct: 12,
    maxVariableCostPct: 45,
    maxPayrollPct: 25,
    maxRentPct: 12,
    maxMarketingPct: 8,
    maxDiscountPct: 5,
    maxFixedCostPct: 42,
  },
  retail: {
    id: 'retail',
    label: 'Retail / Toko Online',
    description: 'Patokan umum toko fisik, reseller, fashion, dan marketplace.',
    grossMarginTargetPct: 35,
    netMarginHealthyPct: 10,
    maxVariableCostPct: 65,
    maxPayrollPct: 15,
    maxRentPct: 10,
    maxMarketingPct: 12,
    maxDiscountPct: 8,
    maxFixedCostPct: 25,
  },
  services: {
    id: 'services',
    label: 'Jasa / Agensi / Klinik',
    description: 'Patokan umum usaha jasa profesional, bengkel, salon, dan konsultan.',
    grossMarginTargetPct: 65,
    netMarginHealthyPct: 18,
    maxVariableCostPct: 35,
    maxPayrollPct: 35,
    maxRentPct: 10,
    maxMarketingPct: 10,
    maxDiscountPct: 5,
    maxFixedCostPct: 48,
  },
  digital: {
    id: 'digital',
    label: 'Produk Digital / SaaS',
    description: 'Patokan umum aplikasi langganan, kursus online, dan konten digital.',
    grossMarginTargetPct: 75,
    netMarginHealthyPct: 20,
    maxVariableCostPct: 25,
    maxPayrollPct: 35,
    maxRentPct: 5,
    maxMarketingPct: 20,
    maxDiscountPct: 10,
    maxFixedCostPct: 55,
  },
  manufacturing: {
    id: 'manufacturing',
    label: 'Produksi / Manufaktur',
    description: 'Patokan umum pabrik kecil, konveksi, kerajinan, dan olahan.',
    grossMarginTargetPct: 38,
    netMarginHealthyPct: 10,
    maxVariableCostPct: 62,
    maxPayrollPct: 20,
    maxRentPct: 8,
    maxMarketingPct: 6,
    maxDiscountPct: 5,
    maxFixedCostPct: 28,
  },
  general: {
    id: 'general',
    label: 'Usaha Umum / Lainnya',
    description: 'Patokan umum lintas industri untuk evaluasi awal.',
    grossMarginTargetPct: 45,
    netMarginHealthyPct: 12,
    maxVariableCostPct: 55,
    maxPayrollPct: 22,
    maxRentPct: 10,
    maxMarketingPct: 10,
    maxDiscountPct: 6,
    maxFixedCostPct: 33,
  },
};

export interface BusinessPreset {
  id: string;
  label: string;
  tagline: string;
  input: BusinessAnalysisInput;
}

function currentMonthLabel(): string {
  try {
    return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date());
  } catch {
    return 'Bulan Berjalan';
  }
}

export const BUSINESS_PRESETS: BusinessPreset[] = [
  {
    id: 'coffee_thin',
    label: 'Contoh: Kedai Kopi (Untung Tipis)',
    tagline: 'Omzet ramai tapi margin tertekan sewa & bahan baku',
    input: {
      businessName: 'Kopi Sudut Kota',
      sector: 'fnb',
      periodLabel: currentMonthLabel(),
      currency: 'IDR',
      employeesCount: 4,
      monthlyRevenue: 48_000_000,
      otherIncome: 1_500_000,
      returnsAndDiscounts: 3_500_000,
      transactionsPerMonth: 1_450,
      repeatCustomerRatePct: 38,
      cogs: 19_500_000,
      variableMarketing: 2_800_000,
      packagingAndDelivery: 3_200_000,
      payroll: 10_500_000,
      rentAndUtilities: 6_800_000,
      fixedMarketing: 1_200_000,
      adminAndOther: 1_100_000,
      cashOnHand: 22_000_000,
      initialInvestment: 120_000_000,
      monthlyDebtPayment: 1_500_000,
      totalDebt: 24_000_000,
      receivables: 0,
      payables: 4_500_000,
      inventoryValue: 7_000_000,
    },
  },
  {
    id: 'online_loss',
    label: 'Contoh: Toko Online (Rugi Operasional)',
    tagline: 'Diskon & biaya iklan marketplace menggerus laba',
    input: {
      businessName: 'Rumah Busana Lokal',
      sector: 'retail',
      periodLabel: currentMonthLabel(),
      currency: 'IDR',
      employeesCount: 3,
      monthlyRevenue: 65_000_000,
      otherIncome: 0,
      returnsAndDiscounts: 9_500_000,
      transactionsPerMonth: 380,
      repeatCustomerRatePct: 18,
      cogs: 36_000_000,
      variableMarketing: 10_500_000,
      packagingAndDelivery: 4_200_000,
      payroll: 7_500_000,
      rentAndUtilities: 2_800_000,
      fixedMarketing: 2_500_000,
      adminAndOther: 1_400_000,
      cashOnHand: 18_500_000,
      initialInvestment: 85_000_000,
      monthlyDebtPayment: 2_000_000,
      totalDebt: 32_000_000,
      receivables: 3_000_000,
      payables: 11_000_000,
      inventoryValue: 29_000_000,
    },
  },
  {
    id: 'agency_healthy',
    label: 'Contoh: Jasa Digital (Untung Sehat)',
    tagline: 'Margin tinggi, perlu jaga piutang & ketergantungan tim',
    input: {
      businessName: 'Karsa Studio Digital',
      sector: 'services',
      periodLabel: currentMonthLabel(),
      currency: 'IDR',
      employeesCount: 5,
      monthlyRevenue: 82_000_000,
      otherIncome: 4_000_000,
      returnsAndDiscounts: 2_000_000,
      transactionsPerMonth: 18,
      repeatCustomerRatePct: 62,
      cogs: 14_000_000,
      variableMarketing: 3_000_000,
      packagingAndDelivery: 800_000,
      payroll: 28_000_000,
      rentAndUtilities: 5_200_000,
      fixedMarketing: 4_500_000,
      adminAndOther: 3_800_000,
      cashOnHand: 95_000_000,
      initialInvestment: 60_000_000,
      monthlyDebtPayment: 0,
      totalDebt: 0,
      receivables: 26_000_000,
      payables: 4_000_000,
      inventoryValue: 0,
    },
  },
  {
    id: 'blank',
    label: 'Input Baru (Kosong)',
    tagline: 'Isi angka usaha Anda sendiri dari nol',
    input: {
      businessName: '',
      sector: 'general',
      periodLabel: currentMonthLabel(),
      currency: 'IDR',
      employeesCount: 1,
      monthlyRevenue: 0,
      otherIncome: 0,
      returnsAndDiscounts: 0,
      transactionsPerMonth: 0,
      repeatCustomerRatePct: 0,
      cogs: 0,
      variableMarketing: 0,
      packagingAndDelivery: 0,
      payroll: 0,
      rentAndUtilities: 0,
      fixedMarketing: 0,
      adminAndOther: 0,
      cashOnHand: 0,
      initialInvestment: 0,
      monthlyDebtPayment: 0,
      totalDebt: 0,
      receivables: 0,
      payables: 0,
      inventoryValue: 0,
    },
  },
];

export function formatMoney(amount: number, currency: BusinessCurrency = 'IDR', compact = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);

  if (compact) {
    if (currency === 'IDR') {
      if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(abs >= 10_000_000_000 ? 1 : 2)} M`;
      if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(abs >= 100_000_000 ? 0 : 1)} jt`;
      if (abs >= 1_000) return `${sign}Rp ${Math.round(abs / 1_000)} rb`;
      return `${sign}Rp ${Math.round(abs)}`;
    }
    if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
    if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}K`;
    return `${sign}$${abs.toFixed(0)}`;
  }

  try {
    return new Intl.NumberFormat(currency === 'IDR' ? 'id-ID' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: currency === 'IDR' ? 0 : 2,
    }).format(safe);
  } catch {
    return currency === 'IDR'
      ? `${sign}Rp ${Math.round(abs).toLocaleString('id-ID')}`
      : `${sign}$${abs.toFixed(2)}`;
  }
}

export function formatPct(val: number | null, digits = 1): string {
  if (val === null || !Number.isFinite(val)) return '—';
  return `${val.toFixed(digits)}%`;
}

function clampNonNeg(n: number): number {
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

export function computeBusinessMetrics(raw: BusinessAnalysisInput): BusinessMetrics {
  const monthlyRevenue = clampNonNeg(raw.monthlyRevenue);
  const otherIncome = clampNonNeg(raw.otherIncome);
  const returnsAndDiscounts = clampNonNeg(raw.returnsAndDiscounts);
  const grossRevenue = monthlyRevenue + otherIncome;
  const netRevenue = Math.max(0, grossRevenue - returnsAndDiscounts);

  const cogs = clampNonNeg(raw.cogs);
  const variableMarketing = clampNonNeg(raw.variableMarketing);
  const packagingAndDelivery = clampNonNeg(raw.packagingAndDelivery);
  const totalVariableCost = cogs + variableMarketing + packagingAndDelivery;

  const payroll = clampNonNeg(raw.payroll);
  const rentAndUtilities = clampNonNeg(raw.rentAndUtilities);
  const fixedMarketing = clampNonNeg(raw.fixedMarketing);
  const adminAndOther = clampNonNeg(raw.adminAndOther);
  const totalFixedCost = payroll + rentAndUtilities + fixedMarketing + adminAndOther;

  const totalMarketingCost = variableMarketing + fixedMarketing;
  const totalOperatingExpense = totalVariableCost + totalFixedCost;

  const grossProfit = netRevenue - totalVariableCost;
  const grossMarginPct = netRevenue > 0 ? (grossProfit / netRevenue) * 100 : 0;

  const operatingProfit = grossProfit - totalFixedCost;
  const operatingMarginPct = netRevenue > 0 ? (operatingProfit / netRevenue) * 100 : 0;

  const monthlyDebtPayment = clampNonNeg(raw.monthlyDebtPayment);
  const cashAfterDebt = operatingProfit - monthlyDebtPayment;
  const cashMarginPct = netRevenue > 0 ? (cashAfterDebt / netRevenue) * 100 : 0;

  const contributionMargin = netRevenue - totalVariableCost;
  const contributionMarginRatio = netRevenue > 0 ? contributionMargin / netRevenue : 0;

  const breakEvenRevenue =
    contributionMarginRatio > 0.001 ? totalFixedCost / contributionMarginRatio : null;
  const breakEvenWithDebt =
    contributionMarginRatio > 0.001
      ? (totalFixedCost + monthlyDebtPayment) / contributionMarginRatio
      : null;

  const bepGapAmount = breakEvenRevenue !== null ? netRevenue - breakEvenRevenue : null;
  const marginOfSafetyPct =
    breakEvenRevenue !== null && netRevenue > 0
      ? ((netRevenue - breakEvenRevenue) / netRevenue) * 100
      : null;

  const transactions = Math.floor(clampNonNeg(raw.transactionsPerMonth));
  const aov = transactions > 0 && netRevenue > 0 ? netRevenue / transactions : null;
  const bepGapTransactions =
    bepGapAmount !== null && aov !== null && aov > 0 ? Math.ceil(-bepGapAmount / aov) : null;

  const employees = Math.floor(clampNonNeg(raw.employeesCount));
  const revenuePerEmployee = employees > 0 && netRevenue > 0 ? netRevenue / employees : null;

  const denom = netRevenue > 0 ? netRevenue : 0;
  const variableCostRatioPct = denom > 0 ? (totalVariableCost / denom) * 100 : 0;
  const cogsRatioPct = denom > 0 ? (cogs / denom) * 100 : 0;
  const fixedCostRatioPct = denom > 0 ? (totalFixedCost / denom) * 100 : 0;
  const payrollRatioPct = denom > 0 ? (payroll / denom) * 100 : 0;
  const rentRatioPct = denom > 0 ? (rentAndUtilities / denom) * 100 : 0;
  const marketingRatioPct = denom > 0 ? (totalMarketingCost / denom) * 100 : 0;
  const discountRatioPct = grossRevenue > 0 ? (returnsAndDiscounts / grossRevenue) * 100 : 0;
  const debtToRevenuePct = denom > 0 ? (monthlyDebtPayment / denom) * 100 : 0;

  const cashOnHand = clampNonNeg(raw.cashOnHand);
  const receivables = clampNonNeg(raw.receivables);
  const inventoryValue = clampNonNeg(raw.inventoryValue);
  const payables = clampNonNeg(raw.payables);
  const workingCapital = cashOnHand + receivables + inventoryValue - payables;

  const cashRunwayMonths = cashAfterDebt < 0 ? cashOnHand / Math.abs(cashAfterDebt) : null;

  const initialInvestment = clampNonNeg(raw.initialInvestment);
  const paybackMonths =
    cashAfterDebt > 0 && initialInvestment > 0 ? initialInvestment / cashAfterDebt : null;
  const annualizedRoiPct =
    initialInvestment > 0 ? ((cashAfterDebt * 12) / initialInvestment) * 100 : null;

  const profitPerEmployee = employees > 0 ? operatingProfit / employees : null;
  const dscr = monthlyDebtPayment > 0 ? operatingProfit / monthlyDebtPayment : null;
  const dioDays = cogs > 0 && inventoryValue > 0 ? (inventoryValue / cogs) * 30 : null;
  const dsoDays = netRevenue > 0 && receivables > 0 ? (receivables / netRevenue) * 30 : null;
  const dpoDays = cogs > 0 && payables > 0 ? (payables / cogs) * 30 : null;
  const cashConversionDays =
    dioDays !== null || dsoDays !== null || dpoDays !== null
      ? (dioDays ?? 0) + (dsoDays ?? 0) - (dpoDays ?? 0)
      : null;
  const emergencyFundMonths = totalFixedCost > 0 ? cashOnHand / totalFixedCost : null;

  const costBuckets = [
    { label: 'HPP / Bahan Baku', amount: cogs },
    { label: 'Gaji & Tenaga Kerja', amount: payroll },
    { label: 'Iklan & Komisi Penjualan', amount: totalMarketingCost },
    { label: 'Sewa & Utilitas', amount: rentAndUtilities },
    { label: 'Kemasan & Ongkir', amount: packagingAndDelivery },
    { label: 'Admin & Lainnya', amount: adminAndOther },
    { label: 'Cicilan Pinjaman', amount: monthlyDebtPayment },
  ].sort((a, b) => b.amount - a.amount);

  const totalOutflow = costBuckets.reduce((sum, item) => sum + item.amount, 0);
  const biggestCost = costBuckets[0] || { label: '—', amount: 0 };
  const biggestCostPct = totalOutflow > 0 ? (biggestCost.amount / totalOutflow) * 100 : 0;

  const benchmark = SECTOR_BENCHMARKS[raw.sector] || SECTOR_BENCHMARKS.general;

  let verdict: AnalysisVerdict = 'impas';
  let verdictTitle = 'Titik Impas (Belum Untung)';
  let verdictSummary =
    'Masukkan angka omzet dan biaya usaha Anda untuk mengetahui status untung atau rugi secara langsung.';

  if (netRevenue === 0 && totalOperatingExpense === 0) {
    verdict = 'impas';
    verdictTitle = 'Menunggu Data Usaha';
    verdictSummary =
      'Isi omzet, HPP, dan biaya operasional bulanan di panel kiri, atau pilih salah satu contoh usaha.';
  } else if (netRevenue === 0 && totalOperatingExpense > 0) {
    verdict = 'rugi_kritis';
    verdictTitle = 'Rugi Kritis (Belum Ada Omzet)';
    verdictSummary = `Usaha menanggung biaya sebesar ${formatMoney(totalOperatingExpense + monthlyDebtPayment, raw.currency)} tanpa omzet bersih. Prioritaskan penjualan pertama dan tekan biaya tetap.`;
  } else if (cashAfterDebt < 0 && operatingProfit < 0) {
    const isCritical = operatingMarginPct <= -15 || (cashRunwayMonths !== null && cashRunwayMonths < 3);
    verdict = isCritical ? 'rugi_kritis' : 'rugi_operasional';
    verdictTitle = isCritical ? 'Rugi Kritis — Perlu Tindakan Segera' : 'Rugi Operasional';
    verdictSummary = `Usaha merugi ${formatMoney(Math.abs(operatingProfit), raw.currency)} per bulan (${formatPct(operatingMarginPct)}). Pos biaya terbesar ada di ${biggestCost.label} (${formatPct(biggestCostPct)} dari total pengeluaran).`;
  } else if (operatingProfit >= 0 && cashAfterDebt < 0) {
    verdict = 'rugi_operasional';
    verdictTitle = 'Untung di Kertas, Defisit Kas Karena Cicilan';
    verdictSummary = `Operasional masih untung ${formatMoney(operatingProfit, raw.currency)}, namun cicilan hutang (${formatMoney(monthlyDebtPayment, raw.currency)}) membuat kas bersih minus ${formatMoney(Math.abs(cashAfterDebt), raw.currency)}/bulan.`;
  } else if (Math.abs(operatingMarginPct) < 2) {
    verdict = 'impas';
    verdictTitle = 'Titik Impas (Margin Sangat Tipis)';
    verdictSummary = `Usaha nyaris impas dengan laba operasional ${formatMoney(operatingProfit, raw.currency)} (${formatPct(operatingMarginPct)}). Sedikit kenaikan biaya atau penurunan omzet dapat membuat usaha rugi.`;
  } else if (operatingMarginPct < benchmark.netMarginHealthyPct) {
    verdict = 'untung_tipis';
    verdictTitle = 'Untung Tipis — Masih Perlu Efisiensi';
    verdictSummary = `Usaha menghasilkan laba operasional ${formatMoney(operatingProfit, raw.currency)} (${formatPct(operatingMarginPct)}), tetapi masih di bawah patokan sehat sektor (${benchmark.netMarginHealthyPct}%).`;
  } else {
    verdict = 'untung_sehat';
    verdictTitle = 'Untung Sehat';
    verdictSummary = `Usaha mencatat laba operasional ${formatMoney(operatingProfit, raw.currency)} (${formatPct(operatingMarginPct)}) dan sisa kas bersih ${formatMoney(cashAfterDebt, raw.currency)}/bulan setelah cicilan.`;
  }

  return {
    grossRevenue,
    netRevenue,
    totalVariableCost,
    totalFixedCost,
    totalMarketingCost,
    totalOperatingExpense,
    grossProfit,
    grossMarginPct,
    operatingProfit,
    operatingMarginPct,
    cashAfterDebt,
    cashMarginPct,
    contributionMargin,
    contributionMarginRatio,
    breakEvenRevenue,
    breakEvenWithDebt,
    bepGapAmount,
    bepGapTransactions,
    marginOfSafetyPct,
    aov,
    revenuePerEmployee,
    variableCostRatioPct,
    cogsRatioPct,
    fixedCostRatioPct,
    payrollRatioPct,
    rentRatioPct,
    marketingRatioPct,
    discountRatioPct,
    debtToRevenuePct,
    workingCapital,
    cashRunwayMonths,
    paybackMonths,
    annualizedRoiPct,
    profitPerEmployee,
    dscr,
    dioDays,
    dsoDays,
    dpoDays,
    cashConversionDays,
    emergencyFundMonths,
    verdict,
    verdictTitle,
    verdictSummary,
    biggestCostLabel: biggestCost.label,
    biggestCostAmount: biggestCost.amount,
    biggestCostPct,
  };
}

export function buildBenchmarkComparisons(
  input: BusinessAnalysisInput,
  metrics: BusinessMetrics,
): BenchmarkComparisonRow[] {
  const b = SECTOR_BENCHMARKS[input.sector] || SECTOR_BENCHMARKS.general;

  const evalMax = (val: number, max: number): { status: FindingSeverity; statusLabel: string } => {
    if (metrics.netRevenue <= 0) return { status: 'perlu_perhatian', statusLabel: 'Belum Ada Omzet' };
    if (val <= max) return { status: 'sehat', statusLabel: 'Sehat' };
    if (val <= max + 8) return { status: 'perlu_perhatian', statusLabel: 'Waspada' };
    return { status: 'kritis', statusLabel: 'Kritis' };
  };

  const evalMin = (val: number, min: number): { status: FindingSeverity; statusLabel: string } => {
    if (metrics.netRevenue <= 0) return { status: 'perlu_perhatian', statusLabel: 'Belum Ada Omzet' };
    if (val >= min) return { status: 'sehat', statusLabel: 'Sehat' };
    if (val >= min - 8) return { status: 'perlu_perhatian', statusLabel: 'Waspada' };
    return { status: 'kritis', statusLabel: 'Kritis' };
  };

  const gm = evalMin(metrics.grossMarginPct, b.grossMarginTargetPct);
  const nm = evalMin(metrics.operatingMarginPct, b.netMarginHealthyPct);
  const vc = evalMax(metrics.variableCostRatioPct, b.maxVariableCostPct);
  const pr = evalMax(metrics.payrollRatioPct, b.maxPayrollPct);
  const rn = evalMax(metrics.rentRatioPct, b.maxRentPct);
  const mk = evalMax(metrics.marketingRatioPct, b.maxMarketingPct);
  const ds = evalMax(metrics.discountRatioPct, b.maxDiscountPct);

  return [
    {
      key: 'gross_margin',
      label: 'Margin Kotor (Gross Margin)',
      actualPct: metrics.grossMarginPct,
      targetText: `≥ ${b.grossMarginTargetPct}%`,
      ...gm,
      note: 'Selisih omzet bersih setelah HPP dan biaya variabel penjualan.',
    },
    {
      key: 'net_margin',
      label: 'Margin Laba Operasional',
      actualPct: metrics.operatingMarginPct,
      targetText: `≥ ${b.netMarginHealthyPct}%`,
      ...nm,
      note: 'Persentase keuntungan sebelum cicilan hutang dari omzet bersih.',
    },
    {
      key: 'variable_ratio',
      label: 'Rasio Biaya Variabel / Omzet',
      actualPct: metrics.variableCostRatioPct,
      targetText: `≤ ${b.maxVariableCostPct}%`,
      ...vc,
      note: 'Meliputi bahan baku/HPP, komisi penjualan, kemasan, dan ongkir.',
    },
    {
      key: 'payroll_ratio',
      label: 'Rasio Gaji / Omzet',
      actualPct: metrics.payrollRatioPct,
      targetText: `≤ ${b.maxPayrollPct}%`,
      ...pr,
      note: 'Beban gaji karyawan & pemilik terhadap omzet bersih.',
    },
    {
      key: 'rent_ratio',
      label: 'Rasio Sewa & Utilitas / Omzet',
      actualPct: metrics.rentRatioPct,
      targetText: `≤ ${b.maxRentPct}%`,
      ...rn,
      note: 'Sewa lokasi, listrik, air, dan internet bulanan.',
    },
    {
      key: 'marketing_ratio',
      label: 'Rasio Iklan & Komisi / Omzet',
      actualPct: metrics.marketingRatioPct,
      targetText: `≤ ${b.maxMarketingPct}%`,
      ...mk,
      note: 'Gabungan biaya iklan tetap dan komisi/iklan variabel per penjualan.',
    },
    {
      key: 'discount_ratio',
      label: 'Rasio Diskon & Retur',
      actualPct: metrics.discountRatioPct,
      targetText: `≤ ${b.maxDiscountPct}%`,
      ...ds,
      note: 'Persentase potongan harga, voucher, dan barang kembali dari omzet kotor.',
    },
  ];
}

export function buildEvaluationFindings(
  input: BusinessAnalysisInput,
  metrics: BusinessMetrics,
): EvaluationFinding[] {
  const findings: EvaluationFinding[] = [];
  const b = SECTOR_BENCHMARKS[input.sector] || SECTOR_BENCHMARKS.general;
  const cur = input.currency;

  if (metrics.netRevenue <= 0) {
    findings.push({
      id: 'no-revenue',
      severity: 'perlu_perhatian',
      area: 'Pertumbuhan',
      title: 'Belum ada omzet bersih yang dianalisis',
      detail: 'Masukkan omzet penjualan bulanan beserta HPP dan biaya tetap agar sistem dapat menilai titik impas dan area kebocoran biaya.',
      metricLabel: formatMoney(0, cur),
    });
    return findings;
  }

  // 1. Margin kotor / HPP
  if (metrics.contributionMarginRatio <= 0) {
    findings.push({
      id: 'negative-cm',
      severity: 'kritis',
      area: 'Margin',
      title: 'Harga jual lebih rendah dari biaya variabel per penjualan',
      detail: `Setiap kali Anda menjual produk, usaha justru kehilangan ${formatMoney(Math.abs(metrics.contributionMargin), cur)}/bulan sebelum membayar sewa dan gaji. Menambah penjualan tidak akan menutup kerugian sebelum harga dinaikkan atau HPP diturunkan.`,
      metricLabel: `Margin Kotor ${formatPct(metrics.grossMarginPct)}`,
    });
  } else if (metrics.grossMarginPct < b.grossMarginTargetPct - 5) {
    const targetCost = metrics.netRevenue * (1 - b.grossMarginTargetPct / 100);
    const excess = Math.max(0, metrics.totalVariableCost - targetCost);
    findings.push({
      id: 'low-gross-margin',
      severity: metrics.grossMarginPct < b.grossMarginTargetPct - 12 ? 'kritis' : 'perlu_perhatian',
      area: 'Margin',
      title: 'Biaya variabel / HPP terlalu besar untuk sektor Anda',
      detail: `Margin kotor saat ini ${formatPct(metrics.grossMarginPct)}, terpaut di bawah patokan umum ${b.label} (${b.grossMarginTargetPct}%). Ada ruang efisiensi sekitar ${formatMoney(excess, cur)}/bulan di bahan baku, komisi, atau kemasan.`,
      metricLabel: `Kelebihan ~${formatMoney(excess, cur, true)}`,
    });
  } else {
    findings.push({
      id: 'healthy-gross-margin',
      severity: 'sehat',
      area: 'Margin',
      title: 'Margin kotor sudah kompetitif',
      detail: `Margin kotor ${formatPct(metrics.grossMarginPct)} berada di jalur sehat untuk ${b.label} (patokan ≥ ${b.grossMarginTargetPct}%). Pertahankan disiplin harga jual dan negosiasi supplier.`,
      metricLabel: formatPct(metrics.grossMarginPct),
    });
  }

  // 2. Titik Impas (BEP)
  if (metrics.breakEvenRevenue !== null && metrics.bepGapAmount !== null) {
    if (metrics.bepGapAmount < 0) {
      const txText =
        metrics.bepGapTransactions && metrics.bepGapTransactions > 0
          ? ` atau sekitar ${metrics.bepGapTransactions.toLocaleString('id-ID')} transaksi tambahan`
          : '';
      findings.push({
        id: 'below-bep',
        severity: 'kritis',
        area: 'Biaya Tetap',
        title: 'Omzet belum menembus Titik Impas (BEP)',
        detail: `Omzet bersih masih kurang ${formatMoney(Math.abs(metrics.bepGapAmount), cur)}${txText} untuk menutup biaya tetap ${formatMoney(metrics.totalFixedCost, cur)}/bulan.`,
        metricLabel: `BEP ${formatMoney(metrics.breakEvenRevenue, cur, true)}`,
      });
    } else if (metrics.marginOfSafetyPct !== null && metrics.marginOfSafetyPct < 15) {
      findings.push({
        id: 'thin-mos',
        severity: 'perlu_perhatian',
        area: 'Biaya Tetap',
        title: 'Bantalan keamanan di atas BEP masih tipis',
        detail: `Usaha sudah di atas BEP, tetapi jika omzet turun lebih dari ${formatPct(metrics.marginOfSafetyPct)}, laba operasional akan langsung berubah menjadi rugi.`,
        metricLabel: `Safety ${formatPct(metrics.marginOfSafetyPct)}`,
      });
    } else if (metrics.marginOfSafetyPct !== null) {
      findings.push({
        id: 'strong-mos',
        severity: 'sehat',
        area: 'Biaya Tetap',
        title: 'Posisi di atas Titik Impas sangat aman',
        detail: `Omzet saat ini berada ${formatPct(metrics.marginOfSafetyPct)} di atas titik impas operasional (${formatMoney(metrics.breakEvenRevenue, cur)}).`,
        metricLabel: `Safety ${formatPct(metrics.marginOfSafetyPct)}`,
      });
    }
  }

  // 3. Diskon & retur
  if (metrics.discountRatioPct > b.maxDiscountPct) {
    const excessDiscount =
      input.returnsAndDiscounts - metrics.grossRevenue * (b.maxDiscountPct / 100);
    findings.push({
      id: 'high-discount',
      severity: metrics.discountRatioPct > b.maxDiscountPct + 6 ? 'kritis' : 'perlu_perhatian',
      area: 'Harga & Diskon',
      title: 'Diskon dan retur menggerus omzet terlalu dalam',
      detail: `Potongan harga & retur mencapai ${formatPct(metrics.discountRatioPct)} dari omzet kotor (patokan ≤ ${b.maxDiscountPct}%). Mengembalikan rasio ini ke batas sehat berpotensi memulihkan ${formatMoney(Math.max(0, excessDiscount), cur)}/bulan.`,
      metricLabel: formatMoney(input.returnsAndDiscounts, cur, true),
    });
  }

  // 4. Sewa & Gaji
  if (metrics.rentRatioPct > b.maxRentPct) {
    findings.push({
      id: 'high-rent',
      severity: metrics.rentRatioPct > b.maxRentPct + 6 ? 'kritis' : 'perlu_perhatian',
      area: 'Biaya Tetap',
      title: 'Beban sewa & utilitas terlalu berat dibanding omzet',
      detail: `Sewa dan utilitas menyerap ${formatPct(metrics.rentRatioPct)} dari omzet bersih (patokan ≤ ${b.maxRentPct}%). Solusinya: maksimalkan jam operasional/omzet per meter persegi, atau pertimbangkan renegosiasi sewa/pindah lokasi lebih efisien.`,
      metricLabel: formatPct(metrics.rentRatioPct),
    });
  }

  if (metrics.payrollRatioPct > b.maxPayrollPct) {
    findings.push({
      id: 'high-payroll',
      severity: metrics.payrollRatioPct > b.maxPayrollPct + 10 ? 'kritis' : 'perlu_perhatian',
      area: 'Biaya Tetap',
      title: 'Rasio gaji belum sebanding dengan produktivitas omzet',
      detail: `Beban gaji menyerap ${formatPct(metrics.payrollRatioPct)} dari omzet bersih (patokan ≤ ${b.maxPayrollPct}%). Pertimbangkan sistem shift fleksibel, target KPI berbasis penjualan, atau otomatisasi pekerjaan berulang.`,
      metricLabel: formatPct(metrics.payrollRatioPct),
    });
  }

  // 5. Marketing
  if (metrics.marketingRatioPct > b.maxMarketingPct) {
    findings.push({
      id: 'high-marketing',
      severity: 'perlu_perhatian',
      area: 'Pemasaran',
      title: 'Biaya iklan & komisi penjualan tinggi',
      detail: `Total biaya promosi (${formatMoney(metrics.totalMarketingCost, cur)}) mencapai ${formatPct(metrics.marketingRatioPct)} dari omzet (patokan ≤ ${b.maxMarketingPct}%). Audit kampanye iklan yang tidak menghasilkan laba bersih positif dan dorong repeat order.`,
      metricLabel: formatPct(metrics.marketingRatioPct),
    });
  }

  // 6. Cash runway & debt
  if (metrics.cashRunwayMonths !== null) {
    findings.push({
      id: 'cash-runway',
      severity: metrics.cashRunwayMonths < 4 ? 'kritis' : 'perlu_perhatian',
      area: 'Arus Kas',
      title: `Ketahanan kas tersisa sekitar ${metrics.cashRunwayMonths.toFixed(1)} bulan`,
      detail: `Dengan arus kas bersih minus ${formatMoney(Math.abs(metrics.cashAfterDebt), cur)}/bulan dan saldo kas ${formatMoney(input.cashOnHand, cur)}, usahakan segera memangkas kebocoran kas sebelum dana cadangan habis.`,
      metricLabel: `${metrics.cashRunwayMonths.toFixed(1)} bln`,
    });
  }

  if (metrics.debtToRevenuePct > 10 || (metrics.operatingProfit >= 0 && metrics.cashAfterDebt < 0)) {
    findings.push({
      id: 'heavy-debt',
      severity: metrics.cashAfterDebt < 0 ? 'kritis' : 'perlu_perhatian',
      area: 'Modal & Hutang',
      title: 'Cicilan hutang membebani arus kas bulanan',
      detail: `Cicilan ${formatMoney(input.monthlyDebtPayment, cur)}/bulan setara ${formatPct(metrics.debtToRevenuePct)} dari omzet bersih. Pertimbangkan restrukturisasi tenor atau pelunasan bertahap tanpa menambah pinjaman konsumtif.`,
      metricLabel: formatPct(metrics.debtToRevenuePct),
    });
  }

  // 7. Piutang & Stok
  if (input.receivables > metrics.netRevenue * 0.35 && input.receivables > 0) {
    findings.push({
      id: 'high-receivables',
      severity: 'perlu_perhatian',
      area: 'Arus Kas',
      title: 'Uang usaha tertahan di piutang pelanggan',
      detail: `Piutang belum tertagih (${formatMoney(input.receivables, cur)}) melebihi 35% omzet bulanan. Terapkan sistem DP minimal 50% dan jadwal penagihan otomatis agar kas lancar.`,
      metricLabel: formatMoney(input.receivables, cur, true),
    });
  }

  if (input.inventoryValue > Math.max(input.cogs, 1) * 1.5 && input.cogs > 0) {
    findings.push({
      id: 'high-inventory',
      severity: 'perlu_perhatian',
      area: 'Arus Kas',
      title: 'Stok barang menumpuk terlalu lama',
      detail: `Nilai stok (${formatMoney(input.inventoryValue, cur)}) setara ${(input.inventoryValue / input.cogs).toFixed(1)} bulan HPP. Kurangi pembelian barang lambat laku dan lakukan bundling untuk mencairkan stok menjadi kas.`,
      metricLabel: `${(input.inventoryValue / input.cogs).toFixed(1)} bln HPP`,
    });
  }

  if (input.repeatCustomerRatePct > 0 && input.repeatCustomerRatePct < 25) {
    findings.push({
      id: 'low-repeat',
      severity: 'perlu_perhatian',
      area: 'Pertumbuhan',
      title: 'Tingkat pelanggan kembali (repeat order) masih rendah',
      detail: `Baru ${input.repeatCustomerRatePct}% pelanggan yang belanja ulang. Menjaga pelanggan lama jauh lebih murah daripada terus membeli iklan untuk mencari pembeli baru.`,
      metricLabel: `${input.repeatCustomerRatePct}%`,
    });
  }

  return findings;
}

export function buildActionPlan(
  input: BusinessAnalysisInput,
  metrics: BusinessMetrics,
): ActionPlanItem[] {
  const actions: ActionPlanItem[] = [];
  const cur = input.currency;
  const b = SECTOR_BENCHMARKS[input.sector] || SECTOR_BENCHMARKS.general;

  if (metrics.netRevenue <= 0) {
    return [
      {
        id: 'act-first-data',
        priority: 'Tinggi',
        timeframe: '0–30 Hari',
        category: 'Pencatatan',
        title: 'Mulai catat omzet & pisahkan rekening usaha',
        steps: 'Pisahkan uang pribadi dan rekening bisnis, lalu rekam penjualan harian, pembelian bahan, dan biaya tetap selama minimal 30 hari.',
        estimatedMonthlyImpact: null,
        impactLabel: 'Fondasi evaluasi akurat',
      },
    ];
  }

  // 1. Jika rugi karena HPP / margin kotor rendah
  if (input.cogs > 0 && metrics.grossMarginPct < b.grossMarginTargetPct) {
    const save5Pct = input.cogs * 0.05;
    actions.push({
      id: 'act-cut-cogs',
      priority: 'Tinggi',
      timeframe: '0–30 Hari',
      category: 'HPP & Supplier',
      title: 'Efisiensi bahan baku & negosiasi ulang supplier',
      steps: 'Bandingkan harga minimal 3 supplier, rapikan takaran/resep agar tidak ada waste, dan hentikan varian produk dengan margin terendah.',
      estimatedMonthlyImpact: save5Pct,
      impactLabel: `Hemat ~${formatMoney(save5Pct, cur)}/bln (turun HPP 5%)`,
    });
  }

  // 2. Uji penyesuaian harga jual 5%
  if (metrics.operatingMarginPct < b.netMarginHealthyPct) {
    const priceLift5Pct = metrics.netRevenue * 0.05;
    actions.push({
      id: 'act-price-review',
      priority: metrics.operatingProfit < 0 ? 'Tinggi' : 'Sedang',
      timeframe: '0–30 Hari',
      category: 'Harga & Paket',
      title: 'Tinjau harga jual & buat paket bundling margin tinggi',
      steps: 'Naikkan harga secara selektif 3–5% pada produk paling diminati atau jual paket bundling agar nilai rata-rata transaksi naik tanpa perang harga.',
      estimatedMonthlyImpact: priceLift5Pct,
      impactLabel: `Potensi +${formatMoney(priceLift5Pct, cur)}/bln (naik harga 5%)`,
    });
  }

  // 3. Pangkas diskon & retur
  if (metrics.discountRatioPct > b.maxDiscountPct) {
    const targetDisc = metrics.grossRevenue * (b.maxDiscountPct / 100);
    const recover = Math.max(0, input.returnsAndDiscounts - targetDisc);
    actions.push({
      id: 'act-trim-discount',
      priority: 'Tinggi',
      timeframe: '0–30 Hari',
      category: 'Harga & Diskon',
      title: 'Batasi promo diskon tanpa syarat minimum belanja',
      steps: 'Ganti diskon persen besar menjadi voucher dengan minimal pembelian, periksa penyebab barang retur, dan tingkatkan standar pengepakan.',
      estimatedMonthlyImpact: recover,
      impactLabel: `Pulihkan ~${formatMoney(recover, cur)}/bln`,
    });
  }

  // 4. Optimasi pemasaran & repeat order
  if (metrics.marketingRatioPct > b.maxMarketingPct || (input.repeatCustomerRatePct > 0 && input.repeatCustomerRatePct < 30)) {
    const saveMkt = metrics.totalMarketingCost * 0.15;
    actions.push({
      id: 'act-marketing-roas',
      priority: 'Sedang',
      timeframe: '30–90 Hari',
      category: 'Pemasaran',
      title: 'Fokuskan anggaran iklan ke kanal profitabel & program pelanggan loyal',
      steps: 'Matikan iklan/promo dengan biaya per pembelian terlalu mahal. Kumpulkan kontak WhatsApp pelanggan untuk promosi repeat order berbiaya rendah.',
      estimatedMonthlyImpact: saveMkt > 0 ? saveMkt : null,
      impactLabel: saveMkt > 0 ? `Hemat ~${formatMoney(saveMkt, cur)}/bln (15% biaya iklan)` : 'Turunkan biaya akuisisi',
    });
  }

  // 5. Biaya tetap (sewa/gaji/admin)
  if (metrics.fixedCostRatioPct > b.maxFixedCostPct) {
    const cutFixed10 = metrics.totalFixedCost * 0.1;
    actions.push({
      id: 'act-fixed-cost',
      priority: metrics.operatingProfit < 0 ? 'Tinggi' : 'Sedang',
      timeframe: '30–90 Hari',
      category: 'Biaya Tetap',
      title: 'Rapikan biaya tetap & tingkatkan produktivitas jam sepi',
      steps: 'Audit langganan software/utilitas tak terpakai, atur ulang jam kerja tim di jam ramai, dan manfaatkan area/peralatan untuk produk tambahan.',
      estimatedMonthlyImpact: cutFixed10,
      impactLabel: `Hemat ~${formatMoney(cutFixed10, cur)}/bln (efisiensi 10%)`,
    });
  }

  // 6. BEP volume push
  if (metrics.bepGapAmount !== null && metrics.bepGapAmount < 0) {
    const needed = Math.abs(metrics.bepGapAmount);
    const txLabel =
      metrics.bepGapTransactions && metrics.bepGapTransactions > 0
        ? ` (~${metrics.bepGapTransactions.toLocaleString('id-ID')} transaksi tambahan)`
        : '';
    actions.push({
      id: 'act-close-bep',
      priority: 'Tinggi',
      timeframe: '0–30 Hari',
      category: 'Penjualan',
      title: 'Kejar target omzet minimum Titik Impas (BEP)',
      steps: `Targetkan tambahan penjualan bulanan sebesar ${formatMoney(needed, cur)}${txLabel} lewat penawaran korporat, preorder, atau upsell di kasir.`,
      estimatedMonthlyImpact: null,
      impactLabel: `Tutup gap BEP ${formatMoney(needed, cur)}`,
    });
  }

  // 7. Piutang / stok / hutang
  if (input.receivables > metrics.netRevenue * 0.3 && input.receivables > 0) {
    const unlockCash = input.receivables * 0.5;
    actions.push({
      id: 'act-receivables',
      priority: 'Sedang',
      timeframe: '0–30 Hari',
      category: 'Arus Kas',
      title: 'Percepat penagihan piutang & terapkan DP wajib',
      steps: 'Hubungi pelanggan dengan tagihan jatuh tempo minggu ini dan terapkan syarat DP minimal 50% untuk pesanan baru.',
      estimatedMonthlyImpact: unlockCash,
      impactLabel: `Cairkan kas ~${formatMoney(unlockCash, cur)} (50% piutang)`,
    });
  }

  if (input.inventoryValue > Math.max(input.cogs, 1) * 1.4 && input.cogs > 0) {
    const liquidInv = input.inventoryValue * 0.25;
    actions.push({
      id: 'act-inventory',
      priority: 'Sedang',
      timeframe: '30–90 Hari',
      category: 'Stok',
      title: 'Cairkan stok lambat laku menjadi uang tunai',
      steps: 'Identifikasi 20% stok yang paling lama mengendap, jual dalam bentuk paket cuci gudang atau bundling dengan produk terlaris.',
      estimatedMonthlyImpact: liquidInv,
      impactLabel: `Bebaskan kas ~${formatMoney(liquidInv, cur)}`,
    });
  }

  if (metrics.operatingProfit > 0 && metrics.cashAfterDebt < 0) {
    actions.push({
      id: 'act-debt-restructure',
      priority: 'Tinggi',
      timeframe: '30–90 Hari',
      category: 'Modal & Hutang',
      title: 'Sesuaikan cicilan pinjaman agar sesuai kemampuan kas',
      steps: `Bicarakan perpanjangan tenor dengan pihak kreditur agar cicilan bulanan (${formatMoney(input.monthlyDebtPayment, cur)}) berada di bawah laba operasional (${formatMoney(metrics.operatingProfit, cur)}).`,
      estimatedMonthlyImpact: null,
      impactLabel: 'Ubah arus kas jadi positif',
    });
  }

  // 8. Positive maintenance / scaling step
  if (metrics.verdict === 'untung_sehat') {
    const reserveTarget = metrics.cashAfterDebt * 0.3;
    actions.push({
      id: 'act-build-reserve',
      priority: 'Pertahankan',
      timeframe: 'Jangka Panjang',
      category: 'Ekspansi & Cadangan',
      title: 'Bangun dana darurat usaha minimal 3–6 bulan biaya tetap',
      steps: `Sisihkan sekitar 30% dari sisa kas bersih (${formatMoney(reserveTarget, cur)}/bulan) ke rekening cadangan terpisah sebelum menambah cabang atau aset baru.`,
      estimatedMonthlyImpact: null,
      impactLabel: `Cadangan +${formatMoney(reserveTarget, cur)}/bln`,
    });
  }

  return actions;
}

export function applyWhatIfScenario(
  base: BusinessAnalysisInput,
  scenario: WhatIfScenarioInput,
): BusinessAnalysisInput {
  const priceMult = Math.max(0.2, 1 + scenario.priceChangePct / 100);
  const volumeMult = Math.max(0.1, 1 + scenario.volumeChangePct / 100);
  const varCostMult = Math.max(0.1, 1 + scenario.variableCostChangePct / 100);
  const fixedCostMult = Math.max(0.1, 1 + scenario.fixedCostChangePct / 100);

  return {
    ...base,
    monthlyRevenue: Math.round(base.monthlyRevenue * priceMult * volumeMult),
    returnsAndDiscounts: Math.round(base.returnsAndDiscounts * priceMult * volumeMult),
    transactionsPerMonth: Math.round(base.transactionsPerMonth * volumeMult),
    cogs: Math.round(base.cogs * volumeMult * varCostMult),
    variableMarketing: Math.round(base.variableMarketing * volumeMult * varCostMult),
    packagingAndDelivery: Math.round(base.packagingAndDelivery * volumeMult * varCostMult),
    payroll: Math.round(base.payroll * fixedCostMult),
    rentAndUtilities: Math.round(base.rentAndUtilities * fixedCostMult),
    fixedMarketing: Math.round(base.fixedMarketing * fixedCostMult),
    adminAndOther: Math.round(base.adminAndOther * fixedCostMult),
  };
}

export function buildSixMonthProjection(
  baselineMetrics: BusinessMetrics,
  scenarioMetrics: BusinessMetrics,
): ProjectionMonthRow[] {
  const rows: ProjectionMonthRow[] = [];
  let baseCum = 0;
  let scenCum = 0;
  for (let m = 1; m <= 6; m += 1) {
    baseCum += baselineMetrics.cashAfterDebt;
    scenCum += scenarioMetrics.cashAfterDebt;
    rows.push({
      month: m,
      label: `Bln ${m}`,
      baselineProfit: baselineMetrics.cashAfterDebt,
      baselineCumulative: baseCum,
      scenarioProfit: scenarioMetrics.cashAfterDebt,
      scenarioCumulative: scenCum,
    });
  }
  return rows;
}

const STORAGE_KEY = 'bullscope_business_analyses_v1';
const DRAFT_KEY = 'bullscope_business_draft_v1';
const PRODUCTS_KEY = 'bullscope_business_products_v1';
const MAX_SAVED_ITEMS = 30;

export const PRODUCT_PRESETS_BY_ID: Record<string, ProductMarginItem[]> = {
  coffee_thin: [
    { id: 'p_kopi_1', name: 'Es Kopi Susu Gula Aren', unitCost: 9_500, sellingPrice: 24_000, monthlyUnits: 720, marketplaceFeePct: 12, promoDiscountPct: 8 },
    { id: 'p_kopi_2', name: 'Americano / Long Black', unitCost: 5_200, sellingPrice: 20_000, monthlyUnits: 290, marketplaceFeePct: 10, promoDiscountPct: 5 },
    { id: 'p_kopi_3', name: 'Matcha Latte', unitCost: 13_500, sellingPrice: 28_000, monthlyUnits: 220, marketplaceFeePct: 12, promoDiscountPct: 5 },
    { id: 'p_kopi_4', name: 'Croissant Butter', unitCost: 14_000, sellingPrice: 26_000, monthlyUnits: 140, marketplaceFeePct: 10, promoDiscountPct: 10 },
    { id: 'p_kopi_5', name: 'Paket Sarapan (Promo)', unitCost: 22_000, sellingPrice: 32_000, monthlyUnits: 80, marketplaceFeePct: 15, promoDiscountPct: 15 },
  ],
  online_loss: [
    { id: 'p_ol_1', name: 'Gamis Katun Premium', unitCost: 105_000, sellingPrice: 185_000, monthlyUnits: 150, marketplaceFeePct: 18, promoDiscountPct: 15 },
    { id: 'p_ol_2', name: 'Hijab Voal Motif', unitCost: 28_000, sellingPrice: 55_000, monthlyUnits: 140, marketplaceFeePct: 18, promoDiscountPct: 12 },
    { id: 'p_ol_3', name: 'Outer Linen Oversize', unitCost: 118_000, sellingPrice: 199_000, monthlyUnits: 90, marketplaceFeePct: 18, promoDiscountPct: 20 },
  ],
  agency_healthy: [
    { id: 'p_ag_1', name: 'Retainer Konten & Sosmed', unitCost: 2_200_000, sellingPrice: 8_500_000, monthlyUnits: 6, marketplaceFeePct: 0, promoDiscountPct: 0 },
    { id: 'p_ag_2', name: 'Jasa Pembuatan Website', unitCost: 3_500_000, sellingPrice: 15_000_000, monthlyUnits: 2, marketplaceFeePct: 0, promoDiscountPct: 5 },
    { id: 'p_ag_3', name: 'Manajemen Iklan Digital', unitCost: 1_200_000, sellingPrice: 5_000_000, monthlyUnits: 4, marketplaceFeePct: 0, promoDiscountPct: 0 },
  ],
  blank: [],
};

export function computeProductMargins(items: ProductMarginItem[]): ComputedProductMargin[] {
  const pre = items.map((item) => {
    const unitCost = clampNonNeg(item.unitCost);
    const sellingPrice = clampNonNeg(item.sellingPrice);
    const monthlyUnits = Math.floor(clampNonNeg(item.monthlyUnits));
    const feePct = Math.min(80, clampNonNeg(item.marketplaceFeePct));
    const discPct = Math.min(90, clampNonNeg(item.promoDiscountPct));

    const unitDiscountAmount = sellingPrice * (discPct / 100);
    const netUnitPrice = Math.max(0, sellingPrice - unitDiscountAmount);
    const unitFeeAmount = netUnitPrice * (feePct / 100);
    const unitProfit = netUnitPrice - unitCost - unitFeeAmount;
    const unitMarginPct = netUnitPrice > 0 ? (unitProfit / netUnitPrice) * 100 : 0;

    const monthlyGrossRevenue = sellingPrice * monthlyUnits;
    const monthlyDiscount = unitDiscountAmount * monthlyUnits;
    const monthlyNetRevenue = netUnitPrice * monthlyUnits;
    const monthlyCogs = unitCost * monthlyUnits;
    const monthlyFee = unitFeeAmount * monthlyUnits;
    const monthlyGrossProfit = unitProfit * monthlyUnits;

    return {
      ...item,
      unitCost,
      sellingPrice,
      monthlyUnits,
      marketplaceFeePct: feePct,
      promoDiscountPct: discPct,
      netUnitPrice,
      unitFeeAmount,
      unitDiscountAmount,
      unitProfit,
      unitMarginPct,
      monthlyGrossRevenue,
      monthlyDiscount,
      monthlyNetRevenue,
      monthlyCogs,
      monthlyFee,
      monthlyGrossProfit,
    };
  });

  const totalPositiveProfit = pre.reduce(
    (sum, p) => sum + (p.monthlyGrossProfit > 0 ? p.monthlyGrossProfit : 0),
    0,
  );
  const topProfit = pre.reduce((m, p) => Math.max(m, p.monthlyGrossProfit), 0);

  return pre.map((p) => {
    const profitSharePct =
      totalPositiveProfit > 0 && p.monthlyGrossProfit > 0
        ? (p.monthlyGrossProfit / totalPositiveProfit) * 100
        : 0;
    let statusLabel: ComputedProductMargin['statusLabel'] = 'Sehat';
    let statusSeverity: FindingSeverity = 'sehat';
    if (p.unitProfit < 0) {
      statusLabel = 'Rugi per Unit';
      statusSeverity = 'kritis';
    } else if (p.unitMarginPct < 18) {
      statusLabel = 'Margin Tipis';
      statusSeverity = 'perlu_perhatian';
    } else if (topProfit > 0 && p.monthlyGrossProfit === topProfit) {
      statusLabel = 'Untung Utama';
      statusSeverity = 'sehat';
    }
    return {
      ...p,
      profitSharePct,
      statusLabel,
      statusSeverity,
    };
  });
}

function scopedDraftKey(userId?: string | null): string | null {
  if (!userId) return null;
  const safeUid = userId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return safeUid ? `${DRAFT_KEY}_${safeUid}` : null;
}

function scopedProductsKey(userId?: string | null): string | null {
  if (!userId) return null;
  const safeUid = userId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return safeUid ? `${PRODUCTS_KEY}_${safeUid}` : null;
}

export function loadBusinessProducts(userId?: string | null): ProductMarginItem[] {
  const key = scopedProductsKey(userId);
  if (!key) {
    return PRODUCT_PRESETS_BY_ID.coffee_thin.map((p) => ({ ...p }));
  }
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage error
  }
  return PRODUCT_PRESETS_BY_ID.coffee_thin.map((p) => ({ ...p }));
}

export function saveBusinessProducts(items: ProductMarginItem[], userId?: string | null): void {
  const key = scopedProductsKey(userId);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore quota error
  }
}

export function computeTargetProfitPlan(
  input: BusinessAnalysisInput,
  metrics: BusinessMetrics,
  targetMonthlyProfit: number,
  includeDebtPayment: boolean,
): TargetProfitPlan {
  const goal = clampNonNeg(targetMonthlyProfit);
  const fixedNeeded = metrics.totalFixedCost + (includeDebtPayment ? clampNonNeg(input.monthlyDebtPayment) : 0);
  const cmr = metrics.contributionMarginRatio;

  if (metrics.netRevenue <= 0 || cmr <= 0.01) {
    return {
      targetMonthlyProfit: goal,
      includeDebtPayment,
      requiredRevenue: null,
      revenueGap: null,
      requiredTransactions: null,
      requiredTransactionsPerDay: null,
      transactionsGap: null,
      withPriceUp5Revenue: null,
      withCogsDown5Revenue: null,
      isFeasible: false,
      note: 'Margin kontribusi saat ini masih nol atau negatif. Perbaiki harga jual atau turunkan HPP terlebih dahulu sebelum menghitung target omzet.',
    };
  }

  const requiredRevenue = (fixedNeeded + goal) / cmr;
  const revenueGap = requiredRevenue - metrics.netRevenue;
  const requiredTransactions =
    metrics.aov !== null && metrics.aov > 0 ? Math.ceil(requiredRevenue / metrics.aov) : null;
  const requiredTransactionsPerDay =
    requiredTransactions !== null ? Math.ceil(requiredTransactions / 30) : null;
  const transactionsGap =
    requiredTransactions !== null ? requiredTransactions - Math.floor(clampNonNeg(input.transactionsPerMonth)) : null;

  // Sensitivitas: jika harga naik 5% -> revenue naik 5% pada biaya variabel tetap
  const revUp5 = metrics.netRevenue * 1.05;
  const cmrPriceUp5 = (revUp5 - metrics.totalVariableCost) / revUp5;
  const withPriceUp5Revenue = cmrPriceUp5 > 0.01 ? (fixedNeeded + goal) / cmrPriceUp5 : null;

  // Sensitivitas: jika HPP turun 5%
  const varDown5 = Math.max(0, metrics.totalVariableCost - clampNonNeg(input.cogs) * 0.05);
  const cmrCogsDown5 = (metrics.netRevenue - varDown5) / metrics.netRevenue;
  const withCogsDown5Revenue = cmrCogsDown5 > 0.01 ? (fixedNeeded + goal) / cmrCogsDown5 : null;

  return {
    targetMonthlyProfit: goal,
    includeDebtPayment,
    requiredRevenue,
    revenueGap,
    requiredTransactions,
    requiredTransactionsPerDay,
    transactionsGap,
    withPriceUp5Revenue,
    withCogsDown5Revenue,
    isFeasible: true,
    note:
      revenueGap <= 0
        ? 'Target laba ini sudah tercapai dengan omzet saat ini. Pertahankan efisiensi biaya dan cadangan kas.'
        : `Untuk mencapai target laba ${formatMoney(goal, input.currency)}/bulan, usaha perlu menaikkan omzet bersih sebesar ${formatMoney(revenueGap, input.currency)}/bulan.`,
  };
}

export function buildSensitivityMatrix(input: BusinessAnalysisInput): {
  priceSteps: number[];
  volumeSteps: number[];
  rows: SensitivityCell[][];
} {
  const priceSteps = [-10, -5, 0, 5, 10];
  const volumeSteps = [-20, -10, 0, 10, 20];
  const rows = priceSteps.map((p) =>
    volumeSteps.map((v) => {
      const simInput = applyWhatIfScenario(input, {
        priceChangePct: p,
        volumeChangePct: v,
        variableCostChangePct: 0,
        fixedCostChangePct: 0,
      });
      const m = computeBusinessMetrics(simInput);
      return {
        priceDeltaPct: p,
        volumeDeltaPct: v,
        operatingProfit: m.operatingProfit,
        operatingMarginPct: m.operatingMarginPct,
        cashAfterDebt: m.cashAfterDebt,
      };
    }),
  );
  return { priceSteps, volumeSteps, rows };
}

export function buildCashflowForecast(
  input: BusinessAnalysisInput,
  baseMetrics: BusinessMetrics,
  months: 6 | 12,
  monthlyGrowthPct: number,
): CashflowForecastRow[] {
  const growth = Number.isFinite(monthlyGrowthPct) ? monthlyGrowthPct / 100 : 0;
  const rows: CashflowForecastRow[] = [];
  let runningCash = clampNonNeg(input.cashOnHand);
  let cumulativeProfit = 0;
  let cashOutHit = false;
  let paybackHit = false;

  for (let m = 1; m <= months; m += 1) {
    const mult = Math.pow(1 + growth, m - 1);
    const rev = baseMetrics.netRevenue * mult;
    const varCost = baseMetrics.totalVariableCost * mult;
    const opProfit = rev - varCost - baseMetrics.totalFixedCost;
    const cashFlow = opProfit - clampNonNeg(input.monthlyDebtPayment);
    runningCash += cashFlow;
    cumulativeProfit += cashFlow;

    const isCashOut = !cashOutHit && runningCash < 0;
    if (isCashOut) cashOutHit = true;

    const isPaybackReached =
      !paybackHit && input.initialInvestment > 0 && cumulativeProfit >= input.initialInvestment;
    if (isPaybackReached) paybackHit = true;

    rows.push({
      month: m,
      label: `Bln ${m}`,
      netRevenue: rev,
      operatingProfit: opProfit,
      cashAfterDebt: cashFlow,
      endingCash: runningCash,
      isCashOut,
      isPaybackReached,
    });
  }
  return rows;
}

export function buildHealthChecklist(
  input: BusinessAnalysisInput,
  metrics: BusinessMetrics,
): HealthChecklistItem[] {
  const b = SECTOR_BENCHMARKS[input.sector] || SECTOR_BENCHMARKS.general;
  const hasRev = metrics.netRevenue > 0;

  return [
    {
      id: 'chk-profit',
      category: 'Profitabilitas',
      label: 'Operasional sudah menghasilkan laba positif',
      passed: hasRev && metrics.operatingProfit > 0,
      statusText: hasRev && metrics.operatingProfit > 0 ? 'Terpenuhi' : 'Belum',
      note:
        metrics.operatingProfit > 0
          ? `Laba operasional ${formatMoney(metrics.operatingProfit, input.currency)}/bln.`
          : 'Usaha belum menutup seluruh biaya tetap & variabel.',
    },
    {
      id: 'chk-bep',
      category: 'Titik Impas',
      label: 'Omzet sudah melewati Titik Impas (BEP) ≥ 15%',
      passed: metrics.marginOfSafetyPct !== null && metrics.marginOfSafetyPct >= 15,
      statusText: metrics.marginOfSafetyPct !== null && metrics.marginOfSafetyPct >= 15 ? 'Terpenuhi' : 'Rawan',
      note:
        metrics.marginOfSafetyPct !== null
          ? `Bantalan keamanan saat ini ${formatPct(metrics.marginOfSafetyPct)}.`
          : 'Belum bisa menghitung bantalan keamanan.',
    },
    {
      id: 'chk-gm',
      category: 'Harga & HPP',
      label: `Margin kotor memenuhi patokan ${b.label} (≥ ${b.grossMarginTargetPct}%)`,
      passed: hasRev && metrics.grossMarginPct >= b.grossMarginTargetPct,
      statusText: hasRev && metrics.grossMarginPct >= b.grossMarginTargetPct ? 'Terpenuhi' : 'Perlu naik',
      note: `Margin kotor saat ini ${formatPct(metrics.grossMarginPct)}.`,
    },
    {
      id: 'chk-disc',
      category: 'Diskon',
      label: `Diskon & retur terkendali (≤ ${b.maxDiscountPct}%)`,
      passed: hasRev && metrics.discountRatioPct <= b.maxDiscountPct,
      statusText: hasRev && metrics.discountRatioPct <= b.maxDiscountPct ? 'Terpenuhi' : 'Terlalu tinggi',
      note: `Saat ini ${formatPct(metrics.discountRatioPct)} dari omzet kotor.`,
    },
    {
      id: 'chk-cash-pos',
      category: 'Arus Kas',
      label: 'Sisa kas bersih positif setelah cicilan pinjaman',
      passed: hasRev && metrics.cashAfterDebt >= 0,
      statusText: hasRev && metrics.cashAfterDebt >= 0 ? 'Terpenuhi' : 'Defisit',
      note: `Arus kas bersih ${formatMoney(metrics.cashAfterDebt, input.currency)}/bln.`,
    },
    {
      id: 'chk-reserve',
      category: 'Dana Darurat',
      label: 'Saldo kas cukup menutup ≥ 3 bulan biaya tetap',
      passed: metrics.emergencyFundMonths !== null && metrics.emergencyFundMonths >= 3,
      statusText:
        metrics.emergencyFundMonths !== null && metrics.emergencyFundMonths >= 3 ? 'Terpenuhi' : 'Kurang',
      note:
        metrics.emergencyFundMonths !== null
          ? `Cadangan kas setara ${metrics.emergencyFundMonths.toFixed(1)} bulan biaya tetap.`
          : 'Isi biaya tetap dan saldo kas untuk menilai cadangan.',
    },
    {
      id: 'chk-dscr',
      category: 'Hutang',
      label: 'Kemampuan bayar cicilan aman (DSCR ≥ 1.5x atau tanpa hutang)',
      passed: input.monthlyDebtPayment === 0 || (metrics.dscr !== null && metrics.dscr >= 1.5),
      statusText:
        input.monthlyDebtPayment === 0
          ? 'Tanpa hutang'
          : metrics.dscr !== null && metrics.dscr >= 1.5
          ? 'Aman'
          : 'Ketat',
      note:
        input.monthlyDebtPayment === 0
          ? 'Tidak ada beban cicilan bulanan.'
          : metrics.dscr !== null
          ? `Rasio laba terhadap cicilan: ${metrics.dscr.toFixed(2)}x.`
          : 'Cicilan belum tertutup laba.',
    },
    {
      id: 'chk-ar',
      category: 'Piutang',
      label: 'Piutang pelanggan terkendali (< 30% omzet bulanan)',
      passed: input.receivables === 0 || (hasRev && input.receivables < metrics.netRevenue * 0.3),
      statusText:
        input.receivables === 0 || (hasRev && input.receivables < metrics.netRevenue * 0.3)
          ? 'Terpenuhi'
          : 'Tertahan',
      note: `Piutang saat ini ${formatMoney(input.receivables, input.currency)}.`,
    },
  ];
}

export function buildWhatsAppSummary(
  input: BusinessAnalysisInput,
  metrics: BusinessMetrics,
  actions: ActionPlanItem[],
): string {
  const cur = input.currency;
  const topActions = actions.slice(0, 3).map((a, i) => `${i + 1}. ${a.title} (${a.impactLabel})`).join('\n');
  const lines = [
    `*RINGKASAN ANALISA BISNIS*`,
    `Usaha: ${input.businessName || 'Usaha Tanpa Nama'}`,
    `Sektor: ${SECTOR_BENCHMARKS[input.sector]?.label || input.sector}`,
    `Periode: ${input.periodLabel || 'Bulan Berjalan'}`,
    ``,
    `Status: *${metrics.verdictTitle}*`,
    `• Omzet Bersih: ${formatMoney(metrics.netRevenue, cur)}`,
    `• Laba Kotor: ${formatMoney(metrics.grossProfit, cur)} (${formatPct(metrics.grossMarginPct)})`,
    `• Laba Operasional: ${formatMoney(metrics.operatingProfit, cur)} (${formatPct(metrics.operatingMarginPct)})`,
    `• Sisa Kas Setelah Cicilan: ${formatMoney(metrics.cashAfterDebt, cur)}`,
    `• Titik Impas (BEP): ${metrics.breakEvenRevenue !== null ? formatMoney(metrics.breakEvenRevenue, cur) : 'Tidak tercapai'}`,
    `• Pos Biaya Terbesar: ${metrics.biggestCostLabel} (${formatPct(metrics.biggestCostPct)})`,
  ];
  if (topActions) {
    lines.push('', '*Prioritas Perbaikan:*', topActions);
  }
  return lines.join('\n');
}

export interface BusinessBackupPayload {
  version: 1;
  exportedAt: string;
  draft: BusinessAnalysisInput;
  products: ProductMarginItem[];
  savedSnapshots: SavedBusinessAnalysis[];
}

export function exportBusinessBackupJson(
  draft: BusinessAnalysisInput,
  products: ProductMarginItem[],
  savedSnapshots: SavedBusinessAnalysis[],
): string {
  const payload: BusinessBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    draft,
    products,
    savedSnapshots,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBusinessBackupJson(raw: string): BusinessBackupPayload | null {
  try {
    const parsed = JSON.parse(raw) as Partial<BusinessBackupPayload>;
    if (!parsed || typeof parsed !== 'object' || !parsed.draft) return null;
    return {
      version: 1,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      draft: { ...BUSINESS_PRESETS[0].input, ...parsed.draft },
      products: Array.isArray(parsed.products) ? parsed.products : [],
      savedSnapshots: Array.isArray(parsed.savedSnapshots) ? parsed.savedSnapshots.slice(0, MAX_SAVED_ITEMS) : [],
    };
  } catch {
    return null;
  }
}

export function loadBusinessDraft(userId?: string | null): BusinessAnalysisInput {
  const key = scopedDraftKey(userId);
  if (!key) {
    return { ...BUSINESS_PRESETS[0].input };
  }
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<BusinessAnalysisInput>;
      if (parsed && typeof parsed === 'object') {
        return {
          ...BUSINESS_PRESETS[0].input,
          ...parsed,
        };
      }
    }
  } catch {
    // Ignore storage error
  }
  return { ...BUSINESS_PRESETS[0].input };
}

export function saveBusinessDraft(input: BusinessAnalysisInput, userId?: string | null): void {
  const key = scopedDraftKey(userId);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(input));
  } catch {
    // Ignore quota error
  }
}

export function listSavedBusinessAnalyses(): SavedBusinessAnalysis[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_SAVED_ITEMS);
  } catch {
    return [];
  }
}

export function saveBusinessAnalysisSnapshot(
  input: BusinessAnalysisInput,
  metrics: BusinessMetrics,
  completedActionIds: string[],
  products?: ProductMarginItem[],
): SavedBusinessAnalysis[] {
  const entry: SavedBusinessAnalysis = {
    id: `biz_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    savedAt: new Date().toISOString(),
    input: {
      ...input,
      businessName: input.businessName.trim() || 'Usaha Tanpa Nama',
      periodLabel: input.periodLabel.trim() || currentMonthLabel(),
    },
    products: products ? products.map((p) => ({ ...p })) : undefined,
    completedActionIds: Array.from(new Set(completedActionIds)),
    summary: {
      netRevenue: metrics.netRevenue,
      operatingProfit: metrics.operatingProfit,
      cashAfterDebt: metrics.cashAfterDebt,
      operatingMarginPct: metrics.operatingMarginPct,
      verdict: metrics.verdict,
      verdictTitle: metrics.verdictTitle,
    },
  };
  const next = [entry, ...listSavedBusinessAnalyses()].slice(0, MAX_SAVED_ITEMS);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota error
  }
  return next;
}

export function replaceSavedBusinessAnalyses(items: SavedBusinessAnalysis[]): SavedBusinessAnalysis[] {
  const next = items.slice(0, MAX_SAVED_ITEMS);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota error
  }
  return next;
}

export function deleteBusinessAnalysisSnapshot(id: string): SavedBusinessAnalysis[] {
  const next = listSavedBusinessAnalyses().filter((item) => item.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota error
  }
  return next;
}

function csvCell(val: string | number): string {
  const s = String(val);
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildAnalysisCsv(
  input: BusinessAnalysisInput,
  metrics: BusinessMetrics,
  actions: ActionPlanItem[],
  products?: ComputedProductMargin[],
): string {
  const lines: Array<[string, string | number, string | number]> = [
    ['Bagian', 'Item', 'Nilai'],
    ['Profil', 'Nama Usaha', input.businessName || 'Usaha Tanpa Nama'],
    ['Profil', 'Sektor', SECTOR_BENCHMARKS[input.sector]?.label || input.sector],
    ['Profil', 'Periode', input.periodLabel],
    ['Profil', 'Mata Uang', input.currency],
    ['Ringkasan', 'Status', metrics.verdictTitle],
    ['Laba Rugi', 'Omzet Kotor + Pendapatan Lain', metrics.grossRevenue],
    ['Laba Rugi', 'Diskon & Retur', -input.returnsAndDiscounts],
    ['Laba Rugi', 'Omzet Bersih', metrics.netRevenue],
    ['Laba Rugi', 'Total Biaya Variabel (HPP, Komisi, Kemasan)', -metrics.totalVariableCost],
    ['Laba Rugi', 'Laba Kotor', metrics.grossProfit],
    ['Laba Rugi', 'Margin Kotor (%)', metrics.grossMarginPct.toFixed(2)],
    ['Laba Rugi', 'Total Biaya Tetap (Gaji, Sewa, Iklan Tetap, Admin)', -metrics.totalFixedCost],
    ['Laba Rugi', 'Laba / Rugi Operasional', metrics.operatingProfit],
    ['Laba Rugi', 'Margin Operasional (%)', metrics.operatingMarginPct.toFixed(2)],
    ['Arus Kas', 'Cicilan Hutang Bulanan', -input.monthlyDebtPayment],
    ['Arus Kas', 'Sisa Kas Bersih Setelah Cicilan', metrics.cashAfterDebt],
    ['Titik Impas', 'BEP Omzet Operasional', metrics.breakEvenRevenue ?? 'Tidak tercapai'],
    ['Titik Impas', 'Bantalan Keamanan (%)', metrics.marginOfSafetyPct !== null ? metrics.marginOfSafetyPct.toFixed(2) : '-'],
    ['Kas & Modal', 'Modal Kerja Bersih', metrics.workingCapital],
    ['Kas & Modal', 'Dana Darurat (Bulan Biaya Tetap)', metrics.emergencyFundMonths !== null ? metrics.emergencyFundMonths.toFixed(1) : '-'],
    ['Kas & Modal', 'Ketahanan Kas (Bulan)', metrics.cashRunwayMonths !== null ? metrics.cashRunwayMonths.toFixed(1) : 'Aman (Kas Positif)'],
    ['Kas & Modal', 'Estimasi Balik Modal (Bulan)', metrics.paybackMonths !== null ? metrics.paybackMonths.toFixed(1) : '-'],
    ['Rasio', 'DSCR (Cakupan Cicilan)', metrics.dscr !== null ? `${metrics.dscr.toFixed(2)}x` : 'Tanpa cicilan'],
    ['Siklus Kas', 'Umur Stok / DIO (Hari)', metrics.dioDays !== null ? metrics.dioDays.toFixed(0) : '-'],
    ['Siklus Kas', 'Umur Piutang / DSO (Hari)', metrics.dsoDays !== null ? metrics.dsoDays.toFixed(0) : '-'],
    ['Siklus Kas', 'Umur Hutang Supplier / DPO (Hari)', metrics.dpoDays !== null ? metrics.dpoDays.toFixed(0) : '-'],
    ['Siklus Kas', 'Siklus Konversi Kas / CCC (Hari)', metrics.cashConversionDays !== null ? metrics.cashConversionDays.toFixed(0) : '-'],
  ];

  if (products && products.length > 0) {
    products.forEach((p) => {
      lines.push([
        `Produk (${p.statusLabel})`,
        `${p.name} — ${p.monthlyUnits} unit`,
        `Laba/unit ${Math.round(p.unitProfit)} | Margin ${p.unitMarginPct.toFixed(1)}% | Total ${Math.round(p.monthlyGrossProfit)}`,
      ]);
    });
  }

  actions.forEach((act, idx) => {
    lines.push([
      `Rencana ${idx + 1} (${act.priority})`,
      act.title,
      act.impactLabel,
    ]);
  });

  return lines.map((row) => row.map(csvCell).join(',')).join('\n');
}
