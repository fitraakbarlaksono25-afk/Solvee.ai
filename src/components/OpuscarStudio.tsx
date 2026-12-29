import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Dices,
  Download,
  FileAudio,
  Film,
  Flame,
  Grid,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Subtitles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
  Zap,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import {
  OPUSCAR_CATEGORIES,
  OPUSCAR_CREATIVE_AI_PROMPTS,
  OPUSCAR_SKILL_PACKS,
  OPUSCAR_STYLES,
  getOpuscarStyleBySlug,
  recalcOpuscarTimings,
} from '../data/opuscarCatalog';
import {
  MOTION_AI_CATEGORIES,
  MOTION_AI_TEMPLATES,
  REELS_TREND_GROUPS,
  type MotionAiTemplateCategoryId,
  type MotionAiTemplateDef,
  type ReelsTrendGroup,
  buildProjectFromMotionAiTemplate,
} from '../data/motionAiTemplates';
import {
  LEMO_BRIDGE_COMPARISON,
  LEMO_OPUSCAR_PLUGIN_META,
  LEMO_PLUGIN_MODULES,
  type LemoPluginModule,
  buildClaudeHandoffPrompt,
} from '../data/lemoOpuscarPlugin';
import {
  UPLOADED_REFERENCE_VIDEOS,
  type UploadedReferenceVideoDef,
  buildProjectFromReferenceVideo,
} from '../data/opuscarReferenceVideos';
import { buildSrtFromWords, computeWordTimingsFromText } from '../data/studioPresets';
import type {
  MotionAiAccentColor,
  MotionAiHookKind,
  MotionAiVisualKind,
  OpuscarAspect,
  OpuscarBgmPreset,
  OpuscarCameraMove,
  OpuscarCategoryId,
  OpuscarFilmProject,
  OpuscarObjectId,
  OpuscarScene,
  OpuscarSceneMood,
  OpuscarSourceRepoId,
  OpuscarSubtitleStyle,
  OpuscarTransitionId,
  OpuscarWordTiming,
} from '../types/opuscar';
import { sanitizeOpuscarSvg, svgMarkupToDataUrl } from '../utils/opuscarSvgSanitizer';
import { MOTION_AI_COLOR_SCHEMES, preloadMotionAiSvgLayers } from '../utils/motionAiCanvasEngine';
import type { StudioCapabilities } from '../types/studio';
import { getCurrentUserAuthHeaders } from '../lib/firebase';
import {
  type LiveBgmController,
  scheduleOpuscarBgmTrack,
  scheduleOpuscarFoleyTrack,
  startLiveOpuscarBgm,
  triggerOpuscarSfx,
} from '../utils/opuscarAudio';
import {
  type OpuscarBurst,
  getAspectDimensions,
  renderOpuscarContactSheet,
  renderOpuscarFrame,
} from '../utils/opuscarRenderer';

type StudioStep = 'idea' | 'edit' | 'export';
type EditSubTab = 'scenes' | 'audio' | 'brand';
type InputMode = 'prompt' | 'photos';

const CAMERA_OPTIONS: Array<{ id: OpuscarCameraMove; label: string }> = [
  { id: 'static', label: 'Diam Stabil' },
  { id: 'push-in', label: 'Zoom Masuk' },
  { id: 'pull-out', label: 'Zoom Keluar' },
  { id: 'pan-left', label: 'Geser Kiri' },
  { id: 'pan-right', label: 'Geser Kanan' },
  { id: 'dolly-tilt', label: 'Dolly Miring' },
  { id: 'beat-punch', label: 'Hentak Beat' },
  { id: 'handheld-drift', label: 'Kamera Genggam' },
];

const TRANSITION_OPTIONS: Array<{ id: OpuscarTransitionId; label: string }> = [
  { id: 'cut', label: 'Potong Langsung' },
  { id: 'wipe-left', label: 'Geser Kiri' },
  { id: 'wipe-up', label: 'Geser Atas' },
  { id: 'iris-open', label: 'Buka Lingkaran' },
  { id: 'ink-bloom', label: 'Mekar Tinta' },
  { id: 'fade-smooth', label: 'Pudar Halus' },
  { id: 'flash-snap', label: 'Kilat Cepat' },
  { id: 'spin', label: 'Putar Masuk' },
];

const VISUAL_KIND_OPTIONS: Array<{ id: MotionAiVisualKind; label: string; hint: string }> = [
  { id: 'auto', label: 'Otomatis', hint: 'Ikuti ilustrasi / gaya aktif' },
  { id: 'ilustrasi', label: 'Ilustrasi Berlapis', hint: 'Tiap layer SVG muncul bertahap' },
  { id: 'kartun', label: 'Kartun Berbicara', hint: 'Rig karakter: kedip mata & gerak mulut' },
  { id: 'sinematik', label: 'Sinematik Penuh', hint: 'Latar paralaks penuh layar' },
  { id: 'angka', label: 'Angka Statistik', hint: 'Lingkaran hitung angka naik' },
  { id: 'poin', label: 'Daftar Poin Ikon', hint: 'Kartu poin dengan cakram emoji' },
  { id: 'versus', label: 'Perbandingan VS', hint: 'Dua kartu berhadapan + lencana VS' },
  { id: 'grafik', label: 'Grafik Batang', hint: 'Bar perbandingan beranimasi' },
  { id: 'urutan', label: 'Urutan Langkah', hint: 'Linimasa bernomor atau tahun' },
  { id: 'kutipan', label: 'Kutipan Tegas', hint: 'Tipografi kutipan kata demi kata' },
  { id: 'chat', label: 'Gelembung Chat', hint: 'Percakapan bertahap + indikator ketik' },
  { id: 'checklist', label: 'Checklist Centang', hint: 'Daftar centang beranimasi satu per satu' },
  { id: 'emoji', label: 'Ikon Emoji Besar', hint: 'Emblem emoji mengapung' },
];

const HOOK_KIND_OPTIONS: Array<{ id: MotionAiHookKind; label: string }> = [
  { id: 'none', label: 'Tanpa Hook' },
  { id: 'stiker', label: 'Stiker Miring' },
  { id: 'headline', label: 'Headline Kontras' },
  { id: 'tiktok', label: 'Sorot TikTok' },
  { id: 'glitch', label: 'Glitch RGB' },
  { id: 'banner', label: 'Banner Jatuh' },
  { id: 'ketik', label: 'Mesin Ketik' },
];

const OBJECT_OPTIONS: Array<{ id: OpuscarObjectId; label: string }> = [
  { id: 'trading-candlestick', label: 'Grafik Candlestick' },
  { id: 'bot-radar', label: 'Radar Otomatis' },
  { id: 'shield-vault', label: 'Perisai Keamanan' },
  { id: 'balance-scale', label: 'Timbangan Risiko' },
  { id: 'checklist-board', label: 'Papan Checklist' },
  { id: 'rocket-ipo', label: 'Roket Pertumbuhan' },
  { id: 'bar-growth', label: 'Grafik Batang + Koin' },
  { id: 'laptop-ui', label: 'Layar Laptop' },
  { id: 'server-lock', label: 'Server & Gembok' },
  { id: 'brass-key', label: 'Kunci Rahasia' },
  { id: 'envelope-leak', label: 'Amplop Pesan' },
  { id: 'radar-globe', label: 'Globe Dunia' },
  { id: 'hourglass-time', label: 'Jam Pasir Waktu' },
  { id: 'magnifier-lens', label: 'Kaca Pembesar' },
  { id: 'microchip-cpu', label: 'Chipset & Mesin' },
  { id: 'trophy-podium', label: 'Podium Prestasi' },
  { id: 'megaphone-viral', label: 'Megafon Viral' },
  { id: 'paper-plane', label: 'Pesawat Kertas' },
  { id: 'mountain-sun', label: 'Gunung & Matahari' },
  { id: 'lantern-glow', label: 'Lentera Malam' },
  { id: 'rice-cooker-cutaway', label: 'Belah Rice Cooker 3D' },
  { id: 'magnet-spring-switch', label: 'Magnet & Pegas Sakelar' },
  { id: 'piston-engine-cutaway', label: 'Belah Mesin Piston' },
  { id: 'battery-cell-cutaway', label: 'Belah Baterai Li-ion' },
  { id: 'camera-lens-cutaway', label: 'Belah Lensa Kamera' },
  { id: 'circuit-relay-cutaway', label: 'Belah Relai Listrik' },
  { id: 'jet-turbine-cutaway', label: 'Belah Turbin Jet' },
  { id: 'submarine-hull-cutaway', label: 'Belah Kapal Selam' },
  { id: 'watch-tourbillon-cutaway', label: 'Belah Jam Tourbillon' },
  { id: 'neural-brain-mesh', label: 'Jaringan Saraf AI' },
  { id: 'black-hole-vortex', label: 'Lubang Hitam' },
  { id: 'dna-helix', label: 'Heliks DNA Berputar' },
  { id: 'solar-orbit', label: 'Tata Surya & Planet' },
  { id: 'heart-pulse', label: 'Detak Jantung & ECG' },
  { id: 'compass-map', label: 'Kompas & Peta Rute' },
  { id: 'book-spark', label: 'Buku Ajaib & Percikan' },
  { id: 'quiz-burst', label: 'Kuis & Bintang Kejutan' },
  { id: 'clapper-reel', label: 'Clapperboard & Film' },
  { id: 'crescent-mosque', label: 'Bulan Sabit & Kubah' },
  { id: 'price-tag-boom', label: 'Label Promo & Diskon' },
  { id: 'chef-pot', label: 'Panci Kuliner & Aroma' },
  { id: 'paw-nature', label: 'Jejak Hewan & Alam' },
  { id: 'ghost-lantern', label: 'Lentera Misteri' },
  { id: 'soccer-pitch', label: 'Bola & Lapangan' },
  { id: 'coin-stack-flow', label: 'Tumpukan Koin & Arus' },
  { id: 'gamepad-retro', label: 'Stik Game Retro' },
  { id: 'brain-spark', label: 'Otak Ide & Bohlam' },
  { id: 'island-versus', label: 'Pulau Versus (10 vs 1)' },
  { id: 'dividend-wheel', label: 'Roda Dividen 12 Bulan' },
  { id: 'broker-flow-split', label: 'Alur Broker A/B-Book' },
  { id: 'none', label: 'Tanpa Objek' },
];

const SFX_OPTIONS: Array<{ id: OpuscarScene['sfxCue']; label: string }> = [
  { id: 'tick', label: 'Detik' },
  { id: 'whoosh', label: 'Whoosh' },
  { id: 'stamp', label: 'Hentak' },
  { id: 'chime', label: 'Denting' },
  { id: 'beep', label: 'Beep' },
  { id: 'none', label: 'Hening' },
];

const VOICE_OPTIONS = [
  { id: 'Charon', label: 'Charon — Tenang & Editorial' },
  { id: 'Kore', label: 'Kore — Jernih & Ramah' },
  { id: 'Puck', label: 'Puck — Kreator Santai' },
  { id: 'Fenrir', label: 'Fenrir — Tegas & Berat' },
  { id: 'Zephyr', label: 'Zephyr — Cerita Halus' },
];

const ASPECT_OPTIONS: Array<{ id: OpuscarAspect; label: string; hint: string; hd: string }> = [
  { id: '9:16', label: '9:16', hint: 'TikTok · Reels · Shorts', hd: '1080×1920' },
  { id: '1:1', label: '1:1', hint: 'Feed Instagram', hd: '1080×1080' },
  { id: '16:9', label: '16:9', hint: 'YouTube Landscape', hd: '1280×720' },
];

const SUBTITLE_STYLES: Array<{ id: OpuscarSubtitleStyle; label: string; desc: string }> = [
  { id: 'auto', label: 'Otomatis', desc: 'Menyesuaikan template aktif' },
  { id: 'dinamis', label: 'Dinamis Viral', desc: 'Tebal kontras emas + aksen angka' },
  { id: 'hormozi', label: 'Hormozi Kuning', desc: '2 kata jumbo pop energi tinggi' },
  { id: 'sorot', label: 'Sorot Blok Emas', desc: 'Kotak emas bergerak di kata aktif' },
  { id: 'bubble', label: 'Kapsul Putih', desc: 'Gelembung per kata memantul halus' },
  { id: 'anton', label: 'Anton Tegas', desc: '2 kata raksasa aksen merah' },
  { id: 'komik', label: 'Komik Pop', desc: 'Kuning komik garis hitam tebal' },
  { id: 'neon', label: 'Neon Glow', desc: 'Miring hijau neon berpendar' },
  { id: 'gaming', label: 'Gaming Cyan', desc: 'Miring cyan glow kontras tinggi' },
  { id: 'spidol', label: 'Spidol Hangat', desc: 'Huruf santai dengan penekanan emas' },
  { id: 'podcast', label: 'Podcast Rapi', desc: '5 kata bersih dengan bayangan halus' },
  { id: 'karaoke-pop', label: 'Karaoke Kuning', desc: 'Tebal kontras, kata aktif pop' },
  { id: 'karaoke-pill', label: 'Kapsul Kata', desc: 'Satu kata hidup per ketukan' },
  { id: 'highlight-box', label: 'Sorotan Warna', desc: 'Kotak aksen bergerak per kata' },
  { id: 'classic-bar', label: 'Baris Gelap', desc: 'Kapsul gelap rapi mudah dibaca' },
  { id: 'frost-glass', label: 'Kaca Terang', desc: 'Latar buram terang elegan' },
  { id: 'outline-bold', label: 'Garis Tegas', desc: 'Putih outline hitam viral' },
  { id: 'editorial-rule', label: 'Garis Editorial', desc: 'Rata kiri bergaya dokumenter' },
  { id: 'minimal-clean', label: 'Minimalis', desc: 'Teks bersih tanpa kotak' },
  { id: 'kinetic-rgb', label: 'Kinetik RGB', desc: 'Aksen kromatik energi tinggi' },
  { id: 'rpg-box', label: 'Kotak Dialog', desc: 'Gaya cerita retro pixel' },
  { id: 'terminal-log', label: 'Log Terminal', desc: 'Monospace bergaya teknologi' },
  { id: 'selection-box', label: 'Kotak Seleksi', desc: 'Bingkai sudut ala desainer' },
];

const QUICK_TEMPLATE_IDS = [
  'ig-kinetic-3s',
  'ig-chat-drama',
  'ig-pov-hook',
  'fakta-unik',
  'teknologi-dan-ai',
  'keuangan',
];

interface UploadedPhotoItem {
  id: string;
  name: string;
  url: string;
  img: HTMLImageElement;
}

interface OpuscarStudioProps {
  capabilities: StudioCapabilities | null;
  incomingScript?: string | null;
  onConsumeIncomingScript?: () => void;
}

export function OpuscarStudio({
  capabilities,
  incomingScript,
  onConsumeIncomingScript,
}: OpuscarStudioProps) {
  const [step, setStep] = useState<StudioStep>('idea');
  const [editTab, setEditTab] = useState<EditSubTab>('scenes');
  const [inputMode, setInputMode] = useState<InputMode>('prompt');

  const initialTemplate = useMemo(
    () => MOTION_AI_TEMPLATES.find((t) => t.id === 'fakta-unik') || MOTION_AI_TEMPLATES[0],
    [],
  );

  const [project, setProject] = useState<OpuscarFilmProject>(() =>
    buildProjectFromMotionAiTemplate(
      MOTION_AI_TEMPLATES.find((t) => t.id === 'fakta-unik') || MOTION_AI_TEMPLATES[0],
      '9:16',
    ),
  );
  const [selectedSceneId, setSelectedSceneId] = useState<string>(() => project.scenes[0]?.id || 'mai-fakta-unik-1');
  const [currentSec, setCurrentSec] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  // MotionAI template gallery filters
  const [tplCategory, setTplCategory] = useState<'all' | MotionAiTemplateCategoryId>('all');
  const [tplDuration, setTplDuration] = useState<'all' | 15 | 30 | 45 | 60>('all');
  const [tplSearch, setTplSearch] = useState<string>('');
  const [trendGroupFilter, setTrendGroupFilter] = useState<'all' | ReelsTrendGroup>('all');
  const [activeTemplateId, setActiveTemplateId] = useState<string>('fakta-unik');
  const [showOpuscarStyles, setShowOpuscarStyles] = useState<boolean>(false);

  // Advanced style gallery filters
  const [styleCategory, setStyleCategory] = useState<'all' | OpuscarCategoryId>('all');
  const [styleSearch, setStyleSearch] = useState<string>('');
  const [showAllStyles, setShowAllStyles] = useState<boolean>(false);

  // Input & media state
  const [topicInput, setTopicInput] = useState<string>(initialTemplate.sampleTopic);
  const [scriptInput, setScriptInput] = useState<string>(() => project.fullNarration);
  const [selectedVoice, setSelectedVoice] = useState<string>(initialTemplate.voice);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioDuration, setAudioDuration] = useState<number>(0);
  const [audioSourceLabel, setAudioSourceLabel] = useState<string | null>(null);
  const [customBgmUrl, setCustomBgmUrl] = useState<string | null>(null);
  const [customBgmBlob, setCustomBgmBlob] = useState<Blob | null>(null);
  const [customBgmName, setCustomBgmName] = useState<string | null>(null);

  // Brand logo & 1-10 uploaded photos
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const [uploadedPhotos, setUploadedPhotos] = useState<UploadedPhotoItem[]>([]);

  // Generation & export state
  const [isDirecting, setIsDirecting] = useState<boolean>(false);
  const [isRunningBundle, setIsRunningBundle] = useState<boolean>(false);
  const [isAiSpontaneousActive, setIsAiSpontaneousActive] = useState<boolean>(false);
  const [isGeneratingTts, setIsGeneratingTts] = useState<boolean>(false);
  const [isTranscribing, setIsTranscribing] = useState<boolean>(false);
  const [isRecordingMic, setIsRecordingMic] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportPhase, setExportPhase] = useState<'idle' | 'rendering' | 'converting'>('idle');
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [exportHd, setExportHd] = useState<boolean>(true);
  const [motionEnergy, setMotionEnergy] = useState<'calm' | 'dynamic' | 'extreme'>(initialTemplate.motionEnergy);
  const [layoutMode, setLayoutMode] = useState<'auto' | 'cinematic' | 'card'>('auto');
  const [subtitleStyle, setSubtitleStyle] = useState<OpuscarSubtitleStyle>(initialTemplate.subtitleStyle);
  const [directorSpeedMode, setDirectorSpeedMode] = useState<'fast' | 'quality'>('fast');
  const [copiedScript, setCopiedScript] = useState<boolean>(false);
  const [generatingSvgSceneIds, setGeneratingSvgSceneIds] = useState<Record<string, boolean>>({});
  const [svgBatchProgress, setSvgBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const [customSvgImages, setCustomSvgImages] = useState<Record<string, HTMLImageElement>>({});
  const customSvgUrlsRef = useRef<Record<string, string>>({});

  // Lemo-Opuscar Plugin Adapter (Claude -> Solvee native bridge)
  const [showPluginPanel, setShowPluginPanel] = useState<boolean>(false);
  const [enabledPluginModules, setEnabledPluginModules] = useState<Array<LemoPluginModule['id']>>([
    'skill',
    'director',
    'technique',
    'style',
  ]);
  const [copiedPluginPrompt, setCopiedPluginPrompt] = useState<boolean>(false);
  const [copiedInstallCmd, setCopiedInstallCmd] = useState<boolean>(false);
  const [activeRefVideoId, setActiveRefVideoId] = useState<string | null>(null);
  const [previewRefVideo, setPreviewRefVideo] = useState<UploadedReferenceVideoDef | null>(null);

  const [contactSheetUrl, setContactSheetUrl] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'emerald' | 'amber' | 'rose'; text: string } | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const bgmAudioElRef = useRef<HTMLAudioElement | null>(null);
  const liveBgmCtrlRef = useRef<LiveBgmController | null>(null);
  const liveAudioCtxRef = useRef<AudioContext | null>(null);
  const lastSfxSceneRef = useRef<string | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTickRef = useRef<number>(0);
  const currentSecRef = useRef<number>(0);
  const audioDurationRef = useRef<number>(0);
  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const burstsRef = useRef<OpuscarBurst[]>([]);
  const fxRafRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recStartedAtRef = useRef<number>(0);

  const activeStyle = useMemo(() => getOpuscarStyleBySlug(project.styleSlug), [project.styleSlug]);
  const previewDims = useMemo(() => getAspectDimensions(project.aspect, false), [project.aspect]);
  const exportDims = useMemo(() => getAspectDimensions(project.aspect, exportHd), [project.aspect, exportHd]);
  const photoImageElements = useMemo(() => uploadedPhotos.map((p) => p.img), [uploadedPhotos]);

  const activeScene = useMemo(() => {
    const found = project.scenes.find((s) => currentSec >= s.startSec && currentSec < s.endSec);
    return found || project.scenes[project.scenes.length - 1] || project.scenes[0];
  }, [project.scenes, currentSec]);

  const selectedScene = useMemo(() => {
    return project.scenes.find((s) => s.id === selectedSceneId) || project.scenes[0];
  }, [project.scenes, selectedSceneId]);

  const filteredStyles = useMemo(() => {
    const q = styleSearch.trim().toLowerCase();
    const list = OPUSCAR_STYLES.filter((s) => {
      if (styleCategory !== 'all' && s.category !== styleCategory) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        s.categoryLabel.toLowerCase().includes(q) ||
        s.tagline.toLowerCase().includes(q) ||
        s.engine.toLowerCase().includes(q)
      );
    });
    if (!showAllStyles && styleCategory === 'all' && !q) {
      const featured = list.filter((s) => s.featured);
      return featured.length > 0 ? featured.slice(0, 12) : list.slice(0, 12);
    }
    return list;
  }, [styleCategory, styleSearch, showAllStyles]);

  const trendingReelTemplates = useMemo(
    () => MOTION_AI_TEMPLATES.filter((t) => t.isTrendingReel),
    [],
  );

  const filteredTrendingReels = useMemo(() => {
    if (trendGroupFilter === 'all') return trendingReelTemplates;
    return trendingReelTemplates.filter((t) => t.trendGroup === trendGroupFilter);
  }, [trendingReelTemplates, trendGroupFilter]);

  const filteredMotionAiTemplates = useMemo(() => {
    const q = tplSearch.trim().toLowerCase();
    return MOTION_AI_TEMPLATES.filter((t) => {
      if (tplCategory !== 'all' && t.category !== tplCategory) return false;
      if (tplDuration !== 'all' && t.durationSec !== tplDuration) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.categoryLabel.toLowerCase().includes(q) ||
        t.styleLabel.toLowerCase().includes(q) ||
        t.musicLabel.toLowerCase().includes(q)
      );
    });
  }, [tplCategory, tplDuration, tplSearch]);

  useEffect(() => {
    if (incomingScript && incomingScript.trim()) {
      setScriptInput(incomingScript.trim());
      setStep('edit');
      setEditTab('scenes');
      setNotice({
        tone: 'emerald',
        text: 'Naskah dari Studio Video Influencer berhasil dimuat. Anda bisa langsung menyusun video atau mengedit tiap adegan.',
      });
      onConsumeIncomingScript?.();
    }
  }, [incomingScript, onConsumeIncomingScript]);

  useEffect(() => {
    currentSecRef.current = currentSec;
  }, [currentSec]);

  useEffect(() => {
    audioDurationRef.current = audioDuration;
  }, [audioDuration]);

  useEffect(() => {
    return () => {
      if (audioUrl && audioUrl.startsWith('blob:')) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  useEffect(() => {
    return () => {
      if (customBgmUrl && customBgmUrl.startsWith('blob:')) URL.revokeObjectURL(customBgmUrl);
    };
  }, [customBgmUrl]);

  useEffect(() => {
    return () => {
      if (logoUrl && logoUrl.startsWith('blob:')) URL.revokeObjectURL(logoUrl);
    };
  }, [logoUrl]);

  const uploadedPhotosRef = useRef<UploadedPhotoItem[]>([]);
  useEffect(() => {
    uploadedPhotosRef.current = uploadedPhotos;
  }, [uploadedPhotos]);

  useEffect(() => {
    return () => {
      uploadedPhotosRef.current.forEach((item) => {
        if (item.url.startsWith('blob:')) URL.revokeObjectURL(item.url);
      });
      liveBgmCtrlRef.current?.stop();
      if (liveAudioCtxRef.current && liveAudioCtxRef.current.state !== 'closed') {
        void liveAudioCtxRef.current.close().catch(() => {});
      }
      if (fxRafRef.current !== null) cancelAnimationFrame(fxRafRef.current);
    };
  }, []);

  useEffect(() => {
    const activeIds = new Set(project.scenes.map((s) => s.id));
    let cancelled = false;

    setCustomSvgImages((prev) => {
      let changed = false;
      const next = { ...prev };
      Object.keys(next).forEach((id) => {
        if (!activeIds.has(id)) {
          delete next[id];
          delete customSvgUrlsRef.current[id];
          changed = true;
        }
      });
      return changed ? next : prev;
    });

    project.scenes.forEach((sc) => {
      if (!sc.customSvgMarkup) {
        if (customSvgUrlsRef.current[sc.id]) {
          delete customSvgUrlsRef.current[sc.id];
          setCustomSvgImages((prev) => {
            if (!prev[sc.id]) return prev;
            const next = { ...prev };
            delete next[sc.id];
            return next;
          });
        }
        return;
      }
      const clean = sanitizeOpuscarSvg(sc.customSvgMarkup);
      if (!clean) return;
      preloadMotionAiSvgLayers(clean);
      const dataUrl = svgMarkupToDataUrl(clean);
      if (customSvgUrlsRef.current[sc.id] === dataUrl) return;
      customSvgUrlsRef.current[sc.id] = dataUrl;
      const img = new Image();
      img.onload = () => {
        if (cancelled) return;
        setCustomSvgImages((prev) => ({ ...prev, [sc.id]: img }));
      };
      img.src = dataUrl;
    });

    return () => {
      cancelled = true;
    };
  }, [project.scenes]);

  const drawLivePreview = useCallback(
    (secOverride?: number) => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      renderOpuscarFrame(
        ctx,
        { ...project, subtitleStyle },
        secOverride ?? currentSecRef.current,
        canvas.width,
        canvas.height,
        {
          energy: motionEnergy,
          layoutMode,
          subtitleStyle,
          logoImage: logoImg,
          photoImages: photoImageElements,
          customSvgImages,
          pointerX: pointerRef.current.x,
          pointerY: pointerRef.current.y,
          bursts: burstsRef.current,
        },
      );
    },
    [project, motionEnergy, layoutMode, subtitleStyle, logoImg, photoImageElements, customSvgImages],
  );

  useEffect(() => {
    currentSecRef.current = currentSec;
    drawLivePreview(currentSec);
  }, [project, currentSec, previewDims, motionEnergy, layoutMode, subtitleStyle, logoImg, photoImageElements, customSvgImages, drawLivePreview]);

  const ensureFxLoop = useCallback(() => {
    if (fxRafRef.current !== null) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (burstsRef.current.length > 0) {
        burstsRef.current = burstsRef.current
          .map((b) => ({ ...b, age: b.age + dt }))
          .filter((b) => b.age < 0.9);
      }
      drawLivePreview();
      if (burstsRef.current.length > 0) {
        fxRafRef.current = requestAnimationFrame(tick);
      } else {
        fxRafRef.current = null;
      }
    };
    fxRafRef.current = requestAnimationFrame(tick);
  }, [drawLivePreview]);

  const getOrCreateAudioCtx = useCallback(() => {
    if (!liveAudioCtxRef.current || liveAudioCtxRef.current.state === 'closed') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) liveAudioCtxRef.current = new AC();
    }
    if (liveAudioCtxRef.current && liveAudioCtxRef.current.state === 'suspended') {
      void liveAudioCtxRef.current.resume().catch(() => {});
    }
    return liveAudioCtxRef.current;
  }, []);

  useEffect(() => {
    if (!isPlaying || !project.enableFoley || !activeScene) return;
    if (lastSfxSceneRef.current === activeScene.id) return;
    lastSfxSceneRef.current = activeScene.id;
    const ctx = getOrCreateAudioCtx();
    if (ctx) {
      triggerOpuscarSfx(ctx, ctx.destination, activeScene.sfxCue, activeStyle.soundProfile, project.foleyVolume);
    }
  }, [isPlaying, activeScene, project.enableFoley, project.foleyVolume, activeStyle.soundProfile, getOrCreateAudioCtx]);

  useEffect(() => {
    liveBgmCtrlRef.current?.stop();
    liveBgmCtrlRef.current = null;
    if (bgmAudioElRef.current) {
      bgmAudioElRef.current.volume = Math.max(0, Math.min(1, project.bgmVolume));
    }

    if (!isPlaying || !project.enableBgm || project.bgmPreset === 'none') {
      if (bgmAudioElRef.current && !bgmAudioElRef.current.paused) bgmAudioElRef.current.pause();
      return;
    }

    if (customBgmUrl && bgmAudioElRef.current) {
      try {
        bgmAudioElRef.current.currentTime = currentSecRef.current % Math.max(1, bgmAudioElRef.current.duration || 30);
        void bgmAudioElRef.current.play().catch(() => {});
      } catch {
        // ignore autoplay block
      }
      return;
    }

    const ctx = getOrCreateAudioCtx();
    if (ctx) {
      liveBgmCtrlRef.current = startLiveOpuscarBgm(ctx, project.bgmPreset, activeStyle.soundProfile, project.bgmVolume);
    }
    return () => {
      liveBgmCtrlRef.current?.stop();
      liveBgmCtrlRef.current = null;
    };
  }, [isPlaying, project.enableBgm, project.bgmPreset, activeStyle.soundProfile, customBgmUrl, getOrCreateAudioCtx]);

  useEffect(() => {
    liveBgmCtrlRef.current?.setVolume(project.bgmVolume);
    if (bgmAudioElRef.current) {
      bgmAudioElRef.current.volume = Math.max(0, Math.min(1, project.bgmVolume));
    }
  }, [project.bgmVolume]);

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (audioElRef.current && !audioElRef.current.paused) audioElRef.current.pause();
      if (bgmAudioElRef.current && !bgmAudioElRef.current.paused) bgmAudioElRef.current.pause();
      lastSfxSceneRef.current = null;
      return;
    }

    lastTickRef.current = performance.now();
    if (audioElRef.current && audioUrl) {
      try {
        if (Math.abs(audioElRef.current.currentTime - currentSecRef.current) > 0.2) {
          audioElRef.current.currentTime = Math.min(currentSecRef.current, audioDuration || project.totalDurationSec);
        }
        void audioElRef.current.play().catch(() => {});
      } catch {
        // Autoplay fallback
      }
    }

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTickRef.current) / 1000);
      lastTickRef.current = now;
      let next = currentSecRef.current + dt;
      if (audioElRef.current && audioUrl && !audioElRef.current.paused) {
        next = audioElRef.current.currentTime;
      }
      if (next >= project.totalDurationSec) {
        setCurrentSec(project.totalDurationSec);
        setIsPlaying(false);
        return;
      }
      setCurrentSec(next);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, audioUrl, audioDuration, project.totalDurationSec]);

  const handleTogglePlay = () => {
    if (!isPlaying) {
      if (currentSec >= project.totalDurationSec - 0.05) {
        setCurrentSec(0);
        currentSecRef.current = 0;
        if (audioElRef.current && audioUrl) audioElRef.current.currentTime = 0;
      }
      if (project.enableFoley) getOrCreateAudioCtx();
    }
    setIsPlaying((p) => !p);
  };

  const handleScrub = (nextSec: number) => {
    const clamped = Math.max(0, Math.min(project.totalDurationSec, nextSec));
    setCurrentSec(clamped);
    currentSecRef.current = clamped;
    if (audioElRef.current && audioUrl) {
      audioElRef.current.currentTime = Math.min(clamped, audioDuration || clamped);
    }
  };

  const handleSelectStyle = (slug: string) => {
    const style = getOpuscarStyleBySlug(slug);
    setProject((prev) => ({ ...prev, styleSlug: style.slug }));
    if (project.enableFoley) {
      const ctx = getOrCreateAudioCtx();
      if (ctx) {
        triggerOpuscarSfx(ctx, ctx.destination, 'tick', style.soundProfile, Math.min(0.4, project.foleyVolume));
      }
    }
  };

  const handleUploadPhotos = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = Math.max(0, 10 - uploadedPhotos.length);
    if (remaining === 0) {
      setNotice({ tone: 'amber', text: 'Maksimal 10 foto untuk satu video. Hapus salah satu foto jika ingin mengganti.' });
      return;
    }
    const picked = Array.from(files).slice(0, remaining);
    picked.forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        setUploadedPhotos((prev) => {
          if (prev.length >= 10) {
            URL.revokeObjectURL(url);
            return prev;
          }
          return [...prev, { id: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name: file.name, url, img }];
        });
      };
      img.onerror = () => URL.revokeObjectURL(url);
      img.src = url;
    });
    setNotice({ tone: 'emerald', text: `${picked.length} foto ditambahkan ke latar video dengan efek gerak halus.` });
  };

  const handleRemovePhoto = (id: string) => {
    setUploadedPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target && target.url.startsWith('blob:')) URL.revokeObjectURL(target.url);
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleUploadLogo = (file: File | null) => {
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setLogoUrl((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return url;
      });
      setLogoImg(img);
      setNotice({ tone: 'emerald', text: `Logo "${file.name}" terpasang di sudut kiri atas video.` });
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  const handleClearLogo = () => {
    setLogoUrl((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return null;
    });
    setLogoImg(null);
  };

  const handleUpdateScene = (id: string, patch: Partial<OpuscarScene>) => {
    setProject((prev) => {
      const updated = prev.scenes.map((s) => (s.id === id ? { ...s, ...patch } : s));
      const calc = recalcOpuscarTimings(updated);
      return { ...prev, ...calc };
    });
  };

  const handleAddScene = () => {
    const newId = `op-${Date.now()}`;
    const nextIdx = project.scenes.length + 1;
    const newScene: OpuscarScene = {
      id: newId,
      chapter: `${String(nextIdx).padStart(2, '0')} · ADEGAN`,
      kicker: 'POIN BARU',
      headline: 'Tambahkan pesan singkat untuk adegan ini.',
      highlightWord: 'pesan singkat',
      subline: 'Satu ide per adegan agar penonton tetap fokus.',
      narration: 'Tulis kalimat narasi singkat yang nyambung dengan visual di layar.',
      durationSec: 4.0,
      startSec: project.totalDurationSec,
      endSec: project.totalDurationSec + 4.0,
      camera: 'push-in',
      transition: 'wipe-up',
      objectPrimary: 'magnifier-lens',
      objectSecondary: 'none',
      objectLabel: 'DETAIL',
      cardTitle: '',
      cardRows: [],
      sfxCue: 'tick',
    };
    setProject((prev) => ({ ...prev, ...recalcOpuscarTimings([...prev.scenes, newScene]) }));
    setSelectedSceneId(newId);
  };

  const handleDeleteScene = (id: string) => {
    if (project.scenes.length <= 1) return;
    setProject((prev) => {
      const filtered = prev.scenes.filter((s) => s.id !== id);
      if (selectedSceneId === id) setSelectedSceneId(filtered[0].id);
      return { ...prev, ...recalcOpuscarTimings(filtered) };
    });
  };

  const handleSelectMotionAiTemplate = (tpl: MotionAiTemplateDef) => {
    setIsPlaying(false);
    const targetAspect: OpuscarAspect = tpl.isTrendingReel ? '9:16' : project.aspect;
    const next = buildProjectFromMotionAiTemplate(tpl, targetAspect, project.handle);
    setProject(next);
    setActiveTemplateId(tpl.id);
    setActiveRefVideoId(null);
    setSelectedSceneId(next.scenes[0]?.id || '');
    setTopicInput(tpl.sampleTopic);
    setScriptInput(next.fullNarration);
    setSelectedVoice(tpl.voice);
    setSubtitleStyle(tpl.subtitleStyle);
    setMotionEnergy(tpl.motionEnergy);
    setCurrentSec(0);
    setAudioUrl((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return null;
    });
    setAudioBlob(null);
    setAudioDuration(0);
    setAudioSourceLabel(null);
    if (project.enableFoley) {
      const ctx = getOrCreateAudioCtx();
      if (ctx) {
        const style = getOpuscarStyleBySlug(tpl.styleSlug);
        triggerOpuscarSfx(ctx, ctx.destination, 'tick', style.soundProfile, Math.min(0.4, project.foleyVolume));
      }
    }
    setNotice({
      tone: 'emerald',
      text: tpl.isTrendingReel
        ? `Format Reels IG "${tpl.name}" (9:16 · ${tpl.trendTag || 'Trending'} · ${tpl.durationSec} dtk) dimuat. Tekan Putar atau sesuaikan naskah di Langkah 2.`
        : `Template "${tpl.name}" (${tpl.styleLabel} · ${tpl.musicLabel} · ${tpl.durationSec} dtk) dimuat. Tekan Putar atau sesuaikan di Langkah 2.`,
    });
  };

  const handlePickRandomTrendingReel = () => {
    const pool = filteredTrendingReels.length > 0 ? filteredTrendingReels : trendingReelTemplates;
    if (pool.length === 0) return;
    const candidates = pool.length > 1 ? pool.filter((t) => t.id !== activeTemplateId) : pool;
    const picked = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
    handleSelectMotionAiTemplate(picked);
  };

  const handleUseReferenceVideo = (refDef: UploadedReferenceVideoDef) => {
    setIsPlaying(false);
    const next = buildProjectFromReferenceVideo(refDef, project.aspect, project.handle);
    setProject(next);
    setActiveRefVideoId(refDef.id);
    setActiveTemplateId('');
    setSelectedSceneId(next.scenes[0]?.id || '');
    setTopicInput(refDef.promptIdea);
    setScriptInput(next.fullNarration);
    setSelectedVoice(refDef.voice);
    setSubtitleStyle(refDef.subtitleStyle);
    setMotionEnergy(refDef.motionEnergy);
    setCurrentSec(0);
    setAudioUrl((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return null;
    });
    setAudioBlob(null);
    setAudioDuration(0);
    setAudioSourceLabel(null);
    if (project.enableFoley) {
      const ctx = getOrCreateAudioCtx();
      if (ctx) {
        const style = getOpuscarStyleBySlug(refDef.styleSlug);
        triggerOpuscarSfx(ctx, ctx.destination, 'tick', style.soundProfile, Math.min(0.4, project.foleyVolume));
      }
    }
    setPreviewRefVideo(null);
    setNotice({
      tone: 'emerald',
      text: `Video referensi "${refDef.shortTitle}" dimuat utuh tanpa progress bar maupun checklist bawaan. Tekan Putar untuk langsung menonton.`,
    });
  };

  const handleResetProject = () => {
    setIsPlaying(false);
    const next = buildProjectFromMotionAiTemplate(initialTemplate, project.aspect, project.handle);
    setProject(next);
    setActiveTemplateId(initialTemplate.id);
    setActiveRefVideoId(null);
    setSelectedSceneId(next.scenes[0]?.id || '');
    setTopicInput(initialTemplate.sampleTopic);
    setScriptInput(next.fullNarration);
    setSelectedVoice(initialTemplate.voice);
    setSubtitleStyle(initialTemplate.subtitleStyle);
    setMotionEnergy(initialTemplate.motionEnergy);
    setCurrentSec(0);
    setAudioUrl((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return null;
    });
    setAudioBlob(null);
    setAudioDuration(0);
    setAudioSourceLabel(null);
    setStep('idea');
    setNotice(null);
  };

  const handleRollIdea = () => {
    const pool = OPUSCAR_CREATIVE_AI_PROMPTS;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    setTopicInput(picked.topic);
    setProject((prev) => ({ ...prev, styleSlug: picked.style }));
    setNotice({ tone: 'emerald', text: `Ide dipilih: "${picked.topic}".` });
  };

  const applyNewAudioTrack = useCallback(
    (blob: Blob, durationSec: number, label: string, alignedWords?: OpuscarWordTiming[]) => {
      const blobUrl = URL.createObjectURL(blob);
      setAudioUrl((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return blobUrl;
      });
      setAudioBlob(blob);
      setAudioDuration(durationSec);
      setAudioSourceLabel(label);

      if (durationSec > 1.5) {
        setProject((prev) => {
          const oldTotal = prev.totalDurationSec || 1;
          const factor = durationSec / oldTotal;
          let cursor = 0;
          const nextScenes = prev.scenes.map((s) => {
            const dur = Math.max(1.8, Math.round(s.durationSec * factor * 100) / 100);
            const startSec = Math.round(cursor * 100) / 100;
            cursor += dur;
            return { ...s, durationSec: dur, startSec, endSec: Math.round(cursor * 100) / 100 };
          });
          const fullNarration = nextScenes.map((s) => s.narration).join(' ');
          return {
            ...prev,
            scenes: nextScenes,
            totalDurationSec: Math.round(durationSec * 100) / 100,
            fullNarration,
            wordTimings:
              alignedWords && alignedWords.length > 0
                ? alignedWords
                : computeWordTimingsFromText(fullNarration, durationSec),
          };
        });
      }
    },
    [],
  );

  const pickInstantObject = (text: string, fallback: OpuscarObjectId): OpuscarObjectId => {
    const low = text.toLowerCase();
    if (/pulau|versus|10 vs 1|kubu|bertahan|terdampar/.test(low)) return 'island-versus';
    if (/dividen|kalender|12 bulan|mcd|jpm|yield|dolar tiap bulan/.test(low)) return 'dividend-wheel';
    if (/broker|a-book|b-book|market maker|hybrid|eksekusi order/.test(low)) return 'broker-flow-split';
    if (/dna|gen|sel|biologi|tumbuhan|daun|fotosintesis/.test(low)) return 'dna-helix';
    if (/planet|tata surya|orbit|venus|mars|galaksi|luar angkasa/.test(low)) return 'solar-orbit';
    if (/jantung|detak|darah|tubuh|sehat|emosi|hati/.test(low)) return 'heart-pulse';
    if (/peta|kompas|sejarah|nusantara|pulau|rempah|jelajah/.test(low)) return 'compass-map';
    if (/buku|dongeng|catatan|pelajaran|kutipan|rangkum/.test(low)) return 'book-spark';
    if (/kuis|tebak|tanya|mitos/.test(low)) return 'quiz-burst';
    if (/film|anime|bioskop|klapper|sinema|wayang/.test(low)) return 'clapper-reel';
    if (/masjid|hikmah|renungan|religi|ibadah|doa|syukur/.test(low)) return 'crescent-mosque';
    if (/promo|diskon|jual|produk|umkm|iklan/.test(low)) return 'price-tag-boom';
    if (/masak|resep|kuliner|makan|restoran|bumbu/.test(low)) return 'chef-pot';
    if (/hewan|kucing|gurita|satwa|hutan|kelinci/.test(low)) return 'paw-nature';
    if (/horor|hantu|seram|angker|pos ronda|misteri/.test(low)) return 'ghost-lantern';
    if (/bola|sepak|gol|stadion|piala dunia/.test(low)) return 'soccer-pitch';
    if (/uang|gaji|tabung|koin|keuangan|investasi/.test(low)) return 'coin-stack-flow';
    if (/game|main|retro|arcade|konsol/.test(low)) return 'gamepad-retro';
    if (/ide|fokus|psikologi|pomodoro|kreatif|produktif/.test(low)) return 'brain-spark';
    if (/rice cooker|nasi|penanak|air habis|mendidih/.test(low)) return 'rice-cooker-cutaway';
    if (/magnet|pegas|ferit|cetek/.test(low)) return 'magnet-spring-switch';
    if (/piston|mesin|busi|motor|silinder/.test(low)) return 'piston-engine-cutaway';
    if (/baterai|aki|cas|ion|litium|lithium|ev/.test(low)) return 'battery-cell-cutaway';
    if (/kamera|lensa|optik|cahaya|sensor/.test(low)) return 'camera-lens-cutaway';
    if (/relai|relay|koil|kumparan|sakelar/.test(low)) return 'circuit-relay-cutaway';
    if (/jet|turbin|pesawat|udara/.test(low)) return 'jet-turbine-cutaway';
    if (/kapal selam|laut|palung|mariana/.test(low)) return 'submarine-hull-cutaway';
    if (/jam|tourbillon|pegas|waktu/.test(low)) return 'watch-tourbillon-cutaway';
    if (/ai|algoritma|fyp|otak|neural/.test(low)) return 'neural-brain-mesh';
    if (/lubang hitam|gravitasi|kosmik|bintang/.test(low)) return 'black-hole-vortex';
    if (/bot|auto|radar/.test(low)) return 'bot-radar';
    if (/chart|candle|saham|btc|eth|harga|tren|market/.test(low)) return 'trading-candlestick';
    if (/modal|aman|risiko|lindung/.test(low)) return 'shield-vault';
    if (/api|key|rahasia|kunci/.test(low)) return 'brass-key';
    if (/server|backend|cloud/.test(low)) return 'server-lock';
    if (/angka|untung|rugi|profit|tumbuh|persen/.test(low)) return 'bar-growth';
    if (/imbang|disiplin|aturan|strategi/.test(low)) return 'balance-scale';
    if (/cek|daftar|langkah|checklist/.test(low)) return 'checklist-board';
    return fallback;
  };

  const handleInstantDraft = (goToEdit = false, preferTopicOnly = false) => {
    const rawSource = preferTopicOnly
      ? topicInput.trim()
      : scriptInput.trim() || topicInput.trim();
    if (!rawSource) {
      setNotice({ tone: 'amber', text: 'Tulis satu kalimat ide atau unggah foto terlebih dahulu.' });
      return;
    }
    const rawParts = rawSource
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter((s) => s.length >= 4);

    const chapters = [
      { chapter: '01 · PEMBUKA', kicker: 'HOOK', cam: 'beat-punch' as OpuscarCameraMove, tr: 'flash-snap' as OpuscarTransitionId, sfx: 'whoosh' as OpuscarScene['sfxCue'], obj: 'balance-scale' as OpuscarObjectId },
      { chapter: '02 · FAKTANYA', kicker: 'FAKTA', cam: 'push-in' as OpuscarCameraMove, tr: 'wipe-left' as OpuscarTransitionId, sfx: 'tick' as OpuscarScene['sfxCue'], obj: 'magnifier-lens' as OpuscarObjectId },
      { chapter: '03 · CONTOH', kicker: 'DATA', cam: 'pan-right' as OpuscarCameraMove, tr: 'wipe-up' as OpuscarTransitionId, sfx: 'beep' as OpuscarScene['sfxCue'], obj: 'trading-candlestick' as OpuscarObjectId },
      { chapter: '04 · LANGKAH', kicker: 'POIN', cam: 'dolly-tilt' as OpuscarCameraMove, tr: 'iris-open' as OpuscarTransitionId, sfx: 'stamp' as OpuscarScene['sfxCue'], obj: 'checklist-board' as OpuscarObjectId },
      { chapter: '05 · KESIMPULAN', kicker: 'INTI', cam: 'pull-out' as OpuscarCameraMove, tr: 'fade-smooth' as OpuscarTransitionId, sfx: 'chime' as OpuscarScene['sfxCue'], obj: 'shield-vault' as OpuscarObjectId },
    ];

    const seedSentences =
      rawParts.length >= 3
        ? rawParts.slice(0, 6)
        : [
            topicInput.trim() || rawSource,
            'Banyak orang melewatkan detail sederhana yang sebenarnya jadi kuncinya.',
            'Saat kita melihat cara kerjanya lebih dekat, semuanya jadi jauh lebih masuk akal.',
            'Mulai dari langkah kecil yang konsisten supaya hasilnya terasa nyata.',
            'Simpan video ini dan bagikan ke teman yang perlu tahu.',
          ];

    const scenes: OpuscarScene[] = seedSentences.map((sentence, idx) => {
      const tpl = chapters[idx % chapters.length];
      const words = sentence.split(/\s+/);
      const shortHeadline = words.slice(0, 8).join(' ').replace(/[.,!?]+$/, '') + (words.length > 8 ? '…' : '');
      const highlightWord = words.find((w) => w.length >= 5)?.replace(/[^a-zA-Z0-9Rp%]/g, '') || '';
      const dur = Math.max(2.6, Math.min(6.5, Math.round((words.length * 0.38 + 1.1) * 100) / 100));
      const numMatch = sentence.match(/(Rp\s?\d+[.,]?\d*[kmb]?|\d+%|\$\d+)/i);
      return {
        id: `op-fast-${Date.now()}-${idx + 1}`,
        chapter: tpl.chapter,
        kicker: tpl.kicker,
        headline: shortHeadline.slice(0, 72),
        highlightWord: highlightWord.slice(0, 28),
        subline: activeStyle.name,
        narration: sentence,
        durationSec: dur,
        startSec: 0,
        endSec: dur,
        camera: tpl.cam,
        transition: tpl.tr,
        objectPrimary: pickInstantObject(sentence, tpl.obj),
        objectSecondary: 'none',
        objectLabel: tpl.kicker,
        bigNumber: numMatch ? numMatch[1] : undefined,
        bigNumberLabel: numMatch ? 'POIN KUNCI' : undefined,
        cardTitle: '',
        cardRows: [],
        sfxCue: tpl.sfx,
      };
    });

    const timing = recalcOpuscarTimings(scenes);
    const fullNarration = scenes.map((s) => s.narration).join(' ');
    setIsPlaying(false);
    setProject((prev) => ({
      ...prev,
      id: `opus-instant-${Date.now()}`,
      title: topicInput.trim().slice(0, 64) || 'Video Animasi',
      logline: seedSentences[0].slice(0, 140),
      scenes: timing.scenes,
      totalDurationSec: timing.totalDurationSec,
      fullNarration,
      wordTimings: computeWordTimingsFromText(fullNarration, timing.totalDurationSec),
      directorEngine: 'Draf Cepat Lokal',
    }));
    setScriptInput(fullNarration);
    setSelectedSceneId(timing.scenes[0].id);
    setCurrentSec(0);
    if (goToEdit) setStep('edit');
    setNotice({
      tone: 'emerald',
      text: `Draf ${timing.scenes.length} adegan selesai seketika. Tekan Putar untuk pratinjau atau lanjut sesuaikan suara dan subtitle.`,
    });
  };

  const generateSingleSceneSvg = useCallback(
    async (
      scene: OpuscarScene,
      styleOverride?: typeof activeStyle,
      referenceStyleHint?: string,
      forceFresh = false,
      silent = false,
      visualKindOverride?: MotionAiVisualKind,
    ): Promise<boolean> => {
      const targetStyle = styleOverride ?? activeStyle;
      const effectiveVisualKind = visualKindOverride ?? scene.visualKind ?? 'auto';
      setGeneratingSvgSceneIds((prev) => ({ ...prev, [scene.id]: true }));
      try {
        const authHeaders = await getCurrentUserAuthHeaders();
        const res = await fetch('/api/studio/opuscar-scene-svg', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({
            visualPrompt: scene.customVisualPrompt || scene.headline || scene.narration,
            narration: scene.narration,
            headline: scene.headline,
            chapter: scene.chapter,
            styleSlug: targetStyle.slug,
            styleName: targetStyle.name,
            palette: targetStyle.palette,
            aspect: project.aspect,
            mood: scene.customSceneMood || 'daylight',
            visualKind: effectiveVisualKind,
            referenceStyleHint: referenceStyleHint || '',
            forceFresh,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || 'Belum bisa menggambar ilustrasi AI babak ini.');
        const cleanSvg = sanitizeOpuscarSvg(String(data?.svgMarkup || ''));
        if (!cleanSvg) throw new Error('Ilustrasi SVG yang dihasilkan belum valid.');
        preloadMotionAiSvgLayers(cleanSvg);
        setProject((prev) => ({
          ...prev,
          referenceStyleId: undefined,
          scenes: prev.scenes.map((sc) =>
            sc.id === scene.id
              ? {
                  ...sc,
                  visualKind: visualKindOverride ?? sc.visualKind,
                  customSvgMarkup: cleanSvg,
                  customSvgEngine: String(data?.engine || 'gemini-helium'),
                  customSceneMood: (data?.mood as OpuscarSceneMood) || sc.customSceneMood || 'daylight',
                }
              : sc,
          ),
        }));
        if (!silent) {
          setNotice({
            tone: 'emerald',
            text: `Ilustrasi AI baru untuk "${scene.chapter}" selesai digambar dan langsung dianimasikan.`,
          });
        }
        return true;
      } catch (err) {
        if (!silent) {
          setNotice({
            tone: 'amber',
            text: err instanceof Error ? err.message : 'Gagal membuat ilustrasi AI babak ini.',
          });
        }
        return false;
      } finally {
        setGeneratingSvgSceneIds((prev) => {
          const next = { ...prev };
          delete next[scene.id];
          return next;
        });
      }
    },
    [activeStyle, project.aspect],
  );

  const generateAllScenesSvg = useCallback(
    async (
      targetScenes: OpuscarScene[],
      styleOverride?: typeof activeStyle,
      referenceStyleHint?: string,
      forceFresh = false,
    ) => {
      if (!targetScenes.length) return;
      setSvgBatchProgress({ done: 0, total: targetScenes.length });
      let doneCount = 0;
      let okCount = 0;
      const concurrency = 2;
      for (let i = 0; i < targetScenes.length; i += concurrency) {
        const chunk = targetScenes.slice(i, i + concurrency);
        const results = await Promise.all(
          chunk.map((sc) => generateSingleSceneSvg(sc, styleOverride, referenceStyleHint, forceFresh, true)),
        );
        okCount += results.filter(Boolean).length;
        doneCount += chunk.length;
        setSvgBatchProgress({ done: doneCount, total: targetScenes.length });
      }
      setSvgBatchProgress(null);
      if (okCount > 0) {
        setNotice({
          tone: 'emerald',
          text: `${okCount}/${targetScenes.length} ilustrasi AI kustom selesai digambar sesuai isi cerita! Tekan Putar untuk melihat hasilnya.`,
        });
      } else {
        setNotice({
          tone: 'amber',
          text: 'Ilustrasi AI kustom belum berhasil dibuat saat ini. Kamu tetap bisa klik Gambar Ulang per babak.',
        });
      }
    },
    [generateSingleSceneSvg],
  );

  const handleDirectFilm = async (opts?: {
    forceFresh?: boolean;
    silent?: boolean;
    topicOverride?: string;
    styleSlugOverride?: string;
    scriptOverride?: string;
    goToEdit?: boolean;
  }) => {
    const useTopic = (opts?.topicOverride ?? topicInput).trim();
    const useScript = (opts?.scriptOverride ?? scriptInput).trim();
    if (!useTopic && !useScript) {
      setNotice({ tone: 'amber', text: 'Tulis satu kalimat ide atau topik terlebih dahulu.' });
      return false;
    }
    setIsDirecting(true);
    setIsPlaying(false);
    if (!opts?.silent) setNotice(null);
    try {
      const targetStyle = getOpuscarStyleBySlug(opts?.styleSlugOverride ?? activeStyle.slug);
      const activeRef = activeRefVideoId
        ? UPLOADED_REFERENCE_VIDEOS.find((r) => r.id === activeRefVideoId)
        : undefined;
      const referenceStyleHint = activeRef
        ? `${activeRef.title} — ${activeRef.summary}`
        : `${targetStyle.name}: ${targetStyle.tagline}`;
      const activePacks = OPUSCAR_SKILL_PACKS.slice(0, 3);
      const pluginRules = LEMO_PLUGIN_MODULES.filter((m) => enabledPluginModules.includes(m.id)).flatMap((m) => m.rules);
      const skillDirectives = [
        ...pluginRules,
        ...activePacks.flatMap((p) => p.directorRules),
      ].slice(0, directorSpeedMode === 'fast' ? 6 : 12);
      const bannedPatterns = activePacks.flatMap((p) => p.bannedPatterns).slice(0, directorSpeedMode === 'fast' ? 5 : 8);
      const authHeaders = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/studio/opuscar-direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          topic: useTopic,
          script: useScript,
          styleSlug: targetStyle.slug,
          styleName: targetStyle.name,
          nativeMove: targetStyle.nativeMove,
          referenceStyleHint,
          handle: project.handle,
          targetDurationSec: audioDuration > 8 ? Math.round(audioDuration) : 24,
          speedMode: directorSpeedMode,
          forceFresh: Boolean(opts?.forceFresh),
          activeSkillNames: activePacks.map((p) => p.name),
          skillDirectives,
          bannedPatterns,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Belum bisa menyusun naskah otomatis saat ini.');
      const nextScenes: OpuscarScene[] = Array.isArray(data.scenes) ? data.scenes : [];
      if (!nextScenes.length) throw new Error('Sistem belum mengembalikan daftar adegan.');

      // Release hardcoded reference video lock so new AI ideas get brand-new objects & illustrations!
      setActiveRefVideoId(null);
      setProject((prev) => {
        const realAudioDur = audioDurationRef.current;
        let finalScenes = nextScenes;
        let finalTotal = Number(data.totalDurationSec) || 24;
        if (realAudioDur > 1.5 && finalTotal > 0) {
          const factor = realAudioDur / finalTotal;
          let cursor = 0;
          finalScenes = nextScenes.map((s) => {
            const dur = Math.max(1.8, Math.round(s.durationSec * factor * 100) / 100);
            const startSec = Math.round(cursor * 100) / 100;
            cursor += dur;
            return { ...s, durationSec: dur, startSec, endSec: Math.round(cursor * 100) / 100 };
          });
          finalTotal = Math.round(realAudioDur * 100) / 100;
        }
        return {
          ...prev,
          id: `opus-ai-${Date.now()}`,
          title: data.title || useTopic || prev.title,
          logline: data.logline || prev.logline,
          hookText: data.hookText !== undefined ? String(data.hookText || '') : prev.hookText,
          hookKind: (data.hookKind as MotionAiHookKind) || prev.hookKind,
          styleSlug: targetStyle.slug,
          referenceStyleId: undefined,
          scenes: finalScenes,
          fullNarration: data.fullNarration || useScript,
          totalDurationSec: finalTotal,
          wordTimings:
            realAudioDur > 1.5 && prev.wordTimings.length > 0
              ? prev.wordTimings
              : Array.isArray(data.wordTimings)
                ? data.wordTimings
                : [],
          directorEngine: 'Sutradara AI + Ilustrasi SVG Kustom',
        };
      });
      setScriptInput(data.fullNarration || useScript);
      setSelectedSceneId(nextScenes[0].id);
      setCurrentSec(0);
      if (opts?.goToEdit) setStep('edit');
      const vectorScenes = nextScenes.filter(
        (s) =>
          !s.visualKind ||
          s.visualKind === 'auto' ||
          s.visualKind === 'ilustrasi' ||
          s.visualKind === 'kartun' ||
          s.visualKind === 'sinematik',
      );
      if (!opts?.silent) {
        setNotice({
          tone: 'emerald',
          text:
            vectorScenes.length > 0
              ? `${nextScenes.length} adegan selesai disusun. Sedang menggambar ${vectorScenes.length} ilustrasi AI unik...`
              : `${nextScenes.length} adegan selesai disusun.`,
        });
      }
      // Kick off custom AI vector illustration generation only for vector visual scenes
      if (vectorScenes.length > 0) {
        void generateAllScenesSvg(vectorScenes, targetStyle, referenceStyleHint, Boolean(opts?.forceFresh));
      }
      return true;
    } catch (err) {
      setNotice({
        tone: 'rose',
        text: err instanceof Error ? err.message : 'Gagal menyusun video otomatis.',
      });
      return false;
    } finally {
      setIsDirecting(false);
    }
  };

  const handleAiSurprise = async () => {
    setIsAiSpontaneousActive(true);
    const pool = OPUSCAR_CREATIVE_AI_PROMPTS;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    setTopicInput(picked.topic);
    setScriptInput('');
    setInputMode('prompt');
    try {
      await handleDirectFilm({
        forceFresh: true,
        topicOverride: picked.topic,
        styleSlugOverride: picked.style,
        scriptOverride: '',
        goToEdit: true,
      });
    } finally {
      setIsAiSpontaneousActive(false);
    }
  };

  const handleGenerateTts = async () => {
    const text = (scriptInput || project.fullNarration).trim();
    if (!text) {
      setNotice({ tone: 'amber', text: 'Tulis naskah narasi terlebih dahulu.' });
      return;
    }
    setIsGeneratingTts(true);
    setIsPlaying(false);
    setNotice(null);
    try {
      const authHeaders = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/studio/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          text,
          voice: selectedVoice,
          style: 'Articulate Indonesian film narrator, poised rhythm, warm clarity, crisp pauses',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data?.fallbackBrowserTts) {
          setNotice({ tone: 'amber', text: `${data.error} Gunakan tombol "Suara Browser" untuk pratinjau cepat.` });
          return;
        }
        throw new Error(data?.error || 'Gagal membuat suara narator.');
      }

      const binStr = atob(data.audioBase64);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i += 1) bytes[i] = binStr.charCodeAt(i);
      const wavBlob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
      const dur = Number(data.durationSec) || project.totalDurationSec;
      applyNewAudioTrack(
        wavBlob,
        dur,
        `Narator ${data.voice} (${dur.toFixed(1)} dtk)`,
        Array.isArray(data.wordTimings) ? data.wordTimings : undefined,
      );
      setCurrentSec(0);
      setNotice({
        tone: 'emerald',
        text: `Suara narator (${dur.toFixed(1)} detik) siap dan akan otomatis menyatu saat unduh video.`,
      });
    } catch (err) {
      setNotice({ tone: 'rose', text: err instanceof Error ? err.message : 'Gagal membuat suara narator.' });
    } finally {
      setIsGeneratingTts(false);
    }
  };

  const handleDirectAndVoice = async () => {
    const text = (scriptInput || project.fullNarration).trim();
    if (!topicInput.trim() && !text) {
      setNotice({ tone: 'amber', text: 'Isi topik atau naskah narasi terlebih dahulu.' });
      return;
    }
    setIsRunningBundle(true);
    setNotice(null);
    const t0 = performance.now();
    try {
      const [okDir] = await Promise.all([
        handleDirectFilm({ silent: true }),
        text ? handleGenerateTts() : Promise.resolve(),
      ]);
      if (okDir) {
        const elapsed = ((performance.now() - t0) / 1000).toFixed(1);
        setNotice({
          tone: 'emerald',
          text: `Naskah dan suara narator selesai dalam ${elapsed} detik. Siap diputar atau diekspor.`,
        });
      }
    } finally {
      setIsRunningBundle(false);
    }
  };

  const handleSpeakBrowser = () => {
    const text = (scriptInput || project.fullNarration).trim();
    if (!text || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'id-ID';
    utter.rate = 0.98;
    const est = Math.max(8, text.split(/\s+/).length * 0.42);
    setProject((prev) => ({
      ...prev,
      fullNarration: text,
      wordTimings: computeWordTimingsFromText(text, prev.totalDurationSec || est),
    }));
    setCurrentSec(0);
    setIsPlaying(true);
    utter.onend = () => setIsPlaying(false);
    window.speechSynthesis.speak(utter);
    setNotice({ tone: 'amber', text: 'Memutar suara browser untuk pratinjau (tidak ikut ke file video unduhan).' });
  };

  const transcribeAudioBlob = async (blob: Blob, durationHintSec: number, label: string) => {
    setIsTranscribing(true);
    setNotice(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file audio.'));
        reader.readAsDataURL(blob);
      });
      const authHeaders = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/studio/stt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ audioBase64: base64, mimeType: blob.type || 'audio/webm', durationSec: durationHintSec }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Transkripsi audio gagal.');
      const transcript = String(data.transcript || '').trim();
      setScriptInput(transcript);
      const dur = Number(data.durationSec) || durationHintSec || 12;
      applyNewAudioTrack(blob, dur, `${label} (${dur.toFixed(1)} dtk)`, data.wordTimings);
      setNotice({
        tone: 'emerald',
        text: `Transkrip ${data.wordTimings?.length || 0} kata selesai disinkronkan.`,
      });
    } catch (err) {
      setNotice({ tone: 'rose', text: err instanceof Error ? err.message : 'Gagal menyinkronkan audio.' });
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleUploadAudio = async (file: File) => {
    const tempUrl = URL.createObjectURL(file);
    let dur = 0;
    try {
      const probe = new Audio(tempUrl);
      dur = await new Promise<number>((resolve) => {
        probe.onloadedmetadata = () => resolve(Number.isFinite(probe.duration) ? probe.duration : 0);
        probe.onerror = () => resolve(0);
        setTimeout(() => resolve(0), 2500);
      });
    } finally {
      URL.revokeObjectURL(tempUrl);
    }
    await transcribeAudioBlob(file, dur, file.name);
  };

  const handleToggleMic = async () => {
    if (isRecordingMic) {
      mediaRecorderRef.current?.stop();
      setIsRecordingMic(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      recChunksRef.current = [];
      recStartedAtRef.current = performance.now();
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) recChunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const durationSec = Math.max(1, (performance.now() - recStartedAtRef.current) / 1000);
        const blob = new Blob(recChunksRef.current, { type: mr.mimeType || 'audio/webm' });
        if (capabilities?.geminiConfigured) {
          void transcribeAudioBlob(blob, durationSec, 'Rekaman Suara');
        } else {
          applyNewAudioTrack(blob, durationSec, `Rekaman Suara (${durationSec.toFixed(1)} dtk)`);
        }
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setIsRecordingMic(true);
    } catch {
      setNotice({ tone: 'rose', text: 'Izin mikrofon ditolak atau perangkat audio tidak tersedia.' });
    }
  };

  const handleOpenContactSheet = () => {
    try {
      const sheet = renderOpuscarContactSheet({ ...project, subtitleStyle });
      setContactSheetUrl(sheet.toDataURL('image/png'));
    } catch {
      setNotice({ tone: 'rose', text: 'Gagal membuat lembar storyboard.' });
    }
  };

  const handleDownloadSrt = () => {
    const srt = buildSrtFromWords(project.wordTimings, 5);
    if (!srt) {
      setNotice({ tone: 'amber', text: 'Belum ada timing subtitle untuk diekspor.' });
      return;
    }
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `solvee-${activeStyle.slug}-subtitle.srt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopyFullScript = () => {
    const fullText = project.scenes.map((s, idx) => `${idx + 1}. ${s.narration}`).join('\n');
    navigator.clipboard?.writeText(fullText).catch(() => {});
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 1800);
  };

  const handleExportMp4 = async () => {
    if (isExporting) return;
    setIsPlaying(false);
    setIsExporting(true);
    setExportPhase('rendering');
    setExportProgress(0);
    setNotice(null);

    let exportAudioCtx: AudioContext | null = null;
    try {
      const dims = getAspectDimensions(project.aspect, exportHd);
      const offscreen = document.createElement('canvas');
      offscreen.width = dims.w;
      offscreen.height = dims.h;
      const octx = offscreen.getContext('2d');
      if (!octx) throw new Error('Canvas tidak tersedia di browser ini.');

      const fps = 30;
      const stream = offscreen.captureStream(fps);
      const tracks: MediaStreamTrack[] = [...stream.getVideoTracks()];

      const needsAudio = Boolean(audioBlob || project.enableFoley || (project.enableBgm && project.bgmPreset !== 'none'));
      if (needsAudio) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AC) {
          exportAudioCtx = new AC();
          await exportAudioCtx.resume().catch(() => {});
          const dest = exportAudioCtx.createMediaStreamDestination();
          const baseTime = exportAudioCtx.currentTime + 0.08;
          const totalFilmSec = Math.max(2, project.totalDurationSec);

          if (audioBlob) {
            const arrBuf = await audioBlob.arrayBuffer();
            const decoded = await exportAudioCtx.decodeAudioData(arrBuf.slice(0));
            const src = exportAudioCtx.createBufferSource();
            src.buffer = decoded;
            src.connect(dest);
            src.start(baseTime);
          }

          if (project.enableBgm && project.bgmPreset !== 'none') {
            if (customBgmBlob) {
              const bgmArr = await customBgmBlob.arrayBuffer();
              const bgmDecoded = await exportAudioCtx.decodeAudioData(bgmArr.slice(0));
              const bgmSrc = exportAudioCtx.createBufferSource();
              const bgmGain = exportAudioCtx.createGain();
              bgmSrc.buffer = bgmDecoded;
              bgmSrc.loop = true;
              bgmGain.gain.setValueAtTime(Math.max(0.01, Math.min(1, project.bgmVolume)), baseTime);
              bgmSrc.connect(bgmGain);
              bgmGain.connect(dest);
              bgmSrc.start(baseTime);
              bgmSrc.stop(baseTime + totalFilmSec + 0.1);
            } else {
              scheduleOpuscarBgmTrack(
                exportAudioCtx,
                dest,
                totalFilmSec,
                project.bgmPreset,
                activeStyle.soundProfile,
                project.bgmVolume,
                baseTime,
              );
            }
          }

          if (project.enableFoley) {
            scheduleOpuscarFoleyTrack(
              exportAudioCtx,
              dest,
              project.scenes,
              activeStyle.soundProfile,
              project.foleyVolume,
              baseTime,
            );
          }
          tracks.push(...dest.stream.getAudioTracks());
        }
      }

      const mixedStream = new MediaStream(tracks);
      const mimeCandidates = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/mp4',
      ];
      const mimeType =
        mimeCandidates.find((candidate) => MediaRecorder.isTypeSupported(candidate)) || 'video/webm';

      const recorder = new MediaRecorder(mixedStream, {
        mimeType,
        videoBitsPerSecond: exportHd ? 5_200_000 : 2_800_000,
      });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });

      const totalSec = Math.max(2, project.totalDurationSec);
      const exportOpts = {
        energy: motionEnergy,
        layoutMode,
        subtitleStyle,
        logoImage: logoImg,
        photoImages: photoImageElements,
        customSvgImages,
      };
      const projWithSub = { ...project, subtitleStyle };
      renderOpuscarFrame(octx, projWithSub, 0, dims.w, dims.h, exportOpts);
      recorder.start(200);
      const startWall = performance.now();

      await new Promise<void>((resolve) => {
        const stepFrame = () => {
          const elapsed = (performance.now() - startWall) / 1000;
          if (elapsed >= totalSec) {
            renderOpuscarFrame(octx, projWithSub, totalSec, dims.w, dims.h, exportOpts);
            setExportProgress(100);
            resolve();
            return;
          }
          renderOpuscarFrame(octx, projWithSub, elapsed, dims.w, dims.h, exportOpts);
          setExportProgress(Math.min(99, Math.round((elapsed / totalSec) * 100)));
          requestAnimationFrame(stepFrame);
        };
        requestAnimationFrame(stepFrame);
      });

      recorder.stop();
      const recordedBlob = await done;
      const baseFilename = `solvee-motion-${activeStyle.slug}-${project.aspect.replace(':', 'x')}`;

      setExportPhase('converting');
      setExportProgress(100);

      let mp4Blob: Blob | null = null;
      const authHeaders = await getCurrentUserAuthHeaders();
      const convertRes = await fetch(
        `/api/studio/convert-mp4?filename=${encodeURIComponent(baseFilename)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': recordedBlob.type.split(';')[0] || 'video/webm',
            ...authHeaders,
          },
          body: recordedBlob,
        },
      );

      if (convertRes.ok) {
        mp4Blob = await convertRes.blob();
      } else if (recordedBlob.type.toLowerCase().startsWith('video/mp4')) {
        mp4Blob = recordedBlob;
      } else {
        const errPayload = await convertRes.json().catch(() => null);
        throw new Error(errPayload?.error || 'Konversi video ke MP4 gagal di server.');
      }

      const url = URL.createObjectURL(mp4Blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${baseFilename}.mp4`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setNotice({
        tone: 'emerald',
        text: `Video MP4 ${dims.w}×${dims.h} tanpa watermark berhasil diunduh.`,
      });
    } catch (err) {
      setNotice({ tone: 'rose', text: err instanceof Error ? err.message : 'Ekspor video MP4 gagal.' });
    } finally {
      if (exportAudioCtx && exportAudioCtx.state !== 'closed') {
        void exportAudioCtx.close().catch(() => {});
      }
      setIsExporting(false);
      setExportPhase('idle');
    }
  };

  const previewAspectClass =
    project.aspect === '16:9'
      ? 'w-full max-w-[460px] aspect-video'
      : project.aspect === '1:1'
        ? 'w-full max-w-[330px] aspect-square'
        : 'w-full max-w-[270px] aspect-[9/16]';

  const currentSubtitleLabel = SUBTITLE_STYLES.find((s) => s.id === subtitleStyle)?.label || 'Otomatis';

  return (
    <div className="space-y-6">
      {audioUrl && <audio ref={audioElRef} src={audioUrl} className="hidden" preload="auto" />}
      {customBgmUrl && <audio ref={bgmAudioElRef} src={customBgmUrl} loop className="hidden" preload="auto" />}

      {/* Clean 3-Step Workflow Bar (motionai.id flow) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-zinc-800 pb-4">
        <div
          role="tablist"
          aria-label="Langkah pembuatan video"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 self-start overflow-x-auto max-w-full"
        >
          {([
            { id: 'idea', label: '1. Ide & Template' },
            { id: 'edit', label: '2. Naskah & Tampilan' },
            { id: 'export', label: '3. Pratinjau & Ekspor' },
          ] as Array<{ id: StudioStep; label: string }>).map((item) => {
            const active = step === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStep(item.id)}
                className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-zinc-400">
          <span className="tabular-nums">{project.scenes.length} adegan</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{project.totalDurationSec.toFixed(1)} dtk</span>
          <span aria-hidden="true">·</span>
          <span>{project.aspect}</span>
          <button
            type="button"
            onClick={handleResetProject}
            className="ml-1 text-slate-600 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white underline cursor-pointer whitespace-nowrap shrink-0"
          >
            Baru
          </button>
        </div>
      </div>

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
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Tutup pesan"
            className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main 2-Column Studio Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left: Guided Step Workspace */}
        <div className="xl:col-span-7 space-y-6">
          {step === 'idea' && (
            <>
              {/* Hero Input Block: 1 Sentence Idea OR 1–10 Photos */}
              <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                      Mulai dari satu ide
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                      Ketik topik singkat atau unggah hingga 10 foto untuk dijadikan video vertikal siap unggah.
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-zinc-900 self-start shrink-0">
                    <button
                      type="button"
                      onClick={() => setInputMode('prompt')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                        inputMode === 'prompt'
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      1 Kalimat Ide
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputMode('photos')}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                        inputMode === 'photos'
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Dari Foto ({uploadedPhotos.length}/10)
                    </button>
                  </div>
                </div>

                {inputMode === 'prompt' ? (
                  <div className="space-y-3">
                    <textarea
                      rows={3}
                      value={topicInput}
                      onChange={(e) => {
                        setTopicInput(e.target.value);
                        setScriptInput('');
                      }}
                      placeholder="Contoh: Kenapa gunung api bisa meletus? Atau: Fakta unik Candi Borobudur"
                      className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-4 py-3 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 leading-relaxed"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-500 dark:text-zinc-400 mr-1">Coba cepat:</span>
                      {QUICK_TEMPLATE_IDS.map((id) => {
                        const tpl = MOTION_AI_TEMPLATES.find((t) => t.id === id);
                        if (!tpl) return null;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => handleSelectMotionAiTemplate(tpl)}
                            className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-zinc-800 text-xs text-slate-700 dark:text-zinc-300 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {tpl.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <label className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900/60 p-6 cursor-pointer hover:border-emerald-500 transition-colors text-center">
                      <ImagePlus className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-sm font-medium text-slate-800 dark:text-zinc-200">
                        Pilih 1 sampai 10 foto dari perangkat
                      </span>
                      <span className="text-xs text-slate-500 dark:text-zinc-400">
                        Foto akan otomatis bergerak halus mengikuti pergantian adegan
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          handleUploadPhotos(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {uploadedPhotos.length > 0 && (
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                        {uploadedPhotos.map((ph, idx) => (
                          <div
                            key={ph.id}
                            className="relative aspect-[9/16] rounded-md overflow-hidden border border-slate-200 dark:border-zinc-800 bg-slate-100 dark:bg-zinc-900"
                          >
                            <img src={ph.url} alt={`Foto ${idx + 1}`} className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(ph.id)}
                              aria-label={`Hapus foto ${idx + 1}`}
                              className="absolute top-1 right-1 p-1 rounded bg-black/70 text-white hover:bg-rose-600 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <input
                      type="text"
                      value={topicInput}
                      onChange={(e) => {
                        setTopicInput(e.target.value);
                        setScriptInput('');
                      }}
                      placeholder="Tambahkan judul atau cerita singkat untuk foto-foto ini..."
                      className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3.5 py-2.5 text-xs text-slate-900 dark:text-zinc-100"
                    />
                  </div>
                )}

                {/* Ratio + Primary CTAs */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                  <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-zinc-900 self-start">
                    {ASPECT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        title={opt.hint}
                        onClick={() => setProject((p) => ({ ...p, aspect: opt.id }))}
                        className={`px-3 py-1.5 rounded-md text-xs font-mono font-medium cursor-pointer whitespace-nowrap ${
                          project.aspect === opt.id
                            ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                            : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleInstantDraft(true, true)}
                      disabled={isDirecting || isAiSpontaneousActive}
                      className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      Draf Cepat
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAiSurprise()}
                      disabled={isDirecting || isAiSpontaneousActive}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-800 dark:text-zinc-100 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      {isAiSpontaneousActive ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Dices className="w-3.5 h-3.5" />
                      )}
                      Kejutkan Saya
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDirectFilm({ goToEdit: true, scriptOverride: '' })}
                      disabled={isDirecting || isAiSpontaneousActive}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      {isDirecting && !isAiSpontaneousActive ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      {isDirecting && !isAiSpontaneousActive ? 'Menyusun...' : 'Buat Video Otomatis'}
                    </button>
                  </div>
                </div>
              </section>

              {/* Uploaded Video References (3 Custom Style Blueprints) */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Referensi Video Unggahan ({UPLOADED_REFERENCE_VIDEOS.length} Gaya)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      Putar video contoh asli atau muat langsung gaya visual, subtitle, dan pola ritmenya ke kanvas animasi.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {UPLOADED_REFERENCE_VIDEOS.map((refDef) => {
                    const isActive = activeRefVideoId === refDef.id;
                    return (
                      <div
                        key={refDef.id}
                        className={`rounded-xl border overflow-hidden flex flex-col bg-white dark:bg-zinc-950 transition-colors ${
                          isActive
                            ? 'border-emerald-600 ring-1 ring-emerald-600/30'
                            : 'border-slate-200 dark:border-zinc-800'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setPreviewRefVideo(refDef)}
                          className="relative aspect-[9/12] w-full overflow-hidden bg-slate-950 group cursor-pointer"
                          title={`Tonton referensi ${refDef.shortTitle}`}
                        >
                          <video
                            src={refDef.videoUrl}
                            muted
                            playsInline
                            loop
                            preload="metadata"
                            onMouseEnter={(e) => {
                              void e.currentTarget.play().catch(() => {});
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.pause();
                              e.currentTarget.currentTime = 0;
                            }}
                            className="w-full h-full object-cover opacity-90 group-hover:opacity-100 group-hover:scale-[1.03] transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                          <div className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/55 backdrop-blur-sm text-white flex items-center justify-center border border-white/20">
                            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                          </div>
                          <div className="absolute bottom-2.5 left-2.5 right-2.5 text-left text-white space-y-0.5">
                            <div className="text-[11px] font-medium text-white/80 tabular-nums">
                              {refDef.categoryLabel} · {refDef.durationSec} dtk
                            </div>
                            <div className="text-sm font-bold leading-snug line-clamp-1">
                              {refDef.shortTitle}
                            </div>
                          </div>
                        </button>

                        <div className="p-3.5 flex flex-col flex-1 gap-3">
                          <div className="space-y-1">
                            <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed line-clamp-2">
                              {refDef.summary}
                            </p>
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-zinc-500">
                              <span
                                className="w-2.5 h-2.5 rounded-sm shrink-0 border border-black/15"
                                style={{ backgroundColor: refDef.accentColor }}
                              />
                              <span className="truncate">{refDef.styleLabel}</span>
                            </div>
                          </div>

                          <div className="mt-auto flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleUseReferenceVideo(refDef)}
                              className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                                isActive
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200'
                              }`}
                            >
                              {isActive ? 'Aktif di Kanvas' : 'Buat Video Mirip Ini'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewRefVideo(refDef)}
                              className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap shrink-0"
                            >
                              Tonton
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Trending Instagram Reels & Shorts Formats */}
              <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                      <Flame className="w-3.5 h-3.5" />
                      <span>TREN INSTAGRAM REELS &amp; SHORTS</span>
                    </div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Format Animasi Viral Siap Pakai ({trendingReelTemplates.length} Tren)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      Otomatis mengatur rasio vertikal 9:16, hook 3 detik, gaya subtitle populer (Hormozi/Bubble/Anton), musik, dan ritme animasi.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handlePickRandomTrendingReel}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-800 dark:text-zinc-100 hover:bg-slate-50 dark:hover:bg-zinc-900 transition-colors cursor-pointer shrink-0 self-start"
                  >
                    <Dices className="w-3.5 h-3.5" />
                    <span>Acak Tren</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {REELS_TREND_GROUPS.map((grp) => (
                    <button
                      key={grp.id}
                      type="button"
                      onClick={() => setTrendGroupFilter(grp.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        trendGroupFilter === grp.id
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                      }`}
                    >
                      {grp.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredTrendingReels.map((tpl) => {
                    const isSelected = tpl.id === activeTemplateId;
                    return (
                      <div
                        key={tpl.id}
                        className={`rounded-xl border p-3.5 flex flex-col gap-2.5 transition-colors ${
                          isSelected
                            ? 'border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/25'
                            : 'border-slate-200 dark:border-zinc-800 bg-slate-50/40 dark:bg-zinc-900/30 hover:border-slate-400 dark:hover:border-zinc-600'
                        }`}
                      >
                        <div
                          className="h-16 rounded-lg px-3 py-2 flex flex-col justify-between border border-black/10 relative overflow-hidden"
                          style={{ backgroundColor: tpl.accentBg, color: tpl.accentInk }}
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                            <span
                              className="px-1.5 py-0.5 rounded font-bold truncate"
                              style={{
                                backgroundColor: tpl.accentColor,
                                color:
                                  tpl.accentColor === '#facc15' ||
                                  tpl.accentColor === '#ffd54f' ||
                                  tpl.accentColor === '#b7f34a' ||
                                  tpl.accentColor === '#00e5ff'
                                    ? '#0f172a'
                                    : '#ffffff',
                              }}
                            >
                              {tpl.trendTag || 'Reels'}
                            </span>
                            <span className="opacity-85 shrink-0">9:16 · {tpl.durationSec}d</span>
                          </div>
                          <div className="text-xs font-bold truncate">{tpl.name}</div>
                        </div>

                        <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed line-clamp-2">
                          {tpl.description}
                        </p>

                        <div className="mt-auto pt-1 flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 truncate">
                            {tpl.styleLabel} · {tpl.subtitleStyle}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleSelectMotionAiTemplate(tpl)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                              isSelected
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-900 text-white hover:bg-emerald-600 dark:bg-white dark:text-zinc-950 dark:hover:bg-emerald-500 dark:hover:text-white'
                            }`}
                          >
                            {isSelected ? 'Dipakai' : 'Pakai Format'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Primary Template Library: MotionAI + Trending Reels Templates */}
              <section className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {MOTION_AI_TEMPLATES.length} Template Video Siap Pakai
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      Lengkap dengan kategori Tren Reels IG &amp; motionai.id — gaya visual, musik, subtitle, dan durasi otomatis.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={tplSearch}
                        onChange={(e) => setTplSearch(e.target.value)}
                        placeholder="Cari template..."
                        className="pl-8 pr-3 py-1.5 w-44 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-slate-900 dark:text-zinc-100"
                      />
                    </div>
                  </div>
                </div>

                {/* Category + Duration Filter Bars */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {MOTION_AI_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setTplCategory(cat.id)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                          tplCategory === cat.id
                            ? 'bg-slate-900 text-white dark:bg-white dark:text-zinc-950'
                            : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-zinc-900 self-start shrink-0">
                    {(['all', 15, 30, 45, 60] as const).map((dur) => (
                      <button
                        key={String(dur)}
                        type="button"
                        onClick={() => setTplDuration(dur)}
                        className={`px-2 py-1 rounded text-[11px] font-medium tabular-nums cursor-pointer whitespace-nowrap ${
                          tplDuration === dur
                            ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                            : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {dur === 'all' ? 'Semua' : `${dur}d`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[540px] overflow-y-auto pr-1">
                  {filteredMotionAiTemplates.map((tpl) => {
                    const isSelected = tpl.id === activeTemplateId;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleSelectMotionAiTemplate(tpl)}
                        className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer flex flex-col gap-2.5 ${
                          isSelected
                            ? 'border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/25'
                            : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 hover:border-slate-400 dark:hover:border-zinc-600'
                        }`}
                      >
                        <div
                          className="h-14 rounded-lg px-3.5 flex items-center justify-between border border-black/10"
                          style={{ backgroundColor: tpl.accentBg, color: tpl.accentInk }}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="text-[10px] font-mono opacity-80 truncate">
                              {tpl.styleLabel} · {tpl.musicLabel}
                            </div>
                            <div className="text-xs font-bold truncate">{tpl.name}</div>
                          </div>
                          <span
                            className="w-3 h-7 rounded-sm shrink-0 ml-2"
                            style={{ backgroundColor: tpl.accentColor }}
                          />
                        </div>

                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                            <span className="truncate">{tpl.categoryLabel}</span>
                            <span className="shrink-0">{tpl.durationSec} dtk</span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-zinc-300 leading-relaxed line-clamp-2">
                            {tpl.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                  {filteredMotionAiTemplates.length === 0 && (
                    <div className="col-span-full py-10 text-center text-xs text-slate-500 dark:text-zinc-400">
                      Tidak ada template yang cocok dengan filter tersebut.
                    </div>
                  )}
                </div>
              </section>

              {/* Optional Collapsible Advanced Visual Styles Override */}
              <section className="pt-4 border-t border-slate-200 dark:border-zinc-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Gaya Visual Lanjutan ({OPUSCAR_STYLES.length} tema)
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      Tema aktif saat ini: {activeStyle.name}. Buka jika ingin mengganti warna dan tekstur secara manual.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowOpuscarStyles((v) => !v)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap"
                  >
                    {showOpuscarStyles ? 'Tutup Gaya Lanjutan' : 'Ganti Warna & Gaya'}
                  </button>
                </div>

                {showOpuscarStyles && (
                  <div className="space-y-3 pt-1">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                        <button
                          type="button"
                          onClick={() => setStyleCategory('all')}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                            styleCategory === 'all'
                              ? 'bg-slate-900 text-white dark:bg-white dark:text-zinc-950'
                              : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                          }`}
                        >
                          Pilihan
                        </button>
                        {OPUSCAR_CATEGORIES.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setStyleCategory(cat.id)}
                            className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                              styleCategory === cat.id
                                ? 'bg-slate-900 text-white dark:bg-white dark:text-zinc-950'
                                : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                            }`}
                          >
                            {cat.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="search"
                          value={styleSearch}
                          onChange={(e) => setStyleSearch(e.target.value)}
                          placeholder="Cari gaya..."
                          className="px-3 py-1.5 w-36 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-slate-900 dark:text-zinc-100"
                        />
                        {styleCategory === 'all' && !styleSearch.trim() && (
                          <button
                            type="button"
                            onClick={() => setShowAllStyles((v) => !v)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs text-slate-700 dark:text-zinc-200 cursor-pointer whitespace-nowrap"
                          >
                            {showAllStyles ? 'Ringkas' : 'Semua'}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
                      {filteredStyles.map((style) => {
                        const isSelected = style.slug === activeStyle.slug;
                        return (
                          <button
                            key={style.slug}
                            type="button"
                            onClick={() => handleSelectStyle(style.slug)}
                            className={`text-left rounded-lg border p-2 transition-colors cursor-pointer space-y-1.5 ${
                              isSelected
                                ? 'border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/30'
                                : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 hover:border-slate-400 dark:hover:border-zinc-600'
                            }`}
                          >
                            <div
                              className="h-9 rounded overflow-hidden flex items-center justify-between px-2.5 border border-black/10"
                              style={{ backgroundColor: style.palette.bg }}
                            >
                              <span className="block h-1.5 w-8 rounded-sm" style={{ backgroundColor: style.palette.ink }} />
                              <span className="w-3.5 h-3.5 rounded-sm" style={{ backgroundColor: style.palette.accent }} />
                            </div>
                            <div className="text-[11px] font-medium text-slate-900 dark:text-zinc-100 truncate">
                              {style.name}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>

              {/* Native Lemo-Opuscar Plugin Adapter (Claude -> Solvee Bridge) */}
              <section className="pt-4 border-t border-slate-200 dark:border-zinc-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Plugin Lemo-Opuscar ({LEMO_OPUSCAR_PLUGIN_META.version})
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      Adaptasi native dari {LEMO_OPUSCAR_PLUGIN_META.repoUrl.replace('https://github.com/', '')} · {enabledPluginModules.length}/{LEMO_PLUGIN_MODULES.length} modul aktif.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPluginPanel((v) => !v)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {showPluginPanel ? 'Tutup Plugin' : 'Atur Plugin & Bridge'}
                  </button>
                </div>

                {showPluginPanel && (
                  <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/50 p-4 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {LEMO_PLUGIN_MODULES.map((mod) => {
                        const checked = enabledPluginModules.includes(mod.id);
                        return (
                          <button
                            key={mod.id}
                            type="button"
                            onClick={() =>
                              setEnabledPluginModules((prev) =>
                                prev.includes(mod.id)
                                  ? prev.length > 1
                                    ? prev.filter((id) => id !== mod.id)
                                    : prev
                                  : [...prev, mod.id],
                              )
                            }
                            className={`text-left rounded-lg border p-3 transition-colors cursor-pointer space-y-1 ${
                              checked
                                ? 'border-emerald-600 bg-white dark:bg-zinc-950'
                                : 'border-slate-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-950/50 opacity-75'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                                {mod.fileName} · {mod.label}
                              </span>
                              <span
                                className={`text-[11px] font-medium tabular-nums ${
                                  checked ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                                }`}
                              >
                                {checked ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 dark:text-zinc-400 leading-relaxed">
                              {mod.solveeMapping}
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
                      <table className="w-full text-left text-[11px] border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400">
                            <th className="py-2 px-3 font-medium">Lapisan</th>
                            <th className="py-2 px-3 font-medium">Di Claude Code</th>
                            <th className="py-2 px-3 font-medium">Di Solvee (Browser)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80 text-slate-700 dark:text-zinc-300">
                          {LEMO_BRIDGE_COMPARISON.map((row) => (
                            <tr key={row.layer}>
                              <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                                {row.layer}
                              </td>
                              <td className="py-2 px-3">{row.claudeCode}</td>
                              <td className="py-2 px-3 text-emerald-700 dark:text-emerald-400">{row.solveeNative}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                        Ingin jalankan versi lokal di Claude Code? Salin perintah pasang atau brief proyek ini.
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard?.writeText(
                              `${LEMO_OPUSCAR_PLUGIN_META.marketplaceCmd}\n${LEMO_OPUSCAR_PLUGIN_META.installCmd}`,
                            );
                            setCopiedInstallCmd(true);
                            setTimeout(() => setCopiedInstallCmd(false), 2000);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {copiedInstallCmd ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedInstallCmd ? 'Perintah Disalin' : 'Salin Install Claude'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const brief = buildClaudeHandoffPrompt(project, activeStyle, enabledPluginModules);
                            await navigator.clipboard?.writeText(brief);
                            setCopiedPluginPrompt(true);
                            setTimeout(() => setCopiedPluginPrompt(false), 2000);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-zinc-950 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {copiedPluginPrompt ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedPluginPrompt ? 'Brief Disalin' : 'Salin Brief ke Claude'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            </>
          )}

          {step === 'edit' && (
            <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 sm:p-6 space-y-5">
              {/* Step 2 Sub-tabs */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-zinc-800 pb-4">
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-zinc-900 self-start">
                  {([
                    { id: 'scenes', label: 'Adegan & Naskah', icon: Film },
                    { id: 'audio', label: 'Suara & Musik', icon: Music },
                    { id: 'brand', label: 'Subtitle & Brand', icon: Subtitles },
                  ] as const).map((t) => {
                    const Icon = t.icon;
                    const active = editTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setEditTab(t.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                            : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {t.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setStep('export')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-semibold cursor-pointer self-start sm:self-auto whitespace-nowrap"
                >
                  Lanjut Ekspor
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {editTab === 'scenes' && (
                <div className="space-y-5">
                  {/* Full Narration Re-build */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                        Naskah Lengkap Video
                      </label>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDirectorSpeedMode(directorSpeedMode === 'fast' ? 'quality' : 'fast')}
                          className="text-xs text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white underline cursor-pointer"
                        >
                          Mode: {directorSpeedMode === 'fast' ? 'Cepat' : 'Detail'}
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={3}
                      value={scriptInput}
                      onChange={(e) => setScriptInput(e.target.value)}
                      placeholder="Tulis ulang naskah lengkap atau biarkan sistem menyusunnya otomatis..."
                      className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3.5 py-2.5 text-xs text-slate-900 dark:text-zinc-100 leading-relaxed"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isDirecting || isRunningBundle}
                        onClick={() => void handleDirectFilm()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
                      >
                        {isDirecting && !isRunningBundle ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                        Susun Ulang Adegan
                      </button>
                      <button
                        type="button"
                        disabled={isDirecting || isGeneratingTts || isRunningBundle}
                        onClick={() => void handleDirectAndVoice()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
                      >
                        {isRunningBundle ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                        Susun + Suara Narator
                      </button>
                      <button
                        type="button"
                        onClick={handleAddScene}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap ml-auto"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Tambah Adegan
                      </button>
                    </div>
                  </div>

                  {/* Horizontal Scene Strip */}
                  <div className="flex items-stretch gap-2 overflow-x-auto pb-1">
                    {project.scenes.map((scene, idx) => {
                      const isSel = selectedScene?.id === scene.id;
                      return (
                        <button
                          key={scene.id}
                          type="button"
                          onClick={() => {
                            setSelectedSceneId(scene.id);
                            handleScrub(scene.startSec + 0.35);
                          }}
                          className={`min-w-[156px] text-left rounded-lg border p-3 shrink-0 cursor-pointer transition-colors ${
                            isSel
                              ? 'border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/30'
                              : 'border-slate-200 dark:border-zinc-800 hover:border-slate-400 dark:hover:border-zinc-600'
                          }`}
                        >
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                            Adegan {idx + 1} · {scene.durationSec.toFixed(1)} dtk
                          </div>
                          <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate mt-1">
                            {scene.headline}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Scene Editor */}
                  {selectedScene && (
                    <div className="pt-4 border-t border-slate-100 dark:border-zinc-800 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
                          Mengedit {selectedScene.chapter} ({selectedScene.startSec.toFixed(1)}s – {selectedScene.endSec.toFixed(1)}s)
                        </div>
                        {project.scenes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteScene(selectedScene.id)}
                            className="inline-flex items-center gap-1 text-xs text-rose-600 hover:text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                            Judul di Layar
                          </label>
                          <input
                            type="text"
                            value={selectedScene.headline}
                            onChange={(e) => handleUpdateScene(selectedScene.id, { headline: e.target.value })}
                            className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-2 text-xs text-slate-900 dark:text-zinc-100"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                            Kata Sorotan
                          </label>
                          <input
                            type="text"
                            value={selectedScene.highlightWord}
                            onChange={(e) => handleUpdateScene(selectedScene.id, { highlightWord: e.target.value })}
                            className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-2 text-xs text-slate-900 dark:text-zinc-100"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                          Kalimat Narasi Adegan Ini
                        </label>
                        <textarea
                          rows={2}
                          value={selectedScene.narration}
                          onChange={(e) => handleUpdateScene(selectedScene.id, { narration: e.target.value })}
                          className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-2 text-xs text-slate-900 dark:text-zinc-100"
                        />
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                            Tipe Visual Babak
                          </label>
                          <select
                            value={selectedScene.visualKind || 'auto'}
                            onChange={(e) =>
                              handleUpdateScene(selectedScene.id, {
                                visualKind: e.target.value as MotionAiVisualKind,
                              })
                            }
                            className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-2.5 py-2 text-xs text-slate-900 dark:text-zinc-100"
                          >
                            {VISUAL_KIND_OPTIONS.map((o) => (
                              <option key={o.id} value={o.id}>{o.label}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                            Ilustrasi Bawaan
                          </label>
                          <select
                            value={selectedScene.objectPrimary}
                            onChange={(e) => handleUpdateScene(selectedScene.id, { objectPrimary: e.target.value as OpuscarObjectId })}
                            className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-2.5 py-2 text-xs text-slate-900 dark:text-zinc-100"
                          >
                            {OBJECT_OPTIONS.map((o) => (
                              <option key={o.id} value={o.id}>{o.label}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                            Gerak Kamera
                          </label>
                          <select
                            value={selectedScene.camera}
                            onChange={(e) => handleUpdateScene(selectedScene.id, { camera: e.target.value as OpuscarCameraMove })}
                            className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-2.5 py-2 text-xs text-slate-900 dark:text-zinc-100"
                          >
                            {CAMERA_OPTIONS.map((o) => (
                              <option key={o.id} value={o.id}>{o.label}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                            Transisi &amp; Durasi (dtk)
                          </label>
                          <div className="flex gap-1.5">
                            <select
                              value={selectedScene.transition}
                              onChange={(e) => handleUpdateScene(selectedScene.id, { transition: e.target.value as OpuscarTransitionId })}
                              className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-2 py-2 text-xs text-slate-900 dark:text-zinc-100"
                            >
                              {TRANSITION_OPTIONS.map((o) => (
                                <option key={o.id} value={o.id}>{o.label}</option>
                              ))}
                            </select>
                            <input
                              type="number"
                              min={1.8}
                              max={15}
                              step={0.1}
                              value={selectedScene.durationSec}
                              onChange={(e) => handleUpdateScene(selectedScene.id, { durationSec: Number(e.target.value) })}
                              className="w-16 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-2 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-zinc-100"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Dynamic Data & Infographic Items Editor for MotionAI Visual Kinds */}
                      {selectedScene.visualKind &&
                        ['poin', 'versus', 'grafik', 'urutan', 'kutipan', 'chat', 'checklist', 'angka', 'emoji'].includes(
                          selectedScene.visualKind,
                        ) && (
                          <div className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/50 p-3 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                                Konten Visual ({VISUAL_KIND_OPTIONS.find((v) => v.id === selectedScene.visualKind)?.label})
                              </span>
                              <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                                {VISUAL_KIND_OPTIONS.find((v) => v.id === selectedScene.visualKind)?.hint}
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {selectedScene.visualKind !== 'angka' && selectedScene.visualKind !== 'emoji' && (
                                <div className="sm:col-span-2">
                                  <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                                    Daftar Poin / Pesan / Kutipan (pisahkan tiap baris)
                                  </label>
                                  <textarea
                                    rows={3}
                                    value={(selectedScene.items || []).join('\n')}
                                    onChange={(e) =>
                                      handleUpdateScene(selectedScene.id, {
                                        items: e.target.value.split('\n').map((s) => s.trimStart()).slice(0, 5),
                                      })
                                    }
                                    placeholder={
                                      selectedScene.visualKind === 'versus'
                                        ? 'Opsi A\nOpsi B'
                                        : selectedScene.visualKind === 'kutipan'
                                          ? 'Kalimat kutipan utama'
                                          : 'Baris 1\nBaris 2\nBaris 3'
                                    }
                                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
                                  />
                                </div>
                              )}
                              {selectedScene.visualKind === 'grafik' && (
                                <div>
                                  <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                                    Nilai Grafik (pisahkan koma, cth: 85, 60, 40)
                                  </label>
                                  <input
                                    type="text"
                                    value={(selectedScene.values || []).join(', ')}
                                    onChange={(e) =>
                                      handleUpdateScene(selectedScene.id, {
                                        values: e.target.value.split(',').map((v) => v.trim()).slice(0, 5),
                                      })
                                    }
                                    placeholder="85, 60, 40"
                                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-zinc-100"
                                  />
                                </div>
                              )}
                              {(selectedScene.visualKind === 'poin' || selectedScene.visualKind === 'versus') && (
                                <div>
                                  <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                                    Ikon Emoji per Poin (pisahkan koma)
                                  </label>
                                  <input
                                    type="text"
                                    value={(selectedScene.icons || []).join(', ')}
                                    onChange={(e) =>
                                      handleUpdateScene(selectedScene.id, {
                                        icons: e.target.value.split(',').map((v) => v.trim()).slice(0, 5),
                                      })
                                    }
                                    placeholder="⚡, 🎯, 🛡️"
                                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
                                  />
                                </div>
                              )}
                              {(selectedScene.visualKind === 'angka' || selectedScene.visualKind === 'grafik') && (
                                <div>
                                  <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                                    Satuan Angka (cth: %, Rp, juta, ton)
                                  </label>
                                  <input
                                    type="text"
                                    value={selectedScene.unit || ''}
                                    onChange={(e) => handleUpdateScene(selectedScene.id, { unit: e.target.value })}
                                    placeholder="%"
                                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
                                  />
                                </div>
                              )}
                              {(selectedScene.visualKind === 'emoji' || selectedScene.visualKind === 'chat') && (
                                <div>
                                  <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                                    Emoji Utama
                                  </label>
                                  <input
                                    type="text"
                                    value={selectedScene.emoji || ''}
                                    onChange={(e) => handleUpdateScene(selectedScene.id, { emoji: e.target.value })}
                                    placeholder="✨"
                                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                      {/* AI Custom Vector Illustration (Layered SVG / Rigged Cartoon / Full-Bleed Sinematik) */}
                      <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              Ilustrasi Vektor AI Berlapis &amp; Kartun Rigged
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                              {svgBatchProgress
                                ? `Menggambar babak ${svgBatchProgress.done}/${svgBatchProgress.total}...`
                                : selectedScene.customSvgMarkup
                                  ? `Ilustrasi siap (${selectedScene.customSvgEngine || 'AI'}) · aktif di pratinjau & ekspor.`
                                  : 'Pilih mode layer (Ilustrasi Berlapis, Kartun Rigged, atau Sinematik) lalu gambar SVG animasi.'}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={Boolean(generatingSvgSceneIds[selectedScene.id] || svgBatchProgress)}
                              onClick={() => void generateSingleSceneSvg(selectedScene, activeStyle, undefined, true, false, 'ilustrasi')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                            >
                              {generatingSvgSceneIds[selectedScene.id] ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Sparkles className="w-3.5 h-3.5" />
                              )}
                              Ilustrasi Berlapis
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(generatingSvgSceneIds[selectedScene.id] || svgBatchProgress)}
                              onClick={() => void generateSingleSceneSvg(selectedScene, activeStyle, undefined, true, false, 'kartun')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-600/50 bg-white dark:bg-zinc-950 hover:bg-emerald-50 dark:hover:bg-zinc-900 disabled:opacity-60 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                            >
                              Kartun Rigged
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(generatingSvgSceneIds[selectedScene.id] || svgBatchProgress)}
                              onClick={() => void generateSingleSceneSvg(selectedScene, activeStyle, undefined, true, false, 'sinematik')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 hover:bg-slate-50 dark:hover:bg-zinc-900 disabled:opacity-60 text-slate-700 dark:text-zinc-200 text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0"
                            >
                              Sinematik
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(svgBatchProgress)}
                              onClick={() => void generateAllScenesSvg(project.scenes, activeStyle, undefined, true)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 hover:bg-slate-50 dark:hover:bg-zinc-900 disabled:opacity-60 text-slate-700 dark:text-zinc-200 text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0"
                            >
                              {svgBatchProgress ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <RotateCcw className="w-3.5 h-3.5" />
                              )}
                              Semua ({project.scenes.length})
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-[1fr_170px_96px] gap-2.5 items-start">
                          <div>
                            <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                              Deskripsi Visual Adegan (Objek, Karakter, Latar)
                            </label>
                            <textarea
                              rows={2}
                              value={selectedScene.customVisualPrompt || ''}
                              onChange={(e) => handleUpdateScene(selectedScene.id, { customVisualPrompt: e.target.value })}
                              placeholder="Contoh: Lima gerobak dorong penuh koin tembaga di depan loket pajak dengan petugas kaget berkeringat"
                              className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                              Suasana Cahaya
                            </label>
                            <select
                              value={selectedScene.customSceneMood || 'daylight'}
                              onChange={(e) =>
                                handleUpdateScene(selectedScene.id, {
                                  customSceneMood: e.target.value as OpuscarSceneMood,
                                })
                              }
                              className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-2 text-xs text-slate-900 dark:text-zinc-100"
                            >
                              <option value="morning">Pagi Cerah</option>
                              <option value="daylight">Siang Terang</option>
                              <option value="golden-hour">Senja Emas</option>
                              <option value="twilight">Sore Ungu</option>
                              <option value="night">Malam Gelap</option>
                              <option value="rain">Hujan Mendung</option>
                              <option value="dramatic">Dramatis</option>
                              <option value="warm">Hangat</option>
                            </select>
                          </div>
                          <div className="flex flex-col items-center justify-center">
                            {selectedScene.customSvgMarkup && sanitizeOpuscarSvg(selectedScene.customSvgMarkup) ? (
                              <img
                                src={svgMarkupToDataUrl(sanitizeOpuscarSvg(selectedScene.customSvgMarkup) as string)}
                                alt={`Pratinjau ilustrasi ${selectedScene.chapter}`}
                                referrerPolicy="no-referrer"
                                className="w-24 h-24 rounded-lg border border-slate-300 dark:border-zinc-700 object-cover bg-white dark:bg-zinc-900"
                              />
                            ) : (
                              <div className="w-24 h-24 rounded-lg border border-dashed border-slate-300 dark:border-zinc-700 flex items-center justify-center text-[10px] text-center text-slate-400 dark:text-zinc-500 px-1.5">
                                Belum digambar
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                            Angka Sorotan (opsional)
                          </label>
                          <input
                            type="text"
                            value={selectedScene.bigNumber || ''}
                            onChange={(e) => handleUpdateScene(selectedScene.id, { bigNumber: e.target.value })}
                            placeholder="Contoh: 100°C atau Rp50rb"
                            className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-zinc-100"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                            Keterangan Angka
                          </label>
                          <input
                            type="text"
                            value={selectedScene.bigNumberLabel || ''}
                            onChange={(e) => handleUpdateScene(selectedScene.id, { bigNumberLabel: e.target.value })}
                            placeholder="SUHU DIDIH"
                            className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-2 text-xs text-slate-900 dark:text-zinc-100"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                            Efek Suara Transisi
                          </label>
                          <select
                            value={selectedScene.sfxCue}
                            onChange={(e) => handleUpdateScene(selectedScene.id, { sfxCue: e.target.value as OpuscarScene['sfxCue'] })}
                            className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-2.5 py-2 text-xs text-slate-900 dark:text-zinc-100"
                          >
                            {SFX_OPTIONS.map((o) => (
                              <option key={o.id} value={o.id}>{o.label}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {editTab === 'audio' && (
                <div className="space-y-6">
                  {/* Narrator Voice */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Suara Narator Indonesia
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <select
                        value={selectedVoice}
                        onChange={(e) => setSelectedVoice(e.target.value)}
                        aria-label="Pilih suara narator"
                        className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-2.5 text-xs text-slate-900 dark:text-zinc-100"
                      >
                        {VOICE_OPTIONS.map((v) => (
                          <option key={v.id} value={v.id}>{v.label}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={isGeneratingTts}
                        onClick={handleGenerateTts}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                      >
                        {isGeneratingTts ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Volume2 className="w-3.5 h-3.5" />}
                        {isGeneratingTts ? 'Membuat suara...' : 'Buat Suara Narator'}
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSpeakBrowser}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap"
                      >
                        Pratinjau Suara Browser
                      </button>
                      <button
                        type="button"
                        disabled={isTranscribing}
                        onClick={handleToggleMic}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs cursor-pointer whitespace-nowrap ${
                          isRecordingMic
                            ? 'border-rose-600 bg-rose-600 text-white'
                            : 'border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900'
                        }`}
                      >
                        {isRecordingMic ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                        {isRecordingMic ? 'Hentikan Rekaman' : isTranscribing ? 'Menyinkronkan...' : 'Rekam Suara Sendiri'}
                      </button>
                      <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap">
                        <FileAudio className="w-3.5 h-3.5" />
                        Unggah File Suara
                        <input
                          type="file"
                          accept="audio/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleUploadAudio(f);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                    {audioSourceLabel && (
                      <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-400">
                        <span>Aktif: {audioSourceLabel}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setAudioUrl((prev) => {
                              if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
                              return null;
                            });
                            setAudioBlob(null);
                            setAudioDuration(0);
                            setAudioSourceLabel(null);
                          }}
                          className="underline cursor-pointer"
                        >
                          Hapus suara
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Background Music & Sound Effects */}
                  <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-zinc-800">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Musik Latar &amp; Efek Suara
                      </h3>
                      <div className="flex items-center gap-4 text-xs text-slate-700 dark:text-zinc-300">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={project.enableBgm}
                            onChange={(e) => setProject((p) => ({ ...p, enableBgm: e.target.checked }))}
                            className="accent-emerald-600"
                          />
                          Musik
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={project.enableFoley}
                            onChange={(e) => setProject((p) => ({ ...p, enableFoley: e.target.checked }))}
                            className="accent-emerald-600"
                          />
                          Efek Transisi
                        </label>
                      </div>
                    </div>

                    {project.enableBgm && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={project.bgmPreset}
                            onChange={(e) => setProject((p) => ({ ...p, bgmPreset: e.target.value as OpuscarBgmPreset }))}
                            disabled={Boolean(customBgmUrl)}
                            aria-label="Pilih musik latar"
                            className="flex-1 min-w-[200px] rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-2 text-xs text-slate-900 dark:text-zinc-100 disabled:opacity-50"
                          >
                            <option value="auto">Otomatis Sesuai Tema</option>
                            <option value="lo-fi-editorial">Lo-Fi Hangat Editorial</option>
                            <option value="synthwave-drive">Synthwave Energi</option>
                            <option value="zen-koto">Zen Tenang Pentatonik</option>
                            <option value="retro-chiptune">Retro 8-Bit Ceria</option>
                            <option value="tension-pulse">Ketegangan Dokumenter</option>
                            <option value="none">Tanpa Musik</option>
                          </select>
                          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap">
                            <Upload className="w-3.5 h-3.5" />
                            Unggah MP3/WAV
                            <input
                              type="file"
                              accept="audio/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  const url = URL.createObjectURL(f);
                                  setCustomBgmUrl((prev) => {
                                    if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
                                    return url;
                                  });
                                  setCustomBgmBlob(f);
                                  setCustomBgmName(f.name);
                                }
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                        {customBgmName && (
                          <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-400">
                            <span className="truncate">Musik sendiri: {customBgmName}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setCustomBgmUrl((prev) => {
                                  if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
                                  return null;
                                });
                                setCustomBgmBlob(null);
                                setCustomBgmName(null);
                              }}
                              className="underline cursor-pointer shrink-0"
                            >
                              Kembali ke bawaan
                            </button>
                          </div>
                        )}
                        <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-zinc-400">
                          <span className="w-28 shrink-0">Volume Musik</span>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={project.bgmVolume}
                            onChange={(e) => setProject((p) => ({ ...p, bgmVolume: Number(e.target.value) }))}
                            className="flex-1 accent-emerald-600"
                          />
                          <span className="tabular-nums font-mono w-10 text-right">
                            {Math.round(project.bgmVolume * 100)}%
                          </span>
                        </div>
                      </div>
                    )}

                    {project.enableFoley && (
                      <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-zinc-400">
                        {project.foleyVolume > 0.02 ? (
                          <Volume2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <VolumeX className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="w-22 shrink-0">Volume Efek</span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={project.foleyVolume}
                          onChange={(e) => setProject((p) => ({ ...p, foleyVolume: Number(e.target.value) }))}
                          className="flex-1 accent-emerald-600"
                        />
                        <span className="tabular-nums font-mono w-10 text-right">
                          {Math.round(project.foleyVolume * 100)}%
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {editTab === 'brand' && (
                <div className="space-y-6">
                  {/* 12 Subtitle Styles */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                          Gaya Subtitle ({SUBTITLE_STYLES.length} pilihan)
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-zinc-400">
                          Klik untuk langsung melihat perubahan di layar pratinjau.
                        </p>
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={project.showSubtitles}
                          onChange={(e) => setProject((p) => ({ ...p, showSubtitles: e.target.checked }))}
                          className="accent-emerald-600"
                        />
                        Tampilkan
                      </label>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {SUBTITLE_STYLES.map((sub) => {
                        const active = subtitleStyle === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => setSubtitleStyle(sub.id)}
                            className={`text-left rounded-lg border p-2.5 cursor-pointer transition-colors ${
                              active
                                ? 'border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/30'
                                : 'border-slate-200 dark:border-zinc-800 hover:border-slate-400 dark:hover:border-zinc-600'
                            }`}
                          >
                            <div className="text-xs font-semibold text-slate-900 dark:text-white">
                              {sub.label}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                              {sub.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* MotionAI Accent Color Scheme & 3-Second Hook Overlay */}
                  <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-zinc-800">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Warna Aksen &amp; Hook 3 Detik Awal
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        Pilih skema warna MotionAI dan teks pembuka cepat di bagian atas layar pada 3 detik pertama.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-[11px] text-slate-500 dark:text-zinc-400">
                        Skema Warna Latar &amp; Kartu
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setProject((p) => ({ ...p, accentColorName: undefined }))}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                            !project.accentColorName
                              ? 'border-emerald-600 bg-emerald-50/50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
                              : 'border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300'
                          }`}
                        >
                          Otomatis Gaya
                        </button>
                        {(Object.entries(MOTION_AI_COLOR_SCHEMES) as Array<[MotionAiAccentColor, typeof MOTION_AI_COLOR_SCHEMES.kuning]>).map(
                          ([key, cfg]) => {
                            const active = project.accentColorName === key;
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => setProject((p) => ({ ...p, accentColorName: key }))}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                                  active
                                    ? 'border-emerald-600 bg-emerald-50/40 text-slate-900 dark:bg-emerald-950/30 dark:text-white'
                                    : 'border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300'
                                }`}
                              >
                                <span
                                  className="w-3 h-3 rounded-sm border border-black/20 shrink-0"
                                  style={{ backgroundColor: cfg.bg }}
                                />
                                {cfg.label}
                              </button>
                            );
                          },
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                          Gaya Hook 3 Detik
                        </label>
                        <select
                          value={project.hookKind || 'none'}
                          onChange={(e) => setProject((p) => ({ ...p, hookKind: e.target.value as MotionAiHookKind }))}
                          className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-2.5 py-2 text-xs text-slate-900 dark:text-zinc-100"
                        >
                          {HOOK_KIND_OPTIONS.map((h) => (
                            <option key={h.id} value={h.id}>{h.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                          Teks Hook Pembuka (tampil 0–3 dtk)
                        </label>
                        <input
                          type="text"
                          value={project.hookText || ''}
                          onChange={(e) => setProject((p) => ({ ...p, hookText: e.target.value }))}
                          placeholder="Contoh: JANGAN SKIP! INI FAKTANYA..."
                          className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-2 text-xs text-slate-900 dark:text-zinc-100"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Brand Handle & Logo */}
                  <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-zinc-800">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Identitas Akun &amp; Logo
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                          Nama Akun (@handle)
                        </label>
                        <input
                          type="text"
                          value={project.handle}
                          onChange={(e) => setProject((p) => ({ ...p, handle: e.target.value }))}
                          placeholder="@nama_akun"
                          className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-2 text-xs text-slate-900 dark:text-zinc-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">
                          Logo Brand (PNG / JPG)
                        </label>
                        <div className="flex items-center gap-2">
                          <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap">
                            <Upload className="w-3.5 h-3.5" />
                            {logoUrl ? 'Ganti Logo' : 'Unggah Logo'}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                handleUploadLogo(e.target.files?.[0] || null);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          {logoUrl && (
                            <button
                              type="button"
                              onClick={handleClearLogo}
                              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                      <div className="space-y-1.5">
                        <label className="block text-[11px] text-slate-500 dark:text-zinc-400">
                          Energi Animasi
                        </label>
                        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-zinc-900">
                          {([
                            ['calm', 'Halus'],
                            ['dynamic', 'Dinamis'],
                            ['extreme', 'Ekspresif'],
                          ] as const).map(([id, label]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setMotionEnergy(id)}
                              className={`py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                                motionEnergy === id
                                  ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                                  : 'text-slate-600 dark:text-zinc-400'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-[11px] text-slate-500 dark:text-zinc-400">
                          Tata Letak Visual
                        </label>
                        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-zinc-900">
                          {([
                            ['auto', 'Otomatis'],
                            ['cinematic', 'Sinematik'],
                            ['card', 'Kartu'],
                          ] as const).map(([id, label]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setLayoutMode(id)}
                              className={`py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                                layoutMode === id
                                  ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                                  : 'text-slate-600 dark:text-zinc-400'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-5 text-xs text-slate-700 dark:text-zinc-300 pt-1">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={project.showProgressBar}
                          onChange={(e) => setProject((p) => ({ ...p, showProgressBar: e.target.checked }))}
                          className="accent-emerald-600"
                        />
                        Garis progres atas
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(project.showTopMotif)}
                          onChange={(e) => setProject((p) => ({ ...p, showTopMotif: e.target.checked }))}
                          className="accent-emerald-600"
                        />
                        Label bab atas
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(project.showBottomCard)}
                          onChange={(e) => setProject((p) => ({ ...p, showBottomCard: e.target.checked }))}
                          className="accent-emerald-600"
                        />
                        Kartu info bawah
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={project.showFilmGrain}
                          onChange={(e) => setProject((p) => ({ ...p, showFilmGrain: e.target.checked }))}
                          className="accent-emerald-600"
                        />
                        Tekstur film halus
                      </label>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setStep('idea')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Kembali ke Ide &amp; Template
                </button>
                <button
                  type="button"
                  onClick={() => setStep('export')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Pratinjau &amp; Unduh
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </section>
          )}

          {step === 'export' && (
            <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 sm:p-6 space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Siap Unduh Tanpa Watermark
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Periksa ringkasan video di bawah sebelum mengunduh file siap unggah ke TikTok, Reels, atau YouTube Shorts.
                </p>
              </div>

              {/* Clean Summary Grid */}
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4 py-4 border-y border-slate-100 dark:border-zinc-800 text-xs">
                <div>
                  <dt className="text-slate-500 dark:text-zinc-400">Resolusi</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {exportDims.w}×{exportDims.h} ({project.aspect})
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-zinc-400">Durasi</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {project.totalDurationSec.toFixed(1)} detik ({project.scenes.length} adegan)
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-zinc-400">Gaya Visual</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                    {activeStyle.name}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-zinc-400">Gaya Subtitle</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {project.showSubtitles ? currentSubtitleLabel : 'Nonaktif'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-zinc-400">Audio</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {[
                      audioBlob ? 'Narator' : null,
                      project.enableBgm && project.bgmPreset !== 'none' ? 'Musik' : null,
                      project.enableFoley ? 'Efek' : null,
                    ]
                      .filter(Boolean)
                      .join(' + ') || 'Hening'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-zinc-400">Watermark</dt>
                  <dd className="font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                    Tidak ada
                  </dd>
                </div>
              </dl>

              {/* Resolution Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-zinc-900">
                  <button
                    type="button"
                    onClick={() => setExportHd(true)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                      exportHd
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                        : 'text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    HD Penuh ({getAspectDimensions(project.aspect, true).w}×{getAspectDimensions(project.aspect, true).h})
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportHd(false)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                      !exportHd
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                        : 'text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    Ringan ({getAspectDimensions(project.aspect, false).w}×{getAspectDimensions(project.aspect, false).h})
                  </button>
                </div>

                {!audioBlob && (
                  <button
                    type="button"
                    onClick={() => {
                      setStep('edit');
                      setEditTab('audio');
                    }}
                    className="text-xs text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Tambah suara narator dulu
                  </button>
                )}
              </div>

              {/* Primary Export Button */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleExportMp4}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  {isExporting
                    ? exportPhase === 'converting'
                      ? 'Mengonversi ke MP4...'
                      : `Merender Video (${exportProgress}%)`
                    : `Unduh Video MP4 (${exportDims.w}×${exportDims.h})`}
                </button>
                {isExporting && (
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 transition-all duration-150"
                      style={{ width: `${exportProgress}%` }}
                    />
                  </div>
                )}
              </div>

              {/* Secondary Export Assets */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={handleDownloadSrt}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap"
                >
                  <Subtitles className="w-3.5 h-3.5" />
                  Unduh Subtitle SRT
                </button>
                <button
                  type="button"
                  onClick={handleOpenContactSheet}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap"
                >
                  <Grid className="w-3.5 h-3.5" />
                  Lembar Storyboard
                </button>
                <button
                  type="button"
                  onClick={handleCopyFullScript}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap"
                >
                  {copiedScript ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedScript ? 'Naskah Disalin' : 'Salin Naskah'}
                </button>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setStep('edit')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Kembali Edit Naskah &amp; Tampilan
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Right: Sticky Clean Phone-Style Live Preview Stage */}
        <aside className="xl:col-span-5 xl:sticky xl:top-20 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {project.title}
                </h3>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                  {activeStyle.name} · {project.aspect}
                  {uploadedPhotos.length > 0 ? ` · ${uploadedPhotos.length} foto` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={handleTogglePlay}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isPlaying ? 'Jeda' : 'Putar'}
              </button>
            </div>

            {/* Interactive Stage */}
            <div className="flex items-center justify-center rounded-lg bg-slate-100 dark:bg-zinc-900 p-4 min-h-[340px]">
              <div
                className={`${previewAspectClass} relative rounded-lg overflow-hidden border border-slate-300 dark:border-zinc-700 bg-black shadow-md cursor-crosshair`}
                onPointerMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  if (rect.width <= 0 || rect.height <= 0) return;
                  pointerRef.current = {
                    x: ((e.clientX - rect.left) / rect.width - 0.5) * 2,
                    y: ((e.clientY - rect.top) / rect.height - 0.5) * 2,
                  };
                  drawLivePreview();
                }}
                onPointerLeave={() => {
                  pointerRef.current = { x: 0, y: 0 };
                  drawLivePreview();
                }}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const nx = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
                  const ny = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.5;
                  burstsRef.current = [
                    ...burstsRef.current.slice(-5),
                    { x: nx, y: ny, age: 0, color: activeStyle.palette.accent },
                  ];
                  if (project.enableFoley) {
                    const actx = getOrCreateAudioCtx();
                    if (actx) {
                      triggerOpuscarSfx(
                        actx,
                        actx.destination,
                        'tick',
                        activeStyle.soundProfile,
                        Math.min(1, project.foleyVolume * 0.75),
                      );
                    }
                  }
                  ensureFxLoop();
                }}
                title="Gerakkan kursor untuk paralaks · Klik untuk efek sentuh"
              >
                <canvas
                  ref={previewCanvasRef}
                  width={previewDims.w}
                  height={previewDims.h}
                  className="w-full h-full block"
                />
              </div>
            </div>

            {/* Scrubber Bar */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleScrub(0)}
                aria-label="Ulang dari awal"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <input
                type="range"
                min={0}
                max={Math.max(1, project.totalDurationSec)}
                step={0.05}
                value={Math.min(currentSec, project.totalDurationSec)}
                onChange={(e) => handleScrub(Number(e.target.value))}
                aria-label="Timeline pratinjau video"
                className="flex-1 accent-emerald-600 cursor-pointer"
              />
              <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-zinc-300 shrink-0">
                {currentSec.toFixed(1)}s / {project.totalDurationSec.toFixed(1)}s
              </span>
            </div>

            {/* Quick Scene Jumper */}
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-zinc-400 pt-2 border-t border-slate-100 dark:border-zinc-800">
              <span className="truncate">{activeScene?.chapter}</span>
              <span className="shrink-0">Pratinjau langsung</span>
            </div>
          </div>
        </aside>
      </div>

      {/* Contact Sheet Modal */}
      {contactSheetUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setContactSheetUrl(null)}
        >
          <div
            className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl max-w-4xl w-full max-h-[90vh] overflow-auto p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Lembar Storyboard — {project.title}
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={contactSheetUrl}
                  download={`solvee-storyboard-${activeStyle.slug}.png`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh PNG
                </a>
                <button
                  type="button"
                  onClick={() => setContactSheetUrl(null)}
                  aria-label="Tutup storyboard"
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <img
              src={contactSheetUrl}
              alt={`Storyboard ${project.title}`}
              className="w-full rounded-lg border border-slate-200 dark:border-zinc-800"
            />
          </div>
        </div>
      )}
      {/* Hidden file / audio elements & Reference Video Modal Player */}
      {previewRefVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewRefVideo(null)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-12"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="md:col-span-6 bg-black flex items-center justify-center">
              <video
                src={previewRefVideo.videoUrl}
                controls
                autoPlay
                playsInline
                className="w-full max-h-[72vh] object-contain"
              />
            </div>
            <div className="md:col-span-6 p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                      {previewRefVideo.categoryLabel} · {previewRefVideo.durationSec} dtk
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug mt-0.5">
                      {previewRefVideo.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewRefVideo(null)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-900 cursor-pointer shrink-0"
                    aria-label="Tutup pratinjau video"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                  {previewRefVideo.summary}
                </p>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Ciri Visual Utama
                  </div>
                  <ul className="space-y-1 text-xs text-slate-700 dark:text-zinc-300">
                    {previewRefVideo.visualSignature.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Pola Ritme & Cerita
                  </div>
                  <ul className="space-y-1 text-xs text-slate-700 dark:text-zinc-300">
                    {previewRefVideo.pacingFormula.map((item, i) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0 tabular-nums">
                          {i + 1}.
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => handleUseReferenceVideo(previewRefVideo)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Gunakan Gaya & Naskah Ini
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewRefVideo(null)}
                  className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer whitespace-nowrap"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
