import type {
  AttachedReferencePreset,
  ExplainerProject,
  ExplainerScene,
  GitHubRefAsset,
  SubtitleCue,
  TimedWord,
} from '../types/studio';

export const REFERENCE_VIDEO_PATH =
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4';

export const ATTACHED_INFLUENCER_REFERENCES: AttachedReferencePreset[] = [
  {
    id: 'ref-pejabat-opini',
    label: 'Ref #1 · Opini & Highlight Berita',
    shortTag: 'Editorial Italic + News Highlight',
    filePath:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    creatorName: 'Referensi Lampiran 1',
    summary:
      'Talking head tajam diselingi tangkapan berita berlatar blur, stabilo kuning di baris kunci, dan subtitle tebal-miring (putih + aksen kuning).',
    defaultSubtitleStyle: 'editorial-italic',
    defaultGithubAnim: 'news-highlighter',
    defaultHudBadge: 'Highlight Data #1',
    defaultHook: 'Banyak yang rugi bukan salah pasar, tapi salah hitung risiko.',
    defaultCta: 'Cek angka Entry, SL & TP di Solvee',
    cutIntervalSec: 2.3,
    sampleTranscript:
      'Sering kali orang baru masuk pasar langsung percaya rumor, padahal satu kesalahan ukuran posisi bikin modal habis sebelum sempat belajar. Coba cek dulu batas rugi maksimal dan rasio risikonya pakai pemindai Solvee sebelum eksekusi.',
  },
  {
    id: 'ref-gta6-fomo',
    label: 'Ref #2 · Hook FOMO & Angka Besar',
    shortTag: 'Highlighter Bold + Fast Jump Cut',
    filePath:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    creatorName: 'Referensi Lampiran 2',
    summary:
      'Pembuka cepat memancing rasa penasaran, jump-cut zoom tiap ±2 detik, teks besar kontras tinggi, dan intercut angka/grafik perbandingan.',
    defaultSubtitleStyle: 'highlighter-bold',
    defaultGithubAnim: 'kinetic-counter',
    defaultHudBadge: 'Radar Peluang · Live',
    defaultHook: 'Masih nunggu sinyal bagus, sementara yang lain udah pasang rencana?',
    defaultCta: 'Uji strategi tanpa modal asli di Solvee Testnet',
    cutIntervalSec: 2.0,
    sampleTranscript:
      'Banyak orang nunggu momen sempurna buat mulai, tapi pas market gerak cepat malah ikut FOMO di pucuk. Di Solvee kamu bisa uji strategi pakai Binance Testnet dengan saldo simulasi sebelum pakai dana beneran.',
  },
  {
    id: 'ref-ai-ads-hud',
    label: 'Ref #3 · Tutorial Step & HUD Badge',
    shortTag: 'HUD Spotlight + Dark Caption Box',
    filePath:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
    creatorName: 'Referensi Lampiran 3',
    summary:
      'Kartu status kaca gelap di kiri atas (Step #1 / Challenge #1), kotak subtitle hitam rounded kontras tinggi, dan alur langkah demi langkah.',
    defaultSubtitleStyle: 'hud-spotlight',
    defaultGithubAnim: 'hud-step-tracker',
    defaultHudBadge: 'Step #1 · Pemindai Solvee',
    defaultHook: 'Order di exchange itu gampang, yang susah nentuin strategi risikonya.',
    defaultCta: 'Mulai pemindaian terstruktur di Solvee',
    cutIntervalSec: 2.6,
    sampleTranscript:
      'Eksekusi beli atau jual sekarang cuma butuh satu klik, yang susah itu nyaring aset yang sehat dan ngitung stop loss. Langkah pertama, buka pemindai Solvee, kunci batas risiko per trade, baru jalankan otomasi dengan tenang.',
  },
];

export function formatSecClock(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatVttTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function cleanFillerWordsFromText(text: string): string {
  const cleaned = text
    .replace(/\b(e+h+|u+m+h*|e+m+h*|h+m+m+|a+n+u+|e+u+n+g+|y+a+a+h*|k+a+n+y+a+)\b[,.!?]*/gi, ' ')
    .replace(/\b(\w+)\s+\1\b/gi, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned;
}

function pickHighlightWordFromPhrase(phrase: string): string | undefined {
  const words = phrase.split(/\s+/).filter(Boolean);
  if (words.length === 0) return undefined;
  const stopwords = new Set([
    'yang', 'dan', 'di', 'ke', 'dari', 'itu', 'ini', 'untuk', 'buat', 'pada',
    'adalah', 'atau', 'kalau', 'bila', 'sama', 'dengan', 'kita', 'kamu', 'aku',
    'saya', 'mereka', 'sudah', 'udah', 'lagi', 'bisa', 'ada', 'jadi', 'aja',
  ]);
  const candidates = words
    .map((w) => ({ raw: w, clean: w.replace(/[^a-zA-Z0-9%-]/g, '') }))
    .filter((x) => x.clean.length >= 4 && !stopwords.has(x.clean.toLowerCase()));
  if (candidates.length > 0) {
    candidates.sort((a, b) => b.clean.length - a.clean.length);
    return candidates[0].raw;
  }
  return words[words.length - 1];
}

export function buildCuesFromTranscript(
  transcript: string,
  totalDurationSec: number,
  wordsPerCue = 4,
  removeFillers = true,
): SubtitleCue[] {
  const source = removeFillers ? cleanFillerWordsFromText(transcript) : transcript.replace(/\s+/g, ' ').trim();
  if (!source) return [];
  const safeDur = Math.max(2, totalDurationSec || 12);
  const wordTimings = computeWordTimingsFromText(source, safeDur);
  const cues: SubtitleCue[] = [];
  const step = Math.max(2, Math.min(6, wordsPerCue));
  let bucket: TimedWord[] = [];
  for (let i = 0; i < wordTimings.length; i += 1) {
    bucket.push(wordTimings[i]);
    const last = wordTimings[i];
    const isSentenceStop = /[.!?]$/.test(last.word);
    if (bucket.length >= step || (isSentenceStop && bucket.length >= 2) || i === wordTimings.length - 1) {
      const phrase = bucket.map((b) => b.word).join(' ');
      const startSec = bucket[0].startSec;
      const endSec = Math.max(startSec + 0.45, last.endSec);
      cues.push({
        id: `cue-${cues.length + 1}`,
        startSec: Math.round(startSec * 100) / 100,
        endSec: Math.round(endSec * 100) / 100,
        text: phrase,
        highlightWord: pickHighlightWordFromPhrase(phrase),
      });
      bucket = [];
    }
  }
  return cues;
}

export function buildSrtFromCues(cues: SubtitleCue[]): string {
  if (!cues.length) return '';
  return cues
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatSrtTime(cue.startSec)} --> ${formatSrtTime(Math.max(cue.startSec + 0.35, cue.endSec))}\n${cue.text}`,
    )
    .join('\n\n');
}

export function buildVttFromCues(cues: SubtitleCue[]): string {
  if (!cues.length) return '';
  const body = cues
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatVttTime(cue.startSec)} --> ${formatVttTime(Math.max(cue.startSec + 0.35, cue.endSec))}\n${cue.text}`,
    )
    .join('\n\n');
  return `WEBVTT\n\n${body}`;
}

function parseTimestampToken(raw: string): number | null {
  const clean = raw.trim().replace(',', '.');
  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n))) return null;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 1) return parts[0];
  return null;
}

export function parseSrtOrTranscriptToCues(raw: string, fallbackDurationSec: number): SubtitleCue[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  // Detect SRT/VTT timecodes (`00:00:01,200 --> 00:00:03,400`)
  const blocks = trimmed.replace(/^WEBVTT\s*/i, '').split(/\r?\n\s*\r?\n/);
  const parsed: SubtitleCue[] = [];
  for (const block of blocks) {
    const lines = block
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const arrowIdx = lines.findIndex((l) => l.includes('-->'));
    if (arrowIdx !== -1) {
      const [startStr, endStr] = lines[arrowIdx].split('-->').map((s) => s.trim().split(/\s+/)[0]);
      const s = parseTimestampToken(startStr);
      const e = parseTimestampToken(endStr);
      const text = lines
        .slice(arrowIdx + 1)
        .join(' ')
        .replace(/<[^>]+>/g, '')
        .trim();
      if (s !== null && e !== null && text) {
        parsed.push({
          id: `cue-${parsed.length + 1}`,
          startSec: Math.round(s * 100) / 100,
          endSec: Math.round(Math.max(s + 0.4, e) * 100) / 100,
          text,
          highlightWord: pickHighlightWordFromPhrase(text),
        });
      }
    }
  }
  if (parsed.length > 0) return parsed;
  return buildCuesFromTranscript(trimmed, fallbackDurationSec, 4, true);
}

export function encodeAudioSegmentsTo16kWavBase64(
  audioBuffer: AudioBuffer,
  segments: Array<{ startSec: number; endSec: number }>,
  maxTotalSec = 155,
): { base64: string; durationSec: number } | null {
  const sampleRate = audioBuffer.sampleRate;
  const targetRate = 16000;
  const numChannels = audioBuffer.numberOfChannels;
  if (numChannels === 0 || segments.length === 0) return null;

  const ranges: Array<{ startSample: number; endSample: number }> = [];
  let totalTargetSamples = 0;
  const maxTargetSamples = Math.floor(maxTotalSec * targetRate);

  for (const seg of segments) {
    if (totalTargetSamples >= maxTargetSamples) break;
    const s = Math.max(0, Math.floor(seg.startSec * sampleRate));
    const e = Math.min(audioBuffer.length, Math.floor(seg.endSec * sampleRate));
    if (e <= s + sampleRate * 0.2) continue;
    const segOutSamples = Math.floor(((e - s) / sampleRate) * targetRate);
    const allowedOut = Math.min(segOutSamples, maxTargetSamples - totalTargetSamples);
    const trimmedEnd = s + Math.floor((allowedOut / targetRate) * sampleRate);
    ranges.push({ startSample: s, endSample: trimmedEnd });
    totalTargetSamples += allowedOut;
  }

  if (totalTargetSamples < targetRate * 0.5) return null;

  const ch0 = audioBuffer.getChannelData(0);
  const ch1 = numChannels > 1 ? audioBuffer.getChannelData(1) : null;
  const pcm = new Int16Array(totalTargetSamples);
  let outIdx = 0;
  const ratio = sampleRate / targetRate;

  for (const r of ranges) {
    const srcLen = r.endSample - r.startSample;
    const outCount = Math.floor(srcLen / ratio);
    for (let i = 0; i < outCount && outIdx < totalTargetSamples; i += 1) {
      const pos = r.startSample + i * ratio;
      const idx0 = Math.floor(pos);
      const idx1 = Math.min(audioBuffer.length - 1, idx0 + 1);
      const frac = pos - idx0;
      const v0 = ch1 ? (ch0[idx0] + ch1[idx0]) * 0.5 : ch0[idx0];
      const v1 = ch1 ? (ch0[idx1] + ch1[idx1]) * 0.5 : ch0[idx1];
      const sample = v0 + (v1 - v0) * frac;
      const clamped = Math.max(-1, Math.min(1, sample));
      pcm[outIdx] = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
      outIdx += 1;
    }
  }

  const dataByteLen = outIdx * 2;
  const wavBuffer = new ArrayBuffer(44 + dataByteLen);
  const view = new DataView(wavBuffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLen, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataByteLen, true);

  const pcmBytes = new Uint8Array(pcm.buffer, 0, dataByteLen);
  new Uint8Array(wavBuffer, 44).set(pcmBytes);

  const bytes = new Uint8Array(wavBuffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return {
    base64: `data:audio/wav;base64,${btoa(binary)}`,
    durationSec: Math.round((outIdx / targetRate) * 10) / 10,
  };
}

export function generateDynamicSpeechWaveform(bars = 120): number[] {
  const result: number[] = [];
  for (let i = 0; i < bars; i++) {
    const phrasePos = (i % 22) / 22;
    const isPause = (i % 22) < 3;
    if (isPause) {
      result.push(0.08 + ((i * 17) % 7) * 0.01);
    } else {
      const envelope = Math.sin(phrasePos * Math.PI);
      const voiceOsc = 0.5 + 0.35 * Math.sin(i * 0.85) + 0.15 * Math.cos(i * 1.6);
      result.push(Math.max(0.12, Math.min(0.96, Math.round((envelope * voiceOsc + 0.15) * 100) / 100)));
    }
  }
  return result;
}

export function computeWaveformPeaks(audioBuffer: AudioBuffer, bars = 180): number[] {
  const safeBars = Math.max(24, Math.min(400, bars));
  const ch0 = audioBuffer.getChannelData(0);
  const totalSamples = ch0.length;
  if (!totalSamples) return generateDynamicSpeechWaveform(safeBars);
  const blockSize = Math.max(1, Math.floor(totalSamples / safeBars));
  const rawPeaks: number[] = [];
  let maxPeak = 0.01;
  for (let b = 0; b < safeBars; b += 1) {
    const start = b * blockSize;
    const end = Math.min(totalSamples, start + blockSize);
    const step = Math.max(1, Math.floor((end - start) / 48));
    let peak = 0;
    for (let i = start; i < end; i += step) {
      const amp = Math.abs(ch0[i]);
      if (amp > peak) peak = amp;
    }
    rawPeaks.push(peak);
    if (peak > maxPeak) maxPeak = peak;
  }
  return rawPeaks.map((p) => Math.max(0.06, Math.min(1, Math.round((p / maxPeak) * 100) / 100)));
}

export const HIGHLIGHT_SWATCHES = [
  '#bae6fd',
  '#fef08a',
  '#bbf7d0',
  '#fecdd3',
  '#fed7aa',
  '#e9d5ff',
];

export const KARAOKE_FILL_CYCLE = ['#fef08a', '#fbcfe8', '#bbf7d0', '#bfdbfe', '#fed7aa'];

export function computeWordTimingsFromText(text: string, durationSec: number): TimedWord[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const words = cleaned.split(' ').filter(Boolean);
  const safeDur = Math.max(1.2, durationSec > 0 ? durationSec : words.length * 0.42);
  const weights = words.map((w) => {
    const coreLen = w.replace(/[^a-zA-Z0-9]/g, '').length;
    let weight = Math.max(1, coreLen * 0.22 + 0.55);
    if (/[.!?]$/.test(w)) weight += 0.95;
    else if (/[,;:—]$/.test(w)) weight += 0.45;
    return weight;
  });
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  let cursor = 0;
  return words.map((word, idx) => {
    const span = (weights[idx] / total) * safeDur;
    const startSec = Math.round(cursor * 100) / 100;
    cursor += span;
    const endSec = Math.round(cursor * 100) / 100;
    return { word, startSec, endSec };
  });
}

export function recalcSceneTimings(scenes: ExplainerScene[]): {
  scenes: ExplainerScene[];
  totalDurationSec: number;
  fullNarration: string;
  wordTimings: TimedWord[];
} {
  let cursor = 0;
  const timedWords: TimedWord[] = [];
  const nextScenes = scenes.map((s) => {
    const dur = Math.max(1.8, Number(s.durationSec) || 4);
    const startSec = Math.round(cursor * 100) / 100;
    const endSec = Math.round((cursor + dur) * 100) / 100;
    const localWords = computeWordTimingsFromText(s.narration || s.headline, dur);
    localWords.forEach((w) => {
      timedWords.push({
        word: w.word,
        startSec: Math.round((startSec + w.startSec) * 100) / 100,
        endSec: Math.round((startSec + w.endSec) * 100) / 100,
      });
    });
    cursor = endSec;
    return { ...s, startSec, endSec, durationSec: Math.round(dur * 100) / 100 };
  });
  return {
    scenes: nextScenes,
    totalDurationSec: Math.round(cursor * 100) / 100,
    fullNarration: nextScenes.map((s) => s.narration).join(' '),
    wordTimings: timedWords,
  };
}

export function formatSrtTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function buildSrtFromWords(words: TimedWord[], wordsPerCue = 5): string {
  if (!words.length) return '';
  const blocks: string[] = [];
  let cueIndex = 1;
  for (let i = 0; i < words.length; i += wordsPerCue) {
    const slice = words.slice(i, i + wordsPerCue);
    const start = slice[0].startSec;
    const end = Math.max(start + 0.4, slice[slice.length - 1].endSec);
    blocks.push(`${cueIndex}\n${formatSrtTime(start)} --> ${formatSrtTime(end)}\n${slice.map((w) => w.word).join(' ')}`);
    cueIndex += 1;
  }
  return blocks.join('\n\n');
}

const BULLSCOPE_SCENES_RAW: ExplainerScene[] = [
  {
    id: 'bs-1',
    chapter: '01 · PARADOKS',
    kicker: 'PARADOKS',
    headline: 'Banyak trader rugi bukan karena salah arah.',
    highlightWord: 'salah arah.',
    highlightColor: '#fecdd3',
    themeMood: 'blush',
    durationSec: 4.5,
    startSec: 0,
    endSec: 4.5,
    narration: 'Banyak trader pemula rugi bukan karena tebakan arahnya selalu salah.',
    iconLeft: 'trading-candlestick',
    iconLeftLabel: 'SETUP · VALID',
    iconRight: 'none',
    iconRightLabel: '',
    connectorLabel: '',
    sticker: 'confused',
    cardTitle: 'trade-audit.log',
    cardBadge: 'FAKTA',
    cardBadgeTone: 'amber',
    cardRows: [
      { key: 'Analisa arah pasar', value: 'benar', tone: 'emerald' },
      { key: 'Ukuran risiko / posisi', value: 'terlalu besar', tone: 'rose' },
    ],
  },
  {
    id: 'bs-2',
    chapter: '02 · ASUMSI',
    kicker: 'ASUMSI',
    headline: 'Modal kecil sering dipakai tanpa hitung.',
    highlightWord: 'tanpa hitung.',
    highlightColor: '#fef08a',
    themeMood: 'cream',
    durationSec: 4.6,
    startSec: 4.5,
    endSec: 9.1,
    narration: 'Modal lima puluh ribu sering langsung masuk tanpa menghitung batas rugi dan biaya.',
    iconLeft: 'shield-vault',
    iconLeftLabel: 'MODAL Rp50RB',
    iconRight: 'brass-key',
    iconRightLabel: 'BATAS SL',
    connectorLabel: 'sering lupa diukur',
    sticker: 'thinking',
    cardTitle: 'asumsi-pemula.state',
    cardBadge: 'ASUMSI',
    cardBadgeTone: 'amber',
    cardRows: [
      { key: 'hitung_stop_loss', value: 'false', tone: 'rose' },
      { key: 'cek_min_order_exchange', value: 'belum', tone: 'amber' },
    ],
  },
  {
    id: 'bs-3',
    chapter: '03 · REALITA',
    kicker: 'DATA',
    headline: 'Aset yang naik cepat rawan bikin FOMO.',
    highlightWord: 'bikin FOMO.',
    highlightColor: '#fed7aa',
    themeMood: 'amber',
    durationSec: 4.8,
    startSec: 9.1,
    endSec: 13.9,
    narration: 'Saat harga melonjak di media sosial, volume mengejar pucuk terus naik tanpa rencana keluar.',
    iconLeft: 'bar-growth',
    iconLeftLabel: 'LONJAKAN',
    iconRight: 'none',
    iconRightLabel: '',
    connectorLabel: '',
    sticker: 'stressed',
    showCounter: true,
    counterLabel: 'ORDER/M',
    counterFrom: 180,
    counterTo: 4250,
    cardTitle: 'alert-fomo.stream',
    cardBadge: 'RAWAN',
    cardBadgeTone: 'rose',
    cardRows: [
      { key: 'aktivitas mengejar pucuk', value: 'tinggi (!)', tone: 'rose' },
    ],
  },
  {
    id: 'bs-4',
    chapter: '04 · SOLUSI',
    kicker: 'PEMINDAI',
    headline: 'Saring 10 aset dengan data rapi.',
    highlightWord: 'data rapi.',
    highlightColor: '#bae6fd',
    themeMood: 'sky',
    durationSec: 4.6,
    startSec: 13.9,
    endSec: 18.5,
    narration: 'Di Solvee, pemindai menyusun kandidat kripto, saham, dan forex lengkap dengan angka Entry, SL, dan TP.',
    iconLeft: 'laptop-ui',
    iconLeftLabel: 'SOLVEE',
    iconRight: 'trading-candlestick',
    iconRightLabel: 'ENTRY · SL · TP',
    connectorLabel: 'saring otomatis',
    sticker: 'inspect',
    cardTitle: 'solvee-scan.json',
    cardBadge: 'LIVE',
    cardBadgeTone: 'emerald',
    cardRows: [
      { key: 'Kripto, IDX, US, Forex', value: 'tersaring', tone: 'emerald' },
      { key: 'Rasio risiko-imbalan', value: 'terhitung', tone: 'sky' },
    ],
  },
  {
    id: 'bs-5',
    chapter: '05 · UJI COBA',
    kicker: 'TESTNET',
    headline: 'Uji bot Binance pakai saldo simulasi.',
    highlightWord: 'saldo simulasi.',
    highlightColor: '#bbf7d0',
    themeMood: 'mint',
    durationSec: 4.8,
    startSec: 18.5,
    endSec: 23.3,
    narration: 'Kamu bisa menautkan API Binance Testnet dan memantau radar spread atau funding sebelum memakai dana asli.',
    iconLeft: 'bot-radar',
    iconLeftLabel: 'RADAR SPREAD',
    iconRight: 'server-lock',
    iconRightLabel: 'TESTNET',
    connectorLabel: 'tanpa withdraw',
    sticker: 'thumbs-up',
    cardTitle: 'binance-guard.check',
    cardBadge: 'AMAN',
    cardBadgeTone: 'emerald',
    cardRows: [
      { key: 'izin_withdraw', value: 'nonaktif', tone: 'emerald' },
      { key: 'batas_rugi_otomatis', value: 'aktif', tone: 'emerald' },
    ],
  },
  {
    id: 'bs-6',
    chapter: '06 · CHECKLIST',
    kicker: 'CHECKLIST',
    headline: 'Coba gratis Solvee sebelum entry.',
    highlightWord: 'sebelum entry.',
    highlightColor: '#bbf7d0',
    themeMood: 'cream',
    durationSec: 4.8,
    startSec: 23.3,
    endSec: 28.1,
    narration: 'Ukur dulu risikonya, cek radar IPO, baru ambil keputusan. Buka Solvee sekarang dan uji dengan disiplin.',
    iconLeft: 'checklist-board',
    iconLeftLabel: 'DISIPLIN',
    iconRight: 'rocket-ipo',
    iconRightLabel: 'IPO RADAR',
    connectorLabel: 'siap uji',
    sticker: 'cta',
    cardTitle: 'pre-trade.check',
    cardBadge: 'READY',
    cardBadgeTone: 'emerald',
    cardRows: [
      { key: 'Pindai peluang & hitung SL', value: 'OK', tone: 'emerald' },
      { key: 'Sadar risiko pasar', value: 'OK', tone: 'emerald' },
      { key: 'Tulis "MULAI" di komentar', value: 'CTA', tone: 'sky' },
    ],
  },
];

export function createBullScopePromoProject(): ExplainerProject {
  const calc = recalcSceneTimings(BULLSCOPE_SCENES_RAW);
  return {
    id: 'preset-solvee-promo',
    title: 'Modal Rp50rb Bukan untuk FOMO',
    handle: '@solvee.id',
    fontPreset: 'jakarta',
    showGrid: true,
    showProgressBar: false,
    showKaraokePill: true,
    engine: 'Template Editorial Solvee',
    ...calc,
  };
}

export const GITHUB_REFERENCE_ASSETS: GitHubRefAsset[] = [
  {
    id: 'gh-lemo-opuscar',
    name: 'Lemo-Opuscar',
    repo: 'lemomo-ai/lemo-opuscar',
    url: 'https://github.com/lemomo-ai/lemo-opuscar',
    category: 'animation',
    license: 'MIT',
    usedInStudio: 'Katalog 75 gaya film programatik (Swiss Motion, ASCII CRT, Chalkboard, Risograph, Blueprint, Ukiyo-e, Pixel RPG, dll.), aturan penyutradaraan DIRECTOR.md, Contact Sheet, dan Web Audio foley.',
    summary: 'Pustaka 99 gaya film berbasis kode (HTML5 Canvas/WebGL + TTS/foley) yang merender video kreatif tanpa model video cloud.',
    snippet: `// Director rule (DIRECTOR.md): hook 3 detik, variasi kamera, transisi native, Contact Sheet\nrenderOpuscarContactSheet(project);`,
  },
  {
    id: 'gh-claude-anim-skills',
    name: 'Claude Animation Skills',
    repo: 'artemnovitckii/claude-animation-skills',
    url: 'https://github.com/artemnovitckii/claude-animation-skills',
    category: 'animation',
    license: 'MIT',
    usedInStudio: 'Mesin exploded-3d (/breakdown), peta rute (/map-route), grafik angka (/graph), What-If 3D, stick-figure reel, dan low-poly world.',
    summary: 'Koleksi skill animasi vertikal untuk Reels/Shorts: teardown layer 3D, rute peta A-ke-B, grafik angka naik, dan stick-figure explainer.',
    snippet: `// /breakdown: exploded floating plates + leader lines on dark studio backdrop`,
  },
  {
    id: 'gh-deenukhan-styles',
    name: 'Animation Styles (39 Kode Murni)',
    repo: 'deenukhan/animation-styles',
    url: 'https://github.com/deenukhan/animation-styles',
    category: 'animation',
    license: 'MIT',
    usedInStudio: 'Mesin notebook-doodle (spiral lined paper & margin merah), Pencil Sketch, Cel Line Boil, dan Urban Sketch & Wash.',
    summary: '39 gaya animasi berbasis kode murni (Canvas/SVG + Remotion) yang dapat bertukar gaya pada cerita yang sama secara konsisten.',
    snippet: `// Switch style without changing story: ds-notepad-doodle -> ds-cel-line-boil`,
  },
  {
    id: 'gh-jxngrx-animate',
    name: 'Animate Skills (7 Drawing Kits)',
    repo: 'jxngrx/animate-skills',
    url: 'https://github.com/jxngrx/animate-skills',
    category: 'animation',
    license: 'MIT',
    usedInStudio: 'Mesin crosshatch-ink, Cut Paper Kit, Math Proof Board, dan Field Sketchbook Kit.',
    summary: 'Arsitektur video HTML Canvas deterministik di mana grammar cerita tetap konstan dan setiap style menyediakan drawing kit tersendiri.',
    snippet: `// Deterministic drawing kit: as-crosshatch-ink, as-cut-paper, as-math-board`,
  },
  {
    id: 'gh-madhav-anim',
    name: 'Creator World Animation Skills',
    repo: 'madhavsomani/animation-skills',
    url: 'https://github.com/madhavsomani/animation-skills',
    category: 'animation',
    license: 'MIT',
    usedInStudio: 'Mesin infinite-canvas (grid gelap + anotasi merah), retro-space-poster (striped sun & hills), Declassified Dossier, Glass Bubble 3D, Luminous Cosmos, dan Pixel Arcade.',
    summary: 'Template reel edukasi kreator modern dengan aturan Decode Explainer: satu ide besar per layar, gliding canvas, dan stempel verdict.',
    snippet: `// canvas-explainer: dark dotted grid + red callout brackets + one idea per screen`,
  },
  {
    id: 'gh-charlie-mg',
    name: 'Motion Graphics Skills',
    repo: 'charlie947/motion-graphics-skills',
    url: 'https://github.com/charlie947/motion-graphics-skills',
    category: 'animation',
    license: 'MIT',
    usedInStudio: 'Mesin glass-launch (frosted liquid glass), Apple-Grade Launch Film, Locked-Data Chart Film, Milestone Reveal, serta aturan larangan efek AI murahan.',
    summary: 'Standar launch film premium: deterministic seek, panel kaca buram, whitespace lega, angka faktual terkunci, dan zero cheap glow/bounce.',
    snippet: `// Never list: cheap outer glow, bounce effect, gradient text, fake stats`,
  },
  {
    id: 'gh-wmzspace-motion',
    name: 'Claude Motion Skills',
    repo: 'wmzspace/claude-motion-skills',
    url: 'https://github.com/wmzspace/claude-motion-skills',
    category: 'animation',
    license: 'MIT',
    usedInStudio: 'Mesin kinetic-cut (tepi chromatic RGB + beat bar equalizer), Step-by-Step Explainer HTML, dan Editorial Motion Deck.',
    summary: 'Pustaka skill untuk video kinetic-cut bertempo cepat, explainer langkah interaktif HTML, dan presentasi animasi native.',
    snippet: `// kinetic-cut-video: crisp beat bar + subtle chromatic edge offset`,
  },
  {
    id: 'gh-remotion',
    name: 'Remotion',
    repo: 'remotion-dev/remotion',
    url: 'https://github.com/remotion-dev/remotion',
    category: 'animation',
    license: 'Remotion License',
    usedInStudio: 'Struktur timeline berbasis frame & komposisi 9:16 (1080×1920).',
    summary: 'Framework video programatik berbasis React untuk rendering scene, animasi spring, dan ekspor MP4/WebM.',
    snippet: `// Pola timing berbasis detik/frame di Studio ini:\nconst progress = Math.min(1, Math.max(0, (currentSec - scene.startSec) / scene.durationSec));`,
  },
  {
    id: 'gh-remotion-templates',
    name: 'Remotion Templates',
    repo: 'reactvideoeditor/remotion-templates',
    url: 'https://github.com/reactvideoeditor/remotion-templates',
    category: 'animation',
    license: 'MIT',
    usedInStudio: 'Counter angka berjalan, grafik batang isometrik, dan reveal bertahap.',
    summary: 'Kumpulan template animasi React terbuka: grafik batang/garis, counter statistik, progress ring, dan transisi slide.',
    snippet: `const eased = 1 - Math.pow(1 - t, 3);\nconst value = Math.round(from + (to - from) * eased);`,
  },
  {
    id: 'gh-motion-canvas',
    name: 'Motion Canvas',
    repo: 'motion-canvas/motion-canvas',
    url: 'https://github.com/motion-canvas/motion-canvas',
    category: 'animation',
    license: 'MIT',
    usedInStudio: 'Mesin render HTML5 Canvas 2D + kurva penghubung animasi.',
    summary: 'Framework explainer video berbasis TypeScript & HTML5 Canvas untuk diagram teknis yang sinkron penuh dengan voiceover.',
    snippet: `ctx.setLineDash([8, 8]);\nctx.lineDashOffset = -currentSec * 36;`,
  },
  {
    id: 'gh-motion',
    name: 'Motion (Framer Motion)',
    repo: 'motiondivision/motion',
    url: 'https://github.com/motiondivision/motion',
    category: 'animation',
    license: 'MIT',
    usedInStudio: 'Transisi antarmuka, hover tombol, dan micro-interaction panel.',
    summary: 'Library animasi fisika spring & compositor-only yang ringan untuk React dan antarmuka studio.',
    snippet: `transition={{ type: 'spring', stiffness: 320, damping: 28 }}`,
  },
  {
    id: 'gh-captions-themes',
    name: 'Remotion Captions Themes',
    repo: 'vshukla7/remotion-captions-themes',
    url: 'https://github.com/vshukla7/remotion-captions-themes',
    category: 'captions',
    license: 'MIT',
    usedInStudio: 'Skema subtitle karaoke kata-per-kata dengan highlight pastel.',
    summary: 'Library tema subtitle dinamis (pop, karaoke, pill) yang membaca array timestamp kata hasil STT.',
    snippet: `{ "word": "server.", "startSec": 1.62, "endSec": 2.15 }`,
  },
  {
    id: 'gh-captions-kit',
    name: 'Remotion Captions Kit',
    repo: 'Fats403/remotion-captions-kit',
    url: 'https://github.com/Fats403/remotion-captions-kit',
    category: 'captions',
    license: 'MIT',
    usedInStudio: 'Format ekspor SRT & paginasi caption vertikal agar tidak terpotong.',
    summary: 'Toolkit subtitle Reels/TikTok/Shorts bergaya pill kontras dengan wrapping teks otomatis untuk layar vertikal.',
    snippet: `00:00:00,000 --> 00:00:02,100\nBanyak trader rugi bukan karena`,
  },
  {
    id: 'gh-isometric',
    name: 'Isometric SVG Kits',
    repo: 'Drakaniia/isometric',
    url: 'https://github.com/Drakaniia/isometric',
    category: 'isometric',
    license: 'MIT',
    usedInStudio: 'Referensi proporsi rak server, laptop, kunci, grafik batang, dan node.',
    summary: 'Kumpulan model isometrik 2.5D ringan (server rack, laptop, database, diagram jaringan) untuk komponen React & SVG.',
    snippet: `// Proyeksi isometrik 30°:\nconst iso = (x: number, y: number) => [cx + (x - y) * 0.866, cy + (x + y) * 0.5];`,
  },
  {
    id: 'gh-iso-compiler',
    name: 'Isometric Compiler UI',
    repo: 'accionlabs/isometric-compiler-ui',
    url: 'https://github.com/accionlabs/isometric-compiler-ui',
    category: 'isometric',
    license: 'MIT',
    usedInStudio: 'Pola menyusun diagram alur dua-objek kiri/kanan + garis putus.',
    summary: 'Editor SVG terbuka untuk merangkai arsitektur sistem dan ilustrasi teknis isometrik secara modular.',
    snippet: `iconLeft: "server-lock"  --->  iconRight: "laptop-ui"`,
  },
  {
    id: 'gh-plus-jakarta',
    name: 'Plus Jakarta Sans',
    repo: 'tokotype/PlusJakartaSans',
    url: 'https://github.com/tokotype/PlusJakartaSans',
    category: 'fonts',
    license: 'SIL OFL 1.1',
    usedInStudio: 'Font utama headline explainer (karya foundry Indonesia, Tokotype).',
    summary: 'Neo-grotesque geometris modern dengan keterbacaan sangat tajam untuk judul video edukasi Bahasa Indonesia.',
    snippet: `font-family: "Plus Jakarta Sans", sans-serif; font-weight: 700;`,
  },
  {
    id: 'gh-bricolage',
    name: 'Bricolage Grotesque',
    repo: 'ateliertriay/bricolage',
    url: 'https://github.com/ateliertriay/bricolage',
    category: 'fonts',
    license: 'SIL OFL 1.1',
    usedInStudio: 'Preset tipografi alternatif berkarakter editorial ekspresif.',
    summary: 'Display grotesque dengan ink-trap tajam untuk judul punchy bergaya majalah & poster digital.',
    snippet: `font-family: "Bricolage Grotesque", sans-serif; letter-spacing: -0.03em;`,
  },
  {
    id: 'gh-jetbrains-mono',
    name: 'JetBrains Mono',
    repo: 'JetBrains/JetBrainsMono',
    url: 'https://github.com/JetBrains/JetBrainsMono',
    category: 'fonts',
    license: 'Apache 2.0',
    usedInStudio: 'Font kartu log/audit macOS, status angka, dan timestamp SRT.',
    summary: 'Monospace dengan x-height tinggi dan angka tabular agar baris audit/log terbaca rapi di layar ponsel.',
    snippet: `font-family: "JetBrains Mono", monospace; font-variant-numeric: tabular-nums;`,
  },
  {
    id: 'gh-remotion-captions',
    name: '@remotion/captions',
    repo: 'remotion-dev/remotion/tree/main/packages/captions',
    url: 'https://github.com/remotion-dev/remotion',
    category: 'audio',
    license: 'Remotion License',
    usedInStudio: 'Konversi hasil transkripsi STT per detik ke struktur cue subtitle.',
    summary: 'Utilitas parsing transkrip ucapan (Whisper / Gemini Transcribe / SRT) menjadi token waktu per kata.',
    snippet: `buildSrtFromWords(wordTimings, 5) // 5 kata per segmen SRT`,
  },
];

export function encodeFullAudioBufferToWav(audioBuffer: AudioBuffer): Blob {
  const sampleRate = audioBuffer.sampleRate;
  const numChannels = audioBuffer.numberOfChannels;
  const length = audioBuffer.length;
  const pcm = new Int16Array(length * numChannels);

  for (let c = 0; c < numChannels; c++) {
    const channelData = audioBuffer.getChannelData(c);
    for (let i = 0; i < length; i++) {
      const sample = Math.max(-1, Math.min(1, channelData[i]));
      pcm[i * numChannels + c] = sample < 0 ? Math.round(sample * 32768) : Math.round(sample * 32767);
    }
  }

  const dataByteLen = pcm.length * 2;
  const wavBuffer = new ArrayBuffer(44 + dataByteLen);
  const view = new DataView(wavBuffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLen, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataByteLen, true);

  new Uint8Array(wavBuffer, 44).set(new Uint8Array(pcm.buffer));
  return new Blob([wavBuffer], { type: 'audio/wav' });
}

