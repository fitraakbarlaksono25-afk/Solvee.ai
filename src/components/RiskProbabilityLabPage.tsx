import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Calculator,
  Check,
  ExternalLink,
  Grid,
  Info,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Sliders,
  Trash2,
  Trophy,
} from 'lucide-react';
import { getCurrentUserAuthHeaders } from '../lib/firebase';
import {
  analyzeFootballMatch,
  analyzeParlaySlip,
  MATCH_SCENARIO_PRESETS,
  type MatchAnalysisInput,
  type ParlayLeg,
  type ParlaySimulationPoint,
} from '../utils/footballAnalyticsMath';

interface LiveMatchReport {
  query: string;
  fetchedAt: string;
  cached?: boolean;
  leagueName: string;
  homeTeam: string;
  awayTeam: string;
  matchDateInfo: string;
  dataConfidence: 'tinggi' | 'sedang' | 'terbatas';
  homeFormString: string;
  awayFormString: string;
  recentHomeMatches: string[];
  recentAwayMatches: string[];
  h2hSummary: string;
  homeKeyNotes: string;
  awayKeyNotes: string;
  analysisNarrative: string;
  oddsFound: boolean;
  sources: Array<{ title?: string; url: string }>;
}

const QUICK_LIVE_QUERIES = [
  'AC Milan vs AS Roma',
  'Liverpool vs Arsenal',
  'Barcelona vs Real Madrid',
  'Persib vs Persija',
];

type LabTab = 'markets' | 'matrix' | 'lines' | 'parlay';

const STORAGE_KEY_SLIP = 'solvee_football_parlay_slip_v1';

const DEFAULT_PARLAY_LEGS: ParlayLeg[] = [
  {
    id: 'demo-leg-1',
    matchId: 'example-a',
    matchLabel: 'Contoh Laga 1 (Tim A vs Tim B)',
    marketLabel: 'Over 2.5 Gol',
    modelProb: 0.56,
    marketOdds: 1.88,
    noVigProb: 0.51,
  },
  {
    id: 'demo-leg-2',
    matchId: 'example-b',
    matchLabel: 'Contoh Laga 2 (Tim X vs Tim Y)',
    marketLabel: 'Tim X Menang (1)',
    modelProb: 0.68,
    marketOdds: 1.48,
    noVigProb: 0.65,
  },
];

function formatIDR(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val);
}

function loadSavedSlip(): ParlayLeg[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_SLIP);
    if (!raw) return DEFAULT_PARLAY_LEGS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    return DEFAULT_PARLAY_LEGS;
  } catch {
    return DEFAULT_PARLAY_LEGS;
  }
}

export const RiskProbabilityLabPage: React.FC = () => {
  const [match, setMatch] = useState<MatchAnalysisInput>(() => ({
    ...MATCH_SCENARIO_PRESETS[0],
    odds: { ...MATCH_SCENARIO_PRESETS[0].odds },
  }));
  const [activeTab, setActiveTab] = useState<LabTab>('markets');
  const [selectedCell, setSelectedCell] = useState<{ home: number; away: number } | null>(null);
  const [slipLegs, setSlipLegs] = useState<ParlayLeg[]>(() => loadSavedSlip());
  const [parlayStake, setParlayStake] = useState<number>(50000);
  const [seed, setSeed] = useState<number>(101);
  const [justAddedKey, setJustAddedKey] = useState<string | null>(null);

  // Manual leg form inside Parlay tab
  const [customMatch, setCustomMatch] = useState<string>('');
  const [customMarket, setCustomMarket] = useState<string>('');
  const [customProbPct, setCustomProbPct] = useState<number>(55);
  const [customOdds, setCustomOdds] = useState<number>(1.85);

  // Live match search state
  const [liveQuery, setLiveQuery] = useState<string>('');
  const [liveLoading, setLiveLoading] = useState<boolean>(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveReport, setLiveReport] = useState<LiveMatchReport | null>(null);

  const runLiveMatchSearch = async (rawQuery?: string, forceRefresh = false) => {
    const q = (rawQuery ?? liveQuery).trim();
    if (q.length < 3) {
      setLiveError('Ketik minimal 3 huruf nama pertandingan, misalnya: AC Milan vs AS Roma.');
      return;
    }
    setLiveQuery(q);
    setLiveLoading(true);
    setLiveError(null);
    try {
      const authHeaders = await getCurrentUserAuthHeaders();
      const resp = await fetch('/api/admin/football-analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({ query: q, forceRefresh }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setLiveError(String(data?.error || 'Gagal mengambil statistik live pertandingan.'));
        return;
      }

      setMatch((prev) => ({
        id: `live-${Date.now()}`,
        leagueName: String(data.leagueName || prev.leagueName),
        homeTeam: String(data.homeTeam || prev.homeTeam),
        awayTeam: String(data.awayTeam || prev.awayTeam),
        homeGoalsFor: Number(data.homeGoalsFor) || prev.homeGoalsFor,
        homeGoalsAgainst: Number(data.homeGoalsAgainst) || prev.homeGoalsAgainst,
        awayGoalsFor: Number(data.awayGoalsFor) || prev.awayGoalsFor,
        awayGoalsAgainst: Number(data.awayGoalsAgainst) || prev.awayGoalsAgainst,
        leagueAvgGoalsPerTeam: Number(data.leagueAvgGoalsPerTeam) || prev.leagueAvgGoalsPerTeam,
        homeAdvantage: Number(data.homeAdvantage) || prev.homeAdvantage,
        homeFormPct: Number.isFinite(Number(data.homeFormPct)) ? Number(data.homeFormPct) : 0,
        awayFormPct: Number.isFinite(Number(data.awayFormPct)) ? Number(data.awayFormPct) : 0,
        homeSquadPct: Number.isFinite(Number(data.homeSquadPct)) ? Number(data.homeSquadPct) : 0,
        awaySquadPct: Number.isFinite(Number(data.awaySquadPct)) ? Number(data.awaySquadPct) : 0,
        dixonColesRho: prev.dixonColesRho,
        odds:
          data.oddsFound && data.odds
            ? {
                home: Number(data.odds.home) || prev.odds.home,
                draw: Number(data.odds.draw) || prev.odds.draw,
                away: Number(data.odds.away) || prev.odds.away,
                over25: Number(data.odds.over25) || prev.odds.over25,
                under25: Number(data.odds.under25) || prev.odds.under25,
                bttsYes: Number(data.odds.bttsYes) || prev.odds.bttsYes,
                bttsNo: Number(data.odds.bttsNo) || prev.odds.bttsNo,
              }
            : prev.odds,
      }));
      setSelectedCell(null);
      setLiveReport({
        query: String(data.query || q),
        fetchedAt: String(data.fetchedAt || new Date().toISOString()),
        cached: Boolean(data.cached),
        leagueName: String(data.leagueName || ''),
        homeTeam: String(data.homeTeam || ''),
        awayTeam: String(data.awayTeam || ''),
        matchDateInfo: String(data.matchDateInfo || ''),
        dataConfidence:
          data.dataConfidence === 'tinggi' || data.dataConfidence === 'sedang'
            ? data.dataConfidence
            : 'terbatas',
        homeFormString: String(data.homeFormString || '-'),
        awayFormString: String(data.awayFormString || '-'),
        recentHomeMatches: Array.isArray(data.recentHomeMatches) ? data.recentHomeMatches : [],
        recentAwayMatches: Array.isArray(data.recentAwayMatches) ? data.recentAwayMatches : [],
        h2hSummary: String(data.h2hSummary || ''),
        homeKeyNotes: String(data.homeKeyNotes || ''),
        awayKeyNotes: String(data.awayKeyNotes || ''),
        analysisNarrative: String(data.analysisNarrative || ''),
        oddsFound: Boolean(data.oddsFound),
        sources: Array.isArray(data.sources) ? data.sources : [],
      });
    } catch {
      setLiveError('Koneksi ke server terputus saat mencari data pertandingan. Silakan coba lagi.');
    } finally {
      setLiveLoading(false);
    }
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_SLIP, JSON.stringify(slipLegs));
    } catch {
      // ignore storage quota errors
    }
  }, [slipLegs]);

  const analysis = useMemo(() => analyzeFootballMatch(match), [match]);
  const parlay = useMemo(
    () => analyzeParlaySlip(slipLegs, parlayStake, seed),
    [slipLegs, parlayStake, seed],
  );

  const matchLabel = `${match.homeTeam || 'Kandang'} vs ${match.awayTeam || 'Tandang'}`;

  const updateField = <K extends keyof MatchAnalysisInput>(
    key: K,
    value: MatchAnalysisInput[K],
  ) => {
    setMatch((prev) => ({ ...prev, [key]: value }));
  };

  const updateOdd = (key: keyof MatchAnalysisInput['odds'], value: number) => {
    setMatch((prev) => ({
      ...prev,
      odds: { ...prev.odds, [key]: Math.max(1.01, value || 1.01) },
    }));
  };

  const applyPreset = (preset: MatchAnalysisInput) => {
    setMatch({ ...preset, odds: { ...preset.odds } });
    setSelectedCell(null);
  };

  const handleAddToParlay = (
    key: string,
    marketLabel: string,
    modelProb: number,
    marketOdds: number,
    noVigProb?: number,
  ) => {
    const newLeg: ParlayLeg = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      matchId: match.id,
      matchLabel,
      marketLabel,
      modelProb,
      marketOdds: Math.max(1.01, marketOdds),
      noVigProb,
    };
    setSlipLegs((prev) => [...prev, newLeg]);
    setJustAddedKey(key);
    window.setTimeout(() => setJustAddedKey((cur) => (cur === key ? null : cur)), 1400);
  };

  const handleAddCustomLeg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customMatch.trim() || !customMarket.trim()) return;
    const leg: ParlayLeg = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      matchId: `custom-${customMatch.trim().toLowerCase()}`,
      matchLabel: customMatch.trim(),
      marketLabel: customMarket.trim(),
      modelProb: Math.max(0.01, Math.min(0.99, customProbPct / 100)),
      marketOdds: Math.max(1.01, customOdds),
    };
    setSlipLegs((prev) => [...prev, leg]);
    setCustomMatch('');
    setCustomMarket('');
  };

  const removeLeg = (id: string) => {
    setSlipLegs((prev) => prev.filter((l) => l.id !== id));
  };

  const maxMatrixProb = useMemo(() => {
    let m = 0.01;
    for (const row of analysis.matrix) {
      for (const v of row) {
        if (v > m) m = v;
      }
    }
    return m;
  }, [analysis.matrix]);

  const activeCell = selectedCell ?? analysis.topScores[0];
  const activeCellProb = analysis.matrix[activeCell.home]?.[activeCell.away] ?? 0;

  return (
    <div className="space-y-5 min-w-0">
      {/* Header Banner */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <Trophy className="w-3.5 h-3.5" />
              Khusus Admin
            </span>
            <span>·</span>
            <span>Model Poisson &amp; Dixon-Coles</span>
            <span>·</span>
            <span>Single Bet &amp; Parlay</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            Lab Analitik Sepakbola — Probabilitas, Value &amp; Kalkulator Parlay
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-3xl leading-relaxed">
            Masukkan statistik rata-rata gol, faktor kandang, kondisi skuad, dan odds pasar untuk
            menghitung proyeksi <strong className="text-slate-800 dark:text-slate-200">xG</strong>,{' '}
            <strong className="text-slate-800 dark:text-slate-200">1X2, Over/Under, BTTS, Asian Handicap</strong>,
            matriks skor 7×7, serta risiko margin majemuk pada <strong className="text-slate-800 dark:text-slate-200">Parlay</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('parlay')}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Slip Parlay ({slipLegs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSeed((s) => s + 97)}
            className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Simulasi Ulang</span>
          </button>
        </div>
      </section>

      {/* Smart Live Match Search Bar */}
      <section className="rounded-2xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runLiveMatchSearch();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={liveQuery}
              onChange={(e) => setLiveQuery(e.target.value)}
              placeholder='Ketik pertandingan, mis. "AC Milan vs AS Roma" lalu tekan Enter...'
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>
          <button
            type="submit"
            disabled={liveLoading}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {liveLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Mengambil Data Live...</span>
              </>
            ) : (
              <>
                <Search className="w-4 h-4" />
                <span>Ambil Statistik &amp; Analisa</span>
              </>
            )}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
          <span className="font-semibold">Coba cepat:</span>
          {QUICK_LIVE_QUERIES.map((q) => (
            <button
              key={q}
              type="button"
              disabled={liveLoading}
              onClick={() => void runLiveMatchSearch(q)}
              className="underline decoration-dotted underline-offset-2 hover:text-emerald-700 dark:hover:text-emerald-400 cursor-pointer disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        {liveError && (
          <div className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{liveError}</span>
          </div>
        )}
      </section>

      {/* Transparent Scope & Risk Disclaimer */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-4 py-3 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
        <ShieldCheck className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Catatan Analisis &amp; Risiko:</strong> Pencarian live mengambil statistik publik
          terbaru dari web untuk mengisi model Poisson &amp; Dixon-Coles secara otomatis (bisa tetap
          Anda koreksi manual di panel kiri). Model probabilitas tidak menjamin hasil pertandingan
          nyata (kartu merah, penalti, cedera mendadak, cuaca), serta setiap keputusan dan risiko
          sepenuhnya menjadi tanggung jawab pengguna.
        </p>
      </div>

      {/* Main 12-Col Workbench */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Match Input Controls */}
        <aside className="xl:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Parameter Laga &amp; Odds
            </h2>
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              Edit bebas
            </span>
          </div>

          {/* Scenario Presets */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Contoh Skenario Cepat
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {MATCH_SCENARIO_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className={`px-2.5 py-2 rounded-lg border text-left transition cursor-pointer ${
                    match.id === preset.id
                      ? 'border-slate-900 dark:border-emerald-500 bg-slate-900 dark:bg-emerald-950/50 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <div className="text-[11px] font-bold truncate">
                    {preset.id === 'preset-balanced'
                      ? 'Duel Berimbang'
                      : preset.id === 'preset-dominant'
                      ? 'Dominasi Kandang'
                      : preset.id === 'preset-highscoring'
                      ? 'Tempo Tinggi'
                      : 'Ketat / Minim Gol'}
                  </div>
                  <div
                    className={`text-[10px] truncate mt-0.5 ${
                      match.id === preset.id ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {preset.homeGoalsFor.toFixed(1)} vs {preset.awayGoalsFor.toFixed(1)} gol/laga
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Match Identity */}
          <div className="space-y-2.5 text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
            <div className="space-y-1">
              <label className="font-semibold text-slate-600 dark:text-slate-400">
                Label Liga / Kompetisi
              </label>
              <input
                type="text"
                value={match.leagueName}
                onChange={(e) => updateField('leagueName', e.target.value)}
                placeholder="Mis. Liga Inggris / Liga 1"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Tim Kandang
                </label>
                <input
                  type="text"
                  value={match.homeTeam}
                  onChange={(e) => updateField('homeTeam', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-rose-700 dark:text-rose-400">
                  Tim Tandang
                </label>
                <input
                  type="text"
                  value={match.awayTeam}
                  onChange={(e) => updateField('awayTeam', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Goal Averages */}
          <div className="space-y-2.5 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Rata-rata Gol / Laga (5–10 Laga Terakhir)
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Cetak Gol (Kandang)
                </label>
                <input
                  type="number"
                  min={0.1}
                  max={4.5}
                  step={0.05}
                  value={match.homeGoalsFor}
                  onChange={(e) => updateField('homeGoalsFor', Number(e.target.value) || 0.5)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Kebobolan (Kandang)
                </label>
                <input
                  type="number"
                  min={0.1}
                  max={4.5}
                  step={0.05}
                  value={match.homeGoalsAgainst}
                  onChange={(e) => updateField('homeGoalsAgainst', Number(e.target.value) || 0.5)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Cetak Gol (Tandang)
                </label>
                <input
                  type="number"
                  min={0.1}
                  max={4.5}
                  step={0.05}
                  value={match.awayGoalsFor}
                  onChange={(e) => updateField('awayGoalsFor', Number(e.target.value) || 0.5)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Kebobolan (Tandang)
                </label>
                <input
                  type="number"
                  min={0.1}
                  max={4.5}
                  step={0.05}
                  value={match.awayGoalsAgainst}
                  onChange={(e) => updateField('awayGoalsAgainst', Number(e.target.value) || 0.5)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Rata2 Gol Tim / Liga
                </label>
                <input
                  type="number"
                  min={0.8}
                  max={2.2}
                  step={0.05}
                  value={match.leagueAvgGoalsPerTeam}
                  onChange={(e) => updateField('leagueAvgGoalsPerTeam', Number(e.target.value) || 1.35)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Faktor Kandang (×)
                </label>
                <input
                  type="number"
                  min={0.95}
                  max={1.35}
                  step={0.02}
                  value={match.homeAdvantage}
                  onChange={(e) => updateField('homeAdvantage', Number(e.target.value) || 1.12)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Contextual Modifiers */}
          <div className="space-y-2.5 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Penyesuaian Form, Absensi &amp; Korelasi
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-600 dark:text-slate-400">Form / Tren Kandang</span>
                <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                  {match.homeFormPct >= 0 ? `+${match.homeFormPct}` : match.homeFormPct}%
                </span>
              </div>
              <input
                type="range"
                min={-20}
                max={20}
                step={2}
                value={match.homeFormPct}
                onChange={(e) => updateField('homeFormPct', Number(e.target.value))}
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-600 dark:text-slate-400">Form / Tren Tandang</span>
                <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                  {match.awayFormPct >= 0 ? `+${match.awayFormPct}` : match.awayFormPct}%
                </span>
              </div>
              <input
                type="range"
                min={-20}
                max={20}
                step={2}
                value={match.awayFormPct}
                onChange={(e) => updateField('awayFormPct', Number(e.target.value))}
                className="w-full accent-rose-600 cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-slate-500">Skuad Kandang</span>
                  <span className="font-mono font-bold">{match.homeSquadPct}%</span>
                </div>
                <input
                  type="range"
                  min={-25}
                  max={10}
                  step={1}
                  value={match.homeSquadPct}
                  onChange={(e) => updateField('homeSquadPct', Number(e.target.value))}
                  className="w-full accent-slate-600 cursor-pointer"
                />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[10px]">
                  <span className="text-slate-500">Skuad Tandang</span>
                  <span className="font-mono font-bold">{match.awaySquadPct}%</span>
                </div>
                <input
                  type="range"
                  min={-25}
                  max={10}
                  step={1}
                  value={match.awaySquadPct}
                  onChange={(e) => updateField('awaySquadPct', Number(e.target.value))}
                  className="w-full accent-slate-600 cursor-pointer"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-600 dark:text-slate-400">Dixon-Coles (ρ skor rendah)</span>
                <span className="font-mono tabular-nums font-bold">{match.dixonColesRho.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={-0.18}
                max={0.08}
                step={0.02}
                value={match.dixonColesRho}
                onChange={(e) => updateField('dixonColesRho', Number(e.target.value))}
                className="w-full accent-slate-700 cursor-pointer"
              />
            </div>
          </div>

          {/* Decimal Market Odds Inputs */}
          <div className="space-y-2.5 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Odds Pasar Desimal
              </span>
              <span className="text-[10px] font-mono tabular-nums text-slate-500">
                Vig 1X2: {analysis.margin1x2Pct.toFixed(1)}%
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-0.5">
                <label className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                  1 (Home)
                </label>
                <input
                  type="number"
                  min={1.02}
                  max={30}
                  step={0.02}
                  value={match.odds.home}
                  onChange={(e) => updateOdd('home', Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="space-y-0.5">
                <label className="text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                  X (Draw)
                </label>
                <input
                  type="number"
                  min={1.02}
                  max={30}
                  step={0.05}
                  value={match.odds.draw}
                  onChange={(e) => updateOdd('draw', Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="space-y-0.5">
                <label className="text-[10px] font-semibold text-rose-700 dark:text-rose-400">
                  2 (Away)
                </label>
                <input
                  type="number"
                  min={1.02}
                  max={30}
                  step={0.05}
                  value={match.odds.away}
                  onChange={(e) => updateOdd('away', Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-0.5">
                <label className="text-[10px] text-slate-600 dark:text-slate-400">Over 2.5</label>
                <input
                  type="number"
                  min={1.02}
                  max={20}
                  step={0.02}
                  value={match.odds.over25}
                  onChange={(e) => updateOdd('over25', Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="space-y-0.5">
                <label className="text-[10px] text-slate-600 dark:text-slate-400">Under 2.5</label>
                <input
                  type="number"
                  min={1.02}
                  max={20}
                  step={0.02}
                  value={match.odds.under25}
                  onChange={(e) => updateOdd('under25', Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="space-y-0.5">
                <label className="text-[10px] text-slate-600 dark:text-slate-400">BTTS Ya</label>
                <input
                  type="number"
                  min={1.02}
                  max={20}
                  step={0.02}
                  value={match.odds.bttsYes}
                  onChange={(e) => updateOdd('bttsYes', Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="space-y-0.5">
                <label className="text-[10px] text-slate-600 dark:text-slate-400">BTTS Tidak</label>
                <input
                  type="number"
                  min={1.02}
                  max={20}
                  step={0.02}
                  value={match.odds.bttsNo}
                  onChange={(e) => updateOdd('bttsNo', Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>
        </aside>

        {/* RIGHT COLUMN: Analytical Workbench */}
        <div className="xl:col-span-8 space-y-4 min-w-0">
          {/* Live Grounded Match Report (when searched) */}
          {liveReport && (
            <section className="rounded-2xl border border-emerald-200 dark:border-emerald-900/70 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    <span>{liveReport.leagueName}</span>
                    <span>·</span>
                    <span className="text-slate-500 dark:text-slate-400 font-normal">
                      {liveReport.matchDateInfo}
                    </span>
                    {liveReport.cached && (
                      <span className="text-slate-400 font-normal">(cache 10 mnt)</span>
                    )}
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                    {liveReport.homeTeam} vs {liveReport.awayTeam}
                  </h2>
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    Data: <strong className="uppercase">{liveReport.dataConfidence}</strong>
                  </span>
                  <span className="text-slate-300 dark:text-slate-700">|</span>
                  <span
                    className={
                      liveReport.oddsFound
                        ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                        : 'text-amber-600 dark:text-amber-400 font-semibold'
                    }
                  >
                    {liveReport.oddsFound ? 'Odds dari web' : 'Odds manual'}
                  </span>
                  <button
                    type="button"
                    disabled={liveLoading}
                    onClick={() => void runLiveMatchSearch(liveReport.query, true)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                    title="Segarkan data live"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${liveLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {liveReport.analysisNarrative && (
                <p className="text-xs sm:text-[13px] leading-relaxed text-slate-700 dark:text-slate-300">
                  {liveReport.analysisNarrative}
                </p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      {liveReport.homeTeam}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      Form: {liveReport.homeFormString}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {liveReport.homeKeyNotes}
                  </p>
                  {liveReport.recentHomeMatches.length > 0 && (
                    <ul className="space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                      {liveReport.recentHomeMatches.map((m, idx) => (
                        <li key={idx}>• {m}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-rose-700 dark:text-rose-400">
                      {liveReport.awayTeam}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      Form: {liveReport.awayFormString}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {liveReport.awayKeyNotes}
                  </p>
                  {liveReport.recentAwayMatches.length > 0 && (
                    <ul className="space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                      {liveReport.recentAwayMatches.map((m, idx) => (
                        <li key={idx}>• {m}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {liveReport.h2hSummary && (
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  <strong className="text-slate-800 dark:text-slate-200">Head-to-Head:</strong>{' '}
                  {liveReport.h2hSummary}
                </div>
              )}

              {liveReport.sources.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-semibold">Sumber:</span>
                  {liveReport.sources.map((src) => {
                    let displayTitle = src.title || src.url;
                    if (!src.title) {
                      try {
                        displayTitle = new URL(src.url).hostname;
                      } catch {
                        displayTitle = src.url;
                      }
                    }
                    return (
                      <a
                        key={src.url}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 underline decoration-dotted underline-offset-2 hover:text-emerald-600 dark:hover:text-emerald-400 max-w-[220px]"
                      >
                        <span className="truncate">{displayTitle}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Proyeksi xG Model
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                {analysis.lambdaHome.toFixed(2)} – {analysis.lambdaAway.toFixed(2)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                Total ±{analysis.expectedTotalGoals.toFixed(2)} gol
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Peluang 1 / X / 2
              </div>
              <div className="text-lg sm:text-xl font-bold font-mono tabular-nums mt-1 flex items-baseline gap-1.5">
                <span className="text-emerald-600 dark:text-emerald-400">
                  {(analysis.pHome * 100).toFixed(0)}%
                </span>
                <span className="text-amber-600 dark:text-amber-400">
                  {(analysis.pDraw * 100).toFixed(0)}%
                </span>
                <span className="text-rose-600 dark:text-rose-400">
                  {(analysis.pAway * 100).toFixed(0)}%
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                Keyakinan: {analysis.summary.leanConfidence}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Skor Paling Mungkin
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                {analysis.topScores[0].home} – {analysis.topScores[0].away}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                {(analysis.topScores[0].prob * 100).toFixed(1)}% · Fair{' '}
                {(1 / analysis.topScores[0].prob).toFixed(1)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Selisih EV Tertinggi
              </div>
              <div
                className={`text-xl sm:text-2xl font-bold font-mono tabular-nums mt-1 ${
                  (analysis.summary.bestValueOption?.evPct ?? -1) >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {analysis.summary.bestValueOption
                  ? `${analysis.summary.bestValueOption.evPct >= 0 ? '+' : ''}${analysis.summary.bestValueOption.evPct.toFixed(1)}%`
                  : '—'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {analysis.summary.bestValueOption?.key ?? '—'} · Vig {analysis.margin1x2Pct.toFixed(1)}%
              </div>
            </div>
          </div>

          {/* Match Analytical Summary Strip */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Ringkasan Analisa: {matchLabel}
              </h2>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                Tempo: {analysis.summary.tempoLabel}
              </span>
            </div>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              {analysis.summary.bulletNotes.map((note, idx) => (
                <li key={idx} className="flex items-start gap-2 leading-relaxed">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0 mt-1.5" />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Clean Underline Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
            {(
              [
                { id: 'markets', label: 'Pasar & Value (Single)', icon: Calculator },
                { id: 'matrix', label: 'Matriks Skor 7×7', icon: Grid },
                { id: 'lines', label: 'O/U & Asian Handicap', icon: Scale },
                { id: 'parlay', label: `Slip Parlay (${slipLegs.length})`, icon: Layers },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 transition cursor-pointer ${
                    active
                      ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: Markets & Value (Single Bet) */}
          {activeTab === 'markets' && (
            <div className="space-y-4">
              {/* 1X2 Visual Bar */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
                <div className="flex flex-wrap justify-between gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <span>Distribusi Probabilitas 1X2 (Model Poisson)</span>
                  <span className="font-mono tabular-nums text-[11px] text-slate-500">
                    Clean Sheet: {match.homeTeam} {(analysis.pHomeCleanSheet * 100).toFixed(0)}% ·{' '}
                    {match.awayTeam} {(analysis.pAwayCleanSheet * 100).toFixed(0)}%
                  </span>
                </div>
                <div className="h-4 rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-bold text-white">
                  <div
                    className="bg-emerald-500 h-full flex items-center justify-center transition-all duration-300"
                    style={{ width: `${analysis.pHome * 100}%` }}
                  >
                    {analysis.pHome >= 0.14 ? `${(analysis.pHome * 100).toFixed(0)}%` : ''}
                  </div>
                  <div
                    className="bg-amber-500 h-full flex items-center justify-center transition-all duration-300"
                    style={{ width: `${analysis.pDraw * 100}%` }}
                  >
                    {analysis.pDraw >= 0.12 ? `${(analysis.pDraw * 100).toFixed(0)}%` : ''}
                  </div>
                  <div
                    className="bg-rose-500 h-full flex items-center justify-center transition-all duration-300"
                    style={{ width: `${analysis.pAway * 100}%` }}
                  >
                    {analysis.pAway >= 0.14 ? `${(analysis.pAway * 100).toFixed(0)}%` : ''}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                  <span>
                    <strong className="text-emerald-600 dark:text-emerald-400">1</strong>{' '}
                    {match.homeTeam} ({(analysis.pHome * 100).toFixed(1)}%)
                  </span>
                  <span>
                    <strong className="text-amber-600 dark:text-amber-400">X</strong> Seri (
                    {(analysis.pDraw * 100).toFixed(1)}%)
                  </span>
                  <span>
                    <strong className="text-rose-600 dark:text-rose-400">2</strong> {match.awayTeam}{' '}
                    ({(analysis.pAway * 100).toFixed(1)}%)
                  </span>
                </div>
              </div>

              {/* Value Analysis Table */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                      Analisis Probabilitas Model vs Odds Pasar (Single Bet)
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Klik <strong>+ Parlay</strong> untuk memasukkan opsi ke tab Slip Parlay. Ref. Kelly 0.25× hanya bernilai &gt; 0% bila EV positif menurut asumsi Anda.
                    </p>
                  </div>
                  <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40">
                        <th className="py-2.5 pl-4 pr-3 font-semibold">Opsi Pasar</th>
                        <th className="py-2.5 px-2.5 font-semibold text-right">Model %</th>
                        <th className="py-2.5 px-2.5 font-semibold text-right">Fair Odds</th>
                        <th className="py-2.5 px-2.5 font-semibold text-right">Odds Pasar</th>
                        <th className="py-2.5 px-2.5 font-semibold text-right">Edge No-Vig</th>
                        <th className="py-2.5 px-2.5 font-semibold text-right">EV%</th>
                        <th className="py-2.5 px-2.5 font-semibold text-right">Kelly ¼×</th>
                        <th className="py-2.5 pl-2.5 pr-4 font-semibold text-right">Slip</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums">
                      {analysis.marketOptions.map((opt) => {
                        const added = justAddedKey === opt.key;
                        return (
                          <tr
                            key={opt.key}
                            className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                          >
                            <td className="py-2.5 pl-4 pr-3 font-sans">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                {opt.label}
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                {opt.group} · Implied {(opt.impliedProb * 100).toFixed(1)}%
                              </div>
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-bold text-slate-900 dark:text-slate-100">
                              {(opt.modelProb * 100).toFixed(1)}%
                            </td>
                            <td className="py-2.5 px-2.5 text-right text-slate-600 dark:text-slate-300">
                              {opt.fairModelOdds.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-semibold text-slate-900 dark:text-slate-100">
                              {opt.marketOdds.toFixed(2)}
                            </td>
                            <td
                              className={`py-2.5 px-2.5 text-right ${
                                opt.edgeVsNoVigPct >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {opt.edgeVsNoVigPct >= 0 ? '+' : ''}
                              {opt.edgeVsNoVigPct.toFixed(1)}%
                            </td>
                            <td
                              className={`py-2.5 px-2.5 text-right font-bold ${
                                opt.signal === 'value'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : opt.signal === 'fair'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {opt.evPct >= 0 ? '+' : ''}
                              {opt.evPct.toFixed(1)}%
                            </td>
                            <td className="py-2.5 px-2.5 text-right text-slate-600 dark:text-slate-300">
                              {opt.quarterKellyPct > 0 ? `${opt.quarterKellyPct.toFixed(1)}%` : '0%'}
                            </td>
                            <td className="py-2.5 pl-2.5 pr-4 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  handleAddToParlay(
                                    opt.key,
                                    opt.label,
                                    opt.modelProb,
                                    opt.marketOdds,
                                    opt.noVigMarketProb,
                                  )
                                }
                                className={`px-2 py-1 rounded text-[10px] font-sans font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition ${
                                  added
                                    ? 'bg-emerald-600 text-white'
                                    : 'border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
                                }`}
                              >
                                {added ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>Masuk</span>
                                  </>
                                ) : (
                                  <>
                                    <Plus className="w-3 h-3" />
                                    <span>Parlay</span>
                                  </>
                                )}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Double Chance, DNB & Top 6 Scorelines */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                    Double Chance &amp; Draw No Bet (Fair Model)
                  </h3>
                  <div className="space-y-1.5 text-xs">
                    {[...analysis.doubleChance, ...analysis.drawNoBet].map((item) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800/70 last:border-0"
                      >
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {item.label}
                        </span>
                        <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100 font-semibold">
                          {(item.prob * 100).toFixed(1)}%{' '}
                          <span className="text-[10px] font-normal text-slate-500">
                            (fair {item.fairOdds.toFixed(2)})
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                    6 Skor Paling Mungkin
                  </h3>
                  <div className="space-y-2">
                    {analysis.topScores.map((sc) => {
                      const pct = sc.prob * 100;
                      const barW = Math.min(100, (sc.prob / maxMatrixProb) * 100);
                      return (
                        <div key={`${sc.home}-${sc.away}`} className="space-y-1">
                          <div className="flex justify-between text-xs font-mono tabular-nums">
                            <span className="font-bold text-slate-900 dark:text-slate-100">
                              {sc.home} – {sc.away}
                            </span>
                            <span className="text-slate-600 dark:text-slate-300">
                              {pct.toFixed(1)}% · fair {(1 / sc.prob).toFixed(1)}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full"
                              style={{ width: `${barW}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Interactive 7x7 Score Matrix Heatmap */}
          {activeTab === 'matrix' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                      Matriks Skor 7×7 (Baris: {match.homeTeam} · Kolom: {match.awayTeam})
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Klik sel skor mana pun untuk melihat detail probabilitas dan status pasar.
                    </p>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100">
                    Skor <strong>{activeCell.home}–{activeCell.away}</strong>:{' '}
                    <strong className="text-emerald-600 dark:text-emerald-400">
                      {(activeCellProb * 100).toFixed(2)}%
                    </strong>{' '}
                    · Fair {(1 / Math.max(1e-5, activeCellProb)).toFixed(1)}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-center font-mono tabular-nums text-[11px]">
                    <thead>
                      <tr>
                        <th className="p-1.5 text-[10px] text-slate-500 font-sans">H \ A</th>
                        {[0, 1, 2, 3, 4, 5, 6].map((awayG) => (
                          <th key={awayG} className="p-1.5 text-slate-600 dark:text-slate-300 font-bold">
                            {awayG}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[0, 1, 2, 3, 4, 5, 6].map((homeG) => (
                        <tr key={homeG}>
                          <td className="p-1.5 font-bold text-slate-600 dark:text-slate-300">
                            {homeG}
                          </td>
                          {[0, 1, 2, 3, 4, 5, 6].map((awayG) => {
                            const p = analysis.matrix[homeG][awayG];
                            const intensity = Math.min(1, p / maxMatrixProb);
                            const isSelected =
                              activeCell.home === homeG && activeCell.away === awayG;
                            const bgClass =
                              intensity > 0.72
                                ? 'bg-emerald-600 text-white'
                                : intensity > 0.48
                                ? 'bg-emerald-500/80 text-white'
                                : intensity > 0.28
                                ? 'bg-emerald-500/40 text-slate-900 dark:text-white'
                                : intensity > 0.12
                                ? 'bg-emerald-500/18 text-slate-800 dark:text-slate-200'
                                : 'bg-slate-50 dark:bg-slate-800/50 text-slate-400';

                            return (
                              <td key={awayG} className="p-0.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedCell({ home: homeG, away: awayG })}
                                  className={`w-full py-2 px-1 rounded transition cursor-pointer ${bgClass} ${
                                    isSelected ? 'ring-2 ring-slate-900 dark:ring-white' : ''
                                  }`}
                                >
                                  {(p * 100).toFixed(1)}%
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Selected Cell Market Breakdown */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <span>
                    Hasil 1X2:{' '}
                    <strong>
                      {activeCell.home > activeCell.away
                        ? `1 (${match.homeTeam})`
                        : activeCell.home === activeCell.away
                        ? 'X (Seri)'
                        : `2 (${match.awayTeam})`}
                    </strong>
                  </span>
                  <span>
                    Total Gol: <strong>{activeCell.home + activeCell.away}</strong> (
                    {activeCell.home + activeCell.away > 2.5 ? 'Over 2.5' : 'Under 2.5'})
                  </span>
                  <span>
                    BTTS:{' '}
                    <strong>{activeCell.home > 0 && activeCell.away > 0 ? 'Ya' : 'Tidak'}</strong>
                  </span>
                </div>
              </div>

              {/* Goal Distribution Bars */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                    <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Distribusi Gol Masing-masing Tim
                  </h3>
                  <div className="flex items-center gap-3 text-[11px] text-slate-600 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                      {match.homeTeam}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
                      {match.awayTeam}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-6 gap-2 sm:gap-3 items-end h-32 pt-2">
                  {analysis.goalBars.map((bar) => (
                    <div key={bar.goalsLabel} className="flex flex-col items-center justify-end h-full gap-1">
                      <div className="flex items-end gap-1 w-full justify-center flex-1">
                        <div
                          className="w-3 sm:w-4 rounded-t bg-emerald-500/85"
                          style={{ height: `${Math.max(4, bar.homeProb * 210)}%` }}
                          title={`${match.homeTeam} ${bar.goalsLabel} gol: ${(bar.homeProb * 100).toFixed(1)}%`}
                        />
                        <div
                          className="w-3 sm:w-4 rounded-t bg-rose-500/85"
                          style={{ height: `${Math.max(4, bar.awayProb * 210)}%` }}
                          title={`${match.awayTeam} ${bar.goalsLabel} gol: ${(bar.awayProb * 100).toFixed(1)}%`}
                        />
                      </div>
                      <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                        {bar.goalsLabel} gol
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Over/Under & Asian Handicap */}
          {activeTab === 'lines' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                    Garis Over / Under Gol (0.5 s.d. 4.5)
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40">
                        <th className="py-2.5 pl-4 pr-3 font-semibold">Line</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Over %</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Fair Over</th>
                        <th className="py-2.5 px-3 font-semibold text-center w-40">Proporsi</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Under %</th>
                        <th className="py-2.5 pl-3 pr-4 font-semibold text-right">Fair Under</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums">
                      {analysis.overUnderLines.map((row) => (
                        <tr key={row.line} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 pl-4 pr-3 font-bold text-slate-900 dark:text-slate-100">
                            O/U {row.line.toFixed(1)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                            {(row.overProb * 100).toFixed(1)}%
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300">
                            {row.overFairOdds.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="h-2 rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800">
                              <div
                                className="bg-emerald-500 h-full"
                                style={{ width: `${row.overProb * 100}%` }}
                              />
                              <div
                                className="bg-slate-400 dark:bg-slate-600 h-full"
                                style={{ width: `${row.underProb * 100}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-slate-700 dark:text-slate-200">
                            {(row.underProb * 100).toFixed(1)}%
                          </td>
                          <td className="py-2.5 pl-3 pr-4 text-right text-slate-600 dark:text-slate-300">
                            {row.underFairOdds.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                    Asian Handicap — Perspektif {match.homeTeam}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Fair odds sudah memperhitungkan peluang <em>push</em> (taruhan kembali pada garis bulat seperti -1.0, 0.0, +1.0).
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40">
                        <th className="py-2.5 pl-4 pr-3 font-semibold">HDP</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Win %</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Push %</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Loss %</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Fair Home</th>
                        <th className="py-2.5 pl-3 pr-4 font-semibold text-right">Fair Away</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums">
                      {analysis.asianHandicaps.map((ah) => (
                        <tr key={ah.line} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 pl-4 pr-3 font-bold text-slate-900 dark:text-slate-100">
                            {ah.label}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                            {(ah.homeWinProb * 100).toFixed(1)}%
                          </td>
                          <td className="py-2.5 px-3 text-right text-amber-600 dark:text-amber-400">
                            {ah.pushProb > 0 ? `${(ah.pushProb * 100).toFixed(1)}%` : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-rose-600 dark:text-rose-400">
                            {(ah.homeLossProb * 100).toFixed(1)}%
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-800 dark:text-slate-200">
                            {ah.homeFairOdds.toFixed(2)}
                          </td>
                          <td className="py-2.5 pl-3 pr-4 text-right text-slate-600 dark:text-slate-300">
                            {ah.awayFairOdds.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Parlay / Accumulator Builder & Stress Test */}
          {activeTab === 'parlay' && (
            <div className="space-y-4">
              {parlay.hasCorrelatedLegs && (
                <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <p>
                    <strong>Peringatan Korelasi:</strong> Terdapat lebih dari 1 pilihan dari laga
                    yang sama ({parlay.correlatedMatches.join(', ')}). Perkalian probabilitas
                    parlay hanya akurat untuk pertandingan yang <em>independen</em> (berbeda).
                  </p>
                </div>
              )}

              {/* Parlay KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Total Odds Gabungan
                  </div>
                  <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                    {parlay.legCount > 0 ? `${parlay.combinedOdds.toFixed(2)}×` : '—'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                    Potensi {formatIDR(parlay.potentialPayout)}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Peluang Tembus (Model)
                  </div>
                  <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                    {parlay.legCount > 0 ? `${(parlay.combinedModelProb * 100).toFixed(1)}%` : '0%'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                    {parlay.oneInNTickets ? `1 dari ${parlay.oneInNTickets} tiket` : '—'}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Margin Majemuk (Vig)
                  </div>
                  <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1">
                    {parlay.compoundMarginEdgePct.toFixed(1)}%
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Risiko: {parlay.riskTier}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    EV Tiket Parlay
                  </div>
                  <div
                    className={`text-xl sm:text-2xl font-bold font-mono tabular-nums mt-1 ${
                      parlay.evPct >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {parlay.legCount > 0
                      ? `${parlay.evPct >= 0 ? '+' : ''}${parlay.evPct.toFixed(1)}%`
                      : '—'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                    {formatIDR(parlay.expectedProfit)} / tiket
                  </div>
                </div>
              </div>

              {/* Slip Table + Stake Input */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                      Daftar Leg Parlay ({slipLegs.length})
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Impas (break-even): perlu menang{' '}
                      <strong className="font-mono">{parlay.breakEvenHitRatePct.toFixed(1)}%</strong>{' '}
                      dari seluruh tiket.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-[11px] font-semibold text-slate-500">Modal Tiket:</label>
                    <input
                      type="number"
                      min={1000}
                      step={10000}
                      value={parlayStake}
                      onChange={(e) => setParlayStake(Math.max(1000, Number(e.target.value) || 1000))}
                      className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
                    />
                    {slipLegs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSlipLegs([])}
                        className="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-[11px] font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      >
                        Kosongkan
                      </button>
                    )}
                  </div>
                </div>

                {slipLegs.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40">
                          <th className="py-2.5 pl-4 pr-3 font-semibold">Laga &amp; Pilihan</th>
                          <th className="py-2.5 px-3 font-semibold text-right">Prob. Model</th>
                          <th className="py-2.5 px-3 font-semibold text-right">Odds</th>
                          <th className="py-2.5 px-3 font-semibold text-right">EV Leg</th>
                          <th className="py-2.5 pl-3 pr-4 font-semibold text-right">Hapus</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums">
                        {slipLegs.map((leg) => {
                          const legEv = (leg.modelProb * leg.marketOdds - 1) * 100;
                          return (
                            <tr key={leg.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                              <td className="py-2.5 pl-4 pr-3 font-sans">
                                <div className="font-semibold text-slate-900 dark:text-slate-100">
                                  {leg.marketLabel}
                                </div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                  {leg.matchLabel}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-semibold text-slate-900 dark:text-slate-100">
                                {(leg.modelProb * 100).toFixed(1)}%
                              </td>
                              <td className="py-2.5 px-3 text-right font-semibold text-slate-900 dark:text-slate-100">
                                {leg.marketOdds.toFixed(2)}
                              </td>
                              <td
                                className={`py-2.5 px-3 text-right font-bold ${
                                  legEv >= 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {legEv >= 0 ? '+' : ''}
                                {legEv.toFixed(1)}%
                              </td>
                              <td className="py-2.5 pl-3 pr-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => removeLeg(leg.id)}
                                  className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                                  title="Hapus leg"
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
                ) : (
                  <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    Slip masih kosong. Tambahkan opsi dari tab <strong>Pasar &amp; Value</strong>{' '}
                    atau masukkan leg manual di bawah.
                  </div>
                )}

                {/* Add Custom Leg Mini-Form */}
                <form
                  onSubmit={handleAddCustomLeg}
                  className="p-4 bg-slate-50 dark:bg-slate-800/30 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end text-xs"
                >
                  <div className="sm:col-span-4 space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500">Nama Laga</label>
                    <input
                      type="text"
                      value={customMatch}
                      onChange={(e) => setCustomMatch(e.target.value)}
                      placeholder="Mis. Klub C vs Klub D"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500">Pasar / Pilihan</label>
                    <input
                      type="text"
                      value={customMarket}
                      onChange={(e) => setCustomMarket(e.target.value)}
                      placeholder="Mis. Under 2.5"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500">Prob. %</label>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={customProbPct}
                      onChange={(e) => setCustomProbPct(Number(e.target.value) || 50)}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-1 space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500">Odds</label>
                    <input
                      type="number"
                      min={1.02}
                      step={0.05}
                      value={customOdds}
                      onChange={(e) => setCustomOdds(Number(e.target.value) || 1.8)}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      className="w-full px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 text-white font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* 30-Ticket Equity Stress Test */}
              {parlay.legCount > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                      Uji Stres Varians Parlay (Simulasi 30 Tiket · Saldo Awal 10× Modal Tiket)
                    </h3>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      Monte Carlo: <strong className="text-emerald-600 dark:text-emerald-400">{parlay.mcHitsOutOf1000}</strong> / 1.000 tiket tembus
                    </span>
                  </div>
                  <ParlayEquityChart
                    points={parlay.sampleBankrollPath}
                    initialBankroll={parlayStake * 10}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface ParlayEquityChartProps {
  points: ParlaySimulationPoint[];
  initialBankroll: number;
}

const ParlayEquityChart: React.FC<ParlayEquityChartProps> = ({ points, initialBankroll }) => {
  const width = 760;
  const height = 180;
  const padL = 8;
  const padR = 76;
  const padT = 14;
  const padB = 20;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxY = Math.max(initialBankroll * 1.5, ...points.map((p) => p.bankroll));
  const minY = 0;
  const xOf = (t: number) => padL + (t / Math.max(1, points.length - 1)) * innerW;
  const yOf = (b: number) => padT + (1 - (b - minY) / Math.max(1, maxY - minY)) * innerH;

  const d = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(pt.ticket).toFixed(1)} ${yOf(pt.bankroll).toFixed(1)}`)
    .join(' ');
  const finalBal = points[points.length - 1]?.bankroll ?? initialBankroll;
  const stroke = finalBal >= initialBankroll ? '#10b981' : '#f43f5e';

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-[170px] sm:h-[190px] block"
      role="img"
      aria-label="Grafik uji stres 30 tiket parlay"
    >
      <line
        x1={padL}
        y1={yOf(initialBankroll)}
        x2={width - padR}
        y2={yOf(initialBankroll)}
        stroke="#64748b"
        strokeWidth="1"
        strokeDasharray="4 3"
        opacity="0.65"
      />
      <text
        x={width - padR + 6}
        y={yOf(initialBankroll) + 3}
        fill="#64748b"
        fontSize="10"
        fontFamily="monospace"
      >
        {formatIDR(initialBankroll)}
      </text>
      <path d={d} fill="none" stroke={stroke} strokeWidth="2.2" />
      <circle
        cx={xOf(points.length - 1)}
        cy={yOf(finalBal)}
        r="3.5"
        fill={stroke}
      />
      <text
        x={width - padR + 6}
        y={Math.min(height - 8, Math.max(12, yOf(finalBal) + 3))}
        fill={stroke}
        fontSize="10"
        fontWeight="700"
        fontFamily="monospace"
      >
        {formatIDR(finalBal)}
      </text>
    </svg>
  );
};
