import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Users,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import { DEFAULT_ACADEMY_SUBSCRIPTION_CONFIG } from '../data/academySeed';
import type {
  AcademyAccessMode,
  AcademyCourse,
  AcademyCourseLevel,
  AcademyInsight,
  AcademyLesson,
  AcademyLessonFormat,
  AcademySubscriptionConfig,
  AcademySubscriptionRecord,
} from '../types/trading';

interface AdminAcademyPanelProps {
  getIdToken: () => Promise<string>;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

function formatIdr(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val);
}

const EMPTY_COURSE_DRAFT = (): AcademyCourse => ({
  id: '',
  slug: '',
  title: '',
  subtitle: '',
  category: 'Strategi Pro',
  level: 'Menengah',
  instructorName: 'Raka Pratama',
  instructorRole: 'Head of Execution Desk',
  coverTone: 'emerald',
  isFeatured: false,
  isPublished: true,
  isPremium: true,
  sortOrder: 10,
  estimatedHours: 1.5,
  tags: ['Trading', 'Playbook'],
  lessons: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

export const AdminAcademyPanel: React.FC<AdminAcademyPanelProps> = ({
  getIdToken,
  onNotice,
  onError,
}) => {
  const [subTab, setSubTab] = useState<'courses' | 'insights' | 'subscription' | 'subscribers'>('courses');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [courses, setCourses] = useState<AcademyCourse[]>([]);
  const [insights, setInsights] = useState<AcademyInsight[]>([]);
  const [config, setConfig] = useState<AcademySubscriptionConfig>(DEFAULT_ACADEMY_SUBSCRIPTION_CONFIG);
  const [subscriptions, setSubscriptions] = useState<AcademySubscriptionRecord[]>([]);
  const [lastPublishedAt, setLastPublishedAt] = useState<string>('');
  const [nextPublishAt, setNextPublishAt] = useState<string>('');
  const [lastCoursePublishedAt, setLastCoursePublishedAt] = useState<string>('');
  const [nextCoursePublishAt, setNextCoursePublishAt] = useState<string>('');

  // Course Editor State
  const [editingCourse, setEditingCourse] = useState<AcademyCourse | null>(null);
  const [tagsInput, setTagsInput] = useState('');

  // Lesson Form inside Course Editor
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [newLessonFormat, setNewLessonFormat] = useState<AcademyLessonFormat>('video');
  const [newLessonMinutes, setNewLessonMinutes] = useState(10);
  const [newLessonVideoUrl, setNewLessonVideoUrl] = useState('');
  const [newLessonSummary, setNewLessonSummary] = useState('');
  const [newLessonMarkdown, setNewLessonMarkdown] = useState('');
  const [newLessonFree, setNewLessonFree] = useState(false);
  const [newQuizQ, setNewQuizQ] = useState('');
  const [newQuizOpts, setNewQuizOpts] = useState(['', '', '', '']);
  const [newQuizCorrect, setNewQuizCorrect] = useState(0);
  const [newQuizExp, setNewQuizExp] = useState('');

  // Benefits text
  const [benefitsText, setBenefitsText] = useState('');

  // AI Course Generator Modal State
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiCategory, setAiCategory] = useState('');
  const [aiLevel, setAiLevel] = useState<'' | AcademyCourseLevel>('');
  const [aiIsPremium, setAiIsPremium] = useState(false);

  // Manual Insight form
  const [insTitle, setInsTitle] = useState('');
  const [insCategory, setInsCategory] = useState('Price Action & Struktur');
  const [insFormat, setInsFormat] = useState<'artikel' | 'video' | 'playbook'>('playbook');
  const [insAuthor, setInsAuthor] = useState('Raka Pratama');
  const [insSummary, setInsSummary] = useState('');
  const [insBody, setInsBody] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/academy/admin/all', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as {
        courses?: AcademyCourse[];
        insights?: AcademyInsight[];
        subscriptionConfig?: AcademySubscriptionConfig;
        subscriptions?: AcademySubscriptionRecord[];
        lastPublishedAt?: string;
        nextPublishAt?: string;
        lastCoursePublishedAt?: string;
        nextCoursePublishAt?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Gagal memuat data Trader Academy.');
      setCourses(data.courses || []);
      setInsights(data.insights || []);
      if (data.subscriptionConfig) {
        setConfig(data.subscriptionConfig);
        setBenefitsText((data.subscriptionConfig.benefits || []).join('\n'));
      }
      setSubscriptions(data.subscriptions || []);
      setLastPublishedAt(data.lastPublishedAt || '');
      setNextPublishAt(data.nextPublishAt || '');
      setLastCoursePublishedAt(data.lastCoursePublishedAt || '');
      setNextCoursePublishAt(data.nextCoursePublishAt || '');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memuat data Academy.');
    } finally {
      setLoading(false);
    }
  }, [getIdToken, onError]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveCourse = async () => {
    if (!editingCourse || !editingCourse.title.trim()) {
      onError('Judul kursus wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      const token = await getIdToken();
      const payload: AcademyCourse = {
        ...editingCourse,
        tags: tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      };
      const res = await fetch('/api/academy/courses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan kursus.');
      onNotice('Kursus Trader Academy berhasil disimpan!');
      setEditingCourse(null);
      await loadAll();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan kursus.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCourse = async (id: string) => {
    setBusy(true);
    try {
      const token = await getIdToken();
      const res = await fetch(`/api/academy/courses/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Gagal menghapus kursus.');
      onNotice('Kursus berhasil dihapus.');
      await loadAll();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menghapus kursus.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddLessonToDraft = () => {
    if (!editingCourse || !newLessonTitle.trim()) {
      onError('Judul modul/pelajaran wajib diisi.');
      return;
    }
    const lesson: AcademyLesson = {
      id: `les_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: newLessonTitle.trim(),
      format: newLessonFormat,
      durationMinutes: Math.max(1, Number(newLessonMinutes) || 10),
      isFreePreview: newLessonFree,
      summary: newLessonSummary.trim() || newLessonTitle.trim(),
      videoUrl: newLessonVideoUrl.trim() || undefined,
      articleMarkdown: newLessonMarkdown.trim() || undefined,
      videoChapters:
        newLessonFormat === 'video'
          ? [
              {
                id: `ch_${Date.now()}`,
                timestampSec: 0,
                label: '00:00',
                headline: newLessonTitle.trim(),
                bulletPoints: [
                  newLessonSummary.trim() || 'Penjelasan inti strategi & manajemen risiko.',
                  'Terapkan checklist konfluensi sebelum membuka posisi.',
                ],
                chartCue: 'MASTERCLASS LESSON',
              },
            ]
          : undefined,
      quizQuestions:
        newLessonFormat === 'quiz' && newQuizQ.trim()
          ? [
              {
                id: `qq_${Date.now()}`,
                question: newQuizQ.trim(),
                options: newQuizOpts.map((o, i) => o.trim() || `Opsi ${i + 1}`),
                correctIndex: newQuizCorrect,
                explanation: newQuizExp.trim() || 'Periksa kembali prinsip risiko dan struktur harga.',
              },
            ]
          : undefined,
    };

    setEditingCourse({
      ...editingCourse,
      lessons: [...editingCourse.lessons, lesson],
    });
    setNewLessonTitle('');
    setNewLessonVideoUrl('');
    setNewLessonSummary('');
    setNewLessonMarkdown('');
    setNewQuizQ('');
    setNewQuizOpts(['', '', '', '']);
    setNewQuizExp('');
  };

  const handlePublishNow = async () => {
    setBusy(true);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/academy/admin/publish-now', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as { insight?: AcademyInsight; error?: string };
      if (!res.ok) throw new Error(json.error || 'Gagal menerbitkan materi.');
      onNotice(`Edisi baru diterbitkan: "${json.insight?.title || 'Briefing Baru'}"`);
      await loadAll();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menerbitkan materi.');
    } finally {
      setBusy(false);
    }
  };

  const handlePublishCourseNow = async (opts?: {
    topic?: string;
    category?: string;
    level?: AcademyCourseLevel;
    isPremium?: boolean;
  }) => {
    setBusy(true);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/academy/admin/publish-course-now', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          topic: opts?.topic?.trim() || undefined,
          category: opts?.category || undefined,
          level: opts?.level || undefined,
          isPremium: typeof opts?.isPremium === 'boolean' ? opts.isPremium : undefined,
        }),
      });
      const json = (await res.json()) as { course?: AcademyCourse; error?: string };
      if (!res.ok) throw new Error(json.error || 'Gagal menggenerate kursus baru.');
      onNotice(`Kursus AI berhasil dibuat: "${json.course?.title || 'Kelas Baru'}" (${json.course?.lessons?.length || 0} modul)`);
      setAiTopic('');
      setAiModalOpen(false);
      await loadAll();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menggenerate kursus baru.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateManualInsight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!insTitle.trim() || !insBody.trim()) {
      onError('Judul dan isi insight wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/academy/insights', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: insTitle.trim(),
          category: insCategory,
          format: insFormat,
          authorName: insAuthor.trim() || 'Tim Riset Institusi',
          authorRole: 'Editorial Research Desk',
          summary: insSummary.trim() || insBody.trim().slice(0, 140),
          bodyMarkdown: insBody.trim(),
        }),
      });
      if (!res.ok) throw new Error('Gagal menambahkan insight.');
      onNotice('Insight baru berhasil dipublikasikan ke Academy!');
      setInsTitle('');
      setInsSummary('');
      setInsBody('');
      await loadAll();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan insight.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteInsight = async (id: string) => {
    setBusy(true);
    try {
      const token = await getIdToken();
      await fetch(`/api/academy/insights/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      onNotice('Insight dihapus.');
      await loadAll();
    } catch {
      onError('Gagal menghapus insight.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveConfig = async () => {
    setBusy(true);
    try {
      const token = await getIdToken();
      const payload: AcademySubscriptionConfig = {
        ...config,
        benefits: benefitsText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
      };
      const res = await fetch('/api/academy/subscription-config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan konfigurasi langganan Academy.');
      onNotice('Pengaturan langganan & jadwal publikasi Trader Academy berhasil disimpan!');
      await loadAll();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubStatus = async (id: string, status: AcademySubscriptionRecord['status']) => {
    setBusy(true);
    try {
      const token = await getIdToken();
      const res = await fetch(`/api/academy/admin/subscriptions/${encodeURIComponent(id)}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Gagal memperbarui status langganan.');
      onNotice(`Status langganan Academy diperbarui menjadi: ${status.toUpperCase()}`);
      await loadAll();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memperbarui status.');
    } finally {
      setBusy(false);
    }
  };

  const pendingSubCount = subscriptions.filter((s) => s.status === 'pending').length;

  return (
    <div className="space-y-5">
      {/* Header KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Total Kursus</div>
          <div className="text-2xl font-bold font-mono mt-1">{courses.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Insight Desk</div>
          <div className="text-2xl font-bold font-mono mt-1">{insights.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Mode Akses</div>
          <div className="text-lg font-bold font-mono uppercase text-emerald-600 mt-1">
            {config.accessMode}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Langganan Pending</div>
          <div className="text-2xl font-bold font-mono text-amber-600 mt-1">{pendingSubCount}</div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {(
          [
            { id: 'courses', label: 'Kurikulum & Kursus', icon: BookOpen },
            { id: 'insights', label: 'Jadwal Editorial & Rilis Kursus', icon: Clock },
            { id: 'subscription', label: 'Harga & Metode Langganan', icon: CreditCard },
            { id: 'subscribers', label: `Member Academy (${pendingSubCount} Pending)`, icon: Users },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                subTab === t.id
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="ml-auto px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Segarkan
        </button>
      </div>

      {/* COURSES MANAGER */}
      {subTab === 'courses' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Kelola Kursus, Video, Artikel &amp; Kuis</h3>
              <p className="text-xs text-slate-500">Buat kursus manual atau generate kursus multi-modul lengkap secara otomatis dengan AI.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setAiModalOpen(true)}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                Generate Course AI
              </button>
              <button
                type="button"
                onClick={() => {
                  const draft = EMPTY_COURSE_DRAFT();
                  setEditingCourse(draft);
                  setTagsInput('Trading, Playbook');
                }}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Buat Kursus Baru
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {courses.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-emerald-600 font-semibold">{c.level} · {c.category}</span>
                    <span className={c.isPremium ? 'text-amber-600 font-semibold' : 'text-slate-500'}>
                      {c.isPremium ? 'PREMIUM' : 'GRATIS'} · {c.isPublished ? 'TERBIT' : 'DRAFT'}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1">{c.title}</h4>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {c.lessons.length} modul · Instruktur: {c.instructorName}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCourse(JSON.parse(JSON.stringify(c)) as AcademyCourse);
                      setTagsInput((c.tags || []).join(', '));
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Edit Kursus & Modul
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteCourse(c.id)}
                    className="px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* INSIGHTS & 3-HOUR SCHEDULER */}
      {subTab === 'insights' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-950/30 p-4 space-y-3">
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Penerbitan Rutin Editorial Desk
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Sistem akan menerbitkan artikel, video briefing, atau playbook baru secara berkala dengan atribusi analis manusia.
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={config.autoPublishEnabled}
                    onChange={(e) => setConfig({ ...config, autoPublishEnabled: e.target.checked })}
                  />
                  <span>Aktifkan Auto-Terbit</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">Tiap</span>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={config.autoPublishIntervalHours}
                    onChange={(e) =>
                      setConfig({ ...config, autoPublishIntervalHours: Number(e.target.value) || 3 })
                    }
                    className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                  />
                  <span className="text-slate-500">jam</span>
                </div>
              </div>
              <div className="text-[11px] font-mono text-slate-500 space-y-0.5">
                <div>Terbit terakhir: {lastPublishedAt ? new Date(lastPublishedAt).toLocaleString('id-ID') : '-'}</div>
                <div>Jadwal berikutnya: {nextPublishAt ? new Date(nextPublishAt).toLocaleString('id-ID') : '-'}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveConfig()}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer"
                >
                  Simpan Jadwal
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handlePublishNow()}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  Terbitkan Materi Baru Sekarang
                </button>
              </div>
            </div>

            {/* 5-Hour Full Course Auto-Publisher Card */}
            <div className="rounded-xl border border-indigo-500/30 bg-indigo-50/50 dark:bg-indigo-950/30 p-4 space-y-3">
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Penerbitan Kursus Lengkap Berkala (Tiap 5 Jam)
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Menyusun 1 kursus multi-modul lengkap (artikel lapangan, panduan praktik, chapter video, dan kuis) dengan gaya penulisan & atribusi instruktur manusia.
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={config.autoCourseEnabled !== false}
                    onChange={(e) => setConfig({ ...config, autoCourseEnabled: e.target.checked })}
                  />
                  <span>Aktifkan Rilis Kursus</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">Tiap</span>
                  <input
                    type="number"
                    min={1}
                    max={72}
                    value={config.autoCourseIntervalHours ?? 5}
                    onChange={(e) =>
                      setConfig({ ...config, autoCourseIntervalHours: Number(e.target.value) || 5 })
                    }
                    className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                  />
                  <span className="text-slate-500">jam</span>
                </div>
              </div>
              <div className="text-[11px] font-mono text-slate-500 space-y-0.5">
                <div>Kursus terakhir: {lastCoursePublishedAt ? new Date(lastCoursePublishedAt).toLocaleString('id-ID') : '-'}</div>
                <div>Jadwal berikutnya: {nextCoursePublishAt ? new Date(nextCoursePublishAt).toLocaleString('id-ID') : '-'}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveConfig()}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer"
                >
                  Simpan Jadwal Kursus
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handlePublishCourseNow()}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  Generate Course AI Sekarang
                </button>
              </div>
            </div>

            <form
              onSubmit={(e) => void handleCreateManualInsight(e)}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <div className="text-sm font-bold">Tulis Insight Manual</div>
              <input
                type="text"
                value={insTitle}
                onChange={(e) => setInsTitle(e.target.value)}
                placeholder="Judul insight / playbook..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={insFormat}
                  onChange={(e) => setInsFormat(e.target.value as 'artikel' | 'video' | 'playbook')}
                  className="px-2 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="playbook">Playbook</option>
                  <option value="artikel">Artikel</option>
                  <option value="video">Video</option>
                </select>
                <input
                  type="text"
                  value={insCategory}
                  onChange={(e) => setInsCategory(e.target.value)}
                  placeholder="Kategori"
                  className="px-2 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={insAuthor}
                  onChange={(e) => setInsAuthor(e.target.value)}
                  placeholder="Penulis"
                  className="px-2 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <input
                type="text"
                value={insSummary}
                onChange={(e) => setInsSummary(e.target.value)}
                placeholder="Ringkasan singkat..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <textarea
                rows={4}
                value={insBody}
                onChange={(e) => setInsBody(e.target.value)}
                placeholder="Isi artikel (mendukung markdown ### heading, **bold**, - list)..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                Publikasikan Insight
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-2.5">
            {insights.map((ins) => (
              <div
                key={ins.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex items-start justify-between gap-3"
              >
                <div>
                  <div className="text-[10px] font-mono text-emerald-600 uppercase font-semibold">
                    {ins.format} · {ins.category} · {ins.authorName}
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {ins.title}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {new Date(ins.publishedAt).toLocaleString('id-ID')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteInsight(ins.id)}
                  className="p-1.5 rounded border border-rose-200 dark:border-rose-800 text-rose-600 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SEPARATE ACADEMY SUBSCRIPTION PRICING & ACCESS CONTROL */}
      {subTab === 'subscription' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold">Konfigurasi Langganan Academy (Terpisah dari Pro)</h3>
              <p className="text-xs text-slate-500">
                Atur apakah Academy gratis, hybrid preview, atau berlangganan penuh beserta harga Bulanan/Tahunan/Lifetime.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSaveConfig()}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Simpan Konfigurasi
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold block mb-1">Mode Akses Academy</label>
              <select
                value={config.accessMode}
                onChange={(e) => setConfig({ ...config, accessMode: e.target.value as AcademyAccessMode })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="free">Gratis Semua (Free)</option>
                <option value="hybrid">Hybrid (Preview Gratis + Member)</option>
                <option value="subscription">Wajib Langganan Penuh</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Jumlah Modul Preview Gratis</label>
              <input
                type="number"
                min={0}
                max={10}
                value={config.freePreviewLessons}
                onChange={(e) =>
                  setConfig({ ...config, freePreviewLessons: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Label Promo Badge</label>
              <input
                type="text"
                value={config.promoBadge}
                onChange={(e) => setConfig({ ...config, promoBadge: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold block mb-1">Headline Academy</label>
              <input
                type="text"
                value={config.headline}
                onChange={(e) => setConfig({ ...config, headline: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Sub-Headline Academy</label>
              <input
                type="text"
                value={config.subtitle}
                onChange={(e) => setConfig({ ...config, subtitle: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {config.plans.map((plan, idx) => (
              <div
                key={plan.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-2.5"
              >
                <div className="text-xs font-mono font-bold uppercase text-emerald-600">
                  Paket {plan.id}
                </div>
                <input
                  type="text"
                  value={plan.name}
                  onChange={(e) => {
                    const nextPlans = [...config.plans];
                    nextPlans[idx] = { ...plan, name: e.target.value };
                    setConfig({ ...config, plans: nextPlans });
                  }}
                  placeholder="Nama Paket"
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-500">Harga IDR</label>
                    <input
                      type="number"
                      value={plan.priceIdr}
                      onChange={(e) => {
                        const nextPlans = [...config.plans];
                        nextPlans[idx] = { ...plan, priceIdr: Number(e.target.value) || 0 };
                        setConfig({ ...config, plans: nextPlans });
                      }}
                      className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500">Durasi (hari)</label>
                    <input
                      type="number"
                      value={plan.durationDays}
                      onChange={(e) => {
                        const nextPlans = [...config.plans];
                        nextPlans[idx] = { ...plan, durationDays: Number(e.target.value) || 30 };
                        setConfig({ ...config, plans: nextPlans });
                      }}
                      className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  value={plan.badge || ''}
                  onChange={(e) => {
                    const nextPlans = [...config.plans];
                    nextPlans[idx] = { ...plan, badge: e.target.value };
                    setConfig({ ...config, plans: nextPlans });
                  }}
                  placeholder="Badge (opsional: HEMAT 45%)"
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <textarea
                  rows={2}
                  value={plan.description}
                  onChange={(e) => {
                    const nextPlans = [...config.plans];
                    nextPlans[idx] = { ...plan, description: e.target.value };
                    setConfig({ ...config, plans: nextPlans });
                  }}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">
              Daftar Benefit Academy (1 baris = 1 benefit)
            </label>
            <textarea
              rows={5}
              value={benefitsText}
              onChange={(e) => setBenefitsText(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
        </div>
      )}

      {/* SUBSCRIBERS APPROVAL TABLE */}
      {subTab === 'subscribers' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 overflow-x-auto">
          {subscriptions.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Belum ada pengajuan langganan Trader Academy.
            </div>
          ) : (
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3">User</th>
                  <th className="py-2 px-3">Paket / Nominal</th>
                  <th className="py-2 px-3">Metode</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 pl-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {subscriptions.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold">{s.userDisplayName}</div>
                      <div className="text-[11px] text-slate-500">{s.userEmail}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      <div>{s.planName}</div>
                      <div className="text-emerald-600 font-bold">{formatIdr(s.amountIdr)}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div>{s.paymentMethodName}</div>
                      <div className="text-[11px] text-slate-500">Pengirim: {s.senderName}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold uppercase">
                      <span
                        className={
                          s.status === 'active'
                            ? 'text-emerald-600'
                            : s.status === 'pending'
                            ? 'text-amber-600'
                            : 'text-rose-600'
                        }
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <div className="inline-flex gap-1.5">
                        {s.status !== 'active' && (
                          <button
                            type="button"
                            onClick={() => void handleSubStatus(s.id, 'active')}
                            className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Aktifkan
                          </button>
                        )}
                        {s.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => void handleSubStatus(s.id, 'rejected')}
                            className="px-2.5 py-1 rounded border border-rose-300 text-rose-600 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3 h-3" /> Tolak
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* COURSE EDITOR MODAL */}
      {editingCourse && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold">
                {editingCourse.id ? 'Edit Kursus Academy' : 'Buat Kursus Academy Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCourse(null)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold block mb-1">Judul Kursus</label>
                  <input
                    type="text"
                    value={editingCourse.title}
                    onChange={(e) => setEditingCourse({ ...editingCourse, title: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">Kategori</label>
                  <input
                    type="text"
                    value={editingCourse.category}
                    onChange={(e) => setEditingCourse({ ...editingCourse, category: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold block mb-1">Deskripsi / Subtitle</label>
                <textarea
                  rows={2}
                  value={editingCourse.subtitle}
                  onChange={(e) => setEditingCourse({ ...editingCourse, subtitle: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs font-semibold block mb-1">Level</label>
                  <select
                    value={editingCourse.level}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, level: e.target.value as AcademyCourseLevel })
                    }
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="Pemula">Pemula</option>
                    <option value="Menengah">Menengah</option>
                    <option value="Mahir">Mahir</option>
                    <option value="Institusional">Institusional</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">Instruktur</label>
                  <input
                    type="text"
                    value={editingCourse.instructorName}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, instructorName: e.target.value })
                    }
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">Peran</label>
                  <input
                    type="text"
                    value={editingCourse.instructorRole}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, instructorRole: e.target.value })
                    }
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">Tags (koma)</label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editingCourse.isPublished}
                    onChange={(e) => setEditingCourse({ ...editingCourse, isPublished: e.target.checked })}
                  />
                  <span>Tampilkan ke Publik</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editingCourse.isPremium}
                    onChange={(e) => setEditingCourse({ ...editingCourse, isPremium: e.target.checked })}
                  />
                  <span>Kursus Khusus Member Academy</span>
                </label>
              </div>

              {/* Existing Lessons List */}
              <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-4">
                <div className="text-xs font-bold">Modul di Kursus Ini ({editingCourse.lessons.length})</div>
                {editingCourse.lessons.map((les, idx) => (
                  <div
                    key={les.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs"
                  >
                    <div>
                      <span className="font-mono uppercase text-[10px] text-emerald-600 font-bold mr-2">
                        {les.format}
                      </span>
                      <span className="font-semibold">{les.title}</span>
                      <span className="text-slate-400 ml-2">({les.durationMinutes} mnt)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingCourse({
                          ...editingCourse,
                          lessons: editingCourse.lessons.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Add Lesson Form */}
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 space-y-3">
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5 text-emerald-500" /> Tambah Modul (Video / Artikel / Kuis)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={newLessonTitle}
                    onChange={(e) => setNewLessonTitle(e.target.value)}
                    placeholder="Judul modul..."
                    className="sm:col-span-2 px-3 py-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <select
                    value={newLessonFormat}
                    onChange={(e) => setNewLessonFormat(e.target.value as AcademyLessonFormat)}
                    className="px-2 py-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="video">Video</option>
                    <option value="article">Artikel</option>
                    <option value="quiz">Kuis</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={newLessonMinutes}
                    onChange={(e) => setNewLessonMinutes(Number(e.target.value) || 10)}
                    placeholder="Durasi (mnt)"
                    className="px-2 py-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <input
                  type="text"
                  value={newLessonSummary}
                  onChange={(e) => setNewLessonSummary(e.target.value)}
                  placeholder="Ringkasan singkat modul..."
                  className="w-full px-3 py-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                {newLessonFormat === 'video' && (
                  <input
                    type="text"
                    value={newLessonVideoUrl}
                    onChange={(e) => setNewLessonVideoUrl(e.target.value)}
                    placeholder="URL YouTube (opsional — kosongkan untuk memakai Interactive Video Deck)"
                    className="w-full px-3 py-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                )}
                {newLessonFormat === 'article' && (
                  <textarea
                    rows={3}
                    value={newLessonMarkdown}
                    onChange={(e) => setNewLessonMarkdown(e.target.value)}
                    placeholder="Isi artikel markdown..."
                    className="w-full px-3 py-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                )}
                {newLessonFormat === 'quiz' && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={newQuizQ}
                      onChange={(e) => setNewQuizQ(e.target.value)}
                      placeholder="Pertanyaan kuis..."
                      className="w-full px-3 py-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      {newQuizOpts.map((opt, i) => (
                        <input
                          key={i}
                          type="text"
                          value={opt}
                          onChange={(e) => {
                            const next = [...newQuizOpts];
                            next[i] = e.target.value;
                            setNewQuizOpts(next);
                          }}
                          placeholder={`Opsi ${String.fromCharCode(65 + i)}`}
                          className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={newQuizCorrect}
                        onChange={(e) => setNewQuizCorrect(Number(e.target.value))}
                        className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value={0}>Jawaban Benar: A</option>
                        <option value={1}>Jawaban Benar: B</option>
                        <option value={2}>Jawaban Benar: C</option>
                        <option value={3}>Jawaban Benar: D</option>
                      </select>
                      <input
                        type="text"
                        value={newQuizExp}
                        onChange={(e) => setNewQuizExp(e.target.value)}
                        placeholder="Penjelasan jawaban..."
                        className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={newLessonFree}
                      onChange={(e) => setNewLessonFree(e.target.checked)}
                    />
                    <span>Jadikan Modul Preview Gratis</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleAddLessonToDraft}
                    className="px-3 py-1.5 rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                  >
                    + Tambahkan Modul
                  </button>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCourse(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveCourse()}
                className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Simpan Kursus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN-ONLY AI COURSE GENERATOR MODAL */}
      {aiModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Generate Course Otomatis dengan AI
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Menyusun kursus multi-modul lengkap (artikel, playbook, video chapter &amp; kuis) secara otomatis.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setAiModalOpen(false)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handlePublishCourseNow({
                  topic: aiTopic,
                  category: aiCategory || undefined,
                  level: aiLevel || undefined,
                  isPremium: aiIsPremium,
                });
              }}
              className="p-5 space-y-4"
            >
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Topik / Tema Kursus (Opsional)
                </label>
                <input
                  type="text"
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  disabled={busy}
                  placeholder="Kosongkan untuk topik otomatis, atau ketik topik khusus..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Kategori
                  </label>
                  <select
                    value={aiCategory}
                    onChange={(e) => setAiCategory(e.target.value)}
                    disabled={busy}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="">Otomatis (Pilih AI)</option>
                    <option value="Price Action & Struktur">Price Action &amp; Struktur</option>
                    <option value="Manajemen Risiko">Manajemen Risiko</option>
                    <option value="Quant & Algoritmik">Quant &amp; Algoritmik</option>
                    <option value="Makro & Derivatif">Makro &amp; Derivatif</option>
                    <option value="Strategi Pro">Strategi Pro</option>
                    <option value="Crypto & Spot">Crypto &amp; Spot</option>
                    <option value="Saham & Indeks">Saham &amp; Indeks</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Level Kesulitan
                  </label>
                  <select
                    value={aiLevel}
                    onChange={(e) => setAiLevel(e.target.value as '' | AcademyCourseLevel)}
                    disabled={busy}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="">Otomatis (Pilih AI)</option>
                    <option value="Pemula">Pemula</option>
                    <option value="Menengah">Menengah</option>
                    <option value="Mahir">Mahir</option>
                    <option value="Institusional">Institusional</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiIsPremium}
                  disabled={busy}
                  onChange={(e) => setAiIsPremium(e.target.checked)}
                />
                <span>Tandai sebagai Kursus Premium (Khusus Member Academy)</span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setAiModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {busy ? 'Menyusun Kursus AI…' : 'Generate Course Sekarang'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
