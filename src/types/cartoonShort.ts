export type CartoonDurationPreset = '20-30' | '30-45' | '45-60';

export type CartoonCategory =
  | 'Sejarah Nyata'
  | 'Sains & Rekayasa'
  | 'Psikologi & Celah Cerdas'
  | 'Fiksi & What-If';

export type CartoonTruthStatus = 'Sejarah Terdokumentasi' | 'Kisah Diperdebatkan' | 'Legenda / Fiksi';

export interface CartoonIdea {
  id: string;
  title: string;
  hookLine: string;
  twistLine: string;
  visualMoments: string[];
  truthStatus: CartoonTruthStatus;
  category: CartoonCategory;
  topPick?: boolean;
}

export interface CartoonScriptPair {
  title: string;
  durationPreset: CartoonDurationPreset;
  v1Natural: string;
  v2Hook: string;
  recommendedVersion: 'v1' | 'v2';
  recommendationReason: string;
  realBackground: string;
  visualPlan: string;
  wordCountV1: number;
  wordCountV2: number;
  estSecV1: number;
  estSecV2: number;
}

export type CartoonLighting =
  | 'morning'
  | 'daylight'
  | 'golden-hour'
  | 'twilight'
  | 'night'
  | 'rain'
  | 'dramatic';

export type CartoonSetting =
  | 'palace-hall'
  | 'city-gate'
  | 'courtyard'
  | 'hill-sunset'
  | 'lab-workshop'
  | 'bridge-river'
  | 'desert-ruins'
  | 'ocean-ship'
  | 'cutaway-chamber'
  | 'village-street'
  | 'mountain-cross';

export type CartoonRole =
  | 'scholar'
  | 'emperor'
  | 'guard'
  | 'inventor'
  | 'villager'
  | 'scientist'
  | 'merchant'
  | 'explorer';

export type CartoonPose =
  | 'idle'
  | 'point'
  | 'wave'
  | 'laugh'
  | 'shock'
  | 'arms-up'
  | 'think'
  | 'present'
  | 'cross'
  | 'run';

export type CartoonExpr =
  | 'neutral'
  | 'smug'
  | 'laugh'
  | 'shock'
  | 'angry'
  | 'sad'
  | 'determined'
  | 'snore'
  | 'squint'
  | 'sly';

export type CartoonCameraMove =
  | 'push-in'
  | 'pull-out'
  | 'crane-up'
  | 'pan-left'
  | 'pan-right'
  | 'dutch-roll'
  | 'shake'
  | 'creep';

export type CartoonShotSize =
  | 'hook-mcu'
  | 'wide'
  | 'two-shot'
  | 'closeup-prop'
  | 'cutaway'
  | 'reaction'
  | 'payoff-wide';

export type CartoonFx =
  | 'none'
  | 'steam'
  | 'dust'
  | 'sparkle'
  | 'flash-white'
  | 'rumble'
  | 'laugh-tears'
  | 'zzz'
  | 'rain'
  | 'crack';

export type CartoonSfx =
  | 'none'
  | 'whoosh'
  | 'thunk'
  | 'crash'
  | 'ting'
  | 'sting'
  | 'laugh'
  | 'creak'
  | 'rumble'
  | 'splash';

export interface CartoonActorSpec {
  id: string;
  label: string;
  role: CartoonRole;
  x: number; // -1 to 1 normalized horizontal stage offset
  depth: number; // 0 (foreground) to 1 (background)
  pose: CartoonPose;
  expr: CartoonExpr;
  facing?: -1 | 0 | 1;
  colorTint?: string;
}

export type CartoonSubtitleStyle = 'shorts-karaoke' | 'bold-yellow' | 'classic-bar';

/**
 * ChoreographySpec — rencana koreografi & panggung per-adegan yang dirancang AI.
 * Inilah yang membuat gerakan, kamera, mimik, staging, dan tata panggung
 * TIDAK lagi seragam antar adegan / antar video.
 */
export interface CartoonChoreographySpec {
  /** Rig kamera multi-layer (dolly / handheld / roll / whip / steadicam / crane) */
  cameraRig?: 'steadicam' | 'handheld' | 'dolly' | 'crane' | 'whip-pan' | 'dutch-drift' | 'orbit' | 'snap-zoom';
  /** Intensitas handheld shake 0..1 */
  handheld?: number;
  /** Roll kamera maksimum (derajat) */
  rollDeg?: number;
  /** Zoom dolly awal -> akhir (1 = statis) */
  dollyFrom?: number;
  dollyTo?: number;
  /** Arah pan utama -1..1 */
  panBias?: number;
  /** Komposisi staging aktor */
  staging?:
    | 'center-hero'
    | 'rule-of-thirds'
    | 'silhouette-frame'
    | 'two-shot-face-off'
    | 'back-to-camera'
    | 'low-angle-tower'
    | 'high-angle-vulnerable'
    | 'negative-space-left'
    | 'negative-space-right';
  /** Offset horisontal aktor utama (-0.4..0.4) */
  heroX?: number;
  /** Offset kedalaman aktor utama (0=fore,1=back) */
  heroDepth?: number;
  /** Offset X aktor kedua */
  secondX?: number;
  /** Arah hadap aktor utama (-1/0/1) */
  heroFacing?: -1 | 0 | 1;
  /** Beat dramatis: detik berapa setelah shot mulai, ada jeda tahan (hold) */
  beatHoldAt?: number;
  /** Durasi jeda dramatis (detik) */
  beatHoldDur?: number;
  /** Rentang ekspresi: buildUp -> peak -> resolve */
  exprArc?: { buildUp: CartoonExpr; peak: CartoonExpr; resolve: CartoonExpr };
  /** Pose arc utama */
  poseArc?: { buildUp: CartoonPose; peak: CartoonPose; resolve: CartoonPose };
  /** Seed prosedural panggung (menentukan layout prop, motif dinding, dsb) */
  setSeed?: number;
  /** Variasi tata panggung (menghasilkan silhouette/layout berbeda) */
  setVariation?: 'classic' | 'layered-depth' | 'widescreen-bars' | 'round-vignette' | 'split-frame' | 'skewed-horizon';
  /** Pergeseran warna pencahayaan (0..1) untuk menggeser hue accent */
  lightShift?: number;
  /** Tempo SFX per-shot dalam multiplier */
  sfxTempo?: number;
  /** Catatan alasan AI memilih koreografi ini */
  rationale?: string;
}

export interface CartoonShot {
  id: string;
  index: number;
  title: string;
  narration: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  setting: CartoonSetting;
  lighting: CartoonLighting;
  shotSize: CartoonShotSize;
  camera: CartoonCameraMove;
  propFocus: string; // e.g., "guci-naga", "bandul-dalam", "gulungan", "papan-tanda", "mesin-uap", "timbangan", "none"
  diegeticText?: string; // non-mirrored in-world carved/sign text
  actors: CartoonActorSpec[];
  fx: CartoonFx;
  sfx: CartoonSfx;
  isTwist?: boolean;
  flashIn?: boolean;
  aiArtworkSvg?: string;
  aiArtworkEngine?: string;
  aiArtworkMode?: 'backdrop' | 'full';
  /** Rencana koreografi & panggung yang dirancang AI khusus untuk adegan ini */
  choreography?: CartoonChoreographySpec;
}

export interface CartoonStoryboard {
  title: string;
  logline: string;
  hookText: string; // 2-3 word bold hook for HD thumbnail
  totalDurationSec: number;
  twistShotIndex: number; // index where BGM cuts dead silent before sting
  shots: CartoonShot[];
  styleNotes: string;
  engine?: string;
}

export interface CartoonMetadata {
  titleId: string;
  titleIdAlt: string;
  titleEn: string;
  descriptionId: string;
  hashtags: string[];
  dubbingLanguage: string;
  dubbingTimestamped: Array<{ time: string; line: string }>;
  dubbingParagraph: string;
  thumbnailHook: string;
  thumbnailPrompt: string;
}
