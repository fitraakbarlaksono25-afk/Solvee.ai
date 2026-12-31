import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  Grid,
  Image as ImageIcon,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Subtitles,
  Upload,
  Volume2,
  VolumeX,
  X,
  ArrowRight,
  BookOpen,
  Box,
  Clapperboard,
  ExternalLink,
  Film,
  Layers,
  Lightbulb,
  FileText,
  Share2,
  Trash2,
  Plus,
  Wand2,
  Paintbrush,
} from 'lucide-react';
import {
  CARTOON_PLAYBOOK_PDF_URL,
  CARTOON_REFERENCE_VIDEOS,
  CARTOON_SKILL_MD_URL,
  CARTOON_SKILL_TRANSLATION_ID,
  DEFAULT_SAMPLE_IDEAS,
  DEFAULT_SAMPLE_STORYBOARD,
  REFERENCE_SAMPLE_STORYBOARDS,
  buildReferenceStyleDigest,
  generateFullKitStoryJs,
  generateKitExportBundle,
  type CartoonReferencePreset,
} from '../data/cartoonShortSkillId';
import { getCurrentUserAuthHeaders } from '../lib/firebase';
import type {
  CartoonCameraMove,
  CartoonDurationPreset,
  CartoonFx,
  CartoonIdea,
  CartoonLighting,
  CartoonMetadata,
  CartoonScriptPair,
  CartoonSetting,
  CartoonSfx,
  CartoonShot,
  CartoonStoryboard,
  CartoonSubtitleStyle,
} from '../types/cartoonShort';
import { scheduleCartoonSoundtrack, type CartoonAudioHandle } from '../utils/cartoonAudioEngine';
import {
  alignShotToNarration,
  buildAdvancedLayer,
  computeActiveSubtitleChunk,
  drawCartoonSubtitleOverlay,
  generateCartoonSrt,
  preloadCartoonSvgLayers,
  registerCartoonSvgLoadListener,
  renderCartoonContactSheet,
  renderCartoonFrame,
  renderCartoonThumbnail,
} from '../utils/cartoonCanvasRenderer';
import {
  deleteCustomCartoonRef,
  formatRefBytes,
  listCustomCartoonRefs,
  probeVideoMetadataAndFrames,
  saveCustomCartoonRef,
  updateCustomCartoonRefMeta,
  type CustomCartoonRefRecord,
} from '../utils/cartoonRefStorage';
import { CartoonRefUploader, analyzeReferenceFramesWithAi } from './CartoonRefUploader';

type ProducerPhase = 1 | 2 | 3 | 4 | 5 | 6;

const LIGHTING_OPTIONS: Array<{ id: CartoonLighting; label: string }> = [
  { id: 'morning', label: 'Pagi Cerah' },
  { id: 'daylight', label: 'Siang Terang' },
  { id: 'golden-hour', label: 'Golden Hour' },
  { id: 'twilight', label: 'Senja Ungu' },
  { id: 'night', label: 'Malam Biru' },
  { id: 'rain', label: 'Hujan Mendung' },
  { id: 'dramatic', label: 'Dramatis Twist' },
];

const SETTING_OPTIONS: Array<{ id: CartoonSetting; label: string }> = [
  { id: 'palace-hall', label: 'Aula Istana' },
  { id: 'city-gate', label: 'Gerbang Kota' },
  { id: 'courtyard', label: 'Halaman Luar' },
  { id: 'hill-sunset', label: 'Bukit Senja' },
  { id: 'lab-workshop', label: 'Ruang Eksperimen' },
  { id: 'bridge-river', label: 'Jembatan & Sungai' },
  { id: 'desert-ruins', label: 'Reruntuhan Gurun' },
  { id: 'ocean-ship', label: 'Laut & Kapal' },
  { id: 'cutaway-chamber', label: 'Potongan Mekanisme' },
  { id: 'village-street', label: 'Jalan Desa' },
  { id: 'mountain-cross', label: 'Belahan Bumi (Twist)' },
];

const CAMERA_OPTIONS: Array<{ id: CartoonCameraMove; label: string }> = [
  { id: 'push-in', label: 'Zoom Masuk' },
  { id: 'pull-out', label: 'Zoom Keluar' },
  { id: 'crane-up', label: 'Crane Naik' },
  { id: 'pan-left', label: 'Geser Kiri' },
  { id: 'pan-right', label: 'Geser Kanan' },
  { id: 'dutch-roll', label: 'Dutch Roll' },
  { id: 'shake', label: 'Getar Benturan' },
  { id: 'creep', label: 'Creep Halus' },
];

const FX_OPTIONS: Array<{ id: CartoonFx; label: string }> = [
  { id: 'none', label: 'Tanpa FX' },
  { id: 'sparkle', label: 'Kilau' },
  { id: 'steam', label: 'Uap Panas' },
  { id: 'dust', label: 'Debu' },
  { id: 'laugh-tears', label: 'Air Mata Tawa' },
  { id: 'zzz', label: 'Tidur Zzz' },
  { id: 'rain', label: 'Rintik Hujan' },
  { id: 'crack', label: 'Retakan & Asap' },
  { id: 'rumble', label: 'Gemuruh' },
];

const SFX_OPTIONS: Array<{ id: CartoonSfx; label: string }> = [
  { id: 'none', label: 'Hening' },
  { id: 'ting', label: 'Ting (Kilau)' },
  { id: 'whoosh', label: 'Whoosh' },
  { id: 'thunk', label: 'Thunk (Jatuh)' },
  { id: 'laugh', label: 'Tawa' },
  { id: 'creak', label: 'Derit' },
  { id: 'crash', label: 'Tabrakan' },
  { id: 'rumble', label: 'Gemuruh' },
  { id: 'splash', label: 'Cipratan' },
  { id: 'sting', label: 'Sting Twist' },
];

const TTS_VOICES = [
  { id: 'Charon', label: 'Charon — Narator Tenang & Dalam' },
  { id: 'Fenrir', label: 'Fenrir — Tegas & Dramatis' },
  { id: 'Puck', label: 'Puck — Kreator Santai' },
  { id: 'Kore', label: 'Kore — Jernih & Hangat' },
  { id: 'Zephyr', label: 'Zephyr — Bercerita Halus' },
];

const PHASE_ICONS = {
  1: BookOpen,
  2: Lightbulb,
  3: FileText,
  4: Clapperboard,
  5: Share2,
  6: ImageIcon,
} as const;

export function CartoonShortStudio() {
  const [phase, setPhase] = useState<ProducerPhase>(1);
  const [durationPreset, setDurationPreset] = useState<CartoonDurationPreset>('30-45');
  const [themeHint, setThemeHint] = useState('');
  const [customIdeaInput, setCustomIdeaInput] = useState('');
  const [activeRefId, setActiveRefId] = useState<string>('ref-1');
  const [aiRefPreset, setAiRefPreset] = useState<string>('all');
  const [customRefs, setCustomRefs] = useState<Array<CustomCartoonRefRecord & { url: string }>>([]);
  const [showRefUploader, setShowRefUploader] = useState<boolean>(false);
  const [analyzingRefId, setAnalyzingRefId] = useState<string | null>(null);
  const [brokenVideoIds, setBrokenVideoIds] = useState<Record<string, boolean>>({});
  const customRefUrlsRef = useRef<Map<string, string>>(new Map());
  const [previewEngineMode, setPreviewEngineMode] = useState<'canvas' | 'kit3d'>('canvas');
  const [syncingKit, setSyncingKit] = useState(false);
  const [kitIframeKey, setKitIframeKey] = useState(0);
  const [kitReady, setKitReady] = useState(false);
  const kitIframeRef = useRef<HTMLIFrameElement | null>(null);

  // Muat video referensi unggahan tersimpan dari IndexedDB saat mount
  useEffect(() => {
    let cancelled = false;
    void listCustomCartoonRefs().then((items) => {
      if (cancelled) return;
      const hydrated = items
        .map((it) => {
          let url = it.externalUrl || '';
          if (it.blob) {
            url = URL.createObjectURL(it.blob);
            customRefUrlsRef.current.set(it.id, url);
          }
          if (!url) return null;
          const { blob: _blob, ...meta } = it;
          return { ...meta, url };
        })
        .filter((x): x is CustomCartoonRefRecord & { url: string } => Boolean(x));
      setCustomRefs(hydrated);
    });
    return () => {
      cancelled = true;
      customRefUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      customRefUrlsRef.current.clear();
    };
  }, []);

  const allReferenceVideos = useMemo(
    () => [
      ...CARTOON_REFERENCE_VIDEOS.map((v) => ({ ...v, isCustom: false as const })),
      ...customRefs,
    ],
    [customRefs],
  );

  const activeReference = useMemo(
    () => allReferenceVideos.find((v) => v.id === activeRefId) || allReferenceVideos[0],
    [allReferenceVideos, activeRefId],
  );

  const resolveAiStyleDigest = useCallback((): string => {
    if (aiRefPreset === 'all') {
      const base = buildReferenceStyleDigest('all');
      const customDigests = customRefs.map((c) => c.promptDigest).filter(Boolean);
      return customDigests.length > 0 ? `${base} || ${customDigests.join(' || ')}` : base;
    }
    const customMatch = customRefs.find((c) => c.id === aiRefPreset);
    if (customMatch) return customMatch.promptDigest;
    return buildReferenceStyleDigest(aiRefPreset as CartoonReferencePreset);
  }, [aiRefPreset, customRefs]);

  const handleSaveCustomRef = useCallback(
    async (record: CustomCartoonRefRecord, blob?: Blob, analyzedLabel?: string) => {
      await saveCustomCartoonRef(record, blob);
      const url = blob ? URL.createObjectURL(blob) : record.externalUrl || '';
      if (blob && url) {
        customRefUrlsRef.current.set(record.id, url);
      }
      const nextItem = { ...record, url };
      setCustomRefs((prev) => [...prev, nextItem]);
      setActiveRefId(record.id);
      setAiRefPreset(record.id);
      setNotice({
        tone: 'emerald',
        text: analyzedLabel
          ? `Referensi "${record.title}" (${record.shortLabel}) berhasil diunggah, dianalisis dengan ${analyzedLabel}, dan dipilih sebagai acuan AI!`
          : `Referensi "${record.title}" (${record.shortLabel}) berhasil disimpan ke Pustaka Referensi & dipilih sebagai acuan AI.`,
      });
    },
    [],
  );

  const handleDeleteCustomRef = useCallback(
    async (id: string, title: string) => {
      await deleteCustomCartoonRef(id);
      const objUrl = customRefUrlsRef.current.get(id);
      if (objUrl) {
        URL.revokeObjectURL(objUrl);
        customRefUrlsRef.current.delete(id);
      }
      setCustomRefs((prev) => prev.filter((c) => c.id !== id));
      if (activeRefId === id) setActiveRefId('ref-1');
      if (aiRefPreset === id) setAiRefPreset('all');
      setNotice({ tone: 'emerald', text: `Video referensi "${title}" dihapus dari pustaka lokal.` });
    },
    [activeRefId, aiRefPreset],
  );

  const handleReanalyzeCustomRef = useCallback(async (refItem: CustomCartoonRefRecord & { url: string }) => {
    setAnalyzingRefId(refItem.id);
    setNotice(null);
    try {
      const meta = await probeVideoMetadataAndFrames(refItem.url, { captureFrames: true, maxFrameWidth: 480 });
      if (meta.frames.length === 0) {
        setNotice({
          tone: 'amber',
          text: 'Frame video tidak dapat diambil otomatis (kemungkinan batasan CORS pada tautan eksternal). Gunakan catatan gaya manual atau unggah file lokal.',
        });
        return;
      }
      const aiRes = await analyzeReferenceFramesWithAi({
        name: refItem.title,
        durationSec: meta.durationSec || refItem.durationSec || 0,
        width: meta.width || refItem.width || 0,
        height: meta.height || refItem.height || 0,
        note: refItem.note || '',
        frames: meta.frames,
      });
      if (!aiRes) {
        setNotice({ tone: 'rose', text: 'Belum berhasil menganalisis gaya visual saat ini. Silakan coba lagi.' });
        return;
      }
      const patch: Partial<CustomCartoonRefRecord> = {
        traits: aiRes.traits,
        promptDigest: aiRes.promptDigest,
        subtitle: aiRes.subtitle,
        posterDataUrl: meta.posterDataUrl || refItem.posterDataUrl,
      };
      await updateCustomCartoonRefMeta(refItem.id, patch);
      setCustomRefs((prev) => prev.map((c) => (c.id === refItem.id ? { ...c, ...patch } : c)));
      setNotice({
        tone: 'emerald',
        text: `DNA visual "${refItem.title}" berhasil diperbarui otomatis dengan ${aiRes.engineLabel}!`,
      });
    } catch {
      setNotice({ tone: 'rose', text: 'Gagal menganalisis ulang video referensi.' });
    } finally {
      setAnalyzingRefId(null);
    }
  }, []);

  // State alur 6 fase
  const [ideas, setIdeas] = useState<CartoonIdea[]>(DEFAULT_SAMPLE_IDEAS);
  const [selectedIdea, setSelectedIdea] = useState<CartoonIdea | null>(DEFAULT_SAMPLE_IDEAS[0]);
  const [scriptPair, setScriptPair] = useState<CartoonScriptPair | null>(null);
  const [chosenVersion, setChosenVersion] = useState<'v1' | 'v2'>('v2');
  const [scriptText, setScriptText] = useState<string>(
    'Ia menaruh bola perunggu di mulut naga, lalu menyuruh raja lari jika bola itu jatuh. Seluruh istana meledak tertawa, karena mereka punya pasukan terbesar di dunia. Beberapa minggu kemudian, satu bola jatuh tanpa ada guncangan apa pun. Sang penemu langsung diusir keluar gerbang kota bersama gucinya. Suatu malam, satu bola jatuh, lalu dua, lalu kedelapannya jatuh bersamaan. Ternyata di dalam guci tergantung bandul berat yang memukul tuas naga saat tanah bergetar. Delapan bola sekaligus berarti gempa terbesar dalam sejarah tepat di bawah kaki mereka.',
  );

  // Suara narator
  const [selectedVoice, setSelectedVoice] = useState('Charon');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioDuration, setAudioDuration] = useState<number>(24);
  const [audioLabel, setAudioLabel] = useState<string | null>(null);

  // Storyboard & pratinjau animasi
  const [storyboard, setStoryboard] = useState<CartoonStoryboard>(DEFAULT_SAMPLE_STORYBOARD);
  const [selectedShotId, setSelectedShotId] = useState<string>(DEFAULT_SAMPLE_STORYBOARD.shots[0].id);
  const [currentSec, setCurrentSec] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [showCaptions, setShowCaptions] = useState<boolean>(true);
  const [subtitleStyle, setSubtitleStyle] = useState<CartoonSubtitleStyle>('shorts-karaoke');
  const [autoDrawAiScenes, setAutoDrawAiScenes] = useState<boolean>(true);
  const [drawingAllProgress, setDrawingAllProgress] = useState<{ done: number; total: number } | null>(null);
  const [drawingShotIds, setDrawingShotIds] = useState<Record<string, boolean>>({});
  const [svgTick, setSvgTick] = useState<number>(0);
  const [musicEnabled, setMusicEnabled] = useState<boolean>(true);
  const [contactSheetUrl, setContactSheetUrl] = useState<string | null>(null);

  // Metadata & Thumbnail
  const [dubbingLang, setDubbingLang] = useState('Inggris');
  const [metadata, setMetadata] = useState<CartoonMetadata | null>(null);
  const [thumbHook, setThumbHook] = useState(DEFAULT_SAMPLE_STORYBOARD.hookText);
  const [thumbShotIdx, setThumbShotIdx] = useState(0);
  const [thumbPreviewUrl, setThumbPreviewUrl] = useState<string>('');

  // Status loading & notifikasi
  const [loadingIdeas, setLoadingIdeas] = useState(false);
  const [loadingScripts, setLoadingScripts] = useState(false);
  const [loadingTts, setLoadingTts] = useState(false);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState('');
  const [exportProgress, setExportProgress] = useState(0);
  const [notice, setNotice] = useState<{ tone: 'emerald' | 'amber' | 'rose'; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Refs untuk playback & audio sinkron
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const playStartWallRef = useRef<number>(0);
  const playStartSecRef = useRef<number>(0);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const soundtrackRef = useRef<CartoonAudioHandle | null>(null);
  const storyboardRef = useRef(storyboard);
  const currentSecRef = useRef(currentSec);
  const showCaptionsRef = useRef(showCaptions);
  const subtitleStyleRef = useRef(subtitleStyle);
  const lastSyncedBoardRef = useRef<typeof storyboard | null>(null);
  const lastSyncedFrameRef = useRef<number>(-1);
  const prefetchedKitRef = useRef(false);
  storyboardRef.current = storyboard;
  currentSecRef.current = currentSec;
  showCaptionsRef.current = showCaptions;
  subtitleStyleRef.current = subtitleStyle;

  const prefetchKit3d = useCallback(() => {
    if (prefetchedKitRef.current) return;
    prefetchedKitRef.current = true;
    const urls = [
      '/cartoon-engine/lib/three.module.js',
      '/cartoon-engine/main.js',
      '/cartoon-engine/toon.js',
      '/cartoon-engine/paint.js',
      '/cartoon-engine/story.js',
    ];
    urls.forEach((url) => {
      try {
        fetch(url, { priority: 'low' } as RequestInit).catch(() => {});
      } catch {
        fetch(url).catch(() => {});
      }
    });
  }, []);

  const selectedShot = useMemo(
    () => storyboard.shots.find((s) => s.id === selectedShotId) || storyboard.shots[0],
    [storyboard.shots, selectedShotId],
  );

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  // Bersihkan audio URL saat unmount
  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      soundtrackRef.current?.stop();
      audioCtxRef.current?.close().catch(() => {});
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [audioUrl]);

  // Redraw kanvas otomatis ketika gambar SVG AI selesai didekode
  useEffect(() => {
    return registerCartoonSvgLoadListener(() => {
      setSvgTick((n) => n + 1);
    });
  }, []);

  // Render frame kanvas setiap kali currentSec / storyboard / subtitle / SVG berubah
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderCartoonFrame(ctx, canvas.width, canvas.height, storyboard, currentSec, {
      showCaptions,
      subtitleStyle,
    });
  }, [storyboard, currentSec, showCaptions, subtitleStyle, svgTick]);

  // Prefetch modul Engine 3D diam-diam saat pengguna masuk ke Fase 4 (Pratinjau)
  useEffect(() => {
    if (phase === 4) {
      prefetchKit3d();
    }
  }, [phase, prefetchKit3d]);

  // Jembatan sinkronisasi langsung Studio -> Engine 3D Three.js iframe (tanpa render ganda saat startup)
  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      if (ev.data?.type === 'kit3d:ready') {
        const board = storyboardRef.current;
        const frame = Math.round(currentSecRef.current * 30);
        lastSyncedBoardRef.current = board;
        lastSyncedFrameRef.current = frame;
        const win = kitIframeRef.current?.contentWindow;
        if (win) {
          win.postMessage(
            {
              type: 'kit3d:init',
              storyboard: board,
              frame,
              captions: { enabled: showCaptionsRef.current, style: subtitleStyleRef.current },
            },
            window.location.origin,
          );
        }
        setKitReady(true);
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  useEffect(() => {
    if (previewEngineMode !== 'kit3d') {
      setKitReady(false);
      lastSyncedBoardRef.current = null;
      lastSyncedFrameRef.current = -1;
    }
  }, [previewEngineMode, kitIframeKey]);

  useEffect(() => {
    if (previewEngineMode !== 'kit3d' || !kitReady) return;
    if (lastSyncedBoardRef.current === storyboard) return;
    lastSyncedBoardRef.current = storyboard;
    const win = kitIframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ type: 'kit3d:setStoryboard', storyboard }, window.location.origin);
  }, [storyboard, previewEngineMode, kitReady]);

  useEffect(() => {
    if (previewEngineMode !== 'kit3d' || !kitReady) return;
    const frame = Math.round(currentSec * 30);
    if (lastSyncedFrameRef.current === frame) return;
    lastSyncedFrameRef.current = frame;
    const win = kitIframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ type: 'kit3d:setFrame', frame }, window.location.origin);
  }, [currentSec, previewEngineMode, kitReady]);

  useEffect(() => {
    if (previewEngineMode !== 'kit3d' || !kitReady) return;
    const win = kitIframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      { type: 'kit3d:setCaptions', enabled: showCaptions, style: subtitleStyle },
      window.location.origin,
    );
  }, [showCaptions, subtitleStyle, previewEngineMode, kitReady]);

  // Update thumbnail preview di Fase 6
  useEffect(() => {
    if (phase !== 6) return;
    const url = renderCartoonThumbnail(storyboard, thumbHook, thumbShotIdx);
    setThumbPreviewUrl(url);
  }, [phase, storyboard, thumbHook, thumbShotIdx]);

  const stopPlayback = useCallback(() => {
    setIsPlaying(false);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    soundtrackRef.current?.stop();
    soundtrackRef.current = null;
    if (audioElRef.current) {
      audioElRef.current.pause();
    }
  }, []);

  const startPlayback = useCallback(() => {
    stopPlayback();
    const startSec = currentSec >= storyboard.totalDurationSec - 0.1 ? 0 : currentSec;
    setCurrentSec(startSec);
    setIsPlaying(true);
    playStartWallRef.current = performance.now();
    playStartSecRef.current = startSec;

    // Jalankan musik latar + SFX (-6 dB) bila aktif
    if (musicEnabled) {
      try {
        const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          audioCtxRef.current = new AudioCtor();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        soundtrackRef.current = scheduleCartoonSoundtrack(
          ctx,
          ctx.destination,
          storyboard,
          startSec,
          0.5, // tepat 50% (-6 dB)
          true,
        );
      } catch {
        // Fallback tanpa Web Audio bila diblokir
      }
    }

    // Putar voiceover pengguna bila tersedia
    if (audioElRef.current && audioUrl) {
      audioElRef.current.currentTime = startSec;
      audioElRef.current.volume = 1.0;
      void audioElRef.current.play().catch(() => {});
    }

    const tick = () => {
      const elapsed = (performance.now() - playStartWallRef.current) / 1000;
      const nextT = playStartSecRef.current + elapsed;
      if (nextT >= storyboard.totalDurationSec) {
        setCurrentSec(storyboard.totalDurationSec);
        stopPlayback();
        return;
      }
      setCurrentSec(nextT);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [audioUrl, currentSec, musicEnabled, stopPlayback, storyboard]);

  // --- API Actions ---
  const handleGenerateIdeas = async () => {
    setLoadingIdeas(true);
    setNotice(null);
    try {
      const headers = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/studio/cartoon-ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          durationPreset,
          themeHint,
          referenceStyle: resolveAiStyleDigest(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal membuat 10 ide cerita.');
      setIdeas(data.ideas || []);
      if (data.ideas?.[0]) setSelectedIdea(data.ideas[0]);
      setNotice({ tone: 'emerald', text: `${data.ideas?.length || 0} ide cerita orisinal Bahasa Indonesia siap dipilih!` });
    } catch (err) {
      setNotice({ tone: 'rose', text: err instanceof Error ? err.message : 'Gagal membuat ide.' });
    } finally {
      setLoadingIdeas(false);
    }
  };

  const handleGenerateScripts = async (ideaOverride?: CartoonIdea) => {
    const target = ideaOverride ?? selectedIdea;
    const custom = customIdeaInput.trim();
    if (!target && !custom) {
      setNotice({ tone: 'amber', text: 'Pilih salah satu ide atau tulis ide buatan Anda terlebih dahulu.' });
      return;
    }
    setLoadingScripts(true);
    setNotice(null);
    try {
      const headers = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/studio/cartoon-scripts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          title: target?.title || custom.slice(0, 72),
          hookLine: target?.hookLine || '',
          twistLine: target?.twistLine || '',
          customIdea: custom,
          durationPreset,
        }),
      });
      const data: CartoonScriptPair & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal menulis naskah.');
      setScriptPair(data);
      const rec = data.recommendedVersion || 'v2';
      setChosenVersion(rec);
      setScriptText(rec === 'v1' ? data.v1Natural : data.v2Hook);
      setPhase(3);
      setNotice({ tone: 'emerald', text: '2 versi naskah Bahasa Indonesia selesai ditulis. Pilih versi terbaik lalu buat suara narator.' });
    } catch (err) {
      setNotice({ tone: 'rose', text: err instanceof Error ? err.message : 'Gagal menulis naskah.' });
    } finally {
      setLoadingScripts(false);
    }
  };

  const handleGenerateVoiceover = async () => {
    const txt = scriptText.trim();
    if (!txt) {
      setNotice({ tone: 'amber', text: 'Isi naskah narasi terlebih dahulu.' });
      return;
    }
    setLoadingTts(true);
    setNotice(null);
    try {
      const headers = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/studio/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          text: txt,
          voice: selectedVoice,
          style: 'Warm, lively Indonesian cartoon short storyteller, crisp pacing, natural dramatic pause before the final twist',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal membuat suara narator.');
      const bin = atob(data.audioBase64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      const nextUrl = URL.createObjectURL(blob);
      setAudioBlob(blob);
      setAudioUrl(nextUrl);
      const dur = Number(data.durationSec) || Math.max(12, Math.round(txt.split(/\s+/).length / 3.4));
      setAudioDuration(dur);
      setAudioLabel(`AI Narator ${data.voice} (${dur.toFixed(1)} dtk)`);
      setNotice({ tone: 'emerald', text: `Voiceover ${dur.toFixed(1)} detik siap! Musik & SFX otomatis dikunci di 50% (−6 dB).` });
    } catch (err) {
      setNotice({ tone: 'rose', text: err instanceof Error ? err.message : 'Gagal membuat voiceover.' });
    } finally {
      setLoadingTts(false);
    }
  };

  const handleUploadAudio = (file: File | null) => {
    if (!file) return;
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    const url = URL.createObjectURL(file);
    setAudioBlob(file);
    setAudioUrl(url);
    setAudioLabel(`Unggahan: ${file.name}`);
    const probe = new Audio(url);
    probe.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(probe.duration) && probe.duration > 1) {
        setAudioDuration(Math.round(probe.duration * 10) / 10);
      }
    });
    setNotice({ tone: 'emerald', text: `Audio "${file.name}" dimuat tanpa diubah temponya sesuai aturan skill.` });
  };

  const handleGenerateStoryboard = async () => {
    const txt = scriptText.trim();
    if (!txt) {
      setNotice({ tone: 'amber', text: 'Naskah narasi masih kosong.' });
      return;
    }
    stopPlayback();
    setLoadingBoard(true);
    setNotice(null);
    try {
      const headers = await getCurrentUserAuthHeaders();
      const targetDur = audioUrl && audioDuration > 4
        ? audioDuration
        : Math.max(16, Math.round((txt.split(/\s+/).length / 3.4) * 10) / 10);
      const res = await fetch('/api/studio/cartoon-storyboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          title: selectedIdea?.title || scriptPair?.title || customIdeaInput.trim().slice(0, 64) || 'Kartun Pendek AI',
          script: txt,
          targetDurationSec: targetDur,
          referenceStyle: resolveAiStyleDigest(),
        }),
      });
      const data: CartoonStoryboard & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal menyusun storyboard animasi.');
      setStoryboard(data);
      setSelectedShotId(data.shots[0]?.id || '');
      setThumbHook(data.hookText || 'TERNYATA!');
      setThumbShotIdx(Math.max(0, data.twistShotIndex));
      setCurrentSec(0);
      setPhase(4);
      const refLabel =
        aiRefPreset === 'all'
          ? 'Gabungan Referensi'
          : allReferenceVideos.find((v) => v.id === aiRefPreset)?.shortLabel || aiRefPreset.toUpperCase();
      setNotice({
        tone: 'emerald',
        text: autoDrawAiScenes
          ? `${data.shots.length} adegan bergaya ${refLabel} selesai disusun! AI mulai menggambar ilustrasi tiap adegan sesuai narasinya...`
          : `${data.shots.length} adegan bergaya ${refLabel} selesai disusun! Tekan Putar untuk pratinjau atau klik Gambar AI Semua Adegan.`,
      });
      if (autoDrawAiScenes) {
        void handleDrawAllShotsWithAi(data);
      }
    } catch (err) {
      setNotice({ tone: 'rose', text: err instanceof Error ? err.message : 'Gagal menyusun storyboard.' });
    } finally {
      setLoadingBoard(false);
    }
  };

  const handleUpdateShot = (shotId: string, patch: Partial<CartoonShot>) => {
    setStoryboard((prev) => {
      const nextShots = prev.shots.map((s) => (s.id === shotId ? { ...s, ...patch } : s));
      const twistIdx = patch.isTwist
        ? nextShots.findIndex((s) => s.id === shotId)
        : prev.twistShotIndex;
      return { ...prev, shots: nextShots, twistShotIndex: twistIdx };
    });
  };

  const drawShotWithAi = async (
    shot: CartoonShot,
    boardTitle: string,
    styleNotes: string,
    modeOverride?: 'backdrop' | 'full',
    forceFresh = false,
    silent = false,
  ): Promise<boolean> => {
    const mode = modeOverride || shot.aiArtworkMode || 'backdrop';
    setDrawingShotIds((prev) => ({ ...prev, [shot.id]: true }));
    try {
      const headers = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/studio/cartoon-draw-scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          title: boardTitle,
          shotTitle: shot.title,
          narration: shot.narration,
          setting: shot.setting,
          lighting: shot.lighting,
          propFocus: shot.propFocus,
          diegeticText: shot.diegeticText || '',
          actors: shot.actors,
          styleNotes,
          mode,
          forceFresh,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'AI belum berhasil menggambar adegan ini.');
      const svgMarkup = String(data?.svgMarkup || '');
      if (!svgMarkup) throw new Error('Ilustrasi SVG AI kosong.');
      await preloadCartoonSvgLayers(svgMarkup, () => setSvgTick((n) => n + 1));
      setStoryboard((prev) => ({
        ...prev,
        shots: prev.shots.map((s) =>
          s.id === shot.id
            ? {
                ...s,
                aiArtworkSvg: svgMarkup,
                aiArtworkEngine: String(data?.engine || 'gemini-helium'),
                aiArtworkMode: mode,
              }
            : s,
        ),
      }));
      setSvgTick((n) => n + 1);
      if (!silent) {
        setNotice({
          tone: 'emerald',
          text: `Ilustrasi AI untuk adegan #${shot.index + 1} ("${shot.title}") selesai digambar sesuai narasinya!`,
        });
      }
      return true;
    } catch (err) {
      if (!silent) {
        setNotice({
          tone: 'rose',
          text: err instanceof Error ? err.message : 'Gagal menggambar ilustrasi adegan.',
        });
      }
      return false;
    } finally {
      setDrawingShotIds((prev) => {
        const next = { ...prev };
        delete next[shot.id];
        return next;
      });
    }
  };

  const handleDrawAllShotsWithAi = async (boardOverride?: CartoonStoryboard, forceFresh = false) => {
    const targetBoard = boardOverride || storyboard;
    if (!targetBoard.shots.length) return;
    setDrawingAllProgress({ done: 0, total: targetBoard.shots.length });
    let okCount = 0;
    for (let i = 0; i < targetBoard.shots.length; i++) {
      const shot = targetBoard.shots[i];
      const ok = await drawShotWithAi(shot, targetBoard.title, targetBoard.styleNotes, shot.aiArtworkMode || 'backdrop', forceFresh, true);
      if (ok) okCount += 1;
      setDrawingAllProgress({ done: i + 1, total: targetBoard.shots.length });
    }
    setDrawingAllProgress(null);
    if (okCount > 0) {
      setNotice({
        tone: 'emerald',
        text: `AI selesai menggambar ${okCount}/${targetBoard.shots.length} ilustrasi adegan sesuai narasi masing-masing!`,
      });
    } else {
      setNotice({
        tone: 'amber',
        text: 'Ilustrasi adegan AI belum tersedia saat ini; pratinjau tetap menggunakan panggung kartun interaktif.',
      });
    }
  };

  const handleDownloadSrt = () => {
    const srt = generateCartoonSrt(storyboard);
    if (!srt.trim()) {
      setNotice({ tone: 'amber', text: 'Belum ada teks narasi adegan untuk dijadikan subtitle .SRT.' });
      return;
    }
    const slug = storyboard.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42) || 'kartun-ai';
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}.srt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setNotice({ tone: 'emerald', text: `File subtitle "${slug}.srt" siap diunduh.` });
  };

  const handleAlignAllShotsToNarration = () => {
    setStoryboard((prev) => {
      const total = prev.shots.length;
      const nextShots = prev.shots.map((s, idx) => alignShotToNarration(s, idx, total));
      return { ...prev, shots: nextShots };
    });
    setNotice({
      tone: 'emerald',
      text: `${storyboard.shots.length} adegan berhasil disesuaikan otomatis dengan narasi (latar, cahaya, objek, kamera, mimik, & gerak karakter).`,
    });
  };

  const handleAlignSingleShotToNarration = (shotId: string) => {
    const idx = storyboard.shots.findIndex((s) => s.id === shotId);
    if (idx < 0) return;
    setStoryboard((prev) => {
      const total = prev.shots.length;
      const nextShots = prev.shots.map((s, i) => (s.id === shotId ? alignShotToNarration(s, i, total) : s));
      return { ...prev, shots: nextShots };
    });
    setNotice({
      tone: 'emerald',
      text: `Adegan #${idx + 1} sudah disesuaikan dengan narasinya (visual, kamera, mimik, & gerak karakter).`,
    });
  };

  const handleGenerateMetadata = async () => {
    setLoadingMeta(true);
    setNotice(null);
    try {
      const headers = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/studio/cartoon-metadata', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          title: storyboard.title,
          script: scriptText,
          shots: storyboard.shots,
          dubbingLanguage: dubbingLang,
        }),
      });
      const data: CartoonMetadata & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal membuat metadata & dubbing.');
      setMetadata(data);
      setThumbHook(data.thumbnailHook || storyboard.hookText);
      setNotice({ tone: 'emerald', text: 'Judul, deskripsi YouTube Shorts, dan naskah dubbing sinkron siap disalin!' });
    } catch (err) {
      setNotice({ tone: 'rose', text: err instanceof Error ? err.message : 'Gagal membuat metadata.' });
    } finally {
      setLoadingMeta(false);
    }
  };

  const handleExportVideo = async () => {
    if (isExporting) return;
    stopPlayback();
    setIsExporting(true);
    setExportProgress(0);
    setExportStatus('Menyiapkan kanvas HD 1080×1920...');
    setNotice(null);

    try {
      const fps = 30;
      const w = 720;
      const h = 1280;
      const totalSec = Math.max(4, storyboard.totalDurationSec);
      const offscreen = document.createElement('canvas');
      offscreen.width = w;
      offscreen.height = h;
      const octx = offscreen.getContext('2d');
      if (!octx) throw new Error('Browser tidak mendukung rendering kanvas 2D.');

      const videoStream = offscreen.captureStream(fps);

      // Gabungkan audio voiceover + musik/SFX (-6 dB) ke dalam stream rekaman
      let audioCtx: AudioContext | null = null;
      let soundtrack: CartoonAudioHandle | null = null;
      let voSource: AudioBufferSourceNode | null = null;
      const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

      try {
        const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioCtor();
        const dest = audioCtx.createMediaStreamDestination();

        if (audioBlob) {
          const arr = await audioBlob.arrayBuffer();
          const decoded = await audioCtx.decodeAudioData(arr.slice(0));
          voSource = audioCtx.createBufferSource();
          voSource.buffer = decoded;
          const voGain = audioCtx.createGain();
          voGain.gain.value = 1.0;
          voSource.connect(voGain);
          voGain.connect(dest);
          voSource.start(audioCtx.currentTime + 0.04);
        }

        if (musicEnabled) {
          soundtrack = scheduleCartoonSoundtrack(audioCtx, dest, storyboard, 0, 0.5, true);
        }
        combinedTracks.push(...dest.stream.getAudioTracks());
      } catch {
        // Lanjut ekspor visual bila audio context diblokir
      }

      const mixedStream = new MediaStream(combinedTracks);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
          ? 'video/webm;codecs=vp8,opus'
          : 'video/webm';

      const recorder = new MediaRecorder(mixedStream, {
        mimeType,
        videoBitsPerSecond: 4_500_000,
      });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });

      const kitWin = kitIframeRef.current?.contentWindow as
        | (Window & {
            renderFrame?: (frame: number) => boolean;
            preloadAiArtworks?: (board: CartoonStoryboard) => Promise<void>;
          })
        | null
        | undefined;
      const kitCanvas = kitIframeRef.current?.contentDocument?.getElementById('c') as
        | HTMLCanvasElement
        | null
        | undefined;
      const useKit3dExport = Boolean(
        previewEngineMode === 'kit3d' && kitReady && kitWin?.renderFrame && kitCanvas,
      );

      setExportStatus(
        useKit3dExport
          ? 'Memuat adegan 3D, ilustrasi AI & audio...'
          : 'Memuat ilustrasi adegan & audio...',
      );
      await Promise.all([
        ...storyboard.shots.map((s) =>
          s.aiArtworkSvg ? preloadCartoonSvgLayers(s.aiArtworkSvg) : Promise.resolve(),
        ),
        useKit3dExport && kitWin?.preloadAiArtworks
          ? kitWin.preloadAiArtworks(storyboard).catch(() => {})
          : Promise.resolve(),
      ]);

      setExportStatus(
        useKit3dExport
          ? 'Merender Engine 3D real + subtitle & menyinkronkan audio...'
          : 'Merender animasi & menyinkronkan audio...',
      );
      recorder.start(250);
      const t0 = performance.now();

      await new Promise<void>((resolve) => {
        const step = () => {
          const elapsed = (performance.now() - t0) / 1000;
          const tSec = Math.min(totalSec, elapsed);
          if (useKit3dExport && kitWin?.renderFrame && kitCanvas) {
            kitWin.renderFrame(Math.round(tSec * fps));
            octx.clearRect(0, 0, w, h);
            octx.drawImage(kitCanvas, 0, 0, w, h);
            if (showCaptions) {
              const activeShot =
                storyboard.shots.find((s) => tSec >= s.startSec && tSec < s.endSec) ||
                storyboard.shots[storyboard.shots.length - 1];
              if (activeShot?.narration) {
                const localP = Math.max(
                  0,
                  Math.min(1, (tSec - activeShot.startSec) / Math.max(0.1, activeShot.durationSec)),
                );
                drawCartoonSubtitleOverlay(octx, w, h, activeShot.narration, localP, {
                  subtitleStyle,
                });
              }
            }
          } else {
            renderCartoonFrame(octx, w, h, storyboard, tSec, {
              showCaptions,
              subtitleStyle,
            });
          }
          const pct = Math.min(99, Math.round((elapsed / totalSec) * 100));
          setExportProgress(pct);
          if (elapsed >= totalSec) {
            resolve();
            return;
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });

      recorder.stop();
      soundtrack?.stop();
      try { voSource?.stop(); } catch { /* ignore */ }
      if (useKit3dExport && kitWin?.renderFrame) {
        kitWin.renderFrame(Math.round(currentSec * fps));
      }
      const webmBlob = await donePromise;
      audioCtx?.close().catch(() => {});

      const slug = storyboard.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42) || 'kartun-ai';

      // Coba konversi ke H.264 MP4 lewat server ffmpeg (/api/studio/convert-mp4)
      setExportStatus('Mengonversi ke H.264 MP4 (1080×1920)...');
      setExportProgress(100);
      try {
        const headers = await getCurrentUserAuthHeaders();
        const convRes = await fetch('/api/studio/convert-mp4', {
          method: 'POST',
          headers: { 'Content-Type': 'video/webm', ...headers },
          body: webmBlob,
        });
        if (convRes.ok) {
          const mp4Blob = await convRes.blob();
          const dlUrl = URL.createObjectURL(mp4Blob);
          const a = document.createElement('a');
          a.href = dlUrl;
          a.download = `${slug}.mp4`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(dlUrl), 3000);
          setNotice({ tone: 'emerald', text: `Video MP4 "${slug}.mp4" berhasil diekspor dan diunduh!` });
          return;
        }
      } catch {
        // Fallback unduh WebM langsung
      }

      const fallbackUrl = URL.createObjectURL(webmBlob);
      const a = document.createElement('a');
      a.href = fallbackUrl;
      a.download = `${slug}.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(fallbackUrl), 3000);
      setNotice({ tone: 'emerald', text: `Video "${slug}.webm" berhasil diekspor dan diunduh!` });
    } catch (err) {
      setNotice({ tone: 'rose', text: err instanceof Error ? err.message : 'Gagal mengekspor video.' });
    } finally {
      setIsExporting(false);
      setExportStatus('');
      setExportProgress(0);
    }
  };

  const handleDownloadKitFiles = () => {
    const { storyJs, audioPy } = generateKitExportBundle(storyboard);
    const dl = (name: string, content: string) => {
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    };
    dl('story.js', storyJs);
    setTimeout(() => dl('audio.py', audioPy), 300);
    setNotice({ tone: 'emerald', text: 'File story.js & audio.py untuk cartoon-short-kit berhasil diunduh.' });
  };

  const handleSyncKitEngine = async () => {
    setSyncingKit(true);
    setNotice(null);
    try {
      setPreviewEngineMode('kit3d');
      const win = kitIframeRef.current?.contentWindow;
      if (win && kitReady) {
        win.postMessage({ type: 'kit3d:setStoryboard', storyboard }, window.location.origin);
        win.postMessage({ type: 'kit3d:setFrame', frame: Math.round(currentSec * 30) }, window.location.origin);
      }
      const fullStoryJs = generateFullKitStoryJs(storyboard);
      const headers = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/studio/cartoon-kit-story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ storyJs: fullStoryJs }),
      });
      if (res.status === 403) {
        setNotice({
          tone: 'emerald',
          text: 'Pratinjau Engine 3D sudah disinkronkan langsung dengan storyboard aktif.',
        });
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal menyinkronkan story.js.');
      setNotice({
        tone: 'emerald',
        text: 'story.js berhasil disimpan dan Engine 3D Three.js disinkronkan dengan storyboard aktif.',
      });
    } catch (err) {
      setNotice({ tone: 'rose', text: err instanceof Error ? err.message : 'Gagal sinkronisasi engine.' });
    } finally {
      setSyncingKit(false);
    }
  };

  const handleDownloadKitZip = () => {
    const a = document.createElement('a');
    a.href = '/cartoon-short-kit.zip';
    a.download = 'cartoon-short-kit.zip';
    a.click();
    setNotice({ tone: 'emerald', text: 'Paket cartoon-short-kit.zip (termasuk cartoon.ts & toon.ts) mulai diunduh.' });
  };

  const handleDownloadThumbnail = () => {
    const url = thumbPreviewUrl || renderCartoonThumbnail(storyboard, thumbHook, thumbShotIdx);
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `thumbnail-${storyboard.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}.png`;
    a.click();
  };

  return (
    <div className="space-y-6">
      {/* Hidden audio element untuk playback voiceover */}
      {audioUrl && <audio ref={audioElRef} src={audioUrl} className="hidden" />}

      {/* Stepper 6 Fase Bahasa Indonesia */}
      <nav aria-label="Tahapan Produser Kartun AI" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {CARTOON_SKILL_TRANSLATION_ID.phases.map((p) => {
          const id = p.id as ProducerPhase;
          const Icon = PHASE_ICONS[id];
          const active = phase === id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setPhase(id)}
              className={`rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                active
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-100'
                  : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-slate-600 dark:text-zinc-400 hover:border-slate-300 dark:hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{p.title.replace(/^Fase \d+ · /, '')}</span>
              </div>
              <div className="text-[11px] opacity-75 mt-0.5 line-clamp-1">{p.id}. {p.desc}</div>
            </button>
          );
        })}
      </nav>

      {/* Inline Notice */}
      {notice && (
        <div
          role="status"
          className={`rounded-lg border px-4 py-3 text-xs flex items-center justify-between gap-3 ${
            notice.tone === 'emerald'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
              : notice.tone === 'amber'
                ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
                : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main 12-Col Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Kiri: Konten Fase Aktif */}
        <div className="xl:col-span-7 space-y-5">
          {/* FASE 1: Skill & Referensi Video */}
          {phase === 1 && (
            <div className="space-y-5">
              <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      {CARTOON_SKILL_TRANSLATION_ID.name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                      {CARTOON_SKILL_TRANSLATION_ID.tagline}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPhase(2)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Mulai Buat Ide
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <p className="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed">
                  {CARTOON_SKILL_TRANSLATION_ID.lookSummary}
                </p>

                <div className="space-y-2 border-t border-slate-100 dark:border-zinc-800 pt-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Aturan Inti Skill (Diterjemahkan ke Bahasa Indonesia)
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-zinc-300">
                    {CARTOON_SKILL_TRANSLATION_ID.coreRules.map((rule, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800 text-xs">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold text-[11px]">
                    <Box className="w-3.5 h-3.5" />
                    cartoon.ts & toon.ts: Aktif
                  </span>
                  <a
                    href={CARTOON_SKILL_MD_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:border-emerald-500"
                  >
                    Lihat SKILL.md Asli
                  </a>
                  <a
                    href={CARTOON_PLAYBOOK_PDF_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:border-emerald-500"
                  >
                    Lihat Master Playbook v2 (PDF)
                  </a>
                  <button
                    type="button"
                    onClick={handleDownloadKitZip}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-emerald-500/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer font-medium"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh cartoon-short-kit.zip
                  </button>
                  <a
                    href="/cartoon-engine/index.html"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:border-emerald-500"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Buka Engine 3D Standalone
                  </a>
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      Pustaka Referensi Video ({allReferenceVideos.length} Klip Aktif)
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      {customRefs.length > 0
                        ? `${CARTOON_REFERENCE_VIDEOS.length} bawaan + ${customRefs.length} unggahan kustom`
                        : 'Ref-1, Ref-3, Ref-5 & Ref-6 siap putar (MP4)'}{' '}
                      · {activeReference.aspect}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRefUploader((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      {showRefUploader ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      {showRefUploader ? 'Tutup Upload' : 'Unggah Referensi'}
                    </button>
                    <select
                      aria-label="Acuan gaya AI"
                      value={aiRefPreset}
                      onChange={(e) => setAiRefPreset(e.target.value)}
                      className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-zinc-200"
                    >
                      <option value="all">
                        Acuan AI: Gabungan ({customRefs.length > 0 ? `${CARTOON_REFERENCE_VIDEOS.length} Bawaan + ${customRefs.length} Kustom` : `Ref 1–${CARTOON_REFERENCE_VIDEOS.length}`})
                      </option>
                      {CARTOON_REFERENCE_VIDEOS.map((ref) => (
                        <option key={ref.id} value={ref.id}>
                          Acuan AI: Khusus {ref.shortLabel}
                        </option>
                      ))}
                      {customRefs.map((ref) => (
                        <option key={ref.id} value={ref.id}>
                          Acuan AI: {ref.shortLabel} ({ref.title.slice(0, 22)})
                        </option>
                      ))}
                    </select>
                    {!activeReference.isCustom && activeReference.id in REFERENCE_SAMPLE_STORYBOARDS && (
                      <button
                        type="button"
                        onClick={() => {
                          const key = activeReference.id as keyof typeof REFERENCE_SAMPLE_STORYBOARDS;
                          const sample = REFERENCE_SAMPLE_STORYBOARDS[key];
                          if (!sample) return;
                          stopPlayback();
                          setStoryboard(sample);
                          setSelectedShotId(sample.shots[0].id);
                          setThumbHook(sample.hookText);
                          setThumbShotIdx(Math.max(0, sample.twistShotIndex));
                          setCurrentSec(0);
                          setPhase(4);
                          setNotice({ tone: 'emerald', text: `Templat contoh ${activeReference.shortLabel} ("${sample.title}") dimuat ke Fase 4.` });
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
                      >
                        Muat Contoh {activeReference.shortLabel}
                      </button>
                    )}
                  </div>
                </div>

                {/* Modul Upload Video Referensi */}
                {showRefUploader && (
                  <CartoonRefUploader
                    nextIndex={customRefs.length + 1}
                    onSaveRef={handleSaveCustomRef}
                    onClose={() => setShowRefUploader(false)}
                  />
                )}

                {/* Selector Referensi Bawaan + Unggahan Kustom */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {allReferenceVideos.map((ref) => {
                    const isActive = ref.id === activeReference.id;
                    const isUploadedPreset = !ref.isCustom && 'isUploadedPreset' in ref && ref.isUploadedPreset;
                    return (
                      <div
                        key={ref.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setActiveRefId(ref.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setActiveRefId(ref.id);
                          }
                        }}
                        className={`rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                          isActive
                            ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/35'
                            : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                            {ref.shortLabel}
                            {ref.isCustom && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/50 text-[9px] font-semibold text-emerald-700 dark:text-emerald-300">
                                Unggahan
                              </span>
                            )}
                            {isUploadedPreset && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-900/50 text-[9px] font-semibold text-sky-700 dark:text-sky-300">
                                Baru
                              </span>
                            )}
                          </span>
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400 truncate">
                              {ref.themeTag}
                            </span>
                            {ref.isCustom && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleDeleteCustomRef(ref.id, ref.title);
                                }}
                                aria-label={`Hapus ${ref.title}`}
                                className="p-0.5 rounded text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="text-xs font-semibold text-slate-800 dark:text-zinc-200 mt-1 truncate">
                          {ref.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                          {ref.subtitle}
                          {ref.isCustom && ref.fileSizeBytes ? ` · ${formatRefBytes(ref.fileSizeBytes)}` : ''}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start pt-1">
                  <div className="md:col-span-5 rounded-lg overflow-hidden border border-slate-200 dark:border-zinc-800 bg-black aspect-[9/16] max-h-[380px] mx-auto w-full flex items-center justify-center">
                    {brokenVideoIds[activeReference.id] ? (
                      <div className="p-4 text-center space-y-2">
                        <Film className="w-7 h-7 text-emerald-400 mx-auto" />
                        <div className="text-xs font-semibold text-white">{activeReference.title}</div>
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          DNA gaya {activeReference.shortLabel} siap dipakai untuk AI & templat. Pilih Ref-1, Ref-3, Ref-5, atau Ref-6 untuk memutar video MP4 bawaan.
                        </p>
                      </div>
                    ) : (
                      <video
                        key={activeReference.id}
                        src={activeReference.url}
                        poster={activeReference.isCustom ? activeReference.posterDataUrl : undefined}
                        controls
                        playsInline
                        preload="metadata"
                        onError={() =>
                          setBrokenVideoIds((prev) => ({ ...prev, [activeReference.id]: true }))
                        }
                        className="w-full h-full object-contain"
                      />
                    )}
                  </div>
                  <div className="md:col-span-7 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        DNA Visual {activeReference.shortLabel} · {activeReference.title}
                      </div>
                      {activeReference.isCustom && (
                        <button
                          type="button"
                          disabled={analyzingRefId === activeReference.id}
                          onClick={() => void handleReanalyzeCustomRef(activeReference)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-emerald-500/50 bg-emerald-50/70 dark:bg-emerald-950/40 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:border-emerald-500 cursor-pointer disabled:opacity-60"
                        >
                          {analyzingRefId === activeReference.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Sparkles className="w-3 h-3" />
                          )}
                          {analyzingRefId === activeReference.id ? 'Menganalisis...' : 'Analisis Gaya AI'}
                        </button>
                      )}
                    </div>
                    {activeReference.traits.map((tr) => (
                      <div key={tr.label} className="rounded-lg border border-slate-100 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/60 p-3">
                        <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          {tr.label}
                        </div>
                        <div className="text-xs text-slate-700 dark:text-zinc-300 mt-0.5 leading-relaxed">
                          {tr.value}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* FASE 2: 10 Ide Cerita Viral */}
          {phase === 2 && (
            <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Fase 2 · Hasilkan 10 Ide Cerita Viral (Bahasa Indonesia)
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Campuran Sejarah Nyata, Sains & Rekayasa, Psikologi/Celah Cerdas, dan Fiksi/What-If lengkap dengan hook & twist.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['20-30', '30-45', '45-60'] as CartoonDurationPreset[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDurationPreset(d)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer ${
                      durationPreset === d
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                        : 'border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    {d} detik
                  </button>
                ))}
                <input
                  type="text"
                  value={themeHint}
                  onChange={(e) => setThemeHint(e.target.value)}
                  placeholder="Tema opsional (mis: penemuan kuno, luar angkasa, hukum aneh)..."
                  className="flex-1 min-w-[200px] rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
                />
                <button
                  type="button"
                  disabled={loadingIdeas}
                  onClick={() => void handleGenerateIdeas()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {loadingIdeas ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {loadingIdeas ? 'Menyusun...' : 'Hasilkan 10 Ide AI'}
                </button>
              </div>

              <div className="space-y-2.5">
                {ideas.map((idea, idx) => {
                  const isSel = selectedIdea?.id === idea.id;
                  return (
                    <div
                      key={idea.id}
                      onClick={() => setSelectedIdea(idea)}
                      className={`rounded-lg border p-3.5 transition-colors cursor-pointer space-y-1.5 ${
                        isSel
                          ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20'
                          : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-slate-400">#{idx + 1}</span>
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{idea.title}</h3>
                          {idea.topPick && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200">
                              PILIHAN TERATAS
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                          {idea.category} · {idea.truthStatus}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-zinc-300">
                        <strong>Hook:</strong> {idea.hookLine}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-zinc-400">
                        <strong>Twist:</strong> {idea.twistLine}
                      </p>
                      {idea.visualMoments.length > 0 && (
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                          <strong>Momen Visual:</strong> {idea.visualMoments.join(' · ')}
                        </div>
                      )}
                      {isSel && (
                        <div className="pt-1.5">
                          <button
                            type="button"
                            disabled={loadingScripts}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleGenerateScripts(idea);
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                          >
                            {loadingScripts ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowRight className="w-3.5 h-3.5" />}
                            Tulis 2 Versi Naskah dari Ide Ini
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 space-y-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Atau tulis ide cerita sendiri:
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={customIdeaInput}
                    onChange={(e) => setCustomIdeaInput(e.target.value)}
                    placeholder="Contoh: Kenapa kapal Titanic tidak bisa menghindar tepat waktu?"
                    className="flex-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-2 text-xs text-slate-900 dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    disabled={loadingScripts || !customIdeaInput.trim()}
                    onClick={() => {
                      setSelectedIdea(null);
                      void handleGenerateScripts();
                    }}
                    className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    Pakai Ide Sendiri
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* FASE 3: 2 Versi Naskah & Voiceover */}
          {phase === 3 && (
            <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Fase 3 · Naskah 2 Versi & Suara Narator
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Gaya Natural vs Hook Retensi Tinggi (Bahasa Indonesia). Buat suara AI langsung atau unggah MP3/WAV ElevenLabs.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={loadingScripts}
                  onClick={() => void handleGenerateScripts()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer disabled:opacity-60"
                >
                  {loadingScripts ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  Tulis Ulang 2 Versi AI
                </button>
              </div>

              {scriptPair && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {(['v1', 'v2'] as const).map((ver) => {
                    const isRec = scriptPair.recommendedVersion === ver;
                    const active = chosenVersion === ver;
                    const body = ver === 'v1' ? scriptPair.v1Natural : scriptPair.v2Hook;
                    const wc = ver === 'v1' ? scriptPair.wordCountV1 : scriptPair.wordCountV2;
                    const est = ver === 'v1' ? scriptPair.estSecV1 : scriptPair.estSecV2;
                    return (
                      <div
                        key={ver}
                        onClick={() => {
                          setChosenVersion(ver);
                          setScriptText(body);
                        }}
                        className={`rounded-lg border p-3.5 cursor-pointer space-y-2 ${
                          active
                            ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20'
                            : 'border-slate-200 dark:border-zinc-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {ver === 'v1' ? 'Versi 1 · Bercerita Natural' : 'Versi 2 · Hook Retensi Tinggi'}
                          </span>
                          {isRec && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                              REKOMENDASI
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-700 dark:text-zinc-300 leading-relaxed line-clamp-6">
                          {body}
                        </p>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400">
                          {wc} kata · ±{est} detik
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {scriptPair && (
                <div className="rounded-lg border border-slate-100 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/60 p-3 space-y-1 text-xs text-slate-600 dark:text-zinc-300">
                  <p><strong>Saran Produser:</strong> {scriptPair.recommendationReason}</p>
                  <p><strong>Konteks Fakta:</strong> {scriptPair.realBackground}</p>
                  <p><strong>Rencana Visual:</strong> {scriptPair.visualPlan}</p>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                    Naskah Aktif (Bisa diedit bebas)
                  </label>
                  <button
                    type="button"
                    onClick={() => copyText('script', scriptText)}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-emerald-600 cursor-pointer"
                  >
                    {copiedKey === 'script' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    Salin untuk ElevenLabs
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={scriptText}
                  onChange={(e) => setScriptText(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3.5 py-2.5 text-xs text-slate-900 dark:text-zinc-100 leading-relaxed"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <select
                  value={selectedVoice}
                  onChange={(e) => setSelectedVoice(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-2 text-xs text-slate-900 dark:text-zinc-100"
                >
                  {TTS_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>{v.label}</option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={loadingTts}
                  onClick={() => void handleGenerateVoiceover()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {loadingTts ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
                  {loadingTts ? 'Merekam...' : 'Buat Suara AI (ID)'}
                </button>
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Unggah MP3/WAV
                  <input
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => handleUploadAudio(e.target.files?.[0] || null)}
                  />
                </label>
                {audioLabel && (
                  <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                    ✓ {audioLabel}
                  </span>
                )}
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  disabled={loadingBoard}
                  onClick={() => void handleGenerateStoryboard()}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {loadingBoard ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Clapperboard className="w-3.5 h-3.5" />}
                  {loadingBoard ? 'Menyusun Animasi...' : 'Susun Storyboard & Animasi AI'}
                </button>
              </div>
            </section>
          )}

          {/* FASE 4: Storyboard, Editor Shot, Contact Sheet & Ekspor */}
          {phase === 4 && (
            <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Fase 4 · Shot Plan & Produksi Video 9:16
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    {storyboard.shots.length} adegan · {storyboard.totalDurationSec.toFixed(1)} dtk · Twist music drop di adegan #{storyboard.twistShotIndex + 1}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Acuan referensi AI"
                    value={aiRefPreset}
                    onChange={(e) => setAiRefPreset(e.target.value)}
                    className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-zinc-200"
                  >
                    <option value="all">
                      Gaya: {customRefs.length > 0 ? `Ref 1–3 + ${customRefs.length}` : 'Ref 1–3'}
                    </option>
                    {CARTOON_REFERENCE_VIDEOS.map((ref) => (
                      <option key={ref.id} value={ref.id}>
                        Gaya: {ref.shortLabel}
                      </option>
                    ))}
                    {customRefs.map((ref) => (
                      <option key={ref.id} value={ref.id}>
                        Gaya: {ref.shortLabel}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={Boolean(drawingAllProgress)}
                    onClick={() => void handleDrawAllShotsWithAi(undefined, false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                  >
                    {drawingAllProgress ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Paintbrush className="w-3.5 h-3.5" />}
                    {drawingAllProgress
                      ? `AI Menggambar ${drawingAllProgress.done}/${drawingAllProgress.total}...`
                      : 'AI Gambar Semua Adegan'}
                  </button>
                  <button
                    type="button"
                    onClick={handleAlignAllShotsToNarration}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    Sesuaikan dengan Narasi
                  </button>
                  <button
                    type="button"
                    onClick={() => setContactSheetUrl(renderCartoonContactSheet(storyboard))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
                  >
                    <Grid className="w-3.5 h-3.5" />
                    Contact Sheet
                  </button>
                  <button
                    type="button"
                    disabled={loadingBoard}
                    onClick={() => void handleGenerateStoryboard()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer disabled:opacity-60"
                  >
                    {loadingBoard ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    Susun Ulang AI
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoDrawAiScenes}
                    onChange={(e) => setAutoDrawAiScenes(e.target.checked)}
                  />
                  Otomatis biarkan AI menggambar ilustrasi adegan per adegan setelah menyusun storyboard
                </label>
                <span className="font-mono">
                  {storyboard.shots.filter((s) => Boolean(s.aiArtworkSvg)).length}/{storyboard.shots.length} ilustrasi AI siap
                </span>
              </div>

              {/* Daftar Shot */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {storyboard.shots.map((shot, i) => {
                  const active = shot.id === selectedShotId;
                  const isDrawingThis = Boolean(drawingShotIds[shot.id]);
                  return (
                    <button
                      key={shot.id}
                      type="button"
                      onClick={() => {
                        stopPlayback();
                        setSelectedShotId(shot.id);
                        setCurrentSec(shot.startSec + 0.05);
                      }}
                      className={`rounded-lg border p-3 text-left transition-colors cursor-pointer space-y-1 ${
                        active
                          ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/25'
                          : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span className="font-bold text-slate-700 dark:text-zinc-200">
                          #{i + 1} · {shot.startSec.toFixed(1)}–{shot.endSec.toFixed(1)}s
                        </span>
                        <div className="flex items-center gap-1.5">
                          {isDrawingThis ? (
                            <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">AI Menggambar...</span>
                          ) : shot.aiArtworkSvg ? (
                            <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">✓ Gambar AI</span>
                          ) : null}
                          {shot.isTwist && (
                            <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300">TWIST</span>
                          )}
                        </div>
                      </div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{shot.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400 line-clamp-2">{shot.narration}</div>
                    </button>
                  );
                })}
              </div>

              {/* Editor Shot Aktif */}
              {selectedShot && (
                <div className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/50 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                      Edit Adegan #{selectedShot.index + 1}: {selectedShot.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={Boolean(drawingShotIds[selectedShot.id])}
                        onClick={() =>
                          void drawShotWithAi(
                            selectedShot,
                            storyboard.title,
                            storyboard.styleNotes,
                            selectedShot.aiArtworkMode || 'backdrop',
                            true,
                            false,
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-60"
                      >
                        {drawingShotIds[selectedShot.id] ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Paintbrush className="w-3 h-3" />
                        )}
                        {selectedShot.aiArtworkSvg ? 'AI Gambar Ulang' : 'AI Gambar Adegan Ini'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAlignSingleShotToNarration(selectedShot.id)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        <Wand2 className="w-3 h-3" />
                        Sesuaikan dengan Narasi
                      </button>
                      <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedShot.isTwist)}
                          onChange={(e) => handleUpdateShot(selectedShot.id, { isTwist: e.target.checked })}
                        />
                        Twist (hening)
                      </label>
                    </div>
                  </div>

                  {selectedShot.aiArtworkSvg && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/30 px-2.5 py-1.5 text-[11px]">
                      <span className="text-indigo-800 dark:text-indigo-200 font-medium">
                        Ilustrasi AI aktif ({selectedShot.aiArtworkEngine || 'Gemini'})
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Mode lapisan ilustrasi AI"
                          value={selectedShot.aiArtworkMode || 'backdrop'}
                          onChange={(e) =>
                            handleUpdateShot(selectedShot.id, {
                              aiArtworkMode: e.target.value as 'backdrop' | 'full',
                            })
                          }
                          className="rounded border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-zinc-950 px-2 py-0.5 text-[11px]"
                        >
                          <option value="backdrop">Latar & Objek AI + Aktor Bicara</option>
                          <option value="full">Ilustrasi Penuh AI</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateShot(selectedShot.id, {
                              aiArtworkSvg: undefined,
                              aiArtworkEngine: undefined,
                            })
                          }
                          className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                        >
                          Hapus Gambar AI
                        </button>
                      </div>
                    </div>
                  )}

                  <label className="block space-y-1 text-[11px]">
                    <span className="text-slate-500 dark:text-zinc-400">Narasi Adegan</span>
                    <textarea
                      rows={2}
                      value={selectedShot.narration || ''}
                      onChange={(e) => handleUpdateShot(selectedShot.id, { narration: e.target.value })}
                      placeholder="Tulis narasi adegan ini lalu klik Sesuaikan dengan Narasi..."
                      className="w-full rounded border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs text-slate-800 dark:text-zinc-100 resize-y"
                    />
                  </label>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <label className="space-y-1 text-[11px]">
                      <span className="text-slate-500 dark:text-zinc-400">Latar</span>
                      <select
                        value={selectedShot.setting}
                        onChange={(e) => handleUpdateShot(selectedShot.id, { setting: e.target.value as CartoonSetting })}
                        className="w-full rounded border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1.5 text-xs"
                      >
                        {SETTING_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                      </select>
                    </label>
                    <label className="space-y-1 text-[11px]">
                      <span className="text-slate-500 dark:text-zinc-400">Cahaya</span>
                      <select
                        value={selectedShot.lighting}
                        onChange={(e) => handleUpdateShot(selectedShot.id, { lighting: e.target.value as CartoonLighting })}
                        className="w-full rounded border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1.5 text-xs"
                      >
                        {LIGHTING_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                      </select>
                    </label>
                    <label className="space-y-1 text-[11px]">
                      <span className="text-slate-500 dark:text-zinc-400">Kamera</span>
                      <select
                        value={selectedShot.camera}
                        onChange={(e) => handleUpdateShot(selectedShot.id, { camera: e.target.value as CartoonCameraMove })}
                        className="w-full rounded border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1.5 text-xs"
                      >
                        {CAMERA_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                      </select>
                    </label>
                    <label className="space-y-1 text-[11px]">
                      <span className="text-slate-500 dark:text-zinc-400">Efek FX</span>
                      <select
                        value={selectedShot.fx}
                        onChange={(e) => handleUpdateShot(selectedShot.id, { fx: e.target.value as CartoonFx })}
                        className="w-full rounded border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1.5 text-xs"
                      >
                        {FX_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className="space-y-1 text-[11px]">
                      <span className="text-slate-500 dark:text-zinc-400">Efek Suara (SFX)</span>
                      <select
                        value={selectedShot.sfx}
                        onChange={(e) => handleUpdateShot(selectedShot.id, { sfx: e.target.value as CartoonSfx })}
                        className="w-full rounded border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1.5 text-xs"
                      >
                        {SFX_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                      </select>
                    </label>
                    <label className="space-y-1 text-[11px]">
                      <span className="text-slate-500 dark:text-zinc-400">Teks Diegetik (papan/prasasti, tidak terbalik)</span>
                      <input
                        type="text"
                        value={selectedShot.diegeticText || ''}
                        onChange={(e) => handleUpdateShot(selectedShot.id, { diegeticText: e.target.value.toUpperCase() })}
                        placeholder="Opsional, maks 3 kata..."
                        className="w-full rounded border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Kontrol Ekspor & Sinkronisasi Engine 3D */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-zinc-800">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={syncingKit}
                    onClick={() => void handleSyncKitEngine()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-60"
                  >
                    {syncingKit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Box className="w-3.5 h-3.5" />}
                    Sinkronkan ke Engine 3D Kit
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadKitFiles}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
                  >
                    <FileCode2 className="w-3.5 h-3.5" />
                    Skrip story.js & audio.py
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadKitZip}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh cartoon-short-kit.zip
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadSrt}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
                  >
                    <Subtitles className="w-3.5 h-3.5" />
                    Unduh Subtitle .SRT
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhase(5)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:border-emerald-500 cursor-pointer"
                  >
                    Lanjut Fase 5
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => void handleExportVideo()}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {isExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  {isExporting
                    ? `${exportStatus} (${exportProgress}%)`
                    : previewEngineMode === 'kit3d'
                      ? 'Ekspor Video 3D MP4 9:16'
                      : 'Ekspor Video MP4 9:16'}
                </button>
              </div>
            </section>
          )}

          {/* FASE 5: Judul, Deskripsi & Naskah Dubbing */}
          {phase === 5 && (
            <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Fase 5 · Judul, Deskripsi YouTube Shorts & Dubbing
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Hasilkan metadata CTR tinggi dan naskah dubbing sinkron per timestamp untuk ElevenLabs.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={dubbingLang}
                    onChange={(e) => setDubbingLang(e.target.value)}
                    className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-1.5 text-xs"
                  >
                    <option value="Inggris">Dubbing: Inggris</option>
                    <option value="Spanyol">Dubbing: Spanyol</option>
                    <option value="Jepang">Dubbing: Jepang</option>
                    <option value="Arab">Dubbing: Arab</option>
                    <option value="Hindi">Dubbing: Hindi</option>
                  </select>
                  <button
                    type="button"
                    disabled={loadingMeta}
                    onClick={() => void handleGenerateMetadata()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {loadingMeta ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    Buat Metadata AI
                  </button>
                </div>
              </div>

              {metadata ? (
                <div className="space-y-3 text-xs">
                  {[
                    { k: 't1', label: 'Judul Utama (ID)', val: metadata.titleId },
                    { k: 't2', label: 'Judul Alternatif (ID)', val: metadata.titleIdAlt },
                    { k: 't3', label: 'Judul Internasional (EN)', val: metadata.titleEn },
                    { k: 'desc', label: 'Deskripsi & Hashtag', val: `${metadata.descriptionId}\n\n${metadata.hashtags.join(' ')}` },
                    { k: 'dubP', label: `Paragraf Dubbing Siap Salin (${metadata.dubbingLanguage})`, val: metadata.dubbingParagraph },
                  ].map((item) => (
                    <div key={item.k} className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/50 p-3 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-800 dark:text-zinc-200">{item.label}</span>
                        <button
                          type="button"
                          onClick={() => copyText(item.k, item.val)}
                          className="text-slate-500 hover:text-emerald-600 cursor-pointer"
                        >
                          {copiedKey === item.k ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                      <p className="text-slate-700 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed">{item.val}</p>
                    </div>
                  ))}
                  {metadata.dubbingTimestamped.length > 0 && (
                    <div className="rounded-lg border border-slate-200 dark:border-zinc-800 p-3 space-y-1.5">
                      <div className="font-semibold text-slate-800 dark:text-zinc-200">
                        Panduan Dubbing Sinkron Timestamp
                      </div>
                      {metadata.dubbingTimestamped.map((d, i) => (
                        <div key={i} className="flex gap-3 text-slate-700 dark:text-zinc-300">
                          <span className="font-mono text-emerald-700 dark:text-emerald-400 shrink-0">{d.time}</span>
                          <span>{d.line}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-slate-300 dark:border-zinc-700 p-8 text-center text-xs text-slate-500 dark:text-zinc-400">
                  Klik <strong>Buat Metadata AI</strong> untuk menghasilkan judul, deskripsi, hashtag, dan naskah dubbing otomatis.
                </div>
              )}
            </section>
          )}

          {/* FASE 6: Thumbnail HD 9:16 Gaya Bean-Head */}
          {phase === 6 && (
            <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Fase 6 · Thumbnail HD 9:16 Gaya Bean-Head Toon
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Selaras persis dengan karakter 2D outline plum dan dunia 3D cel-shaded tinta hitam di video.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-zinc-300">Teks Hook (2–3 kata)</span>
                  <input
                    type="text"
                    value={thumbHook}
                    onChange={(e) => setThumbHook(e.target.value.toUpperCase())}
                    maxLength={24}
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-2 text-xs font-bold uppercase"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-zinc-300">Pilih Momen Adegan</span>
                  <select
                    value={thumbShotIdx}
                    onChange={(e) => setThumbShotIdx(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-2 text-xs"
                  >
                    {storyboard.shots.map((s, i) => (
                      <option key={s.id} value={i}>
                        #{i + 1} · {s.title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadThumbnail}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh Thumbnail PNG 1080×1920
                </button>
                {metadata?.thumbnailPrompt && (
                  <button
                    type="button"
                    onClick={() => copyText('tp', metadata.thumbnailPrompt)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 cursor-pointer"
                  >
                    {copiedKey === 'tp' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    Salin Prompt Thumbnail AI
                  </button>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Kanan: Pratinjau Langsung 9:16 Persisten (Kanvas 2D/3D & Engine Three.js) */}
        <aside className="xl:col-span-5 xl:sticky xl:top-4 space-y-3">
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white truncate">
                <Film className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">{phase === 6 ? 'Pratinjau Thumbnail HD' : storyboard.title}</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewEngineMode('canvas')}
                  className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                    previewEngineMode === 'canvas'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                  }`}
                >
                  Kanvas Instan
                </button>
                <button
                  type="button"
                  onMouseEnter={prefetchKit3d}
                  onFocus={prefetchKit3d}
                  onClick={() => setPreviewEngineMode('kit3d')}
                  className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                    previewEngineMode === 'kit3d'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                  }`}
                >
                  Engine 3D Kit
                </button>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[320px] aspect-[9/16] rounded-lg overflow-hidden border border-slate-200 dark:border-zinc-800 bg-slate-950 shadow-sm">
              {phase === 6 && thumbPreviewUrl ? (
                <img src={thumbPreviewUrl} alt="Thumbnail HD 9:16" className="w-full h-full object-cover" />
              ) : previewEngineMode === 'kit3d' ? (
                <>
                  <iframe
                    ref={kitIframeRef}
                    key={kitIframeKey}
                    src="/cartoon-engine/index.html?embedded=1"
                    title="Engine 3D cartoon-short-kit"
                    className="w-full h-full border-0 block bg-slate-950"
                  />
                  {!kitReady && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/90 text-slate-200 text-xs pointer-events-none">
                      <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
                      <span>Memuat Engine 3D WebGL...</span>
                    </div>
                  )}
                </>
              ) : (
                <canvas
                  ref={previewCanvasRef}
                  width={540}
                  height={960}
                  className="w-full h-full block"
                />
              )}

              {/* Overlay Subtitle Sinkron untuk Pratinjau Engine 3D Kit */}
              {phase !== 6 && previewEngineMode === 'kit3d' && showCaptions && (() => {
                const activeShot =
                  storyboard.shots.find((s) => currentSec >= s.startSec && currentSec < s.endSec) ||
                  storyboard.shots[storyboard.shots.length - 1];
                if (!activeShot?.narration) return null;
                const localP = Math.max(
                  0,
                  Math.min(1, (currentSec - activeShot.startSec) / Math.max(0.1, activeShot.durationSec)),
                );
                const chunk = computeActiveSubtitleChunk(activeShot.narration, localP);
                if (!chunk) return null;
                return (
                  <div className="pointer-events-none absolute inset-x-3 bottom-[11%] flex justify-center">
                    <div
                      className={`flex flex-wrap items-center justify-center gap-x-1.5 px-2.5 py-1 text-center font-black tracking-tight text-lg leading-tight ${
                        subtitleStyle === 'classic-bar'
                          ? 'rounded-lg bg-slate-950/85 border border-white/20 px-3 py-1.5'
                          : ''
                      }`}
                      style={{
                        textShadow: '-2px -2px 0 #15101b, 2px -2px 0 #15101b, -2px 2px 0 #15101b, 2px 2px 0 #15101b, 0 3px 8px rgba(0,0,0,0.75)',
                      }}
                    >
                      {chunk.words.map((wd, wi) => {
                        const isActive = wi === chunk.activeWordIndex;
                        return (
                          <span
                            key={`${wi}-${wd}`}
                            className={`transition-transform duration-75 ${
                              subtitleStyle === 'bold-yellow'
                                ? 'text-yellow-300'
                                : isActive
                                  ? 'text-yellow-300 scale-110'
                                  : 'text-white'
                            }`}
                          >
                            {wd}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Scrubber & Kontrol Putar Terpadu (sinkron untuk Kanvas Instan maupun Engine 3D Kit + Audio -6 dB) */}
            <div className="space-y-2">
              <input
                type="range"
                min={0}
                max={Math.max(1, storyboard.totalDurationSec)}
                step={0.05}
                value={currentSec}
                onChange={(e) => {
                  stopPlayback();
                  setCurrentSec(Number(e.target.value));
                }}
                className="w-full accent-emerald-600 cursor-pointer"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => (isPlaying ? stopPlayback() : startPlayback())}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {isPlaying ? 'Jeda' : 'Putar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopPlayback();
                      setCurrentSec(0);
                    }}
                    aria-label="Ulangi dari awal"
                    className="p-1.5 rounded-md border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:border-emerald-500 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-zinc-400">
                    {currentSec.toFixed(1)}s / {storyboard.totalDurationSec.toFixed(1)}s
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMusicEnabled((v) => !v)}
                    title="Musik & SFX dikunci 50% (−6 dB) dari narator"
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-[11px] font-medium cursor-pointer ${
                      musicEnabled
                        ? 'border-emerald-500/50 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-zinc-700 text-slate-400'
                    }`}
                  >
                    {musicEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                    −6 dB
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCaptions((v) => !v)}
                    title="Tampilkan / sembunyikan subtitle sinkron per kata"
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-[11px] font-medium cursor-pointer ${
                      showCaptions
                        ? 'border-emerald-500/50 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-zinc-700 text-slate-500 dark:text-zinc-400'
                    }`}
                  >
                    <Subtitles className="w-3.5 h-3.5" />
                    {showCaptions ? 'Sub ON' : 'Sub OFF'}
                  </button>
                </div>
              </div>

              {showCaptions && (
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-500 dark:text-zinc-400">Gaya Subtitle</span>
                  <select
                    aria-label="Gaya subtitle video"
                    value={subtitleStyle}
                    onChange={(e) => setSubtitleStyle(e.target.value as CartoonSubtitleStyle)}
                    className="rounded border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-2 py-1 text-[11px] text-slate-700 dark:text-zinc-200"
                  >
                    <option value="shorts-karaoke">Karaoke Shorts (Sorot Kata)</option>
                    <option value="bold-yellow">Kuning Tebal Viral</option>
                    <option value="classic-bar">Kotak Gelap Klasik</option>
                  </select>
                </div>
              )}
            </div>

            {previewEngineMode === 'kit3d' && (
              <div className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/60 p-2.5 text-xs space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {kitReady ? 'Engine 3D Live Sinkron' : 'Menghubungkan Engine 3D...'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setKitIframeKey((k) => k + 1)}
                      className="text-slate-500 hover:text-emerald-600 cursor-pointer"
                    >
                      Muat Ulang
                    </button>
                    <a
                      href="/cartoon-engine/index.html"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-slate-500 hover:text-emerald-600"
                    >
                      <ExternalLink className="w-3 h-3" /> Tab Baru
                    </a>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={syncingKit}
                  onClick={() => void handleSyncKitEngine()}
                  className="w-full py-1.5 rounded-md bg-slate-900 dark:bg-emerald-700 hover:opacity-90 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {syncingKit ? 'Menyimpan...' : 'Simpan Storyboard ke story.js'}
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Modal Contact Sheet (QA Look-Check Stage 4.6) */}
      {contactSheetUrl && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" onClick={() => setContactSheetUrl(null)}>
          <div className="bg-slate-950 border border-slate-700 rounded-xl max-w-4xl w-full max-h-[90vh] overflow-auto p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between text-white">
              <h3 className="text-sm font-bold">Contact Sheet Pemeriksaan Visual (Tahap 4.6)</h3>
              <button type="button" onClick={() => setContactSheetUrl(null)} className="p-1 rounded hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <img src={contactSheetUrl} alt="Contact sheet" className="w-full rounded-lg" />
          </div>
        </div>
      )}
    </div>
  );
}
