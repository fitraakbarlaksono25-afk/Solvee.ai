export type OpuscarEngineId =
  | 'editorial-iso'
  | 'blueprint'
  | 'swiss-motion'
  | 'ascii-crt'
  | 'chalkboard'
  | 'risograph'
  | 'dark-keynote'
  | 'ukiyoe'
  | 'watercolor'
  | 'bauhaus-shapes'
  | 'halftone-dossier'
  | 'papercut-red'
  | 'circuit-board'
  | 'pop-art'
  | 'pixel-rpg'
  | 'stained-glass'
  | 'infinite-canvas'
  | 'retro-space-poster'
  | 'glass-launch'
  | 'kinetic-cut'
  | 'notebook-doodle'
  | 'exploded-3d'
  | 'cutaway-3d'
  | 'crosshatch-ink';

export type OpuscarSourceRepoId =
  | 'lemo-opuscar'
  | 'claude-animation-skills'
  | 'animation-styles'
  | 'animate-skills'
  | 'madhav-animation-skills'
  | 'motion-graphics-skills'
  | 'claude-motion-skills'
  | 'irishabh96-cutaway'
  | 'inkwork-mechanical';

export interface OpuscarSkillPack {
  id: OpuscarSourceRepoId;
  name: string;
  repo: string;
  url: string;
  focus: string;
  summary: string;
  directorRules: string[];
  bannedPatterns: string[];
  recommendedStyles: string[];
}

export type OpuscarCameraMove =
  | 'static'
  | 'push-in'
  | 'pull-out'
  | 'pan-left'
  | 'pan-right'
  | 'dolly-tilt'
  | 'beat-punch'
  | 'handheld-drift';

export type OpuscarObjectId =
  | 'server-lock'
  | 'brass-key'
  | 'laptop-ui'
  | 'envelope-leak'
  | 'bar-growth'
  | 'checklist-board'
  | 'shield-vault'
  | 'trading-candlestick'
  | 'bot-radar'
  | 'rocket-ipo'
  | 'radar-globe'
  | 'hourglass-time'
  | 'balance-scale'
  | 'magnifier-lens'
  | 'microchip-cpu'
  | 'trophy-podium'
  | 'megaphone-viral'
  | 'paper-plane'
  | 'mountain-sun'
  | 'lantern-glow'
  | 'rice-cooker-cutaway'
  | 'magnet-spring-switch'
  | 'piston-engine-cutaway'
  | 'battery-cell-cutaway'
  | 'camera-lens-cutaway'
  | 'circuit-relay-cutaway'
  | 'jet-turbine-cutaway'
  | 'submarine-hull-cutaway'
  | 'watch-tourbillon-cutaway'
  | 'neural-brain-mesh'
  | 'black-hole-vortex'
  | 'dna-helix'
  | 'solar-orbit'
  | 'heart-pulse'
  | 'compass-map'
  | 'book-spark'
  | 'quiz-burst'
  | 'clapper-reel'
  | 'crescent-mosque'
  | 'price-tag-boom'
  | 'chef-pot'
  | 'paw-nature'
  | 'ghost-lantern'
  | 'soccer-pitch'
  | 'coin-stack-flow'
  | 'gamepad-retro'
  | 'brain-spark'
  | 'island-versus'
  | 'dividend-wheel'
  | 'broker-flow-split'
  | 'none';

export type OpuscarTransitionId =
  | 'cut'
  | 'wipe-left'
  | 'wipe-up'
  | 'iris-open'
  | 'ink-bloom'
  | 'fade-smooth'
  | 'flash-snap'
  | 'spin';

export type MotionAiVisualKind =
  | 'auto'
  | 'emoji'
  | 'ilustrasi'
  | 'kartun'
  | 'sinematik'
  | 'angka'
  | 'poin'
  | 'versus'
  | 'grafik'
  | 'urutan'
  | 'kutipan'
  | 'chat'
  | 'checklist'
  | 'foto';

export type MotionAiAccentColor =
  | 'kuning'
  | 'merah'
  | 'biru'
  | 'hijau'
  | 'ungu'
  | 'hitam'
  | 'krem';

export type MotionAiHookKind =
  | 'none'
  | 'stiker'
  | 'headline'
  | 'tiktok'
  | 'glitch'
  | 'banner'
  | 'ketik';

export type OpuscarAspect = '9:16' | '16:9' | '1:1';

export type OpuscarCategoryId =
  | 'edit-doc'
  | 'painting'
  | 'sketch-board'
  | 'traditional'
  | 'printmaking'
  | 'graphic-type'
  | 'line-diagrams'
  | 'cartoons'
  | 'games'
  | 'film-tape'
  | 'screens-ui'
  | 'light-lines';

export interface OpuscarPalette {
  bg: string;
  bgSecondary: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  accentSecondary: string;
  highlightBg: string;
  highlightText: string;
  border: string;
  grid: string;
}

export interface OpuscarStyleDef {
  slug: string;
  name: string;
  category: OpuscarCategoryId;
  categoryLabel: string;
  demoTitle: string;
  engine: OpuscarEngineId;
  soundProfile: 'editorial' | 'analog-crt' | 'chalk' | 'paper' | 'pentatonic' | 'minimal-tick' | 'retro-chip' | 'comic-pop';
  nativeMove: string;
  tagline: string;
  palette: OpuscarPalette;
  fontRole: 'jakarta' | 'bricolage' | 'dm' | 'mono';
  featured?: boolean;
  sourceRepo?: OpuscarSourceRepoId;
  sourceLabel?: string;
}

export type OpuscarSceneMood =
  | 'morning'
  | 'daylight'
  | 'golden-hour'
  | 'twilight'
  | 'night'
  | 'rain'
  | 'dramatic'
  | 'warm';

export interface OpuscarScene {
  id: string;
  chapter: string;
  kicker: string;
  headline: string;
  highlightWord: string;
  subline: string;
  narration: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  camera: OpuscarCameraMove;
  transition: OpuscarTransitionId;
  objectPrimary: OpuscarObjectId;
  objectSecondary: OpuscarObjectId;
  objectLabel: string;
  bigNumber?: string;
  bigNumberLabel?: string;
  cardTitle: string;
  cardRows: Array<{ key: string; value: string }>;
  sfxCue: 'tick' | 'whoosh' | 'stamp' | 'chime' | 'beep' | 'none';
  customSceneMood?: OpuscarSceneMood;
  customVisualPrompt?: string;
  customSvgMarkup?: string;
  customSvgEngine?: string;
  visualKind?: MotionAiVisualKind;
  items?: string[];
  values?: string[];
  icons?: string[];
  unit?: string;
  emoji?: string;
  accentColorName?: MotionAiAccentColor;
}

export interface OpuscarWordTiming {
  word: string;
  startSec: number;
  endSec: number;
}

export type OpuscarBgmPreset =
  | 'auto'
  | 'lo-fi-editorial'
  | 'synthwave-drive'
  | 'zen-koto'
  | 'retro-chiptune'
  | 'tension-pulse'
  | 'none';

export type OpuscarSubtitleStyle =
  | 'auto'
  | 'karaoke-pop'
  | 'karaoke-pill'
  | 'classic-bar'
  | 'highlight-box'
  | 'minimal-clean'
  | 'outline-bold'
  | 'editorial-rule'
  | 'frost-glass'
  | 'kinetic-rgb'
  | 'rpg-box'
  | 'terminal-log'
  | 'selection-box'
  | 'hormozi'
  | 'dinamis'
  | 'sorot'
  | 'bubble'
  | 'anton'
  | 'komik'
  | 'neon'
  | 'gaming'
  | 'spidol'
  | 'podcast';

export interface OpuscarFilmProject {
  id: string;
  title: string;
  logline: string;
  handle: string;
  styleSlug: string;
  aspect: OpuscarAspect;
  fps: number;
  showSubtitles: boolean;
  subtitleStyle?: OpuscarSubtitleStyle;
  showProgressBar: boolean;
  showTopMotif?: boolean;
  showBottomCard?: boolean;
  showFilmGrain: boolean;
  enableFoley: boolean;
  foleyVolume: number;
  enableBgm: boolean;
  bgmPreset: OpuscarBgmPreset;
  bgmVolume: number;
  scenes: OpuscarScene[];
  wordTimings: OpuscarWordTiming[];
  fullNarration: string;
  totalDurationSec: number;
  directorEngine?: string;
  activeSkillIds?: OpuscarSourceRepoId[];
  referenceStyleId?: 'ref-island-versus' | 'ref-dividend-wheel' | 'ref-broker-flow';
  accentColorName?: MotionAiAccentColor;
  hookText?: string;
  hookKind?: MotionAiHookKind;
  hookColor?: string;
}

