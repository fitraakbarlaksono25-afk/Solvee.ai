import type {
  CartoonChoreographySpec,
  CartoonExpr,
  CartoonPose,
  CartoonShot,
} from '../types/cartoonShort';

/**
 * cartoonChoreography.ts
 * Planner koreografi lokal (fallback deterministik) + utilitas evaluasi runtime.
 *
 * Tujuan: memastikan tiap adegan punya rencana gerakan, kamera, staging, mimik,
 * dan tata panggung yang BERBEDA — bukan template yang sama diulang.
 *
 * Dipakai ketika server tidak mengirim `shot.choreography` (mis. storyboard lama,
 * atau generator AI offline). Studio & renderer memakai helper `resolveChoreography`
 * untuk selalu mendapatkan spec yang masuk akal dan bervariasi per-shot.
 */

const STAGINGS: CartoonChoreographySpec['staging'][] = [
  'center-hero',
  'rule-of-thirds',
  'silhouette-frame',
  'two-shot-face-off',
  'back-to-camera',
  'low-angle-tower',
  'high-angle-vulnerable',
  'negative-space-left',
  'negative-space-right',
];

const RIGS: CartoonChoreographySpec['cameraRig'][] = [
  'steadicam',
  'handheld',
  'dolly',
  'crane',
  'whip-pan',
  'dutch-drift',
  'orbit',
  'snap-zoom',
];

const SET_VARIATIONS: CartoonChoreographySpec['setVariation'][] = [
  'classic',
  'layered-depth',
  'widescreen-bars',
  'round-vignette',
  'split-frame',
  'skewed-horizon',
];

const EXPR_CYCLE: CartoonExpr[] = [
  'neutral',
  'smug',
  'determined',
  'shock',
  'angry',
  'sly',
  'laugh',
  'squint',
];

const POSE_CYCLE: CartoonPose[] = [
  'idle',
  'point',
  'present',
  'arms-up',
  'think',
  'wave',
  'shock',
  'cross',
];

function hash(str: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 0xffffffff;
}

function pick<T>(arr: T[], seed: number): T {
  return arr[Math.floor(seed * arr.length) % arr.length];
}

/**
 * Menyusun rencana koreografi deterministik untuk shot (dipakai sebagai fallback
 * bila AI server tidak mengirim `choreography`).
 */
export function planChoreography(shot: CartoonShot, boardTitle = ''): CartoonChoreographySpec {
  const key = `${boardTitle}|${shot.id}|${shot.index}|${shot.title}|${shot.narration.slice(0, 48)}`;
  const h1 = hash(key, 1);
  const h2 = hash(key, 2);
  const h3 = hash(key, 3);
  const h4 = hash(key, 4);
  const h5 = hash(key, 5);

  const isTwist = Boolean(shot.isTwist);
  const isHook = shot.index === 0;
  const isPayoff = shot.shotSize === 'payoff-wide' || shot.shotSize === 'reaction';
  const isCutaway = shot.shotSize === 'cutaway' || shot.shotSize === 'closeup-prop';

  const staging = isHook
    ? 'center-hero'
    : isTwist
      ? pick(['silhouette-frame', 'low-angle-tower', 'negative-space-right'] as const, h1)
      : isCutaway
        ? pick(['rule-of-thirds', 'negative-space-left'] as const, h2)
        : pick(STAGINGS, h3);

  const rig = isHook
    ? 'dolly'
    : isTwist
      ? pick(['snap-zoom', 'whip-pan', 'dutch-drift'] as const, h4)
      : isPayoff
        ? 'crane'
        : pick(RIGS, h5);

  const handheld = rig === 'handheld' ? 0.35 + h1 * 0.3 : isTwist ? 0.4 + h2 * 0.3 : 0.05 + h3 * 0.1;
  const rollDeg = rig === 'dutch-drift' || rig === 'orbit' ? 3 + h2 * 5 : h4 * 1.6;
  const dollyFrom = rig === 'snap-zoom' ? 1.0 : rig === 'dolly' || rig === 'crane' ? 0.98 + h1 * 0.03 : 1.0;
  const dollyTo =
    rig === 'snap-zoom'
      ? 1.22 + h3 * 0.08
      : rig === 'dolly'
        ? 1.08 + h2 * 0.06
        : rig === 'crane'
          ? 1.02 + h5 * 0.04
          : 1.0 + h4 * 0.03;
  const panBias = (h1 - 0.5) * 0.6;

  const heroX =
    staging === 'negative-space-left'
      ? 0.22
      : staging === 'negative-space-right'
        ? -0.22
        : staging === 'rule-of-thirds'
          ? h2 > 0.5
            ? 0.16
            : -0.16
          : 0;
  const heroDepth = staging === 'low-angle-tower' ? 0.15 : staging === 'back-to-camera' ? 0.35 : 0.2 + h3 * 0.25;
  const secondX = staging === 'two-shot-face-off' ? (heroX > 0 ? -0.28 : 0.28) : -heroX * 0.7;
  const heroFacing: -1 | 0 | 1 = staging === 'back-to-camera' ? 1 : heroX >= 0 ? -1 : 1;

  const beatHoldAt = isTwist ? 0.25 + h1 * 0.4 : isPayoff ? 0.15 + h2 * 0.5 : undefined;
  const beatHoldDur = isTwist ? 0.35 + h3 * 0.35 : isPayoff ? 0.2 + h4 * 0.25 : undefined;

  const exprArc = {
    buildUp: pick(EXPR_CYCLE, h2),
    peak: isTwist ? 'shock' : isPayoff ? 'laugh' : pick(EXPR_CYCLE, h3),
    resolve: isTwist ? 'determined' : pick(EXPR_CYCLE, h4),
  };
  const poseArc = {
    buildUp: pick(POSE_CYCLE, h3),
    peak: isTwist ? 'shock' : isPayoff ? 'arms-up' : pick(POSE_CYCLE, h4),
    resolve: pick(POSE_CYCLE, h5),
  };

  return {
    cameraRig: rig,
    handheld,
    rollDeg,
    dollyFrom,
    dollyTo,
    panBias,
    staging,
    heroX,
    heroDepth,
    secondX,
    heroFacing,
    beatHoldAt,
    beatHoldDur,
    exprArc,
    poseArc,
    setSeed: Math.floor(h5 * 100000),
    setVariation: pick(SET_VARIATIONS, h1),
    lightShift: (h2 - 0.5) * 0.3,
    sfxTempo: 0.85 + h3 * 0.4,
    rationale: 'Fallback lokal: koreografi dibangkitkan deterministik dari hash adegan.',
  };
}

/**
 * Mengambil spec koreografi efektif untuk shot — memakai yang dikirim AI bila ada,
 * jika tidak menggabungkannya dengan rencana lokal.
 */
export function resolveChoreography(shot: CartoonShot, boardTitle = ''): CartoonChoreographySpec {
  const ai = shot.choreography || {};
  const local = planChoreography(shot, boardTitle);
  return {
    ...local,
    ...ai,
    exprArc: { ...local.exprArc, ...(ai.exprArc || {}) },
    poseArc: { ...local.poseArc, ...(ai.poseArc || {}) },
  };
}

/**
 * Menghitung zoom kamera efektif berdasarkan rig + progress dalam shot.
 */
export function evalCameraZoom(spec: CartoonChoreographySpec, localP: number): number {
  const from = spec.dollyFrom ?? 1;
  const to = spec.dollyTo ?? 1;
  const t = Math.max(0, Math.min(1, localP));
  const eased = t * t * (3 - 2 * t);
  return from + (to - from) * eased;
}

/**
 * Offset handheld (x,y) untuk frame saat ini.
 */
export function evalHandheld(
  spec: CartoonChoreographySpec,
  tSec: number,
  w: number,
  h: number,
): { x: number; y: number; roll: number } {
  const amp = spec.handheld ?? 0;
  const seed = spec.setSeed || 1;
  const x = Math.sin(tSec * 8.3 + seed * 0.001) * amp * w * 0.006;
  const y = Math.cos(tSec * 7.1 + seed * 0.002) * amp * h * 0.005;
  const roll = ((spec.rollDeg ?? 0) * Math.PI) / 180;
  return { x, y, roll };
}

/**
 * Offset staging aktor utama (normalized -1..1 di sumbu x, 0..1 kedalaman).
 */
export function evalHeroStaging(spec: CartoonChoreographySpec): {
  heroX: number;
  heroDepth: number;
  heroFacing: -1 | 0 | 1;
  secondX: number;
} {
  return {
    heroX: spec.heroX ?? 0,
    heroDepth: spec.heroDepth ?? 0.25,
    heroFacing: spec.heroFacing ?? 0,
    secondX: spec.secondX ?? 0,
  };
}

/**
 * Apakah saat ini sedang beat-hold (jeda dramatis)?
 */
export function isBeatHold(spec: CartoonChoreographySpec, localSec: number): boolean {
  if (spec.beatHoldAt == null || spec.beatHoldDur == null) return false;
  return localSec >= spec.beatHoldAt && localSec <= spec.beatHoldAt + spec.beatHoldDur;
}

/**
 * Ekspresi efektif aktor utama pada waktu lokal shot.
 */
export function evalExprArc(
  spec: CartoonChoreographySpec,
  localP: number,
  fallback: CartoonExpr,
): CartoonExpr {
  const arc = spec.exprArc;
  if (!arc) return fallback;
  if (localP < 0.3) return arc.buildUp;
  if (localP < 0.78) return arc.peak;
  return arc.resolve;
}

export function evalPoseArc(
  spec: CartoonChoreographySpec,
  localP: number,
  fallback: CartoonPose,
): CartoonPose {
  const arc = spec.poseArc;
  if (!arc) return fallback;
  if (localP < 0.3) return arc.buildUp;
  if (localP < 0.78) return arc.peak;
  return arc.resolve;
}