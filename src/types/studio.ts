export type ExplainerIconId =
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
  | 'none';

export type ExplainerStickerId =
  | 'confused'
  | 'thumbs-up'
  | 'thinking'
  | 'warning'
  | 'inspect'
  | 'stressed'
  | 'checklist'
  | 'idea'
  | 'cta'
  | 'none';

export type ExplainerMood = 'cream' | 'mint' | 'blush' | 'sky' | 'amber' | 'lavender';

export type ExplainerBadgeTone = 'emerald' | 'amber' | 'rose' | 'sky' | 'neutral';

export interface ExplainerCardRow {
  key: string;
  value: string;
  tone: ExplainerBadgeTone;
}

export interface TimedWord {
  word: string;
  startSec: number;
  endSec: number;
}

export interface TranscriptSegment {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
}

export interface ExplainerScene {
  id: string;
  chapter: string;
  kicker: string;
  headline: string;
  highlightWord: string;
  highlightColor: string;
  themeMood: ExplainerMood;
  durationSec: number;
  startSec: number;
  endSec: number;
  narration: string;
  iconLeft: ExplainerIconId;
  iconLeftLabel: string;
  iconRight: ExplainerIconId;
  iconRightLabel: string;
  connectorLabel: string;
  sticker: ExplainerStickerId;
  showCounter?: boolean;
  counterLabel?: string;
  counterFrom?: number;
  counterTo?: number;
  cardTitle: string;
  cardBadge: string;
  cardBadgeTone: ExplainerBadgeTone;
  cardRows: ExplainerCardRow[];
}

export interface ExplainerProject {
  id: string;
  title: string;
  handle: string;
  totalDurationSec: number;
  scenes: ExplainerScene[];
  wordTimings: TimedWord[];
  fullNarration: string;
  engine?: string;
  fontPreset: 'jakarta' | 'bricolage' | 'dm';
  showGrid: boolean;
  showProgressBar: boolean;
  showKaraokePill: boolean;
}

export interface EditingColorGrade {
  contrast: number;
  saturation: number;
  brightness: number;
  warmth: number;
  summary: string;
}

export interface EditingBlueprint {
  styleName: string;
  paceLabel: string;
  cutIntervalSec: number;
  hookTimingSec: number;
  colorGrade: EditingColorGrade;
  captionStyle: string;
  zoomPunchRule: string;
  soundDesign: string;
  editingSteps: string[];
  doList: string[];
  avoidList: string[];
}

export interface RepurposeShotCue {
  timeRange: string;
  visual: string;
  caption: string;
  cameraMove: string;
}

export interface RepurposeAngle {
  id: string;
  angleTitle: string;
  targetAudience: string;
  hook0to3s: string;
  promoFeature: string;
  script: string;
  ctaLine: string;
  hudBadge?: string;
  instagramCaption?: string;
  hashtags?: string[];
  shotPlan: RepurposeShotCue[];
}

export interface ReferenceVideoItem {
  id: string;
  fileName: string;
  url: string;
  durationSec: number;
  width: number;
  height: number;
  sizeBytes: number;
  frames: string[];
  note: string;
}

export interface StudioCapabilities {
  geminiConfigured: boolean;
  groqConfigured: boolean;
  ttsModel: string;
  sttModel: string;
  textModel: string;
  voices: string[];
}

export interface GitHubRefAsset {
  id: string;
  name: string;
  repo: string;
  url: string;
  category: 'animation' | 'captions' | 'isometric' | 'fonts' | 'audio';
  license: string;
  usedInStudio: string;
  summary: string;
  snippet: string;
}

export type SubtitleStylePreset =
  | 'capcut-karaoke'
  | 'editorial-italic'
  | 'dark-box'
  | 'hud-spotlight'
  | 'highlighter-bold';

export interface SubtitleCue {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  highlightWord?: string;
}

export type KeepSegmentKind = 'hook' | 'insight' | 'proof' | 'cta' | 'custom';

export interface KeepSegment {
  id: string;
  startSec: number;
  endSec: number;
  label: string;
  kind: KeepSegmentKind;
  reason?: string;
  enabled: boolean;
  transition?: 'glare-wipe' | 'flash-cut' | 'zoom-blur' | 'ink-fade' | 'none';
}

export interface LongToShortCutPlan {
  id: string;
  title: string;
  angle: string;
  hookText: string;
  ctaText: string;
  hudBadge?: string;
  totalDurationSec: number;
  segments: KeepSegment[];
  removedNotes: string[];
  summaryTranscript: string;
  subtitleCues?: SubtitleCue[];
}

export type GithubAnimationPreset =
  | 'hud-step-tracker'
  | 'news-highlighter'
  | 'kinetic-counter'
  | 'editorial-grid-frame'
  | 'none';

export interface SocialPublishMeta {
  youtubeTitle: string;
  instagramCaption: string;
  hashtags: string[];
}

export interface AttachedReferencePreset {
  id: string;
  label: string;
  shortTag: string;
  filePath: string;
  creatorName: string;
  summary: string;
  defaultSubtitleStyle: SubtitleStylePreset;
  defaultGithubAnim: GithubAnimationPreset;
  defaultHudBadge: string;
  defaultHook: string;
  defaultCta: string;
  cutIntervalSec: number;
  sampleTranscript: string;
}


