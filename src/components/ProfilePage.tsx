import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Award,
  BarChart2,
  CheckCircle2,
  CreditCard,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  LogIn,
  LogOut,
  MessageSquare,
  Moon,
  Printer,
  RefreshCw,
  Save,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  TrendingDown,
  TrendingUp,
  Trophy,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { ScrollableSubMenu } from './ScrollableSubMenu';
import {
  ensureHumanCommunityProfile,
  getOrCreateDemoWallet,
  listDemoPositions,
  listUserCommunityComments,
  listUserCommunityThreads,
  listUserCustomSkills,
  listUserInvoices,
  updateHumanCommunityProfileDetails,
} from '../lib/firebase';
import type {
  AppSettingsData,
  BillingInvoice,
  CommunityComment,
  CommunityProfile,
  CommunityThread,
  CustomAiSkill,
  DemoAccountWallet,
  DemoPosition,
  ProfileSectionTab,
  SavedTradePlan,
  UserProfileData,
  UserTradingPreferences,
} from '../types/trading';
import {
  computeProfileAnalytics,
  DEFAULT_TRADING_PREFERENCES,
  downloadTradingCsvReport,
  downloadTradingHtmlReport,
  downloadTradingJsonReport,
  loadUserTradingPreferences,
  saveUserTradingPreferences,
  type FullReportBundle,
} from '../utils/profileMetrics';
import { formatPrice } from '../utils/tradeMath';

interface ProfilePageProps {
  user: User | null;
  userProfile: UserProfileData | null;
  appSettings: AppSettingsData;
  savedPlans: SavedTradePlan[];
  isDark: boolean;
  onToggleDark: () => void;
  onRequireSignIn: () => void;
  onSignOut: () => void;
  onRequireUpgrade: () => void;
  onNavigatePage: (page: 'dashboard' | 'demo' | 'community' | 'agents' | 'quant' | 'financials') => void;
  onPreferencesChanged?: (prefs: UserTradingPreferences) => void;
  onRequestManualRefresh?: (isManual: boolean) => Promise<Record<string, string> | null>;
}

const FX_USD_IDR_EST = 16200;

function formatUsd(val: number, showSign = false): string {
  const abs = Math.abs(val);
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);
  if (val < 0) return `-$${formatted}`;
  if (showSign && val > 0) return `+$${formatted}`;
  return `$${formatted}`;
}

function formatIdr(val: number): string {
  return `Rp ${Math.round(val).toLocaleString('id-ID')}`;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  user,
  userProfile,
  appSettings,
  savedPlans,
  isDark,
  onToggleDark,
  onRequireSignIn,
  onSignOut,
  onRequireUpgrade,
  onNavigatePage,
  onPreferencesChanged,
  onRequestManualRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileSectionTab>(() =>
    user?.uid ? loadUserTradingPreferences(user.uid).defaultProfileTab : 'overview',
  );

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [wallet, setWallet] = useState<DemoAccountWallet | null>(null);
  const [positions, setPositions] = useState<DemoPosition[]>([]);
  const [invoices, setInvoices] = useState<BillingInvoice[]>([]);
  const [communityProfile, setCommunityProfile] = useState<CommunityProfile | null>(null);
  const [threads, setThreads] = useState<CommunityThread[]>([]);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [customSkills, setCustomSkills] = useState<CustomAiSkill[]>([]);

  // Report Filters
  const [reportStatusFilter, setReportStatusFilter] = useState<'ALL' | 'CLOSED' | 'OPEN' | 'PENDING' | 'CANCELED'>('ALL');
  const [reportSideFilter, setReportSideFilter] = useState<'ALL' | 'LONG' | 'SHORT'>('ALL');
  const [reportSearch, setReportSearch] = useState<string>('');

  // Achievement Category Filter
  const [achCategoryFilter, setAchCategoryFilter] = useState<string>('ALL');

  // Equity Chart Hover Index
  const [hoverCurveIdx, setHoverCurveIdx] = useState<number | null>(null);

  // Settings Form State
  const [prefs, setPrefs] = useState<UserTradingPreferences>(() =>
    loadUserTradingPreferences(user?.uid),
  );
  const [bioDisplayName, setBioDisplayName] = useState<string>(userProfile?.displayName || '');
  const [bioText, setBioText] = useState<string>('');
  const [personaStyleText, setPersonaStyleText] = useState<string>('Trader Multi-Aset');
  const [isSavingSettings, setIsSavingSettings] = useState<boolean>(false);
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);

  const loadAllProfileData = useCallback(async (isManual = false) => {
    if (!user || !userProfile) return;
    if (isManual && onRequestManualRefresh) {
      const hdrs = await onRequestManualRefresh(true);
      if (!hdrs) return;
    }
    setIsLoading(true);
    setLoadError(null);
    try {
      const [w, pos, inv, commProf, usrThreads, usrComments, skills] = await Promise.all([
        getOrCreateDemoWallet(user.uid).catch(() => null),
        listDemoPositions(user.uid).catch(() => [] as DemoPosition[]),
        listUserInvoices(user.uid).catch(() => [] as BillingInvoice[]),
        ensureHumanCommunityProfile(user, userProfile.displayName).catch(() => null),
        listUserCommunityThreads(user.uid).catch(() => [] as CommunityThread[]),
        listUserCommunityComments(user.uid).catch(() => [] as CommunityComment[]),
        listUserCustomSkills(user.uid).catch(() => [] as CustomAiSkill[]),
      ]);

      setWallet(w);
      setPositions(pos);
      setInvoices(inv);
      setCommunityProfile(commProf);
      setThreads(usrThreads);
      setComments(usrComments);
      setCustomSkills(skills);

      if (commProf) {
        setBioDisplayName(commProf.displayName);
        setBioText(commProf.bio);
        setPersonaStyleText(commProf.personaStyle);
      } else {
        setBioDisplayName(userProfile.displayName);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Gagal memuat data profil pengguna.');
    } finally {
      setIsLoading(false);
    }
  }, [user, userProfile, onRequestManualRefresh]);

  useEffect(() => {
    if (user?.uid) {
      const loadedPrefs = loadUserTradingPreferences(user.uid);
      setPrefs(loadedPrefs);
      setActiveTab(loadedPrefs.defaultProfileTab || 'overview');
      void loadAllProfileData();
    }
  }, [user?.uid, loadAllProfileData]);

  const analytics = useMemo(() => {
    if (!userProfile) return null;
    return computeProfileAnalytics({
      userProfile,
      wallet,
      positions,
      savedPlans,
      communityProfile,
      customSkills,
      threads,
      comments,
    });
  }, [userProfile, wallet, positions, savedPlans, communityProfile, customSkills, threads, comments]);

  const filteredReportPositions = useMemo(() => {
    const q = reportSearch.trim().toLowerCase();
    return positions.filter((p) => {
      if (reportStatusFilter !== 'ALL' && p.status !== reportStatusFilter) return false;
      if (reportSideFilter !== 'ALL' && p.side !== reportSideFilter) return false;
      if (q && !p.symbol.toLowerCase().includes(q) && !p.assetClass.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [positions, reportStatusFilter, reportSideFilter, reportSearch]);

  const filteredAchievements = useMemo(() => {
    if (!analytics) return [];
    if (achCategoryFilter === 'ALL') return analytics.achievements;
    return analytics.achievements.filter((a) => a.category === achCategoryFilter);
  }, [analytics, achCategoryFilter]);

  const isProActive = useMemo(() => {
    if (!userProfile || userProfile.planTier !== 'pro') return false;
    if (!userProfile.proExpiresAt) return true;
    return new Date(userProfile.proExpiresAt).getTime() > Date.now();
  }, [userProfile]);

  const buildReportBundle = (): FullReportBundle | null => {
    if (!userProfile || !analytics) return null;
    return {
      userProfile,
      analytics,
      positions: filteredReportPositions.length > 0 ? filteredReportPositions : positions,
      savedPlans,
      invoices,
      generatedAt: new Date().toISOString(),
    };
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !userProfile) return;
    setIsSavingSettings(true);
    setSettingsNotice(null);
    try {
      saveUserTradingPreferences(user.uid, prefs);
      if (onPreferencesChanged) {
        onPreferencesChanged(prefs);
      }

      const updatedCommunity = await updateHumanCommunityProfileDetails(user, {
        displayName: bioDisplayName,
        bio: bioText,
        personaStyle: personaStyleText,
      });
      setCommunityProfile(updatedCommunity);
      setSettingsNotice('Pengaturan akun, profil komunitas, dan variabel default trading berhasil disimpan.');
    } catch (err) {
      setSettingsNotice(
        err instanceof Error ? err.message : 'Preferensi lokal disimpan; gagal memperbarui profil komunitas.',
      );
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleResetPrefs = () => {
    if (!user) return;
    setPrefs(DEFAULT_TRADING_PREFERENCES);
    saveUserTradingPreferences(user.uid, DEFAULT_TRADING_PREFERENCES);
    if (onPreferencesChanged) {
      onPreferencesChanged(DEFAULT_TRADING_PREFERENCES);
    }
    setSettingsNotice('Variabel default trading dikembalikan ke standar awal.');
  };

  // Auth Gate for Unregistered / Signed-out Visitors
  if (!user || !userProfile) {
    return (
      <section className="max-w-xl mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-5 my-6">
        <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto border border-emerald-200 dark:border-emerald-800">
          <UserCheck className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Profil & Dashboard Anggota Terdaftar
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Masuk dengan akun Google untuk mengakses dashboard performa portofolio, metrik Win Rate & Profit Factor, pencapaian trading, ekspor laporan CSV/PDF/JSON, manajemen langganan Pro, serta pengaturan variabel trading pribadi Anda.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onRequireSignIn}
            className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Masuk dengan Google</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigatePage('dashboard')}
            className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Kembali ke Pemindai
          </button>
        </div>
      </section>
    );
  }

  const initials = (communityProfile?.displayName || userProfile.displayName || 'TR')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  const scanLimit = userProfile.customScanLimit || appSettings.freeDailyScanLimit || 3;
  const remainingScans = isProActive ? Infinity : Math.max(0, scanLimit - userProfile.dailyScanCount);

  const tabs: Array<{ id: ProfileSectionTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Dashboard', icon: <Wallet className="w-3.5 h-3.5" /> },
    { id: 'metrics', label: 'Metrik & Analitik', icon: <BarChart2 className="w-3.5 h-3.5" /> },
    { id: 'reports', label: 'Report & Download', icon: <Download className="w-3.5 h-3.5" /> },
    { id: 'achievements', label: 'Pencapaian', icon: <Trophy className="w-3.5 h-3.5" /> },
    { id: 'contributions', label: 'Kontribusi & AI', icon: <MessageSquare className="w-3.5 h-3.5" /> },
    { id: 'subscription', label: 'Subscription', icon: <CreditCard className="w-3.5 h-3.5" /> },
    { id: 'settings', label: 'Pengaturan', icon: <Settings className="w-3.5 h-3.5" /> },
  ];

  // Equity Curve SVG Coordinate Calculation
  const curve = analytics?.equityCurve || [];
  const svgW = 720;
  const svgH = 220;
  const padL = 62;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;
  const curveMin = curve.length > 0 ? Math.min(...curve.map((c) => c.equityUsd)) * 0.995 : 0;
  const curveMax = curve.length > 0 ? Math.max(...curve.map((c) => c.equityUsd)) * 1.005 : 10000;
  const curveSpan = Math.max(10, curveMax - curveMin);

  const curvePts = curve.map((pt, i) => {
    const x = curve.length <= 1 ? padL : padL + (i / (curve.length - 1)) * innerW;
    const y = padT + ((curveMax - pt.equityUsd) / curveSpan) * innerH;
    return { ...pt, x, y };
  });

  const linePath = curvePts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    curvePts.length > 1
      ? `${linePath} L ${curvePts[curvePts.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${curvePts[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : '';

  const activeHoverPt =
    hoverCurveIdx !== null && curvePts[hoverCurveIdx]
      ? curvePts[hoverCurveIdx]
      : curvePts[curvePts.length - 1] || null;

  return (
    <div className="space-y-6">
      {/* Member Header Summary */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4 min-w-0 flex-1">
            <div className="w-14 h-14 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white font-bold text-lg flex items-center justify-center shrink-0 font-display">
              {initials || 'TR'}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                  {communityProfile?.displayName || userProfile.displayName}
                </h1>
                <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  {isProActive ? 'PRO MEMBER' : 'FREE TIER'}
                </span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                {communityProfile?.handle && (
                  <>
                    <span className="font-mono text-slate-700 dark:text-slate-300">
                      @{communityProfile.handle}
                    </span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span className="truncate">{userProfile.email}</span>
                {communityProfile?.badgeTier && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {communityProfile.badgeTier}
                    </span>
                  </>
                )}
                {communityProfile?.joinedAt && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      Bergabung {new Date(communityProfile.joinedAt).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })}
                    </span>
                  </>
                )}
              </div>
              {communityProfile?.bio && (
                <p className="text-xs text-slate-600 dark:text-slate-300 pt-0.5 max-w-2xl">
                  {communityProfile.bio}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadAllProfileData(true)}
              disabled={isLoading}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Segarkan Data</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigatePage('demo')}
              className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Terminal Trading Demo</span>
            </button>
            {!isProActive && (
              <button
                type="button"
                onClick={onRequireUpgrade}
                className="px-3 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-90 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Upgrade Pro</span>
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 min-w-0">
          <ScrollableSubMenu trackClassName="gap-1.5 py-0.5" ariaLabel="Sub-menu profil">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </ScrollableSubMenu>
        </div>
      </section>

      {loadError && (
        <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-800 dark:text-rose-200">
          {loadError}
        </div>
      )}

      {/* TAB 1: OVERVIEW DASHBOARD */}
      {activeTab === 'overview' && analytics && (
        <div className="space-y-6">
          {/* 4-Column Executive KPI Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Total Ekuitas Trading</div>
              <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                {formatUsd(analytics.equityUsd)}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                ≈ {formatIdr(analytics.equityUsd * FX_USD_IDR_EST)} · Saldo Bebas {formatUsd(analytics.freeBalanceUsd)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Realized PnL & ROI</div>
              <div
                className={`text-xl font-bold font-mono tabular-nums mt-1 ${
                  analytics.realizedPnlUsd >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {formatUsd(analytics.realizedPnlUsd, true)}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                ROI {analytics.roiPct >= 0 ? '+' : ''}{analytics.roiPct.toFixed(2)}% dari modal {formatUsd(analytics.initialBalanceUsd)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Win Rate & Profit Factor</div>
              <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                {analytics.winRatePct.toFixed(1)}%
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                PF {analytics.profitFactor !== null ? analytics.profitFactor.toFixed(2) : '—'} · {analytics.winningTrades}W / {analytics.losingTrades}L ({analytics.totalClosedTrades} closed)
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Pencapaian & Kuota Scan</div>
              <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                {analytics.unlockedCount} / {analytics.achievements.length}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                Kuota Scan: {isProActive ? 'Unlimited (Pro)' : `${remainingScans}/${scanLimit} hari ini`}
              </div>
            </div>
          </section>

          {/* Equity Curve Chart + Quick Account Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Kurva Pertumbuhan Ekuitas Trading
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Jejak kumulatif modal dari {analytics.totalClosedTrades} posisi tertutup di terminal live.
                  </p>
                </div>
                {activeHoverPt && (
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {formatUsd(activeHoverPt.equityUsd)}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {activeHoverPt.label} {activeHoverPt.index > 0 ? `(${formatUsd(activeHoverPt.tradePnlUsd, true)})` : ''}
                    </div>
                  </div>
                )}
              </div>

              {curvePts.length <= 1 ? (
                <div className="h-[220px] rounded-lg border border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center text-center p-4 gap-2">
                  <BarChart2 className="w-6 h-6 text-slate-400" />
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                    Belum ada posisi tertutup. Buka dan tutup transaksi di Trading Demo untuk membangun kurva ekuitas Anda.
                  </p>
                </div>
              ) : (
                <div className="w-full overflow-hidden">
                  <svg
                    viewBox={`0 0 ${svgW} ${svgH}`}
                    className="w-full h-auto block select-none"
                    onMouseLeave={() => setHoverCurveIdx(null)}
                  >
                    <defs>
                      <linearGradient id="profileEqGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0.01" />
                      </linearGradient>
                    </defs>
                    {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                      const y = padT + t * innerH;
                      const val = curveMax - t * curveSpan;
                      return (
                        <g key={t}>
                          <line
                            x1={padL}
                            y1={y}
                            x2={svgW - padR}
                            y2={y}
                            stroke="currentColor"
                            className="text-slate-200 dark:text-slate-800"
                            strokeDasharray="3 3"
                          />
                          <text
                            x={padL - 8}
                            y={y + 3}
                            textAnchor="end"
                            className="fill-slate-400 text-[10px] font-mono"
                          >
                            ${Math.round(val).toLocaleString('en-US')}
                          </text>
                        </g>
                      );
                    })}
                    {areaPath && <path d={areaPath} fill="url(#profileEqGrad)" />}
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="2.2"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                    {curvePts.map((pt, i) => (
                      <g
                        key={pt.index}
                        onMouseEnter={() => setHoverCurveIdx(i)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={hoverCurveIdx === i ? 5 : 3}
                          className={
                            pt.tradePnlUsd < 0
                              ? 'fill-rose-500 stroke-white dark:stroke-slate-900'
                              : 'fill-emerald-500 stroke-white dark:stroke-slate-900'
                          }
                          strokeWidth="1.5"
                        />
                        <rect
                          x={pt.x - 10}
                          y={padT}
                          width={20}
                          height={innerH}
                          fill="transparent"
                        />
                      </g>
                    ))}
                  </svg>
                </div>
              )}
            </section>

            {/* Quick Summary Sidebar */}
            <section className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Ringkasan Aktivitas Akun
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Posisi Aktif / Limit Pending</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {analytics.openCount} Open · {analytics.pendingCount} Limit
                  </span>
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Rencana Setup Tersimpan</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {savedPlans.length} Rencana
                  </span>
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Custom AI Skills</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {customSkills.length} Skill
                  </span>
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Kontribusi Komunitas</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {communityProfile?.karmaPoints ?? 0} Karma · {threads.length} Thread
                  </span>
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Max Drawdown Historis</span>
                  <span className="font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                    -{analytics.maxDrawdownPct.toFixed(2)}% ({formatUsd(analytics.maxDrawdownUsd)})
                  </span>
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Reset Akun Trading</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {wallet?.resetCount ?? 0}x
                  </span>
                </div>
              </div>
              <div className="pt-2 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('reports')}
                  className="w-full py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Ekspor Laporan Trading</span>
                </button>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: DETAILED TRADING METRICS */}
      {activeTab === 'metrics' && analytics && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Metrik Statistik & Manajemen Risiko Trading
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono tabular-nums">
              {[
                { label: 'Gross Profit', val: formatUsd(analytics.grossProfitUsd, true), tone: 'text-emerald-600 dark:text-emerald-400' },
                { label: 'Gross Loss', val: formatUsd(-analytics.grossLossUsd, true), tone: 'text-rose-600 dark:text-rose-400' },
                { label: 'Expectancy / Trade', val: formatUsd(analytics.expectancyUsd, true), tone: analytics.expectancyUsd >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400' },
                { label: 'Rata-Rata Win', val: formatUsd(analytics.avgWinUsd, true), tone: 'text-emerald-600 dark:text-emerald-400' },
                { label: 'Rata-Rata Loss', val: formatUsd(-analytics.avgLossUsd, true), tone: 'text-rose-600 dark:text-rose-400' },
                { label: 'Max Drawdown', val: `-${analytics.maxDrawdownPct.toFixed(2)}%`, tone: 'text-rose-600 dark:text-rose-400' },
                { label: 'Trade Terbaik', val: formatUsd(analytics.bestTradeUsd, true), tone: 'text-emerald-600 dark:text-emerald-400' },
                { label: 'Trade Terburuk', val: formatUsd(analytics.worstTradeUsd, true), tone: 'text-rose-600 dark:text-rose-400' },
                { label: 'Rata-Rata Leverage', val: `${analytics.avgLeverage.toFixed(1)}x`, tone: 'text-slate-900 dark:text-slate-100' },
                { label: 'Max Win Streak', val: `${analytics.maxWinStreak}x`, tone: 'text-emerald-600 dark:text-emerald-400' },
                { label: 'Hit TP / Hit SL', val: `${analytics.tpHits} TP / ${analytics.slHits} SL`, tone: 'text-slate-900 dark:text-slate-100' },
                { label: 'Likuidasi Akun', val: `${analytics.liquidations}x`, tone: analytics.liquidations > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400' },
              ].map((m) => (
                <div
                  key={m.label}
                  className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800"
                >
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">{m.label}</div>
                  <div className={`text-sm font-bold mt-1 ${m.tone}`}>{m.val}</div>
                </div>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* LONG vs SHORT Comparison */}
            <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Perbandingan Arah Posisi (LONG vs SHORT)
              </h2>
              <div className="space-y-3">
                {[analytics.longStats, analytics.shortStats].map((row) => (
                  <div
                    key={row.side}
                    className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                          row.side === 'LONG'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {row.side === 'LONG' ? (
                          <TrendingUp className="w-3.5 h-3.5" />
                        ) : (
                          <TrendingDown className="w-3.5 h-3.5" />
                        )}
                        {row.side}
                      </span>
                      <span
                        className={`text-xs font-mono font-bold tabular-nums ${
                          row.netPnlUsd >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatUsd(row.netPnlUsd, true)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      <span>{row.trades} trade ({row.wins} menang)</span>
                      <span>Win Rate {row.winRatePct.toFixed(1)}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          row.side === 'LONG' ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(2, row.winRatePct))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Asset Class Breakdown */}
            <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Distribusi Performa per Kelas Aset
              </h2>
              {analytics.assetClassBreakdown.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  Belum ada data transaksi tertutup untuk dianalisis per kelas aset.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <th className="py-2 pr-3 font-medium">Kelas Aset</th>
                        <th className="py-2 px-3 font-medium text-right">Total Trade</th>
                        <th className="py-2 px-3 font-medium text-right">Menang</th>
                        <th className="py-2 px-3 font-medium text-right">Win Rate</th>
                        <th className="py-2 pl-3 font-medium text-right">Net PnL (USD)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                      {analytics.assetClassBreakdown.map((item) => (
                        <tr key={item.assetClass}>
                          <td className="py-2.5 pr-3 font-sans font-semibold text-slate-900 dark:text-slate-100">
                            {item.assetClass}
                          </td>
                          <td className="py-2.5 px-3 text-right">{item.trades}</td>
                          <td className="py-2.5 px-3 text-right">{item.wins}</td>
                          <td className="py-2.5 px-3 text-right">{item.winRatePct.toFixed(1)}%</td>
                          <td
                            className={`py-2.5 pl-3 text-right font-semibold ${
                              item.netPnlUsd >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {formatUsd(item.netPnlUsd, true)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: DOWNLOADABLE TRADING REPORTS */}
      {activeTab === 'reports' && analytics && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Pusat Laporan & Ekspor Riwayat Trading
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Unduh laporan performa lengkap beserta seluruh catatan eksekusi posisi dalam format CSV (Excel), Statement HTML siap cetak PDF, atau arsip JSON.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const bundle = buildReportBundle();
                  if (bundle) downloadTradingCsvReport(bundle);
                }}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Download CSV</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const bundle = buildReportBundle();
                  if (bundle) downloadTradingHtmlReport(bundle);
                }}
                className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Download HTML Statement</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const bundle = buildReportBundle();
                  if (bundle) downloadTradingJsonReport(bundle);
                }}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5" />
                <span>Backup JSON</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak Halaman</span>
              </button>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <select
              value={reportStatusFilter}
              onChange={(e) => setReportStatusFilter(e.target.value as typeof reportStatusFilter)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100"
            >
              <option value="ALL">Semua Status ({positions.length})</option>
              <option value="CLOSED">Closed</option>
              <option value="OPEN">Open</option>
              <option value="PENDING">Pending Limit</option>
              <option value="CANCELED">Canceled</option>
            </select>
            <select
              value={reportSideFilter}
              onChange={(e) => setReportSideFilter(e.target.value as typeof reportSideFilter)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100"
            >
              <option value="ALL">LONG & SHORT</option>
              <option value="LONG">LONG Saja</option>
              <option value="SHORT">SHORT Saja</option>
            </select>
            <input
              type="text"
              value={reportSearch}
              onChange={(e) => setReportSearch(e.target.value)}
              placeholder="Filter simbol atau kelas aset..."
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-56"
            />
            <span className="text-xs text-slate-500 dark:text-slate-400 ml-auto font-mono tabular-nums">
              Menampilkan {filteredReportPositions.length} dari {positions.length} entri
            </span>
          </div>

          {/* Ledger Table */}
          <div className="overflow-x-auto">
            {filteredReportPositions.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                Tidak ada transaksi yang cocok dengan filter laporan saat ini.
              </div>
            ) : (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3 font-medium">Simbol / Arah</th>
                    <th className="py-2 px-3 font-medium">Status</th>
                    <th className="py-2 px-3 font-medium text-right">Margin</th>
                    <th className="py-2 px-3 font-medium text-right">Entry</th>
                    <th className="py-2 px-3 font-medium text-right">Exit</th>
                    <th className="py-2 px-3 font-medium text-right">Realized PnL</th>
                    <th className="py-2 px-3 font-medium">Alasan</th>
                    <th className="py-2 pl-3 font-medium text-right">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                  {filteredReportPositions.slice(0, 60).map((pos) => {
                    const pnl = pos.realizedPnlUsd ?? 0;
                    return (
                      <tr key={pos.id}>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{pos.symbol}</div>
                          <div className="text-[11px] font-sans text-slate-500">
                            <span className={pos.side === 'LONG' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-rose-600 dark:text-rose-400 font-semibold'}>
                              {pos.side}
                            </span>{' '}
                            · {pos.leverage}x · {pos.timeframe}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-sans text-slate-700 dark:text-slate-300">
                          {pos.status}
                        </td>
                        <td className="py-2.5 px-3 text-right">{formatUsd(pos.marginUsd)}</td>
                        <td className="py-2.5 px-3 text-right">{formatPrice(pos.entryPrice, pos.currency)}</td>
                        <td className="py-2.5 px-3 text-right">
                          {pos.exitPrice ? formatPrice(pos.exitPrice, pos.currency) : '—'}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-semibold ${
                            pos.status !== 'CLOSED'
                              ? 'text-slate-400'
                              : pnl >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {pos.status === 'CLOSED' ? formatUsd(pnl, true) : '—'}
                        </td>
                        <td className="py-2.5 px-3 font-sans text-slate-500 dark:text-slate-400">
                          {pos.closeReason}
                        </td>
                        <td className="py-2.5 pl-3 text-right text-slate-500 dark:text-slate-400">
                          {new Date(pos.closedAt || pos.openedAt).toLocaleDateString('id-ID')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      {/* TAB 4: ACHIEVEMENTS */}
      {activeTab === 'achievements' && analytics && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Pencapaian & Milestone Trader ({analytics.unlockedCount}/{analytics.achievements.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Lencana otomatis terbuka berdasarkan rekam jejak transaksi, disiplin manajemen risiko, riset AI, dan kontribusi komunitas.
              </p>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {['ALL', 'Trading', 'Risiko', 'Komunitas', 'Riset & Membership'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setAchCategoryFilter(cat)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    achCategoryFilter === cat
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {cat === 'ALL' ? 'Semua' : cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAchievements.map((ach) => {
              const pct = Math.min(100, Math.round((ach.current / Math.max(1, ach.target)) * 100));
              return (
                <div
                  key={ach.id}
                  className={`p-4 rounded-xl border space-y-3 ${
                    ach.unlocked
                      ? 'border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          ach.unlocked
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {ach.unlocked ? <Award className="w-4 h-4" /> : <Trophy className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {ach.category}
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {ach.title}
                        </h3>
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-mono font-semibold shrink-0 ${
                        ach.unlocked
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {ach.unlocked ? 'Tercapai' : `${pct}%`}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {ach.description}
                  </p>

                  <div className="space-y-1">
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          ach.unlocked ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>Progres</span>
                      <span>
                        {ach.current} / {ach.target} {ach.unit}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 5: CONTRIBUTIONS & AI SKILLS */}
      {activeTab === 'contributions' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Reputasi & Kontribusi Komunitas
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ringkasan partisipasi diskusi pasar, komentar, serta modul AI kustom yang telah Anda buat.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigatePage('community')}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Buka Forum Komunitas
                </button>
                <button
                  type="button"
                  onClick={() => onNavigatePage('agents')}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                >
                  Kelola AI Agents
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 font-mono tabular-nums">
              {[
                { label: 'Handle Komunitas', val: communityProfile ? `@${communityProfile.handle}` : '—' },
                { label: 'Pangkat Lantai Bursa', val: communityProfile?.badgeTier || 'Warga Baru' },
                { label: 'Poin Karma', val: `${communityProfile?.karmaPoints ?? 0}` },
                { label: 'Thread / Komentar', val: `${threads.length} / ${comments.length}` },
                { label: 'Custom AI Skills', val: `${customSkills.length}` },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800"
                >
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">{stat.label}</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1 truncate">{stat.val}</div>
                </div>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Authored Threads */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Thread Riset & Opini Anda ({threads.length})
              </h3>
              {threads.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Anda belum membuat thread diskusi di Komunitas Solvee.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {threads.slice(0, 8).map((thr) => (
                    <div key={thr.id} className="py-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {thr.title}
                        </span>
                        <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 shrink-0">
                          {thr.ticker || thr.category}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
                        <span>{thr.bias}</span>
                        <span>·</span>
                        <span>+{thr.upvotes} vote</span>
                        <span>·</span>
                        <span>{thr.commentCount} komentar</span>
                        <span>·</span>
                        <span>{new Date(thr.createdAt).toLocaleDateString('id-ID')}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Custom AI Skills */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Custom AI Skills Pribadi ({customSkills.length})
              </h3>
              {customSkills.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Belum ada Custom AI Skill tersimpan. Buat instruksi strategi pribadi di halaman AI Agents.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {customSkills.map((sk) => (
                    <div key={sk.id} className="py-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                          <Sliders className="w-3.5 h-3.5 text-indigo-500" />
                          {sk.name}
                        </span>
                        <span className={`text-[11px] font-mono ${sk.enabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                          {sk.enabled ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                        {sk.description || sk.promptDirective}
                      </p>
                      {sk.triggerKeywords.length > 0 && (
                        <div className="text-[11px] font-mono text-slate-500">
                          Kata kunci: {sk.triggerKeywords.join(', ')}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 6: SUBSCRIPTION & BILLING */}
      {activeTab === 'subscription' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <ShieldCheck className={`w-5 h-5 ${isProActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Status Keanggotaan: {isProActive ? 'Solvee Pro Aktif' : 'Paket Gratis (Free Tier)'}
                  </h2>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {isProActive
                    ? `Berlaku hingga ${userProfile.proExpiresAt ? new Date(userProfile.proExpiresAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Aktif'} · Ref: ${userProfile.paymentRef || 'Terverifikasi'}`
                    : `Anda mendapatkan ${scanLimit}x pemindaian pasar AI harian. Chat AI Agents berjalan unlimited menggunakan teknologi AI canggih.`}
                </p>
              </div>
              {!isProActive && (
                <button
                  type="button"
                  onClick={onRequireUpgrade}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-auto"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Upgrade ke Paket Pro</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="text-xs text-slate-500 dark:text-slate-400">Kuota Pindai Pasar Harian</div>
                <div className="text-base font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                  {isProActive ? 'Unlimited' : `${userProfile.dailyScanCount} / ${scanLimit} Terpakai`}
                </div>
                {!isProActive && (
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full"
                      style={{ width: `${Math.min(100, (userProfile.dailyScanCount / Math.max(1, scanLimit)) * 100)}%` }}
                    />
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="text-xs text-slate-500 dark:text-slate-400">AI Chat Interaktif (Client Engine)</div>
                <div className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400">
                  Unlimited · AI Canggih
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Berjalan lokal di browser Anda
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="text-xs text-slate-500 dark:text-slate-400">Tarif Paket Pro Saat Ini</div>
                <div className="text-base font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatIdr(appSettings.proMonthlyPriceIdr || 99000)} / bln
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  Tahunan: {formatIdr(appSettings.proYearlyPriceIdr || 799000)}
                </div>
              </div>
            </div>
          </section>

          {/* Invoices Table */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Riwayat Pembayaran & Invoice ({invoices.length})
            </h3>
            {invoices.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Belum ada riwayat invoice langganan Pro.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-3 font-medium">ID Invoice</th>
                      <th className="py-2 px-3 font-medium">Paket</th>
                      <th className="py-2 px-3 font-medium">Metode</th>
                      <th className="py-2 px-3 font-medium">Referensi</th>
                      <th className="py-2 px-3 font-medium text-right">Nominal</th>
                      <th className="py-2 px-3 font-medium">Status</th>
                      <th className="py-2 pl-3 font-medium text-right">Tanggal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                    {invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="py-2.5 pr-3 text-slate-900 dark:text-slate-100">{inv.id}</td>
                        <td className="py-2.5 px-3 font-sans font-medium">Solvee Pro</td>
                        <td className="py-2.5 px-3 font-sans">{inv.paymentMethod}</td>
                        <td className="py-2.5 px-3 text-slate-500">{inv.paymentRef}</td>
                        <td className="py-2.5 px-3 text-right font-semibold">{formatIdr(inv.amountIdr)}</td>
                        <td className="py-2.5 px-3 text-emerald-600 dark:text-emerald-400 font-semibold uppercase">
                          {inv.status}
                        </td>
                        <td className="py-2.5 pl-3 text-right text-slate-500">
                          {new Date(inv.createdAt).toLocaleDateString('id-ID')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 7: USER SETTINGS */}
      {activeTab === 'settings' && (
        <form onSubmit={(e) => void handleSaveSettings(e)} className="space-y-6">
          {settingsNotice && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{settingsNotice}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Identity & Community Bio */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Identitas & Profil Publik Komunitas
              </h2>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Nama Tampilan Trader
                </label>
                <input
                  type="text"
                  minLength={2}
                  maxLength={60}
                  value={bioDisplayName}
                  onChange={(e) => setBioDisplayName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Gaya Trading / Persona
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={personaStyleText}
                  onChange={(e) => setPersonaStyleText(e.target.value)}
                  placeholder="Misal: Swing Trader Crypto & Saham Bluechip"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Bio Singkat ({bioText.length}/200)
                </label>
                <textarea
                  rows={3}
                  maxLength={200}
                  value={bioText}
                  onChange={(e) => setBioText(e.target.value)}
                  placeholder="Ceritakan fokus pasar dan prinsip manajemen risiko Anda..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Tema Antarmuka
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Ganti tampilan terang atau gelap di seluruh website.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleDark}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  <span>{isDark ? 'Mode Terang' : 'Mode Gelap'}</span>
                </button>
              </div>
            </section>

            {/* Trading & Calculator Variables */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Variabel Default Trading & Kalkulator Risiko
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Mata Uang Default
                  </label>
                  <select
                    value={prefs.defaultCurrency}
                    onChange={(e) => setPrefs({ ...prefs, defaultCurrency: e.target.value as 'USD' | 'IDR' })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="IDR">IDR (Rp)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Timeframe Default
                  </label>
                  <select
                    value={prefs.defaultTimeframe}
                    onChange={(e) => setPrefs({ ...prefs, defaultTimeframe: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {['15m', '1H', '4H', '1D', '1W'].map((tf) => (
                      <option key={tf} value={tf}>{tf}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Modal Default (USD)
                  </label>
                  <input
                    type="number"
                    min={10}
                    step="any"
                    value={prefs.defaultCapitalUsd}
                    onChange={(e) => setPrefs({ ...prefs, defaultCapitalUsd: Number(e.target.value) || 1000 })}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Modal Default (IDR)
                  </label>
                  <input
                    type="number"
                    min={100000}
                    step="any"
                    value={prefs.defaultCapitalIdr}
                    onChange={(e) => setPrefs({ ...prefs, defaultCapitalIdr: Number(e.target.value) || 15000000 })}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Leverage Default
                  </label>
                  <select
                    value={prefs.defaultLeverage}
                    onChange={(e) => setPrefs({ ...prefs, defaultLeverage: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {[1, 2, 5, 10, 20, 50].map((lev) => (
                      <option key={lev} value={lev}>{lev}x</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Risiko per Trade (%)
                  </label>
                  <input
                    type="number"
                    min={0.25}
                    max={25}
                    step={0.25}
                    value={prefs.defaultRiskPercent}
                    onChange={(e) => setPrefs({ ...prefs, defaultRiskPercent: Number(e.target.value) || 2 })}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Margin Mode Default
                  </label>
                  <select
                    value={prefs.defaultMarginMode}
                    onChange={(e) => setPrefs({ ...prefs, defaultMarginMode: e.target.value as 'isolated' | 'cross' })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="isolated">Isolated Margin</option>
                    <option value="cross">Cross Margin</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Fee Trading Default (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={2}
                    step={0.01}
                    value={prefs.defaultFeePercent}
                    onChange={(e) => setPrefs({ ...prefs, defaultFeePercent: Number(e.target.value) || 0.05 })}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-slate-700 dark:text-slate-300">Tampilkan notifikasi eksekusi TP/SL & alert harga</span>
                  <input
                    type="checkbox"
                    checked={prefs.enableTradeAlerts}
                    onChange={(e) => setPrefs({ ...prefs, enableTradeAlerts: e.target.checked })}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-slate-700 dark:text-slate-300">Efek suara saat order atau alert terpicu</span>
                  <input
                    type="checkbox"
                    checked={prefs.enableSoundAlerts}
                    onChange={(e) => setPrefs({ ...prefs, enableSoundAlerts: e.target.checked })}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                </label>
              </div>
            </section>
          </div>

          {/* Save & Account Actions Bar */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={isSavingSettings}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSavingSettings ? 'Menyimpan...' : 'Simpan Semua Pengaturan'}</span>
              </button>
              <button
                type="button"
                onClick={handleResetPrefs}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Reset ke Default
              </button>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              className="px-3.5 py-2 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar dari Akun</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
