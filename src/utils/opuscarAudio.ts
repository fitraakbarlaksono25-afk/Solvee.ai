import type { OpuscarBgmPreset, OpuscarScene, OpuscarStyleDef } from '../types/opuscar';

function createNoiseBuffer(ctx: BaseAudioContext, seconds = 0.25): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buf;
}

export function resolveBgmPreset(
  preset: OpuscarBgmPreset,
  soundProfile: OpuscarStyleDef['soundProfile'],
): Exclude<OpuscarBgmPreset, 'auto'> {
  if (preset !== 'auto') return preset;
  switch (soundProfile) {
    case 'retro-chip':
      return 'retro-chiptune';
    case 'pentatonic':
      return 'zen-koto';
    case 'analog-crt':
      return 'synthwave-drive';
    case 'minimal-tick':
      return 'tension-pulse';
    default:
      return 'lo-fi-editorial';
  }
}

export function triggerOpuscarSfx(
  ctx: BaseAudioContext,
  dest: AudioNode,
  cue: OpuscarScene['sfxCue'],
  soundProfile: OpuscarStyleDef['soundProfile'],
  volume = 0.4,
  atTime?: number,
) {
  if (cue === 'none' || volume <= 0.01) return;
  const now = atTime ?? ctx.currentTime;
  const gainScale = Math.max(0.05, Math.min(1, volume)) * 0.26;

  try {
    if (cue === 'whoosh' || cue === 'stamp' || soundProfile === 'chalk') {
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, cue === 'stamp' ? 0.14 : 0.24);
      const filter = ctx.createBiquadFilter();
      filter.type = cue === 'stamp' ? 'lowpass' : 'bandpass';
      filter.frequency.setValueAtTime(
        soundProfile === 'chalk' ? 1800 : cue === 'stamp' ? 220 : 620,
        now,
      );
      if (cue === 'whoosh') {
        filter.frequency.exponentialRampToValueAtTime(1600, now + 0.18);
      }
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(gainScale * (cue === 'stamp' ? 1.4 : 0.8), now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + (cue === 'stamp' ? 0.12 : 0.22));
      noise.connect(filter);
      filter.connect(g);
      g.connect(dest);
      noise.start(now);
      noise.stop(now + 0.26);
    }

    if (cue === 'tick' || cue === 'beep' || cue === 'chime') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      if (soundProfile === 'retro-chip' || cue === 'beep') {
        osc.type = soundProfile === 'retro-chip' ? 'square' : 'sine';
        osc.frequency.setValueAtTime(soundProfile === 'retro-chip' ? 520 : 880, now);
        osc.frequency.exponentialRampToValueAtTime(soundProfile === 'retro-chip' ? 780 : 660, now + 0.08);
      } else if (soundProfile === 'pentatonic' || cue === 'chime') {
        const notes = [392.0, 440.0, 523.25, 659.25];
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(notes[Math.floor(Math.random() * notes.length)], now);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(soundProfile === 'minimal-tick' ? 980 : 640, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.05);
      }

      const dur = cue === 'chime' ? 0.45 : cue === 'beep' ? 0.11 : 0.07;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(gainScale * (soundProfile === 'retro-chip' ? 0.35 : 0.65), now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
  } catch {
    // Audio scheduling best-effort
  }
}

export function scheduleOpuscarFoleyTrack(
  ctx: BaseAudioContext,
  dest: AudioNode,
  scenes: OpuscarScene[],
  soundProfile: OpuscarStyleDef['soundProfile'],
  volume: number,
  baseTime: number,
) {
  scenes.forEach((s) => {
    triggerOpuscarSfx(ctx, dest, s.sfxCue, soundProfile, volume, baseTime + s.startSec + 0.04);
  });
}

// ---------------------------------------------------------------------------
// Procedural Background Music (BGM) Synthesizer for Live Playback & MP4 Export
// ---------------------------------------------------------------------------
function playBgmNote(
  ctx: BaseAudioContext,
  dest: AudioNode,
  freq: number,
  type: OscillatorType,
  startTime: number,
  dur: number,
  gainPeak: number,
  cutoffHz = 2200,
) {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoffHz, startTime);

  g.gain.setValueAtTime(0.0008, startTime);
  g.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.08, dur * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0008, startTime + Math.max(0.12, dur));

  osc.connect(filter);
  filter.connect(g);
  g.connect(dest);
  osc.start(startTime);
  osc.stop(startTime + dur + 0.04);
}

function scheduleBgmBar(
  ctx: BaseAudioContext,
  dest: AudioNode,
  preset: Exclude<OpuscarBgmPreset, 'auto' | 'none'>,
  barIndex: number,
  barStart: number,
  stepSec: number,
  vol: number,
) {
  const g = Math.max(0.01, Math.min(1, vol)) * 0.16;

  if (preset === 'lo-fi-editorial') {
    // Warm jazzy chord progression (Cmaj9 -> Am7 -> Fmaj7 -> G6)
    const chords = [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 329.63],
    ];
    const chord = chords[barIndex % chords.length];
    chord.forEach((f, idx) => {
      playBgmNote(ctx, dest, f, 'triangle', barStart + idx * 0.03, stepSec * 7.2, g * 0.34, 1100);
    });
    // Soft bass root
    playBgmNote(ctx, dest, chord[0] / 2, 'sine', barStart, stepSec * 3.8, g * 0.65, 500);
    playBgmNote(ctx, dest, chord[0] / 2, 'sine', barStart + stepSec * 4.5, stepSec * 3.0, g * 0.52, 500);
    return;
  }

  if (preset === 'synthwave-drive') {
    // Analog driving 8th-note bass + shimmer top arp
    const roots = [110.0, 87.31, 98.0, 130.81];
    const root = roots[barIndex % roots.length];
    for (let s = 0; s < 8; s += 1) {
      const t = barStart + s * stepSec;
      playBgmNote(ctx, dest, root, 'sawtooth', t, stepSec * 0.72, g * 0.45, 520);
      if (s % 2 === 0) {
        const arp = root * (s === 0 ? 4 : s === 4 ? 6 : 5);
        playBgmNote(ctx, dest, arp, 'triangle', t, stepSec * 1.4, g * 0.25, 1800);
      }
    }
    return;
  }

  if (preset === 'zen-koto') {
    // Japanese Hirajoshi / pentatonic plucks
    const scale = [293.66, 329.63, 392.0, 440.0, 587.33, 659.25];
    const pattern = [0, 2, 4, 3, 1, 4, 5, 2];
    for (let s = 0; s < 8; s += 1) {
      const idx = (pattern[s] + barIndex) % scale.length;
      if (s % 2 === 0 || s === 5) {
        playBgmNote(ctx, dest, scale[idx], 'triangle', barStart + s * stepSec, stepSec * 2.2, g * 0.45, 2400);
      }
    }
    playBgmNote(ctx, dest, 146.83, 'sine', barStart, stepSec * 7.5, g * 0.4, 420);
    return;
  }

  if (preset === 'retro-chiptune') {
    const arpChords = [
      [261.63, 329.63, 392.0, 523.25],
      [220.0, 261.63, 329.63, 440.0],
      [196.0, 246.94, 293.66, 392.0],
      [174.61, 220.0, 261.63, 349.23],
    ];
    const c = arpChords[barIndex % arpChords.length];
    for (let s = 0; s < 8; s += 1) {
      const t = barStart + s * stepSec;
      playBgmNote(ctx, dest, c[s % c.length], 'square', t, stepSec * 0.55, g * 0.22, 1600);
      if (s % 2 === 0) {
        playBgmNote(ctx, dest, c[0] / 2, 'triangle', t, stepSec * 0.8, g * 0.48, 700);
      }
    }
    return;
  }

  // tension-pulse (documentary / Bloomberg-style editorial pulse)
  const drone = barIndex % 2 === 0 ? 110.0 : 123.47;
  playBgmNote(ctx, dest, drone, 'sine', barStart, stepSec * 7.8, g * 0.55, 360);
  for (let s = 0; s < 8; s += 1) {
    const accent = s === 0 || s === 4 ? 1.0 : 0.45;
    playBgmNote(
      ctx,
      dest,
      s % 2 === 0 ? 440 : 659.25,
      'sine',
      barStart + s * stepSec,
      0.06,
      g * 0.22 * accent,
      1400,
    );
  }
}

export function scheduleOpuscarBgmTrack(
  ctx: BaseAudioContext,
  dest: AudioNode,
  durationSec: number,
  preset: OpuscarBgmPreset,
  soundProfile: OpuscarStyleDef['soundProfile'],
  volume: number,
  baseTime: number,
) {
  const resolved = resolveBgmPreset(preset, soundProfile);
  if (resolved === 'none' || volume <= 0.01) return;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.001, baseTime);
  master.gain.linearRampToValueAtTime(1, baseTime + 0.35);
  const fadeOutAt = Math.max(baseTime + 0.4, baseTime + durationSec - 0.6);
  master.gain.setValueAtTime(1, fadeOutAt);
  master.gain.linearRampToValueAtTime(0.001, baseTime + durationSec);
  master.connect(dest);

  const stepSec = 0.28;
  const barSec = stepSec * 8;
  const bars = Math.max(1, Math.ceil(durationSec / barSec));
  for (let b = 0; b < bars; b += 1) {
    const barStart = baseTime + b * barSec;
    if (barStart >= baseTime + durationSec - 0.1) break;
    scheduleBgmBar(ctx, master, resolved, b, barStart, stepSec, volume);
  }
}

export interface LiveBgmController {
  stop: () => void;
  setVolume: (vol: number) => void;
}

export function startLiveOpuscarBgm(
  ctx: AudioContext,
  preset: OpuscarBgmPreset,
  soundProfile: OpuscarStyleDef['soundProfile'],
  initialVolume: number,
): LiveBgmController {
  const resolved = resolveBgmPreset(preset, soundProfile);
  if (resolved === 'none') {
    return { stop: () => {}, setVolume: () => {} };
  }

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(Math.max(0.001, Math.min(1, initialVolume)), ctx.currentTime);
  masterGain.connect(ctx.destination);

  const stepSec = 0.28;
  const barSec = stepSec * 8;
  let barIdx = 0;
  let stopped = false;

  const triggerNextBar = () => {
    if (stopped) return;
    scheduleBgmBar(ctx, masterGain, resolved, barIdx, ctx.currentTime + 0.04, stepSec, 0.85);
    barIdx += 1;
  };

  triggerNextBar();
  const timer = window.setInterval(triggerNextBar, barSec * 1000);

  return {
    stop: () => {
      stopped = true;
      window.clearInterval(timer);
      try {
        masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.06);
        setTimeout(() => {
          try {
            masterGain.disconnect();
          } catch {
            // ignore
          }
        }, 250);
      } catch {
        // ignore
      }
    },
    setVolume: (vol: number) => {
      try {
        masterGain.gain.setTargetAtTime(Math.max(0.0001, Math.min(1, vol)), ctx.currentTime, 0.05);
      } catch {
        // ignore
      }
    },
  };
}
