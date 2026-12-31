export interface MatchMarketOdds {
  home: number;
  draw: number;
  away: number;
  over25: number;
  under25: number;
  bttsYes: number;
  bttsNo: number;
}

export interface MatchAnalysisInput {
  id: string;
  leagueName: string;
  homeTeam: string;
  awayTeam: string;
  homeGoalsFor: number;
  homeGoalsAgainst: number;
  awayGoalsFor: number;
  awayGoalsAgainst: number;
  leagueAvgGoalsPerTeam: number;
  homeAdvantage: number;
  homeFormPct: number;
  awayFormPct: number;
  homeSquadPct: number;
  awaySquadPct: number;
  dixonColesRho: number;
  odds: MatchMarketOdds;

  // ---- FIELD LANJUTAN (opsional, backward-compatible) ----
  /** xG per 90 home/away untuk kalibrasi intensitas serangan */
  homeXgForPer90?: number;
  homeXgAgainstPer90?: number;
  awayXgForPer90?: number;
  awayXgAgainstPer90?: number;
  /** Form 5 laga terakhir dengan bobot menurun (terbaru paling berbobot) */
  homeForm?: TeamFormEntry[];
  awayForm?: TeamFormEntry[];
  /** Rekor head-to-head */
  headToHead?: HeadToHeadRecord;
  /** Konteks skuad lanjutan (absensi, rotasi, kelelahan) */
  homeSquad?: SquadContext;
  awaySquad?: SquadContext;
  /** Konteks laga: kepentingan, cuaca, derby, dll */
  matchContext?: MatchContextInput;
  /** Statistik tim lanjutan */
  homeAdvanced?: TeamAdvancedStats;
  awayAdvanced?: TeamAdvancedStats;
}

export interface ScoreCell {
  home: number;
  away: number;
  prob: number; // 0..1
}

export interface MarketOptionAnalysis {
  key: string;
  group: '1X2' | 'O/U 2.5' | 'BTTS' | 'Double Chance' | 'DNB';
  label: string;
  modelProb: number; // 0..1
  fairModelOdds: number;
  marketOdds: number;
  impliedProb: number; // 0..1
  noVigMarketProb: number; // 0..1
  edgeVsImpliedPct: number;
  edgeVsNoVigPct: number;
  evPct: number;
  quarterKellyPct: number; // 0..5 capped educational reference
  signal: 'value' | 'fair' | 'negative';
}

export interface OverUnderLine {
  line: number;
  overProb: number;
  underProb: number;
  overFairOdds: number;
  underFairOdds: number;
}

export interface AsianHandicapLine {
  line: number; // Home handicap e.g. -1.5, -1, -0.5, 0, +0.5, +1, +1.5
  label: string;
  homeWinProb: number;
  pushProb: number;
  homeLossProb: number;
  homeFairOdds: number; // Accounting for push refund
  awayFairOdds: number;
}

export interface MatchGoalBar {
  goalsLabel: string;
  homeProb: number;
  awayProb: number;
}

export interface MatchAnalysisSummary {
  leanLabel: string;
  leanConfidence: 'Tinggi' | 'Moderat' | 'Tipis / Rawan Seri';
  tempoLabel: 'Rendah (Defensif)' | 'Sedang' | 'Tinggi (Terbuka)';
  bestValueOption: MarketOptionAnalysis | null;
  bulletNotes: string[];
}

export interface MatchAnalysisResult {
  lambdaHome: number;
  lambdaAway: number;
  expectedTotalGoals: number;
  matrix: number[][]; // 7x7 normalized probabilities
  topScores: ScoreCell[];
  goalBars: MatchGoalBar[];
  pHome: number;
  pDraw: number;
  pAway: number;
  pBttsYes: number;
  pBttsNo: number;
  pHomeCleanSheet: number;
  pAwayCleanSheet: number;
  overUnderLines: OverUnderLine[];
  asianHandicaps: AsianHandicapLine[];
  margin1x2Pct: number;
  marginOu25Pct: number;
  marginBttsPct: number;
  marketOptions: MarketOptionAnalysis[];
  doubleChance: Array<{ key: string; label: string; prob: number; fairOdds: number }>;
  drawNoBet: Array<{ key: string; label: string; prob: number; fairOdds: number }>;
  summary: MatchAnalysisSummary;
}

export interface ParlayLeg {
  id: string;
  matchId: string;
  matchLabel: string;
  marketLabel: string;
  modelProb: number; // 0..1
  marketOdds: number;
  noVigProb?: number; // 0..1
}

export interface ParlaySimulationPoint {
  ticket: number;
  bankroll: number;
}

export interface ParlayAnalysisResult {
  legCount: number;
  combinedOdds: number;
  combinedModelProb: number; // 0..1
  combinedImpliedProb: number; // 0..1
  combinedNoVigProb: number; // 0..1
  compoundMarginEdgePct: number; // Effective market margin % across legs
  evPct: number;
  potentialPayout: number;
  potentialProfit: number;
  expectedPayout: number;
  expectedProfit: number;
  breakEvenHitRatePct: number;
  oneInNTickets: number | null;
  hasCorrelatedLegs: boolean;
  correlatedMatches: string[];
  riskTier: 'Rendah' | 'Menengah' | 'Tinggi' | 'Ekstrem';
  sampleBankrollPath: ParlaySimulationPoint[];
  mcHitsOutOf1000: number;
}

export const MATCH_SCENARIO_PRESETS: MatchAnalysisInput[] = [
  {
    id: 'preset-balanced',
    leagueName: 'Contoh Skenario · Duel Berimbang',
    homeTeam: 'Tim Kandang A',
    awayTeam: 'Tim Tandang B',
    homeGoalsFor: 1.55,
    homeGoalsAgainst: 1.15,
    awayGoalsFor: 1.4,
    awayGoalsAgainst: 1.25,
    leagueAvgGoalsPerTeam: 1.35,
    homeAdvantage: 1.12,
    homeFormPct: 4,
    awayFormPct: 0,
    homeSquadPct: 0,
    awaySquadPct: -5,
    dixonColesRho: -0.08,
    odds: {
      home: 2.15,
      draw: 3.35,
      away: 3.45,
      over25: 1.92,
      under25: 1.94,
      bttsYes: 1.76,
      bttsNo: 2.05,
    },
  },
  {
    id: 'preset-dominant',
    leagueName: 'Contoh Skenario · Dominasi Kandang',
    homeTeam: 'Tim Favorit X',
    awayTeam: 'Tim Bertahan Y',
    homeGoalsFor: 2.25,
    homeGoalsAgainst: 0.75,
    awayGoalsFor: 0.85,
    awayGoalsAgainst: 1.75,
    leagueAvgGoalsPerTeam: 1.35,
    homeAdvantage: 1.14,
    homeFormPct: 6,
    awayFormPct: -4,
    homeSquadPct: 0,
    awaySquadPct: -8,
    dixonColesRho: -0.08,
    odds: {
      home: 1.42,
      draw: 4.6,
      away: 7.5,
      over25: 1.72,
      under25: 2.15,
      bttsYes: 2.05,
      bttsNo: 1.78,
    },
  },
  {
    id: 'preset-highscoring',
    leagueName: 'Contoh Skenario · Laga Terbuka / Tempo Tinggi',
    homeTeam: 'Tim Menyerang P',
    awayTeam: 'Tim Menyerang Q',
    homeGoalsFor: 2.1,
    homeGoalsAgainst: 1.65,
    awayGoalsFor: 1.95,
    awayGoalsAgainst: 1.7,
    leagueAvgGoalsPerTeam: 1.45,
    homeAdvantage: 1.09,
    homeFormPct: 5,
    awayFormPct: 5,
    homeSquadPct: 0,
    awaySquadPct: 0,
    dixonColesRho: -0.04,
    odds: {
      home: 2.1,
      draw: 3.7,
      away: 3.25,
      over25: 1.56,
      under25: 2.45,
      bttsYes: 1.52,
      bttsNo: 2.55,
    },
  },
  {
    id: 'preset-defensive',
    leagueName: 'Contoh Skenario · Ketat & Minim Gol',
    homeTeam: 'Tim Taktis M',
    awayTeam: 'Tim Disiplin N',
    homeGoalsFor: 1.05,
    homeGoalsAgainst: 0.72,
    awayGoalsFor: 0.92,
    awayGoalsAgainst: 0.85,
    leagueAvgGoalsPerTeam: 1.28,
    homeAdvantage: 1.1,
    homeFormPct: 0,
    awayFormPct: 2,
    homeSquadPct: -5,
    awaySquadPct: 0,
    dixonColesRho: -0.1,
    odds: {
      home: 2.38,
      draw: 2.95,
      away: 3.35,
      over25: 2.42,
      under25: 1.58,
      bttsYes: 2.12,
      bttsNo: 1.72,
    },
  },
];

const MAX_GOALS = 6; // Matrix covers 0..6 goals per side (7x7)

function factorial(n: number): number {
  let res = 1;
  for (let i = 2; i <= n; i += 1) res *= i;
  return res;
}

function poissonPmf(lambda: number, k: number): number {
  return (Math.exp(-lambda) * Math.pow(lambda, k)) / factorial(k);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function safeFairOdds(prob: number): number {
  if (prob <= 1e-6) return 999;
  return 1 / prob;
}

function dixonColesTau(i: number, j: number, lH: number, lA: number, rho: number): number {
  if (i === 0 && j === 0) return Math.max(0.01, 1 - lH * lA * rho);
  if (i === 0 && j === 1) return Math.max(0.01, 1 + lH * rho);
  if (i === 1 && j === 0) return Math.max(0.01, 1 + lA * rho);
  if (i === 1 && j === 1) return Math.max(0.01, 1 - rho);
  return 1;
}

function buildGroupAnalysis(
  group: MarketOptionAnalysis['group'],
  entries: Array<{ key: string; label: string; modelProb: number; odds: number }>,
): { options: MarketOptionAnalysis[]; marginPct: number } {
  const safeEntries = entries.map((e) => ({
    ...e,
    odds: Math.max(1.01, e.odds),
  }));
  const impliedSum = safeEntries.reduce((acc, e) => acc + 1 / e.odds, 0);
  const marginPct = (impliedSum - 1) * 100;

  const options: MarketOptionAnalysis[] = safeEntries.map((e) => {
    const impliedProb = 1 / e.odds;
    const noVigMarketProb = impliedSum > 0 ? impliedProb / impliedSum : impliedProb;
    const edgeVsImpliedPct = (e.modelProb - impliedProb) * 100;
    const edgeVsNoVigPct = (e.modelProb - noVigMarketProb) * 100;
    const evPct = (e.modelProb * e.odds - 1) * 100;
    const fullKelly = (e.modelProb * e.odds - 1) / (e.odds - 1);
    const quarterKellyPct = evPct > 0 ? clamp(fullKelly * 0.25 * 100, 0, 5) : 0;
    const signal: MarketOptionAnalysis['signal'] =
      evPct >= 3 ? 'value' : evPct >= -1.5 ? 'fair' : 'negative';

    return {
      key: e.key,
      group,
      label: e.label,
      modelProb: e.modelProb,
      fairModelOdds: safeFairOdds(e.modelProb),
      marketOdds: e.odds,
      impliedProb,
      noVigMarketProb,
      edgeVsImpliedPct,
      edgeVsNoVigPct,
      evPct,
      quarterKellyPct,
      signal,
    };
  });

  return { options, marginPct };
}

export function analyzeFootballMatch(input: MatchAnalysisInput): MatchAnalysisResult {
  const leagueAvg = clamp(input.leagueAvgGoalsPerTeam || 1.35, 0.7, 2.5);
  const homeAtk = clamp(input.homeGoalsFor / leagueAvg, 0.25, 3.0);
  const homeDef = clamp(input.homeGoalsAgainst / leagueAvg, 0.25, 3.0);
  const awayAtk = clamp(input.awayGoalsFor / leagueAvg, 0.25, 3.0);
  const awayDef = clamp(input.awayGoalsAgainst / leagueAvg, 0.25, 3.0);

  const homeAdv = clamp(input.homeAdvantage, 0.9, 1.4);
  const homeMod = clamp(1 + input.homeFormPct / 100, 0.65, 1.35) * clamp(1 + input.homeSquadPct / 100, 0.65, 1.25);
  const awayMod = clamp(1 + input.awayFormPct / 100, 0.65, 1.35) * clamp(1 + input.awaySquadPct / 100, 0.65, 1.25);

  const lambdaHome = clamp(leagueAvg * homeAtk * awayDef * homeAdv * homeMod, 0.2, 4.6);
  const lambdaAway = clamp(leagueAvg * awayAtk * homeDef * awayMod, 0.2, 4.6);
  const rho = clamp(input.dixonColesRho, -0.2, 0.12);

  // Build & normalize 7x7 Poisson + Dixon-Coles matrix
  const rawMatrix: number[][] = [];
  let totalProb = 0;
  for (let i = 0; i <= MAX_GOALS; i += 1) {
    const row: number[] = [];
    for (let j = 0; j <= MAX_GOALS; j += 1) {
      const p =
        poissonPmf(lambdaHome, i) *
        poissonPmf(lambdaAway, j) *
        dixonColesTau(i, j, lambdaHome, lambdaAway, rho);
      row.push(p);
      totalProb += p;
    }
    rawMatrix.push(row);
  }

  const matrix = rawMatrix.map((row) => row.map((v) => v / Math.max(1e-9, totalProb)));

  let pHome = 0;
  let pDraw = 0;
  let pAway = 0;
  let pBttsYes = 0;
  let pHomeCleanSheet = 0;
  let pAwayCleanSheet = 0;
  const allScores: ScoreCell[] = [];
  const homeGoalMarg = new Array<number>(MAX_GOALS + 1).fill(0);
  const awayGoalMarg = new Array<number>(MAX_GOALS + 1).fill(0);

  for (let i = 0; i <= MAX_GOALS; i += 1) {
    for (let j = 0; j <= MAX_GOALS; j += 1) {
      const p = matrix[i][j];
      allScores.push({ home: i, away: j, prob: p });
      homeGoalMarg[i] += p;
      awayGoalMarg[j] += p;
      if (i > j) pHome += p;
      else if (i === j) pDraw += p;
      else pAway += p;
      if (i > 0 && j > 0) pBttsYes += p;
      if (j === 0) pHomeCleanSheet += p;
      if (i === 0) pAwayCleanSheet += p;
    }
  }

  const pBttsNo = 1 - pBttsYes;
  const topScores = [...allScores].sort((a, b) => b.prob - a.prob).slice(0, 6);

  const goalBars: MatchGoalBar[] = [];
  for (let g = 0; g <= 4; g += 1) {
    goalBars.push({ goalsLabel: `${g}`, homeProb: homeGoalMarg[g], awayProb: awayGoalMarg[g] });
  }
  goalBars.push({
    goalsLabel: '5+',
    homeProb: homeGoalMarg[5] + homeGoalMarg[6],
    awayProb: awayGoalMarg[5] + awayGoalMarg[6],
  });

  // Over/Under lines
  const overUnderLines: OverUnderLine[] = [0.5, 1.5, 2.5, 3.5, 4.5].map((line) => {
    let overProb = 0;
    for (let i = 0; i <= MAX_GOALS; i += 1) {
      for (let j = 0; j <= MAX_GOALS; j += 1) {
        if (i + j > line) overProb += matrix[i][j];
      }
    }
    const underProb = Math.max(0, 1 - overProb);
    return {
      line,
      overProb,
      underProb,
      overFairOdds: safeFairOdds(overProb),
      underFairOdds: safeFairOdds(underProb),
    };
  });

  // Asian Handicap lines (Home perspective)
  const asianHandicaps: AsianHandicapLine[] = [-1.5, -1.0, -0.5, 0, 0.5, 1.0, 1.5].map((line) => {
    let win = 0;
    let push = 0;
    let loss = 0;
    for (let i = 0; i <= MAX_GOALS; i += 1) {
      for (let j = 0; j <= MAX_GOALS; j += 1) {
        const diff = i + line - j;
        if (diff > 1e-9) win += matrix[i][j];
        else if (Math.abs(diff) <= 1e-9) push += matrix[i][j];
        else loss += matrix[i][j];
      }
    }
    const active = Math.max(1e-6, win + loss);
    return {
      line,
      label: line > 0 ? `+${line.toFixed(1)}` : line === 0 ? '0.0 (DNB)' : line.toFixed(1),
      homeWinProb: win,
      pushProb: push,
      homeLossProb: loss,
      homeFairOdds: safeFairOdds(win / active),
      awayFairOdds: safeFairOdds(loss / active),
    };
  });

  const ou25 = overUnderLines.find((l) => l.line === 2.5)!;

  const g1x2 = buildGroupAnalysis('1X2', [
    { key: '1', label: `${input.homeTeam || 'Kandang'} Menang (1)`, modelProb: pHome, odds: input.odds.home },
    { key: 'X', label: 'Seri (X)', modelProb: pDraw, odds: input.odds.draw },
    { key: '2', label: `${input.awayTeam || 'Tandang'} Menang (2)`, modelProb: pAway, odds: input.odds.away },
  ]);

  const gOu25 = buildGroupAnalysis('O/U 2.5', [
    { key: 'O2.5', label: 'Over 2.5 Gol', modelProb: ou25.overProb, odds: input.odds.over25 },
    { key: 'U2.5', label: 'Under 2.5 Gol', modelProb: ou25.underProb, odds: input.odds.under25 },
  ]);

  const gBtts = buildGroupAnalysis('BTTS', [
    { key: 'BTTS_Y', label: 'Kedua Tim Cetak Gol (Ya)', modelProb: pBttsYes, odds: input.odds.bttsYes },
    { key: 'BTTS_N', label: 'Kedua Tim Cetak Gol (Tidak)', modelProb: pBttsNo, odds: input.odds.bttsNo },
  ]);

  const marketOptions = [...g1x2.options, ...gOu25.options, ...gBtts.options];

  const doubleChance = [
    { key: '1X', label: '1X (Kandang/Seri)', prob: pHome + pDraw, fairOdds: safeFairOdds(pHome + pDraw) },
    { key: '12', label: '12 (Bukan Seri)', prob: pHome + pAway, fairOdds: safeFairOdds(pHome + pAway) },
    { key: 'X2', label: 'X2 (Tandang/Seri)', prob: pAway + pDraw, fairOdds: safeFairOdds(pAway + pDraw) },
  ];

  const nonDraw = Math.max(1e-6, pHome + pAway);
  const drawNoBet = [
    { key: 'DNB_H', label: `DNB ${input.homeTeam || 'Kandang'}`, prob: pHome / nonDraw, fairOdds: safeFairOdds(pHome / nonDraw) },
    { key: 'DNB_A', label: `DNB ${input.awayTeam || 'Tandang'}`, prob: pAway / nonDraw, fairOdds: safeFairOdds(pAway / nonDraw) },
  ];

  const expectedTotalGoals = lambdaHome + lambdaAway;
  const max1x2 = Math.max(pHome, pDraw, pAway);
  const leanLabel =
    pHome >= pAway && pHome >= pDraw
      ? `${input.homeTeam || 'Kandang'} lebih unggul (${(pHome * 100).toFixed(1)}%)`
      : pAway >= pHome && pAway >= pDraw
      ? `${input.awayTeam || 'Tandang'} lebih unggul (${(pAway * 100).toFixed(1)}%)`
      : `Cenderung imbang / seri (${(pDraw * 100).toFixed(1)}%)`;

  const leanConfidence: MatchAnalysisSummary['leanConfidence'] =
    max1x2 >= 0.58 ? 'Tinggi' : max1x2 >= 0.44 ? 'Moderat' : 'Tipis / Rawan Seri';

  const tempoLabel: MatchAnalysisSummary['tempoLabel'] =
    expectedTotalGoals >= 2.95
      ? 'Tinggi (Terbuka)'
      : expectedTotalGoals >= 2.25
      ? 'Sedang'
      : 'Rendah (Defensif)';

  const bestValueOption =
    [...marketOptions].sort((a, b) => b.evPct - a.evPct)[0] ?? null;

  const bulletNotes: string[] = [
    `Proyeksi xG model: ${input.homeTeam || 'Kandang'} ${lambdaHome.toFixed(2)} – ${lambdaAway.toFixed(2)} ${input.awayTeam || 'Tandang'} (total ±${expectedTotalGoals.toFixed(2)} gol).`,
    `Skor paling mungkin: ${topScores[0].home}–${topScores[0].away} (${(topScores[0].prob * 100).toFixed(1)}%), diikuti ${topScores[1].home}–${topScores[1].away} (${(topScores[1].prob * 100).toFixed(1)}%).`,
    `Margin pasar (overround) saat ini: 1X2 ${g1x2.marginPct.toFixed(1)}%, O/U 2.5 ${gOu25.marginPct.toFixed(1)}%, BTTS ${gBtts.marginPct.toFixed(1)}%.`,
    bestValueOption && bestValueOption.evPct > 0
      ? `Selisih EV tertinggi menurut asumsi Anda: ${bestValueOption.label} (${bestValueOption.evPct >= 0 ? '+' : ''}${bestValueOption.evPct.toFixed(1)}%). Validitas angka ini sangat bergantung pada akurasi input statistik Anda.`
      : 'Tidak ada opsi dengan EV positif terhadap odds pasar saat ini — artinya pasar sudah memperhitungkan peluang atau margin bandar menutup keunggulan model.',
  ];

  return {
    lambdaHome,
    lambdaAway,
    expectedTotalGoals,
    matrix,
    topScores,
    goalBars,
    pHome,
    pDraw,
    pAway,
    pBttsYes,
    pBttsNo,
    pHomeCleanSheet,
    pAwayCleanSheet,
    overUnderLines,
    asianHandicaps,
    margin1x2Pct: g1x2.marginPct,
    marginOu25Pct: gOu25.marginPct,
    marginBttsPct: gBtts.marginPct,
    marketOptions,
    doubleChance,
    drawNoBet,
    summary: {
      leanLabel,
      leanConfidence,
      tempoLabel,
      bestValueOption,
      bulletNotes,
    },
  };
}

function createRng(seed: number): () => number {
  let s = (seed >>> 0) || 123456789;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function analyzeParlaySlip(
  legs: ParlayLeg[],
  stake: number,
  seed: number,
): ParlayAnalysisResult {
  const safeStake = Math.max(1000, stake);
  if (legs.length === 0) {
    return {
      legCount: 0,
      combinedOdds: 1,
      combinedModelProb: 0,
      combinedImpliedProb: 0,
      combinedNoVigProb: 0,
      compoundMarginEdgePct: 0,
      evPct: 0,
      potentialPayout: 0,
      potentialProfit: 0,
      expectedPayout: 0,
      expectedProfit: 0,
      breakEvenHitRatePct: 0,
      oneInNTickets: null,
      hasCorrelatedLegs: false,
      correlatedMatches: [],
      riskTier: 'Rendah',
      sampleBankrollPath: [],
      mcHitsOutOf1000: 0,
    };
  }

  let combinedOdds = 1;
  let combinedModelProb = 1;
  let combinedImpliedProb = 1;
  let combinedNoVigProb = 1;

  const matchCounts = new Map<string, number>();
  for (const leg of legs) {
    const odds = Math.max(1.01, leg.marketOdds);
    const pModel = clamp(leg.modelProb, 0.01, 0.99);
    const pImp = 1 / odds;
    const pNoVig = leg.noVigProb ? clamp(leg.noVigProb, 0.01, 0.99) : pImp;

    combinedOdds *= odds;
    combinedModelProb *= pModel;
    combinedImpliedProb *= pImp;
    combinedNoVigProb *= pNoVig;

    matchCounts.set(leg.matchLabel, (matchCounts.get(leg.matchLabel) ?? 0) + 1);
  }

  const correlatedMatches: string[] = [];
  matchCounts.forEach((cnt, label) => {
    if (cnt > 1) correlatedMatches.push(label);
  });

  // Effective compound bookmaker edge when using fair no-vig prob vs quoted payout
  const compoundMarginEdgePct = Math.max(0, (1 - combinedNoVigProb * combinedOdds) * 100);
  const evPct = (combinedModelProb * combinedOdds - 1) * 100;
  const potentialPayout = safeStake * combinedOdds;
  const potentialProfit = potentialPayout - safeStake;
  const expectedPayout = safeStake * combinedModelProb * combinedOdds;
  const expectedProfit = expectedPayout - safeStake;
  const breakEvenHitRatePct = (1 / combinedOdds) * 100;
  const oneInNTickets = combinedModelProb > 0 ? Math.max(1, Math.round(1 / combinedModelProb)) : null;

  const riskTier: ParlayAnalysisResult['riskTier'] =
    combinedModelProb >= 0.45
      ? 'Rendah'
      : combinedModelProb >= 0.2
      ? 'Menengah'
      : combinedModelProb >= 0.07
      ? 'Tinggi'
      : 'Ekstrem';

  const rng = createRng(seed);
  let mcHitsOutOf1000 = 0;
  for (let t = 0; t < 1000; t += 1) {
    if (rng() < combinedModelProb) mcHitsOutOf1000 += 1;
  }

  // 30-ticket simulated equity trace starting from 10x stake bankroll
  const rngPath = createRng(seed + 421);
  let bal = safeStake * 10;
  const sampleBankrollPath: ParlaySimulationPoint[] = [{ ticket: 0, bankroll: bal }];
  for (let i = 1; i <= 30; i += 1) {
    bal += rngPath() < combinedModelProb ? potentialProfit : -safeStake;
    sampleBankrollPath.push({ ticket: i, bankroll: Math.max(0, bal) });
  }

  return {
    legCount: legs.length,
    combinedOdds,
    combinedModelProb,
    combinedImpliedProb,
    combinedNoVigProb,
    compoundMarginEdgePct,
    evPct,
    potentialPayout,
    potentialProfit,
    expectedPayout,
    expectedProfit,
    breakEvenHitRatePct,
    oneInNTickets,
    hasCorrelatedLegs: correlatedMatches.length > 0,
    correlatedMatches,
    riskTier,
    sampleBankrollPath,
    mcHitsOutOf1000,
  };
}
