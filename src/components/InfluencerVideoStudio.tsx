import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftToLine,
  ArrowRight,
  ArrowRightToLine,
  AudioLines,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  Film,
  Github,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Subtitles,
  Trash2,
  Upload,
  Volume2,
  Wand2,
  ZoomIn,
} from 'lucide-react';
import {
  ATTACHED_INFLUENCER_REFERENCES,
  GITHUB_REFERENCE_ASSETS,
  buildCuesFromTranscript,
  buildSrtFromCues,
  buildVttFromCues,
  cleanFillerWordsFromText,
  computeWaveformPeaks,
  encodeAudioSegmentsTo16kWavBase64,
  formatSecClock,
  generateDynamicSpeechWaveform,
  parseSrtOrTranscriptToCues,
} from '../data/studioPresets';
import type {
  AttachedReferencePreset,
  EditingBlueprint,
  GithubAnimationPreset,
  KeepSegment,
  ReferenceVideoItem,
  RepurposeAngle,
  SocialPublishMeta,
  SubtitleCue,
  SubtitleStylePreset,
} from '../types/studio';
import { getCurrentUserAuthHeaders } from '../lib/firebase';

interface InfluencerVideoStudioProps {
  onSendScriptToExplainer: (script: string) => void;
}

type StudioStepTab = 'caption' | 'cut' | 'reference' | 'finish';
type NoiseReductionLevel = 'off' | 'light' | 'medium' | 'strong';

interface AudioDspChain {
  ctx: AudioContext;
  source: MediaElementAudioSourceNode;
  hp: BiquadFilterNode;
  mud: BiquadFilterNode;
  presence: BiquadFilterNode;
  lp: BiquadFilterNode;
  comp: DynamicsCompressorNode;
  gain: GainNode;
  exportDest: MediaStreamAudioDestinationNode;
}

interface SilenceGap {
  startSec: number;
  endSec: number;
  kind: 'silence' | 'hesitation';
}

const SUBTITLE_STYLE_OPTIONS: Array<{
  id: SubtitleStylePreset;
  name: string;
  desc: string;
}> = [
  {
    id: 'capcut-karaoke',
    name: '⚡ CapCut Pro Karaoke Bounce',
    desc: 'Fitur CapCut Pro — Kata yang diucapkan melompat dinamis dengan kilau emas neon & bayangan stroke tebal.',
  },
  {
    id: 'editorial-italic',
    name: 'Editorial Putih + Kuning Italic',
    desc: 'Sesuai Ref #1 — Teks putih tebal dengan kata kunci miring kuning bercahaya.',
  },
  {
    id: 'dark-box',
    name: 'Kotak Hitam Transparan',
    desc: 'Sesuai Ref #1 & #3 — Latar belakang hitam rounded kontras tinggi.',
  },
  {
    id: 'hud-spotlight',
    name: 'HUD Step Card + Kotak Gelap',
    desc: 'Sesuai Ref #3 — Kartu langkah frosted di kiri atas + subtitle kontras.',
  },
  {
    id: 'highlighter-bold',
    name: 'Stabilo Blok Kuning Tajam',
    desc: 'Sesuai Ref #2 — Kata kunci disorot blok kuning terang di tengah bawah.',
  },
];

const GITHUB_ANIMATION_OPTIONS: Array<{
  id: GithubAnimationPreset;
  name: string;
  repoHint: string;
  desc: string;
}> = [
  {
    id: 'hud-step-tracker',
    name: 'HUD Step Tracker',
    repoHint: 'motion-canvas · Ref #3',
    desc: 'Kartu langkah frosted kiri-atas + bingkai garis putus dinamis tiap pergantian klip.',
  },
  {
    id: 'news-highlighter',
    name: 'News Quote & Stabilo Sweep',
    repoHint: 'lemo-opuscar · Ref #1',
    desc: 'Kartu kutipan editorial dengan animasi coretan stabilo kuning bergerak.',
  },
  {
    id: 'kinetic-counter',
    name: 'Kinetic Bar & Counter',
    repoHint: 'remotion-templates · Ref #2',
    desc: 'Grafik batang animasi spring & penghitung progres segmen di sudut kanan atas.',
  },
  {
    id: 'editorial-grid-frame',
    name: 'Lemo Viewfinder & Progress Bar',
    repoHint: 'lemo-opuscar · remotion',
    desc: 'Progress bar 3px di tepi atas + tanda bidik minimalis + tempo cut sinematik.',
  },
  {
    id: 'none',
    name: 'Tanpa Animasi Tambahan',
    repoHint: 'Klip bersih + caption',
    desc: 'Hanya menampilkan video, hook pembuka, caption, dan CTA.',
  },
];

async function probeVideoAndExtractFrames(
  fileOrUrl: File | string,
  frameCount = 2,
): Promise<{ url: string; durationSec: number; width: number; height: number; frames: string[] }> {
  const url = typeof fileOrUrl === 'string' ? fileOrUrl : URL.createObjectURL(fileOrUrl);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'metadata';
  video.crossOrigin = 'anonymous';
  video.src = url;

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => resolve(), 6000);
    video.onloadedmetadata = () => {
      clearTimeout(timer);
      resolve();
    };
    video.onerror = () => {
      clearTimeout(timer);
      reject(new Error('Format video tidak didukung oleh browser.'));
    };
  });

  const durationSec = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 15;
  const width = video.videoWidth || 720;
  const height = video.videoHeight || 1280;
  const frames: string[] = [];

  if (frameCount > 0) {
    try {
      const canvas = document.createElement('canvas');
      const targetW = 320;
      const targetH = Math.max(180, Math.round((height / Math.max(1, width)) * targetW));
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const sampleRatios = frameCount === 2 ? [0.18, 0.62] : [0.22];
        for (const ratio of sampleRatios) {
          const seekTo = Math.min(Math.max(0.2, durationSec * ratio), Math.max(0.2, durationSec - 0.2));
          await new Promise<void>((resolve) => {
            const t = setTimeout(resolve, 1800);
            video.onseeked = () => {
              clearTimeout(t);
              resolve();
            };
            video.currentTime = seekTo;
          });
          ctx.drawImage(video, 0, 0, targetW, targetH);
          frames.push(canvas.toDataURL('image/jpeg', 0.72));
        }
      }
    } catch {
      // Skip frame grab gracefully
    }
  }

  return { url, durationSec, width, height, frames };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function detectSilenceAndHesitationGaps(
  audioBuffer: AudioBuffer,
  options: { thresholdRms: number; minSilenceSec: number; removeBriefHesitations: boolean },
): { gaps: SilenceGap[]; keptSegments: KeepSegment[] } {
  const { thresholdRms, minSilenceSec, removeBriefHesitations } = options;
  const channel = audioBuffer.getChannelData(0);
  const sampleRate = audioBuffer.sampleRate;
  const bucketSec = 0.08;
  const bucketSamples = Math.max(1, Math.floor(sampleRate * bucketSec));

  // Build active speech intervals
  const rawActive: Array<{ startSec: number; endSec: number }> = [];
  let speechStart: number | null = null;

  for (let i = 0; i < channel.length; i += bucketSamples) {
    const endSample = Math.min(channel.length, i + bucketSamples);
    let sumSq = 0;
    for (let j = i; j < endSample; j += 1) {
      const s = channel[j];
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, endSample - i));
    const sec = i / sampleRate;
    if (rms >= thresholdRms) {
      if (speechStart === null) speechStart = sec;
    } else if (speechStart !== null) {
      rawActive.push({ startSec: speechStart, endSec: sec });
      speechStart = null;
    }
  }
  if (speechStart !== null) {
    rawActive.push({ startSec: speechStart, endSec: audioBuffer.duration });
  }

  // Merge active spans separated by short natural gaps < minSilenceSec
  const mergedSpeech: Array<{ startSec: number; endSec: number }> = [];
  for (const seg of rawActive) {
    const prev = mergedSpeech[mergedSpeech.length - 1];
    if (prev && seg.startSec - prev.endSec < minSilenceSec) {
      prev.endSec = seg.endSec;
    } else {
      mergedSpeech.push({ ...seg });
    }
  }

  // Filter out tiny breath ticks / isolated "ee / emm" hesitation blips (< 0.45s surrounded by silence)
  const cleanSpeech: Array<{ startSec: number; endSec: number }> = [];
  const gaps: SilenceGap[] = [];
  let prevEnd = 0;

  for (const sp of mergedSpeech) {
    const dur = sp.endSec - sp.startSec;
    if (sp.startSec - prevEnd >= minSilenceSec) {
      gaps.push({
        startSec: Math.round(prevEnd * 10) / 10,
        endSec: Math.round(sp.startSec * 10) / 10,
        kind: 'silence',
      });
    }
    if (removeBriefHesitations && dur < 0.45) {
      gaps.push({
        startSec: Math.round(sp.startSec * 10) / 10,
        endSec: Math.round(sp.endSec * 10) / 10,
        kind: 'hesitation',
      });
      prevEnd = sp.endSec;
      continue;
    }
    // Add 0.08s breathing pad around spoken phrases so consonant onset/ending isn't clipped
    const paddedStart = Math.max(0, Math.round((sp.startSec - 0.08) * 10) / 10);
    const paddedEnd = Math.min(audioBuffer.duration, Math.round((sp.endSec + 0.08) * 10) / 10);
    const lastKept = cleanSpeech[cleanSpeech.length - 1];
    if (lastKept && paddedStart <= lastKept.endSec + 0.15) {
      lastKept.endSec = Math.max(lastKept.endSec, paddedEnd);
    } else {
      cleanSpeech.push({ startSec: paddedStart, endSec: paddedEnd });
    }
    prevEnd = sp.endSec;
  }

  if (audioBuffer.duration - prevEnd >= minSilenceSec) {
    gaps.push({
      startSec: Math.round(prevEnd * 10) / 10,
      endSec: Math.round(audioBuffer.duration * 10) / 10,
      kind: 'silence',
    });
  }

  const keptSegments: KeepSegment[] =
    cleanSpeech.length > 0
      ? cleanSpeech.map((sp, idx) => ({
          id: `seg-clean-${idx + 1}`,
          startSec: sp.startSec,
          endSec: sp.endSec,
          label: idx === 0 ? 'Pembuka Bersih' : idx === cleanSpeech.length - 1 ? 'Penutup Bersih' : `Klip Bersih #${idx + 1}`,
          kind: idx === 0 ? 'hook' : idx === cleanSpeech.length - 1 ? 'cta' : 'insight',
          reason: 'Bagian diam & jeda ee/emm dibuang',
          enabled: true,
        }))
      : [
          {
            id: 'seg-clean-1',
            startSec: 0,
            endSec: Math.min(audioBuffer.duration, 150),
            label: 'Klip Utama',
            kind: 'hook',
            enabled: true,
          },
        ];

  return { gaps, keptSegments };
}

export function InfluencerVideoStudio({ onSendScriptToExplainer }: InfluencerVideoStudioProps) {
  const [stepTab, setStepTab] = useState<StudioStepTab>('caption');

  // Video source + Timeline Cut & Audio Edit state (Step 2)
  const [mainVideoUrl, setMainVideoUrl] = useState<string | null>(null);
  const [mainVideoName, setMainVideoName] = useState<string>('');
  const [mainFile, setMainFile] = useState<File | null>(null);
  const [mainMeta, setMainMeta] = useState<{ durationSec: number; width: number; height: number } | null>(null);
  const [keepSegments, setKeepSegments] = useState<KeepSegment[]>([
    { id: 'seg-1', startSec: 0, endSec: 30, label: 'Klip Utama', kind: 'hook', enabled: true },
  ]);
  const [selectedSegId, setSelectedSegId] = useState<string>('seg-1');
  const [playheadSourceSec, setPlayheadSourceSec] = useState<number>(0);
  const [timelineZoom, setTimelineZoom] = useState<1 | 2 | 4>(1);
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>(() => generateDynamicSpeechWaveform(120));
  const [silenceGaps, setSilenceGaps] = useState<SilenceGap[]>([]);
  const [removeBriefHesitations, setRemoveBriefHesitations] = useState<boolean>(true);
  const [silenceSensitivity, setSilenceSensitivity] = useState<'gentle' | 'balanced' | 'tight'>('balanced');
  const [isScanningSilence, setIsScanningSilence] = useState<boolean>(false);

  // Audio DSP (Noise Reduction, Voice Clarity, Auto Leveler, Gain, Playback Speed)
  const [noiseReduction, setNoiseReduction] = useState<NoiseReductionLevel>('off');
  const [voiceClarity, setVoiceClarity] = useState<boolean>(false);
  const [autoLeveler, setAutoLeveler] = useState<boolean>(false);
  const [audioGainPct, setAudioGainPct] = useState<number>(100);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [seekRenderTick, setSeekRenderTick] = useState<number>(0);

  // STEP 1: Caption from Video Speech or Uploaded WAV Audio
  const [transcript, setTranscript] = useState<string>(ATTACHED_INFLUENCER_REFERENCES[0].sampleTranscript);
  const [subtitleCues, setSubtitleCues] = useState<SubtitleCue[]>(() =>
    buildCuesFromTranscript(ATTACHED_INFLUENCER_REFERENCES[0].sampleTranscript, 30, 4, true),
  );
  const [wordsPerCue, setWordsPerCue] = useState<number>(4);
  const [removeFillers, setRemoveFillers] = useState<boolean>(true);
  const [isExtractingAudioStt, setIsExtractingAudioStt] = useState<boolean>(false);
  const [isGeneratingSubs, setIsGeneratingSubs] = useState<boolean>(false);
  const [isListeningMic, setIsListeningMic] = useState<boolean>(false);
  const [uploadedWavName, setUploadedWavName] = useState<string>('');
  const [overrideAudioUrl, setOverrideAudioUrl] = useState<string | null>(null);
  const [useOverrideAudio, setUseOverrideAudio] = useState<boolean>(false);

  // STEP 3: Reference Videos & GitHub Animations
  const [references, setReferences] = useState<ReferenceVideoItem[]>([]);
  const [blueprint, setBlueprint] = useState<EditingBlueprint | null>(null);
  const [isAnalyzingRefs, setIsAnalyzingRefs] = useState<boolean>(false);
  const [activeAttachedPresetId, setActiveAttachedPresetId] = useState<string>(
    ATTACHED_INFLUENCER_REFERENCES[0].id,
  );
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleStylePreset>('editorial-italic');
  const [githubAnimPreset, setGithubAnimPreset] = useState<GithubAnimationPreset>('hud-step-tracker');
  const [hookOverlay, setHookOverlay] = useState<string>(ATTACHED_INFLUENCER_REFERENCES[0].defaultHook);
  const [hudBadge, setHudBadge] = useState<string>(ATTACHED_INFLUENCER_REFERENCES[0].defaultHudBadge);
  const [showHudBadge, setShowHudBadge] = useState<boolean>(true);
  const [ctaText, setCtaText] = useState<string>(ATTACHED_INFLUENCER_REFERENCES[0].defaultCta);
  const [creatorHandle, setCreatorHandle] = useState<string>('@solvee.id');
  const [applyZoomPunches, setApplyZoomPunches] = useState<boolean>(true);
  const [applyColorGrade, setApplyColorGrade] = useState<boolean>(true);
  const [showCaptions, setShowCaptions] = useState<boolean>(true);
  const [showCtaBar, setShowCtaBar] = useState<boolean>(true);

  // New Editing Effects & Transitions (Glare, Film Grain, Vignette, Glitch Flash, Letterbox)
  const [activeTransition, setActiveTransition] = useState<'none' | 'glare-wipe' | 'flash-cut' | 'zoom-blur' | 'ink-fade'>('glare-wipe');
  const [enableGlare, setEnableGlare] = useState<boolean>(true);
  const [enableFilmGrain, setEnableFilmGrain] = useState<boolean>(true);
  const [enableVignette, setEnableVignette] = useState<boolean>(true);
  const [enableLetterbox, setEnableLetterbox] = useState<boolean>(false);
  const [enableGlitchFlash, setEnableGlitchFlash] = useState<boolean>(false);
  const [grade, setGrade] = useState<{ contrast: number; saturation: number; brightness: number }>({
    contrast: 1.07,
    saturation: 1.02,
    brightness: 1.01,
  });

  // CapCut Pro Toolkit Features
  const [canvasAspectRatio, setCanvasAspectRatio] = useState<'9:16' | '1:1' | '16:9' | '4:5'>('9:16');
  const [canvasBlurBg, setCanvasBlurBg] = useState<boolean>(true);
  const [canvasFitMode, setCanvasFitMode] = useState<'fit' | 'fill'>('fit');
  const [capcutFilter, setCapcutFilter] = useState<'none' | 'teal-orange' | 'moody-dark' | 'warm-vintage' | 'cyberpunk' | 'crisp-clean'>('none');
  const [capcutSpeedPreset, setCapcutSpeedPreset] = useState<'0.5x' | '1.0x' | '1.25x' | '1.5x' | 'curve'>('1.0x');
  const [capcutSticker, setCapcutSticker] = useState<'none' | 'subscribe' | 'hdr-4k' | 'trending' | 'live'>('none');
  const [exportFps60, setExportFps60] = useState<boolean>(true);

  // STEP 4: Finish + Multi-Topic AI Generator using the uploaded video
  const [showSafeZoneGuide, setShowSafeZoneGuide] = useState<boolean>(false);
  const [exportQuality, setExportQuality] = useState<'1080p' | '720p'>('1080p');
  const [socialPost, setSocialPost] = useState<SocialPublishMeta>({
    youtubeTitle: 'Ringkasan Penting dari Video',
    instagramCaption: 'Tonton sampai akhir dan simpan video ini kalau bermanfaat.',
    hashtags: ['#reelsindonesia', '#youtubeshorts', '#edukasi', '#solvee'],
  });
  const [copiedSocial, setCopiedSocial] = useState<boolean>(false);
  const [customTopicsInput, setCustomTopicsInput] = useState<string>('');
  const [creatorNotes, setCreatorNotes] = useState<string>(
    'Gaya bicara natural seperti manusia, jujur, tidak kaku / tanpa kalimat klise.',
  );
  const [angles, setAngles] = useState<RepurposeAngle[]>([]);
  const [selectedAngleId, setSelectedAngleId] = useState<string | null>(null);
  const [isGeneratingAngles, setIsGeneratingAngles] = useState<boolean>(false);
  const [ttsVoice, setTtsVoice] = useState<'Charon' | 'Kore' | 'Puck' | 'Fenrir' | 'Zephyr'>('Charon');
  const [generatingTtsAngleId, setGeneratingTtsAngleId] = useState<string | null>(null);
  const [angleAudioMap, setAngleAudioMap] = useState<Record<string, string>>({});

  // Player & Export state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentOutputTime, setCurrentOutputTime] = useState<number>(0);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [notice, setNotice] = useState<{ tone: 'emerald' | 'amber' | 'rose'; text: string } | null>(null);

  const hiddenVideoRef = useRef<HTMLVideoElement | null>(null);
  const overrideAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const timelineTrackRef = useRef<HTMLDivElement | null>(null);
  const isScrubbingTimelineRef = useRef<boolean>(false);
  const dspMapRef = useRef<WeakMap<HTMLMediaElement, AudioDspChain>>(new WeakMap());
  const rafRef = useRef<number | null>(null);
  const activeSegIdxRef = useRef<number>(0);
  const currentOutputTimeRef = useRef<number>(0);
  const capturedStreamRef = useRef<{ url: string; stream: MediaStream } | null>(null);
  const capturedAudioElemRef = useRef<{ url: string; stream: MediaStream } | null>(null);
  const speechRecRef = useRef<any>(null);

  const segmentTimeline = useMemo(() => {
    const enabled = keepSegments
      .filter((s) => s.enabled && s.endSec > s.startSec + 0.25)
      .sort((a, b) => a.startSec - b.startSec);
    let cursor = 0;
    const entries = enabled.map((seg) => {
      const dur = Math.max(0.3, seg.endSec - seg.startSec);
      const outputStartSec = cursor;
      const outputEndSec = cursor + dur;
      cursor = outputEndSec;
      return { seg, dur, outputStartSec, outputEndSec };
    });
    return {
      entries,
      totalOutputDurationSec: Math.max(0.5, Math.round(cursor * 10) / 10),
    };
  }, [keepSegments]);

  const activeAngle = useMemo(
    () => angles.find((a) => a.id === selectedAngleId) || null,
    [angles, selectedAngleId],
  );

  const canvasDims = useMemo(() => {
    switch (canvasAspectRatio) {
      case '1:1':
        return { w: 720, h: 720, aspectClass: 'aspect-square', maxWClass: 'max-w-[360px]' };
      case '16:9':
        return { w: 960, h: 540, aspectClass: 'aspect-[16/9]', maxWClass: 'max-w-[480px]' };
      case '4:5':
        return { w: 640, h: 800, aspectClass: 'aspect-[4/5]', maxWClass: 'max-w-[360px]' };
      case '9:16':
      default:
        return { w: 540, h: 960, aspectClass: 'aspect-[9/16]', maxWClass: 'max-w-[380px]' };
    }
  }, [canvasAspectRatio]);

  useEffect(() => {
    return () => {
      if (mainVideoUrl && mainVideoUrl.startsWith('blob:')) URL.revokeObjectURL(mainVideoUrl);
      if (overrideAudioUrl && overrideAudioUrl.startsWith('blob:')) URL.revokeObjectURL(overrideAudioUrl);
      if (speechRecRef.current) {
        try {
          speechRecRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, [mainVideoUrl, overrideAudioUrl]);

  // Keep <video> muted when overriding audio with uploaded WAV or generated TTS
  useEffect(() => {
    if (hiddenVideoRef.current) {
      hiddenVideoRef.current.muted = Boolean(useOverrideAudio && overrideAudioUrl);
    }
  }, [useOverrideAudio, overrideAudioUrl]);

  // Canvas compositor frame renderer
  const drawCompositorFrame = useCallback(
    (ctx: CanvasRenderingContext2D, W: number, H: number, tOutput: number) => {
      ctx.save();
      ctx.fillStyle = '#09090b';
      ctx.fillRect(0, 0, W, H);

      const entries = segmentTimeline.entries;
      const currentEntry =
        entries.find((e) => tOutput >= e.outputStartSec && tOutput < e.outputEndSec) || entries[0];
      const currentSegIdx = currentEntry ? entries.indexOf(currentEntry) : 0;
      const segProgress = currentEntry
        ? Math.min(1, Math.max(0, (tOutput - currentEntry.outputStartSec) / Math.max(0.5, currentEntry.dur)))
        : 0;
      const totalDur = Math.max(1, segmentTimeline.totalOutputDurationSec);
      const globalProgress = Math.min(1, Math.max(0, tOutput / totalDur));

      const vid = hiddenVideoRef.current;
      if (vid && vid.readyState >= 2) {
        const vw = vid.videoWidth || 720;
        const vh = vid.videoHeight || 1280;
        const targetRatio = W / H;
        const vidRatio = vw / vh;

        // CapCut Pro Canvas Blur Background (When aspect ratios differ)
        if (canvasBlurBg && Math.abs(vidRatio - targetRatio) > 0.04) {
          ctx.save();
          ctx.filter = 'blur(18px) brightness(0.55)';
          let bgW = W;
          let bgH = H;
          if (vidRatio > targetRatio) {
            bgH = H;
            bgW = H * vidRatio;
          } else {
            bgW = W;
            bgH = W / vidRatio;
          }
          ctx.drawImage(vid, (W - bgW) / 2, (H - bgH) / 2, bgW, bgH);
          ctx.restore();
        }

        let drawW = W;
        let drawH = H;
        if (canvasFitMode === 'fill') {
          if (vidRatio > targetRatio) {
            drawH = H;
            drawW = H * vidRatio;
          } else {
            drawW = W;
            drawH = W / vidRatio;
          }
        } else {
          // Fit mode with aspect preservation
          if (vidRatio > targetRatio) {
            drawW = W;
            drawH = W / vidRatio;
          } else {
            drawH = H;
            drawW = H * vidRatio;
          }
        }

        const cutSec = blueprint?.cutIntervalSec || 2.3;
        const beatIndex = Math.floor(tOutput / cutSec);
        const zoomFactor = applyZoomPunches && beatIndex % 2 === 1 ? 1.075 : 1.0;

        ctx.save();
        const filters: string[] = [];
        if (capcutFilter === 'teal-orange') {
          filters.push('contrast(1.18) saturate(1.3) hue-rotate(-6deg)');
        } else if (capcutFilter === 'moody-dark') {
          filters.push('contrast(1.25) saturate(0.8) brightness(0.92)');
        } else if (capcutFilter === 'warm-vintage') {
          filters.push('sepia(0.24) contrast(1.12) brightness(1.05) saturate(1.16)');
        } else if (capcutFilter === 'cyberpunk') {
          filters.push('contrast(1.3) saturate(1.5) hue-rotate(18deg)');
        } else if (capcutFilter === 'crisp-clean') {
          filters.push('contrast(1.08) brightness(1.06) saturate(1.14)');
        }

        if (applyColorGrade) {
          filters.push(`contrast(${grade.contrast}) saturate(${grade.saturation}) brightness(${grade.brightness})`);
        }

        if (filters.length > 0) {
          ctx.filter = filters.join(' ');
        }

        ctx.translate(W / 2, H / 2);
        ctx.scale(zoomFactor, zoomFactor);
        ctx.drawImage(vid, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      } else {
        ctx.fillStyle = '#141418';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.font = `600 ${Math.round((W / 540) * 20)}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('01. Unggah Video di Panel Kanan', W / 2, H / 2 - 14);
        ctx.fillStyle = 'rgba(255,255,255,0.46)';
        ctx.font = `400 ${Math.round((W / 540) * 14)}px "DM Sans", sans-serif`;
        ctx.fillText('4 Tahap: Caption Suara -> Timeline & Audio -> Referensi -> Finish', W / 2, H / 2 + 16);
      }

      // --- EDITING EFFECTS & TRANSITIONS RENDERER ---
      const scale = W / 540;

      // 1. Film Grain (Subtle procedural noise)
      if (enableFilmGrain) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
        for (let gx = 0; gx < W; gx += Math.round(18 * scale)) {
          for (let gy = (Math.floor(tOutput * 35) % 3) * Math.round(18 * scale); gy < H; gy += Math.round(36 * scale)) {
            if ((gx + gy) % 7 === 0) {
              ctx.fillRect(gx, gy, Math.round(2 * scale), Math.round(2 * scale));
            }
          }
        }
        ctx.restore();
      }

      // 2. Cinematic Vignette (Dark edges)
      if (enableVignette) {
        const vig = ctx.createRadialGradient(W / 2, H / 2, W * 0.35, W / 2, H / 2, W * 0.78);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(0,0,0,0.65)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, W, H);
      }

      // 3. Cinematic Letterbox Bars (Top & Bottom)
      if (enableLetterbox) {
        const barH = Math.round(56 * scale);
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, W, barH);
        ctx.fillRect(0, H - barH, W, barH);
      }

      // --- TRANSITIONS RENDERER (SEKALI KEDIPAN CEPAT ~0.14 DETIK DI AWAL KLIP) ---
      const segTransition = currentEntry?.seg.transition || activeTransition;
      const segmentElapsed = currentEntry ? tOutput - currentEntry.outputStartSec : 0;
      const blinkDur = 0.14; // Durasi kedipan sekali kedip (mata berkedip)

      if (segmentElapsed >= 0 && segmentElapsed <= blinkDur && segTransition !== 'none') {
        const blinkPhase = Math.sin((segmentElapsed / blinkDur) * Math.PI); // Puncak kedipan di tengah (0 -> 1 -> 0)

        if (segTransition === 'glare-wipe' || enableGlare) {
          // Kedipan Glare emas sinematik sekali kedip
          ctx.save();
          const glareProg = segmentElapsed / blinkDur;
          const glareX = -W * 0.2 + glareProg * (W * 1.4);
          const glareGrad = ctx.createLinearGradient(glareX, 0, glareX + Math.round(130 * scale), H);
          glareGrad.addColorStop(0, 'rgba(255,255,255,0)');
          glareGrad.addColorStop(0.5, `rgba(254, 240, 138, ${0.72 * blinkPhase})`);
          glareGrad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = glareGrad;
          ctx.globalCompositeOperation = 'screen';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = `rgba(255, 255, 255, ${0.25 * blinkPhase})`;
          ctx.fillRect(0, 0, W, H);
          ctx.restore();
        } else if (segTransition === 'flash-cut' || enableGlitchFlash) {
          // Kedipan putih kilat sekali kedip
          ctx.save();
          ctx.fillStyle = `rgba(255, 255, 255, ${0.68 * blinkPhase})`;
          ctx.globalCompositeOperation = 'screen';
          ctx.fillRect(0, 0, W, H);
          ctx.restore();
        } else if (segTransition === 'ink-fade') {
          // Kedipan hitam halus sekali kedip
          ctx.save();
          ctx.fillStyle = `rgba(0, 0, 0, ${0.8 * blinkPhase})`;
          ctx.fillRect(0, 0, W, H);
          ctx.restore();
        } else if (segTransition === 'zoom-blur') {
          // Kedipan kilat lembut
          ctx.save();
          ctx.fillStyle = `rgba(191, 219, 254, ${0.4 * blinkPhase})`;
          ctx.globalCompositeOperation = 'screen';
          ctx.fillRect(0, 0, W, H);
          ctx.restore();
        }
      }

      // GitHub Animation Overlay Kits
      if (githubAnimPreset === 'editorial-grid-frame') {
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.fillRect(0, 0, W, Math.round(5 * scale));
        ctx.fillStyle = '#fde047';
        ctx.fillRect(0, 0, Math.round(W * globalProgress), Math.round(5 * scale));
        const m = Math.round(18 * scale);
        const tick = Math.round(18 * scale);
        ctx.strokeStyle = 'rgba(255,255,255,0.38)';
        ctx.lineWidth = Math.max(1, 1.5 * scale);
        ctx.beginPath();
        ctx.moveTo(m, m + tick);
        ctx.lineTo(m, m);
        ctx.lineTo(m + tick, m);
        ctx.moveTo(W - m - tick, m);
        ctx.lineTo(W - m, m);
        ctx.lineTo(W - m, m + tick);
        ctx.moveTo(m, H - m - tick);
        ctx.lineTo(m, H - m);
        ctx.lineTo(m + tick, H - m);
        ctx.moveTo(W - m - tick, H - m);
        ctx.lineTo(W - m, H - m);
        ctx.lineTo(W - m, H - m - tick);
        ctx.stroke();
      }

      if (githubAnimPreset === 'kinetic-counter') {
        const ease = 1 - Math.pow(1 - Math.min(1, segProgress * 2.4), 3);
        const cardW = Math.round(164 * scale);
        const cardH = Math.round(68 * scale);
        const cx = W - cardW - Math.round(22 * scale);
        const cy = Math.round(70 * scale);
        drawRoundedRect(ctx, cx, cy, cardW, cardH, Math.round(11 * scale));
        ctx.fillStyle = 'rgba(9, 9, 11, 0.78)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
        ctx.lineWidth = Math.max(1, 1.2 * scale);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.68)';
        ctx.font = `600 ${Math.round(10.5 * scale)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'left';
        ctx.fillText(`POIN #${currentSegIdx + 1}/${Math.max(1, entries.length)}`, cx + Math.round(12 * scale), cy + Math.round(21 * scale));
        const barMaxW = cardW - Math.round(24 * scale);
        const bx = cx + Math.round(12 * scale);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        drawRoundedRect(ctx, bx, cy + Math.round(31 * scale), barMaxW, Math.round(7 * scale), Math.round(4 * scale));
        ctx.fill();
        ctx.fillStyle = '#fde047';
        drawRoundedRect(ctx, bx, cy + Math.round(31 * scale), Math.max(8, barMaxW * ease * (0.55 + 0.45 * globalProgress)), Math.round(7 * scale), Math.round(4 * scale));
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 ${Math.round(11.5 * scale)}px "JetBrains Mono", monospace`;
        ctx.fillText(`${formatSecClock(tOutput)} / ${formatSecClock(totalDur)}`, bx, cy + Math.round(56 * scale));
      }

      if (githubAnimPreset === 'news-highlighter' && (tOutput <= 4.2 || segProgress < 0.35)) {
        const activeCueNow =
          subtitleCues.find((c) => tOutput >= c.startSec && tOutput < c.endSec) || subtitleCues[0];
        const cardTxt = (hookOverlay.trim() || activeCueNow?.text || 'Poin Penting').slice(0, 44);
        const animIn = Math.min(1, (tOutput <= 4.2 ? tOutput : segProgress * 2.5) * 2.2);
        const sweepProgress = Math.min(1, Math.max(0, (animIn - 0.15) / 0.85));
        const cardW = W - Math.round(56 * scale);
        const cardH = Math.round(56 * scale);
        const cx = Math.round(28 * scale);
        const cy = Math.round((showHudBadge ? 74 : 36) * scale) + Math.round((1 - animIn) * 14 * scale);

        ctx.save();
        ctx.globalAlpha = animIn;
        drawRoundedRect(ctx, cx, cy, cardW, cardH, Math.round(10 * scale));
        ctx.fillStyle = 'rgba(250, 248, 242, 0.94)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
        ctx.lineWidth = Math.max(1, scale);
        ctx.stroke();

        ctx.fillStyle = '#fde047';
        drawRoundedRect(
          ctx,
          cx + Math.round(14 * scale),
          cy + Math.round(14 * scale),
          Math.max(12, (cardW - Math.round(28 * scale)) * sweepProgress),
          Math.round(28 * scale),
          Math.round(5 * scale),
        );
        ctx.fill();
        ctx.fillStyle = '#09090b';
        ctx.font = `700 ${Math.round(14.5 * scale)}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cardTxt, W / 2, cy + cardH / 2);
        ctx.textBaseline = 'alphabetic';
        ctx.restore();
      }

      if (showHudBadge && (hudBadge.trim() || currentEntry?.seg.label)) {
        const dynBadge =
          githubAnimPreset === 'hud-step-tracker' && currentEntry
            ? `Step #${currentSegIdx + 1} · ${currentEntry.seg.label}`
            : hudBadge.trim();
        const badgeTxt = dynBadge.slice(0, 36);
        ctx.font = `600 ${Math.round(13.5 * scale)}px "Plus Jakarta Sans", sans-serif`;
        const tw = ctx.measureText(badgeTxt).width;
        const bx = Math.round(24 * scale);
        const by = Math.round(24 * scale);
        const bw = tw + Math.round(42 * scale);
        const bh = Math.round(34 * scale);

        drawRoundedRect(ctx, bx, by, bw, bh, Math.round(10 * scale));
        ctx.fillStyle = 'rgba(15, 23, 42, 0.80)';
        ctx.fill();
        ctx.strokeStyle =
          subtitleStyle === 'hud-spotlight' || githubAnimPreset === 'hud-step-tracker'
            ? 'rgba(96, 165, 250, 0.72)'
            : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = Math.max(1, 1.5 * scale);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(bx + Math.round(16 * scale), by + bh / 2, Math.round(4 * scale), 0, Math.PI * 2);
        ctx.fillStyle =
          subtitleStyle === 'hud-spotlight' || githubAnimPreset === 'hud-step-tracker' ? '#60a5fa' : '#fde047';
        ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeTxt, bx + Math.round(28 * scale), by + bh / 2);
        ctx.textBaseline = 'alphabetic';

        if (githubAnimPreset === 'hud-step-tracker') {
          ctx.save();
          ctx.setLineDash([Math.round(6 * scale), Math.round(6 * scale)]);
          ctx.strokeStyle = 'rgba(96, 165, 250, 0.34)';
          ctx.lineWidth = Math.max(1, 1.2 * scale);
          drawRoundedRect(ctx, Math.round(22 * scale), Math.round(68 * scale), W - Math.round(44 * scale), H - Math.round(280 * scale), Math.round(14 * scale));
          ctx.stroke();
          ctx.restore();
        }
      }

      if (creatorHandle.trim()) {
        ctx.font = `600 ${Math.round(13 * scale)}px "JetBrains Mono", monospace`;
        ctx.fillStyle = 'rgba(255,255,255,0.86)';
        ctx.textAlign = 'right';
        ctx.fillText(creatorHandle.trim(), W - Math.round(24 * scale), Math.round(44 * scale));
      }

      if (hookOverlay.trim() && tOutput <= 3.6 && githubAnimPreset !== 'news-highlighter') {
        const words = hookOverlay.trim().split(/\s+/);
        const lines: string[] = [];
        let cur = '';
        ctx.font = `800 ${Math.round(25 * scale)}px "Plus Jakarta Sans", sans-serif`;
        const maxW = W - Math.round(68 * scale);
        for (const w of words) {
          const test = cur ? `${cur} ${w}` : w;
          if (ctx.measureText(test).width > maxW && cur) {
            lines.push(cur);
            cur = w;
          } else {
            cur = test;
          }
        }
        if (cur) lines.push(cur);
        lines.slice(0, 3).forEach((line, i) => {
          const lw = ctx.measureText(line).width;
          const px = Math.round(16 * scale);
          const bx = (W - lw) / 2 - px;
          const by = Math.round((88 + i * 42) * scale);
          drawRoundedRect(ctx, bx, by, lw + px * 2, Math.round(36 * scale), Math.round(8 * scale));
          ctx.fillStyle = i === 0 ? '#fde047' : '#ffffff';
          ctx.fill();
          ctx.fillStyle = '#09090b';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(line, W / 2, by + Math.round(18 * scale));
        });
        ctx.textBaseline = 'alphabetic';
      }

      // Captions
      if (showCaptions && subtitleCues.length > 0) {
        const activeCue = subtitleCues.find(
          (c) => tOutput >= Math.max(0, c.startSec - 0.08) && tOutput <= c.endSec + 0.08,
        );

        if (activeCue && activeCue.text.trim()) {
          const baseY = H - Math.round((showCtaBar ? 156 : 114) * scale);
          const cueWords = activeCue.text.trim().split(/\s+/).filter(Boolean);
          const kwClean = (activeCue.highlightWord || '').replace(/[^a-zA-Z0-9%-]/g, '').toLowerCase();
          const maxLineW = W - Math.round(72 * scale);
          const fontSize = Math.round(23 * scale);
          const lines: string[][] = [];
          let lineBuf: string[] = [];

          const measureWords = (arr: string[]) => {
            ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
            return ctx.measureText(arr.join(' ')).width;
          };
          for (const word of cueWords) {
            const candidate = [...lineBuf, word];
            if (measureWords(candidate) > maxLineW && lineBuf.length > 0) {
              lines.push(lineBuf);
              lineBuf = [word];
            } else {
              lineBuf = candidate;
            }
          }
          if (lineBuf.length > 0) lines.push(lineBuf);

          const renderLines = lines.slice(0, 2);
          const lineStep = Math.round(35 * scale);
          const startY = baseY - ((renderLines.length - 1) * lineStep) / 2;

          if (subtitleStyle === 'capcut-karaoke') {
            const cueElapsed = Math.max(0, tOutput - activeCue.startSec);
            const cueTotal = Math.max(0.18, activeCue.endSec - activeCue.startSec);
            const wordProg = Math.min(0.999, cueElapsed / cueTotal);
            const activeWordIdx = Math.floor(wordProg * Math.max(1, cueWords.length));

            renderLines.forEach((wordsLine, li) => {
              const ly = startY + li * lineStep;
              ctx.font = `800 ${Math.round(23 * scale)}px "Plus Jakarta Sans", sans-serif`;
              const spaceW = Math.round(9 * scale);
              const widths = wordsLine.map((w) => ctx.measureText(w).width);
              const totalW = widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, wordsLine.length - 1);
              let wx = (W - totalW) / 2;
              ctx.textBaseline = 'middle';
              ctx.textAlign = 'left';

              wordsLine.forEach((w) => {
                const globalIdx = cueWords.indexOf(w);
                const isWordActive =
                  globalIdx === activeWordIdx ||
                  (kwClean && w.replace(/[^a-zA-Z0-9%-]/g, '').toLowerCase() === kwClean);
                const ww = ctx.measureText(w).width;

                if (isWordActive) {
                  const padX = Math.round(8 * scale);
                  const pillH = Math.round(34 * scale);
                  ctx.save();
                  ctx.shadowColor = 'rgba(250, 204, 21, 0.9)';
                  ctx.shadowBlur = Math.round(14 * scale);
                  drawRoundedRect(ctx, wx - padX, ly - pillH / 2, ww + padX * 2, pillH, Math.round(8 * scale));
                  ctx.fillStyle = '#facc15';
                  ctx.fill();
                  ctx.restore();

                  ctx.save();
                  ctx.fillStyle = '#09090b';
                  ctx.font = `900 ${Math.round(24 * scale)}px "Plus Jakarta Sans", sans-serif`;
                  ctx.fillText(w, wx, ly);
                  ctx.restore();
                } else {
                  ctx.save();
                  ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
                  ctx.shadowBlur = Math.round(8 * scale);
                  ctx.shadowOffsetY = Math.round(2 * scale);
                  ctx.lineWidth = Math.max(2, Math.round(3.5 * scale));
                  ctx.strokeStyle = '#000000';
                  ctx.strokeText(w, wx, ly);
                  ctx.fillStyle = '#ffffff';
                  ctx.fillText(w, wx, ly);
                  ctx.restore();
                }
                wx += ww + spaceW;
              });
            });
            ctx.textBaseline = 'alphabetic';
          } else if (subtitleStyle === 'dark-box' || subtitleStyle === 'hud-spotlight') {
            renderLines.forEach((wordsLine, li) => {
              const ly = startY + li * lineStep;
              ctx.font = `700 ${Math.round(21 * scale)}px "Plus Jakarta Sans", sans-serif`;
              const textStr = wordsLine.join(' ');
              const tw = ctx.measureText(textStr).width;
              const padX = Math.round(14 * scale);
              const boxH = Math.round(33 * scale);
              drawRoundedRect(ctx, (W - tw) / 2 - padX, ly - boxH / 2, tw + padX * 2, boxH, Math.round(9 * scale));
              ctx.fillStyle = 'rgba(10, 10, 14, 0.85)';
              ctx.fill();
              const spaceW = ctx.measureText(' ').width;
              let wx = (W - tw) / 2;
              ctx.textBaseline = 'middle';
              ctx.textAlign = 'left';
              wordsLine.forEach((w) => {
                const isKw = kwClean && w.replace(/[^a-zA-Z0-9%-]/g, '').toLowerCase() === kwClean;
                ctx.fillStyle = isKw ? '#fde047' : '#ffffff';
                ctx.fillText(w, wx, ly);
                wx += ctx.measureText(w).width + spaceW;
              });
            });
            ctx.textBaseline = 'alphabetic';
          } else if (subtitleStyle === 'editorial-italic') {
            renderLines.forEach((wordsLine, li) => {
              const ly = startY + li * lineStep;
              const spaceW = Math.round(8 * scale);
              const specs = wordsLine.map((w) => {
                const isKw = Boolean(kwClean && w.replace(/[^a-zA-Z0-9%-]/g, '').toLowerCase() === kwClean);
                ctx.font = isKw
                  ? `italic 800 ${Math.round(25 * scale)}px "Bricolage Grotesque", "Plus Jakarta Sans", serif`
                  : `800 ${Math.round(23 * scale)}px "Plus Jakarta Sans", sans-serif`;
                return { w, isKw, width: ctx.measureText(w).width, font: ctx.font };
              });
              const totalW = specs.reduce((a, s) => a + s.width, 0) + spaceW * Math.max(0, specs.length - 1);
              let wx = (W - totalW) / 2;
              ctx.textBaseline = 'middle';
              ctx.textAlign = 'left';
              specs.forEach((sp) => {
                ctx.font = sp.font;
                ctx.shadowColor = 'rgba(0,0,0,0.92)';
                ctx.shadowBlur = Math.round(8 * scale);
                ctx.shadowOffsetY = Math.round(2 * scale);
                ctx.fillStyle = sp.isKw ? '#fde047' : '#ffffff';
                ctx.fillText(sp.w, wx, ly);
                wx += sp.width + spaceW;
              });
              ctx.shadowBlur = 0;
              ctx.shadowOffsetY = 0;
            });
            ctx.textBaseline = 'alphabetic';
          } else {
            renderLines.forEach((wordsLine, li) => {
              const ly = startY + li * lineStep;
              ctx.font = `800 ${Math.round(22 * scale)}px "Plus Jakarta Sans", sans-serif`;
              const spaceW = Math.round(8 * scale);
              const widths = wordsLine.map((w) => ctx.measureText(w).width);
              const totalW = widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, wordsLine.length - 1);
              let wx = (W - totalW) / 2;
              ctx.textBaseline = 'middle';
              ctx.textAlign = 'left';
              wordsLine.forEach((w, wi) => {
                const isKw = Boolean(kwClean && w.replace(/[^a-zA-Z0-9%-]/g, '').toLowerCase() === kwClean);
                const ww = widths[wi];
                if (isKw) {
                  drawRoundedRect(
                    ctx,
                    wx - Math.round(6 * scale),
                    ly - Math.round(16 * scale),
                    ww + Math.round(12 * scale),
                    Math.round(32 * scale),
                    Math.round(7 * scale),
                  );
                  ctx.fillStyle = '#fde047';
                  ctx.fill();
                  ctx.fillStyle = '#09090b';
                  ctx.fillText(w, wx, ly);
                } else {
                  ctx.shadowColor = 'rgba(0,0,0,0.88)';
                  ctx.shadowBlur = Math.round(6 * scale);
                  ctx.fillStyle = '#ffffff';
                  ctx.fillText(w, wx, ly);
                  ctx.shadowBlur = 0;
                }
                wx += ww + spaceW;
              });
            });
            ctx.textBaseline = 'alphabetic';
          }
        }
      }

      if (showCtaBar && ctaText.trim()) {
        const barH = Math.round(40 * scale);
        const barW = W - Math.round(52 * scale);
        const bx = Math.round(26 * scale);
        const by = H - Math.round(86 * scale);
        drawRoundedRect(ctx, bx, by, barW, barH, Math.round(10 * scale));
        ctx.fillStyle = 'rgba(255,255,255,0.94)';
        ctx.fill();
        ctx.fillStyle = '#09090b';
        ctx.font = `700 ${Math.round(13.5 * scale)}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ctaText.trim().slice(0, 52), W / 2, by + barH / 2);
        ctx.textBaseline = 'alphabetic';
      }

      // CapCut Pro Stickers / Badges Overlay
      if (capcutSticker !== 'none') {
        ctx.save();
        if (capcutSticker === 'hdr-4k') {
          const sx = Math.round(24 * scale);
          const sy = Math.round((showHudBadge ? 66 : 24) * scale);
          const sw = Math.round(78 * scale);
          const sh = Math.round(24 * scale);
          drawRoundedRect(ctx, sx, sy, sw, sh, Math.round(6 * scale));
          ctx.fillStyle = 'rgba(9, 9, 11, 0.85)';
          ctx.fill();
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = Math.max(1, 1.5 * scale);
          ctx.stroke();
          ctx.fillStyle = '#facc15';
          ctx.font = `800 ${Math.round(11 * scale)}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('4K · HDR', sx + sw / 2, sy + sh / 2);
        } else if (capcutSticker === 'live') {
          const pulse = 0.65 + 0.35 * Math.sin(tOutput * 6);
          const sx = W - Math.round(92 * scale);
          const sy = Math.round((creatorHandle.trim() ? 60 : 24) * scale);
          const sw = Math.round(68 * scale);
          const sh = Math.round(24 * scale);
          drawRoundedRect(ctx, sx, sy, sw, sh, Math.round(6 * scale));
          ctx.fillStyle = 'rgba(225, 29, 72, 0.92)';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(sx + Math.round(14 * scale), sy + sh / 2, Math.round(4 * scale), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${pulse})`;
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = `800 ${Math.round(11 * scale)}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText('LIVE', sx + Math.round(24 * scale), sy + sh / 2);
        } else if (capcutSticker === 'trending') {
          const sx = Math.round(24 * scale);
          const sy = Math.round((showHudBadge ? 68 : 26) * scale);
          const sw = Math.round(138 * scale);
          const sh = Math.round(28 * scale);
          drawRoundedRect(ctx, sx, sy, sw, sh, Math.round(14 * scale));
          ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
          ctx.lineWidth = Math.max(1, 1.4 * scale);
          ctx.stroke();
          ctx.fillStyle = '#34d399';
          ctx.font = `700 ${Math.round(11 * scale)}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('♪ Audio Trending', sx + sw / 2, sy + sh / 2);
        } else if (capcutSticker === 'subscribe') {
          const bounce = Math.sin(tOutput * 4.5) * Math.round(2.5 * scale);
          const sw = Math.round(154 * scale);
          const sh = Math.round(32 * scale);
          const sx = W - sw - Math.round(24 * scale);
          const sy = Math.round((creatorHandle.trim() ? 60 : 24) * scale) + bounce;
          drawRoundedRect(ctx, sx, sy, sw, sh, Math.round(16 * scale));
          ctx.fillStyle = '#dc2626';
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = `800 ${Math.round(11.5 * scale)}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('♥ LIKE & SUBSCRIBE', sx + sw / 2, sy + sh / 2);
        }
        ctx.textBaseline = 'alphabetic';
        ctx.restore();
      }

      ctx.restore();
    },
    [
      segmentTimeline,
      blueprint,
      applyZoomPunches,
      applyColorGrade,
      grade,
      githubAnimPreset,
      showHudBadge,
      hudBadge,
      subtitleStyle,
      creatorHandle,
      hookOverlay,
      subtitleCues,
      showCaptions,
      showCtaBar,
      ctaText,
      enableGlare,
      enableFilmGrain,
      enableVignette,
      enableLetterbox,
      enableGlitchFlash,
      activeTransition,
      canvasBlurBg,
      canvasFitMode,
      capcutFilter,
      capcutSticker,
    ],
  );

  useEffect(() => {
    currentOutputTimeRef.current = currentOutputTime;
  }, [currentOutputTime]);

  // Web Audio DSP chain (Noise Reduction, Voice Clarity, Auto-Leveler, Output Gain)
  const applyDspParams = useCallback(
    (chain: AudioDspChain) => {
      const now = chain.ctx.currentTime;
      const hpFreq =
        noiseReduction === 'strong' ? 165 : noiseReduction === 'medium' ? 120 : noiseReduction === 'light' ? 85 : 20;
      const mudGain =
        noiseReduction === 'strong' ? -4.5 : noiseReduction === 'medium' ? -2.8 : noiseReduction === 'light' ? -1.4 : 0;
      const lpFreq =
        noiseReduction === 'strong'
          ? 7600
          : noiseReduction === 'medium'
            ? 9600
            : noiseReduction === 'light'
              ? 12500
              : 20000;

      chain.hp.frequency.setTargetAtTime(hpFreq, now, 0.03);
      chain.mud.gain.setTargetAtTime(mudGain, now, 0.03);
      chain.presence.gain.setTargetAtTime(voiceClarity ? 4.2 : 0, now, 0.03);
      chain.lp.frequency.setTargetAtTime(lpFreq, now, 0.03);

      chain.comp.threshold.setTargetAtTime(autoLeveler ? -22 : 0, now, 0.03);
      chain.comp.ratio.setTargetAtTime(autoLeveler ? 4.0 : 1, now, 0.03);
      chain.comp.attack.setTargetAtTime(0.008, now, 0.03);
      chain.comp.release.setTargetAtTime(0.18, now, 0.03);

      const gainLin = Math.max(0.25, Math.min(2.2, audioGainPct / 100));
      chain.gain.gain.setTargetAtTime(gainLin, now, 0.03);
    },
    [noiseReduction, voiceClarity, autoLeveler, audioGainPct],
  );

  const ensureMediaDspChain = useCallback(
    (mediaEl: HTMLMediaElement | null): AudioDspChain | null => {
      if (!mediaEl) return null;
      const existing = dspMapRef.current.get(mediaEl);
      if (existing) {
        if (existing.ctx.state === 'suspended') {
          void existing.ctx.resume().catch(() => {});
        }
        applyDspParams(existing);
        return existing;
      }
      try {
        const AC =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return null;
        const ctx = new AC();
        const source = ctx.createMediaElementSource(mediaEl);
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        const mud = ctx.createBiquadFilter();
        mud.type = 'peaking';
        mud.frequency.value = 220;
        mud.Q.value = 1.2;
        const presence = ctx.createBiquadFilter();
        presence.type = 'peaking';
        presence.frequency.value = 3200;
        presence.Q.value = 1.1;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        const comp = ctx.createDynamicsCompressor();
        const gain = ctx.createGain();
        const exportDest = ctx.createMediaStreamDestination();

        source.connect(hp);
        hp.connect(mud);
        mud.connect(presence);
        presence.connect(lp);
        lp.connect(comp);
        comp.connect(gain);
        gain.connect(ctx.destination);
        gain.connect(exportDest);

        const chain: AudioDspChain = { ctx, source, hp, mud, presence, lp, comp, gain, exportDest };
        dspMapRef.current.set(mediaEl, chain);
        applyDspParams(chain);
        return chain;
      } catch {
        return null;
      }
    },
    [applyDspParams],
  );

  const isAudioDspActive =
    noiseReduction !== 'off' || voiceClarity || autoLeveler || audioGainPct !== 100;

  // Live update DSP params & playback speed whenever user changes audio edit controls
  useEffect(() => {
    const vid = hiddenVideoRef.current;
    const aud = overrideAudioRef.current;
    if (vid) {
      vid.playbackRate = playbackSpeed;
      const existingVidChain = dspMapRef.current.get(vid);
      if (existingVidChain) {
        applyDspParams(existingVidChain);
      } else if (isPlaying && isAudioDspActive && !(useOverrideAudio && overrideAudioUrl)) {
        ensureMediaDspChain(vid);
      }
    }
    if (aud) {
      aud.playbackRate = playbackSpeed;
      const existingAudChain = dspMapRef.current.get(aud);
      if (existingAudChain) {
        applyDspParams(existingAudChain);
      } else if (isPlaying && isAudioDspActive && useOverrideAudio && overrideAudioUrl) {
        ensureMediaDspChain(aud);
      }
    }
  }, [applyDspParams, ensureMediaDspChain, isAudioDspActive, isPlaying, overrideAudioUrl, playbackSpeed, useOverrideAudio]);

  // Draw paused/scrubbed compositor frame without mutating state inside effect
  useEffect(() => {
    if (isPlaying) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawCompositorFrame(ctx, canvas.width, canvas.height, currentOutputTime);
  }, [isPlaying, drawCompositorFrame, currentOutputTime, mainVideoUrl, seekRenderTick]);

  // Playback loop across kept EDL segments (+ synced override audio if enabled)
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    let lastStateUpdate = 0;
    const renderTick = () => {
      if (cancelled) return;
      const vid = hiddenVideoRef.current;
      const entries = segmentTimeline.entries;
      let tOutput = currentOutputTimeRef.current;

      if (vid && entries.length > 0) {
        let segIdx = Math.min(activeSegIdxRef.current, entries.length - 1);
        let activeEntry = entries[segIdx];
        const ct = Number.isFinite(vid.currentTime) ? vid.currentTime : activeEntry.seg.startSec;

        if (ct >= activeEntry.seg.endSec - 0.04) {
          const nextIdx = segIdx + 1 < entries.length ? segIdx + 1 : 0;
          activeSegIdxRef.current = nextIdx;
          activeEntry = entries[nextIdx];
          vid.currentTime = activeEntry.seg.startSec;
          tOutput = activeEntry.outputStartSec;
          if (nextIdx === 0 && overrideAudioRef.current && useOverrideAudio) {
            overrideAudioRef.current.currentTime = 0;
          }
        } else {
          const foundIdx = entries.findIndex((e) => ct >= e.seg.startSec - 0.15 && ct <= e.seg.endSec + 0.15);
          if (foundIdx !== -1) {
            segIdx = foundIdx;
            activeSegIdxRef.current = foundIdx;
            activeEntry = entries[foundIdx];
          }
          const localOffset = Math.max(0, Math.min(activeEntry.dur, ct - activeEntry.seg.startSec));
          tOutput = activeEntry.outputStartSec + localOffset;
        }

        const rounded = Math.round(tOutput * 100) / 100;
        currentOutputTimeRef.current = rounded;
        const now = performance.now();
        if (now - lastStateUpdate > 90) {
          lastStateUpdate = now;
          setCurrentOutputTime(rounded);
          setPlayheadSourceSec(Math.round(ct * 10) / 10);
        }
      }

      if (vid && entries.length > 0 && capcutSpeedPreset === 'curve') {
        const totalOut = Math.max(1, segmentTimeline.totalOutputDurationSec);
        const norm = Math.max(0, Math.min(1, tOutput / totalOut));
        // CapCut Pro Montage Curve: fast burst -> smooth slow-mo middle -> punchy exit
        const targetRate =
          norm < 0.2 ? 1.55 : norm < 0.55 ? 0.7 : norm < 0.85 ? 1.25 : 1.5;
        if (Math.abs(vid.playbackRate - targetRate) > 0.05) {
          vid.playbackRate = targetRate;
          if (overrideAudioRef.current && useOverrideAudio) {
            overrideAudioRef.current.playbackRate = targetRate;
          }
        }
      }

      drawCompositorFrame(ctx, canvas.width, canvas.height, tOutput);
      rafRef.current = requestAnimationFrame(renderTick);
    };

    rafRef.current = requestAnimationFrame(renderTick);
    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, drawCompositorFrame, segmentTimeline, mainVideoUrl, useOverrideAudio, capcutSpeedPreset]);

  const decodeBufferFromUrlOrFile = useCallback(async (fileObj: File | null, urlStr: string | null): Promise<AudioBuffer | null> => {
    if (!urlStr) return null;
    if (fileObj && fileObj.size > 260 * 1024 * 1024) return null;
    let audioCtx: AudioContext | null = null;
    try {
      const buf = fileObj ? await fileObj.arrayBuffer() : await fetch(urlStr).then((r) => r.arrayBuffer());
      const Ctx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new Ctx();
      return await audioCtx.decodeAudioData(buf);
    } catch {
      return null;
    } finally {
      if (audioCtx) {
        try {
          await audioCtx.close();
        } catch {
          // ignore
        }
      }
    }
  }, []);

  const decodeVideoAudioBuffer = useCallback(
    () => decodeBufferFromUrlOrFile(mainFile, mainVideoUrl),
    [decodeBufferFromUrlOrFile, mainFile, mainVideoUrl],
  );



  const handleUploadMainVideo = async (file: File) => {
    try {
      const probed = await probeVideoAndExtractFrames(file, 1);
      setMainVideoUrl((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return probed.url;
      });
      setMainFile(file);
      setMainVideoName(file.name);
      const clampedDuration = Math.min(5400, Math.round(probed.durationSec * 10) / 10);
      setMainMeta({ durationSec: probed.durationSec, width: probed.width, height: probed.height });
      const initSeg: KeepSegment = {
        id: 'seg-1',
        startSec: 0,
        endSec: Math.max(1.5, clampedDuration),
        label: 'Video Asli Utuh',
        kind: 'hook',
        enabled: true,
      };
      setKeepSegments([initSeg]);
      setSelectedSegId('seg-1');
      activeSegIdxRef.current = 0;
      setSilenceGaps([]);
      setPlayheadSourceSec(0);
      setCurrentOutputTime(0);
      setIsPlaying(false);
      setWaveformPeaks([]);
      setNotice({
        tone: 'emerald',
        text: `Video "${file.name}" dimuat (${probed.width}×${probed.height}, ${formatSecClock(probed.durationSec)}). Unggah .WAV atau klik "Ambil dari Suara Video" di Tahap 01.`,
      });

      if (file.size <= 260 * 1024 * 1024) {
        void decodeBufferFromUrlOrFile(file, probed.url).then((decoded) => {
          if (decoded) setWaveformPeaks(computeWaveformPeaks(decoded, 180));
        });
      }
    } catch (err) {
      setNotice({
        tone: 'rose',
        text: err instanceof Error ? err.message : 'Gagal membaca video utama.',
      });
    }
  };

  const handleLoadAttachedPreset = async (preset: AttachedReferencePreset, loadIntoMainPlayer: boolean) => {
    setActiveAttachedPresetId(preset.id);
    setSubtitleStyle(preset.defaultSubtitleStyle);
    setGithubAnimPreset(preset.defaultGithubAnim);
    setHudBadge(preset.defaultHudBadge);
    setShowHudBadge(true);
    setHookOverlay(preset.defaultHook);
    setCtaText(preset.defaultCta);

    if (loadIntoMainPlayer) {
      try {
        const probed = await probeVideoAndExtractFrames(preset.filePath, 1);
        setMainVideoUrl(preset.filePath);
        setMainFile(null);
        setMainVideoName(`${preset.label}.mp4`);
        setMainMeta({ durationSec: probed.durationSec, width: probed.width, height: probed.height });
        const segEnd = Math.round(probed.durationSec * 10) / 10;
        setKeepSegments([
          {
            id: 'seg-1',
            startSec: 0,
            endSec: Math.max(1.5, segEnd),
            label: 'Klip Referensi',
            kind: 'hook',
            enabled: true,
          },
        ]);
        setSelectedSegId('seg-1');
        activeSegIdxRef.current = 0;
        setPlayheadSourceSec(0);
        setCurrentOutputTime(0);
        setIsPlaying(false);
        setWaveformPeaks([]);
        setTranscript(preset.sampleTranscript);
        setSubtitleCues(buildCuesFromTranscript(preset.sampleTranscript, Math.max(4, segEnd), wordsPerCue, removeFillers));
        setNotice({
          tone: 'emerald',
          text: `${preset.label} dimuat ke player. Anda bisa lanjut potong di Timeline atau buat caption.`,
        });
        void decodeBufferFromUrlOrFile(null, preset.filePath).then((decoded) => {
          if (decoded) setWaveformPeaks(computeWaveformPeaks(decoded, 180));
        });
      } catch {
        setNotice({ tone: 'rose', text: 'Gagal memuat video lampiran.' });
      }
    } else {
      setNotice({
        tone: 'emerald',
        text: `Gaya "${preset.label}" + animasi (${preset.defaultGithubAnim}) diterapkan tanpa mengubah potongan video Anda.`,
      });
    }
  };

  // Helper: Optional Auto Silence / Hesitation Detector in Step 2
  const handleCutSilenceAndHesitations = async () => {
    if (!mainVideoUrl) {
      setNotice({ tone: 'amber', text: 'Unggah video Anda terlebih dahulu di Tahap 01.' });
      return;
    }
    if (mainFile && mainFile.size > 260 * 1024 * 1024) {
      setNotice({
        tone: 'amber',
        text: 'File video >260 MB terlalu besar untuk dipindai penuh di memori browser. Gunakan timeline visual & tombol Potong di Playhead di bawah.',
      });
      return;
    }
    setIsScanningSilence(true);
    setNotice({ tone: 'amber', text: 'Memindai bagian diam & jeda singkat pada gelombang suara...' });
    try {
      const decoded = await decodeVideoAudioBuffer();
      if (!decoded) throw new Error('Audio video tidak dapat dibaca oleh browser.');
      setWaveformPeaks(computeWaveformPeaks(decoded, 180));
      const thresholdRms = silenceSensitivity === 'gentle' ? 0.013 : silenceSensitivity === 'tight' ? 0.025 : 0.019;
      const minSilenceSec = silenceSensitivity === 'gentle' ? 0.75 : silenceSensitivity === 'tight' ? 0.42 : 0.55;
      const { gaps, keptSegments } = detectSilenceAndHesitationGaps(decoded, {
        thresholdRms,
        minSilenceSec,
        removeBriefHesitations,
      });
      setSilenceGaps(gaps);
      setKeepSegments(keptSegments);
      if (keptSegments[0]) {
        setSelectedSegId(keptSegments[0].id);
        setPlayheadSourceSec(keptSegments[0].startSec);
      }
      activeSegIdxRef.current = 0;
      setCurrentOutputTime(0);

      const cleanDur = keptSegments.reduce((s, x) => s + (x.endSec - x.startSec), 0);
      setNotice({
        tone: 'emerald',
        text: `Timeline diperbarui: ${gaps.length} jeda ditandai terpotong → durasi bersih ${formatSecClock(cleanDur)} (${keptSegments.length} klip).`,
      });
    } catch (err) {
      setNotice({
        tone: 'rose',
        text: err instanceof Error ? err.message : 'Gagal memindai audio video.',
      });
    } finally {
      setIsScanningSilence(false);
    }
  };

  // Interactive NLE Timeline Scrubbing & Direct Cutting Controls
  const totalSourceSec = Math.max(2, mainMeta?.durationSec || keepSegments.reduce((m, s) => Math.max(m, s.endSec), 30));

  const seekSourcePlayhead = useCallback(
    (rawSourceSec: number) => {
      const clamped = Math.max(0, Math.min(totalSourceSec, Math.round(rawSourceSec * 10) / 10));
      setIsPlaying(false);
      setPlayheadSourceSec(clamped);
      const vid = hiddenVideoRef.current;
      if (vid && mainVideoUrl) {
        try {
          vid.pause();
          vid.currentTime = clamped;
        } catch {
          // ignore seek error before metadata
        }
      }
      if (overrideAudioRef.current) overrideAudioRef.current.pause();

      // Map source position to output position if inside an enabled segment
      const entries = segmentTimeline.entries;
      const matchIdx = entries.findIndex((e) => clamped >= e.seg.startSec && clamped <= e.seg.endSec);
      if (matchIdx !== -1) {
        const entry = entries[matchIdx];
        activeSegIdxRef.current = matchIdx;
        setSelectedSegId(entry.seg.id);
        const mappedOut = Math.round((entry.outputStartSec + (clamped - entry.seg.startSec)) * 100) / 100;
        currentOutputTimeRef.current = mappedOut;
        setCurrentOutputTime(mappedOut);
        if (overrideAudioRef.current && useOverrideAudio) {
          overrideAudioRef.current.currentTime = mappedOut;
        }
      } else {
        const containingDisabled = keepSegments.find((s) => clamped >= s.startSec && clamped <= s.endSec);
        if (containingDisabled) setSelectedSegId(containingDisabled.id);
      }
    },
    [keepSegments, mainVideoUrl, segmentTimeline.entries, totalSourceSec, useOverrideAudio],
  );

  const handleTimelinePointer = useCallback(
    (clientX: number) => {
      const el = timelineTrackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      seekSourcePlayhead(ratio * totalSourceSec);
    },
    [seekSourcePlayhead, totalSourceSec],
  );

  const handleSplitAtPlayhead = () => {
    const t = playheadSourceSec;
    const target = keepSegments.find((s) => t > s.startSec + 0.35 && t < s.endSec - 0.35);
    if (!target) {
      setNotice({
        tone: 'amber',
        text: 'Geser jarum playhead ke tengah salah satu klip (minimal 0,4 detik dari tepi klip) untuk memotong di titik tersebut.',
      });
      return;
    }
    const splitPt = Math.round(t * 10) / 10;
    const rightId = `seg-${Date.now()}`;
    setKeepSegments((prev) =>
      prev.flatMap((s) =>
        s.id !== target.id
          ? [s]
          : [
              { ...s, endSec: splitPt, label: `${s.label} · 1` },
              {
                id: rightId,
                startSec: splitPt,
                endSec: s.endSec,
                label: `${s.label} · 2`,
                kind: s.kind,
                enabled: s.enabled,
              },
            ],
      ),
    );
    setSelectedSegId(rightId);
    setNotice({
      tone: 'emerald',
      text: `Klip dipotong tepat di ${formatSecClock(splitPt)}. Klik bagian yang tidak perlu lalu tekan "Buang / Nonaktifkan".`,
    });
  };

  const handleTrimSelectedInToPlayhead = () => {
    const target = keepSegments.find((s) => s.id === selectedSegId) || keepSegments[0];
    if (!target) return;
    const nextStart = Math.round(Math.max(0, Math.min(target.endSec - 0.3, playheadSourceSec)) * 10) / 10;
    setKeepSegments((prev) => prev.map((s) => (s.id === target.id ? { ...s, startSec: nextStart } : s)));
  };

  const handleTrimSelectedOutToPlayhead = () => {
    const target = keepSegments.find((s) => s.id === selectedSegId) || keepSegments[0];
    if (!target) return;
    const nextEnd = Math.round(Math.min(totalSourceSec, Math.max(target.startSec + 0.3, playheadSourceSec)) * 10) / 10;
    setKeepSegments((prev) => prev.map((s) => (s.id === target.id ? { ...s, endSec: nextEnd } : s)));
  };

  const handleToggleOrCutSelected = () => {
    const target = keepSegments.find((s) => s.id === selectedSegId);
    if (!target) return;
    const activeCount = keepSegments.filter((s) => s.enabled).length;
    if (target.enabled && activeCount <= 1) {
      setNotice({ tone: 'amber', text: 'Minimal harus ada 1 klip aktif agar video bisa diputar & diekspor.' });
      return;
    }
    setKeepSegments((prev) => prev.map((s) => (s.id === target.id ? { ...s, enabled: !s.enabled } : s)));
  };

  const handleResetTimelineFull = () => {
    const fullEnd = Math.max(1.5, Math.min(5400, Math.round(totalSourceSec * 10) / 10));
    const resetSeg: KeepSegment = {
      id: 'seg-1',
      startSec: 0,
      endSec: fullEnd,
      label: 'Video Asli Utuh',
      kind: 'hook',
      enabled: true,
    };
    setKeepSegments([resetSeg]);
    setSelectedSegId('seg-1');
    setSilenceGaps([]);
    seekSourcePlayhead(0);
    setNotice({ tone: 'emerald', text: 'Timeline dikembalikan ke video asli utuh.' });
  };

  // CapCut Pro Auto Beat Sync (Deteksi Ketukan Musik & Rhythmic Cuts Otomatis)
  const handleCapcutAutoBeatSync = () => {
    const totalSec = totalSourceSec;
    if (totalSec <= 1) {
      setNotice({ tone: 'amber', text: 'Muat video terlebih dahulu untuk Auto Beat Sync.' });
      return;
    }

    const beatSecs: number[] = [];
    if (waveformPeaks.length > 12) {
      const minSpacingBars = Math.max(3, Math.round((1.1 / totalSec) * waveformPeaks.length));
      let lastBeatBar = -minSpacingBars;
      waveformPeaks.forEach((val, barIdx) => {
        if (val >= 0.52 && barIdx - lastBeatBar >= minSpacingBars) {
          const prev = waveformPeaks[barIdx - 1] ?? 0;
          const next = waveformPeaks[barIdx + 1] ?? 0;
          if (val >= prev && val >= next) {
            const sec = Math.round(((barIdx + 0.5) / waveformPeaks.length) * totalSec * 10) / 10;
            if (sec > 0.5 && sec < totalSec - 0.5) {
              beatSecs.push(sec);
              lastBeatBar = barIdx;
            }
          }
        }
      });
    }

    if (beatSecs.length === 0) {
      const interval = blueprint?.cutIntervalSec || 2.2;
      for (let t = interval; t < totalSec - 0.6; t += interval) {
        beatSecs.push(Math.round(t * 10) / 10);
      }
    }

    const cuts = [0, ...beatSecs, totalSec].sort((a, b) => a - b);
    const newSegs: KeepSegment[] = [];
    for (let i = 0; i < cuts.length - 1; i++) {
      const startSec = cuts[i];
      const endSec = cuts[i + 1];
      if (endSec - startSec >= 0.4) {
        newSegs.push({
          id: `seg-beat-${i + 1}-${Date.now().toString(36)}`,
          startSec,
          endSec,
          label: `Beat #${i + 1}`,
          kind: i === 0 ? 'hook' : i % 2 === 0 ? 'proof' : 'insight',
          enabled: true,
          transition: i % 2 === 1 ? 'glare-wipe' : 'flash-cut',
        });
      }
    }

    if (newSegs.length > 0) {
      setKeepSegments(newSegs);
      setSelectedSegId(newSegs[0].id);
      setEnableGlare(true);
      setNotice({
        tone: 'emerald',
        text: `⚡ CapCut Pro Beat Sync: ${newSegs.length} klip otomatis diselaraskan dengan ketukan ritmis audio!`,
      });
    }
  };

  const handleRescaleCaptionsToEditedDuration = () => {
    if (!transcript.trim()) return;
    const cleaned = removeFillers ? cleanFillerWordsFromText(transcript) : transcript;
    setSubtitleCues(
      buildCuesFromTranscript(cleaned, Math.max(2, segmentTimeline.totalOutputDurationSec), wordsPerCue, removeFillers),
    );
    setNotice({
      tone: 'emerald',
      text: `Waktu caption disinkronkan ke durasi hasil potong (${formatSecClock(segmentTimeline.totalOutputDurationSec)}).`,
    });
  };

  // Manual Segment Helpers
  const handleAddSegment = () => {
    const maxD = Math.min(5400, mainMeta?.durationSec || 900);
    const baseStart = playheadSourceSec > 0 && playheadSourceSec < maxD - 1.5
      ? playheadSourceSec
      : keepSegments.length > 0
        ? Math.min(maxD - 2, keepSegments[keepSegments.length - 1].endSec + 0.4)
        : 0;
    const nextStart = Math.max(0, Math.round(baseStart * 10) / 10);
    const nextEnd = Math.min(maxD, Math.round((nextStart + 8) * 10) / 10);
    const newId = `seg-${Date.now()}`;
    setKeepSegments((prev) => [
      ...prev,
      {
        id: newId,
        startSec: nextStart,
        endSec: Math.max(nextStart + 0.5, nextEnd),
        label: `Klip ${prev.length + 1}`,
        kind: 'custom',
        enabled: true,
      },
    ]);
    setSelectedSegId(newId);
  };

  const handleSplitSegmentOutMiddle = (seg: KeepSegment) => {
    const dur = seg.endSec - seg.startSec;
    if (dur < 4) {
      setNotice({ tone: 'amber', text: 'Minimal durasi klip 4 detik untuk dipotong tengahnya.' });
      return;
    }
    const cutStart = Math.round((seg.startSec + dur * 0.4) * 10) / 10;
    const cutEnd = Math.round((seg.startSec + dur * 0.6) * 10) / 10;
    setKeepSegments((prev) =>
      prev.flatMap((item) =>
        item.id !== seg.id
          ? [item]
          : [
              { ...item, endSec: cutStart, label: `${item.label} (A)` },
              {
                id: `seg-${Date.now()}`,
                startSec: cutEnd,
                endSec: item.endSec,
                label: `${item.label} (B)`,
                kind: item.kind,
                reason: 'Bagian tengah dibuang',
                enabled: true,
              },
            ],
      ),
    );
  };

  const seekOutputTime = useCallback(
    (rawOutSec: number) => {
      const clampedOut = Math.max(0, Math.min(segmentTimeline.totalOutputDurationSec, Math.round(rawOutSec * 100) / 100));
      setIsPlaying(false);
      currentOutputTimeRef.current = clampedOut;
      setCurrentOutputTime(clampedOut);
      if (overrideAudioRef.current) {
        overrideAudioRef.current.pause();
        if (useOverrideAudio) overrideAudioRef.current.currentTime = clampedOut;
      }
      const entries = segmentTimeline.entries;
      const entryIdx = entries.findIndex((e) => clampedOut >= e.outputStartSec && clampedOut <= e.outputEndSec);
      const targetIdx = entryIdx !== -1 ? entryIdx : 0;
      const entry = entries[targetIdx];
      const vid = hiddenVideoRef.current;
      if (entry) {
        activeSegIdxRef.current = targetIdx;
        setSelectedSegId(entry.seg.id);
        const mappedSource = Math.min(
          entry.seg.endSec,
          entry.seg.startSec + Math.max(0, clampedOut - entry.outputStartSec),
        );
        setPlayheadSourceSec(Math.round(mappedSource * 10) / 10);
        if (vid && mainVideoUrl) {
          try {
            vid.pause();
            vid.currentTime = mappedSource;
          } catch {
            // ignore seek before metadata
          }
        }
      }
      setSeekRenderTick((n) => n + 1);
    },
    [mainVideoUrl, segmentTimeline, useOverrideAudio],
  );

  // STEP 1 ACTION: Speech-to-Text chunk sender (exact minute:second timestamps via offsetSec)
  const requestAudioSttChunk = useCallback(
    async (
      base64: string,
      mimeType: string,
      durSec: number,
      offsetSec = 0,
      skipSocial = false,
    ): Promise<{
      cleanedTranscript: string;
      cues: SubtitleCue[];
      socialPost?: SocialPublishMeta;
      engine?: string;
      timestamped?: boolean;
    }> => {
      const authHeaders = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/studio/generate-subtitles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType,
          durationSec: Math.max(2, durSec),
          offsetSec,
          skipSocial,
          removeFillers,
          wordsPerCue,
          stylePreset: subtitleStyle,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal mentranskrip audio.');
      return {
        cleanedTranscript: String(data.cleanedTranscript || '').trim(),
        cues: Array.isArray(data.cues) ? data.cues : [],
        socialPost: data.socialPost,
        engine: data.engine,
        timestamped: Boolean(data.timestamped),
      };
    },
    [removeFillers, wordsPerCue, subtitleStyle],
  );

  const transcribeDecodedBufferByMinutes = useCallback(
    async (
      decoded: AudioBuffer,
      entries: Array<{ seg: KeepSegment; outputStartSec: number; outputEndSec: number; dur: number }>,
      totalDurSec: number,
      labelPrefix: string,
    ) => {
      const CHUNK_SEC = 110;
      const totalChunks = Math.max(1, Math.ceil(totalDurSec / CHUNK_SEC));
      const allCues: SubtitleCue[] = [];
      const transcriptParts: string[] = [];
      let lastSocial: SocialPublishMeta | undefined;
      let engineName = 'Speech-to-Text';
      let anyTimestamped = false;

      for (let chunkIdx = 0; chunkIdx < totalChunks; chunkIdx += 1) {
        const winStart = chunkIdx * CHUNK_SEC;
        const winEnd = Math.min(totalDurSec, (chunkIdx + 1) * CHUNK_SEC);
        if (winEnd - winStart < 0.4) continue;

        setNotice({
          tone: 'amber',
          text: `${labelPrefix} ${chunkIdx + 1}/${totalChunks} (${formatSecClock(winStart)} – ${formatSecClock(winEnd)})...`,
        });

        // Map output window [winStart..winEnd] back to source segments
        const sourceSlices: Array<{ startSec: number; endSec: number }> = [];
        for (const e of entries) {
          const overlapStart = Math.max(winStart, e.outputStartSec);
          const overlapEnd = Math.min(winEnd, e.outputEndSec);
          if (overlapEnd > overlapStart + 0.15) {
            sourceSlices.push({
              startSec: e.seg.startSec + (overlapStart - e.outputStartSec),
              endSec: e.seg.startSec + (overlapEnd - e.outputStartSec),
            });
          }
        }
        if (sourceSlices.length === 0) continue;

        const wav = encodeAudioSegmentsTo16kWavBase64(decoded, sourceSlices, CHUNK_SEC + 10);
        if (!wav) continue;

        const chunkRes = await requestAudioSttChunk(
          wav.base64,
          'audio/wav',
          winEnd - winStart,
          winStart,
          chunkIdx > 0,
        );
        if (chunkRes.cleanedTranscript) transcriptParts.push(chunkRes.cleanedTranscript);
        if (chunkRes.cues.length > 0) {
          allCues.push(...chunkRes.cues);
        }
        if (chunkRes.socialPost && !lastSocial) lastSocial = chunkRes.socialPost;
        if (chunkRes.engine) engineName = chunkRes.engine;
        if (chunkRes.timestamped) anyTimestamped = true;
      }

      const reindexedCues = allCues.map((c, idx) => ({
        ...c,
        id: `cue-${idx + 1}`,
      }));

      return {
        fullTranscript: transcriptParts.join(' ').replace(/\s+/g, ' ').trim(),
        cues: reindexedCues,
        socialPost: lastSocial,
        engine: engineName,
        timestamped: anyTimestamped,
      };
    },
    [requestAudioSttChunk],
  );

  const handleGenerateCaptionFromVideoSpeech = async () => {
    if (!mainVideoUrl || segmentTimeline.entries.length === 0) {
      setNotice({ tone: 'amber', text: 'Unggah video terlebih dahulu di Tab 01.' });
      return;
    }
    setIsExtractingAudioStt(true);
    setIsPlaying(false);
    setNotice({ tone: 'amber', text: 'Menyalin ucapan asli dari klip video Anda menjadi subtitle sesuai menit...' });

    try {
      const decoded = await decodeVideoAudioBuffer();
      if (decoded) {
        const result = await transcribeDecodedBufferByMinutes(
          decoded,
          segmentTimeline.entries,
          segmentTimeline.totalOutputDurationSec,
          'Speech-to-Text suara video bagian',
        );
        if (result.cues.length > 0) {
          setTranscript(result.fullTranscript);
          setSubtitleCues(result.cues);
          if (result.socialPost) setSocialPost(result.socialPost);
          setShowCaptions(true);
          setNotice({
            tone: 'emerald',
            text: `Subtitle selesai dibuat sesuai waktu (${result.cues.length} baris · ${result.engine}).`,
          });
          setIsExtractingAudioStt(false);
          return;
        }
      }

      // Fallback Opus stream capture if >260MB
      const vid = hiddenVideoRef.current;
      const vidAny = vid as any;
      const captureFn = vid && (vidAny.captureStream || vidAny.mozCaptureStream);
      if (!vid || typeof captureFn !== 'function') {
        throw new Error('Tidak dapat mengambil audio dari video besar ini. Unggah file audio .WAV untuk Speech-to-Text.');
      }
      vid.pause();
      let stream = capturedStreamRef.current?.url === mainVideoUrl ? capturedStreamRef.current.stream : null;
      if (!stream) {
        stream = captureFn.call(vid) as MediaStream;
        capturedStreamRef.current = { url: mainVideoUrl, stream };
      }
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) throw new Error('Video tidak memiliki trek audio.');
      const firstSeg = segmentTimeline.entries[0].seg;
      const captureDur = Math.min(90, firstSeg.endSec - firstSeg.startSec);
      const rec = new MediaRecorder(new MediaStream(audioTracks), {
        mimeType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm',
        audioBitsPerSecond: 24_000,
      });
      const chunks: Blob[] = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      const done = new Promise<Blob>((resolve) => {
        rec.onstop = () => resolve(new Blob(chunks, { type: 'audio/webm' }));
      });
      vid.currentTime = firstSeg.startSec;
      await new Promise<void>((r) => {
        const t = setTimeout(r, 900);
        vid.onseeked = () => {
          clearTimeout(t);
          r();
        };
      });
      rec.start(250);
      await vid.play();
      await new Promise<void>((resolve) => {
        const check = () => {
          if (vid.currentTime >= firstSeg.startSec + captureDur || vid.paused || vid.ended) {
            resolve();
            return;
          }
          requestAnimationFrame(check);
        };
        check();
      });
      vid.pause();
      rec.stop();
      const audioBlob = await done;
      const base64 = await new Promise<string>((resolve, reject) => {
        const rd = new FileReader();
        rd.onload = () => resolve(String(rd.result || ''));
        rd.onerror = () => reject(new Error('Gagal membaca audio rekaman.'));
        rd.readAsDataURL(audioBlob);
      });
      const data = await requestAudioSttChunk(base64, 'audio/webm', captureDur, 0, false);
      if (data.cleanedTranscript) setTranscript(data.cleanedTranscript);
      if (data.cues.length > 0) setSubtitleCues(data.cues);
      if (data.socialPost) setSocialPost(data.socialPost);
      setShowCaptions(true);
      setNotice({
        tone: 'emerald',
        text: `Subtitle selesai dibuat (${data.cues.length} baris).`,
      });
    } catch (err) {
      setNotice({
        tone: 'rose',
        text: err instanceof Error ? err.message : 'Gagal membuat subtitle dari suara video.',
      });
    } finally {
      setIsExtractingAudioStt(false);
    }
  };

  // STEP 1 ACTION B: Upload .WAV / .MP3 / .M4A -> Speech-to-Text with exact minute/second timestamps -> Insert into Video Subtitles
  const handleUploadWavOrAudioForCaption = async (file: File) => {
    if (file.size > 250 * 1024 * 1024) {
      setNotice({
        tone: 'amber',
        text: 'Ukuran file audio melebihi 250 MB. Gunakan file .WAV atau .MP3 di bawah 250 MB.',
      });
      return;
    }
    setIsExtractingAudioStt(true);
    setIsPlaying(false);
    setUploadedWavName(file.name);
    const localAudioUrl = URL.createObjectURL(file);
    setOverrideAudioUrl((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return localAudioUrl;
    });

    setNotice({ tone: 'amber', text: `Membaca durasi & gelombang suara "${file.name}"...` });
    try {
      const decoded = await decodeBufferFromUrlOrFile(file, localAudioUrl);

      if (decoded && decoded.duration > 0.5) {
        const wavDur = Math.round(decoded.duration * 10) / 10;
        if (waveformPeaks.length === 0) {
          setWaveformPeaks(computeWaveformPeaks(decoded, 180));
        }
        // If no main video loaded yet, align default timeline length to the uploaded WAV duration
        if (!mainVideoUrl) {
          setKeepSegments([
            {
              id: 'seg-1',
              startSec: 0,
              endSec: Math.max(2, wavDur),
              label: `Audio · ${file.name.slice(0, 20)}`,
              kind: 'hook',
              enabled: true,
            },
          ]);
        }

        const wavEntry = [
          {
            seg: { id: 'wav-full', startSec: 0, endSec: wavDur, label: file.name, kind: 'hook' as const, enabled: true },
            outputStartSec: 0,
            outputEndSec: wavDur,
            dur: wavDur,
          },
        ];

        const result = await transcribeDecodedBufferByMinutes(
          decoded,
          wavEntry,
          wavDur,
          `Speech-to-Text "${file.name}" bagian`,
        );

        if (result.cues.length === 0) {
          throw new Error('Tidak ada ucapan yang berhasil terdeteksi dari file WAV tersebut.');
        }

        setTranscript(result.fullTranscript);
        setSubtitleCues(result.cues);
        if (result.socialPost) setSocialPost(result.socialPost);
        setShowCaptions(true);
        setNotice({
          tone: 'emerald',
          text: `Berhasil! ${result.cues.length} baris subtitle dari "${file.name}" (${formatSecClock(wavDur)}) masuk ke video sesuai menitnya (${result.engine}).`,
        });
        return;
      }

      // Fallback raw upload if browser failed AudioContext decode on small file
      if (file.size > 9.5 * 1024 * 1024) {
        throw new Error('Browser gagal mendekode file WAV besar ini. Pastikan format PCM WAV standar atau MP3.');
      }

      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file audio.'));
        reader.readAsDataURL(file);
      });
      const mime = file.type || (file.name.toLowerCase().endsWith('.wav') ? 'audio/wav' : 'audio/mpeg');
      const data = await requestAudioSttChunk(base64, mime, segmentTimeline.totalOutputDurationSec, 0, false);
      if (data.cleanedTranscript) setTranscript(data.cleanedTranscript);
      if (data.cues.length > 0) setSubtitleCues(data.cues);
      if (data.socialPost) setSocialPost(data.socialPost);
      setShowCaptions(true);
      setNotice({
        tone: 'emerald',
        text: `${data.cues.length} baris subtitle dari "${file.name}" langsung dimasukkan ke video (${data.engine || 'STT'}).`,
      });
    } catch (err) {
      setNotice({
        tone: 'rose',
        text: err instanceof Error ? err.message : 'Gagal mentranskrip file audio WAV.',
      });
    } finally {
      setIsExtractingAudioStt(false);
    }
  };

  const handleGenerateSubtitlesAiFromText = async () => {
    if (!transcript.trim()) {
      setNotice({ tone: 'amber', text: 'Isi teks transkrip atau ambil caption dari suara video/WAV dahulu.' });
      return;
    }
    setIsGeneratingSubs(true);
    setNotice(null);
    try {
      const authHeaders = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/studio/generate-subtitles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          transcript: transcript.trim(),
          durationSec: Math.max(2, segmentTimeline.totalOutputDurationSec),
          removeFillers,
          wordsPerCue,
          stylePreset: subtitleStyle,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal merapikan caption.');
      if (data.cleanedTranscript) setTranscript(data.cleanedTranscript);
      if (Array.isArray(data.cues)) setSubtitleCues(data.cues);
      if (data.socialPost) setSocialPost(data.socialPost);
      setShowCaptions(true);
      setNotice({
        tone: 'emerald',
        text: `${Array.isArray(data.cues) ? data.cues.length : 0} baris caption & kata highlight diperbarui (${data.engine}).`,
      });
    } catch (err) {
      setNotice({
        tone: 'rose',
        text: err instanceof Error ? err.message : 'Gagal membuat caption.',
      });
    } finally {
      setIsGeneratingSubs(false);
    }
  };

  const handleToggleMicDictation = () => {
    if (isListeningMic && speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      setIsListeningMic(false);
      return;
    }
    const Rec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Rec) {
      setNotice({ tone: 'amber', text: 'Browser ini belum mendukung dikte mikrofon Web Speech API.' });
      return;
    }
    const rec = new Rec();
    rec.lang = 'id-ID';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (ev: any) => {
      let added = '';
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        if (ev.results[i].isFinal) {
          added += ' ' + String(ev.results[i][0]?.transcript || '');
        }
      }
      if (added.trim()) {
        setTranscript((prev) => {
          const next = (prev ? `${prev} ${added.trim()}` : added.trim()).trim();
          setSubtitleCues(
            buildCuesFromTranscript(next, Math.max(4, segmentTimeline.totalOutputDurationSec), wordsPerCue, removeFillers),
          );
          return next;
        });
      }
    };
    rec.onerror = () => setIsListeningMic(false);
    rec.onend = () => setIsListeningMic(false);
    speechRecRef.current = rec;
    rec.start();
    setIsListeningMic(true);
    setNotice({ tone: 'emerald', text: 'Mikrofon aktif (id-ID). Klik Stop bila selesai.' });
  };

  const handleImportSrtFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseSrtOrTranscriptToCues(text, segmentTimeline.totalOutputDurationSec || 30);
      if (parsed.length === 0) {
        setNotice({ tone: 'amber', text: 'Tidak ada baris caption yang terbaca.' });
        return;
      }
      setSubtitleCues(parsed);
      setTranscript(parsed.map((c) => c.text).join(' '));
      setShowCaptions(true);
      setNotice({ tone: 'emerald', text: `${parsed.length} baris caption diimpor.` });
    } catch {
      setNotice({ tone: 'rose', text: 'Gagal membaca file subtitle.' });
    }
  };

  // STEP 3 ACTION: Reference Style Vision Analyzer
  const handleAddReferenceVideos = async (fileList: FileList) => {
    const incoming = Array.from(fileList).slice(0, Math.max(0, 5 - references.length));
    if (!incoming.length) return;
    const created: ReferenceVideoItem[] = [];
    for (const file of incoming) {
      try {
        const probed = await probeVideoAndExtractFrames(file, 2);
        created.push({
          id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          fileName: file.name,
          url: probed.url,
          durationSec: probed.durationSec,
          width: probed.width,
          height: probed.height,
          sizeBytes: file.size,
          frames: probed.frames,
          note: '',
        });
      } catch {
        // skip
      }
    }
    setReferences((prev) => [...prev, ...created]);
  };

  const handleAddAttachedPresetToReferences = async (preset: AttachedReferencePreset) => {
    if (references.length >= 5) {
      setNotice({ tone: 'amber', text: 'Maksimal 5 video referensi tercapai.' });
      return;
    }
    try {
      const probed = await probeVideoAndExtractFrames(preset.filePath, 2);
      setReferences((prev) => [
        ...prev,
        {
          id: `ref-${preset.id}-${Date.now()}`,
          fileName: `${preset.label}.mp4`,
          url: preset.filePath,
          durationSec: probed.durationSec,
          width: probed.width,
          height: probed.height,
          sizeBytes: 0,
          frames: probed.frames,
          note: preset.summary,
        },
      ]);
      setNotice({ tone: 'emerald', text: `"${preset.label}" ditambahkan ke antrean Analisis AI.` });
    } catch {
      setNotice({ tone: 'rose', text: 'Gagal mengekstrak frame referensi.' });
    }
  };

  const handleAnalyzeReferences = async () => {
    if (references.length === 0) {
      setNotice({ tone: 'amber', text: 'Tambahkan minimal 1 video referensi terlebih dahulu.' });
      return;
    }
    setIsAnalyzingRefs(true);
    setNotice(null);
    try {
      const authHeaders = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/studio/analyze-style', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          references: references.map((r) => ({
            name: r.fileName,
            durationSec: r.durationSec,
            width: r.width,
            height: r.height,
            note: r.note,
            frames: r.frames,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal menganalisis gaya.');
      const bp = data.blueprint as EditingBlueprint;
      setBlueprint(bp);
      setGrade({
        contrast: bp.colorGrade.contrast,
        saturation: bp.colorGrade.saturation,
        brightness: bp.colorGrade.brightness,
      });
      setApplyColorGrade(true);
      setApplyZoomPunches(true);
      setNotice({
        tone: 'emerald',
        text: `Blueprint "${bp.styleName}" diterapkan (${data.framesAnalyzed || 0} frame · ${data.engine}).`,
      });
    } catch (err) {
      setNotice({
        tone: 'rose',
        text: err instanceof Error ? err.message : 'Gagal menganalisis referensi editing.',
      });
    } finally {
      setIsAnalyzingRefs(false);
    }
  };

  // STEP 4 ACTION: Generate Multiple Other-Topic Videos using the Uploaded Video + Optional AI TTS Dub
  const handleRepurposeTopics = async () => {
    if (!transcript.trim() && !customTopicsInput.trim()) {
      setNotice({ tone: 'amber', text: 'Isi topik lain yang diinginkan atau ambil transkrip video terlebih dahulu.' });
      return;
    }
    setIsGeneratingAngles(true);
    setNotice(null);
    try {
      const authHeaders = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/studio/repurpose-topics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          transcript: transcript.trim(),
          customTopics: customTopicsInput.trim(),
          creatorNotes: creatorNotes.trim(),
          styleBlueprint: blueprint
            ? `${blueprint.styleName} (${blueprint.paceLabel}, cut tiap ${blueprint.cutIntervalSec}s)`
            : `${subtitleStyle} + ${githubAnimPreset}`,
          videoDurationSec: Math.max(8, Math.min(300, segmentTimeline.totalOutputDurationSec)),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal membuat variasi topik baru.');
      const list: RepurposeAngle[] = Array.isArray(data.angles) ? data.angles : [];
      setAngles(list);
      setNotice({
        tone: 'emerald',
        text: `${list.length} video topik baru siap diterapkan ke rekaman video yang Anda upload (${data.engine}).`,
      });
    } catch (err) {
      setNotice({
        tone: 'rose',
        text: err instanceof Error ? err.message : 'Gagal membuat video topik lain.',
      });
    } finally {
      setIsGeneratingAngles(false);
    }
  };

  const handleApplyTopicVariation = (angle: RepurposeAngle, withAudioUrl?: string) => {
    setSelectedAngleId(angle.id);
    setHookOverlay(angle.hook0to3s);
    if (angle.hudBadge) {
      setHudBadge(angle.hudBadge);
      setShowHudBadge(true);
    }
    setCtaText(angle.ctaLine);
    setSubtitleCues(
      buildCuesFromTranscript(
        angle.script,
        Math.max(6, segmentTimeline.totalOutputDurationSec),
        wordsPerCue,
        removeFillers,
      ),
    );
    setSocialPost({
      youtubeTitle: angle.angleTitle,
      instagramCaption: angle.instagramCaption || angle.script,
      hashtags: angle.hashtags || ['#reelsindonesia', '#youtubeshorts', '#edukasi'],
    });
    if (withAudioUrl) {
      setOverrideAudioUrl(withAudioUrl);
      setUseOverrideAudio(true);
      setUploadedWavName(`Dubbing AI · ${angle.promoFeature}`);
    }
    setCurrentOutputTime(0);
    setIsPlaying(false);
    setNotice({
      tone: 'emerald',
      text: withAudioUrl
        ? `Video topik "${angle.angleTitle}" aktif beserta suara dubbing AI dan caption baru! Klik Pratinjau atau Ekspor.`
        : `Caption, hook & HUD untuk topik "${angle.angleTitle}" diterapkan ke video upload Anda.`,
    });
  };

  const handleGenerateTtsForAngle = async (angle: RepurposeAngle) => {
    setGeneratingTtsAngleId(angle.id);
    setNotice({ tone: 'amber', text: `Membuat suara dubbing AI (.wav) untuk topik "${angle.angleTitle}"...` });
    try {
      const authHeaders = await getCurrentUserAuthHeaders();
      const res = await fetch('/api/studio/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          text: angle.script,
          voice: ttsVoice,
          style: 'Natural Indonesian creator voiceover, clear articulation, conversational pacing for Reels/Shorts',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal membuat suara AI.');
      const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      setAngleAudioMap((prev) => ({ ...prev, [angle.id]: dataUrl }));
      handleApplyTopicVariation(angle, dataUrl);
    } catch (err) {
      setNotice({
        tone: 'rose',
        text: err instanceof Error ? err.message : 'Gagal membuat dubbing AI.',
      });
    } finally {
      setGeneratingTtsAngleId(null);
    }
  };

  // Playback Toggle (attaches Web Audio DSP if active)
  const handleTogglePlay = () => {
    const vid = hiddenVideoRef.current;
    const entries = segmentTimeline.entries;
    if (!vid || !mainVideoUrl || entries.length === 0) {
      setNotice({ tone: 'amber', text: 'Unggah video terlebih dahulu di Tahap 01.' });
      return;
    }
    const audioEl = overrideAudioRef.current;
    if (isPlaying) {
      vid.pause();
      if (audioEl) audioEl.pause();
      setIsPlaying(false);
    } else {
      const curIdx = Math.min(activeSegIdxRef.current, entries.length - 1);
      const curEntry = entries[curIdx];
      if (vid.currentTime < curEntry.seg.startSec || vid.currentTime >= curEntry.seg.endSec - 0.1) {
        activeSegIdxRef.current = 0;
        vid.currentTime = entries[0].seg.startSec;
      }
      const overriding = Boolean(useOverrideAudio && overrideAudioUrl);
      vid.muted = overriding;
      vid.playbackRate = playbackSpeed;
      if (!overriding && (isAudioDspActive || dspMapRef.current.has(vid))) {
        ensureMediaDspChain(vid);
      }
      void vid.play().catch(() => {});
      if (audioEl && overriding) {
        audioEl.playbackRate = playbackSpeed;
        if (isAudioDspActive || dspMapRef.current.has(audioEl)) {
          ensureMediaDspChain(audioEl);
        }
        audioEl.currentTime = entries[activeSegIdxRef.current]?.outputStartSec || 0;
        void audioEl.play().catch(() => {});
      }
      setIsPlaying(true);
    }
  };

  // Final Video Export (.webm) ready for Instagram Reels / YouTube Shorts
  const handleExportComposedVideo = async () => {
    const vid = hiddenVideoRef.current;
    const entries = segmentTimeline.entries;
    if (!vid || !mainVideoUrl || entries.length === 0) {
      setNotice({ tone: 'amber', text: 'Pastikan ada minimal 1 klip aktif sebelum ekspor.' });
      return;
    }
    if (isExporting) return;

    setIsPlaying(false);
    vid.pause();
    if (overrideAudioRef.current) overrideAudioRef.current.pause();
    setIsExporting(true);
    setExportProgress(0);
    setNotice(null);

    let W = 1080;
    let H = 1920;
    if (canvasAspectRatio === '1:1') {
      W = exportQuality === '1080p' ? 1080 : 720;
      H = W;
    } else if (canvasAspectRatio === '16:9') {
      W = exportQuality === '1080p' ? 1920 : 1280;
      H = exportQuality === '1080p' ? 1080 : 720;
    } else if (canvasAspectRatio === '4:5') {
      W = exportQuality === '1080p' ? 1080 : 720;
      H = exportQuality === '1080p' ? 1350 : 900;
    } else {
      W = exportQuality === '1080p' ? 1080 : 720;
      H = exportQuality === '1080p' ? 1920 : 1280;
    }
    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    const ctx = off.getContext('2d');
    if (!ctx) {
      setIsExporting(false);
      return;
    }

    try {
      const canvasStream = off.captureStream(exportFps60 ? 60 : 30);
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

      const audioEl = overrideAudioRef.current;
      const shouldUseOverrideAudio = Boolean(useOverrideAudio && overrideAudioUrl && audioEl);
      vid.muted = shouldUseOverrideAudio;
      vid.playbackRate = playbackSpeed;

      try {
        if (shouldUseOverrideAudio && audioEl) {
          audioEl.playbackRate = playbackSpeed;
          const chain = isAudioDspActive || dspMapRef.current.has(audioEl) ? ensureMediaDspChain(audioEl) : null;
          if (chain) {
            chain.exportDest.stream.getAudioTracks().filter((tr) => tr.readyState === 'live').forEach((tr) => tracks.push(tr));
          } else {
            const audAny = audioEl as any;
            const capAudio = audAny.captureStream || audAny.mozCaptureStream;
            if (typeof capAudio === 'function') {
              let as =
                capturedAudioElemRef.current?.url === overrideAudioUrl ? capturedAudioElemRef.current.stream : null;
              if (!as) {
                as = capAudio.call(audioEl) as MediaStream;
                capturedAudioElemRef.current = { url: overrideAudioUrl!, stream: as };
              }
              as.getAudioTracks()
                .filter((tr) => tr.readyState === 'live')
                .forEach((tr) => tracks.push(tr));
            }
          }
        } else {
          const chain = isAudioDspActive || dspMapRef.current.has(vid) ? ensureMediaDspChain(vid) : null;
          if (chain) {
            chain.exportDest.stream.getAudioTracks().filter((tr) => tr.readyState === 'live').forEach((tr) => tracks.push(tr));
          } else {
            const vidAny = vid as any;
            const captureFn = vidAny.captureStream || vidAny.mozCaptureStream;
            if (typeof captureFn === 'function') {
              let vs = capturedStreamRef.current?.url === mainVideoUrl ? capturedStreamRef.current.stream : null;
              if (!vs) {
                vs = captureFn.call(vid) as MediaStream;
                capturedStreamRef.current = { url: mainVideoUrl, stream: vs };
              }
              vs.getAudioTracks()
                .filter((tr) => tr.readyState === 'live')
                .forEach((tr) => tracks.push(tr));
            }
          }
        }
      } catch {
        // fallback cleanly
      }

      const stream = new MediaStream(tracks);
      const mime =
        ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) =>
          MediaRecorder.isTypeSupported(m),
        ) || 'video/webm';

      const recorder = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: exportQuality === '1080p' ? 5_200_000 : 3_400_000,
      });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mime }));
      });

      recorder.start(200);
      if (shouldUseOverrideAudio && audioEl) {
        audioEl.currentTime = 0;
        await audioEl.play().catch(() => {});
      }
      const totalDur = Math.max(0.5, segmentTimeline.totalOutputDurationSec);

      for (const entry of entries) {
        vid.pause();
        vid.currentTime = entry.seg.startSec;
        await new Promise<void>((resolve) => {
          const t = setTimeout(resolve, 900);
          vid.onseeked = () => {
            clearTimeout(t);
            resolve();
          };
        });
        await vid.play().catch(() => {});

        await new Promise<void>((resolve) => {
          const step = () => {
            const segElapsed = Math.max(0, vid.currentTime - entry.seg.startSec);
            const outElapsed = entry.outputStartSec + Math.min(entry.dur, segElapsed);
            drawCompositorFrame(ctx, W, H, outElapsed);
            setExportProgress(Math.min(99, Math.round((outElapsed / totalDur) * 100)));
            if (vid.currentTime >= entry.seg.endSec - 0.04 || vid.ended) {
              resolve();
              return;
            }
            requestAnimationFrame(step);
          };
          step();
        });
      }

      setExportProgress(100);
      vid.pause();
      if (shouldUseOverrideAudio && audioEl) audioEl.pause();
      recorder.stop();
      const out = await done;
      const dl = URL.createObjectURL(out);
      const a = document.createElement('a');
      a.href = dl;
      a.download = `solvee-${(activeAngle?.angleTitle || 'video-final').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28)}.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(dl), 15000);

      setNotice({
        tone: 'emerald',
        text: `Video final ${canvasAspectRatio} (${W}×${H} · ${exportFps60 ? '60 FPS' : '30 FPS'} · ${formatSecClock(totalDur)}) berhasil diunduh.`,
      });
    } catch (err) {
      setNotice({
        tone: 'rose',
        text: err instanceof Error ? err.message : 'Gagal mengekspor video.',
      });
    } finally {
      setIsExporting(false);
      setExportProgress(0);
    }
  };

  const handleDownloadSubtitleFile = (format: 'srt' | 'vtt') => {
    const content = format === 'srt' ? buildSrtFromCues(subtitleCues) : buildVttFromCues(subtitleCues);
    if (!content) {
      setNotice({ tone: 'amber', text: 'Belum ada caption untuk diunduh.' });
      return;
    }
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `caption-${(activeAngle?.angleTitle || 'solvee').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28)}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopySocialPackage = () => {
    const fullText = [
      `Judul YouTube Shorts: ${socialPost.youtubeTitle}`,
      '',
      `Caption Instagram Reels:\n${socialPost.instagramCaption}`,
      '',
      socialPost.hashtags.join(' '),
    ].join('\n');
    navigator.clipboard?.writeText(fullText).catch(() => {});
    setCopiedSocial(true);
    setTimeout(() => setCopiedSocial(false), 1800);
  };

  const sourceDurDisplay = mainMeta?.durationSec ? formatSecClock(mainMeta.durationSec) : '00:00';
  const savedPct =
    mainMeta && mainMeta.durationSec > 1
      ? Math.max(0, Math.round((1 - segmentTimeline.totalOutputDurationSec / mainMeta.durationSec) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {mainVideoUrl && (
        <video
          ref={hiddenVideoRef}
          src={mainVideoUrl}
          crossOrigin="anonymous"
          playsInline
          preload="metadata"
          className="hidden"
          onSeeked={() => setSeekRenderTick((n) => n + 1)}
          onLoadedData={() => setSeekRenderTick((n) => n + 1)}
          onEnded={() => {
            setIsPlaying(false);
            if (overrideAudioRef.current) overrideAudioRef.current.pause();
          }}
        />
      )}
      {overrideAudioUrl && <audio ref={overrideAudioRef} src={overrideAudioUrl} crossOrigin="anonymous" preload="auto" className="hidden" />}

      {notice && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs ${
            notice.tone === 'emerald'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
              : notice.tone === 'amber'
                ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
                : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Live Preview Canvas, Timeline & CapCut Pro Tools */}
        <div className="xl:col-span-5 space-y-3">
          <div className={`relative ${canvasDims.maxWClass} mx-auto rounded-xl overflow-hidden border border-slate-200 dark:border-zinc-800 bg-zinc-950 shadow-sm transition-all`}>
            <canvas ref={previewCanvasRef} width={canvasDims.w} height={canvasDims.h} className={`w-full ${canvasDims.aspectClass} block`} />
            {showSafeZoneGuide && (
              <div className="pointer-events-none absolute inset-0">
                <div className="absolute right-2 bottom-20 w-11 h-44 rounded-lg border border-dashed border-amber-400/80 bg-amber-500/10 flex items-center justify-center">
                  <span className="text-[9px] font-mono text-amber-200 -rotate-90 whitespace-nowrap">
                    IG / YT Ikon
                  </span>
                </div>
                <div className="absolute left-3 right-16 bottom-3 h-16 rounded-lg border border-dashed border-sky-400/80 bg-sky-500/10 flex items-center justify-center">
                  <span className="text-[10px] font-mono text-sky-200">Area Deskripsi Reels / Shorts</span>
                </div>
              </div>
            )}
          </div>

          {/* DIRECT TIMELINE, PLAYHEAD CUTTER & VOLUME BOOSTER (Tepat di Bawah Video) */}
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 cursor-pointer shrink-0"
                  aria-label={isPlaying ? 'Jeda' : 'Putar'}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>
                <div className="min-w-0 text-xs text-slate-600 dark:text-zinc-400">
                  <div className="font-medium text-slate-900 dark:text-zinc-100 truncate">
                    {activeAngle ? `${activeAngle.angleTitle} · ${mainVideoName || 'Video'}` : mainVideoName || 'Video Utama'}
                  </div>
                  <div className="font-mono tabular-nums text-[11px]">
                    {formatSecClock(currentOutputTime)} / {formatSecClock(segmentTimeline.totalOutputDurationSec)} (Asli: {sourceDurDisplay})
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {([1, 2] as const).map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setTimelineZoom(z)}
                    className={`px-2 py-1 rounded font-mono text-[11px] cursor-pointer ${
                      timelineZoom === z
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300'
                    }`}
                  >
                    {z}x
                  </button>
                ))}
              </div>
            </div>

            {/* SLEEK ICON-ONLY CUTTING TOOLBAR (CAPCUT STYLE) */}
            <div className="flex items-center justify-between gap-1.5 pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSplitAtPlayhead}
                  title="Potong di Playhead (Split)"
                  aria-label="Potong di Playhead"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-sm transition-colors"
                >
                  <Scissors className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleTrimSelectedInToPlayhead}
                  title="Set Awal Klip ke Playhead [I]"
                  aria-label="Set Awal Klip ke Playhead"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-900 cursor-pointer transition-colors"
                >
                  <ArrowLeftToLine className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleTrimSelectedOutToPlayhead}
                  title="Set Akhir Klip ke Playhead [O]"
                  aria-label="Set Akhir Klip ke Playhead"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-900 cursor-pointer transition-colors"
                >
                  <ArrowRightToLine className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleToggleOrCutSelected}
                  title="Buang / Nonaktifkan Klip Terpilih"
                  aria-label="Buang Bagian Klip"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleCapcutAutoBeatSync}
                  title="CapCut Pro: Auto Beat Sync (Potong Otomatis Ikuti Ketukan Audio)"
                  aria-label="Auto Beat Sync"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-amber-400/70 bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/50 cursor-pointer transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleResetTimelineFull}
                title="Reset Timeline ke Video Utuh"
                aria-label="Reset Timeline Utuh"
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-900 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            {/* INTERACTIVE WAVEFORM & CAPTION TIMELINE TRACK */}
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-zinc-800 bg-zinc-950 p-2.5">
              <div
                ref={timelineTrackRef}
                style={{ width: `${timelineZoom * 100}%` }}
                onPointerDown={(e) => {
                  isScrubbingTimelineRef.current = true;
                  (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                  handleTimelinePointer(e.clientX);
                }}
                onPointerMove={(e) => {
                  if (!isScrubbingTimelineRef.current) return;
                  handleTimelinePointer(e.clientX);
                }}
                onPointerUp={(e) => {
                  if (!isScrubbingTimelineRef.current) return;
                  isScrubbingTimelineRef.current = false;
                  try {
                    (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
                  } catch {}
                }}
                className="relative select-none cursor-ew-resize space-y-2 min-h-[148px]"
              >
                {/* 1. Time Ruler Ticks */}
                <div className="relative h-4 border-b border-zinc-800 text-[10px] font-mono tabular-nums text-zinc-400">
                  {[0, 0.25, 0.5, 0.75, 1].map((frac) => (
                    <span
                      key={frac}
                      style={{
                        left: `${frac * 100}%`,
                        transform: frac === 0 ? 'translateX(0)' : frac === 1 ? 'translateX(-100%)' : 'translateX(-50%)',
                      }}
                      className="absolute top-0"
                    >
                      {formatSecClock(frac * totalSourceSec)}
                    </span>
                  ))}
                </div>

                {/* 2. Audio Waveform Bars Track (Naik-Turun Amplitudo Suara) */}
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10px] text-zinc-400 font-medium px-0.5">
                    <span className="flex items-center gap-1 text-emerald-400">
                      <AudioLines className="w-3 h-3" />
                      Gelombang Suara (Naik-Turun Amplitudo Audio)
                    </span>
                    <span className="font-mono text-[9px] text-zinc-500">{waveformPeaks.length} bar</span>
                  </div>
                  <div className="relative h-11 rounded bg-zinc-900/90 border border-zinc-800 flex items-center gap-[1px] px-1 overflow-hidden">
                    {waveformPeaks.map((peak, idx, arr) => {
                      const secAtBar = ((idx + 0.5) / arr.length) * totalSourceSec;
                      const isKept = keepSegments.some((s) => s.enabled && secAtBar >= s.startSec && secAtBar <= s.endSec);
                      const peakH = Math.max(12, Math.round(peak * 94));
                      const isLoud = peak > 0.65;
                      const isMed = peak > 0.32;
                      return (
                        <div
                          key={idx}
                          style={{ height: `${peakH}%` }}
                          className={`flex-1 rounded-[1px] transition-all ${
                            isKept
                              ? isLoud
                                ? 'bg-amber-400 shadow-[0_0_3px_rgba(251,191,36,0.6)]'
                                : isMed
                                  ? 'bg-emerald-400'
                                  : 'bg-emerald-600/80'
                              : 'bg-zinc-700/40'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* 3. Clip Segments Track */}
                <div className="relative h-7 rounded bg-zinc-900 border border-zinc-800 overflow-hidden">
                  {keepSegments.map((seg) => {
                    const leftPct = Math.max(0, Math.min(100, (seg.startSec / totalSourceSec) * 100));
                    const widthPct = Math.max(1.2, Math.min(100 - leftPct, ((seg.endSec - seg.startSec) / totalSourceSec) * 100));
                    const isSel = seg.id === selectedSegId;
                    return (
                      <button
                        key={seg.id}
                        type="button"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSelectedSegId(seg.id);
                          seekSourcePlayhead(seg.startSec);
                        }}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        className={`absolute top-0.5 bottom-0.5 rounded px-1.5 text-left text-[9px] font-medium truncate cursor-pointer transition-colors ${
                          seg.enabled
                            ? isSel
                              ? 'bg-emerald-500/40 border border-emerald-400 text-white z-10'
                              : 'bg-emerald-600/30 border border-emerald-500/50 text-emerald-100 hover:bg-emerald-500/30'
                            : 'bg-zinc-800 border border-zinc-700 text-zinc-400 line-through'
                        }`}
                      >
                        {seg.label} {seg.transition && seg.transition !== 'none' ? `· ${seg.transition === 'glare-wipe' ? '⚡ Glare' : '✨ Flash'}` : ''}
                      </button>
                    );
                  })}
                </div>

                {/* 4. Subtitle / Caption Track (Pas dengan Menit Suara) */}
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10px] text-zinc-400 font-medium px-0.5">
                    <span className="flex items-center gap-1 text-sky-400">
                      <Subtitles className="w-3 h-3" />
                      Trek Subtitle Video (Pas Sesuai Menit Suara)
                    </span>
                    <span className="font-mono text-[9px] text-zinc-500">{subtitleCues.length} baris</span>
                  </div>
                  <div className="relative h-8 rounded bg-zinc-900/90 border border-zinc-800/90 overflow-hidden">
                    {subtitleCues.length === 0 ? (
                      <div className="flex items-center px-2 h-full text-[10px] text-zinc-500 italic">
                        Belum ada caption — Ambil dari Suara Video atau Upload .WAV di Tahap 01
                      </div>
                    ) : (
                      subtitleCues.map((cue) => {
                        const leftPct = Math.max(0, Math.min(100, (cue.startSec / totalSourceSec) * 100));
                        const widthPct = Math.max(2.2, Math.min(100 - leftPct, ((cue.endSec - cue.startSec) / totalSourceSec) * 100));
                        const isCurrent = playheadSourceSec >= cue.startSec && playheadSourceSec <= cue.endSec;
                        return (
                          <button
                            key={cue.id}
                            type="button"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              seekSourcePlayhead(cue.startSec);
                            }}
                            style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                            className={`absolute top-0.5 bottom-0.5 rounded px-1.5 text-left text-[9px] font-medium truncate cursor-pointer transition-all ${
                              isCurrent
                                ? 'bg-amber-400 text-zinc-950 font-bold border border-amber-300 shadow-md z-20'
                                : 'bg-zinc-800/90 hover:bg-zinc-700 text-zinc-200 border border-zinc-700/80 hover:border-zinc-500'
                            }`}
                            title={`[${formatSecClock(cue.startSec)} - ${formatSecClock(cue.endSec)}] ${cue.text}`}
                          >
                            <span className="font-mono text-[8.5px] opacity-75 mr-1 font-normal">
                              {formatSecClock(cue.startSec)}
                            </span>
                            <span>{cue.text}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Vertical Playhead Needle */}
                <div
                  style={{ left: `${Math.max(0, Math.min(100, (playheadSourceSec / totalSourceSec) * 100))}%` }}
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-amber-400 z-30"
                >
                  <div className="w-2 h-2 -ml-[3px] rounded-sm bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]" />
                </div>
              </div>
            </div>

            {/* DEDICATED MAX VOLUME BOOSTER BAR (Up to 300%) */}
            <div className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-800 dark:text-zinc-200 font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
                  Bar Penguatan Volume Maksimal (Hingga 300%)
                </span>
                <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-bold">{audioGainPct}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={300}
                step={5}
                value={audioGainPct}
                onChange={(e) => setAudioGainPct(Number(e.target.value))}
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </div>

            {/* EDITING EFFECTS & TRANSITIONS TOOLBAR (Glare, Film Grain, Vignette, etc.) */}
            <div className="rounded-lg border border-slate-200 dark:border-zinc-800 p-3 space-y-2 text-xs">
              <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                Efek &amp; Transisi Video Pro (Glare Wajib, Grain, Letterbox)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={enableGlare}
                    onChange={(e) => setEnableGlare(e.target.checked)}
                    className="accent-emerald-600"
                  />
                  Glare Wipe ⚡
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={enableFilmGrain}
                    onChange={(e) => setEnableFilmGrain(e.target.checked)}
                    className="accent-emerald-600"
                  />
                  Film Grain
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={enableVignette}
                    onChange={(e) => setEnableVignette(e.target.checked)}
                    className="accent-emerald-600"
                  />
                  Vignette
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={enableLetterbox}
                    onChange={(e) => setEnableLetterbox(e.target.checked)}
                    className="accent-emerald-600"
                  />
                  Letterbox 2.39:1
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={enableGlitchFlash}
                    onChange={(e) => setEnableGlitchFlash(e.target.checked)}
                    className="accent-emerald-600"
                  />
                  Glitch Flash
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={applyZoomPunches}
                    onChange={(e) => setApplyZoomPunches(e.target.checked)}
                    className="accent-emerald-600"
                  />
                  Jump Zoom
                </label>
              </div>
            </div>

            {/* CAPCUT PRO TOOLKIT: REFRAME, BLUR BG, LUTS, SPEED CURVE & STICKERS */}
            <div className="rounded-lg border border-amber-400/40 bg-amber-50/40 dark:bg-zinc-900/90 p-3 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  CapCut Pro Toolkit
                </span>
                <button
                  type="button"
                  onClick={() => setSubtitleStyle('capcut-karaoke')}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition-colors ${
                    subtitleStyle === 'capcut-karaoke'
                      ? 'bg-amber-400 text-zinc-950'
                      : 'border border-amber-400/60 text-amber-700 dark:text-amber-300 hover:bg-amber-100/60 dark:hover:bg-amber-950/40'
                  }`}
                  title="Aktifkan Subtitle Karaoke Dinamis CapCut Pro"
                >
                  {subtitleStyle === 'capcut-karaoke' ? '✓ Karaoke Aktif' : 'Karaoke Bounce'}
                </button>
              </div>

              {/* Aspect Ratio & Canvas Blur Reframe */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-zinc-400">
                  <span>Rasio Kanvas (Auto Reframe)</span>
                  <div className="inline-flex items-center gap-2">
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={canvasBlurBg}
                        onChange={(e) => setCanvasBlurBg(e.target.checked)}
                        className="accent-amber-500"
                      />
                      Blur BG
                    </label>
                    <button
                      type="button"
                      onClick={() => setCanvasFitMode((m) => (m === 'fit' ? 'fill' : 'fit'))}
                      className="px-1.5 py-0.5 rounded border border-slate-300 dark:border-zinc-700 font-mono text-[10px] text-slate-700 dark:text-zinc-200 cursor-pointer"
                    >
                      {canvasFitMode === 'fit' ? 'FIT' : 'FILL'}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {([
                    { id: '9:16', label: '9:16 Reels' },
                    { id: '4:5', label: '4:5 Feed' },
                    { id: '1:1', label: '1:1 Square' },
                    { id: '16:9', label: '16:9 YT' },
                  ] as const).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setCanvasAspectRatio(r.id)}
                      className={`py-1 rounded font-mono text-[10px] cursor-pointer transition-colors ${
                        canvasAspectRatio === r.id
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-semibold'
                          : 'border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Trending Color LUTs & Stickers */}
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-600 dark:text-zinc-400 block">Filter / LUT Pro</span>
                  <select
                    value={capcutFilter}
                    onChange={(e) => setCapcutFilter(e.target.value as typeof capcutFilter)}
                    className="w-full rounded-md border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1.5 text-[11px] text-slate-800 dark:text-zinc-200"
                  >
                    <option value="none">Normal</option>
                    <option value="teal-orange">Teal &amp; Orange</option>
                    <option value="moody-dark">Moody Dark</option>
                    <option value="warm-vintage">Warm Vintage</option>
                    <option value="cyberpunk">Cyberpunk Neon</option>
                    <option value="crisp-clean">Crisp Clean HD</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-slate-600 dark:text-zinc-400 block">Stiker / Badge Pro</span>
                  <select
                    value={capcutSticker}
                    onChange={(e) => setCapcutSticker(e.target.value as typeof capcutSticker)}
                    className="w-full rounded-md border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1.5 text-[11px] text-slate-800 dark:text-zinc-200"
                  >
                    <option value="none">Tanpa Stiker</option>
                    <option value="subscribe">Like &amp; Subscribe</option>
                    <option value="hdr-4k">Badge 4K · HDR</option>
                    <option value="trending">Audio Trending</option>
                    <option value="live">LIVE Pulse</option>
                  </select>
                </label>
              </div>

              {/* Speed Curve / Speed Ramping */}
              <div className="space-y-1">
                <div className="text-[11px] text-slate-600 dark:text-zinc-400">Speed Ramp / Montage Curve</div>
                <div className="grid grid-cols-5 gap-1">
                  {([
                    { id: '0.5x', label: '0.5x', rate: 0.5 },
                    { id: '1.0x', label: '1.0x', rate: 1.0 },
                    { id: '1.25x', label: '1.25x', rate: 1.25 },
                    { id: '1.5x', label: '1.5x', rate: 1.5 },
                    { id: 'curve', label: 'Curve', rate: 1.0 },
                  ] as const).map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => {
                        setCapcutSpeedPreset(sp.id);
                        setPlaybackSpeed(sp.rate);
                      }}
                      className={`py-1 rounded font-mono text-[10px] cursor-pointer transition-colors ${
                        capcutSpeedPreset === sp.id
                          ? 'bg-emerald-600 text-white font-semibold'
                          : 'border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800'
                      }`}
                      title={sp.id === 'curve' ? 'CapCut Montage Speed Curve (Cepat → Slowmo → Cepat)' : `Kecepatan ${sp.label}`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* EXPORT & RESOLUTION BAR */}
            <div className="flex items-center gap-2 pt-1 border-t border-slate-100 dark:border-zinc-800">
              <select
                value={exportQuality}
                onChange={(e) => setExportQuality(e.target.value as '1080p' | '720p')}
                aria-label="Resolusi Ekspor"
                className="rounded-md border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-2.5 py-2 text-xs font-mono text-slate-800 dark:text-zinc-200"
              >
                <option value="1080p">1080p FHD</option>
                <option value="720p">720p HD</option>
              </select>
              <button
                type="button"
                onClick={() => setExportFps60((v) => !v)}
                className={`px-2.5 py-2 rounded-md border text-xs font-mono cursor-pointer transition-colors ${
                  exportFps60
                    ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-semibold'
                    : 'border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300'
                }`}
                title="Switch 60 FPS Ultra-Smooth Export"
              >
                {exportFps60 ? '60 FPS' : '30 FPS'}
              </button>
              <button
                type="button"
                onClick={() => void handleExportComposedVideo()}
                disabled={isExporting || !mainVideoUrl || segmentTimeline.entries.length === 0}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer shadow-sm"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Merekam {exportProgress}%
                  </>
                ) : (
                  <>
                    <Film className="w-3.5 h-3.5" />
                    Ekspor Video Final
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: 4-Step Pipeline */}
        <div className="xl:col-span-7 space-y-5">
          {/* 4-Step Navigation Bar */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 overflow-x-auto">
            {[
              { id: 'caption' as const, label: '01. Caption Suara', Icon: Subtitles },
              { id: 'cut' as const, label: '02. Timeline Potong & Audio', Icon: Scissors },
              { id: 'reference' as const, label: '03. Referensi & Animasi', Icon: Wand2 },
              { id: 'finish' as const, label: '04. Finish & Topik Lain', Icon: CheckCircle2 },
            ].map(({ id, label, Icon }) => {
              const active = stepTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setStepTab(id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              );
            })}
          </div>

          {/* ===================================================================== */}
          {/* STEP 1: UPLOAD VIDEO & GENERATE CAPTION FROM VIDEO VOICE / WAV        */}
          {/* ===================================================================== */}
          {stepTab === 'caption' && (
            <div className="space-y-5">
              {/* Upload Video Card */}
              <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      01. Unggah Video &amp; Buat Caption Otomatis dari Suara
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      Unggah video Anda, lalu AI langsung menyalin ucapan di dalam video (atau file <span className="font-mono">.wav</span>) menjadi baris caption.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {ATTACHED_INFLUENCER_REFERENCES.map((ref, idx) => (
                      <button
                        key={ref.id}
                        type="button"
                        onClick={() => void handleLoadAttachedPreset(ref, true)}
                        className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer"
                      >
                        Uji Ref #{idx + 1}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-zinc-700 hover:border-emerald-500 px-4 py-5 text-xs text-slate-600 dark:text-zinc-400 cursor-pointer transition-colors">
                  <Upload className="w-4 h-4 shrink-0" />
                  <span>
                    {mainVideoName
                      ? `Video aktif: ${mainVideoName} (${formatSecClock(totalSourceSec)}) — Klik untuk ganti`
                      : 'Unggah Video Anda (MP4 · WebM · MOV · Maks. 90 Menit · tetap di perangkat)'}
                  </span>
                  <input
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadMainVideo(f);
                      e.target.value = '';
                    }}
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-zinc-800">
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer">
                      {isExtractingAudioStt ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                      Upload Audio .WAV → Subtitle Otomatis
                      <input
                        type="file"
                        accept=".wav,audio/wav,audio/*"
                        className="hidden"
                        disabled={isExtractingAudioStt}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadWavOrAudioForCaption(f);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => void handleGenerateCaptionFromVideoSpeech()}
                      disabled={isExtractingAudioStt || !mainVideoUrl}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-slate-900 text-white dark:bg-white dark:text-slate-900 hover:opacity-90 disabled:opacity-50 text-xs font-semibold cursor-pointer"
                    >
                      {isExtractingAudioStt ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <AudioLines className="w-3.5 h-3.5" />}
                      Ambil dari Suara Video
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleMicDictation}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md border text-xs font-medium cursor-pointer ${
                        isListeningMic
                          ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300'
                          : 'border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900'
                      }`}
                    >
                      {isListeningMic ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                      {isListeningMic ? 'Stop Mic' : 'Dikte Mic'}
                    </button>

                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Impor .SRT / .VTT
                      <input
                        type="file"
                        accept=".srt,.vtt,.txt"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleImportSrtFile(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-zinc-400 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {subtitleCues.length} baris
                  </div>
                </div>

                {overrideAudioUrl && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 px-3 py-2 text-xs">
                    <label className="inline-flex items-center gap-2 cursor-pointer text-slate-800 dark:text-zinc-200">
                      <input
                        type="checkbox"
                        checked={useOverrideAudio}
                        onChange={(e) => setUseOverrideAudio(e.target.checked)}
                        className="accent-emerald-600"
                      />
                      Gunakan audio <span className="font-mono font-medium">{uploadedWavName || 'eksternal'}</span> sebagai suara utama saat pratinjau &amp; ekspor
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setUseOverrideAudio(false);
                        setOverrideAudioUrl(null);
                        setUploadedWavName('');
                      }}
                      className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                    >
                      Lepas Audio
                    </button>
                  </div>
                )}

                <div className="space-y-2.5 text-xs">
                  <textarea
                    rows={3}
                    value={transcript}
                    onChange={(e) => setTranscript(e.target.value)}
                    placeholder="Hasil transkrip ucapan suara video atau file WAV akan muncul di sini..."
                    className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-2 text-sm text-slate-900 dark:text-zinc-100 leading-relaxed"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-zinc-300">
                        <input
                          type="checkbox"
                          checked={removeFillers}
                          onChange={(e) => setRemoveFillers(e.target.checked)}
                          className="accent-emerald-600"
                        />
                        Bersihkan kata filler (ee, emm, anu) di caption
                      </label>
                      <label className="inline-flex items-center gap-2 text-slate-600 dark:text-zinc-300">
                        <span>Kata / baris:</span>
                        <select
                          value={wordsPerCue}
                          onChange={(e) => setWordsPerCue(Number(e.target.value) || 4)}
                          className="rounded border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-2 py-1 font-mono tabular-nums"
                        >
                          <option value={2}>2 kata</option>
                          <option value={3}>3 kata</option>
                          <option value={4}>4 kata</option>
                          <option value={5}>5 kata</option>
                        </select>
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const cleaned = removeFillers ? cleanFillerWordsFromText(transcript) : transcript;
                          setTranscript(cleaned);
                          setSubtitleCues(
                            buildCuesFromTranscript(
                              cleaned,
                              Math.max(4, segmentTimeline.totalOutputDurationSec),
                              wordsPerCue,
                              removeFillers,
                            ),
                          );
                          setShowCaptions(true);
                        }}
                        className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 font-medium cursor-pointer"
                      >
                        Sinkron Lokal
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleGenerateSubtitlesAiFromText()}
                        disabled={isGeneratingSubs}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold cursor-pointer"
                      >
                        {isGeneratingSubs ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                        Rapikan Caption (AI)
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setStepTab('cut')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-xs font-semibold cursor-pointer"
                  >
                    Lanjut ke 02. Edit Timeline &amp; Audio
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </section>

              {/* Editable Caption Lines */}
              <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Editor Baris Caption &amp; Kata Highlight
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      const lastEnd = subtitleCues.length > 0 ? subtitleCues[subtitleCues.length - 1].endSec : 0;
                      setSubtitleCues((prev) => [
                        ...prev,
                        {
                          id: `cue-${Date.now()}`,
                          startSec: Math.round(lastEnd * 100) / 100,
                          endSec: Math.round((lastEnd + 1.8) * 100) / 100,
                          text: 'Baris caption baru',
                          highlightWord: 'baru',
                        },
                      ]);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Baris
                  </button>
                </div>

                <div className="max-h-[270px] overflow-y-auto border border-slate-200 dark:border-zinc-800 rounded-lg">
                  <table className="w-full text-xs text-left">
                    <thead className="sticky top-0 bg-slate-50 dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 border-b border-slate-200 dark:border-zinc-800">
                      <tr>
                        <th className="py-2 px-2.5 font-medium">Menit</th>
                        <th className="py-2 px-2.5 font-medium">Mulai (d)</th>
                        <th className="py-2 px-2.5 font-medium">Akhir (d)</th>
                        <th className="py-2 px-2.5 font-medium">Teks Subtitle</th>
                        <th className="py-2 px-2.5 font-medium">Kata Highlight</th>
                        <th className="py-2 px-2.5 font-medium text-right">Hapus</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                      {subtitleCues.map((cue) => (
                        <tr key={cue.id} className="hover:bg-slate-50/70 dark:hover:bg-zinc-900/40">
                          <td className="py-1.5 px-2.5">
                            <button
                              type="button"
                              onClick={() => seekOutputTime(cue.startSec)}
                              title="Klik untuk lompat pratinjau video ke menit ini"
                              className="px-2 py-1 rounded bg-slate-100 dark:bg-zinc-800 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 font-mono tabular-nums text-[11px] text-slate-700 dark:text-zinc-200 cursor-pointer whitespace-nowrap"
                            >
                              {formatSecClock(cue.startSec)}
                            </button>
                          </td>
                          <td className="py-1.5 px-2.5">
                            <input
                              type="number"
                              min={0}
                              step={0.1}
                              value={cue.startSec}
                              onChange={(e) =>
                                setSubtitleCues((prev) =>
                                  prev.map((c) =>
                                    c.id === cue.id ? { ...c, startSec: Math.max(0, Number(e.target.value) || 0) } : c,
                                  ),
                                )
                              }
                              className="w-16 rounded border border-slate-200 dark:border-zinc-700 bg-transparent px-1.5 py-1 font-mono tabular-nums text-slate-900 dark:text-zinc-100"
                            />
                          </td>
                          <td className="py-1.5 px-2.5">
                            <input
                              type="number"
                              min={0.2}
                              step={0.1}
                              value={cue.endSec}
                              onChange={(e) =>
                                setSubtitleCues((prev) =>
                                  prev.map((c) =>
                                    c.id === cue.id ? { ...c, endSec: Math.max(0.2, Number(e.target.value) || 0.5) } : c,
                                  ),
                                )
                              }
                              className="w-16 rounded border border-slate-200 dark:border-zinc-700 bg-transparent px-1.5 py-1 font-mono tabular-nums text-slate-900 dark:text-zinc-100"
                            />
                          </td>
                          <td className="py-1.5 px-2.5">
                            <input
                              type="text"
                              value={cue.text}
                              onChange={(e) =>
                                setSubtitleCues((prev) =>
                                  prev.map((c) => (c.id === cue.id ? { ...c, text: e.target.value } : c)),
                                )
                              }
                              className="w-full min-w-[160px] rounded border border-slate-200 dark:border-zinc-700 bg-transparent px-2 py-1 text-slate-900 dark:text-zinc-100"
                            />
                          </td>
                          <td className="py-1.5 px-2.5">
                            <input
                              type="text"
                              value={cue.highlightWord || ''}
                              onChange={(e) =>
                                setSubtitleCues((prev) =>
                                  prev.map((c) => (c.id === cue.id ? { ...c, highlightWord: e.target.value } : c)),
                                )
                              }
                              placeholder="opsional"
                              className="w-24 rounded border border-slate-200 dark:border-zinc-700 bg-transparent px-2 py-1 text-amber-700 dark:text-amber-300"
                            />
                          </td>
                          <td className="py-1.5 px-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => setSubtitleCues((prev) => prev.filter((c) => c.id !== cue.id))}
                              className="text-slate-400 hover:text-rose-500 cursor-pointer"
                              aria-label="Hapus baris caption"
                            >
                              <Trash2 className="w-3.5 h-3.5 inline" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* ===================================================================== */}
          {/* STEP 2: AUDIO NOISE REDUCTION & EDL CLIP TRANSITIONS                   */}
          {/* ===================================================================== */}
          {stepTab === 'cut' && (
            <div className="space-y-5">

              {/* Audio Noise Reduction, Clarity, Gain & Video Speed */}
              <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                      <SlidersHorizontal className="w-4 h-4 text-emerald-600" />
                      Edit Audio: Noise Reduction, Kejernihan Suara &amp; Kecepatan
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      Diproses langsung secara real-time saat pratinjau dan ikut terekam saat ekspor video.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStepTab('reference')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-xs font-semibold cursor-pointer"
                  >
                    Lanjut ke 03. Referensi &amp; Animasi
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-1.5">
                    <div className="text-slate-600 dark:text-zinc-300 font-medium">
                      Noise Reduction (Dengung AC, Angin &amp; Desis Mic)
                    </div>
                    <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-zinc-900">
                      {[
                        { id: 'off' as const, label: 'Mati' },
                        { id: 'light' as const, label: 'Ringan' },
                        { id: 'medium' as const, label: 'Sedang' },
                        { id: 'strong' as const, label: 'Kuat' },
                      ].map((lvl) => (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => setNoiseReduction(lvl.id)}
                          className={`py-1.5 rounded-md font-medium cursor-pointer transition-colors ${
                            noiseReduction === lvl.id
                              ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm'
                              : 'text-slate-600 dark:text-zinc-400'
                          }`}
                        >
                          {lvl.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-slate-600 dark:text-zinc-300 font-medium">
                      Kecepatan Video &amp; Audio
                    </div>
                    <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-zinc-900 font-mono tabular-nums">
                      {[0.85, 1, 1.15, 1.25].map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => setPlaybackSpeed(spd)}
                          className={`py-1.5 rounded-md font-medium cursor-pointer transition-colors ${
                            playbackSpeed === spd
                              ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm'
                              : 'text-slate-600 dark:text-zinc-400'
                          }`}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center text-xs pt-1">
                  <div className="flex flex-wrap gap-4">
                    <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-zinc-200">
                      <input
                        type="checkbox"
                        checked={voiceClarity}
                        onChange={(e) => setVoiceClarity(e.target.checked)}
                        className="accent-emerald-600"
                      />
                      Kejernihan Vokal (+EQ 3.2kHz)
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-zinc-200">
                      <input
                        type="checkbox"
                        checked={autoLeveler}
                        onChange={(e) => setAutoLeveler(e.target.checked)}
                        className="accent-emerald-600"
                      />
                      Auto-Leveler (Compressor Suara)
                    </label>
                  </div>

                  <label className="space-y-1">
                    <div className="flex items-center justify-between text-slate-600 dark:text-zinc-300">
                      <span>Volume Penguatan Suara</span>
                      <span className="font-mono tabular-nums">{audioGainPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={200}
                      step={5}
                      value={audioGainPct}
                      onChange={(e) => setAudioGainPct(Number(e.target.value))}
                      className="w-full accent-emerald-600"
                    />
                  </label>
                </div>
              </section>

              {/* Precision Numeric EDL Table */}
              <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Daftar Klip Timeline ({keepSegments.filter((s) => s.enabled).length} aktif / {keepSegments.length} total)
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      Total durasi output: <span className="font-mono tabular-nums">{formatSecClock(segmentTimeline.totalOutputDurationSec)}</span>. Edit angka di bawah untuk presisi 0,1 detik.
                    </p>
                  </div>
                </div>

                <div className="max-h-[240px] overflow-y-auto border border-slate-200 dark:border-zinc-800 rounded-lg">
                  <table className="w-full text-xs text-left">
                    <thead className="sticky top-0 bg-slate-50 dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 border-b border-slate-200 dark:border-zinc-800">
                      <tr>
                        <th className="py-2 px-3 font-medium">Aktif</th>
                        <th className="py-2 px-3 font-medium">Label</th>
                        <th className="py-2 px-3 font-medium">Mulai (dtk)</th>
                        <th className="py-2 px-3 font-medium">Akhir (dtk)</th>
                        <th className="py-2 px-3 font-medium">Transisi Klip</th>
                        <th className="py-2 px-3 font-medium text-right">Durasi</th>
                        <th className="py-2 px-3 font-medium text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                      {keepSegments.map((seg) => {
                        const maxD = Math.min(5400, mainMeta?.durationSec || 5400);
                        const segDur = Math.max(0, seg.endSec - seg.startSec);
                        const isSel = seg.id === selectedSegId;
                        return (
                          <tr
                            key={seg.id}
                            onClick={() => setSelectedSegId(seg.id)}
                            className={`cursor-pointer ${
                              isSel ? 'bg-emerald-50/50 dark:bg-emerald-950/20' : 'hover:bg-slate-50/70 dark:hover:bg-zinc-900/50'
                            }`}
                          >
                            <td className="py-2 px-3">
                              <input
                                type="checkbox"
                                checked={seg.enabled}
                                onChange={(e) =>
                                  setKeepSegments((prev) =>
                                    prev.map((x) => (x.id === seg.id ? { ...x, enabled: e.target.checked } : x)),
                                  )
                                }
                                className="accent-emerald-600 cursor-pointer"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                value={seg.label}
                                onChange={(e) =>
                                  setKeepSegments((prev) =>
                                    prev.map((x) => (x.id === seg.id ? { ...x, label: e.target.value } : x)),
                                  )
                                }
                                className="w-full min-w-[110px] rounded border border-slate-200 dark:border-zinc-700 bg-transparent px-2 py-1 text-slate-900 dark:text-zinc-100"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="number"
                                min={0}
                                max={Math.max(0, seg.endSec - 0.3)}
                                step={0.1}
                                value={seg.startSec}
                                onChange={(e) =>
                                  setKeepSegments((prev) =>
                                    prev.map((x) =>
                                      x.id === seg.id
                                        ? {
                                            ...x,
                                            startSec: Math.max(0, Math.min(x.endSec - 0.3, Number(e.target.value) || 0)),
                                          }
                                        : x,
                                    ),
                                  )
                                }
                                className="w-20 rounded border border-slate-200 dark:border-zinc-700 bg-transparent px-2 py-1 font-mono tabular-nums text-slate-900 dark:text-zinc-100"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="number"
                                min={seg.startSec + 0.3}
                                max={maxD}
                                step={0.1}
                                value={seg.endSec}
                                onChange={(e) =>
                                  setKeepSegments((prev) =>
                                    prev.map((x) =>
                                      x.id === seg.id
                                        ? {
                                            ...x,
                                            endSec: Math.min(maxD, Math.max(x.startSec + 0.3, Number(e.target.value) || 1)),
                                          }
                                        : x,
                                    ),
                                  )
                                }
                                className="w-20 rounded border border-slate-200 dark:border-zinc-700 bg-transparent px-2 py-1 font-mono tabular-nums text-slate-900 dark:text-zinc-100"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <select
                                value={seg.transition || 'glare-wipe'}
                                onChange={(e) =>
                                  setKeepSegments((prev) =>
                                    prev.map((x) =>
                                      x.id === seg.id ? { ...x, transition: e.target.value as any } : x,
                                    ),
                                  )
                                }
                                className="rounded border border-slate-200 dark:border-zinc-700 bg-transparent px-2 py-1 text-[11px] text-slate-800 dark:text-zinc-200"
                              >
                                <option value="glare-wipe">Glare Wipe ⚡</option>
                                <option value="flash-cut">Flash Cut</option>
                                <option value="zoom-blur">Zoom Blur</option>
                                <option value="ink-fade">Ink Fade</option>
                                <option value="none">Tanpa Transisi</option>
                              </select>
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-zinc-300">
                              {segDur.toFixed(1)}s
                            </td>
                            <td className="py-2 px-3 text-right whitespace-nowrap space-x-2">
                              <button
                                type="button"
                                onClick={() => handleSplitSegmentOutMiddle(seg)}
                                className="text-[11px] font-medium text-slate-600 dark:text-zinc-300 hover:underline cursor-pointer"
                              >
                                Potong Tengah
                              </button>
                              {keepSegments.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => setKeepSegments((prev) => prev.filter((x) => x.id !== seg.id))}
                                  className="text-slate-400 hover:text-rose-500 cursor-pointer align-middle"
                                  aria-label="Hapus klip"
                                >
                                  <Trash2 className="w-3.5 h-3.5 inline" />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* ===================================================================== */}
          {/* STEP 3: REFERENSI EDITING & GITHUB ANIMATIONS                         */}
          {/* ===================================================================== */}
          {stepTab === 'reference' && (
            <div className="space-y-5">
              {/* Subtitle Style & GitHub Animation Kit */}
              <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      03. Terapkan Gaya Referensi &amp; Animasi (GitHub + Video Lampiran)
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      Pilih gaya caption, animasi grafis GitHub, teks hook, HUD, dan terapkan referensi video yang ada.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStepTab('finish')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-xs font-semibold cursor-pointer"
                  >
                    Lanjut ke 04. Finish
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-700 dark:text-zinc-200">Gaya Tampilan Caption</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    {SUBTITLE_STYLE_OPTIONS.map((opt) => {
                      const active = subtitleStyle === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setSubtitleStyle(opt.id);
                            if (opt.id === 'hud-spotlight') setShowHudBadge(true);
                          }}
                          className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                            active
                              ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20'
                              : 'border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-900'
                          }`}
                        >
                          <div className="font-semibold text-slate-900 dark:text-white">{opt.name}</div>
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">{opt.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                  <div className="text-xs font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5">
                    <Github className="w-3.5 h-3.5" />
                    Animasi Overlay dari Pustaka GitHub ({GITHUB_REFERENCE_ASSETS.slice(0, 4).map((g) => g.repo).join(', ')})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    {GITHUB_ANIMATION_OPTIONS.map((opt) => {
                      const active = githubAnimPreset === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setGithubAnimPreset(opt.id);
                            if (opt.id === 'hud-step-tracker') setShowHudBadge(true);
                          }}
                          className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                            active
                              ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20'
                              : 'border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-900'
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-semibold text-slate-900 dark:text-white">{opt.name}</span>
                            <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">{opt.repoHint}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">{opt.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-100 dark:border-zinc-800">
                  <label className="space-y-1">
                    <span className="text-slate-500 dark:text-zinc-400">Kartu HUD Kiri Atas</span>
                    <input
                      type="text"
                      value={hudBadge}
                      onChange={(e) => setHudBadge(e.target.value)}
                      className="w-full rounded-md border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-1.5 text-slate-900 dark:text-zinc-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500 dark:text-zinc-400">Handle Kreator</span>
                    <input
                      type="text"
                      value={creatorHandle}
                      onChange={(e) => setCreatorHandle(e.target.value)}
                      className="w-full rounded-md border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-1.5 text-slate-900 dark:text-zinc-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500 dark:text-zinc-400">Teks Hook (0–3,6 detik)</span>
                    <input
                      type="text"
                      value={hookOverlay}
                      onChange={(e) => setHookOverlay(e.target.value)}
                      className="w-full rounded-md border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-1.5 text-slate-900 dark:text-zinc-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500 dark:text-zinc-400">Bar CTA Bawah</span>
                    <input
                      type="text"
                      value={ctaText}
                      onChange={(e) => setCtaText(e.target.value)}
                      className="w-full rounded-md border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-1.5 text-slate-900 dark:text-zinc-100"
                    />
                  </label>
                </div>
              </section>

              {/* 3 Attached Reference Videos */}
              <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    3 Referensi Video Lampiran
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Putar atau terapkan langsung gaya editing masing-masing video ke video utama Anda.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {ATTACHED_INFLUENCER_REFERENCES.map((preset) => {
                    const isSelected = activeAttachedPresetId === preset.id;
                    return (
                      <div
                        key={preset.id}
                        className={`rounded-lg border overflow-hidden flex flex-col ${
                          isSelected
                            ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/10'
                            : 'border-slate-200 dark:border-zinc-800'
                        }`}
                      >
                        <div className="aspect-[9/16] bg-zinc-950 max-h-[200px] w-full">
                          <video
                            src={preset.filePath}
                            controls
                            preload="metadata"
                            playsInline
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="p-3 space-y-2 text-xs flex-1 flex flex-col justify-between">
                          <div className="space-y-1">
                            <div className="font-semibold text-slate-900 dark:text-white">{preset.label}</div>
                            <p className="text-[11px] text-slate-600 dark:text-zinc-400 leading-relaxed">
                              {preset.summary}
                            </p>
                          </div>
                          <div className="flex flex-col gap-1.5 pt-2">
                            <button
                              type="button"
                              onClick={() => void handleLoadAttachedPreset(preset, false)}
                              className="w-full px-2.5 py-1.5 rounded-md bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-medium cursor-pointer"
                            >
                              Terapkan Gaya Ini
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleAddAttachedPresetToReferences(preset)}
                              className="w-full px-2 py-1.5 rounded-md border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 font-medium cursor-pointer"
                            >
                              + Analisis AI Vision
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Optional Upload Reference */}
                <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                      Analisis Referensi Video Tambahan (Maks. 5)
                    </span>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer">
                      <Plus className="w-3.5 h-3.5" />
                      Unggah Referensi Sendiri
                      <input
                        type="file"
                        accept="video/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files) void handleAddReferenceVideos(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  {references.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {references.map((ref) => (
                        <div
                          key={ref.id}
                          className="rounded-lg border border-slate-200 dark:border-zinc-800 p-2.5 flex gap-2.5 items-center text-xs"
                        >
                          <div className="w-12 aspect-[9/16] rounded overflow-hidden bg-slate-100 dark:bg-zinc-900 shrink-0">
                            {ref.frames[0] && (
                              <img src={ref.frames[0]} alt={ref.fileName} className="w-full h-full object-cover" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium truncate text-slate-900 dark:text-zinc-100">{ref.fileName}</span>
                              <button
                                type="button"
                                onClick={() => setReferences((prev) => prev.filter((x) => x.id !== ref.id))}
                                className="text-slate-400 hover:text-rose-500 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <input
                              type="text"
                              placeholder="Catatan bagian yang disukai"
                              value={ref.note}
                              onChange={(e) =>
                                setReferences((prev) =>
                                  prev.map((x) => (x.id === ref.id ? { ...x, note: e.target.value } : x)),
                                )
                              }
                              className="w-full rounded border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-2 py-1 text-[11px]"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {references.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleAnalyzeReferences()}
                      disabled={isAnalyzingRefs}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 hover:opacity-90 disabled:opacity-50 text-xs font-semibold cursor-pointer"
                    >
                      {isAnalyzingRefs ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                      Analisis &amp; Terapkan Gaya (AI Vision)
                    </button>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* ===================================================================== */}
          {/* STEP 4: FINISH EXPORT + GENERATE OTHER TOPICS USING UPLOADED VIDEO    */}
          {/* ===================================================================== */}
          {stepTab === 'finish' && (
            <div className="space-y-5">
              {/* Part A: Finish & Ready-to-Upload Package */}
              <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      04. Finish — Siap Upload ke Instagram Reels &amp; YouTube Shorts
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      Video Anda memiliki {segmentTimeline.entries.length} klip bersih ({formatSecClock(segmentTimeline.totalOutputDurationSec)}), {subtitleCues.length} baris caption, dan gaya {subtitleStyle}.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleExportComposedVideo()}
                    disabled={isExporting || !mainVideoUrl}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                  >
                    {isExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Film className="w-3.5 h-3.5" />}
                    {isExporting ? `Merekam ${exportProgress}%` : `Unduh Video Final (${exportQuality})`}
                  </button>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-zinc-800 p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                      <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                      Judul, Caption Postingan &amp; Hashtag
                    </span>
                    <button
                      type="button"
                      onClick={handleCopySocialPackage}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer"
                    >
                      {copiedSocial ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      {copiedSocial ? 'Tersalin' : 'Salin Semua'}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={socialPost.youtubeTitle}
                    onChange={(e) => setSocialPost((p) => ({ ...p, youtubeTitle: e.target.value }))}
                    placeholder="Judul YouTube Shorts"
                    className="w-full rounded border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-1.5 text-slate-900 dark:text-zinc-100"
                  />
                  <textarea
                    rows={2}
                    value={socialPost.instagramCaption}
                    onChange={(e) => setSocialPost((p) => ({ ...p, instagramCaption: e.target.value }))}
                    placeholder="Caption Instagram Reels"
                    className="w-full rounded border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-1.5 text-slate-900 dark:text-zinc-100"
                  />
                  <input
                    type="text"
                    value={socialPost.hashtags.join(' ')}
                    onChange={(e) =>
                      setSocialPost((p) => ({
                        ...p,
                        hashtags: e.target.value
                          .split(/\s+/)
                          .filter(Boolean)
                          .map((h) => (h.startsWith('#') ? h : `#${h}`)),
                      }))
                    }
                    className="w-full rounded border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-1 font-mono text-[11px] text-emerald-700 dark:text-emerald-400"
                  />
                </div>
              </section>

              {/* Part B: Generate Several Videos with Other Topics Using the Same Uploaded Video */}
              <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Buat Beberapa Video Topik Lain Menggunakan Video yang Anda Upload (Bantuan AI)
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Gunakan rekaman video yang sama menjadi 4 video dengan topik berbeda. Anda bisa memakai caption &amp; hook baru saja atau membuat suara dubbing AI (.wav) baru otomatis.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <label className="space-y-1 md:col-span-2">
                    <span className="text-slate-500 dark:text-zinc-400">
                      Topik Lain yang Ingin Dibuat (opsional — kosongkan agar AI memilihkan)
                    </span>
                    <input
                      type="text"
                      value={customTopicsInput}
                      onChange={(e) => setCustomTopicsInput(e.target.value)}
                      placeholder="cth: Tips pemula, Bahaya FOMO, Cara cek IPO, Analisa risiko Solvee"
                      className="w-full rounded-md border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-2 text-slate-900 dark:text-zinc-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500 dark:text-zinc-400">Suara Dubbing AI (TTS)</span>
                    <select
                      value={ttsVoice}
                      onChange={(e) =>
                        setTtsVoice(e.target.value as 'Charon' | 'Kore' | 'Puck' | 'Fenrir' | 'Zephyr')
                      }
                      className="w-full rounded-md border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-2 text-slate-900 dark:text-zinc-100"
                    >
                      <option value="Charon">Charon (Tegas · Pria)</option>
                      <option value="Puck">Puck (Santai · Pria)</option>
                      <option value="Fenrir">Fenrir (Berat · Pria)</option>
                      <option value="Kore">Kore (Jelas · Wanita)</option>
                      <option value="Zephyr">Zephyr (Cerah · Wanita)</option>
                    </select>
                  </label>
                </div>

                <label className="block space-y-1 text-xs">
                  <span className="text-slate-500 dark:text-zinc-400">Catatan Gaya Bicara</span>
                  <input
                    type="text"
                    value={creatorNotes}
                    onChange={(e) => setCreatorNotes(e.target.value)}
                    className="w-full rounded-md border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 px-3 py-1.5 text-slate-900 dark:text-zinc-100"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => void handleRepurposeTopics()}
                  disabled={isGeneratingAngles}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 hover:opacity-90 disabled:opacity-50 text-xs font-semibold cursor-pointer"
                >
                  {isGeneratingAngles ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  Buat 4 Video Topik Lain dari Video Ini (AI)
                </button>

                {angles.length > 0 && (
                  <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-zinc-800">
                    {angles.map((angle) => {
                      const isActive = angle.id === selectedAngleId;
                      const generatedAudio = angleAudioMap[angle.id];
                      const isBusyTts = generatingTtsAngleId === angle.id;
                      return (
                        <div
                          key={angle.id}
                          className={`rounded-lg border p-4 space-y-2.5 text-xs transition-colors ${
                            isActive
                              ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20'
                              : 'border-slate-200 dark:border-zinc-800'
                          }`}
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div className="font-semibold text-sm text-slate-900 dark:text-white">{angle.angleTitle}</div>
                            <span className="text-slate-500 dark:text-zinc-400">
                              {angle.promoFeature} · {angle.targetAudience}
                            </span>
                          </div>
                          <p className="text-slate-700 dark:text-zinc-300">
                            <strong>Hook 0–3d:</strong> {angle.hook0to3s}
                          </p>
                          <p className="text-slate-600 dark:text-zinc-400 leading-relaxed">{angle.script}</p>

                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleApplyTopicVariation(angle, generatedAudio)}
                              className="px-3 py-1.5 rounded-md bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-medium cursor-pointer"
                            >
                              {isActive ? 'Sedang Aktif di Pratinjau' : 'Pakai Caption & Overlay Topik Ini'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleGenerateTtsForAngle(angle)}
                              disabled={isBusyTts}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-medium cursor-pointer"
                            >
                              {isBusyTts ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Volume2 className="w-3.5 h-3.5" />}
                              {generatedAudio ? 'Regenerasi Dubbing AI' : 'Buat Dubbing Suara AI & Pakai'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onSendScriptToExplainer(angle.script)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 font-medium cursor-pointer"
                            >
                              Kirim ke Animasi
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
