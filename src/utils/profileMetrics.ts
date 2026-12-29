import type {
  BillingInvoice,
  CommunityComment,
  CommunityProfile,
  CommunityThread,
  CustomAiSkill,
  DemoAccountWallet,
  DemoPosition,
  SavedTradePlan,
  UserProfileData,
  UserTradingPreferences,
} from '../types/trading';

const PREFS_KEY_PREFIX = 'bullscope_user_prefs_v1_';

export const DEFAULT_TRADING_PREFERENCES: UserTradingPreferences = {
  defaultCurrency: 'USD',
  defaultCapitalUsd: 1000,
  defaultCapitalIdr: 15000000,
  defaultLeverage: 5,
  defaultRiskPercent: 2,
  defaultTimeframe: '4H',
  defaultMarginMode: 'isolated',
  defaultFeePercent: 0.05,
  chartAutoRefreshSec: 5,
  enableTradeAlerts: true,
  enableSoundAlerts: false,
  compactMetrics: false,
  defaultProfileTab: 'overview',
};

export function loadUserTradingPreferences(uid?: string): UserTradingPreferences {
  if (!uid) return DEFAULT_TRADING_PREFERENCES;
  try {
    const raw = localStorage.getItem(`${PREFS_KEY_PREFIX}${uid}`);
    if (!raw) return DEFAULT_TRADING_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserTradingPreferences>;
    return {
      ...DEFAULT_TRADING_PREFERENCES,
      ...parsed,
    };
  } catch {
    return DEFAULT_TRADING_PREFERENCES;
  }
}

export function saveUserTradingPreferences(uid: string, prefs: UserTradingPreferences): void {
  try {
    localStorage.setItem(`${PREFS_KEY_PREFIX}${uid}`, JSON.stringify(prefs));
  } catch {
    // Ignore localStorage quota failure
  }
}

export interface AssetClassMetricRow {
  assetClass: string;
  trades: number;
  wins: number;
  winRatePct: number;
  netPnlUsd: number;
}

export interface SideMetricRow {
  side: 'LONG' | 'SHORT';
  trades: number;
  wins: number;
  winRatePct: number;
  netPnlUsd: number;
}

export interface EquityCurvePoint {
  index: number;
  label: string;
  equityUsd: number;
  tradePnlUsd: number;
}

export interface UserAchievementItem {
  id: string;
  category: 'Trading' | 'Risiko' | 'Komunitas' | 'Riset & Membership';
  title: string;
  description: string;
  current: number;
  target: number;
  unlocked: boolean;
  unit: string;
}

export interface ProfileAnalyticsSummary {
  initialBalanceUsd: number;
  freeBalanceUsd: number;
  lockedMarginUsd: number;
  pendingMarginUsd: number;
  equityUsd: number;
  realizedPnlUsd: number;
  roiPct: number;
  totalClosedTrades: number;
  openCount: number;
  pendingCount: number;
  winningTrades: number;
  losingTrades: number;
  winRatePct: number;
  grossProfitUsd: number;
  grossLossUsd: number;
  profitFactor: number | null;
  expectancyUsd: number;
  avgWinUsd: number;
  avgLossUsd: number;
  avgLeverage: number;
  bestTradeUsd: number;
  worstTradeUsd: number;
  maxDrawdownUsd: number;
  maxDrawdownPct: number;
  currentStreak: number; // positive = win streak, negative = loss streak
  maxWinStreak: number;
  tpHits: number;
  slHits: number;
  liquidations: number;
  manualCloses: number;
  longStats: SideMetricRow;
  shortStats: SideMetricRow;
  assetClassBreakdown: AssetClassMetricRow[];
  equityCurve: EquityCurvePoint[];
  achievements: UserAchievementItem[];
  unlockedCount: number;
}

export function computeProfileAnalytics(params: {
  userProfile: UserProfileData;
  wallet: DemoAccountWallet | null;
  positions: DemoPosition[];
  savedPlans: SavedTradePlan[];
  communityProfile: CommunityProfile | null;
  customSkills: CustomAiSkill[];
  threads: CommunityThread[];
  comments: CommunityComment[];
}): ProfileAnalyticsSummary {
  const {
    userProfile,
    wallet,
    positions,
    savedPlans,
    communityProfile,
    customSkills,
    threads,
    comments,
  } = params;

  const initialBalanceUsd = wallet?.initialBalanceUsd ?? 10000;
  const freeBalanceUsd = wallet?.balanceUsd ?? 10000;

  const openPositions = positions.filter((p) => p.status === 'OPEN');
  const pendingPositions = positions.filter((p) => p.status === 'PENDING');
  const closedTrades = positions
    .filter((p) => p.status === 'CLOSED')
    .slice()
    .sort((a, b) => Date.parse(a.closedAt || a.openedAt) - Date.parse(b.closedAt || b.openedAt));

  const lockedMarginUsd = openPositions.reduce((sum, p) => sum + (p.marginUsd || 0), 0);
  const pendingMarginUsd = pendingPositions.reduce((sum, p) => sum + (p.marginUsd || 0), 0);
  const equityUsd = freeBalanceUsd + lockedMarginUsd + pendingMarginUsd;
  const realizedPnlUsd =
    closedTrades.length > 0
      ? closedTrades.reduce((sum, p) => sum + (p.realizedPnlUsd ?? 0), 0)
      : wallet?.realizedPnlUsd ?? 0;

  const roiPct = initialBalanceUsd > 0 ? ((equityUsd - initialBalanceUsd) / initialBalanceUsd) * 100 : 0;

  let winningTrades = 0;
  let losingTrades = 0;
  let grossProfitUsd = 0;
  let grossLossUsd = 0;
  let bestTradeUsd = 0;
  let worstTradeUsd = 0;
  let tpHits = 0;
  let slHits = 0;
  let liquidations = 0;
  let manualCloses = 0;
  let levSum = 0;

  let longTrades = 0;
  let longWins = 0;
  let longPnl = 0;
  let shortTrades = 0;
  let shortWins = 0;
  let shortPnl = 0;

  const assetMap = new Map<string, { trades: number; wins: number; netPnlUsd: number }>();

  let runningEquity = initialBalanceUsd;
  let peakEquity = initialBalanceUsd;
  let maxDrawdownUsd = 0;
  let maxDrawdownPct = 0;
  let curStreak = 0;
  let maxWinStreak = 0;

  const equityCurve: EquityCurvePoint[] = [
    {
      index: 0,
      label: 'Modal Awal',
      equityUsd: initialBalanceUsd,
      tradePnlUsd: 0,
    },
  ];

  closedTrades.forEach((p, idx) => {
    const pnl = Number(p.realizedPnlUsd ?? 0);
    levSum += p.leverage || 1;
    if (pnl > 0) {
      winningTrades += 1;
      grossProfitUsd += pnl;
      bestTradeUsd = Math.max(bestTradeUsd, pnl);
      curStreak = curStreak > 0 ? curStreak + 1 : 1;
      maxWinStreak = Math.max(maxWinStreak, curStreak);
    } else if (pnl < 0) {
      losingTrades += 1;
      grossLossUsd += Math.abs(pnl);
      worstTradeUsd = Math.min(worstTradeUsd, pnl);
      curStreak = curStreak < 0 ? curStreak - 1 : -1;
    }

    if (p.closeReason === 'TP') tpHits += 1;
    else if (p.closeReason === 'SL') slHits += 1;
    else if (p.closeReason === 'LIQUIDATED') liquidations += 1;
    else if (p.closeReason === 'MANUAL') manualCloses += 1;

    if (p.side === 'LONG') {
      longTrades += 1;
      if (pnl > 0) longWins += 1;
      longPnl += pnl;
    } else {
      shortTrades += 1;
      if (pnl > 0) shortWins += 1;
      shortPnl += pnl;
    }

    const clsKey = p.assetClass || 'Lainnya';
    const existingCls = assetMap.get(clsKey) || { trades: 0, wins: 0, netPnlUsd: 0 };
    existingCls.trades += 1;
    if (pnl > 0) existingCls.wins += 1;
    existingCls.netPnlUsd += pnl;
    assetMap.set(clsKey, existingCls);

    runningEquity += pnl;
    peakEquity = Math.max(peakEquity, runningEquity);
    const ddUsd = Math.max(0, peakEquity - runningEquity);
    const ddPct = peakEquity > 0 ? (ddUsd / peakEquity) * 100 : 0;
    maxDrawdownUsd = Math.max(maxDrawdownUsd, ddUsd);
    maxDrawdownPct = Math.max(maxDrawdownPct, ddPct);

    equityCurve.push({
      index: idx + 1,
      label: p.symbol,
      equityUsd: Number(runningEquity.toFixed(2)),
      tradePnlUsd: Number(pnl.toFixed(2)),
    });
  });

  const totalClosedTrades = closedTrades.length;
  const winRatePct = totalClosedTrades > 0 ? (winningTrades / totalClosedTrades) * 100 : 0;
  const avgWinUsd = winningTrades > 0 ? grossProfitUsd / winningTrades : 0;
  const avgLossUsd = losingTrades > 0 ? grossLossUsd / losingTrades : 0;
  const profitFactor = grossLossUsd > 0 ? grossProfitUsd / grossLossUsd : grossProfitUsd > 0 ? 99 : null;
  const expectancyUsd = totalClosedTrades > 0 ? realizedPnlUsd / totalClosedTrades : 0;
  const avgLeverage = totalClosedTrades > 0 ? levSum / totalClosedTrades : 0;

  const assetClassBreakdown: AssetClassMetricRow[] = Array.from(assetMap.entries())
    .map(([assetClass, v]) => ({
      assetClass,
      trades: v.trades,
      wins: v.wins,
      winRatePct: v.trades > 0 ? (v.wins / v.trades) * 100 : 0,
      netPnlUsd: v.netPnlUsd,
    }))
    .sort((a, b) => b.trades - a.trades);

  const karmaTotal = communityProfile?.karmaPoints ?? 0;
  const threadTotal = Math.max(communityProfile?.threadCount ?? 0, threads.length);
  const commentTotal = Math.max(communityProfile?.commentCount ?? 0, comments.length);
  const totalTradesStat = Math.max(totalClosedTrades, wallet?.totalTrades ?? 0);
  const totalWinsStat = Math.max(winningTrades, wallet?.winningTrades ?? 0);
  const isPro = userProfile.planTier === 'pro';

  const achievements: UserAchievementItem[] = [
    {
      id: 'ach_first_trade',
      category: 'Trading',
      title: 'Eksekusi Pertama',
      description: 'Menyelesaikan minimal 1 transaksi di Terminal Trading Live.',
      current: Math.min(1, totalTradesStat),
      target: 1,
      unlocked: totalTradesStat >= 1,
      unit: 'trade',
    },
    {
      id: 'ach_active_10',
      category: 'Trading',
      title: 'Trader Konsisten',
      description: 'Menyelesaikan 10 transaksi trading tertutup untuk validasi strategi.',
      current: Math.min(10, totalTradesStat),
      target: 10,
      unlocked: totalTradesStat >= 10,
      unit: 'trade',
    },
    {
      id: 'ach_tp_sniper',
      category: 'Trading',
      title: 'Target Sniper',
      description: 'Mencapai 3 posisi yang otomatis menyentuh Take Profit (TP).',
      current: Math.min(3, tpHits),
      target: 3,
      unlocked: tpHits >= 3,
      unit: 'TP',
    },
    {
      id: 'ach_profit_500',
      category: 'Trading',
      title: 'Profit Milestone $500',
      description: 'Membukukan akumulasi realized profit minimal +$500.',
      current: Math.max(0, Math.min(500, Math.round(realizedPnlUsd))),
      target: 500,
      unlocked: realizedPnlUsd >= 500,
      unit: 'USD',
    },
    {
      id: 'ach_sharpshooter',
      category: 'Risiko',
      title: 'Win Rate Elite (>= 60%)',
      description: 'Mempertahankan Win Rate minimal 60% setelah >= 5 trade tertutup.',
      current: totalClosedTrades >= 5 ? Math.min(100, Math.round(winRatePct)) : totalClosedTrades,
      target: totalClosedTrades >= 5 ? 60 : 5,
      unlocked: totalClosedTrades >= 5 && winRatePct >= 60,
      unit: totalClosedTrades >= 5 ? '%' : 'trade',
    },
    {
      id: 'ach_zero_liq',
      category: 'Risiko',
      title: 'Disiplin Manajemen Risiko',
      description: 'Menyelesaikan >= 5 trade tertutup dengan 0 kali likuidasi akun.',
      current: liquidations === 0 ? Math.min(5, totalClosedTrades) : 0,
      target: 5,
      unlocked: totalClosedTrades >= 5 && liquidations === 0,
      unit: 'trade aman',
    },
    {
      id: 'ach_streak_3',
      category: 'Trading',
      title: 'Hot Streak 3x',
      description: 'Mencetak 3 kemenangan beruntun tanpa interupsi kerugian.',
      current: Math.min(3, maxWinStreak),
      target: 3,
      unlocked: maxWinStreak >= 3,
      unit: 'win streak',
    },
    {
      id: 'ach_plans_3',
      category: 'Riset & Membership',
      title: 'Perencana Strategis',
      description: 'Menyimpan minimal 3 rencana setup trade di jurnal kalkulator.',
      current: Math.min(3, savedPlans.length),
      target: 3,
      unlocked: savedPlans.length >= 3,
      unit: 'rencana',
    },
    {
      id: 'ach_custom_skill',
      category: 'Riset & Membership',
      title: 'Arsitek AI Trading',
      description: 'Membuat minimal 1 Custom AI Skill pada modul AI Agents.',
      current: Math.min(1, customSkills.length),
      target: 1,
      unlocked: customSkills.length >= 1,
      unit: 'skill',
    },
    {
      id: 'ach_community_voice',
      category: 'Komunitas',
      title: 'Kontributor Lantai Bursa',
      description: 'Memublikasikan minimal 1 thread atau 3 komentar di Komunitas Solvee.',
      current: Math.min(3, threadTotal * 3 + commentTotal),
      target: 3,
      unlocked: threadTotal >= 1 || commentTotal >= 3,
      unit: 'kontribusi',
    },
    {
      id: 'ach_karma_25',
      category: 'Komunitas',
      title: 'Reputasi Teruji (25 Karma)',
      description: 'Mengumpulkan minimal 25 poin karma dari kontribusi diskusi komunitas.',
      current: Math.min(25, Math.max(0, karmaTotal)),
      target: 25,
      unlocked: karmaTotal >= 25,
      unit: 'karma',
    },
    {
      id: 'ach_pro_member',
      category: 'Riset & Membership',
      title: 'Solvee Pro Member',
      description: 'Mengaktifkan keanggotaan Solvee Pro untuk pemindaian tanpa batas.',
      current: isPro ? 1 : 0,
      target: 1,
      unlocked: isPro,
      unit: 'tier',
    },
  ];

  // Include fallback totalWinsStat sanity when closedTrades wasn't loaded separately
  void totalWinsStat;

  return {
    initialBalanceUsd,
    freeBalanceUsd,
    lockedMarginUsd,
    pendingMarginUsd,
    equityUsd,
    realizedPnlUsd,
    roiPct,
    totalClosedTrades,
    openCount: openPositions.length,
    pendingCount: pendingPositions.length,
    winningTrades,
    losingTrades,
    winRatePct,
    grossProfitUsd,
    grossLossUsd,
    profitFactor,
    expectancyUsd,
    avgWinUsd,
    avgLossUsd,
    avgLeverage,
    bestTradeUsd,
    worstTradeUsd,
    maxDrawdownUsd,
    maxDrawdownPct,
    currentStreak: curStreak,
    maxWinStreak,
    tpHits,
    slHits,
    liquidations,
    manualCloses,
    longStats: {
      side: 'LONG',
      trades: longTrades,
      wins: longWins,
      winRatePct: longTrades > 0 ? (longWins / longTrades) * 100 : 0,
      netPnlUsd: longPnl,
    },
    shortStats: {
      side: 'SHORT',
      trades: shortTrades,
      wins: shortWins,
      winRatePct: shortTrades > 0 ? (shortWins / shortTrades) * 100 : 0,
      netPnlUsd: shortPnl,
    },
    assetClassBreakdown,
    equityCurve,
    achievements,
    unlockedCount: achievements.filter((a) => a.unlocked).length,
  };
}

export interface FullReportBundle {
  userProfile: UserProfileData;
  analytics: ProfileAnalyticsSummary;
  positions: DemoPosition[];
  savedPlans: SavedTradePlan[];
  invoices: BillingInvoice[];
  generatedAt: string;
}

function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadTradingCsvReport(bundle: FullReportBundle): void {
  const headers = [
    'ID Posisi',
    'Simbol',
    'Kelas Aset',
    'Arah',
    'Tipe Order',
    'Status',
    'Leverage',
    'Margin (USD)',
    'Notional (USD)',
    'Harga Entry',
    'Harga Exit',
    'Take Profit',
    'Stop Loss',
    'Realized PnL (USD)',
    'Realized PnL (IDR)',
    'Alasan Penutupan',
    'Timeframe',
    'Waktu Buka',
    'Waktu Tutup',
  ];

  const escapeCsv = (val: string | number | null | undefined): string => {
    const str = val === null || val === undefined ? '' : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = bundle.positions.map((p) => {
    const pnlUsd = p.realizedPnlUsd ?? 0;
    const pnlIdr = Math.round(pnlUsd * (p.fxUsdIdr || 16200));
    return [
      p.id,
      p.symbol,
      p.assetClass,
      p.side,
      p.orderType,
      p.status,
      `${p.leverage}x`,
      p.marginUsd.toFixed(2),
      p.notionalUsd.toFixed(2),
      p.entryPrice,
      p.exitPrice ?? '',
      p.takeProfitPrice ?? '',
      p.stopLossPrice ?? '',
      p.status === 'CLOSED' ? pnlUsd.toFixed(2) : '',
      p.status === 'CLOSED' ? pnlIdr : '',
      p.closeReason,
      p.timeframe,
      p.openedAt,
      p.closedAt ?? '',
    ]
      .map(escapeCsv)
      .join(',');
  });

  const summaryRows = [
    '',
    'RINGKASAN PERFORMA AKUN SOLVEE',
    `Nama Trader,${escapeCsv(bundle.userProfile.displayName)}`,
    `Email,${escapeCsv(bundle.userProfile.email)}`,
    `Paket,${bundle.userProfile.planTier.toUpperCase()}`,
    `Ekuitas Saat Ini (USD),${bundle.analytics.equityUsd.toFixed(2)}`,
    `Realized PnL (USD),${bundle.analytics.realizedPnlUsd.toFixed(2)}`,
    `Win Rate (%),${bundle.analytics.winRatePct.toFixed(1)}%`,
    `Profit Factor,${bundle.analytics.profitFactor !== null ? bundle.analytics.profitFactor.toFixed(2) : 'N/A'}`,
    `Max Drawdown (%),${bundle.analytics.maxDrawdownPct.toFixed(2)}%`,
    `Tanggal Ekspor,${escapeCsv(bundle.generatedAt)}`,
  ];

  const csvBody = '\uFEFF' + [headers.join(','), ...rows, ...summaryRows].join('\n');
  const dateTag = new Date().toISOString().slice(0, 10);
  triggerFileDownload(`solvee-trading-report-${dateTag}.csv`, csvBody, 'text/csv;charset=utf-8;');
}

export function downloadTradingJsonReport(bundle: FullReportBundle): void {
  const dateTag = new Date().toISOString().slice(0, 10);
  triggerFileDownload(
    `solvee-account-backup-${dateTag}.json`,
    JSON.stringify(bundle, null, 2),
    'application/json;charset=utf-8;',
  );
}

export function downloadTradingHtmlReport(bundle: FullReportBundle): void {
  const { userProfile, analytics, positions } = bundle;
  const dateTag = new Date().toISOString().slice(0, 10);

  const escapeHtml = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const tradeRows = positions
    .slice(0, 100)
    .map((p) => {
      const pnl = p.realizedPnlUsd ?? 0;
      const pnlColor = pnl >= 0 ? '#059669' : '#dc2626';
      return `
        <tr>
          <td>${escapeHtml(p.symbol)}</td>
          <td>${escapeHtml(p.side)} (${p.leverage}x)</td>
          <td>${escapeHtml(p.status)}</td>
          <td style="text-align:right;font-family:monospace;">$${p.marginUsd.toFixed(2)}</td>
          <td style="text-align:right;font-family:monospace;">${p.entryPrice}</td>
          <td style="text-align:right;font-family:monospace;">${p.exitPrice ?? '—'}</td>
          <td style="text-align:right;font-family:monospace;color:${pnlColor};font-weight:600;">
            ${p.status === 'CLOSED' ? `${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}` : '—'}
          </td>
          <td>${escapeHtml(p.closeReason)}</td>
          <td>${escapeHtml(new Date(p.openedAt).toLocaleDateString('id-ID'))}</td>
        </tr>`;
    })
    .join('');

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Solvee Trading Statement — ${escapeHtml(userProfile.displayName)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; max-width: 980px; margin: 32px auto; padding: 0 20px; line-height: 1.5; }
    h1 { font-size: 22px; margin: 0 0 4px; }
    .sub { color: #475569; font-size: 13px; margin-bottom: 24px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; background: #f8fafc; }
    .kpi-label { font-size: 11px; color: #64748b; text-transform: uppercase; }
    .kpi-val { font-size: 18px; font-weight: 700; font-family: monospace; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 12px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 8px 6px; text-align: left; }
    th { background: #f1f5f9; font-weight: 600; color: #334155; }
    @media print { body { margin: 12px; } }
  </style>
</head>
<body>
  <h1>Laporan Performa Trading Solvee</h1>
  <div class="sub">
    Trader: <strong>${escapeHtml(userProfile.displayName)}</strong> (${escapeHtml(userProfile.email)}) · Paket: <strong>${userProfile.planTier.toUpperCase()}</strong> · Dicetak: ${escapeHtml(new Date(bundle.generatedAt).toLocaleString('id-ID'))}
  </div>

  <div class="grid">
    <div class="kpi"><div class="kpi-label">Total Ekuitas</div><div class="kpi-val">$${analytics.equityUsd.toFixed(2)}</div></div>
    <div class="kpi"><div class="kpi-label">Realized PnL</div><div class="kpi-val" style="color:${analytics.realizedPnlUsd >= 0 ? '#059669' : '#dc2626'}">${analytics.realizedPnlUsd >= 0 ? '+' : ''}$${analytics.realizedPnlUsd.toFixed(2)}</div></div>
    <div class="kpi"><div class="kpi-label">Win Rate</div><div class="kpi-val">${analytics.winRatePct.toFixed(1)}% (${analytics.winningTrades}/${analytics.totalClosedTrades})</div></div>
    <div class="kpi"><div class="kpi-label">Max Drawdown</div><div class="kpi-val" style="color:#dc2626">${analytics.maxDrawdownPct.toFixed(2)}%</div></div>
  </div>

  <h2 style="font-size:15px;margin-bottom:8px;">Riwayat Posisi & Eksekusi (${positions.length})</h2>
  <table>
    <thead>
      <tr>
        <th>Simbol</th><th>Arah</th><th>Status</th><th style="text-align:right;">Margin</th><th style="text-align:right;">Entry</th><th style="text-align:right;">Exit</th><th style="text-align:right;">PnL (USD)</th><th>Alasan</th><th>Tanggal</th>
      </tr>
    </thead>
    <tbody>
      ${tradeRows || '<tr><td colspan="9" style="text-align:center;color:#64748b;">Belum ada riwayat transaksi.</td></tr>'}
    </tbody>
  </table>
</body>
</html>`;

  triggerFileDownload(`solvee-statement-${dateTag}.html`, html, 'text/html;charset=utf-8;');
}
