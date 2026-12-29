import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  History,
  Info,
  Lock,
  LogIn,
  Minus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Share2,
  ShieldCheck,
  Sliders,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  applyWhatIfScenario,
  buildActionPlan,
  buildAnalysisCsv,
  buildBenchmarkComparisons,
  buildCashflowForecast,
  buildEvaluationFindings,
  buildHealthChecklist,
  buildSensitivityMatrix,
  buildSixMonthProjection,
  buildWhatsAppSummary,
  BUSINESS_PRESETS,
  computeBusinessMetrics,
  computeProductMargins,
  computeTargetProfitPlan,
  DEFAULT_WHAT_IF,
  exportBusinessBackupJson,
  formatMoney,
  formatPct,
  loadBusinessDraft,
  loadBusinessProducts,
  parseBusinessBackupJson,
  PRODUCT_PRESETS_BY_ID,
  saveBusinessDraft,
  saveBusinessProducts,
  SECTOR_BENCHMARKS,
  type AnalysisVerdict,
  type BusinessAnalysisInput,
  type BusinessCurrency,
  type BusinessSectorId,
  type FindingSeverity,
  type ProductMarginItem,
  type SavedBusinessAnalysis,
  type WhatIfScenarioInput,
} from '../utils/businessAnalysis';
import {
  deleteUserBusinessAnalysis,
  saveUserBusinessAnalysis,
} from '../lib/firebase';
import {
  BepCrossoverChart,
  CashflowForecastPanel,
  ProductMarginPanel,
  SensitivityMatrixCard,
  TargetProfitCard,
} from './BusinessAnalyzerWidgets';

type InputTab = 'quick' | 'detailed' | 'history';
type AnalysisTab = 'overview' | 'evaluation' | 'products' | 'whatif';
type FormSectionKey = 'profile' | 'revenue' | 'costs' | 'cash';

interface MoneyFieldProps {
  id: string;
  label: string;
  value: number;
  currency: BusinessCurrency;
  hint?: string;
  onChange: (next: number) => void;
}

const MoneyField: React.FC<MoneyFieldProps> = ({ id, label, value, currency, hint, onChange }) => {
  const prefix = currency === 'IDR' ? 'Rp' : '$';
  const [text, setText] = useState<string>(() => (value === 0 ? '' : formatNumberRaw(value)));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(value === 0 ? '' : formatNumberRaw(value));
    }
  }, [value, focused]);

  function formatNumberRaw(n: number): string {
    if (!Number.isFinite(n) || n === 0) return '';
    return Math.round(n).toLocaleString('id-ID');
  }

  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {label}
        </label>
        {value > 0 && (
          <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
            {formatMoney(value, currency, true)}
          </span>
        )}
      </div>
      <div className="relative flex items-center">
        <span className="pointer-events-none absolute left-3 text-xs font-medium text-slate-400 dark:text-slate-500">
          {prefix}
        </span>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          value={text}
          placeholder="0"
          onFocus={() => {
            setFocused(true);
            setText(value === 0 ? '' : String(Math.round(value)));
          }}
          onBlur={() => {
            setFocused(false);
            const digits = text.replace(/[^\d]/g, '');
            const parsed = digits ? Number(digits) : 0;
            onChange(Number.isFinite(parsed) ? parsed : 0);
            setText(parsed === 0 ? '' : formatNumberRaw(parsed));
          }}
          onChange={(e) => {
            const raw = e.target.value;
            setText(raw);
            const digits = raw.replace(/[^\d]/g, '');
            const parsed = digits ? Number(digits) : 0;
            onChange(Number.isFinite(parsed) ? parsed : 0);
          }}
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 focus:border-emerald-500 transition-colors"
        />
      </div>
      {hint && <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">{hint}</p>}
    </div>
  );
};

interface NumberFieldProps {
  id: string;
  label: string;
  value: number;
  suffix?: string;
  min?: number;
  max?: number;
  hint?: string;
  onChange: (next: number) => void;
}

const NumberField: React.FC<NumberFieldProps> = ({
  id,
  label,
  value,
  suffix,
  min = 0,
  max,
  hint,
  onChange,
}) => (
  <div className="space-y-1">
    <label htmlFor={id} className="block text-xs font-medium text-slate-700 dark:text-slate-300">
      {label}
    </label>
    <div className="relative flex items-center">
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        value={value === 0 ? '' : value}
        placeholder="0"
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (!Number.isFinite(parsed)) {
            onChange(0);
            return;
          }
          const clamped = max !== undefined ? Math.min(max, Math.max(min, parsed)) : Math.max(min, parsed);
          onChange(clamped);
        }}
        className={`w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-3 ${
          suffix ? 'pr-10' : 'pr-3'
        } py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 focus:border-emerald-500 transition-colors`}
      />
      {suffix && (
        <span className="pointer-events-none absolute right-3 text-xs text-slate-400 dark:text-slate-500">
          {suffix}
        </span>
      )}
    </div>
    {hint && <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">{hint}</p>}
  </div>
);

function verdictTone(verdict: AnalysisVerdict): {
  surface: string;
  text: string;
  icon: React.ComponentType<{ className?: string }>;
  shortLabel: string;
} {
  switch (verdict) {
    case 'untung_sehat':
      return {
        surface: 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70',
        text: 'text-emerald-700 dark:text-emerald-400',
        icon: CheckCircle2,
        shortLabel: 'Untung Sehat',
      };
    case 'untung_tipis':
      return {
        surface: 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/70',
        text: 'text-amber-700 dark:text-amber-400',
        icon: AlertTriangle,
        shortLabel: 'Untung Tipis',
      };
    case 'impas':
      return {
        surface: 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700',
        text: 'text-slate-700 dark:text-slate-300',
        icon: Minus,
        shortLabel: 'Titik Impas',
      };
    case 'rugi_operasional':
    case 'rugi_kritis':
      return {
        surface: 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/70',
        text: 'text-rose-700 dark:text-rose-400',
        icon: AlertTriangle,
        shortLabel: verdict === 'rugi_kritis' ? 'Rugi Kritis' : 'Rugi Operasional',
      };
  }
}

function severityTextClass(severity: FindingSeverity): string {
  if (severity === 'sehat') return 'text-emerald-700 dark:text-emerald-400';
  if (severity === 'perlu_perhatian') return 'text-amber-700 dark:text-amber-400';
  return 'text-rose-700 dark:text-rose-400';
}

function severityLabel(severity: FindingSeverity): string {
  if (severity === 'sehat') return 'Sehat';
  if (severity === 'perlu_perhatian') return 'Perlu perhatian';
  return 'Kritis';
}

function formatSavedDate(iso: string): string {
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

export interface BusinessAnalyzerPageProps {
  user: User | null;
  authReady: boolean;
  savedList: SavedBusinessAnalysis[];
  selectedSavedRecord?: { item: SavedBusinessAnalysis; nonce: number } | null;
  onRequireSignIn: () => void;
  onOpenSavedPage: () => void;
  onSavedListChange: (next: SavedBusinessAnalysis[]) => void;
  onClearSelectedSavedRecord?: () => void;
}

export const BusinessAnalyzerPage: React.FC<BusinessAnalyzerPageProps> = ({
  user,
  authReady,
  savedList,
  selectedSavedRecord,
  onRequireSignIn,
  onOpenSavedPage,
  onSavedListChange,
  onClearSelectedSavedRecord,
}) => {
  const uid = user?.uid || null;
  const [input, setInput] = useState<BusinessAnalysisInput>(() => loadBusinessDraft(uid));
  const [products, setProducts] = useState<ProductMarginItem[]>(() => loadBusinessProducts(uid));
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [isSavingCloud, setIsSavingCloud] = useState<boolean>(false);
  const [inputTab, setInputTab] = useState<InputTab>('quick');
  const [analysisTab, setAnalysisTab] = useState<AnalysisTab>('overview');
  const [whatIf, setWhatIf] = useState<WhatIfScenarioInput>(DEFAULT_WHAT_IF);
  const [completedActionIds, setCompletedActionIds] = useState<string[]>([]);
  const [compareId, setCompareId] = useState<string | null>(null);
  const [actionPriorityFilter, setActionPriorityFilter] = useState<'Semua' | 'Tinggi' | 'Sedang' | 'Pertahankan'>('Semua');
  const [targetProfit, setTargetProfit] = useState<number>(20_000_000);
  const [targetIncludeDebt, setTargetIncludeDebt] = useState<boolean>(true);
  const [forecastMonths, setForecastMonths] = useState<6 | 12>(6);
  const [forecastGrowthPct, setForecastGrowthPct] = useState<number>(3);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Beginner-friendly UI toggles
  const [showGuide, setShowGuide] = useState<boolean>(true);
  const [exportMenuOpen, setExportMenuOpen] = useState<boolean>(false);
  const [openSections, setOpenSections] = useState<Record<FormSectionKey, boolean>>({
    profile: true,
    revenue: true,
    costs: true,
    cash: false,
  });
  const [showDetailedPnl, setShowDetailedPnl] = useState<boolean>(true);
  const [showAdvancedCharts, setShowAdvancedCharts] = useState<boolean>(false);
  const [showAdvancedFinance, setShowAdvancedFinance] = useState<boolean>(false);

  const backupFileInputRef = useRef<HTMLInputElement | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  // Re-isolate local draft state whenever authenticated UID changes so another account never sees previous user's draft
  useEffect(() => {
    setInput(loadBusinessDraft(uid));
    setProducts(loadBusinessProducts(uid));
    setActiveRecordId(null);
    setCompareId(null);
    setWhatIf(DEFAULT_WHAT_IF);
    setCompletedActionIds([]);
  }, [uid]);

  useEffect(() => {
    if (!selectedSavedRecord?.item) return;
    const rec = selectedSavedRecord.item;
    setInput({ ...rec.input });
    if (Array.isArray(rec.products)) {
      setProducts(rec.products.map((p) => ({ ...p })));
    }
    setCompletedActionIds(rec.completedActionIds || []);
    setActiveRecordId(rec.id);
    setWhatIf(DEFAULT_WHAT_IF);
    setAnalysisTab('overview');
    setInputTab('quick');
    setToastMsg(`Membuka catatan tersimpan: ${rec.input.businessName}`);
    onClearSelectedSavedRecord?.();
  }, [selectedSavedRecord, onClearSelectedSavedRecord]);

  useEffect(() => {
    if (!uid) return;
    const id = window.setTimeout(() => {
      saveBusinessDraft(input, uid);
    }, 300);
    return () => window.clearTimeout(id);
  }, [input, uid]);

  useEffect(() => {
    if (!uid) return;
    const id = window.setTimeout(() => {
      saveBusinessProducts(products, uid);
    }, 300);
    return () => window.clearTimeout(id);
  }, [products, uid]);

  useEffect(() => {
    if (!toastMsg) return;
    const id = window.setTimeout(() => setToastMsg(null), 2800);
    return () => window.clearTimeout(id);
  }, [toastMsg]);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExportMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [exportMenuOpen]);

  const metrics = useMemo(() => computeBusinessMetrics(input), [input]);
  const computedProducts = useMemo(() => computeProductMargins(products), [products]);
  const benchmarks = useMemo(() => buildBenchmarkComparisons(input, metrics), [input, metrics]);
  const findings = useMemo(() => buildEvaluationFindings(input, metrics), [input, metrics]);
  const actions = useMemo(() => buildActionPlan(input, metrics), [input, metrics]);
  const checklist = useMemo(() => buildHealthChecklist(input, metrics), [input, metrics]);

  const scenarioInput = useMemo(() => applyWhatIfScenario(input, whatIf), [input, whatIf]);
  const scenarioMetrics = useMemo(() => computeBusinessMetrics(scenarioInput), [scenarioInput]);
  const projection = useMemo(
    () => buildSixMonthProjection(metrics, scenarioMetrics),
    [metrics, scenarioMetrics],
  );
  const cashflowForecast = useMemo(
    () => buildCashflowForecast(input, metrics, forecastMonths, forecastGrowthPct),
    [input, metrics, forecastMonths, forecastGrowthPct],
  );
  const targetPlan = useMemo(
    () => computeTargetProfitPlan(input, metrics, targetProfit, targetIncludeDebt),
    [input, metrics, targetProfit, targetIncludeDebt],
  );
  const sensitivity = useMemo(() => buildSensitivityMatrix(input), [input]);

  const comparedSnapshot = useMemo(
    () => (compareId ? savedList.find((item) => item.id === compareId) || null : null),
    [compareId, savedList],
  );
  const comparedMetrics = useMemo(
    () => (comparedSnapshot ? computeBusinessMetrics(comparedSnapshot.input) : null),
    [comparedSnapshot],
  );

  const filteredActions = useMemo(
    () =>
      actionPriorityFilter === 'Semua'
        ? actions
        : actions.filter((a) => a.priority === actionPriorityFilter),
    [actions, actionPriorityFilter],
  );

  const matchedExamplePreset = useMemo(() => {
    return BUSINESS_PRESETS.find(
      (p) =>
        p.id !== 'blank' &&
        p.input.businessName === input.businessName &&
        p.input.monthlyRevenue === input.monthlyRevenue &&
        p.input.cogs === input.cogs &&
        p.input.payroll === input.payroll,
    );
  }, [input]);

  const isAllEmpty =
    metrics.grossRevenue === 0 &&
    metrics.totalVariableCost === 0 &&
    metrics.totalFixedCost === 0 &&
    input.cashOnHand === 0;

  const updateField = <K extends keyof BusinessAnalysisInput>(
    key: K,
    value: BusinessAnalysisInput[K],
  ) => {
    setInput((prev) => ({ ...prev, [key]: value }));
  };

  const toggleSection = (key: FormSectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const applyPreset = (presetId: string) => {
    const preset = BUSINESS_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setInput({ ...preset.input });
    const presetProducts = PRODUCT_PRESETS_BY_ID[presetId];
    if (presetProducts) {
      setProducts(presetProducts.map((p) => ({ ...p })));
    } else if (presetId === 'blank') {
      setProducts([]);
    }
    setWhatIf(DEFAULT_WHAT_IF);
    setCompletedActionIds([]);
    setCompareId(null);
    setActiveRecordId(null);
    if (presetId === 'blank') {
      setOpenSections({ profile: true, revenue: true, costs: true, cash: true });
      setInputTab('quick');
      setToastMsg('Formulir dikosongkan — silakan isi angka usaha Anda sendiri');
    } else {
      setToastMsg(`Memuat contoh: ${preset.input.businessName}`);
    }
  };

  const handleSyncProductsToMain = () => {
    if (computedProducts.length === 0) return;
    const grossRev = Math.round(computedProducts.reduce((s, p) => s + p.monthlyGrossRevenue, 0));
    const totalDisc = Math.round(computedProducts.reduce((s, p) => s + p.monthlyDiscount, 0));
    const totalCogs = Math.round(computedProducts.reduce((s, p) => s + p.monthlyCogs, 0));
    const totalFees = Math.round(computedProducts.reduce((s, p) => s + p.monthlyFee, 0));
    const totalUnits = Math.round(computedProducts.reduce((s, p) => s + p.monthlyUnits, 0));
    setInput((prev) => ({
      ...prev,
      monthlyRevenue: grossRev,
      returnsAndDiscounts: totalDisc,
      cogs: totalCogs,
      variableMarketing: totalFees,
      transactionsPerMonth: totalUnits,
    }));
    setAnalysisTab('overview');
    setToastMsg('Angka dari Hitung Harga & Produk berhasil masuk ke Analisa utama');
  };

  const handleSaveSnapshot = async (forceNew = false) => {
    if (!user) {
      onRequireSignIn();
      return;
    }
    setIsSavingCloud(true);
    try {
      const targetId = !forceNew && activeRecordId ? activeRecordId : undefined;
      const saved = await saveUserBusinessAnalysis(user.uid, {
        id: targetId,
        input,
        products,
        completedActionIds,
        summary: {
          netRevenue: metrics.netRevenue,
          operatingProfit: metrics.operatingProfit,
          cashAfterDebt: metrics.cashAfterDebt,
          operatingMarginPct: metrics.operatingMarginPct,
          verdict: metrics.verdict,
          verdictTitle: metrics.verdictTitle,
        },
      });
      const existsInList = savedList.some((item) => item.id === saved.id);
      const next = existsInList
        ? savedList.map((item) => (item.id === saved.id ? saved : item))
        : [saved, ...savedList];
      onSavedListChange(next);
      setActiveRecordId(saved.id);
      setToastMsg(
        targetId
          ? `Perubahan "${saved.input.businessName}" diperbarui di akun privat Anda`
          : `"${saved.input.businessName}" tersimpan ke Bisnis Tersimpan akun Anda`,
      );
    } catch {
      setToastMsg('Gagal menyimpan ke akun Anda. Pastikan email terverifikasi & koneksi stabil.');
    } finally {
      setIsSavingCloud(false);
    }
  };

  const handleLoadSnapshot = (item: SavedBusinessAnalysis) => {
    setInput({ ...item.input });
    if (Array.isArray(item.products)) {
      setProducts(item.products.map((p) => ({ ...p })));
    }
    setCompletedActionIds(item.completedActionIds || []);
    setActiveRecordId(item.id);
    setWhatIf(DEFAULT_WHAT_IF);
    setToastMsg(`Memuat analisa: ${item.input.businessName || 'Usaha Tanpa Nama'}`);
  };

  const handleDeleteSnapshot = async (id: string) => {
    if (!user) return;
    try {
      await deleteUserBusinessAnalysis(user.uid, id);
      const next = savedList.filter((item) => item.id !== id);
      onSavedListChange(next);
      if (compareId === id) setCompareId(null);
      if (activeRecordId === id) setActiveRecordId(null);
      setToastMsg('Catatan dihapus dari akun Anda');
    } catch {
      setToastMsg('Gagal menghapus catatan bisnis');
    }
  };

  const handleToggleAction = (id: string) => {
    setCompletedActionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleApplyScenarioToMain = () => {
    setInput(scenarioInput);
    setWhatIf(DEFAULT_WHAT_IF);
    setToastMsg('Angka simulasi diterapkan sebagai data usaha');
  };

  const handleCopyWhatsApp = async () => {
    setExportMenuOpen(false);
    const summary = buildWhatsAppSummary(input, metrics, actions);
    try {
      await navigator.clipboard.writeText(summary);
      setToastMsg('Ringkasan berhasil disalin — siap ditempel ke WhatsApp');
    } catch {
      setToastMsg('Tidak bisa mengakses clipboard browser');
    }
  };

  const handleExportCsv = () => {
    setExportMenuOpen(false);
    const csv = buildAnalysisCsv(input, metrics, actions, computedProducts);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = (input.businessName || 'analisa-bisnis')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    link.href = url;
    link.download = `${safeName || 'analisa-bisnis'}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setToastMsg('Laporan CSV lengkap berhasil diunduh');
  };

  const handleExportBackup = () => {
    setExportMenuOpen(false);
    const json = exportBusinessBackupJson(input, products, savedList);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cadangan-analisa-bisnis-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setToastMsg('File cadangan JSON berhasil diunduh');
  };

  const handleImportBackupFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    setExportMenuOpen(false);
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setToastMsg('Ukuran file cadangan terlalu besar (maks 2 MB)');
      return;
    }
    try {
      const text = await file.text();
      const payload = parseBusinessBackupJson(text);
      if (!payload) {
        setToastMsg('Format file cadangan JSON tidak valid');
        return;
      }
      setInput(payload.draft);
      setProducts(payload.products);
      if (user && payload.savedSnapshots.length > 0) {
        const imported: SavedBusinessAnalysis[] = [];
        for (const snap of payload.savedSnapshots.slice(0, 15)) {
          const saved = await saveUserBusinessAnalysis(user.uid, {
            input: snap.input,
            products: snap.products || [],
            completedActionIds: snap.completedActionIds || [],
            summary: snap.summary,
          });
          imported.push(saved);
        }
        onSavedListChange([...imported, ...savedList]);
        setToastMsg(`Berhasil memulihkan data & mengimpor ${imported.length} riwayat ke akun Anda`);
      } else {
        setToastMsg('Data formulir berhasil dipulihkan dari file JSON');
      }
    } catch {
      setToastMsg('Gagal membaca file cadangan');
    }
  };

  const handlePrint = () => {
    setExportMenuOpen(false);
    window.print();
  };

  const tone = verdictTone(metrics.verdict);
  const VerdictIcon = tone.icon;
  const activeBenchmark = SECTOR_BENCHMARKS[input.sector] || SECTOR_BENCHMARKS.general;

  const isScenarioActive =
    whatIf.priceChangePct !== 0 ||
    whatIf.volumeChangePct !== 0 ||
    whatIf.variableCostChangePct !== 0 ||
    whatIf.fixedCostChangePct !== 0;

  const totalActionPotential = actions.reduce(
    (sum, act) => sum + (act.estimatedMonthlyImpact ?? 0),
    0,
  );

  // Stacked cost composition items for Overview
  const costBreakdownRows = [
    { label: 'Modal Bahan / Barang (HPP)', value: input.cogs, color: 'bg-slate-700 dark:bg-slate-300' },
    { label: 'Iklan & Potongan Aplikasi', value: metrics.totalMarketingCost, color: 'bg-amber-500' },
    { label: 'Kemasan & Ongkir', value: input.packagingAndDelivery, color: 'bg-sky-500' },
    { label: 'Gaji Tim & Pemilik', value: input.payroll, color: 'bg-emerald-600' },
    { label: 'Sewa, Listrik & Internet', value: input.rentAndUtilities, color: 'bg-indigo-500' },
    { label: 'Biaya Admin & Lainnya', value: input.adminAndOther, color: 'bg-slate-400' },
    { label: 'Cicilan Pinjaman', value: input.monthlyDebtPayment, color: 'bg-rose-500' },
  ];
  const totalOutflowAll = costBreakdownRows.reduce((s, r) => s + r.value, 0);

  // BEP bar scaling
  const bepScaleMax = Math.max(
    metrics.netRevenue,
    metrics.breakEvenRevenue ?? 0,
    metrics.breakEvenWithDebt ?? 0,
    1,
  );
  const revBarPct = Math.min(100, (metrics.netRevenue / bepScaleMax) * 100);
  const bepMarkerPct =
    metrics.breakEvenRevenue !== null
      ? Math.min(100, (metrics.breakEvenRevenue / bepScaleMax) * 100)
      : null;

  // 6-month cumulative projection scaling
  const maxAbsCumulative = Math.max(
    1,
    ...projection.map((p) => Math.max(Math.abs(p.baselineCumulative), Math.abs(p.scenarioCumulative))),
  );

  const attentionFindingsCount = findings.filter((f) => f.severity !== 'sehat').length;
  const topPriorityActions = actions.slice(0, 3);
  const activeSavedRecord = activeRecordId
    ? savedList.find((item) => item.id === activeRecordId) || null
    : null;

  if (!authReady) {
    return (
      <section className="max-w-lg mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
        <RefreshCw className="w-6 h-6 animate-spin text-emerald-600 mx-auto" />
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Memverifikasi akun untuk membuka Analisa Bisnis...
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
            Analisa Bisnis Privat per Akun
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md mx-auto">
            Data keuangan dan hasil analisa usaha disimpan secara privat per akun Google sehingga pengguna lain atau pengunjung tanpa login tidak dapat melihatnya.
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

  return (
    <div className="w-full max-w-[1360px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Hidden JSON restore input shared by Export menu & History tab */}
      <input
        ref={backupFileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => void handleImportBackupFile(e)}
      />

      {/* Focused Header Toolbar */}
      <header className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1.5 flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Analisa Bisnis Mandiri</span>
            <span aria-hidden="true">·</span>
            <span>{activeBenchmark.label}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              Privat di akun {user.email || user.displayName || 'Anda'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate">
            {input.businessName.trim() || 'Cek Kesehatan Usaha Anda'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
            Cukup isi omzet dan pengeluaran 1 bulan untuk langsung tahu usaha Anda untung atau rugi, batas minimal jualan agar tidak rugi, serta saran perbaikannya.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          <select
            aria-label="Muat contoh usaha"
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) {
                applyPreset(e.target.value);
                e.target.value = '';
              }
            }}
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            <option value="" disabled>
              Muat contoh usaha...
            </option>
            {BUSINESS_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onOpenSavedPage}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <BookmarkCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Bisnis Tersimpan ({savedList.length})</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSaveSnapshot(false)}
            disabled={isSavingCloud}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white text-xs font-medium hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>
              {isSavingCloud
                ? 'Menyimpan...'
                : activeSavedRecord
                ? 'Perbarui Tersimpan'
                : 'Simpan ke Akun'}
            </span>
          </button>

          {activeSavedRecord && (
            <button
              type="button"
              onClick={() => void handleSaveSnapshot(true)}
              disabled={isSavingCloud}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-emerald-600/40 text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30 text-xs font-medium hover:bg-emerald-100/60 dark:hover:bg-emerald-950/50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              Simpan Baru
            </button>
          )}

          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setExportMenuOpen((v) => !v)}
              aria-expanded={exportMenuOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Share2 className="w-3.5 h-3.5" />
              Ekspor &amp; Bagikan
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {exportMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1.5 z-30 text-xs"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleCopyWhatsApp()}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                  <span>Salin Ringkasan (WhatsApp)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportCsv}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5 text-slate-400" />
                  <span>Unduh Tabel CSV / Excel</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handlePrint}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-400" />
                  <span>Cetak / Simpan PDF</span>
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportBackup}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5 text-slate-400" />
                  <span>Cadangkan Data (JSON)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => backupFileInputRef.current?.click()}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Upload className="w-3.5 h-3.5 text-slate-400" />
                  <span>Pulihkan dari File JSON</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Toast confirmation */}
      {toastMsg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-300 print:hidden"
        >
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Beginner Onboarding & Preset Strip */}
      {showGuide ? (
        <section
          aria-label="Panduan mulai cepat"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-4 py-3.5 space-y-3 print:hidden"
        >
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
            <div className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
              <Info className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                {matchedExamplePreset ? (
                  <p>
                    Anda sedang melihat <strong className="text-slate-900 dark:text-slate-100">{matchedExamplePreset.label}</strong>. Ubah angka di sebelah kiri kapan saja, atau kosongkan untuk mengisi usaha Anda sendiri.
                  </p>
                ) : isAllEmpty ? (
                  <p>
                    <strong className="text-slate-900 dark:text-slate-100">Formulir masih kosong.</strong> Mulai isi omzet dan pengeluaran bulan ini di kolom kiri, atau pilih salah satu contoh usaha di bawah untuk mencoba.
                  </p>
                ) : (
                  <p>
                    <strong className="text-slate-900 dark:text-slate-100">Cara pakai 3 langkah:</strong>{' '}
                    1. Isi angka usaha 1 bulan di kiri · 2. Cek status untung/rugi di kanan · 3. Ikuti saran perbaikan teratas.
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 self-end md:self-auto whitespace-nowrap shrink-0"
            >
              Sembunyikan panduan
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => applyPreset('blank')}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-emerald-500 transition-colors whitespace-nowrap shrink-0"
              >
                Isi Usaha Saya Sendiri (Kosongkan)
              </button>
              <button
                type="button"
                onClick={() => applyPreset('coffee_thin')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  matchedExamplePreset?.id === 'coffee_thin'
                    ? 'bg-slate-900 dark:bg-emerald-600 text-white border-transparent'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                Contoh: Kedai Kopi
              </button>
              <button
                type="button"
                onClick={() => applyPreset('online_loss')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  matchedExamplePreset?.id === 'online_loss'
                    ? 'bg-slate-900 dark:bg-emerald-600 text-white border-transparent'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                Contoh: Toko Online
              </button>
              <button
                type="button"
                onClick={() => applyPreset('agency_healthy')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  matchedExamplePreset?.id === 'agency_healthy'
                    ? 'bg-slate-900 dark:bg-emerald-600 text-white border-transparent'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                Contoh: Jasa &amp; Agensi
              </button>
            </div>

            <div className="hidden xl:flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span>1. Isi angka bulanan</span>
              <ArrowRight className="w-3 h-3" />
              <span>2. Lihat untung/rugi</span>
              <ArrowRight className="w-3 h-3" />
              <span>3. Jalankan perbaikan</span>
            </div>
          </div>
        </section>
      ) : (
        <div className="flex justify-end print:hidden">
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <Info className="w-3.5 h-3.5" />
            Tampilkan panduan mulai cepat
          </button>
        </div>
      )}

      {/* Verdict Summary + Simple Equation + 4 KPI Cards */}
      <section className="space-y-4">
        <div className={`rounded-xl border p-4 sm:p-5 space-y-3 ${tone.surface}`}>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${tone.text}`}>
                <VerdictIcon className="w-4 h-4 shrink-0" />
                <span>{metrics.verdictTitle}</span>
                <span className="text-slate-400 dark:text-slate-500 font-normal" aria-hidden="true">
                  ·
                </span>
                <span className="text-slate-600 dark:text-slate-400 font-normal">
                  {input.periodLabel || 'Bulan Berjalan'}
                </span>
              </div>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed max-w-4xl">
                {metrics.verdictSummary}
              </p>
            </div>
            <div className="shrink-0 text-left md:text-right">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Sisa Kas Bersih / Bulan
              </div>
              <div
                className={`text-xl sm:text-2xl font-mono font-semibold tabular-nums ${
                  metrics.cashAfterDebt >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {formatMoney(metrics.cashAfterDebt, input.currency)}
              </div>
            </div>
          </div>

          {/* Plain-language equation so first-time entrepreneurs understand why */}
          <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-700/60 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
            <span className="font-sans text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Hitungannya:
            </span>
            <span>
              Uang masuk <strong className="text-slate-900 dark:text-slate-100">{formatMoney(metrics.netRevenue, input.currency, true)}</strong>
            </span>
            <span aria-hidden="true">−</span>
            <span>
              Biaya usaha <strong className="text-slate-900 dark:text-slate-100">{formatMoney(metrics.totalOperatingExpense, input.currency, true)}</strong>
            </span>
            {input.monthlyDebtPayment > 0 && (
              <>
                <span aria-hidden="true">−</span>
                <span>
                  Cicilan <strong className="text-slate-900 dark:text-slate-100">{formatMoney(input.monthlyDebtPayment, input.currency, true)}</strong>
                </span>
              </>
            )}
            <span aria-hidden="true">=</span>
            <span
              className={`font-semibold ${
                metrics.cashAfterDebt >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              Sisa kas {formatMoney(metrics.cashAfterDebt, input.currency, true)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Untung Usaha (Sebelum Cicilan)
            </div>
            <div
              className={`text-xl font-mono font-semibold tabular-nums ${
                metrics.operatingProfit >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {formatMoney(metrics.operatingProfit, input.currency, true)}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              <span>Sisa {formatPct(metrics.operatingMarginPct)}</span>
              <span aria-hidden="true">·</span>
              <span>Sehat ≥ {activeBenchmark.netMarginHealthyPct}%</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">Uang Masuk Bersih / Bln</div>
            <div className="text-xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {formatMoney(metrics.netRevenue, input.currency, true)}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {metrics.aov !== null
                ? `Rata-rata ${formatMoney(metrics.aov, input.currency, true)} / pembeli`
                : `Untung kotor ${formatPct(metrics.grossMarginPct)}`}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">Batas Minimal Omzet (Impas)</div>
            <div className="text-xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {metrics.breakEvenRevenue !== null
                ? formatMoney(metrics.breakEvenRevenue, input.currency, true)
                : 'Belum tercapai'}
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {metrics.bepGapAmount !== null ? (
                metrics.bepGapAmount >= 0 ? (
                  <span className="text-emerald-700 dark:text-emerald-400">
                    +{formatMoney(metrics.bepGapAmount, input.currency, true)} aman di atas impas
                  </span>
                ) : (
                  <span className="text-rose-700 dark:text-rose-400">
                    Kurang {formatMoney(Math.abs(metrics.bepGapAmount), input.currency, true)} agar impas
                  </span>
                )
              ) : (
                'Periksa harga jual vs modal barang'
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {metrics.cashRunwayMonths !== null ? 'Ketahanan Saldo Kas' : 'Estimasi Balik Modal'}
            </div>
            <div
              className={`text-xl font-mono font-semibold tabular-nums ${
                metrics.cashRunwayMonths !== null && metrics.cashRunwayMonths < 4
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {metrics.cashRunwayMonths !== null
                ? `${metrics.cashRunwayMonths.toFixed(1)} bulan`
                : metrics.paybackMonths !== null
                ? `${metrics.paybackMonths.toFixed(1)} bulan`
                : '—'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {metrics.cashRunwayMonths !== null
                ? `Dari saldo kas ${formatMoney(input.cashOnHand, input.currency, true)}`
                : metrics.annualizedRoiPct !== null
                ? `Potensi balik ${formatPct(metrics.annualizedRoiPct, 0)} / thn`
                : 'Isi modal awal di Rincian Lengkap'}
            </div>
          </div>
        </div>
      </section>

      {/* Main Two-Column Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Collapsible Guided Input Form & Saved History */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 print:hidden">
          <div className="flex items-center justify-between gap-2 px-4 pt-3 border-b border-slate-200 dark:border-slate-800">
            <nav aria-label="Mode pengisian data" className="flex items-center gap-4 overflow-x-auto no-scrollbar">
              {[
                { id: 'quick' as const, label: 'Isi Cepat (Pemula)' },
                { id: 'detailed' as const, label: 'Data Lengkap' },
                { id: 'history' as const, label: `Riwayat (${savedList.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setInputTab(tab.id)}
                  className={`pb-3 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    inputTab === tab.id
                      ? 'border-emerald-600 text-slate-900 dark:text-slate-100'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>

            <button
              type="button"
              onClick={() => applyPreset('blank')}
              className="mb-2.5 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 whitespace-nowrap shrink-0"
            >
              Kosongkan
            </button>
          </div>

          <div className="p-4 sm:p-5 space-y-3">
            {inputTab === 'history' ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={onOpenSavedPage}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                  >
                    Buka Halaman Bisnis Tersimpan →
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleExportBackup}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Download className="w-3 h-3" />
                      Unduh JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => backupFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Upload className="w-3 h-3" />
                      Pulihkan
                    </button>
                  </div>
                </div>

                {savedList.length === 0 ? (
                  <div className="py-10 text-center space-y-3">
                    <History className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-700" />
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        Belum ada catatan tersimpan di akun Anda
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Klik <strong>Simpan ke Akun</strong> di kanan atas agar Anda bisa membuka ulang dan membandingkan kondisi usaha kapan saja.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleSaveSnapshot(false)}
                      disabled={isSavingCloud}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white text-xs font-medium disabled:opacity-60"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Simpan Analisa Sekarang
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {savedList.map((item) => {
                      const itemTone = verdictTone(item.summary.verdict);
                      const isComparing = compareId === item.id;
                      return (
                        <div key={item.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                {item.input.businessName}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {item.input.periodLabel} · {formatSavedDate(item.savedAt)}
                              </div>
                            </div>
                            <span className={`text-[11px] font-medium whitespace-nowrap ${itemTone.text}`}>
                              {itemTone.shortLabel}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            <span>Omzet {formatMoney(item.summary.netRevenue, item.input.currency, true)}</span>
                            <span
                              className={
                                item.summary.operatingProfit >= 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-rose-700 dark:text-rose-400'
                              }
                            >
                              {formatMoney(item.summary.operatingProfit, item.input.currency, true)} ({formatPct(item.summary.operatingMarginPct)})
                            </span>
                          </div>

                          <div className="flex items-center gap-3 pt-0.5">
                            <button
                              type="button"
                              onClick={() => handleLoadSnapshot(item)}
                              className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                            >
                              Muat Data
                            </button>
                            <button
                              type="button"
                              onClick={() => setCompareId(isComparing ? null : item.id)}
                              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline"
                            >
                              {isComparing ? 'Tutup Perbandingan' : 'Bandingkan'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteSnapshot(item.id)}
                              aria-label={`Hapus ${item.input.businessName}`}
                              className="ml-auto text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {isComparing && comparedSnapshot && comparedMetrics && (
                            <div className="mt-2 pt-2 border-t border-dashed border-slate-200 dark:border-slate-700 space-y-1.5 text-[11px] font-mono tabular-nums">
                              {[
                                { label: 'Uang Masuk Bersih', cur: metrics.netRevenue, prev: comparedMetrics.netRevenue, money: true },
                                { label: 'Modal & Biaya Jualan', cur: metrics.totalVariableCost, prev: comparedMetrics.totalVariableCost, money: true, invert: true },
                                { label: 'Biaya Rutin Bulanan', cur: metrics.totalFixedCost, prev: comparedMetrics.totalFixedCost, money: true, invert: true },
                                { label: 'Untung Usaha', cur: metrics.operatingProfit, prev: comparedMetrics.operatingProfit, money: true },
                                { label: 'Sisa Kas Bersih', cur: metrics.cashAfterDebt, prev: comparedMetrics.cashAfterDebt, money: true },
                                { label: 'Persentase Untung', cur: metrics.operatingMarginPct, prev: comparedMetrics.operatingMarginPct, money: false },
                              ].map((cmp) => {
                                const diff = cmp.cur - cmp.prev;
                                const good = cmp.invert ? diff <= 0 : diff >= 0;
                                return (
                                  <div key={cmp.label} className="flex items-center justify-between gap-2">
                                    <span className="font-sans text-slate-500 dark:text-slate-400">{cmp.label}</span>
                                    <span className={good ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                                      {diff > 0 ? '+' : ''}
                                      {cmp.money
                                        ? formatMoney(diff, input.currency, true)
                                        : `${diff.toFixed(1)} pp`}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {/* Step 1: Business Profile */}
                <div className="pb-3.5">
                  <button
                    type="button"
                    onClick={() => toggleSection('profile')}
                    aria-expanded={openSections.profile}
                    className="w-full flex items-center justify-between gap-2 py-1 text-left"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        1. Profil Usaha
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {input.businessName.trim() || 'Belum dinamai'} · {activeBenchmark.label}
                      </div>
                    </div>
                    {openSections.profile ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>

                  {openSections.profile && (
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1 sm:col-span-2">
                        <label htmlFor="biz-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Nama Usaha
                        </label>
                        <input
                          id="biz-name"
                          type="text"
                          value={input.businessName}
                          placeholder="Misal: Warung Bakso Pak Budi"
                          onChange={(e) => updateField('businessName', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="biz-sector" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Bidang Usaha (Untuk Patokan Sehat)
                        </label>
                        <select
                          id="biz-sector"
                          value={input.sector}
                          onChange={(e) => updateField('sector', e.target.value as BusinessSectorId)}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                        >
                          {Object.values(SECTOR_BENCHMARKS).map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label htmlFor="biz-period" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                            Bulan Catatan
                          </label>
                          <input
                            id="biz-period"
                            type="text"
                            value={input.periodLabel}
                            onChange={(e) => updateField('periodLabel', e.target.value)}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                          />
                        </div>
                        <div className="space-y-1">
                          <label htmlFor="biz-currency" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                            Mata Uang
                          </label>
                          <select
                            id="biz-currency"
                            value={input.currency}
                            onChange={(e) => updateField('currency', e.target.value as BusinessCurrency)}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                          >
                            <option value="IDR">IDR (Rp)</option>
                            <option value="USD">USD ($)</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Step 2: Revenue */}
                <div className="py-3.5">
                  <button
                    type="button"
                    onClick={() => toggleSection('revenue')}
                    aria-expanded={openSections.revenue}
                    className="w-full flex items-center justify-between gap-2 py-1 text-left"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        2. Uang Masuk (Penjualan 1 Bulan)
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        Uang masuk bersih: {formatMoney(metrics.netRevenue, input.currency, true)}
                      </div>
                    </div>
                    {openSections.revenue ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>

                  {openSections.revenue && (
                    <div className="mt-3 space-y-3">
                      <MoneyField
                        id="biz-rev"
                        label="Total Penjualan / Omzet Kotor"
                        value={input.monthlyRevenue}
                        currency={input.currency}
                        hint="Semua uang penjualan selama 1 bulan sebelum dikurangi diskon atau modal."
                        onChange={(v) => updateField('monthlyRevenue', v)}
                      />
                      <MoneyField
                        id="biz-disc"
                        label="Diskon, Voucher & Barang Dikembalikan"
                        value={input.returnsAndDiscounts}
                        currency={input.currency}
                        hint="Isi 0 jika Anda jarang memberi potongan harga."
                        onChange={(v) => updateField('returnsAndDiscounts', v)}
                      />
                      {inputTab === 'detailed' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          <MoneyField
                            id="biz-other-inc"
                            label="Pemasukan Tambahan Lain"
                            value={input.otherIncome}
                            currency={input.currency}
                            onChange={(v) => updateField('otherIncome', v)}
                          />
                          <NumberField
                            id="biz-tx"
                            label="Jumlah Nota / Pembeli per Bln"
                            value={input.transactionsPerMonth}
                            hint="Untuk menghitung rata-rata belanja"
                            onChange={(v) => updateField('transactionsPerMonth', v)}
                          />
                          <NumberField
                            id="biz-repeat"
                            label="Pembeli yang Datang Lagi"
                            value={input.repeatCustomerRatePct}
                            suffix="%"
                            max={100}
                            onChange={(v) => updateField('repeatCustomerRatePct', v)}
                          />
                          <NumberField
                            id="biz-emp"
                            label="Jumlah Orang / Karyawan"
                            value={input.employeesCount}
                            onChange={(v) => updateField('employeesCount', v)}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Step 3: Variable + Fixed Costs */}
                <div className="py-3.5">
                  <button
                    type="button"
                    onClick={() => toggleSection('costs')}
                    aria-expanded={openSections.costs}
                    className="w-full flex items-center justify-between gap-2 py-1 text-left"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        3. Modal Barang &amp; Biaya Usaha
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        Total biaya keluar: {formatMoney(metrics.totalOperatingExpense, input.currency, true)}
                      </div>
                    </div>
                    {openSections.costs ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>

                  {openSections.costs && (
                    <div className="mt-3 space-y-4">
                      {/* Subgroup A: Direct sales costs */}
                      <div className="space-y-2.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            A. Biaya yang ikut jumlah jualan
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-slate-400">
                            {formatMoney(metrics.totalVariableCost, input.currency, true)}
                          </span>
                        </div>
                        <MoneyField
                          id="biz-cogs"
                          label="Modal Bahan Baku / Kulakan Barang (HPP)"
                          value={input.cogs}
                          currency={input.currency}
                          hint="Total belanja bahan baku atau harga beli barang yang terjual bulan ini."
                          onChange={(v) => updateField('cogs', v)}
                        />
                        <MoneyField
                          id="biz-var-mkt"
                          label="Potongan Aplikasi (GoFood/Shopee) & Iklan"
                          value={input.variableMarketing}
                          currency={input.currency}
                          onChange={(v) => updateField('variableMarketing', v)}
                        />
                        {inputTab === 'detailed' && (
                          <MoneyField
                            id="biz-pack"
                            label="Kemasan, Kantong & Ongkir"
                            value={input.packagingAndDelivery}
                            currency={input.currency}
                            onChange={(v) => updateField('packagingAndDelivery', v)}
                          />
                        )}
                      </div>

                      {/* Subgroup B: Monthly routine fixed costs */}
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            B. Biaya rutin tiap bulan (sepi atau ramai tetap bayar)
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-slate-400">
                            {formatMoney(metrics.totalFixedCost, input.currency, true)}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <MoneyField
                            id="biz-payroll"
                            label="Gaji Tim & Gaji Pemilik"
                            value={input.payroll}
                            currency={input.currency}
                            onChange={(v) => updateField('payroll', v)}
                          />
                          <MoneyField
                            id="biz-rent"
                            label="Sewa Tempat, Listrik & Air"
                            value={input.rentAndUtilities}
                            currency={input.currency}
                            onChange={(v) => updateField('rentAndUtilities', v)}
                          />
                        </div>
                        {inputTab === 'detailed' && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <MoneyField
                              id="biz-fixed-mkt"
                              label="Biaya Konten & Promosi Rutin"
                              value={input.fixedMarketing}
                              currency={input.currency}
                              onChange={(v) => updateField('fixedMarketing', v)}
                            />
                            <MoneyField
                              id="biz-admin"
                              label="Perawatan Alat, Admin & Lainnya"
                              value={input.adminAndOther}
                              currency={input.currency}
                              onChange={(v) => updateField('adminAndOther', v)}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Step 4: Cash & Debt */}
                <div className="pt-3.5">
                  <button
                    type="button"
                    onClick={() => toggleSection('cash')}
                    aria-expanded={openSections.cash}
                    className="w-full flex items-center justify-between gap-2 py-1 text-left"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        4. Saldo Kas &amp; Cicilan Pinjaman (Opsional)
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        Saldo kas {formatMoney(input.cashOnHand, input.currency, true)} · Cicilan{' '}
                        {formatMoney(input.monthlyDebtPayment, input.currency, true)}
                      </div>
                    </div>
                    {openSections.cash ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>

                  {openSections.cash && (
                    <div className="mt-3 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <MoneyField
                          id="biz-cash"
                          label="Uang Tunai / Rekening Usaha Sekarang"
                          value={input.cashOnHand}
                          currency={input.currency}
                          hint="Untuk ukur ketahanan kas"
                          onChange={(v) => updateField('cashOnHand', v)}
                        />
                        <MoneyField
                          id="biz-debt-pmt"
                          label="Cicilan Pinjaman / Bulan"
                          value={input.monthlyDebtPayment}
                          currency={input.currency}
                          hint="Isi 0 jika tidak ada hutang"
                          onChange={(v) => updateField('monthlyDebtPayment', v)}
                        />
                      </div>
                      {inputTab === 'detailed' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          <MoneyField
                            id="biz-init"
                            label="Total Modal Awal Buka Usaha"
                            value={input.initialInvestment}
                            currency={input.currency}
                            hint="Untuk hitung lama balik modal"
                            onChange={(v) => updateField('initialInvestment', v)}
                          />
                          <MoneyField
                            id="biz-inv"
                            label="Nilai Stok Barang di Gudang"
                            value={input.inventoryValue}
                            currency={input.currency}
                            onChange={(v) => updateField('inventoryValue', v)}
                          />
                          <MoneyField
                            id="biz-ar"
                            label="Tagihan Pelanggan Belum Dibayar"
                            value={input.receivables}
                            currency={input.currency}
                            onChange={(v) => updateField('receivables', v)}
                          />
                          <MoneyField
                            id="biz-ap"
                            label="Tagihan Supplier Belum Dibayar"
                            value={input.payables}
                            currency={input.currency}
                            onChange={(v) => updateField('payables', v)}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {inputTab === 'quick' && (
                  <div className="pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setInputTab('detailed');
                        setOpenSections({ profile: true, revenue: true, costs: true, cash: true });
                      }}
                      className="w-full py-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 rounded-lg transition-colors"
                    >
                      Butuh isi transaksi, stok, piutang, atau modal awal? Buka Data Lengkap →
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* RIGHT COLUMN: 4 Goal-Oriented Analysis Tabs */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 print:border-0 print:col-span-12">
          <div className="px-4 pt-3 border-b border-slate-200 dark:border-slate-800 print:hidden">
            <nav aria-label="Hasil analisa bisnis" className="flex items-center gap-5 overflow-x-auto no-scrollbar">
              {[
                { id: 'overview' as const, label: 'Hasil & Laba Rugi' },
                { id: 'evaluation' as const, label: `Evaluasi & Perbaikan (${actions.length})` },
                { id: 'products' as const, label: `Hitung Harga & Produk (${products.length})` },
                { id: 'whatif' as const, label: 'Target Untung & Simulasi' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAnalysisTab(tab.id)}
                  className={`pb-3 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    analysisTab === tab.id
                      ? 'border-emerald-600 text-slate-900 dark:text-slate-100'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="p-4 sm:p-5 space-y-6">
            {/* TAB 1: HASIL & LABA RUGI */}
            {analysisTab === 'overview' && (
              <>
                {isAllEmpty && (
                  <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700 p-4 text-xs text-slate-600 dark:text-slate-300 space-y-2">
                    <p className="font-medium text-slate-900 dark:text-slate-100">
                      Belum ada angka yang dimasukkan.
                    </p>
                    <p>
                      Mulai dengan mengisi <strong>Total Penjualan / Omzet Kotor</strong> dan <strong>Modal Barang</strong> di panel sebelah kiri, atau hitung satu per satu lewat menu <strong>Hitung Harga &amp; Produk</strong>.
                    </p>
                  </div>
                )}

                {/* BEP Progress Bar with plain explanation */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Seberapa Jauh dari Batas Minimal Omzet (Impas)?
                    </h2>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      Batas impas: {metrics.breakEvenRevenue !== null ? formatMoney(metrics.breakEvenRevenue, input.currency) : 'Belum tercapai'}
                    </span>
                  </div>

                  <div className="relative h-7 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        metrics.bepGapAmount !== null && metrics.bepGapAmount >= 0
                          ? 'bg-emerald-600/85'
                          : 'bg-rose-500/85'
                      }`}
                      style={{ width: `${revBarPct}%` }}
                    />
                    {bepMarkerPct !== null && (
                      <div
                        className="absolute inset-y-0 w-0.5 bg-slate-900 dark:bg-white"
                        style={{ left: `${bepMarkerPct}%` }}
                        title="Garis Batas Impas"
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <span className="font-mono tabular-nums">
                      Omzet Anda: {formatMoney(metrics.netRevenue, input.currency)}
                    </span>
                    <span className="text-[11px]">
                      {metrics.bepGapAmount !== null
                        ? metrics.bepGapAmount >= 0
                          ? `Sudah lewat batas impas sebesar ${formatMoney(metrics.bepGapAmount, input.currency, true)}`
                          : `Masih butuh tambahan omzet ${formatMoney(Math.abs(metrics.bepGapAmount), input.currency, true)} agar tidak rugi`
                        : 'Margin jualan belum cukup menutup modal barang per transaksi'}
                    </span>
                  </div>
                </div>

                {/* Cost Structure Breakdown */}
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Ke Mana Uang Pengeluaran Pergi?
                    </h2>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      Total keluar {formatMoney(totalOutflowAll, input.currency)}
                    </span>
                  </div>

                  {totalOutflowAll > 0 ? (
                    <>
                      <div className="flex h-3.5 w-full overflow-hidden rounded-md bg-slate-100 dark:bg-slate-800">
                        {costBreakdownRows
                          .filter((r) => r.value > 0)
                          .map((r) => (
                            <div
                              key={r.label}
                              className={`${r.color} h-full`}
                              style={{ width: `${(r.value / totalOutflowAll) * 100}%` }}
                              title={`${r.label}: ${formatMoney(r.value, input.currency)}`}
                            />
                          ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                        {costBreakdownRows
                          .filter((r) => r.value > 0)
                          .sort((a, b) => b.value - a.value)
                          .map((r) => {
                            const share = (r.value / totalOutflowAll) * 100;
                            return (
                              <div
                                key={r.label}
                                className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-100 dark:border-slate-800/70"
                              >
                                <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300 truncate">
                                  <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${r.color}`} />
                                  <span className="truncate">{r.label}</span>
                                </span>
                                <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
                                  {formatMoney(r.value, input.currency, true)}{' '}
                                  <span className="text-slate-400">({share.toFixed(0)}%)</span>
                                </span>
                              </div>
                            );
                          })}
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Isi modal barang dan biaya usaha di kolom kiri untuk melihat porsi pengeluaran terbesar.
                    </p>
                  )}
                </div>

                {/* Top 3 Immediate Recommendations surfaced right on Overview */}
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Saran Perbaikan Paling Mendesak
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {attentionFindingsCount > 0
                          ? `Ditemukan ${attentionFindingsCount} hal yang perlu dibenahi agar keuntungan lebih aman.`
                          : 'Struktur usaha Anda tergolong sehat. Fokus jaga kestabilan kas dan pelanggan.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAnalysisTab('evaluation')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 print:hidden"
                    >
                      Semua Evaluasi &amp; Checklist
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {topPriorityActions.map((act, idx) => (
                      <div key={act.id} className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                            {idx + 1}. {act.title}
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                            {act.steps}
                          </p>
                        </div>
                        <span className="text-[11px] font-mono tabular-nums font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
                          {act.impactLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Collapsible P&L Table */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setShowDetailedPnl((v) => !v)}
                    aria-expanded={showDetailedPnl}
                    className="w-full flex items-center justify-between gap-2 text-left"
                  >
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Rincian Uang Masuk &amp; Keluar (Laba Rugi Bulanan)
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Urutan perhitungan dari omzet kotor hingga sisa kas bersih setelah cicilan.
                      </p>
                    </div>
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
                      {showDetailedPnl ? 'Tutup Tabel' : 'Lihat Tabel'}
                    </span>
                  </button>

                  {showDetailedPnl && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                            <th className="py-2 text-left font-medium">Pos Perhitungan</th>
                            <th className="py-2 text-right font-medium">Nominal</th>
                            <th className="py-2 text-right font-medium">Porsi Omzet</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono tabular-nums text-[13px]">
                          <tr>
                            <td className="py-2.5 font-sans text-slate-700 dark:text-slate-300">
                              Omzet kotor &amp; pemasukan lain
                            </td>
                            <td className="py-2.5 text-right text-slate-900 dark:text-slate-100">
                              {formatMoney(metrics.grossRevenue, input.currency)}
                            </td>
                            <td className="py-2.5 text-right text-slate-500 dark:text-slate-400">—</td>
                          </tr>
                          <tr>
                            <td className="py-2.5 font-sans text-slate-700 dark:text-slate-300">
                              Potongan diskon, voucher &amp; retur
                            </td>
                            <td className="py-2.5 text-right text-rose-700 dark:text-rose-400">
                              {input.returnsAndDiscounts > 0
                                ? `-${formatMoney(input.returnsAndDiscounts, input.currency)}`
                                : formatMoney(0, input.currency)}
                            </td>
                            <td className="py-2.5 text-right text-slate-500 dark:text-slate-400">
                              {formatPct(metrics.discountRatioPct)}
                            </td>
                          </tr>
                          <tr className="font-semibold">
                            <td className="py-2.5 font-sans text-slate-900 dark:text-slate-100">
                              Uang masuk bersih
                            </td>
                            <td className="py-2.5 text-right text-slate-900 dark:text-slate-100">
                              {formatMoney(metrics.netRevenue, input.currency)}
                            </td>
                            <td className="py-2.5 text-right text-slate-700 dark:text-slate-300">
                              {metrics.netRevenue > 0 ? '100.0%' : '—'}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-2.5 font-sans text-slate-700 dark:text-slate-300">
                              Modal barang &amp; biaya ikut jualan (HPP, komisi, kemasan)
                            </td>
                            <td className="py-2.5 text-right text-rose-700 dark:text-rose-400">
                              -{formatMoney(metrics.totalVariableCost, input.currency)}
                            </td>
                            <td className="py-2.5 text-right text-slate-500 dark:text-slate-400">
                              {formatPct(metrics.variableCostRatioPct)}
                            </td>
                          </tr>
                          <tr className="font-semibold">
                            <td className="py-2.5 font-sans text-slate-900 dark:text-slate-100">
                              Untung kotor
                            </td>
                            <td
                              className={`py-2.5 text-right ${
                                metrics.grossProfit >= 0
                                  ? 'text-slate-900 dark:text-slate-100'
                                  : 'text-rose-700 dark:text-rose-400'
                              }`}
                            >
                              {formatMoney(metrics.grossProfit, input.currency)}
                            </td>
                            <td className="py-2.5 text-right text-slate-700 dark:text-slate-300">
                              {formatPct(metrics.grossMarginPct)}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-2.5 font-sans text-slate-700 dark:text-slate-300">
                              Biaya rutin bulanan (gaji, sewa, listrik, admin)
                            </td>
                            <td className="py-2.5 text-right text-rose-700 dark:text-rose-400">
                              -{formatMoney(metrics.totalFixedCost, input.currency)}
                            </td>
                            <td className="py-2.5 text-right text-slate-500 dark:text-slate-400">
                              {formatPct(metrics.fixedCostRatioPct)}
                            </td>
                          </tr>
                          <tr className="font-semibold bg-slate-50/80 dark:bg-slate-800/40">
                            <td className="py-2.5 pl-2 font-sans text-slate-900 dark:text-slate-100">
                              Untung / rugi usaha (sebelum cicilan)
                            </td>
                            <td
                              className={`py-2.5 text-right ${
                                metrics.operatingProfit >= 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-rose-700 dark:text-rose-400'
                              }`}
                            >
                              {formatMoney(metrics.operatingProfit, input.currency)}
                            </td>
                            <td className="py-2.5 pr-2 text-right text-slate-700 dark:text-slate-300">
                              {formatPct(metrics.operatingMarginPct)}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-2.5 font-sans text-slate-700 dark:text-slate-300">
                              Cicilan pinjaman bulanan
                            </td>
                            <td className="py-2.5 text-right text-rose-700 dark:text-rose-400">
                              {input.monthlyDebtPayment > 0
                                ? `-${formatMoney(input.monthlyDebtPayment, input.currency)}`
                                : formatMoney(0, input.currency)}
                            </td>
                            <td className="py-2.5 text-right text-slate-500 dark:text-slate-400">
                              {formatPct(metrics.debtToRevenuePct)}
                            </td>
                          </tr>
                          <tr className="font-semibold">
                            <td className="py-2.5 font-sans text-slate-900 dark:text-slate-100">
                              Sisa kas bersih setelah cicilan
                            </td>
                            <td
                              className={`py-2.5 text-right ${
                                metrics.cashAfterDebt >= 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-rose-700 dark:text-rose-400'
                              }`}
                            >
                              {formatMoney(metrics.cashAfterDebt, input.currency)}
                            </td>
                            <td className="py-2.5 text-right text-slate-700 dark:text-slate-300">
                              {formatPct(metrics.cashMarginPct)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Collapsible BEP Chart & 6/12-Month Cashflow Forecast */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-4">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedCharts((v) => !v)}
                    aria-expanded={showAdvancedCharts}
                    className="w-full flex items-center justify-between gap-3 text-left print:hidden"
                  >
                    <div className="space-y-0.5">
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Grafik Batas Impas &amp; Proyeksi Saldo Kas ({forecastMonths} Bulan)
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Estimasi kas bulan ke-{forecastMonths}:{' '}
                        <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200">
                          {formatMoney(cashflowForecast[cashflowForecast.length - 1]?.endingCash ?? 0, input.currency, true)}
                        </span>
                      </p>
                    </div>
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
                      {showAdvancedCharts ? 'Tutup Grafik' : 'Lihat Grafik & Proyeksi'}
                    </span>
                  </button>

                  {showAdvancedCharts && (
                    <div className="space-y-5 pt-1">
                      <BepCrossoverChart metrics={metrics} currency={input.currency} />
                      <CashflowForecastPanel
                        rows={cashflowForecast}
                        months={forecastMonths}
                        growthPct={forecastGrowthPct}
                        currency={input.currency}
                        onMonthsChange={setForecastMonths}
                        onGrowthChange={setForecastGrowthPct}
                      />
                    </div>
                  )}
                </div>
              </>
            )}

            {/* TAB 2: EVALUASI & PERBAIKAN (Merged Problem Diagnosis + Action Plan) */}
            {analysisTab === 'evaluation' && (
              <>
                {/* Prioritized Fix Checklist */}
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="space-y-0.5">
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Langkah Perbaikan yang Disarankan
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Centang langkah yang sudah Anda kerjakan. Progres ikut tersimpan saat menekan <strong>Simpan Analisa</strong>.
                      </p>
                    </div>
                    {totalActionPotential > 0 && (
                      <div className="text-left sm:text-right shrink-0">
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Potensi tambahan kas
                        </div>
                        <div className="text-sm font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                          +{formatMoney(totalActionPotential, input.currency)}/bln
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['Semua', 'Tinggi', 'Sedang', 'Pertahankan'] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setActionPriorityFilter(lvl)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                            actionPriorityFilter === lvl
                              ? 'bg-slate-900 dark:bg-emerald-600 text-white border-transparent'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      Selesai: {completedActionIds.filter((id) => actions.some((a) => a.id === id)).length}/{actions.length}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredActions.map((act) => {
                      const checked = completedActionIds.includes(act.id);
                      const priorityClass =
                        act.priority === 'Tinggi'
                          ? 'text-rose-700 dark:text-rose-400'
                          : act.priority === 'Sedang'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400';
                      return (
                        <div key={act.id} className="py-3.5 first:pt-1 last:pb-0 flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() => handleToggleAction(act.id)}
                            aria-pressed={checked}
                            aria-label={`Tandai selesai: ${act.title}`}
                            className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                              checked
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 hover:border-emerald-500'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" />}
                          </button>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                <span className={`font-semibold ${priorityClass}`}>
                                  Prioritas {act.priority}
                                </span>
                                <span className="text-slate-400" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-slate-500 dark:text-slate-400">{act.timeframe}</span>
                                <span className="text-slate-400" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-slate-500 dark:text-slate-400">{act.category}</span>
                              </div>
                              <span className="text-[11px] font-mono tabular-nums font-medium text-emerald-700 dark:text-emerald-400">
                                {act.impactLabel}
                              </span>
                            </div>

                            <h3
                              className={`text-sm font-medium ${
                                checked
                                  ? 'line-through text-slate-400 dark:text-slate-500'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {act.title}
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                              {act.steps}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-2 flex justify-end print:hidden">
                    <button
                      type="button"
                      onClick={() => setAnalysisTab('whatif')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      Uji Dampak Perbaikan di Simulasi Target →
                    </button>
                  </div>
                </div>

                {/* Diagnosis Findings */}
                <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div className="space-y-1">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Temuan Evaluasi Usaha ({findings.length})
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Ringkasan otomatis bagian mana yang sudah sehat dan bagian mana yang membebani kas Anda.
                    </p>
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {findings.map((f) => (
                      <div key={f.id} className="py-3 first:pt-1 last:pb-0 space-y-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs">
                            <span className={`font-semibold ${severityTextClass(f.severity)}`}>
                              {severityLabel(f.severity)}
                            </span>
                            <span className="text-slate-400" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">{f.area}</span>
                          </div>
                          <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                            {f.metricLabel}
                          </span>
                        </div>
                        <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {f.title}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          {f.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Sector Benchmark Table */}
                <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div className="space-y-0.5">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Bandingkan dengan Patokan Umum: {activeBenchmark.label}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {activeBenchmark.description} Angka ini adalah panduan awal umum, sesuaikan dengan skala usaha Anda.
                    </p>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                          <th className="py-2 text-left font-medium">Porsi Biaya / Untung</th>
                          <th className="py-2 text-right font-medium">Usaha Anda</th>
                          <th className="py-2 text-right font-medium">Patokan Umum</th>
                          <th className="py-2 text-right font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {benchmarks.map((row) => (
                          <tr key={row.key}>
                            <td className="py-2.5 pr-3">
                              <div className="font-medium text-slate-800 dark:text-slate-200">
                                {row.label}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {row.note}
                              </div>
                            </td>
                            <td className="py-2.5 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                              {metrics.netRevenue > 0 ? formatPct(row.actualPct) : '—'}
                            </td>
                            <td className="py-2.5 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {row.targetText}
                            </td>
                            <td className={`py-2.5 pl-3 text-right font-semibold whitespace-nowrap ${severityTextClass(row.status)}`}>
                              {row.statusLabel}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Collapsible Advanced Financial Health (Working Capital, Cash Cycle, Checklist) */}
                <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedFinance((v) => !v)}
                    aria-expanded={showAdvancedFinance}
                    className="w-full flex items-center justify-between gap-3 text-left print:hidden"
                  >
                    <div className="space-y-0.5">
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Analisa Lanjutan (Dana Darurat, Putaran Stok &amp; Checklist 8 Poin)
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {checklist.filter((c) => c.passed).length} dari {checklist.length} syarat kesehatan keuangan terpenuhi
                      </p>
                    </div>
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
                      {showAdvancedFinance ? 'Tutup Rincian' : 'Lihat Analisa Lanjutan'}
                    </span>
                  </button>

                  {showAdvancedFinance && (
                    <div className="space-y-5 pt-2">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div className="py-2.5 border-y border-slate-100 dark:border-slate-800">
                          <div className="text-slate-500 dark:text-slate-400">Modal Kerja Bersih</div>
                          <div className={`font-mono font-semibold tabular-nums mt-0.5 ${metrics.workingCapital >= 0 ? 'text-slate-900 dark:text-slate-100' : 'text-rose-700 dark:text-rose-400'}`}>
                            {formatMoney(metrics.workingCapital, input.currency, true)}
                          </div>
                        </div>
                        <div className="py-2.5 border-y border-slate-100 dark:border-slate-800">
                          <div className="text-slate-500 dark:text-slate-400">Dana Darurat Kas</div>
                          <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                            {metrics.emergencyFundMonths !== null ? `${metrics.emergencyFundMonths.toFixed(1)} bln biaya` : '—'}
                          </div>
                        </div>
                        <div className="py-2.5 border-y border-slate-100 dark:border-slate-800">
                          <div className="text-slate-500 dark:text-slate-400">Kemampuan Cicilan</div>
                          <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                            {metrics.dscr !== null ? `${metrics.dscr.toFixed(2)}x laba` : 'Tanpa hutang'}
                          </div>
                        </div>
                        <div className="py-2.5 border-y border-slate-100 dark:border-slate-800">
                          <div className="text-slate-500 dark:text-slate-400">Omzet per Orang</div>
                          <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                            {metrics.revenuePerEmployee !== null ? formatMoney(metrics.revenuePerEmployee, input.currency, true) : '—'}
                          </div>
                        </div>
                      </div>

                      {metrics.cashConversionDays !== null && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Kecepatan Putaran Uang (stok mengendap + tagihan pelanggan − tempo supplier):
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                            <div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">Stok Mengendap</div>
                              <div className="font-mono tabular-nums text-slate-800 dark:text-slate-200 font-medium">
                                {metrics.dioDays !== null ? `${Math.round(metrics.dioDays)} hari` : '—'}
                              </div>
                            </div>
                            <div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">Tagihan Masuk</div>
                              <div className="font-mono tabular-nums text-slate-800 dark:text-slate-200 font-medium">
                                {metrics.dsoDays !== null ? `${Math.round(metrics.dsoDays)} hari` : '—'}
                              </div>
                            </div>
                            <div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">Tempo Supplier</div>
                              <div className="font-mono tabular-nums text-slate-800 dark:text-slate-200 font-medium">
                                {metrics.dpoDays !== null ? `${Math.round(metrics.dpoDays)} hari` : '—'}
                              </div>
                            </div>
                            <div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">Total Siklus Kas</div>
                              <div className={`font-mono tabular-nums font-semibold ${metrics.cashConversionDays <= 30 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                                {Math.round(metrics.cashConversionDays)} hari
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {checklist.map((item) => (
                          <div key={item.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                            <div className="space-y-0.5 min-w-0">
                              <div className="font-medium text-slate-800 dark:text-slate-200">
                                {item.label}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {item.category} · {item.note}
                              </div>
                            </div>
                            <span
                              className={`font-semibold whitespace-nowrap shrink-0 ${
                                item.passed
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-rose-700 dark:text-rose-400'
                              }`}
                            >
                              {item.statusText}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* TAB 3: HITUNG HARGA & PRODUK */}
            {analysisTab === 'products' && (
              <ProductMarginPanel
                products={products}
                computed={computedProducts}
                currency={input.currency}
                onChange={setProducts}
                onSyncToMain={handleSyncProductsToMain}
              />
            )}

            {/* TAB 4: TARGET UNTUNG & SIMULASI */}
            {analysisTab === 'whatif' && (
              <div className="space-y-6">
                {/* Everyday goal calculator first */}
                <TargetProfitCard
                  plan={targetPlan}
                  targetProfit={targetProfit}
                  includeDebt={targetIncludeDebt}
                  currency={input.currency}
                  onTargetChange={setTargetProfit}
                  onIncludeDebtChange={setTargetIncludeDebt}
                />

                {/* Interactive What-If Sliders */}
                <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Simulasi: Bagaimana Jika Harga atau Penjualan Berubah?
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Geser tuas di bawah untuk mencoba berbagai skenario tanpa mengubah data asli Anda.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setWhatIf(DEFAULT_WHAT_IF)}
                        disabled={!isScenarioActive}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset
                      </button>
                      {isScenarioActive && (
                        <button
                          type="button"
                          onClick={handleApplyScenarioToMain}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-500"
                        >
                          Pakai Angka Ini
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[
                      {
                        key: 'priceChangePct' as const,
                        label: 'Jika Harga Jual Naik / Turun',
                        min: -20,
                        max: 30,
                        hint: 'Contoh: +5% berarti harga naik tipis tanpa kurangi pembeli.',
                      },
                      {
                        key: 'volumeChangePct' as const,
                        label: 'Jika Jumlah Pembeli Naik / Turun',
                        min: -40,
                        max: 60,
                        hint: 'Dampak promo, musim ramai, atau hari sepi.',
                      },
                      {
                        key: 'variableCostChangePct' as const,
                        label: 'Jika Modal Barang Hemat / Naik',
                        min: -30,
                        max: 25,
                        hint: 'Geser ke kiri (minus) jika dapat bahan baku lebih murah.',
                      },
                      {
                        key: 'fixedCostChangePct' as const,
                        label: 'Jika Biaya Rutin Hemat / Naik',
                        min: -30,
                        max: 25,
                        hint: 'Geser ke kiri (minus) jika berhasil hemat listrik, sewa, atau admin.',
                      },
                    ].map((ctrl) => {
                      const val = whatIf[ctrl.key];
                      return (
                        <div key={ctrl.key} className="space-y-1.5">
                          <div className="flex items-baseline justify-between gap-2 text-xs">
                            <label htmlFor={`sim-${ctrl.key}`} className="font-medium text-slate-700 dark:text-slate-300">
                              {ctrl.label}
                            </label>
                            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                              {val > 0 ? `+${val}%` : `${val}%`}
                            </span>
                          </div>
                          <input
                            id={`sim-${ctrl.key}`}
                            type="range"
                            min={ctrl.min}
                            max={ctrl.max}
                            step={1}
                            value={val}
                            onChange={(e) =>
                              setWhatIf((prev) => ({
                                ...prev,
                                [ctrl.key]: Number(e.target.value),
                              }))
                            }
                            className="w-full accent-emerald-600 cursor-pointer"
                          />
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">{ctrl.hint}</p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Comparison Table */}
                  <div className="overflow-x-auto pt-2 border-t border-slate-100 dark:border-slate-800">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                          <th className="py-2 text-left font-medium">Hasil Perbandingan</th>
                          <th className="py-2 text-right font-medium">Saat Ini</th>
                          <th className="py-2 text-right font-medium">Hasil Simulasi</th>
                          <th className="py-2 text-right font-medium">Selisih</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono tabular-nums">
                        {[
                          {
                            label: 'Uang Masuk Bersih',
                            base: metrics.netRevenue,
                            next: scenarioMetrics.netRevenue,
                            isMoney: true,
                          },
                          {
                            label: 'Untung Usaha',
                            base: metrics.operatingProfit,
                            next: scenarioMetrics.operatingProfit,
                            isMoney: true,
                          },
                          {
                            label: 'Sisa Kas Bersih',
                            base: metrics.cashAfterDebt,
                            next: scenarioMetrics.cashAfterDebt,
                            isMoney: true,
                          },
                          {
                            label: 'Persentase Untung',
                            base: metrics.operatingMarginPct,
                            next: scenarioMetrics.operatingMarginPct,
                            isMoney: false,
                          },
                        ].map((row) => {
                          const delta = row.next - row.base;
                          const up = delta > 0.01;
                          const down = delta < -0.01;
                          return (
                            <tr key={row.label}>
                              <td className="py-2.5 font-sans font-medium text-slate-700 dark:text-slate-300">
                                {row.label}
                              </td>
                              <td className="py-2.5 text-right text-slate-600 dark:text-slate-400">
                                {row.isMoney
                                  ? formatMoney(row.base, input.currency, true)
                                  : formatPct(row.base)}
                              </td>
                              <td className="py-2.5 text-right font-semibold text-slate-900 dark:text-slate-100">
                                {row.isMoney
                                  ? formatMoney(row.next, input.currency, true)
                                  : formatPct(row.next)}
                              </td>
                              <td
                                className={`py-2.5 text-right font-semibold ${
                                  up
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : down
                                    ? 'text-rose-700 dark:text-rose-400'
                                    : 'text-slate-400'
                                }`}
                              >
                                <span className="inline-flex items-center justify-end gap-0.5">
                                  {up && <ArrowUpRight className="w-3 h-3" />}
                                  {down && <ArrowDownRight className="w-3 h-3" />}
                                  {row.isMoney
                                    ? `${delta > 0 ? '+' : ''}${formatMoney(delta, input.currency, true)}`
                                    : `${delta > 0 ? '+' : ''}${delta.toFixed(1)} pp`}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* 6-Month Cumulative Cash Projection */}
                  <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Akumulasi Kas 6 Bulan Ke Depan
                      </h3>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-sm bg-slate-300 dark:bg-slate-600" />
                          Saat ini
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" />
                          Simulasi
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-6 gap-2 items-end h-36 pt-4">
                      {projection.map((p) => {
                        const baseH = Math.max(4, (Math.abs(p.baselineCumulative) / maxAbsCumulative) * 100);
                        const scenH = Math.max(4, (Math.abs(p.scenarioCumulative) / maxAbsCumulative) * 100);
                        return (
                          <div key={p.month} className="flex flex-col items-center gap-1.5 h-full">
                            <div className="w-full flex-1 flex items-end justify-center gap-1">
                              <div
                                className={`w-3.5 rounded-t ${
                                  p.baselineCumulative >= 0
                                    ? 'bg-slate-300 dark:bg-slate-600'
                                    : 'bg-rose-300 dark:bg-rose-900'
                                }`}
                                style={{ height: `${baseH}%` }}
                                title={`Saat ini (${p.label}): ${formatMoney(p.baselineCumulative, input.currency)}`}
                              />
                              <div
                                className={`w-3.5 rounded-t ${
                                  p.scenarioCumulative >= 0
                                    ? 'bg-emerald-600'
                                    : 'bg-rose-500'
                                }`}
                                style={{ height: `${scenH}%` }}
                                title={`Simulasi (${p.label}): ${formatMoney(p.scenarioCumulative, input.currency)}`}
                              />
                            </div>
                            <div className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {p.label}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      <span>
                        Bulan 6 (Saat ini):{' '}
                        <strong className={projection[5].baselineCumulative >= 0 ? 'text-slate-900 dark:text-slate-100' : 'text-rose-700 dark:text-rose-400'}>
                          {formatMoney(projection[5].baselineCumulative, input.currency, true)}
                        </strong>
                      </span>
                      <span>
                        Bulan 6 (Simulasi):{' '}
                        <strong className={projection[5].scenarioCumulative >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                          {formatMoney(projection[5].scenarioCumulative, input.currency, true)}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Collapsible Sensitivity Matrix */}
                <SensitivityMatrixCard
                  priceSteps={sensitivity.priceSteps}
                  volumeSteps={sensitivity.volumeSteps}
                  rows={sensitivity.rows}
                  currency={input.currency}
                />
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
