import type { CartoonSfx, CartoonStoryboard } from '../types/cartoonShort';

/**
 * Mesin audio cartoon-audio-short:
 * - Musik latar (kick, snare, bass petik, pad brass) tepat 50% (-6 dB) dari level narator
 * - Musik berhenti mendadak tepat sebelum shot twist, diganti drone rendah tegang
 * - SFX tersinkron frame pada awal tiap shot (whoosh, thunk, crash, ting, sting, laugh, creak, rumble, splash)
 */
export interface CartoonAudioHandle {
  stop: () => void;
}

function makeNoiseBuffer(ctx: BaseAudioContext, seconds = 1.5): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buf;
}

export function triggerCartoonSfx(
  ctx: BaseAudioContext,
  dest: AudioNode,
  sfx: CartoonSfx,
  atTime: number,
  gainScale = 0.25,
) {
  if (sfx === 'none') return;
  const t = Math.max(ctx.currentTime, atTime);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.connect(dest);

  switch (sfx) {
    case 'ting': {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1180, t);
      osc.frequency.exponentialRampToValueAtTime(1760, t + 0.08);
      g.gain.linearRampToValueAtTime(gainScale * 0.9, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      osc.connect(g);
      osc.start(t);
      osc.stop(t + 0.58);
      break;
    }
    case 'thunk': {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(170, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.16);
      g.gain.linearRampToValueAtTime(gainScale * 1.1, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(g);
      osc.start(t);
      osc.stop(t + 0.24);
      break;
    }
    case 'whoosh': {
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, 0.5);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(280, t);
      filter.frequency.exponentialRampToValueAtTime(1900, t + 0.18);
      filter.frequency.exponentialRampToValueAtTime(420, t + 0.42);
      filter.Q.value = 1.6;
      g.gain.linearRampToValueAtTime(gainScale * 0.85, t + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      src.connect(filter);
      filter.connect(g);
      src.start(t);
      src.stop(t + 0.48);
      break;
    }
    case 'sting': {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(110, t);
      osc1.frequency.exponentialRampToValueAtTime(52, t + 0.9);
      osc2.frequency.setValueAtTime(164.8, t);
      osc2.frequency.exponentialRampToValueAtTime(73.4, t + 0.9);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(920, t);
      lp.frequency.exponentialRampToValueAtTime(180, t + 0.95);
      g.gain.linearRampToValueAtTime(gainScale * 1.15, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);
      osc1.connect(lp);
      osc2.connect(lp);
      lp.connect(g);
      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + 1.1);
      osc2.stop(t + 1.1);
      break;
    }
    case 'crash':
    case 'rumble': {
      const dur = sfx === 'crash' ? 0.75 : 1.3;
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, dur);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(sfx === 'crash' ? 1200 : 210, t);
      lp.frequency.exponentialRampToValueAtTime(90, t + dur);
      g.gain.linearRampToValueAtTime(gainScale * 1.0, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(lp);
      lp.connect(g);
      src.start(t);
      src.stop(t + dur + 0.05);
      break;
    }
    case 'laugh': {
      for (let i = 0; i < 4; i += 1) {
        const ti = t + i * 0.14;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420 + (i % 2) * 80, ti);
        osc.frequency.exponentialRampToValueAtTime(280, ti + 0.09);
        const gi = ctx.createGain();
        gi.gain.setValueAtTime(0.0001, ti);
        gi.gain.linearRampToValueAtTime(gainScale * 0.55, ti + 0.015);
        gi.gain.exponentialRampToValueAtTime(0.0001, ti + 0.11);
        osc.connect(gi);
        gi.connect(dest);
        osc.start(ti);
        osc.stop(ti + 0.12);
      }
      break;
    }
    case 'creak': {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.linearRampToValueAtTime(160, t + 0.18);
      osc.frequency.linearRampToValueAtTime(240, t + 0.35);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 600;
      bp.Q.value = 4;
      g.gain.linearRampToValueAtTime(gainScale * 0.45, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      osc.connect(bp);
      bp.connect(g);
      osc.start(t);
      osc.stop(t + 0.42);
      break;
    }
    case 'splash': {
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, 0.55);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, t);
      bp.frequency.exponentialRampToValueAtTime(300, t + 0.48);
      bp.Q.value = 0.8;
      g.gain.linearRampToValueAtTime(gainScale * 0.85, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.52);
      src.connect(bp);
      bp.connect(g);
      src.start(t);
      src.stop(t + 0.55);
      break;
    }
  }
}

/**
 * Menjadwalkan musik latar bergaya march-kartun (bass petik + kick/snare ringan + drone twist)
 * pada level tepat ~50% (-6 dB) dari narator.
 */
export function scheduleCartoonSoundtrack(
  ctx: AudioContext,
  dest: AudioNode,
  board: CartoonStoryboard,
  startOffsetSec = 0,
  musicRatio = 0.5, // 50% (-6 dB) default sesuai aturan cartoon-audio-short
  sfxEnabled = true,
): CartoonAudioHandle {
  const nodes: Array<{ stop?: (t?: number) => void; disconnect: () => void }> = [];
  const master = ctx.createGain();
  // Level baseline agar 0.5 musicRatio terdengar proporsional ~ -6 dB di bawah narator
  master.gain.value = Math.max(0, Math.min(1, musicRatio)) * 0.34;
  master.connect(dest);
  nodes.push(master);

  const now = ctx.currentTime + 0.03;
  const totalSec = Math.max(1, board.totalDurationSec);
  const twistShot = board.twistShotIndex >= 0 ? board.shots[board.twistShotIndex] : undefined;
  const stopMusicAtSec = twistShot ? Math.max(0.5, twistShot.startSec - 0.15) : totalSec;

  const beatDur = 0.46; // ~130 BPM march-ceria
  const bassNotes = [110, 110, 130.8, 146.8, 98, 98, 123.5, 130.8];
  const leadNotes = [440, 523.25, 493.88, 392, 440, 329.63, 392, 349.23];

  let beat = Math.floor(startOffsetSec / beatDur);
  while (beat * beatDur < totalSec) {
    const songSec = beat * beatDur;
    if (songSec >= startOffsetSec - 0.01) {
      const t = now + (songSec - startOffsetSec);
      if (songSec < stopMusicAtSec) {
        // Kick ringan setiap beat genap
        if (beat % 2 === 0) {
          const kick = ctx.createOscillator();
          const kg = ctx.createGain();
          kick.type = 'sine';
          kick.frequency.setValueAtTime(128, t);
          kick.frequency.exponentialRampToValueAtTime(46, t + 0.1);
          kg.gain.setValueAtTime(0.52, t);
          kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
          kick.connect(kg);
          kg.connect(master);
          kick.start(t);
          kick.stop(t + 0.15);
          nodes.push(kick);
        } else {
          // Snare tick ringan
          const sn = ctx.createBufferSource();
          sn.buffer = makeNoiseBuffer(ctx, 0.07);
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 1800;
          const sg = ctx.createGain();
          sg.gain.setValueAtTime(0.18, t);
          sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
          sn.connect(hp);
          hp.connect(sg);
          sg.connect(master);
          sn.start(t);
          sn.stop(t + 0.075);
          nodes.push(sn);
        }

        // Bass petik
        const bFreq = bassNotes[beat % bassNotes.length];
        const bass = ctx.createOscillator();
        const bg = ctx.createGain();
        bass.type = 'triangle';
        bass.frequency.setValueAtTime(bFreq, t);
        bg.gain.setValueAtTime(0.32, t);
        bg.gain.exponentialRampToValueAtTime(0.0001, t + beatDur * 0.72);
        bass.connect(bg);
        bg.connect(master);
        bass.start(t);
        bass.stop(t + beatDur * 0.78);
        nodes.push(bass);

        // Melodi brass lembut tiap 2 beat
        if (beat % 2 === 0) {
          const lFreq = leadNotes[(beat / 2) % leadNotes.length];
          const lead = ctx.createOscillator();
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 1100;
          const lg = ctx.createGain();
          lead.type = 'sawtooth';
          lead.frequency.setValueAtTime(lFreq, t);
          lg.gain.setValueAtTime(0.0001, t);
          lg.gain.linearRampToValueAtTime(0.11, t + 0.04);
          lg.gain.exponentialRampToValueAtTime(0.0001, t + beatDur * 1.45);
          lead.connect(lp);
          lp.connect(lg);
          lg.connect(master);
          lead.start(t);
          lead.stop(t + beatDur * 1.5);
          nodes.push(lead);
        }
      }
    }
    beat += 1;
  }

  // Drone rendah tegang setelah shot twist (setelah jeda hening singkat!)
  if (twistShot && twistShot.startSec + 0.2 < totalSec) {
    const droneStart = Math.max(startOffsetSec, twistShot.startSec + 0.15);
    const t0 = now + Math.max(0, droneStart - startOffsetSec);
    const dur = Math.max(0.4, totalSec - droneStart);
    const drone = ctx.createOscillator();
    const dg = ctx.createGain();
    drone.type = 'sawtooth';
    drone.frequency.setValueAtTime(61.7, t0);
    const dlp = ctx.createBiquadFilter();
    dlp.type = 'lowpass';
    dlp.frequency.value = 240;
    dg.gain.setValueAtTime(0.0001, t0);
    dg.gain.linearRampToValueAtTime(0.28, t0 + 0.25);
    dg.gain.setValueAtTime(0.25, t0 + Math.max(0.3, dur - 0.5));
    dg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    drone.connect(dlp);
    dlp.connect(dg);
    dg.connect(master);
    drone.start(t0);
    drone.stop(t0 + dur + 0.05);
    nodes.push(drone);
  }

  // SFX tersinkron frame pada awal tiap shot
  if (sfxEnabled) {
    const sfxGain = ctx.createGain();
    // SFX maksimum 50% (sekitar 0.7x peak narator max)
    sfxGain.gain.value = Math.max(0, Math.min(1, musicRatio)) * 0.65;
    sfxGain.connect(dest);
    nodes.push(sfxGain);

    for (const shot of board.shots) {
      if (shot.startSec + 0.05 >= startOffsetSec && shot.sfx !== 'none') {
        const t = now + Math.max(0, shot.startSec - startOffsetSec);
        triggerCartoonSfx(ctx, sfxGain, shot.sfx, t, 0.36);
      }
    }
  }

  return {
    stop: () => {
      for (const n of nodes) {
        try {
          if (n.stop) n.stop(ctx.currentTime);
        } catch {
          // ignore already stopped
        }
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      }
    },
  };
}
