export type IgPostFormat = 'meme' | 'slide' | 'infographic' | 'quote' | 'breaking';

export type IgAspectRatio = '4:5' | '1:1';

export type IgVisualTheme =
  | 'editorial-cream'
  | 'slate-terminal'
  | 'idx-emerald'
  | 'viral-bold-red'
  | 'swiss-paper'
  | 'koran-viral'
  | 'scbd-korporat'
  | 'kopi-santai'
  | 'neo-brutal-id'
  | 'pasar-malam';

export type IgMemeLayout =
  | 'expectation-reality'
  | 'trader-notes'
  | 'verdict-stamp'
  | 'chart-panic'
  | 'chat-wa'
  | 'tweet-hottake'
  | 'tier-list';

export type IgBackdropStyle = 'grid' | 'dots' | 'diagonal' | 'corners' | 'clean';

export type IgToneStyle =
  | 'tongkrongan'
  | 'scbd-analis'
  | 'komedi-genz'
  | 'karyawan-umr'
  | 'breaking-news';

export interface IgSlideItem {
  id: string;
  role: 'cover' | 'content' | 'comparison' | 'stat' | 'cta' | 'meme' | 'quote' | 'breaking';
  kicker: string;
  headline: string;
  highlightWord: string;
  body: string;
  bullets?: string[];
  statValue?: string;
  statLabel?: string;
  authorQuoteName?: string;
  leftTitle?: string;
  leftPoints?: string[];
  rightTitle?: string;
  rightPoints?: string[];
  memeLayout?: IgMemeLayout;
  memeStamp?: string;
  chartSeries?: Array<{ label: string; value: number }>;
  softSellFooter: string;
}

export interface IgGeneratedPost {
  id: string;
  format: IgPostFormat;
  aspect: IgAspectRatio;
  theme: IgVisualTheme;
  backdrop?: IgBackdropStyle;
  tone?: IgToneStyle;
  handle: string;
  trendTopic: string;
  trendHookReason: string;
  slides: IgSlideItem[];
  caption: string;
  hashtags: string[];
  firstComment: string;
  bestPostTime: string;
  engine?: string;
  groundingSources?: Array<{ title?: string; url: string }>;
}
