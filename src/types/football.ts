export interface TeamFormEntry {
  /** Hasil 5 laga terakhir, urut dari terbaru ke terlama */
  result: 'W' | 'D' | 'L';
  goalsFor: number;
  goalsAgainst: number;
  xgFor?: number;
  xgAgainst?: number;
  opponentStrength?: number; // 0..1, makin tinggi makin kuat lawan
  isHome: boolean;
}

export interface HeadToHeadRecord {
  totalMatches: number;
  homeWins: number;
  draws: number;
  awayWins: number;
  homeGoalsAvg: number;
  awayGoalsAvg: number;
  lastMeetings: Array<{
    date: string;
    homeTeam: string;
    awayTeam: string;
    homeGoals: number;
    awayGoals: number;
    venue?: 'home' | 'away' | 'neutral';
  }>;
}

export interface SquadContext {
  /** Persentase kekuatan skuad relatif (0 = normal, negatif = cedera berat, positif = skuad penuh) */
  squadPct: number;
  /** Jumlah pemain kunci absen */
  keyAbsences: number;
  /** Rata-rata menit rotasi 5 laga terakhir (0 = tanpa rotasi) */
  rotationMinutes: number;
  /** Jumlah laga dalam 14 hari terakhir (kelelahan) */
  matchesLast14Days: number;
}

export interface MatchContextInput {
  /** Kepentingan laga 0..1 (1 = final, 0 = laga persahabatan) */
  matchImportance?: number;
  /** Cuaca: 0 = cerah, 1 = hujan lebat */
  weatherSeverity?: number;
  /** Rata-rata kartu per laga di liga */
  leagueAvgCardsPerMatch?: number;
  /** Rata-rata corner per laga di liga */
  leagueAvgCornersPerMatch?: number;
  /** Referee strictness 0..1 (1 = sangat ketat) */
  refereeStrictness?: number;
  /** Ada derby / rivalitas tinggi */
  isDerby?: boolean;
  /** Laga dimainkan di tempat netral */
  neutralVenue?: boolean;
}

export interface TeamAdvancedStats {
  xgForPer90: number;
  xgAgainstPer90: number;
  shotsOnTargetPer90: number;
  possessionPct: number;
  passAccuracyPct: number;
  setPieceGoalSharePct: number;
  ppda?: number; // pressing intensity (lower = more aggressive)
}

export interface ExtendedMatchAnalysisInput {
  /** xG 90 menit home (opsional, untuk kalibrasi) */
  homeXgForPer90?: number;
  homeXgAgainstPer90?: number;
  awayXgForPer90?: number;
  awayXgAgainstPer90?: number;
  /** Form 5 laga terakhir (opsional) */
  homeForm?: TeamFormEntry[];
  awayForm?: TeamFormEntry[];
  /** Head-to-head historis */
  headToHead?: HeadToHeadRecord;
  /** Konteks skuad lanjutan */
  homeSquad?: SquadContext;
  awaySquad?: SquadContext;
  /** Konteks laga */
  matchContext?: MatchContextInput;
  /** Statistik lanjutan */
  homeAdvanced?: TeamAdvancedStats;
  awayAdvanced?: TeamAdvancedStats;
}

export interface ModelConfidence {
  /** 0..100 — makin tinggi, makin yakin */
  score: number;
  label: 'Sangat Tinggi' | 'Tinggi' | 'Sedang' | 'Rendah';
  drivers: string[];
}

export interface EnsemblePrediction {
  pHome: number;
  pDraw: number;
  pAway: number;
  lambdaHome: number;
  lambdaAway: number;
  weights: {
    poisson: number;
    xgBlend: number;
    form: number;
  };
}

export interface ExtendedMarketOption {
  key: string;
  group:
    | 'Correct Score'
    | 'European Handicap'
    | 'HT O/U'
    | 'Corners'
    | 'Cards'
    | 'Total Goals Band';
  label: string;
  prob: number;
  fairOdds: number;
}

export interface RecommendationSummary {
  headline: string;
  primaryPick: string;
  alternativePick: string;
  avoidPicks: string[];
  stakingNote: string;
  confidence: ModelConfidence;
}

export interface EnsembleCalibration {
  /** Bobot akhir tiap sinyal setelah kalibrasi adaptif (0..1, total = 1) */
  weights: {
    poisson: number;
    xgBlend: number;
    form: number;
    headToHead: number;
  };
  /** Prediksi lambda setelah blending xG dan form */
  lambdaHomeCalibrated: number;
  lambdaAwayCalibrated: number;
  /** Delta absolut lambda sebelum vs sesudah kalibrasi */
  lambdaHomeDeltaPct: number;
  lambdaAwayDeltaPct: number;
  /** Apakah sinyal xG / H2H / form dipakai */
  usedXg: boolean;
  usedForm: boolean;
  usedHeadToHead: boolean;
  notes: string[];
}

export interface AdvancedMarketOption {
  key: string;
  group:
    | 'Correct Score'
    | 'European Handicap'
    | 'HT O/U'
    | 'Corners'
    | 'Cards'
    | 'Total Goals Band';
  label: string;
  prob: number; // 0..1
  fairOdds: number;
}

export interface AdvancedAnalyticsLayer {
  ensemble: EnsembleCalibration;
  modelConfidence: ModelConfidence;
  extendedMarkets: AdvancedMarketOption[];
  recommendation: RecommendationSummary;
  calibrationNotes: string[];
}