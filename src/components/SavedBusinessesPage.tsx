import React, { useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Lock,
  LogIn,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type { SavedBusinessAnalysis, AnalysisVerdict } from '../utils/businessAnalysis';
import {
  buildActionPlan,
  buildAnalysisCsv,
  buildWhatsAppSummary,
  computeBusinessMetrics,
  computeProductMargins,
  formatMoney,
  formatPct,
  parseBusinessBackupJson,
  SECTOR_BENCHMARKS,
} from '../utils/businessAnalysis';
import { deleteUserBusinessAnalysis, saveUserBusinessAnalysis } from '../lib/firebase';

export interface SavedBusinessesPageProps {
  user: User | null;
  authReady: boolean;
  savedList: SavedBusinessAnalysis[];
  isLoading?: boolean;
  onRequireSignIn: () => void;
  onOpenAnalyzerNew: () => void;
  onOpenSavedInAnalyzer: (item: SavedBusinessAnalysis) => void;
  onSavedListChange: (next: SavedBusinessAnalysis[]) => void;
  onRefreshFromCloud: () => Promise<void>;
}

type VerdictFilter = 'all' | 'profit' | 'thin' | 'loss';

function verdictVisual(verdict: AnalysisVerdict): {
  label: string;
  textClass: string;
  icon: React.ComponentType<{ className?: string }>;
} {
  switch (verdict) {
    case 'untung_sehat':
      return {
        label: 'Untung Sehat',
        textClass: 'text-emerald-700 dark:text-emerald-400',
        icon: CheckCircle2,
      };
    case 'untung_tipis':
      return {
        label: 'Untung Tipis',
        textClass: 'text-amber-700 dark:text-amber-400',
        icon: AlertTriangle,
      };
    case 'impas':
      return {
        label: 'Titik Impas',
        textClass: 'text-slate-700 dark:text-slate-300',
        icon: Minus,
      };
    case 'rugi_operasional':
      return {
        label: 'Rugi Operasional',
        textClass: 'text-rose-700 dark:text-rose-400',
        icon: AlertTriangle,
      };
    case 'rugi_kritis':
      return {
        label: 'Rugi Kritis',
        textClass: 'text-rose-700 dark:text-rose-400',
        icon: AlertTriangle,
      };
  }
}

function formatDateId(iso?: string): string {
  if (!iso) return '-';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const SavedBusinessesPage: React.FC<SavedBusinessesPageProps> = ({
  user,
  authReady,
  savedList,
  isLoading = false,
  onRequireSignIn,
  onOpenAnalyzerNew,
  onOpenSavedInAnalyzer,
  onSavedListChange,
  onRefreshFromCloud,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<VerdictFilter>('all');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  // Strict client-side filter ensuring only records matching active user.uid are ever shown
  const ownedList = useMemo(() => {
    if (!user) return [];
    return savedList.filter((item) => !item.userId || item.userId === user.uid);
  }, [savedList, user]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ownedList.filter((item) => {
      if (verdictFilter === 'profit' && item.summary.verdict !== 'untung_sehat') return false;
      if (
        verdictFilter === 'thin' &&
        item.summary.verdict !== 'untung_tipis' &&
        item.summary.verdict !== 'impas'
      ) {
        return false;
      }
      if (
        verdictFilter === 'loss' &&
        item.summary.verdict !== 'rugi_operasional' &&
        item.summary.verdict !== 'rugi_kritis'
      ) {
        return false;
      }
      if (!q) return true;
      const sectorLabel = (SECTOR_BENCHMARKS[item.input.sector]?.label || item.input.sector).toLowerCase();
      return (
        item.input.businessName.toLowerCase().includes(q) ||
        item.input.periodLabel.toLowerCase().includes(q) ||
        sectorLabel.includes(q)
      );
    });
  }, [ownedList, searchQuery, verdictFilter]);

  const kpiStats = useMemo(() => {
    const profitableCount = ownedList.filter(
      (i) => i.summary.verdict === 'untung_sehat' || i.summary.verdict === 'untung_tipis',
    ).length;
    const lossCount = ownedList.filter(
      (i) => i.summary.verdict === 'rugi_operasional' || i.summary.verdict === 'rugi_kritis',
    ).length;
    const latest = ownedList[0] || null;
    const totalActionsDone = ownedList.reduce(
      (sum, item) => sum + (item.completedActionIds?.length || 0),
      0,
    );
    return {
      total: ownedList.length,
      profitableCount,
      lossCount,
      latest,
      totalActionsDone,
    };
  }, [ownedList]);

  const comparedItems = useMemo(() => {
    return compareIds
      .map((id) => ownedList.find((item) => item.id === id))
      .filter((x): x is SavedBusinessAnalysis => Boolean(x))
      .map((item) => ({
        item,
        metrics: computeBusinessMetrics(item.input),
      }));
  }, [compareIds, ownedList]);

  if (!authReady) {
    return (
      <section className="max-w-lg mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
        <RefreshCw className="w-6 h-6 animate-spin text-emerald-600 mx-auto" />
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Memverifikasi akun untuk membuka arsip bisnis tersimpan...
        </p>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="max-w-xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-5 shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" />
        </div>
        <div className="space-y-2">
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
            Bisnis Tersimpan Bersifat Privat
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md mx-auto">
            Data keuangan dan analisa usaha hanya dapat dilihat oleh akun Google yang menginputnya. Pengguna lain atau pengunjung tanpa login tidak dapat mengakses halaman ini.
          </p>
        </div>
        <div className="pt-1">
          <button
            type="button"
            onClick={onRequireSignIn}
            className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Masuk dengan Google</span>
          </button>
        </div>
      </section>
    );
  }

  const handleToggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleDuplicate = async (item: SavedBusinessAnalysis) => {
    setBusyItemId(item.id);
    try {
      const clonedName = `${item.input.businessName} (Salinan)`.slice(0, 120);
      const nextInput = { ...item.input, businessName: clonedName };
      const metrics = computeBusinessMetrics(nextInput);
      const saved = await saveUserBusinessAnalysis(user.uid, {
        input: nextInput,
        products: item.products || [],
        completedActionIds: item.completedActionIds || [],
        summary: {
          netRevenue: metrics.netRevenue,
          operatingProfit: metrics.operatingProfit,
          cashAfterDebt: metrics.cashAfterDebt,
          operatingMarginPct: metrics.operatingMarginPct,
          verdict: metrics.verdict,
          verdictTitle: metrics.verdictTitle,
        },
      });
      onSavedListChange([saved, ...ownedList]);
      showToast(`Salinan "${saved.input.businessName}" disimpan ke akun Anda`);
    } catch {
      showToast('Gagal menduplikat catatan bisnis');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleDelete = async (item: SavedBusinessAnalysis) => {
    setBusyItemId(item.id);
    try {
      await deleteUserBusinessAnalysis(user.uid, item.id);
      const next = ownedList.filter((entry) => entry.id !== item.id);
      onSavedListChange(next);
      setCompareIds((prev) => prev.filter((id) => id !== item.id));
      setConfirmDeleteId(null);
      showToast(`"${item.input.businessName}" telah dihapus permanen dari akun Anda`);
    } catch {
      showToast('Gagal menghapus data bisnis');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleCopyWa = async (item: SavedBusinessAnalysis) => {
    const m = computeBusinessMetrics(item.input);
    const acts = buildActionPlan(item.input, m);
    try {
      await navigator.clipboard.writeText(buildWhatsAppSummary(item.input, m, acts));
      showToast(`Ringkasan WhatsApp "${item.input.businessName}" tersalin`);
    } catch {
      showToast('Tidak dapat mengakses clipboard browser');
    }
  };

  const handleDownloadCsv = (item: SavedBusinessAnalysis) => {
    const m = computeBusinessMetrics(item.input);
    const acts = buildActionPlan(item.input, m);
    const prods = computeProductMargins(item.products || []);
    const csv = buildAnalysisCsv(item.input, m, acts, prods);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = (item.input.businessName || 'bisnis')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    link.href = url;
    link.download = `${safeName || 'bisnis'}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`Laporan CSV "${item.input.businessName}" diunduh`);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await onRefreshFromCloud();
      showToast('Daftar bisnis tersimpan disinkronkan');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleImportJsonToCloud = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast('Ukuran file cadangan terlalu besar (maks 2 MB)');
      return;
    }
    setIsImporting(true);
    try {
      const text = await file.text();
      const parsed = parseBusinessBackupJson(text);
      if (!parsed) {
        showToast('Format file cadangan JSON tidak valid');
        return;
      }
      const candidates =
        parsed.savedSnapshots.length > 0
          ? parsed.savedSnapshots.slice(0, 15)
          : [
              {
                id: '',
                savedAt: new Date().toISOString(),
                input: parsed.draft,
                products: parsed.products,
                completedActionIds: [],
                summary: (() => {
                  const m = computeBusinessMetrics(parsed.draft);
                  return {
                    netRevenue: m.netRevenue,
                    operatingProfit: m.operatingProfit,
                    cashAfterDebt: m.cashAfterDebt,
                    operatingMarginPct: m.operatingMarginPct,
                    verdict: m.verdict,
                    verdictTitle: m.verdictTitle,
                  };
                })(),
              },
            ];

      const newlySaved: SavedBusinessAnalysis[] = [];
      for (const snap of candidates) {
        const created = await saveUserBusinessAnalysis(user.uid, {
          input: snap.input,
          products: snap.products || [],
          completedActionIds: snap.completedActionIds || [],
          summary: snap.summary,
        });
        newlySaved.push(created);
      }
      onSavedListChange([...newlySaved, ...ownedList]);
      showToast(`Berhasil mengimpor ${newlySaved.length} bisnis ke akun privat Anda`);
    } catch {
      showToast('Gagal mengimpor file cadangan ke akun');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => void handleImportJsonToCloud(e)}
      />

      {/* Focused Header */}
      <header className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5" />
              Privat Hanya Untuk Akun Anda
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-xs">{user.email || user.displayName || user.uid}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Bisnis Tersimpan
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Semua analisa usaha yang Anda simpan terlindungi per akun. Akun lain maupun pengunjung yang belum masuk tidak dapat melihat atau mengubah data Anda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={isRefreshing || isLoading}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing || isLoading ? 'animate-spin' : ''}`} />
            Sinkronkan
          </button>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            disabled={isImporting}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Upload className="w-3.5 h-3.5" />
            {isImporting ? 'Mengimpor...' : 'Impor JSON'}
          </button>

          <button
            type="button"
            onClick={onOpenAnalyzerNew}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white text-xs font-medium hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Analisa Usaha Baru
          </button>
        </div>
      </header>

      {toastMsg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-300"
        >
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 4-Card Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total Bisnis Tersimpan
          </div>
          <div className="text-xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {kpiStats.total} Catatan
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Hanya terlihat oleh akun Anda
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Usaha Berstatus Untung
          </div>
          <div className="text-xl font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {kpiStats.profitableCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Sehat maupun margin tipis
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Perlu Evaluasi / Rugi
          </div>
          <div
            className={`text-xl font-mono font-semibold tabular-nums ${
              kpiStats.lossCount > 0
                ? 'text-rose-700 dark:text-rose-400'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {kpiStats.lossCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {kpiStats.totalActionsDone} langkah perbaikan selesai
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Analisa Terakhir
          </div>
          <div className="text-base sm:text-lg font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 truncate">
            {kpiStats.latest
              ? formatMoney(kpiStats.latest.summary.operatingProfit, kpiStats.latest.input.currency, true)
              : '-'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {kpiStats.latest ? kpiStats.latest.input.businessName : 'Belum ada data'}
          </div>
        </div>
      </section>

      {/* Search & Filter Toolbar */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama usaha, sektor, atau bulan catatan..."
            className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `Semua (${ownedList.length})` },
              { id: 'profit', label: 'Untung Sehat' },
              { id: 'thin', label: 'Tipis / Impas' },
              { id: 'loss', label: 'Rugi' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setVerdictFilter(f.id)}
              className={`h-8 px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                verdictFilter === f.id
                  ? 'bg-slate-900 dark:bg-emerald-600 text-white border-transparent'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </section>

      {/* Side-by-Side Comparison Tray */}
      {comparedItems.length === 2 && (
        <section className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <ArrowLeftRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Perbandingan Langsung 2 Bisnis</span>
            </div>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            >
              Tutup Perbandingan
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-4 font-medium">Metrik Keuangan</th>
                  <th className="py-2 px-3 font-semibold text-slate-900 dark:text-slate-100">
                    {comparedItems[0].item.input.businessName} ({comparedItems[0].item.input.periodLabel})
                  </th>
                  <th className="py-2 px-3 font-semibold text-slate-900 dark:text-slate-100">
                    {comparedItems[1].item.input.businessName} ({comparedItems[1].item.input.periodLabel})
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                <tr>
                  <td className="py-2 pr-4 font-sans text-slate-600 dark:text-slate-300">Uang Masuk Bersih</td>
                  <td className="py-2 px-3">{formatMoney(comparedItems[0].metrics.netRevenue, comparedItems[0].item.input.currency)}</td>
                  <td className="py-2 px-3">{formatMoney(comparedItems[1].metrics.netRevenue, comparedItems[1].item.input.currency)}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-4 font-sans text-slate-600 dark:text-slate-300">Laba Kotor (Margin)</td>
                  <td className="py-2 px-3">
                    {formatMoney(comparedItems[0].metrics.grossProfit, comparedItems[0].item.input.currency)} ({formatPct(comparedItems[0].metrics.grossMarginPct)})
                  </td>
                  <td className="py-2 px-3">
                    {formatMoney(comparedItems[1].metrics.grossProfit, comparedItems[1].item.input.currency)} ({formatPct(comparedItems[1].metrics.grossMarginPct)})
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-4 font-sans text-slate-600 dark:text-slate-300">Biaya Tetap Bulanan</td>
                  <td className="py-2 px-3">{formatMoney(comparedItems[0].metrics.totalFixedCost, comparedItems[0].item.input.currency)}</td>
                  <td className="py-2 px-3">{formatMoney(comparedItems[1].metrics.totalFixedCost, comparedItems[1].item.input.currency)}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-4 font-sans text-slate-600 dark:text-slate-300">Untung / Rugi Usaha</td>
                  <td className={`py-2 px-3 font-semibold ${comparedItems[0].metrics.operatingProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                    {formatMoney(comparedItems[0].metrics.operatingProfit, comparedItems[0].item.input.currency)} ({formatPct(comparedItems[0].metrics.operatingMarginPct)})
                  </td>
                  <td className={`py-2 px-3 font-semibold ${comparedItems[1].metrics.operatingProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                    {formatMoney(comparedItems[1].metrics.operatingProfit, comparedItems[1].item.input.currency)} ({formatPct(comparedItems[1].metrics.operatingMarginPct)})
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-4 font-sans text-slate-600 dark:text-slate-300">Sisa Kas Setelah Cicilan</td>
                  <td className="py-2 px-3">{formatMoney(comparedItems[0].metrics.cashAfterDebt, comparedItems[0].item.input.currency)}</td>
                  <td className="py-2 px-3">{formatMoney(comparedItems[1].metrics.cashAfterDebt, comparedItems[1].item.input.currency)}</td>
                </tr>
                <tr>
                  <td className="py-2 pr-4 font-sans text-slate-600 dark:text-slate-300">Batas Impas (BEP)</td>
                  <td className="py-2 px-3">
                    {comparedItems[0].metrics.breakEvenRevenue !== null
                      ? formatMoney(comparedItems[0].metrics.breakEvenRevenue, comparedItems[0].item.input.currency)
                      : 'Tidak tercapai'}
                  </td>
                  <td className="py-2 px-3">
                    {comparedItems[1].metrics.breakEvenRevenue !== null
                      ? formatMoney(comparedItems[1].metrics.breakEvenRevenue, comparedItems[1].item.input.currency)
                      : 'Tidak tercapai'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Main List */}
      {isLoading && ownedList.length === 0 ? (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
          <RefreshCw className="w-6 h-6 animate-spin text-emerald-600 mx-auto" />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Memuat catatan bisnis tersimpan milik akun Anda...
          </p>
        </section>
      ) : ownedList.length === 0 ? (
        <section className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 sm:p-10 text-center space-y-4">
          <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center mx-auto">
            <Briefcase className="w-5 h-5" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Belum Ada Bisnis Tersimpan di Akun Ini
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Buat analisa usaha pertama Anda di halaman Analisa Bisnis lalu tekan <strong>Simpan ke Akun</strong>. Semua catatan akan tersimpan aman dan hanya bisa dibuka oleh akun Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAnalyzerNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Buat Analisa Bisnis Pertama</span>
          </button>
        </section>
      ) : filteredList.length === 0 ? (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-2">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Tidak ada bisnis tersimpan yang cocok dengan pencarian Anda.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setVerdictFilter('all');
            }}
            className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            Reset pencarian &amp; filter
          </button>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredList.map((item) => {
            const vis = verdictVisual(item.summary.verdict);
            const VerdictIcon = vis.icon;
            const sectorLabel = SECTOR_BENCHMARKS[item.input.sector]?.label || item.input.sector;
            const isComparing = compareIds.includes(item.id);
            const isConfirmingDelete = confirmDeleteId === item.id;
            const isBusy = busyItemId === item.id;
            const productCount = item.products?.length || 0;
            const doneCount = item.completedActionIds?.length || 0;

            return (
              <article
                key={item.id}
                className={`rounded-xl border bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isComparing
                    ? 'border-emerald-500 dark:border-emerald-500'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.input.businessName}
                      </h2>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{sectorLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.input.periodLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>Diperbarui {formatDateId(item.updatedAt || item.savedAt)}</span>
                      </div>
                    </div>

                    <div className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 ${vis.textClass}`}>
                      <VerdictIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{vis.label}</span>
                    </div>
                  </div>

                  {/* Numeric Metrics Grid */}
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 font-mono tabular-nums">
                    <div>
                      <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                        Omzet Bersih
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                        {formatMoney(item.summary.netRevenue, item.input.currency, true)}
                      </div>
                    </div>

                    <div>
                      <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                        Untung Usaha
                      </div>
                      <div
                        className={`text-xs sm:text-sm font-semibold mt-0.5 ${
                          item.summary.operatingProfit >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {formatMoney(item.summary.operatingProfit, item.input.currency, true)} ({formatPct(item.summary.operatingMarginPct)})
                      </div>
                    </div>

                    <div>
                      <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                        Sisa Kas Bersih
                      </div>
                      <div
                        className={`text-xs sm:text-sm font-semibold mt-0.5 ${
                          item.summary.cashAfterDebt >= 0
                            ? 'text-slate-900 dark:text-slate-100'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {formatMoney(item.summary.cashAfterDebt, item.input.currency, true)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{productCount} produk tercatat</span>
                    <span aria-hidden="true">·</span>
                    <span>{doneCount} rencana aksi selesai</span>
                    <span aria-hidden="true">·</span>
                    <span>Mata uang {item.input.currency}</span>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenSavedInAnalyzer(item)}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white text-xs font-medium hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Buka &amp; Analisa</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleCompare(item.id)}
                      className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isComparing
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <ArrowLeftRight className="w-3 h-3" />
                      <span>{isComparing ? 'Dipilih' : 'Bandingkan'}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleDuplicate(item)}
                      disabled={isBusy}
                      title="Duplikat sebagai catatan baru"
                      className="h-8 px-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Duplikat</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyWa(item)}
                      title="Salin ringkasan WhatsApp"
                      className="h-8 px-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium"
                    >
                      WA
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDownloadCsv(item)}
                      title="Unduh laporan CSV"
                      className="h-8 px-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>

                    {isConfirmingDelete ? (
                      <div className="inline-flex items-center gap-1 ml-1">
                        <button
                          type="button"
                          onClick={() => void handleDelete(item)}
                          disabled={isBusy}
                          className="h-8 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold whitespace-nowrap shrink-0"
                        >
                          {isBusy ? 'Menghapus...' : 'Ya, Hapus'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label={`Hapus ${item.input.businessName}`}
                        title="Hapus dari akun"
                        className="h-8 px-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
};
