export interface MacroHistoricalPoint {
  year: number;
  inflationPct: number;
  cpiIndex: number;
  policyRatePct: number;
  m2GrowthPct: number;
  gdpGrowthPct: number;
  unemploymentPct: number;
}

export interface DemographicAgeGroup {
  group: string;
  malePct: number;
  femalePct: number;
}

export interface LaborSectorBreakdown {
  sector: 'services' | 'industry' | 'agriculture';
  labelId: string;
  labelEn: string;
  sharePct: number;
}

export interface MacroCountryMetrics {
  policyRatePct: number;
  policyRateLabel: string;
  centralBank: string;
  policyStance: 'dovish' | 'neutral' | 'hawkish';
  policyScore: number; // -100 (very dovish) to +100 (very hawkish)
  inflationPct: number;
  inflationTargetPct: number;
  coreInflationPct: number;
  cpiIndex: number;
  cpiBaseYear: string;
  m2SupplyUsdB: number;
  m2GrowthYoyPct: number;
  m2ToGdpPct: number;
  bond10yPct: number;
  gdpUsdB: number;
  gdpGrowthPct: number;
  gdpPerCapitaUsd: number;
  unemploymentPct: number;
  laborParticipationPct: number;
  debtToGdpPct: number;
  fiscalBalancePct: number;
  currentAccountPctGdp: number;
  fxPerUsd: number;
  fxChange1dPct?: number;
  fxPair: string;
}

export interface MacroDemographics {
  populationTotal: number;
  populationGrowthPct: number;
  medianAge: number;
  fertilityRate: number;
  lifeExpectancy: number;
  urbanizationPct: number;
  workingAgePct: number; // 15-64
  youthPct: number; // 0-14
  elderlyPct: number; // 65+
  dependencyRatio: number;
  giniIndex: number;
  literacyPct: number;
  dividendPhaseId: string;
  dividendPhaseEn: string;
  agePyramid: DemographicAgeGroup[];
  laborSectors: LaborSectorBreakdown[];
}

export interface MacroCountrySnapshot {
  code: string; // ISO2: ID, US, JP, etc.
  iso3: string; // ISO3 for World Bank API
  flag: string;
  nameId: string;
  nameEn: string;
  regionId: string;
  regionEn: string;
  currencyCode: string;
  currencySymbol: string;
  metrics: MacroCountryMetrics;
  demographics: MacroDemographics;
  history: MacroHistoricalPoint[];
  highlightsId: string[];
  highlightsEn: string[];
  liveFields: string[];
  sourceNote: string;
  dataYear: number;
  updatedAt: string;
}

export interface MacroComparisonRow {
  code: string;
  iso3: string;
  flag: string;
  nameId: string;
  nameEn: string;
  currencyCode: string;
  policyRatePct: number;
  inflationPct: number;
  realRatePct: number;
  m2GrowthYoyPct: number;
  gdpGrowthPct: number;
  unemploymentPct: number;
  bond10yPct: number;
  debtToGdpPct: number;
  medianAge: number;
  populationTotal: number;
  policyStance: 'dovish' | 'neutral' | 'hawkish';
}

export interface MacroAiMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  engineLabel?: string;
  createdAt: string;
}
