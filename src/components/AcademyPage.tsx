import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  GraduationCap,
  HelpCircle,
  Layers,
  Loader2,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Trophy,
  Unlock,
  Video,
  X,
} from 'lucide-react';
import {
  DEFAULT_ACADEMY_SUBSCRIPTION_CONFIG,
  INITIAL_ACADEMY_COURSES,
  INITIAL_ACADEMY_INSIGHTS,
} from '../data/academySeed';
import type {
  AcademyCourse,
  AcademyInsight,
  AcademyLesson,
  AcademyPlanId,
  AcademyQuizQuestion,
  AcademyStateResponse,
  AcademySubscriptionConfig,
  AcademySubscriptionRecord,
  AcademyVideoChapter,
  PaymentMethodConfig,
} from '../types/trading';
import { ScrollableSubMenu } from './ScrollableSubMenu';

interface AcademyPageProps {
  user: User | null;
  isAdmin?: boolean;
  userDisplayName?: string;
  activePaymentMethods: PaymentMethodConfig[];
  onRequireSignIn: () => void;
  onNavigatePage: (page: NonNullable<AcademyLesson['targetPage']>) => void;
}

const PROGRESS_STORAGE_KEY = 'bullscope_academy_progress_v1';
const CACHE_STORAGE_KEY = 'bullscope_academy_state_cache_v1';

interface LocalAcademyProgress {
  completedLessonIds: string[];
  quizScores: Record<string, number>;
  savedInsightIds: string[];
}

function loadProgress(): LocalAcademyProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<LocalAcademyProgress>;
      return {
        completedLessonIds: Array.isArray(p.completedLessonIds) ? p.completedLessonIds : [],
        quizScores: p.quizScores && typeof p.quizScores === 'object' ? p.quizScores : {},
        savedInsightIds: Array.isArray(p.savedInsightIds) ? p.savedInsightIds : [],
      };
    }
  } catch {
    // ignore
  }
  return { completedLessonIds: [], quizScores: {}, savedInsightIds: [] };
}

function saveProgress(p: LocalAcademyProgress) {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore
  }
}

function formatIdr(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val);
}

function formatCountdown(targetIso: string): string {
  const diffMs = Math.max(0, new Date(targetIso).getTime() - Date.now());
  const totalSec = Math.floor(diffMs / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatRelativeTime(iso: string): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return 'Baru saja';
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const h = Math.floor(diffMin / 60);
  if (h < 24) return `${h} jam lalu`;
  const d = Math.floor(h / 24);
  return `${d} hari lalu`;
}

function extractYouTubeEmbedUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const match = trimmed.match(
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
  );
  if (match && match[1]) {
    return `https://www.youtube.com/embed/${match[1]}?rel=0`;
  }
  return null;
}

const COVER_TONE_CLASSES: Record<AcademyCourse['coverTone'], string> = {
  emerald: 'from-emerald-600/20 via-teal-500/10 to-transparent border-emerald-500/25',
  indigo: 'from-indigo-600/20 via-blue-500/10 to-transparent border-indigo-500/25',
  amber: 'from-amber-500/20 via-orange-500/10 to-transparent border-amber-500/25',
  rose: 'from-rose-500/20 via-pink-500/10 to-transparent border-rose-500/25',
  cyan: 'from-cyan-500/20 via-sky-500/10 to-transparent border-cyan-500/25',
  slate: 'from-slate-500/20 via-slate-400/10 to-transparent border-slate-500/25',
};

const TARGET_PAGE_LABELS: Record<NonNullable<AcademyLesson['targetPage']>, string> = {
  dashboard: 'Pemindai 50 Aset',
  demo: 'Trading Demo',
  intel: 'CoinGlass Terminal',
  airdrops: 'Airdrop & Event',
  bot: 'Bot Trading',
  quant: 'Quant Lab',
  agents: 'Hyperion Console',
  coder: 'Terminal Koding',
  spreadsheet: 'Spreadsheet DCF',
  financials: 'Laporan & Makro',
  news: 'Berita Pasar',
  community: 'Komunitas Floor',
};

/** Safe structured markdown renderer (no raw HTML injection) */
const AcademyMarkdownView: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.split('\n');
  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
      {lines.map((raw, idx) => {
        const line = raw.trim();
        if (!line) return <div key={idx} className="h-1" />;
        if (line.startsWith('### ')) {
          return (
            <h4 key={idx} className="text-base font-bold text-slate-900 dark:text-slate-100 pt-2">
              {line.slice(4)}
            </h4>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h3 key={idx} className="text-lg font-bold text-slate-900 dark:text-slate-100 pt-3">
              {line.slice(3)}
            </h3>
          );
        }
        if (line.startsWith('> ')) {
          return (
            <blockquote
              key={idx}
              className="border-l-4 border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30 rounded-r-lg px-4 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200"
            >
              {renderInlineBoldCode(line.slice(2))}
            </blockquote>
          );
        }
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span>{renderInlineBoldCode(line.slice(2))}</span>
            </div>
          );
        }
        const numMatch = line.match(/^(\d+)\.\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span className="w-5 h-5 rounded-md bg-slate-200 dark:bg-slate-800 text-[11px] font-bold font-mono flex items-center justify-center shrink-0 mt-0.5 text-slate-800 dark:text-slate-200">
                {numMatch[1]}
              </span>
              <span>{renderInlineBoldCode(numMatch[2])}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineBoldCode(line)}</p>;
      })}
    </div>
  );
};

function renderInlineBoldCode(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-slate-900 dark:text-slate-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={i}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[12px] text-emerald-700 dark:text-emerald-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

/** Interactive Video Masterclass Player (YouTube embed OR interactive animated chapter deck) */
const InteractiveVideoLessonPlayer: React.FC<{
  title: string;
  videoUrl?: string;
  chapters?: AcademyVideoChapter[];
  onComplete?: () => void;
}> = ({ title, videoUrl, chapters, onComplete }) => {
  const ytEmbed = extractYouTubeEmbedUrl(videoUrl);
  const safeChapters: AcademyVideoChapter[] =
    chapters && chapters.length > 0
      ? chapters
      : [
          {
            id: 'default_ch',
            timestampSec: 0,
            label: '00:00',
            headline: title,
            bulletPoints: [
              'Pelajari kerangka kerja eksekusi institusional secara bertahap.',
              'Terapkan disiplin ukuran posisi dan validasi multi-timeframe sebelum entry.',
            ],
            chartCue: 'MASTERCLASS MODULE',
          },
        ];

  const [chapterIdx, setChapterIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [speed, setSpeed] = useState<number>(1);

  useEffect(() => {
    setChapterIdx(0);
    setProgressPct(0);
    setIsPlaying(false);
  }, [title]);

  useEffect(() => {
    if (!isPlaying || ytEmbed) return;
    const stepMs = 150;
    const timer = window.setInterval(() => {
      setProgressPct((prev) => {
        const next = prev + 1.8 * speed;
        if (next >= 100) {
          if (chapterIdx < safeChapters.length - 1) {
            setChapterIdx((i) => i + 1);
            return 0;
          }
          setIsPlaying(false);
          if (onComplete) onComplete();
          return 100;
        }
        return next;
      });
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed, chapterIdx, safeChapters.length, ytEmbed, onComplete]);

  if (ytEmbed) {
    return (
      <div className="space-y-3">
        <div className="aspect-video w-full rounded-xl overflow-hidden border border-slate-800 bg-black shadow-lg">
          <iframe
            src={ytEmbed}
            title={title}
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
            <Video className="w-3.5 h-3.5" /> Video Masterclass Siap Ditonton
          </span>
          {videoUrl && (
            <a
              href={videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 font-medium underline"
            >
              Buka di YouTube <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
        {chapters && chapters.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {chapters.map((ch, idx) => (
              <div
                key={ch.id || idx}
                className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60"
              >
                <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                  {ch.label}
                </div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {ch.headline}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const active = safeChapters[Math.min(chapterIdx, safeChapters.length - 1)];

  return (
    <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950 text-slate-100 shadow-lg">
      {/* Visual Stage */}
      <div className="relative p-5 sm:p-8 min-h-[250px] flex flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-950 to-emerald-950/60">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-emerald-400">
            <Video className="w-3.5 h-3.5" />
            BAB {chapterIdx + 1}/{safeChapters.length} · {active.label}
          </span>
          {active.chartCue && (
            <span className="text-[10px] font-mono tracking-wide px-2 py-0.5 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
              {active.chartCue}
            </span>
          )}
        </div>

        <div className="my-5 space-y-4">
          <h4 className="text-lg sm:text-xl font-bold text-white leading-snug">
            {active.headline}
          </h4>
          <ul className="space-y-2.5">
            {active.bulletPoints.map((bp, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm text-slate-200 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{bp}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Controls */}
        <div className="space-y-2.5 pt-2">
          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-150"
              style={{ width: `${Math.min(100, progressPct)}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (progressPct >= 100 && chapterIdx === safeChapters.length - 1) {
                    setChapterIdx(0);
                    setProgressPct(0);
                  }
                  setIsPlaying((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isPlaying ? 'Jeda' : 'Putar Masterclass'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setChapterIdx(0);
                  setProgressPct(0);
                  setIsPlaying(false);
                }}
                className="p-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 cursor-pointer"
                title="Ulang dari awal"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-mono">
              {[1, 1.25, 1.5, 2].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    speed === s
                      ? 'bg-emerald-600 text-white font-semibold'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Chapter Selector Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-800 border-t border-slate-800">
        {safeChapters.map((ch, idx) => (
          <button
            key={ch.id || idx}
            type="button"
            onClick={() => {
              setChapterIdx(idx);
              setProgressPct(0);
              setIsPlaying(true);
            }}
            className={`text-left p-3 transition-colors cursor-pointer ${
              idx === chapterIdx ? 'bg-emerald-950/50 text-white' : 'hover:bg-slate-900 text-slate-400'
            }`}
          >
            <div className="text-[10px] font-mono text-emerald-400 font-semibold">{ch.label}</div>
            <div className="text-xs font-medium line-clamp-1 mt-0.5">{ch.headline}</div>
          </button>
        ))}
      </div>
    </div>
  );
};

/** Interactive Multiple-Choice Quiz Component */
const InteractiveQuizBlock: React.FC<{
  quizKey: string;
  questions: AcademyQuizQuestion[];
  previousScore?: number;
  onFinished: (scorePct: number) => void;
}> = ({ quizKey, questions, previousScore, onFinished }) => {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setAnswers({});
    setSubmitted(false);
  }, [quizKey]);

  const correctCount = questions.reduce(
    (acc, q) => (answers[q.id] === q.correctIndex ? acc + 1 : acc),
    0,
  );
  const scorePct = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;

  return (
    <div className="space-y-4">
      {previousScore !== undefined && !submitted && (
        <div className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300">
          <Trophy className="w-4 h-4 shrink-0" />
          <span>Skor terbaik Anda sebelumnya: <strong>{previousScore}%</strong></span>
        </div>
      )}

      {questions.map((q, qi) => {
        const picked = answers[q.id];
        return (
          <div
            key={q.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 p-4 space-y-3"
          >
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {qi + 1}. {q.question}
            </div>
            <div className="space-y-2">
              {q.options.map((opt, oi) => {
                const isSelected = picked === oi;
                const isRight = oi === q.correctIndex;
                let cls =
                  'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-emerald-500';
                if (submitted) {
                  if (isRight) {
                    cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 font-semibold';
                  } else if (isSelected && !isRight) {
                    cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200';
                  }
                } else if (isSelected) {
                  cls = 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100 font-semibold';
                }
                return (
                  <button
                    key={oi}
                    type="button"
                    disabled={submitted}
                    onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                    className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm transition-colors cursor-pointer ${cls}`}
                  >
                    <span className="font-mono font-bold mr-2">{String.fromCharCode(65 + oi)}.</span>
                    {opt}
                  </button>
                );
              })}
            </div>
            {submitted && (
              <div className="text-xs px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                <strong className={picked === q.correctIndex ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                  {picked === q.correctIndex ? 'Benar!' : 'Kurang tepat.'}
                </strong>{' '}
                {q.explanation}
              </div>
            )}
          </div>
        );
      })}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {!submitted ? (
          <button
            type="button"
            disabled={Object.keys(answers).length < questions.length}
            onClick={() => {
              setSubmitted(true);
              onFinished(scorePct);
            }}
            className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
          >
            Kirim Jawaban & Lihat Nilai
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`text-sm font-bold font-mono ${
                scorePct >= 70 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              Nilai Anda: {scorePct}% ({correctCount}/{questions.length} benar) {scorePct >= 70 ? '· LULUS ✓' : '· Coba Lagi'}
            </span>
            <button
              type="button"
              onClick={() => {
                setAnswers({});
                setSubmitted(false);
              }}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Ulang Kuis
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const AcademyPage: React.FC<AcademyPageProps> = ({
  user,
  isAdmin = false,
  userDisplayName,
  activePaymentMethods,
  onRequireSignIn,
  onNavigatePage,
}) => {
  const canAdminGenerate = Boolean(isAdmin && user);
  const [activeTab, setActiveTab] = useState<'courses' | 'videos' | 'insights' | 'quizzes' | 'progress'>('courses');
  const [courses, setCourses] = useState<AcademyCourse[]>(() => {
    try {
      const cached = localStorage.getItem(CACHE_STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as Partial<AcademyStateResponse>;
        if (Array.isArray(parsed.courses) && parsed.courses.length > 0) return parsed.courses;
      }
    } catch {
      // ignore
    }
    return INITIAL_ACADEMY_COURSES;
  });
  const [insights, setInsights] = useState<AcademyInsight[]>(() => {
    try {
      const cached = localStorage.getItem(CACHE_STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as Partial<AcademyStateResponse>;
        if (Array.isArray(parsed.insights) && parsed.insights.length > 0) return parsed.insights;
      }
    } catch {
      // ignore
    }
    return INITIAL_ACADEMY_INSIGHTS;
  });
  const [subConfig, setSubConfig] = useState<AcademySubscriptionConfig>(DEFAULT_ACADEMY_SUBSCRIPTION_CONFIG);
  const [userSub, setUserSub] = useState<AcademySubscriptionRecord | null>(null);
  const [hasActiveAccess, setHasActiveAccess] = useState<boolean>(false);
  const [nextPublishAt, setNextPublishAt] = useState<string>(new Date(Date.now() + 3 * 3600 * 1000).toISOString());
  const [nextCoursePublishAt, setNextCoursePublishAt] = useState<string>(new Date(Date.now() + 5 * 3600 * 1000).toISOString());
  const [countdownText, setCountdownText] = useState<string>('03:00:00');
  const [courseCountdownText, setCourseCountdownText] = useState<string>('05:00:00');
  const [progress, setProgress] = useState<LocalAcademyProgress>(() => loadProgress());

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<string>('Semua');
  const [categoryFilter, setCategoryFilter] = useState<string>('Semua');

  // Active reader / lesson modal
  const [activeCourse, setActiveCourse] = useState<AcademyCourse | null>(null);
  const [activeLessonIdx, setActiveLessonIdx] = useState<number>(0);
  const [activeInsight, setActiveInsight] = useState<AcademyInsight | null>(null);

  // Separate Academy Subscription Checkout Modal
  const [isSubModalOpen, setIsSubModalOpen] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<AcademyPlanId>('yearly');
  const [selectedPmId, setSelectedPmId] = useState<string>('');
  const [senderName, setSenderName] = useState<string>(userDisplayName || '');
  const [transferNote, setTransferNote] = useState<string>('');
  const [subEmailInput, setSubEmailInput] = useState<string>(user?.email || '');
  const [submittingSub, setSubmittingSub] = useState(false);
  const [subNotice, setSubNotice] = useState<string | null>(null);
  const [subError, setSubError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Admin-Only AI Course Generator State
  const [aiCourseModalOpen, setAiCourseModalOpen] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiCategory, setAiCategory] = useState('');
  const [aiLevel, setAiLevel] = useState<'' | AcademyCourse['level']>('');
  const [aiIsPremium, setAiIsPremium] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiGenError, setAiGenError] = useState<string | null>(null);
  const [aiGeneratedNotice, setAiGeneratedNotice] = useState<{ course: AcademyCourse; message: string } | null>(null);

  const fetchAcademyState = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (user?.email) qs.set('email', user.email);
      if (user?.uid) qs.set('userId', user.uid);
      qs.set('refresh', '1');
      qs.set('t', String(Date.now()));
      const res = await fetch(`/api/academy/state?${qs.toString()}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json()) as AcademyStateResponse;
      if (Array.isArray(data.courses) && data.courses.length > 0) setCourses(data.courses);
      if (Array.isArray(data.insights)) setInsights(data.insights);
      if (data.subscriptionConfig) setSubConfig(data.subscriptionConfig);
      if (data.nextPublishAt) setNextPublishAt(data.nextPublishAt);
      if (data.nextCoursePublishAt) setNextCoursePublishAt(data.nextCoursePublishAt);
      setUserSub(data.userSubscription || null);
      setHasActiveAccess(Boolean(data.hasActiveAccess));
      try {
        localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(data));
      } catch {
        // ignore quota
      }
    } catch {
      // keep cached seed
    }
  }, [user?.email, user?.uid]);

  useEffect(() => {
    void fetchAcademyState();
  }, [fetchAcademyState]);

  useEffect(() => {
    if (user?.email) setSubEmailInput(user.email);
    if (userDisplayName && !senderName) setSenderName(userDisplayName);
  }, [user?.email, userDisplayName, senderName]);

  useEffect(() => {
    if (activePaymentMethods.length > 0 && !selectedPmId) {
      setSelectedPmId(activePaymentMethods[0].id);
    }
  }, [activePaymentMethods, selectedPmId]);

  useEffect(() => {
    const tick = () => {
      setCountdownText(formatCountdown(nextPublishAt));
      setCourseCountdownText(formatCountdown(nextCoursePublishAt));
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [nextPublishAt, nextCoursePublishAt]);

  const canAccessLesson = useCallback(
    (course: AcademyCourse, lesson: AcademyLesson, lessonIndex: number): boolean => {
      if (subConfig.accessMode === 'free') return true;
      if (hasActiveAccess) return true;
      if (!course.isPremium) return true;
      if (subConfig.accessMode === 'hybrid') {
        if (lesson.isFreePreview) return true;
        if (lessonIndex < (subConfig.freePreviewLessons ?? 1)) return true;
      }
      return false;
    },
    [subConfig.accessMode, subConfig.freePreviewLessons, hasActiveAccess],
  );

  const toggleLessonComplete = useCallback((lessonId: string) => {
    setProgress((prev) => {
      const exists = prev.completedLessonIds.includes(lessonId);
      const next: LocalAcademyProgress = {
        ...prev,
        completedLessonIds: exists
          ? prev.completedLessonIds.filter((id) => id !== lessonId)
          : [...prev.completedLessonIds, lessonId],
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const recordQuizScore = useCallback((lessonId: string, scorePct: number) => {
    setProgress((prev) => {
      const best = Math.max(prev.quizScores[lessonId] ?? 0, scorePct);
      const completed =
        scorePct >= 70 && !prev.completedLessonIds.includes(lessonId)
          ? [...prev.completedLessonIds, lessonId]
          : prev.completedLessonIds;
      const next: LocalAcademyProgress = {
        ...prev,
        completedLessonIds: completed,
        quizScores: { ...prev.quizScores, [lessonId]: best },
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(courses.map((c) => c.category)))],
    [courses],
  );

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courses.filter((c) => {
      if (levelFilter !== 'Semua' && c.level !== levelFilter) return false;
      if (categoryFilter !== 'Semua' && c.category !== categoryFilter) return false;
      if (q) {
        const hay = `${c.title} ${c.subtitle} ${c.category} ${c.instructorName} ${c.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [courses, searchQuery, levelFilter, categoryFilter]);

  const allVideoLessons = useMemo(
    () =>
      courses.flatMap((course) =>
        course.lessons
          .map((lesson, idx) => ({ course, lesson, idx }))
          .filter((item) => item.lesson.format === 'video'),
      ),
    [courses],
  );

  const allQuizLessons = useMemo(
    () =>
      courses.flatMap((course) =>
        course.lessons
          .map((lesson, idx) => ({ course, lesson, idx }))
          .filter((item) => item.lesson.format === 'quiz' && (item.lesson.quizQuestions?.length || 0) > 0),
      ),
    [courses],
  );

  const stats = useMemo(() => {
    const totalLessons = courses.reduce((s, c) => s + c.lessons.length, 0);
    const doneLessons = progress.completedLessonIds.length;
    const passedQuizzes = Object.values(progress.quizScores).filter((s) => s >= 70).length;
    const xp = doneLessons * 100 + passedQuizzes * 150;
    const rank =
      xp >= 1500
        ? 'Institutional Desk Trader'
        : xp >= 800
        ? 'Senior Strategist'
        : xp >= 300
        ? 'Active Analyst'
        : 'Academy Apprentice';
    const pct = totalLessons > 0 ? Math.min(100, Math.round((doneLessons / totalLessons) * 100)) : 0;
    return { totalLessons, doneLessons, passedQuizzes, xp, rank, pct };
  }, [courses, progress]);

  const handleSubmitAcademySub = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubError(null);
    setSubNotice(null);
    const emailClean = subEmailInput.trim();
    if (!emailClean) {
      setSubError('Masukkan email akun Anda untuk verifikasi aktivasi.');
      return;
    }
    const pm = activePaymentMethods.find((p) => p.id === selectedPmId) || activePaymentMethods[0];
    setSubmittingSub(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (user) {
        const tok = await user.getIdToken();
        headers.Authorization = `Bearer ${tok}`;
      }
      const res = await fetch('/api/academy/subscribe', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          userId: user?.uid || '',
          userEmail: emailClean,
          userDisplayName: senderName.trim() || userDisplayName || emailClean.split('@')[0],
          planId: selectedPlanId,
          paymentMethodName: pm?.name || 'Midtrans (QRIS, VA, GoPay, OVO, Kartu)',
          paymentMethodCode: pm?.code || 'MIDTRANS',
          senderName: senderName.trim() || emailClean,
          transferNote: transferNote.trim(),
        }),
      });
      const json = (await res.json()) as { subscription?: AcademySubscriptionRecord; error?: string };
      if (!res.ok) throw new Error(json.error || 'Gagal mengirim konfirmasi pembayaran.');
      setUserSub(json.subscription || null);
      setSubNotice(
        'Konfirmasi langganan Academy berhasil dikirim! Tim Admin akan memverifikasi dan mengaktifkan akses penuh Anda segera.',
      );
      setTransferNote('');
    } catch (err) {
      setSubError(err instanceof Error ? err.message : 'Gagal mengirim konfirmasi.');
    } finally {
      setSubmittingSub(false);
    }
  };

  const handleAdminGenerateCourse = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canAdminGenerate || !user || aiGenerating) return;
    setAiGenerating(true);
    setAiGenError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/academy/admin/publish-course-now', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          topic: aiTopic.trim() || undefined,
          category: aiCategory || undefined,
          level: aiLevel || undefined,
          isPremium: aiIsPremium,
        }),
      });
      const json = (await res.json()) as {
        course?: AcademyCourse;
        nextCoursePublishAt?: string;
        error?: string;
      };
      if (!res.ok || !json.course) {
        throw new Error(json.error || 'Gagal menggenerate kursus dengan AI.');
      }
      const created = json.course;
      setCourses((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
      if (json.nextCoursePublishAt) setNextCoursePublishAt(json.nextCoursePublishAt);
      setAiGeneratedNotice({
        course: created,
        message: `Kursus baru "${created.title}" berhasil dibuat oleh AI (${created.lessons.length} modul).`,
      });
      setAiTopic('');
      setAiCourseModalOpen(false);
      void fetchAcademyState();
    } catch (err) {
      setAiGenError(err instanceof Error ? err.message : 'Gagal menggenerate kursus dengan AI.');
    } finally {
      setAiGenerating(false);
    }
  };

  const selectedPlan = subConfig.plans.find((p) => p.id === selectedPlanId) || subConfig.plans[0];
  const selectedPm = activePaymentMethods.find((p) => p.id === selectedPmId) || activePaymentMethods[0];

  const openLessonViewer = (course: AcademyCourse, idx: number) => {
    const lesson = course.lessons[idx];
    if (!lesson) return;
    if (!canAccessLesson(course, lesson, idx)) {
      setIsSubModalOpen(true);
      return;
    }
    setActiveCourse(course);
    setActiveLessonIdx(idx);
  };

  return (
    <div className="space-y-5">
      {/* Hero Banner — Crypto Academy Inspired */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white p-5 sm:p-7 relative overflow-hidden">
        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="min-w-0 flex-1 space-y-3 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono font-semibold">
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <GraduationCap className="w-4 h-4" />
                SOLVEE TRADER ACADEMY
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-amber-300">{subConfig.promoBadge}</span>
              <span className="text-slate-600">·</span>
              <span className="text-cyan-300 inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Update Riset Desk: {countdownText}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance">
              {subConfig.headline}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {subConfig.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (courses[0]) openLessonViewer(courses[0], 0);
                }}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Mulai Belajar Sekarang
              </button>
              {subConfig.accessMode !== 'free' && !hasActiveAccess && (
                <button
                  type="button"
                  onClick={() => setIsSubModalOpen(true)}
                  className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Award className="w-3.5 h-3.5 text-amber-300" />
                  Langganan Academy Terpisah
                </button>
              )}
              {hasActiveAccess && (
                <span className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {subConfig.accessMode === 'free' ? 'Akses Gratis Terbuka' : 'Academy Member Aktif'}
                </span>
              )}
              {canAdminGenerate && (
                <button
                  type="button"
                  onClick={() => {
                    setAiGenError(null);
                    setAiCourseModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 border border-indigo-400/40 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Generate Course AI (Admin)
                </button>
              )}
            </div>
          </div>

          {/* Right KPI Progress Box */}
          <div className="grid grid-cols-2 gap-3 shrink-0 xl:w-72">
            <div className="rounded-xl bg-white/5 border border-white/10 p-3">
              <div className="text-[11px] text-slate-400">Total Kurikulum</div>
              <div className="text-xl font-bold font-mono text-white mt-0.5">{courses.length} Kursus</div>
              <div className="text-[11px] text-emerald-400">{stats.totalLessons} Modul</div>
            </div>
            <div className="rounded-xl bg-white/5 border border-white/10 p-3">
              <div className="text-[11px] text-slate-400">Insight Desk</div>
              <div className="text-xl font-bold font-mono text-white mt-0.5">{insights.length}</div>
              <div className="text-[11px] text-cyan-300">Tiap {subConfig.autoPublishIntervalHours} jam</div>
            </div>
            <div className="col-span-2 rounded-xl bg-white/5 border border-white/10 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300 font-medium">{stats.rank}</span>
                <span className="font-mono font-bold text-amber-300">{stats.xp} XP</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-300"
                  style={{ width: `${stats.pct}%` }}
                />
              </div>
              <div className="text-[10px] text-slate-400 flex justify-between font-mono">
                <span>{stats.doneLessons}/{stats.totalLessons} selesai</span>
                <span>{stats.passedQuizzes} kuis lulus</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pending / Active Subscription Banner */}
      {userSub && userSub.status === 'pending' && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 shrink-0" />
            <span>
              Pengajuan <strong>{userSub.planName}</strong> ({formatIdr(userSub.amountIdr)}) sedang menunggu konfirmasi Admin.
            </span>
          </div>
          <span className="font-mono font-semibold uppercase">STATUS: PENDING</span>
        </div>
      )}

      {/* AI Educational & Financial Disclaimer Notice */}
      <div className="rounded-xl border border-amber-300 dark:border-amber-800/80 bg-gradient-to-r from-amber-50/95 via-amber-50/70 to-orange-50/60 dark:from-amber-950/40 dark:via-slate-900 dark:to-amber-950/20 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div className="space-y-0.5">
            <div className="font-bold text-amber-950 dark:text-amber-100 flex items-center gap-1.5 text-[11px] sm:text-xs">
              <span>Pemberitahuan Edukasi Finansial Berbasis AI</span>
              <span className="px-1.5 py-0.5 rounded bg-amber-200/80 dark:bg-amber-900/60 font-mono text-[9px] uppercase font-semibold text-amber-900 dark:text-amber-200">
                Simulasi & Riset
              </span>
            </div>
            <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
              Seluruh materi edukasi, artikel strategi, panduan video, dan kuis evaluasi di Solvee Trader Academy disusun dengan bantuan kecerdasan buatan (AI). Hasil AI bisa saja memuat kekeliruan atau ketidakterkinian data dan <strong>bukan merupakan nasihat keuangan atau ajakan investasi</strong>. Selalu lakukan riset mandiri (DYOR) dan konfirmasikan strategi Anda dengan sumber resmi serta penasihat keuangan berlisensi yang terverifikasi sebelum mengambil risiko modal nyata.
            </p>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <ScrollableSubMenu className="p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/80">
        {(
          [
            { id: 'courses', label: `Kursus (${courses.length})`, icon: BookOpen },
            { id: 'videos', label: `Video Masterclass (${allVideoLessons.length})`, icon: Video },
            { id: 'insights', label: `Insight Desk (${insights.length})`, icon: TrendingUp },
            { id: 'quizzes', label: `Kuis & Sertifikasi (${allQuizLessons.length})`, icon: HelpCircle },
            { id: 'progress', label: 'Progres & Paket Saya', icon: Award },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-white dark:bg-slate-950 text-emerald-700 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </ScrollableSubMenu>

      {/* Admin-Only AI Generated Course Success Toast */}
      {canAdminGenerate && aiGeneratedNotice && (
        <div className="rounded-xl border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-indigo-950 dark:text-indigo-100">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span>{aiGeneratedNotice.message}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                openLessonViewer(aiGeneratedNotice.course, 0);
                setAiGeneratedNotice(null);
              }}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer"
            >
              Buka Kursus
            </button>
            <button
              type="button"
              onClick={() => setAiGeneratedNotice(null)}
              className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: COURSES & CURRICULUM */}
      {activeTab === 'courses' && (
        <section className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Rilis Kelas &amp; Kurikulum Baru Tim Pengajar
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Instruktur kami menambahkan kelas praktis baru lengkap dengan studi kasus, panduan grafik, dan kuis evaluasi setiap {subConfig.autoCourseIntervalHours ?? 5} jam sekali.
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {isAdmin && (
                <div className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 whitespace-nowrap">
                  <Clock className="w-3.5 h-3.5" />
                  Kelas berikutnya dalam {courseCountdownText}
                </div>
              )}
              {canAdminGenerate && (
                <button
                  type="button"
                  onClick={() => {
                    setAiGenError(null);
                    setAiCourseModalOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Generate Course AI
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kursus, Liquidity Sweep, CoinGlass, Quant Lab..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              >
                {['Semua', 'Pemula', 'Menengah', 'Mahir', 'Institusional'].map((lv) => (
                  <option key={lv} value={lv}>
                    Level: {lv}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredCourses.map((course) => {
              const completedInCourse = course.lessons.filter((l) =>
                progress.completedLessonIds.includes(l.id),
              ).length;
              const pct =
                course.lessons.length > 0
                  ? Math.round((completedInCourse / course.lessons.length) * 100)
                  : 0;
              const lockedCourse =
                course.isPremium && subConfig.accessMode === 'subscription' && !hasActiveAccess;

              return (
                <article
                  key={course.id}
                  className={`rounded-2xl border bg-gradient-to-br ${COVER_TONE_CLASSES[course.coverTone]} bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4 hover:shadow-md transition-shadow`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {course.level} · {course.category}
                      </span>
                      {lockedCourse ? (
                        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                          <Lock className="w-3 h-3" /> MEMBER
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                          <Unlock className="w-3 h-3" /> {course.isPremium ? 'PREVIEW' : 'GRATIS'}
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                      {course.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">
                      {course.subtitle}
                    </p>

                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {course.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] font-mono px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white/60 dark:bg-slate-950/60 text-slate-600 dark:text-slate-300"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        {course.instructorName} · <span className="opacity-80">{course.instructorRole}</span>
                      </span>
                      <span className="font-mono">{course.estimatedHours}j</span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] font-mono text-slate-500">
                        <span>{completedInCourse}/{course.lessons.length} modul</span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openLessonViewer(course, 0)}
                      className="w-full py-2 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:opacity-90 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {lockedCourse ? (
                        <>
                          <Lock className="w-3.5 h-3.5" /> Buka dengan Langganan Academy
                        </>
                      ) : (
                        <>
                          {completedInCourse > 0 ? 'Lanjutkan Modul' : 'Buka Kurikulum'}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 2: VIDEO MASTERCLASS */}
      {activeTab === 'videos' && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {allVideoLessons.map(({ course, lesson, idx }) => {
            const allowed = canAccessLesson(course, lesson, idx);
            const done = progress.completedLessonIds.includes(lesson.id);
            return (
              <div
                key={lesson.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-semibold">
                      <Video className="w-3.5 h-3.5" /> {lesson.durationMinutes} MENIT
                    </span>
                    <span className={done ? 'text-emerald-600 font-semibold' : 'text-slate-400'}>
                      {done ? 'SELESAI ✓' : allowed ? 'TERBUKA' : 'TERKUNCI'}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{lesson.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{lesson.summary}</p>
                  <div className="text-[11px] text-slate-500">
                    Kursus: <strong className="text-slate-700 dark:text-slate-300">{course.title}</strong> · {course.instructorName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openLessonViewer(course, idx)}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {allowed ? <Play className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  {allowed ? 'Tonton Video Masterclass' : 'Aktifkan Langganan Academy'}
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* TAB 3: INSIGHT DESK (Updated every 3 hours — zero AI attribution!) */}
      {activeTab === 'insights' && (
        <section className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Briefing & Insight Terbaru Tim Riset Pasar
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Publikasi berkelanjutan playbook eksekusi, makro, dan struktur harga setiap {subConfig.autoPublishIntervalHours} jam sekali.
              </p>
            </div>
            <div className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
              <Clock className="w-4 h-4" />
              Edisi berikutnya dalam {countdownText}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {insights.map((ins) => (
              <article
                key={ins.id}
                onClick={() => setActiveInsight(ins)}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 hover:border-emerald-500/60 transition-colors cursor-pointer"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold uppercase">
                    {ins.format === 'video' ? 'VIDEO BRIEFING' : ins.format === 'playbook' ? 'PLAYBOOK DESK' : 'ARTIKEL RISET'} · {ins.category}
                  </span>
                  <span className="text-slate-400">{formatRelativeTime(ins.publishedAt)}</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                  {ins.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {ins.summary}
                </p>
                {ins.keyLevels && ins.keyLevels.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {ins.keyLevels.map((lvl, i) => (
                      <span
                        key={i}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                      >
                        {lvl}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <span className="text-slate-500">
                    Oleh <strong className="text-slate-800 dark:text-slate-200">{ins.authorName}</strong> · {ins.authorRole}
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                    Baca <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* TAB 4: QUIZZES & CERTIFICATION */}
      {activeTab === 'quizzes' && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {allQuizLessons.map(({ course, lesson, idx }) => {
            const best = progress.quizScores[lesson.id];
            const passed = best !== undefined && best >= 70;
            const allowed = canAccessLesson(course, lesson, idx);
            return (
              <div
                key={lesson.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-amber-600 dark:text-amber-400 font-semibold">
                      {lesson.quizQuestions?.length || 0} SOAL · +150 XP
                    </span>
                    <span className={passed ? 'text-emerald-600 font-semibold' : 'text-slate-400'}>
                      {best !== undefined ? `SKOR TERBAIK: ${best}%` : 'BELUM DIKERJAKAN'}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{lesson.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{lesson.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => openLessonViewer(course, idx)}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {allowed ? <HelpCircle className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  {passed ? 'Ulang Kuis Evaluasi' : allowed ? 'Kerjakan Kuis Sekarang' : 'Buka dengan Langganan'}
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* TAB 5: PROGRESS & SEPARATE SUBSCRIPTION */}
      {activeTab === 'progress' && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Pencapaian & Sertifikasi Trader Academy
              </h2>
              <span className="font-mono text-xs font-bold text-amber-500">{stats.xp} XP</span>
            </div>

            <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-50 via-white to-teal-50 dark:from-emerald-950/50 dark:via-slate-950 dark:to-slate-900 p-5 text-center space-y-2">
              <Trophy className="w-9 h-9 text-amber-500 mx-auto" />
              <div className="text-[11px] font-mono uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
                Sertifikat Progres Kurikulum
              </div>
              <div className="text-xl font-bold text-slate-900 dark:text-white">
                {userDisplayName || user?.email || 'Solvee Trader'}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400">
                Peringkat Saat Ini: <strong>{stats.rank}</strong> · {stats.doneLessons}/{stats.totalLessons} Modul Selesai ({stats.pct}%)
              </div>
              <div className="h-2 max-w-md mx-auto rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden mt-3">
                <div className="h-full bg-emerald-500" style={{ width: `${stats.pct}%` }} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {courses.map((c) => {
                const done = c.lessons.filter((l) => progress.completedLessonIds.includes(l.id)).length;
                return (
                  <div
                    key={c.id}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-medium text-slate-800 dark:text-slate-200 line-clamp-1">{c.title}</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                      {done}/{c.lessons.length}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Status Langganan Academy
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Langganan Solvee Trader Academy dikelola terpisah dari paket Solvee Pro agar Anda dapat memilih akses sesuai kebutuhan belajar.
            </p>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Mode Akses</span>
                <span className="font-mono font-semibold uppercase text-slate-900 dark:text-slate-100">
                  {subConfig.accessMode}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Status Anda</span>
                <span className={`font-mono font-semibold ${hasActiveAccess ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {hasActiveAccess ? 'AKTIF' : userSub?.status === 'pending' ? 'MENUNGGU VERIFIKASI' : 'PREVIEW'}
                </span>
              </div>
              {userSub?.expiresAt && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Berlaku Hingga</span>
                  <span className="font-mono">
                    {new Date(userSub.expiresAt).toLocaleDateString('id-ID')}
                  </span>
                </div>
              )}
            </div>

            {subConfig.accessMode !== 'free' && !hasActiveAccess && (
              <button
                type="button"
                onClick={() => setIsSubModalOpen(true)}
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                Pilih Paket Academy Sekarang
              </button>
            )}
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
              {subConfig.benefits.slice(0, 5).map((b, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Star className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* COURSE / LESSON VIEWER MODAL */}
      {activeCourse && activeCourse.lessons[activeLessonIdx] && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-6xl max-h-[92vh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold truncate">
                  {activeCourse.category} · {activeCourse.level} · {activeCourse.instructorName}
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                  {activeCourse.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveCourse(null)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
              {/* Left Sidebar Lessons */}
              <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 overflow-y-auto max-h-48 lg:max-h-full p-3 space-y-1.5 bg-slate-50 dark:bg-slate-950/50">
                {activeCourse.lessons.map((les, idx) => {
                  const allowed = canAccessLesson(activeCourse, les, idx);
                  const done = progress.completedLessonIds.includes(les.id);
                  const isAct = idx === activeLessonIdx;
                  return (
                    <button
                      key={les.id}
                      type="button"
                      onClick={() => openLessonViewer(activeCourse, idx)}
                      className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors flex items-start gap-2 cursor-pointer ${
                        isAct
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-slate-900 dark:text-white'
                          : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      ) : !allowed ? (
                        <Lock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      ) : les.format === 'video' ? (
                        <Video className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                      ) : les.format === 'quiz' ? (
                        <HelpCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      ) : (
                        <FileText className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className="font-semibold line-clamp-2">{les.title}</div>
                        <div className="text-[10px] font-mono text-slate-400 mt-0.5 uppercase">
                          {les.format} · {les.durationMinutes} mnt
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right Content Stage */}
              {(() => {
                const lesson = activeCourse.lessons[activeLessonIdx];
                const done = progress.completedLessonIds.includes(lesson.id);
                return (
                  <div className="lg:col-span-8 overflow-y-auto p-5 space-y-5">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500">
                        <span className="uppercase font-semibold text-emerald-600 dark:text-emerald-400">
                          {lesson.format}
                        </span>
                        <span>·</span>
                        <span>{lesson.durationMinutes} menit</span>
                      </div>
                      <h4 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
                        {lesson.title}
                      </h4>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                        {lesson.summary}
                      </p>
                    </div>

                    {lesson.format === 'video' && (
                      <InteractiveVideoLessonPlayer
                        title={lesson.title}
                        videoUrl={lesson.videoUrl}
                        chapters={lesson.videoChapters}
                        onComplete={() => {
                          if (!done) toggleLessonComplete(lesson.id);
                        }}
                      />
                    )}

                    {lesson.articleMarkdown && (
                      <AcademyMarkdownView content={lesson.articleMarkdown} />
                    )}

                    {lesson.format === 'quiz' && lesson.quizQuestions && (
                      <InteractiveQuizBlock
                        quizKey={lesson.id}
                        questions={lesson.quizQuestions}
                        previousScore={progress.quizScores[lesson.id]}
                        onFinished={(score) => recordQuizScore(lesson.id, score)}
                      />
                    )}

                    {lesson.keyTakeaways && lesson.keyTakeaways.length > 0 && (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2">
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                          <Layers className="w-4 h-4 text-emerald-500" /> Poin Kunci Modul Ini
                        </div>
                        <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                          {lesson.keyTakeaways.map((kt, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                              <span>{kt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => toggleLessonComplete(lesson.id)}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                          done
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {done ? 'Sudah Ditandai Selesai' : 'Tandai Selesai (+100 XP)'}
                      </button>

                      <div className="flex items-center gap-2">
                        {lesson.targetPage && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveCourse(null);
                              onNavigatePage(lesson.targetPage!);
                            }}
                            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            Praktik di {TARGET_PAGE_LABELS[lesson.targetPage]}
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {activeLessonIdx < activeCourse.lessons.length - 1 && (
                          <button
                            type="button"
                            onClick={() => openLessonViewer(activeCourse, activeLessonIdx + 1)}
                            className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            Lanjut <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* INSIGHT DETAIL MODAL */}
      {activeInsight && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-3xl max-h-[90vh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold uppercase">
                  {activeInsight.category} · {activeInsight.readMinutes} mnt baca · {formatRelativeTime(activeInsight.publishedAt)}
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {activeInsight.title}
                </h3>
                <div className="text-xs text-slate-500 mt-0.5">
                  Ditulis oleh <strong className="text-slate-800 dark:text-slate-200">{activeInsight.authorName}</strong> · {activeInsight.authorRole}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveInsight(null)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-5">
              {activeInsight.videoChapters && activeInsight.videoChapters.length > 0 && (
                <InteractiveVideoLessonPlayer
                  title={activeInsight.title}
                  videoUrl={activeInsight.videoUrl}
                  chapters={activeInsight.videoChapters}
                />
              )}
              <AcademyMarkdownView content={activeInsight.bodyMarkdown} />
              {activeInsight.quizQuestion && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">Uji Pemahaman Singkat</h4>
                  <InteractiveQuizBlock
                    quizKey={activeInsight.id}
                    questions={[activeInsight.quizQuestion]}
                    onFinished={(score) => recordQuizScore(activeInsight.id, score)}
                  />
                </div>
              )}
              {activeInsight.targetPage && (
                <button
                  type="button"
                  onClick={() => {
                    const p = activeInsight.targetPage!;
                    setActiveInsight(null);
                    onNavigatePage(p);
                  }}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  Terapkan di {TARGET_PAGE_LABELS[activeInsight.targetPage]}
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SEPARATE ACADEMY SUBSCRIPTION CHECKOUT MODAL */}
      {isSubModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-3xl max-h-[92vh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-mono text-amber-600 dark:text-amber-400 font-semibold">
                  PAKET KHUSUS · TERPISAH DARI PRO
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Berlangganan Solvee Trader Academy
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsSubModalOpen(false)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmitAcademySub(e)} className="p-5 overflow-y-auto space-y-5">
              {/* Plan Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {subConfig.plans.map((plan) => {
                  const picked = selectedPlanId === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlanId(plan.id)}
                      className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                        picked
                          ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 ring-1 ring-emerald-500'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px] font-mono font-bold">
                        <span className="text-slate-500 uppercase">{plan.id}</span>
                        {plan.badge && (
                          <span className="text-amber-600 dark:text-amber-400">{plan.badge}</span>
                        )}
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1">
                        {plan.name}
                      </div>
                      <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                        {formatIdr(plan.priceIdr)}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1 leading-snug">
                        {plan.description}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Payment Method Selector (loaded from Admin Custom Top Up methods!) */}
              <div className="space-y-2.5">
                <label className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                  Pilih Metode Pembayaran
                </label>
                {activePaymentMethods.length === 0 ? (
                  <div className="text-xs p-3 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200">
                    Metode pembayaran belum diatur. Hubungi Admin melalui Panel Administrasi.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {activePaymentMethods.map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setSelectedPmId(pm.id)}
                        className={`text-left p-3 rounded-lg border text-xs cursor-pointer ${
                          selectedPm?.id === pm.id
                            ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="font-bold text-slate-900 dark:text-slate-100">{pm.name}</div>
                        <div className="font-mono text-[11px] text-slate-500">{pm.code} · {pm.accountNumber}</div>
                      </button>
                    ))}
                  </div>
                )}

                {selectedPm && (
                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span>Nomor / Tujuan Transfer ({selectedPm.name}):</span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(selectedPm.accountNumber);
                          setCopiedCode(selectedPm.id);
                          setTimeout(() => setCopiedCode(null), 1500);
                        }}
                        className="inline-flex items-center gap-1 font-mono font-bold text-emerald-600 cursor-pointer"
                      >
                        {copiedCode === selectedPm.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {selectedPm.accountNumber}
                      </button>
                    </div>
                    <div className="text-slate-500">Atas Nama: <strong>{selectedPm.accountHolder}</strong></div>
                    <div className="text-slate-500">{selectedPm.instructions}</div>
                    <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400 pt-1">
                      Nominal Transfer: {formatIdr(selectedPlan?.priceIdr || 0)}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Email Akun
                  </label>
                  <input
                    type="email"
                    required
                    value={subEmailInput}
                    onChange={(e) => setSubEmailInput(e.target.value)}
                    placeholder="email@anda.com"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Nama Pengirim
                  </label>
                  <input
                    type="text"
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Sesuai rekening / e-wallet"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Catatan Transfer (opsional)
                </label>
                <input
                  type="text"
                  value={transferNote}
                  onChange={(e) => setTransferNote(e.target.value)}
                  placeholder="Contoh: Pembayaran Midtrans / Stripe jam 14:30"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
              </div>

              {subError && (
                <div className="text-xs p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300">
                  {subError}
                </div>
              )}
              {subNotice && (
                <div className="text-xs p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200">
                  {subNotice}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                {!user && (
                  <button
                    type="button"
                    onClick={() => onRequireSignIn()}
                    className="text-xs font-semibold text-emerald-600 hover:underline cursor-pointer"
                  >
                    Masuk Google agar tersinkron otomatis
                  </button>
                )}
                <button
                  type="submit"
                  disabled={submittingSub}
                  className="ml-auto px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {submittingSub && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Konfirmasi Pengajuan Academy
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADMIN-ONLY AI COURSE GENERATOR MODAL */}
      {canAdminGenerate && aiCourseModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Generate Course Otomatis dengan AI
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Khusus Admin — menyusun 1 kursus lengkap (artikel, playbook, video chapter &amp; kuis evaluasi).
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={aiGenerating}
                onClick={() => setAiCourseModalOpen(false)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleAdminGenerateCourse(e)} className="p-5 space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Topik / Tema Kursus (Opsional)
                </label>
                <input
                  type="text"
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  disabled={aiGenerating}
                  placeholder="Kosongkan agar AI memilih topik otomatis, atau ketik topik..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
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
                    disabled={aiGenerating}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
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
                    onChange={(e) => setAiLevel(e.target.value as '' | AcademyCourse['level'])}
                    disabled={aiGenerating}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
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
                  disabled={aiGenerating}
                  onChange={(e) => setAiIsPremium(e.target.checked)}
                />
                <span>Tandai sebagai Kursus Premium (Khusus Member Academy)</span>
              </label>

              {aiGenError && (
                <div className="text-xs p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300">
                  {aiGenError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  disabled={aiGenerating}
                  onClick={() => setAiCourseModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={aiGenerating}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {aiGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {aiGenerating ? 'Menyusun Kurikulum AI…' : 'Generate Course Sekarang'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
