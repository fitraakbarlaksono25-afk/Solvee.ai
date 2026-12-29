import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  Award,
  Bot,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Flame,
  Info,
  LogIn,
  MonitorPlay,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  COMPETITION_ASSET_OPTIONS,
  COMPETITION_DAILY_HUMAN_LIMIT,
  COMPETITION_PRIZES,
  buildAiBotParticipants,
  generateLiveSimulatedSeries,
  getMsUntilNextWibMidnight,
  getWibRoundDate,
  mapEntryDocToParticipant,
  resolveCompetitionAssetMeta,
  sortCompetitionLeaderboard,
} from '../data/tradingCompetition';
import {
  registerCompetitionEntry,
  subscribeCompetitionEntriesForRound,
} from '../lib/firebase';
import type {
  CompetitionCopyPayload,
  CompetitionEntryDoc,
  CompetitionParticipant,
  TradeSide,
} from '../types/trading';
import { FALLBACK_FX_RATES_FROM_USD } from '../utils/currency';

interface TradingCompetitionPageProps {
  user: User | null;
  userDisplayName?: string;
  onRequireSignIn: () => void;
  onCopyStrategyToDemo: (payload: CompetitionCopyPayload) => void;
}

type LeaderboardFilter = 'all' | 'human' | 'ai_bot' | 'crypto';

const TIMEFRAME_OPTIONS = ['5m', '15m', '1H', '4H', '1D'];
const LEVERAGE_OPTIONS = [1, 2, 3, 5, 10, 20];
const STRATEGY_STYLES = [
  'Momentum Breakout',
  'Intraday Scalping',
  'Swing Trend',
  'Mean Reversion',
  'Price Action',
  'Counter-Trend',
];

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatUsdCompact(val: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: val >= 1000 ? 0 : 2,
  }).format(val);
}

function formatIdr(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val);
}

function formatAssetPrice(val: number): string {
  if (val < 1) return val.toFixed(4);
  if (val < 20) return val.toFixed(3);
  return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function getParticipantInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'TR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const TradingCompetitionPage: React.FC<TradingCompetitionPageProps> = ({
  user,
  userDisplayName,
  onRequireSignIn,
  onCopyStrategyToDemo,
}) => {
  const [roundDate, setRoundDate] = useState<string>(() => getWibRoundDate());
  const [countdownMs, setCountdownMs] = useState<number>(() => getMsUntilNextWibMidnight());
  const [humanEntries, setHumanEntries] = useState<CompetitionEntryDoc[]>([]);
  const [isLoadingEntries, setIsLoadingEntries] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filter, setFilter] = useState<LeaderboardFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [livePreviewTarget, setLivePreviewTarget] = useState<
    (CompetitionParticipant & { rank: number }) | null
  >(null);
  const [liveTick, setLiveTick] = useState<number>(0);

  const [copyTarget, setCopyTarget] = useState<
    (CompetitionParticipant & { rank: number }) | null
  >(null);
  const [copyCurrency, setCopyCurrency] = useState<'USD' | 'IDR'>('USD');
  const [copyCapitalInput, setCopyCapitalInput] = useState<string>('10000');
  const [copyLeverage, setCopyLeverage] = useState<number>(5);
  const [copyRiskPct, setCopyRiskPct] = useState<number>(1.5);

  const [isRegisterOpen, setIsRegisterOpen] = useState<boolean>(false);
  const [regName, setRegName] = useState<string>('');
  const [regContact, setRegContact] = useState<string>('');
  const [regSymbol, setRegSymbol] = useState<string>('BTC/USDT');
  const [regStrategyName, setRegStrategyName] = useState<string>('');
  const [regStrategyStyle, setRegStrategyStyle] = useState<string>('Momentum Breakout');
  const [regStrategySummary, setRegStrategySummary] = useState<string>('');
  const [regTimeframe, setRegTimeframe] = useState<string>('15m');
  const [regBias, setRegBias] = useState<TradeSide>('LONG');
  const [regLeverage, setRegLeverage] = useState<number>(5);
  const [regRiskPct, setRegRiskPct] = useState<number>(1.5);
  const [regTargetRatio, setRegTargetRatio] = useState<number>(2.0);
  const [regCapitalUsd, setRegCapitalUsd] = useState<number>(10000);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [celebrationMsg, setCelebrationMsg] = useState<string | null>(null);

  const usdIdrRate = FALLBACK_FX_RATES_FROM_USD.IDR || 16200;

  // Countdown timer to 00:00 WIB daily reset
  useEffect(() => {
    const id = window.setInterval(() => {
      const nextDate = getWibRoundDate();
      if (nextDate !== roundDate) setRoundDate(nextDate);
      setCountdownMs(getMsUntilNextWibMidnight());
    }, 1000);
    return () => window.clearInterval(id);
  }, [roundDate]);

  // Live tick for simulated trading screen preview modal
  useEffect(() => {
    if (!livePreviewTarget) return;
    const id = window.setInterval(() => {
      setLiveTick((t) => t + 1);
    }, 1400);
    return () => window.clearInterval(id);
  }, [livePreviewTarget]);

  // Subscribe to today's real human participants from Firestore
  useEffect(() => {
    setIsLoadingEntries(true);
    setLoadError(null);
    const unsubscribe = subscribeCompetitionEntriesForRound(
      roundDate,
      (entries) => {
        setHumanEntries(entries);
        setIsLoadingEntries(false);
      },
      () => {
        setLoadError('Gagal memuat daftar peserta terbaru dari server.');
        setIsLoadingEntries(false);
      },
    );
    return () => unsubscribe();
  }, [roundDate]);

  // Auto-fill minimal fields from Google profile when opening registration modal
  useEffect(() => {
    if (!isRegisterOpen) return;
    if (!regName && (userDisplayName || user?.displayName)) {
      setRegName((userDisplayName || user?.displayName || '').slice(0, 60));
    }
    if (!regContact && user?.email) {
      setRegContact(user.email);
    }
  }, [isRegisterOpen, user, userDisplayName, regName, regContact]);

  const humanCountToday = humanEntries.length;
  const remainingSlots = Math.max(0, COMPETITION_DAILY_HUMAN_LIMIT - humanCountToday);
  const isQuotaFull = remainingSlots === 0;
  const myEntryToday = useMemo(
    () => (user ? humanEntries.find((e) => e.userId === user.uid) || null : null),
    [user, humanEntries],
  );

  // Merge AI/Bot benchmarks + Real Human participants and rank strictly by ROI % (fair, zero rigging)
  const fullLeaderboard = useMemo(() => {
    const bots = buildAiBotParticipants(roundDate);
    const humans = humanEntries.map(mapEntryDocToParticipant);
    return sortCompetitionLeaderboard([...bots, ...humans]);
  }, [roundDate, humanEntries]);

  const podiumTop3 = useMemo(() => fullLeaderboard.slice(0, 3), [fullLeaderboard]);

  const filteredLeaderboard = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return fullLeaderboard.filter((item) => {
      if (filter === 'human' && item.participantType !== 'human') return false;
      if (filter === 'ai_bot' && item.participantType !== 'ai_bot') return false;
      if (filter === 'crypto' && !item.isCrypto247) return false;
      if (!q) return true;
      return (
        item.displayName.toLowerCase().includes(q) ||
        item.primarySymbol.toLowerCase().includes(q) ||
        item.strategy.name.toLowerCase().includes(q) ||
        item.strategy.style.toLowerCase().includes(q)
      );
    });
  }, [fullLeaderboard, filter, searchQuery]);

  const stats = useMemo(() => {
    const cryptoCount = fullLeaderboard.filter((p) => p.isCrypto247).length;
    const botCount = fullLeaderboard.filter((p) => p.participantType === 'ai_bot').length;
    const topRoi = fullLeaderboard[0]?.roiPct ?? 0;
    return { cryptoCount, botCount, topRoi };
  }, [fullLeaderboard]);

  const openCopyModal = useCallback((participant: CompetitionParticipant & { rank: number }) => {
    setCopyTarget(participant);
    setCopyCurrency('USD');
    setCopyCapitalInput('10000');
    setCopyLeverage(participant.strategy.leverage);
    setCopyRiskPct(participant.strategy.riskPercent);
  }, []);

  const copySizingPreview = useMemo(() => {
    if (!copyTarget) return null;
    const parsed = Number(copyCapitalInput.replace(/[^\d.]/g, '')) || 0;
    const capitalUsd =
      copyCurrency === 'IDR' ? parsed / usdIdrRate : parsed;
    const safeCapitalUsd = Math.max(50, capitalUsd);
    const riskAmountUsd = safeCapitalUsd * (copyRiskPct / 100);
    const slPct = copyTarget.strategy.stopLossPct / 100;
    const tpPct = copyTarget.strategy.takeProfitPct / 100;
    const positionNotionalUsd = Math.min(safeCapitalUsd * copyLeverage, slPct > 0 ? riskAmountUsd / slPct : safeCapitalUsd);
    const requiredMarginUsd = copyLeverage > 0 ? positionNotionalUsd / copyLeverage : positionNotionalUsd;
    const estProfitUsd = positionNotionalUsd * tpPct;
    const estLossUsd = positionNotionalUsd * slPct;

    const entryPrice = copyTarget.basePriceUsd;
    const isLong = copyTarget.strategy.bias === 'LONG';
    const stopLossPrice = Number(
      (entryPrice * (isLong ? 1 - slPct : 1 + slPct)).toFixed(entryPrice < 10 ? 4 : 2),
    );
    const takeProfitPrice = Number(
      (entryPrice * (isLong ? 1 + tpPct : 1 - tpPct)).toFixed(entryPrice < 10 ? 4 : 2),
    );

    return {
      safeCapitalUsd,
      positionNotionalUsd,
      requiredMarginUsd,
      estProfitUsd,
      estLossUsd,
      entryPrice,
      stopLossPrice,
      takeProfitPrice,
    };
  }, [copyTarget, copyCapitalInput, copyCurrency, copyLeverage, copyRiskPct, usdIdrRate]);

  const handleConfirmCopyToDemo = () => {
    if (!copyTarget || !copySizingPreview) return;
    onCopyStrategyToDemo({
      symbol: copyTarget.primarySymbol,
      timeframe: copyTarget.strategy.timeframe,
      capitalUsd: Math.round(copySizingPreview.safeCapitalUsd * 100) / 100,
      currency: copyCurrency,
      leverage: copyLeverage,
      riskPercent: copyRiskPct,
      side: copyTarget.strategy.bias,
      entryPrice: copySizingPreview.entryPrice,
      stopLossPrice: copySizingPreview.stopLossPrice,
      takeProfitPrice: copySizingPreview.takeProfitPrice,
      strategyName: copyTarget.strategy.name,
      authorName: copyTarget.displayName,
      overlays: copyTarget.strategy.overlays,
      subPanes: copyTarget.strategy.subPanes,
    });
    setCopyTarget(null);
  };

  const handleSubmitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    if (!user) {
      onRequireSignIn();
      return;
    }
    if (myEntryToday) {
      setRegError('Akun Anda sudah terdaftar pada ronde hari ini.');
      return;
    }
    if (isQuotaFull) {
      setRegError(`Kuota hari ini sudah penuh (${COMPETITION_DAILY_HUMAN_LIMIT}/${COMPETITION_DAILY_HUMAN_LIMIT}).`);
      return;
    }
    const cleanName = regName.trim();
    const cleanContact = regContact.trim();
    const cleanSymbol = regSymbol.trim().toUpperCase();
    const cleanStrategyName = regStrategyName.trim();
    const cleanSummary = regStrategySummary.trim();

    if (cleanName.length < 2) {
      setRegError('Nama panggilan minimal 2 karakter.');
      return;
    }
    if (cleanContact.length < 3) {
      setRegError('Masukkan email atau kontak singkat untuk verifikasi pemenang.');
      return;
    }
    if (cleanSymbol.length < 2) {
      setRegError('Pilih atau ketik aset utama yang akan diperdagangkan.');
      return;
    }
    if (cleanStrategyName.length < 2) {
      setRegError('Isi nama strategi singkat Anda.');
      return;
    }
    if (cleanSummary.length < 8) {
      setRegError('Tuliskan ringkasan strategi minimal 8 karakter.');
      return;
    }

    const assetMeta = resolveCompetitionAssetMeta(cleanSymbol);
    setIsSubmitting(true);
    try {
      await registerCompetitionEntry(user, roundDate, {
        displayName: cleanName,
        contact: cleanContact,
        primarySymbol: assetMeta.symbol,
        assetClass: assetMeta.assetClass,
        strategyName: cleanStrategyName,
        strategyStyle: regStrategyStyle,
        strategySummary: cleanSummary,
        timeframe: regTimeframe,
        bias: regBias,
        leverage: regLeverage,
        riskPercent: regRiskPct,
        targetRatio: regTargetRatio,
        initialCapitalUsd: regCapitalUsd,
      });
      setIsRegisterOpen(false);
      setCelebrationMsg(
        `Selamat bergabung, ${cleanName}! Kamu resmi terdaftar di Lomba Trading (Demo) hari ini dengan pair ${assetMeta.symbol}.`,
      );
      setRegStrategyName('');
      setRegStrategySummary('');
      window.setTimeout(() => setCelebrationMsg(null), 9000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'ALREADY_REGISTERED_TODAY') {
        setRegError('Anda sudah terdaftar pada ronde hari ini.');
      } else if (msg === 'DAILY_LIMIT_REACHED') {
        setRegError(
          `Kuota hari ini sudah penuh (${COMPETITION_DAILY_HUMAN_LIMIT}/${COMPETITION_DAILY_HUMAN_LIMIT}). Silakan daftar kembali setelah reset 00:00 WIB.`,
        );
      } else {
        setRegError('Gagal menyimpan pendaftaran. Pastikan akun Google sudah terverifikasi lalu coba lagi.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const liveSimData = useMemo(() => {
    if (!livePreviewTarget) return null;
    return generateLiveSimulatedSeries(livePreviewTarget, liveTick, 36);
  }, [livePreviewTarget, liveTick]);

  return (
    <div className="space-y-5 min-w-0">
      {/* Celebration Banner on Registration */}
      {celebrationMsg && (
        <div
          role="status"
          className="relative overflow-hidden rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-4 py-3.5 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-emerald-900 dark:text-emerald-100">
                Pendaftaran Berhasil
              </p>
              <p className="text-xs text-emerald-800 dark:text-emerald-200 mt-0.5">
                {celebrationMsg}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCelebrationMsg(null)}
            className="p-1 rounded-lg text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 shrink-0 cursor-pointer"
            aria-label="Tutup notifikasi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Festive Hero Prize Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-white p-5 sm:p-7">
        {/* Subtle festive radial glow layers */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-16 w-80 h-80 rounded-full bg-amber-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-12 w-72 h-72 rounded-full bg-emerald-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[220px] rounded-full bg-indigo-500/10 blur-3xl"
        />

        <div className="relative z-10 flex flex-col xl:flex-row xl:items-end justify-between gap-6">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              <span className="inline-flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5" />
                Lomba Trading Solvee
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-emerald-300">Crypto 24/7 &amp; Multi-Aset</span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-300 font-mono tabular-nums">Ronde {roundDate} WIB</span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white leading-tight text-balance">
              Lomba Trading Solvee — Rebut{' '}
              <span className="text-amber-300 whitespace-nowrap">Upgrade Pro Gratis</span> &amp;
              Voucher Diskon
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Uji strategi trading Anda secara terbuka bersama peserta{' '}
              <strong className="text-white">Trader Real</strong> dan benchmark{' '}
              <strong className="text-white">AI / Bot</strong> (bebas aset, diutamakan Crypto 24
              jam). Juara 1 meraih <strong className="text-white">Gratis Upgrade Pro Solvee</strong>,
              Juara 2 <strong className="text-white">Voucher Diskon 50%</strong>, dan Juara 3{' '}
              <strong className="text-white">Voucher Diskon 30%</strong>. Strategi peserta hanya
              dapat disalin ke akun <strong className="text-white">Trading Demo biasa</strong>.
            </p>

            {/* Fair-play transparent notice */}
            <div className="inline-flex items-start gap-2 rounded-lg border border-emerald-400/25 bg-emerald-950/50 px-3 py-2 text-[11px] sm:text-xs text-emerald-100 max-w-2xl">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Kompetisi transparan &amp; adil: peringkat murni dihitung dari ROI simulasi. Label
                dan filter <strong className="text-white">Trader Real</strong> vs{' '}
                <strong className="text-white">AI / Bot</strong> selalu ditampilkan jujur. Hadiah
                upgrade Pro dan voucher hanya berlaku bagi peserta Trader Real terverifikasi.
              </span>
            </div>
          </div>

          {/* Right CTA & Countdown + Daily Quota */}
          <div className="w-full xl:w-[340px] shrink-0 rounded-xl border border-white/15 bg-white/5 backdrop-blur-sm p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-300 inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-300" />
                Reset Ronde 00:00 WIB
              </span>
              <span className="font-mono tabular-nums font-bold text-amber-300 text-sm">
                {formatCountdown(countdownMs)}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-emerald-400" />
                  Kuota Trader Real Hari Ini
                </span>
                <span className="font-mono tabular-nums font-bold text-white">
                  {humanCountToday} / {COMPETITION_DAILY_HUMAN_LIMIT}
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 ${
                    isQuotaFull ? 'bg-rose-500' : 'bg-emerald-400'
                  }`}
                  style={{
                    width: `${Math.min(100, (humanCountToday / COMPETITION_DAILY_HUMAN_LIMIT) * 100)}%`,
                  }}
                />
              </div>
              <p className="text-[11px] text-slate-400">
                {isQuotaFull
                  ? 'Kuota hari ini penuh (15/15). Ronde berikutnya dibuka pukul 00:00 WIB.'
                  : `Tersisa ${remainingSlots} slot pendaftaran trader real hari ini.`}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row xl:flex-col gap-2">
              <button
                type="button"
                disabled={isQuotaFull || Boolean(myEntryToday)}
                onClick={() => {
                  setRegError(null);
                  setIsRegisterOpen(true);
                }}
                className="w-full px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>
                  {myEntryToday
                    ? 'Sudah Terdaftar Hari Ini'
                    : isQuotaFull
                    ? 'Kuota Penuh (15/15)'
                    : 'Daftar Lomba Sekarang'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (podiumTop3[0]) {
                    setLivePreviewTarget(podiumTop3[0]);
                    setLiveTick(0);
                  }
                }}
                className="w-full px-4 py-2 rounded-lg border border-white/20 bg-white/5 hover:bg-white/10 text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MonitorPlay className="w-3.5 h-3.5 text-emerald-300" />
                <span>Intip Layar Simulasi #1</span>
              </button>
            </div>
          </div>
        </div>

        {/* 3 Prize Tiers Strip */}
        <div className="relative z-10 mt-6 pt-5 border-t border-white/10 grid grid-cols-1 md:grid-cols-3 gap-3">
          {COMPETITION_PRIZES.map((prize) => {
            const isFirst = prize.rank === 1;
            const isSecond = prize.rank === 2;
            const cardTone = isFirst
              ? 'border-amber-400/50 bg-amber-500/15'
              : isSecond
              ? 'border-slate-300/35 bg-slate-100/10'
              : 'border-orange-400/40 bg-orange-500/10';
            const textTone = isFirst
              ? 'text-amber-300'
              : isSecond
              ? 'text-slate-200'
              : 'text-orange-300';
            return (
              <div
                key={prize.rank}
                className={`rounded-xl border ${cardTone} px-4 py-3.5 flex items-center justify-between gap-3`}
              >
                <div className="min-w-0">
                  <div className={`text-[11px] font-bold uppercase tracking-wider ${textTone}`}>
                    {prize.label} · {prize.subtitle}
                  </div>
                  <div className="text-xl sm:text-2xl font-extrabold text-white font-mono tabular-nums mt-0.5">
                    {prize.amountFormatted}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">{prize.detail}</div>
                </div>
                <div
                  className={`w-11 h-11 rounded-xl border border-white/15 bg-black/25 flex items-center justify-center shrink-0 ${textTone}`}
                >
                  {isFirst ? (
                    <Crown className="w-5 h-5" />
                  ) : isSecond ? (
                    <Trophy className="w-5 h-5" />
                  ) : (
                    <Award className="w-5 h-5" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Compact Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total Peserta Aktif
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {fullLeaderboard.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {humanCountToday} Real · {stats.botCount} AI/Bot
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            ROI Tertinggi Saat Ini
          </div>
          <div
            className={`text-xl font-bold font-mono tabular-nums mt-1 ${
              stats.topRoi >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {stats.topRoi >= 0 ? '+' : ''}
            {stats.topRoi.toFixed(2)}%
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {podiumTop3[0]?.displayName || '—'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Strategi Crypto 24/7
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {stats.cryptoCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Pasar aktif tanpa henti
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Slot Trader Real Tersisa
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {remainingSlots} / {COMPETITION_DAILY_HUMAN_LIMIT}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Maks. 15 pendaftar/hari
          </div>
        </div>
      </section>

      {/* Top 3 Podium Spotlight */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-500 shrink-0" />
              <span>Podium 3 Besar Sementara</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Peringkat diurutkan murni dari ROI simulasi tertinggi. Fitur Copy Strategi hanya
              diterapkan ke akun Trading Demo biasa (bukan di Lomba Trading).
            </p>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Update {roundDate} WIB
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
          {[podiumTop3[1], podiumTop3[0], podiumTop3[2]].map((participant, slotIdx) => {
            if (!participant) return null;
            const visualRank = participant.rank;
            const isChampion = visualRank === 1;
            const prizeInfo = COMPETITION_PRIZES.find((p) => p.rank === visualRank);
            const ringStyle = isChampion
              ? 'border-amber-300 dark:border-amber-500/60 bg-amber-50/40 dark:bg-amber-950/20 lg:-mt-2 lg:mb-2'
              : visualRank === 2
              ? 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
              : 'border-orange-200 dark:border-orange-800/60 bg-white dark:bg-slate-900';
            const rankColor = isChampion
              ? 'text-amber-600 dark:text-amber-400'
              : visualRank === 2
              ? 'text-slate-600 dark:text-slate-300'
              : 'text-orange-600 dark:text-orange-400';

            return (
              <article
                key={participant.id}
                className={`rounded-2xl border ${ringStyle} p-4 sm:p-5 flex flex-col justify-between gap-4 transition ${
                  slotIdx === 1 ? 'order-first lg:order-none' : ''
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-xl bg-gradient-to-br ${participant.avatarTone} text-white font-bold text-sm flex items-center justify-center shrink-0`}
                      >
                        {participant.participantType === 'ai_bot' ? (
                          <Bot className="w-5 h-5" />
                        ) : (
                          getParticipantInitials(participant.displayName)
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className={`text-[11px] font-bold uppercase tracking-wider ${rankColor}`}>
                          #{visualRank} · {prizeInfo?.amountFormatted || 'Podium'}
                        </div>
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                          {participant.displayName}
                        </h3>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5">
                          <span>
                            {participant.participantType === 'ai_bot' ? 'AI / Bot' : 'Trader Real'}
                          </span>
                          <span>·</span>
                          <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                            {participant.primarySymbol}
                          </span>
                          {participant.isCrypto247 && (
                            <>
                              <span>·</span>
                              <span className="text-emerald-600 dark:text-emerald-400">24/7</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-lg sm:text-xl font-extrabold font-mono tabular-nums ${
                          participant.roiPct >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {participant.roiPct >= 0 ? '+' : ''}
                        {participant.roiPct.toFixed(2)}%
                      </div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        ROI Simulasi
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {participant.strategy.name}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                        {participant.strategy.timeframe} · {participant.strategy.bias} {participant.strategy.leverage}x
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {participant.strategy.summary}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center pt-1">
                    <div>
                      <div className="text-[10px] uppercase text-slate-500 dark:text-slate-400">
                        Win Rate
                      </div>
                      <div className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                        {participant.winRatePct.toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-slate-500 dark:text-slate-400">
                        Equity
                      </div>
                      <div className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                        {formatUsdCompact(participant.currentEquityUsd)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-slate-500 dark:text-slate-400">
                        Max DD
                      </div>
                      <div className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                        {participant.maxDrawdownPct.toFixed(1)}%
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setLivePreviewTarget(participant);
                      setLiveTick(0);
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <MonitorPlay className="w-3.5 h-3.5 shrink-0" />
                    <span>Layar Live</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openCopyModal(participant)}
                    className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 shrink-0" />
                    <span>Copy Strategi</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Leaderboard Controls + Full Table */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `Semua (${fullLeaderboard.length})` },
                { id: 'human', label: `Trader Real (${humanCountToday})` },
                { id: 'ai_bot', label: `AI / Bot (${stats.botCount})` },
                { id: 'crypto', label: `Crypto 24/7 (${stats.cryptoCount})` },
              ] as Array<{ id: LeaderboardFilter; label: string }>
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, pair, atau strategi..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>
        </div>

        {loadError && (
          <div className="px-4 py-3 text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800/60 flex items-center gap-2">
            <Info className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {isLoadingEntries ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
            <span>Memuat leaderboard peserta hari ini...</span>
          </div>
        ) : filteredLeaderboard.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Users className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Belum ada peserta pada filter ini
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {filter === 'human'
                  ? 'Jadilah Trader Real pertama yang bergabung pada ronde hari ini!'
                  : 'Ubah kata kunci pencarian atau pilih tab Semua Peserta.'}
              </p>
            </div>
            {filter === 'human' && !isQuotaFull && !myEntryToday && (
              <button
                type="button"
                onClick={() => setIsRegisterOpen(true)}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Daftar Sekarang</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/40">
                    <th className="py-2.5 pl-4 pr-2 font-semibold w-14">#</th>
                    <th className="py-2.5 px-3 font-semibold">Peserta</th>
                    <th className="py-2.5 px-3 font-semibold">Aset &amp; Strategi</th>
                    <th className="py-2.5 px-3 font-semibold text-right">ROI</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Equity</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Win Rate</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Trade</th>
                    <th className="py-2.5 pl-3 pr-4 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {filteredLeaderboard.map((item) => {
                    const isMe = Boolean(user && item.userId === user.uid);
                    const prizeLabel =
                      item.rank === 1
                        ? 'Gratis Pro'
                        : item.rank === 2
                        ? 'Diskon 50%'
                        : item.rank === 3
                        ? 'Diskon 30%'
                        : null;
                    return (
                      <tr
                        key={item.id}
                        className={`transition hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                          isMe ? 'bg-emerald-50/60 dark:bg-emerald-950/25' : ''
                        }`}
                      >
                        <td className="py-3 pl-4 pr-2 font-mono tabular-nums font-bold">
                          <span
                            className={
                              item.rank === 1
                                ? 'text-amber-600 dark:text-amber-400'
                                : item.rank === 2
                                ? 'text-slate-600 dark:text-slate-300'
                                : item.rank === 3
                                ? 'text-orange-600 dark:text-orange-400'
                                : 'text-slate-500 dark:text-slate-400'
                            }
                          >
                            #{item.rank}
                          </span>
                          {prizeLabel && (
                            <div className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                              {prizeLabel}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5 min-w-[180px]">
                            <div
                              className={`w-8 h-8 rounded-lg bg-gradient-to-br ${item.avatarTone} text-white text-[11px] font-bold flex items-center justify-center shrink-0`}
                            >
                              {item.participantType === 'ai_bot' ? (
                                <Bot className="w-4 h-4" />
                              ) : (
                                getParticipantInitials(item.displayName)
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {item.displayName}
                                {isMe ? ' (Anda)' : ''}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                                <span
                                  className={
                                    item.participantType === 'ai_bot'
                                      ? 'text-indigo-600 dark:text-indigo-400 font-medium'
                                      : 'text-emerald-600 dark:text-emerald-400 font-medium'
                                  }
                                >
                                  {item.participantType === 'ai_bot' ? 'AI / Bot' : 'Trader Real'}
                                </span>
                                <span>·</span>
                                <span className="truncate">{item.handle}</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 max-w-[290px]">
                          <div className="flex items-center gap-1.5 font-mono text-[11px]">
                            <span className="font-bold text-slate-900 dark:text-slate-100">
                              {item.primarySymbol}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span
                              className={
                                item.strategy.bias === 'LONG'
                                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                  : 'text-rose-600 dark:text-rose-400 font-semibold'
                              }
                            >
                              {item.strategy.bias}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-500 dark:text-slate-400">
                              {item.strategy.timeframe} {item.strategy.leverage}x
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-700 dark:text-slate-300 font-medium truncate mt-0.5">
                            {item.strategy.name}
                          </div>
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums font-bold ${
                            item.roiPct >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {item.roiPct >= 0 ? '+' : ''}
                          {item.roiPct.toFixed(2)}%
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {formatUsdCompact(item.currentEquityUsd)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {item.winRatePct.toFixed(1)}%
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {item.totalTrades}
                        </td>
                        <td className="py-3 pl-3 pr-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setLivePreviewTarget(item);
                                setLiveTick(0);
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                            >
                              <MonitorPlay className="w-3.5 h-3.5" />
                              <span>Live</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openCopyModal(item)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-[11px] font-semibold text-white inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Leaderboard */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {filteredLeaderboard.map((item) => {
                const isMe = Boolean(user && item.userId === user.uid);
                return (
                  <div
                    key={item.id}
                    className={`p-4 space-y-2.5 ${
                      isMe ? 'bg-emerald-50/50 dark:bg-emerald-950/20' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono tabular-nums font-bold text-xs text-slate-500 dark:text-slate-400 w-6 shrink-0">
                          #{item.rank}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                            {item.displayName}
                            {isMe ? ' (Anda)' : ''}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {item.participantType === 'ai_bot' ? 'AI / Bot' : 'Trader Real'} ·{' '}
                            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                              {item.primarySymbol}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div
                        className={`text-sm font-extrabold font-mono tabular-nums shrink-0 ${
                          item.roiPct >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {item.roiPct >= 0 ? '+' : ''}
                        {item.roiPct.toFixed(2)}%
                      </div>
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-semibold">{item.strategy.name}</span> ·{' '}
                      <span className="font-mono text-[11px]">
                        {item.strategy.timeframe} {item.strategy.bias} {item.strategy.leverage}x
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        WR {item.winRatePct.toFixed(0)}% · {item.totalTrades} trade
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setLivePreviewTarget(item);
                            setLiveTick(0);
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MonitorPlay className="w-3.5 h-3.5" />
                          <span>Live</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openCopyModal(item)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Footnote on transparency */}
      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
        Catatan transparansi: Fitur <strong>Layar Live</strong> menampilkan pratinjau simulasi
        grafik real-time berdasarkan parameter strategi peserta (bukan rekaman video livestream
        kamera/layar pribadi). Peserta AI / Bot ditandai secara eksplisit dan bersaing secara
        terbuka dengan peserta Trader Real murni berdasarkan ROI simulasi.
      </p>

      {/* MODAL: Live Simulated Trading Screen Preview */}
      {livePreviewTarget && liveSimData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label={`Layar simulasi ${livePreviewTarget.displayName}`}
        >
          <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 text-slate-100 shadow-2xl">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 p-4 border-b border-slate-800 bg-slate-950/95 backdrop-blur">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-wider font-semibold">
                  <span className="text-emerald-400 inline-flex items-center gap-1">
                    <Activity className="w-3.5 h-3.5" />
                    Pratinjau Layar Simulasi Real-Time
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-400">Bukan Video Livestream Pribadi</span>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-white mt-0.5 truncate">
                  #{livePreviewTarget.rank} {livePreviewTarget.displayName} —{' '}
                  <span className="font-mono text-amber-300">{livePreviewTarget.primarySymbol}</span>
                </h3>
                <p className="text-xs text-slate-400">
                  {livePreviewTarget.participantType === 'ai_bot' ? 'AI / Bot' : 'Trader Real'} ·{' '}
                  {livePreviewTarget.strategy.name} ({livePreviewTarget.strategy.timeframe}{' '}
                  {livePreviewTarget.strategy.bias} {livePreviewTarget.strategy.leverage}x)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLivePreviewTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 shrink-0 cursor-pointer"
                aria-label="Tutup layar simulasi"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {/* Top live metrics bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                  <div className="text-[10px] uppercase text-slate-400">Harga Simulasi</div>
                  <div className="text-base font-bold font-mono tabular-nums text-white mt-0.5">
                    {formatAssetPrice(liveSimData.lastPrice)}
                  </div>
                  <div
                    className={`text-[11px] font-mono tabular-nums ${
                      liveSimData.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {liveSimData.changePct >= 0 ? '+' : ''}
                    {liveSimData.changePct.toFixed(2)}% sesi
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                  <div className="text-[10px] uppercase text-slate-400">ROI Ronde Ini</div>
                  <div
                    className={`text-base font-bold font-mono tabular-nums mt-0.5 ${
                      livePreviewTarget.roiPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {livePreviewTarget.roiPct >= 0 ? '+' : ''}
                    {livePreviewTarget.roiPct.toFixed(2)}%
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                    PF {livePreviewTarget.profitFactor.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                  <div className="text-[10px] uppercase text-slate-400">Entry / TP / SL</div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-200 mt-1 space-y-0.5">
                    <div>E: {formatAssetPrice(liveSimData.entryPrice)}</div>
                    <div className="text-emerald-400">
                      TP: {formatAssetPrice(liveSimData.takeProfitPrice)}
                    </div>
                    <div className="text-rose-400">
                      SL: {formatAssetPrice(liveSimData.stopLossPrice)}
                    </div>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                  <div className="text-[10px] uppercase text-slate-400">Win Rate &amp; DD</div>
                  <div className="text-base font-bold font-mono tabular-nums text-white mt-0.5">
                    {livePreviewTarget.winRatePct.toFixed(1)}%
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                    Max DD {livePreviewTarget.maxDrawdownPct.toFixed(1)}%
                  </div>
                </div>
              </div>

              {/* SVG Live Candlestick Chart */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3">
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2">
                  <span className="font-mono">
                    {livePreviewTarget.primarySymbol} · {livePreviewTarget.strategy.timeframe} · EMA(20)
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    {livePreviewTarget.strategy.bias === 'LONG' ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : (
                      <TrendingDown className="w-3.5 h-3.5" />
                    )}
                    Bias {livePreviewTarget.strategy.bias}
                  </span>
                </div>
                <SimulatedCandlestickSvg
                  candles={liveSimData.candles}
                  entryPrice={liveSimData.entryPrice}
                  stopLossPrice={liveSimData.stopLossPrice}
                  takeProfitPrice={liveSimData.takeProfitPrice}
                />
              </div>

              {/* Rules + Recent Trades */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Aturan Strategi
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-300">
                    {livePreviewTarget.strategy.entryRules.map((rule, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400 font-mono">
                    Leverage {livePreviewTarget.strategy.leverage}x · Risk{' '}
                    {livePreviewTarget.strategy.riskPercent}% · R:R 1:
                    {livePreviewTarget.strategy.targetRatio}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Riwayat Eksekusi Simulasi
                  </h4>
                  <div className="divide-y divide-slate-800 text-xs">
                    {liveSimData.recentTrades.map((tr) => (
                      <div key={tr.id} className="py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono text-[11px] text-slate-200">
                            <span
                              className={
                                tr.side === 'LONG' ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'
                              }
                            >
                              {tr.side}
                            </span>{' '}
                            {tr.symbol}
                          </div>
                          <div className="text-[10px] text-slate-500">{tr.timeAgo}</div>
                        </div>
                        <div
                          className={`font-mono tabular-nums font-bold text-xs ${
                            tr.pnlPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {tr.pnlPct >= 0 ? '+' : ''}
                          {tr.pnlPct.toFixed(2)}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-800">
                <p className="text-[11px] text-slate-400">{livePreviewTarget.streamNote}</p>
                <button
                  type="button"
                  onClick={() => {
                    const target = livePreviewTarget;
                    setLivePreviewTarget(null);
                    openCopyModal(target);
                  }}
                  className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy ke Trading Demo Biasa</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Copy Strategy with Adjustable Capital */}
      {copyTarget && copySizingPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Copy strategi ke Trading Demo"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
            <div className="flex items-start justify-between gap-3 p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Copy ke Trading Demo Biasa
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                  {copyTarget.strategy.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Dari {copyTarget.displayName} ({copyTarget.participantType === 'ai_bot' ? 'AI / Bot' : 'Trader Real'}) ·{' '}
                  <span className="font-mono font-semibold">{copyTarget.primarySymbol}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCopyTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Tutup modal copy"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {/* Currency toggle & Capital input */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Modal Trading Demo Pilihanmu
                  </label>
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
                    {(['USD', 'IDR'] as const).map((cur) => (
                      <button
                        key={cur}
                        type="button"
                        onClick={() => {
                          setCopyCurrency(cur);
                          setCopyCapitalInput(cur === 'IDR' ? '15000000' : '10000');
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                          copyCurrency === cur
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {cur}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  min={copyCurrency === 'IDR' ? 100000 : 50}
                  value={copyCapitalInput}
                  onChange={(e) => setCopyCapitalInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
                <div className="flex flex-wrap gap-1.5">
                  {(copyCurrency === 'IDR'
                    ? [
                        { label: 'Rp 5 Jt', val: '5000000' },
                        { label: 'Rp 15 Jt', val: '15000000' },
                        { label: 'Rp 50 Jt', val: '50000000' },
                        { label: 'Rp 100 Jt', val: '100000000' },
                      ]
                    : [
                        { label: '$1,000', val: '1000' },
                        { label: '$5,000', val: '5000' },
                        { label: '$10,000', val: '10000' },
                        { label: '$25,000', val: '25000' },
                      ]
                  ).map((preset) => (
                    <button
                      key={preset.val}
                      type="button"
                      onClick={() => setCopyCapitalInput(preset.val)}
                      className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-mono text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Leverage & Risk */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Leverage ({copyLeverage}x)
                  </label>
                  <select
                    value={copyLeverage}
                    onChange={(e) => setCopyLeverage(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-100"
                  >
                    {LEVERAGE_OPTIONS.map((lv) => (
                      <option key={lv} value={lv}>
                        {lv}x
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Risiko / Trade (%)
                  </label>
                  <input
                    type="number"
                    min={0.2}
                    max={10}
                    step={0.1}
                    value={copyRiskPct}
                    onChange={(e) => setCopyRiskPct(Math.max(0.2, Math.min(10, Number(e.target.value) || 1)))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {/* Sizing preview */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Pair &amp; Timeframe</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                    {copyTarget.primarySymbol} · {copyTarget.strategy.timeframe} ({copyTarget.strategy.bias})
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Estimasi Margin Terpakai</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {copyCurrency === 'IDR'
                      ? formatIdr(copySizingPreview.requiredMarginUsd * usdIdrRate)
                      : formatUsdCompact(copySizingPreview.requiredMarginUsd)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Est. Profit di TP</span>
                  <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                    +
                    {copyCurrency === 'IDR'
                      ? formatIdr(copySizingPreview.estProfitUsd * usdIdrRate)
                      : formatUsdCompact(copySizingPreview.estProfitUsd)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Est. Risiko di SL</span>
                  <span className="font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400">
                    -
                    {copyCurrency === 'IDR'
                      ? formatIdr(copySizingPreview.estLossUsd * usdIdrRate)
                      : formatUsdCompact(copySizingPreview.estLossUsd)}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-sky-200 dark:border-sky-800/60 bg-sky-50 dark:bg-sky-950/35 px-3 py-2 text-[11px] text-sky-800 dark:text-sky-200 flex items-start gap-2">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  Strategi hanya disalin ke akun <strong>Trading Demo biasa</strong> untuk simulasi
                  mandiri dan tidak masuk ke posisi maupun skor Lomba Trading.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setCopyTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCopyToDemo}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Terapkan ke Trading Demo Biasa</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Minimal Registration Form (Max 15 Real Participants/Day) */}
      {isRegisterOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Pendaftaran Lomba Trading Demo"
        >
          <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Ronde {roundDate} WIB · Sisa {remainingSlots}/{COMPETITION_DAILY_HUMAN_LIMIT} Slot
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  Daftar Peserta Lomba Trading (Demo)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Hanya data yang dibutuhkan. Kontak Anda disimpan privat untuk keperluan verifikasi
                  pemenang dan tidak ditampilkan di leaderboard publik.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsRegisterOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                aria-label="Tutup form pendaftaran"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!user ? (
              <div className="p-6 text-center space-y-4">
                <LogIn className="w-9 h-9 text-emerald-600 mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Masuk Google untuk Menyimpan Pendaftaran
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                    Satu akun dibatasi 1 slot per ronde agar kuota harian 15 peserta tetap adil bagi
                    semua trader.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onRequireSignIn}
                  className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Masuk dengan Google</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitRegistration} className="p-4 sm:p-5 space-y-4">
                {regError && (
                  <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                    {regError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Nama Panggilan (Publik) *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={60}
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Mis. Raka Trader"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Email / Kontak Hadiah (Privat) *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={160}
                      value={regContact}
                      onChange={(e) => setRegContact(e.target.value)}
                      placeholder="email@contoh.com / Telegram"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Aset Utama (Prioritas Crypto 24/7, Bebas Aset Apa Pun) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={24}
                    value={regSymbol}
                    onChange={(e) => setRegSymbol(e.target.value.toUpperCase())}
                    placeholder="BTC/USDT, ETH/USDT, XAU/USD, BBCA.JK..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {COMPETITION_ASSET_OPTIONS.slice(0, 8).map((opt) => (
                      <button
                        key={opt.symbol}
                        type="button"
                        onClick={() => setRegSymbol(opt.symbol)}
                        className={`px-2 py-1 rounded-md text-[11px] font-mono border cursor-pointer ${
                          regSymbol === opt.symbol
                            ? 'bg-emerald-600 border-emerald-600 text-white font-bold'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {opt.symbol}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Nama Strategi *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={regStrategyName}
                      onChange={(e) => setRegStrategyName(e.target.value)}
                      placeholder="Mis. Breakout Sesi Asia BTC"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Gaya Trading
                    </label>
                    <select
                      value={regStrategyStyle}
                      onChange={(e) => setRegStrategyStyle(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                    >
                      {STRATEGY_STYLES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Ringkasan Aturan Strategi *
                  </label>
                  <textarea
                    required
                    rows={2}
                    maxLength={320}
                    value={regStrategySummary}
                    onChange={(e) => setRegStrategySummary(e.target.value)}
                    placeholder="Contoh: Entry LONG saat harga reclaim VWAP dengan konfirmasi RSI > 52 dan volume meningkat..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Arah Bias
                    </label>
                    <select
                      value={regBias}
                      onChange={(e) => setRegBias(e.target.value === 'SHORT' ? 'SHORT' : 'LONG')}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-100"
                    >
                      <option value="LONG">LONG</option>
                      <option value="SHORT">SHORT</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Timeframe
                    </label>
                    <select
                      value={regTimeframe}
                      onChange={(e) => setRegTimeframe(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-100"
                    >
                      {TIMEFRAME_OPTIONS.map((tf) => (
                        <option key={tf} value={tf}>
                          {tf}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Leverage
                    </label>
                    <select
                      value={regLeverage}
                      onChange={(e) => setRegLeverage(Number(e.target.value))}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-100"
                    >
                      {LEVERAGE_OPTIONS.map((lv) => (
                        <option key={lv} value={lv}>
                          {lv}x
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Risk %
                    </label>
                    <input
                      type="number"
                      min={0.5}
                      max={10}
                      step={0.5}
                      value={regRiskPct}
                      onChange={(e) => setRegRiskPct(Number(e.target.value) || 1)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Target R:R (1:X)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      step={0.1}
                      value={regTargetRatio}
                      onChange={(e) => setRegTargetRatio(Number(e.target.value) || 2)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Modal Virtual Awal (USD)
                    </label>
                    <input
                      type="number"
                      min={500}
                      max={1000000}
                      step={500}
                      value={regCapitalUsd}
                      onChange={(e) => setRegCapitalUsd(Math.max(500, Number(e.target.value) || 10000))}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsRegisterOpen(false)}
                    className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || isQuotaFull}
                    className="px-5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Mendaftarkan...</span>
                      </>
                    ) : (
                      <>
                        <Trophy className="w-3.5 h-3.5" />
                        <span>Konfirmasi Pendaftaran</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface SimulatedCandlestickSvgProps {
  candles: Array<{
    open: number;
    high: number;
    low: number;
    close: number;
    ema: number;
    volume: number;
  }>;
  entryPrice: number;
  stopLossPrice: number;
  takeProfitPrice: number;
}

const SimulatedCandlestickSvg: React.FC<SimulatedCandlestickSvgProps> = ({
  candles,
  entryPrice,
  stopLossPrice,
  takeProfitPrice,
}) => {
  const width = 760;
  const height = 240;
  const padTop = 18;
  const padBottom = 42;
  const chartH = height - padTop - padBottom;
  const padLeft = 8;
  const padRight = 66;
  const innerW = width - padLeft - padRight;

  const allValues = [
    ...candles.flatMap((c) => [c.high, c.low, c.ema]),
    entryPrice,
    stopLossPrice,
    takeProfitPrice,
  ];
  const minVal = Math.min(...allValues);
  const maxVal = Math.max(...allValues);
  const span = Math.max(maxVal - minVal, minVal * 0.002, 0.0001);

  const yOf = (val: number) => padTop + (1 - (val - minVal) / span) * chartH;
  const stepX = innerW / Math.max(1, candles.length);
  const bodyW = Math.max(4, stepX * 0.58);
  const maxVol = Math.max(1, ...candles.map((c) => c.volume));

  const emaPath = candles
    .map((c, i) => {
      const x = padLeft + i * stepX + stepX / 2;
      const y = yOf(c.ema);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-[210px] sm:h-[250px] block"
      role="img"
      aria-label="Grafik candlestick simulasi"
    >
      {/* Grid lines */}
      {[0, 0.25, 0.5, 0.75, 1].map((t) => {
        const y = padTop + t * chartH;
        const val = maxVal - t * span;
        return (
          <g key={t}>
            <line
              x1={padLeft}
              y1={y}
              x2={width - padRight}
              y2={y}
              stroke="#1e293b"
              strokeWidth="1"
              strokeDasharray="3 4"
            />
            <text
              x={width - padRight + 6}
              y={y + 3}
              fill="#94a3b8"
              fontSize="10"
              fontFamily="monospace"
            >
              {formatAssetPrice(val)}
            </text>
          </g>
        );
      })}

      {/* Volume bars */}
      {candles.map((c, i) => {
        const x = padLeft + i * stepX + (stepX - bodyW) / 2;
        const vh = (c.volume / maxVol) * 24;
        const bullish = c.close >= c.open;
        return (
          <rect
            key={`v-${i}`}
            x={x}
            y={height - 10 - vh}
            width={bodyW}
            height={vh}
            fill={bullish ? 'rgba(16,185,129,0.28)' : 'rgba(244,63,94,0.28)'}
          />
        );
      })}

      {/* Entry / TP / SL lines */}
      <line
        x1={padLeft}
        y1={yOf(takeProfitPrice)}
        x2={width - padRight}
        y2={yOf(takeProfitPrice)}
        stroke="#10b981"
        strokeWidth="1.2"
        strokeDasharray="5 4"
      />
      <text
        x={padLeft + 4}
        y={Math.max(12, yOf(takeProfitPrice) - 4)}
        fill="#34d399"
        fontSize="10"
        fontWeight="700"
        fontFamily="monospace"
      >
        TP {formatAssetPrice(takeProfitPrice)}
      </text>

      <line
        x1={padLeft}
        y1={yOf(entryPrice)}
        x2={width - padRight}
        y2={yOf(entryPrice)}
        stroke="#fbbf24"
        strokeWidth="1.2"
        strokeDasharray="4 4"
      />
      <text
        x={padLeft + 4}
        y={Math.max(12, yOf(entryPrice) - 4)}
        fill="#fbbf24"
        fontSize="10"
        fontWeight="700"
        fontFamily="monospace"
      >
        E {formatAssetPrice(entryPrice)}
      </text>

      <line
        x1={padLeft}
        y1={yOf(stopLossPrice)}
        x2={width - padRight}
        y2={yOf(stopLossPrice)}
        stroke="#f43f5e"
        strokeWidth="1.2"
        strokeDasharray="5 4"
      />
      <text
        x={padLeft + 4}
        y={Math.min(height - 34, yOf(stopLossPrice) + 12)}
        fill="#fb7185"
        fontSize="10"
        fontWeight="700"
        fontFamily="monospace"
      >
        SL {formatAssetPrice(stopLossPrice)}
      </text>

      {/* Candlesticks */}
      {candles.map((c, i) => {
        const cx = padLeft + i * stepX + stepX / 2;
        const bullish = c.close >= c.open;
        const color = bullish ? '#10b981' : '#f43f5e';
        const top = yOf(Math.max(c.open, c.close));
        const bottom = yOf(Math.min(c.open, c.close));
        const bodyH = Math.max(2, bottom - top);
        return (
          <g key={i}>
            <line
              x1={cx}
              y1={yOf(c.high)}
              x2={cx}
              y2={yOf(c.low)}
              stroke={color}
              strokeWidth="1.4"
            />
            <rect
              x={cx - bodyW / 2}
              y={top}
              width={bodyW}
              height={bodyH}
              rx="1"
              fill={color}
            />
          </g>
        );
      })}

      {/* EMA overlay */}
      <path d={emaPath} fill="none" stroke="#60a5fa" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
};
