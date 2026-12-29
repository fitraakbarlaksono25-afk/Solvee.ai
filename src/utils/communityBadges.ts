import type {
  CommunityAvatarTone,
  CommunityBadgeTier,
  CommunityCategory,
  DiscussionRoomId,
} from '../types/trading';

export interface BadgeMetaInfo {
  tier: CommunityBadgeTier;
  minDays: number;
  minScore: number;
  description: string;
  textClass: string;
  accentClass: string;
}

export const COMMUNITY_BADGE_LADDER: BadgeMetaInfo[] = [
  {
    tier: 'Legenda Lantai Bursa',
    minDays: 180,
    minScore: 420,
    description: 'Gabung minimal 6 bulan dengan kontribusi >= 420 poin aktivitas & karma.',
    textClass: 'text-amber-700 dark:text-amber-300',
    accentClass: 'text-amber-500',
  },
  {
    tier: 'Sesepuh Pasar',
    minDays: 90,
    minScore: 220,
    description: 'Gabung minimal 3 bulan dengan kontribusi >= 220 poin aktivitas & karma.',
    textClass: 'text-indigo-700 dark:text-indigo-300',
    accentClass: 'text-indigo-500',
  },
  {
    tier: 'Kontributor Andal',
    minDays: 30,
    minScore: 100,
    description: 'Gabung minimal 1 bulan dengan kontribusi >= 100 poin aktivitas & karma.',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    accentClass: 'text-emerald-500',
  },
  {
    tier: 'Trader Aktif',
    minDays: 7,
    minScore: 30,
    description: 'Gabung minimal 7 hari atau aktif berdiskusi dengan >= 30 poin.',
    textClass: 'text-sky-700 dark:text-sky-300',
    accentClass: 'text-sky-500',
  },
  {
    tier: 'Warga Baru',
    minDays: 0,
    minScore: 0,
    description: 'Anggota baru yang baru mulai nimbrung di forum & ruang diskusi.',
    textClass: 'text-slate-600 dark:text-slate-400',
    accentClass: 'text-slate-400',
  },
];

export function computeTenureDays(joinedAt: string): number {
  const ms = Date.parse(joinedAt);
  if (!Number.isFinite(ms)) return 0;
  return Math.max(0, Math.floor((Date.now() - ms) / 86_400_000));
}

export function computeActivityScore(stats: {
  joinedAt: string;
  threadCount: number;
  commentCount: number;
  chatCount: number;
  karmaPoints: number;
}): number {
  const days = computeTenureDays(stats.joinedAt);
  const tenureBonus = Math.min(240, Math.floor(days * 1.1));
  return (
    Math.max(0, stats.threadCount) * 12 +
    Math.max(0, stats.commentCount) * 4 +
    Math.max(0, stats.chatCount) * 2 +
    Math.max(0, stats.karmaPoints) +
    tenureBonus
  );
}

export function computeCommunityBadgeTier(stats: {
  joinedAt: string;
  threadCount: number;
  commentCount: number;
  chatCount: number;
  karmaPoints: number;
}): CommunityBadgeTier {
  const days = computeTenureDays(stats.joinedAt);
  const score = computeActivityScore(stats);

  if (days >= 180 && score >= 420) return 'Legenda Lantai Bursa';
  if (days >= 90 && score >= 220) return 'Sesepuh Pasar';
  if (days >= 30 && score >= 100) return 'Kontributor Andal';
  if ((days >= 7 && score >= 25) || score >= 45) return 'Trader Aktif';
  return 'Warga Baru';
}

export function getBadgeMeta(tier: CommunityBadgeTier | string): BadgeMetaInfo {
  return (
    COMMUNITY_BADGE_LADDER.find((item) => item.tier === tier) ||
    COMMUNITY_BADGE_LADDER[COMMUNITY_BADGE_LADDER.length - 1]
  );
}

export function formatTenureLabel(joinedAt: string): string {
  const days = computeTenureDays(joinedAt);
  if (days < 1) return 'Baru gabung';
  if (days < 30) return `${days} hari`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} bln`;
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  return remMonths > 0 ? `${years} thn ${remMonths} bln` : `${years} thn`;
}

export function formatRelativeTimeId(isoStr: string): string {
  const ts = Date.parse(isoStr);
  if (!Number.isFinite(ts)) return 'baru saja';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return 'baru saja';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m lalu`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}j lalu`;
  const diffDays = Math.floor(diffSec / 86400);
  if (diffDays < 30) return `${diffDays}h lalu`;
  return new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

export function avatarToneClass(tone: CommunityAvatarTone | string): string {
  switch (tone) {
    case 'emerald':
      return 'bg-emerald-600 text-white';
    case 'blue':
      return 'bg-sky-600 text-white';
    case 'amber':
      return 'bg-amber-600 text-white';
    case 'rose':
      return 'bg-rose-600 text-white';
    case 'indigo':
      return 'bg-indigo-600 text-white';
    default:
      return 'bg-slate-700 text-white';
  }
}

export function avatarToneFromHandle(handle: string): CommunityAvatarTone {
  const tones: CommunityAvatarTone[] = ['emerald', 'blue', 'amber', 'rose', 'indigo', 'slate'];
  let hash = 0;
  for (let i = 0; i < handle.length; i++) {
    hash = (hash * 31 + handle.charCodeAt(i)) >>> 0;
  }
  return tones[hash % tones.length];
}

export const COMMUNITY_CATEGORIES: CommunityCategory[] = [
  'Crypto & Web3',
  'Saham IDX',
  'Saham US',
  'Forex & Emas',
  'Analisa & Setup',
  'Curhat Trader',
];

export const DISCUSSION_ROOMS: Array<{
  id: DiscussionRoomId;
  label: string;
  topic: string;
}> = [
  {
    id: 'lantai-utama',
    label: '#lantai-utama',
    topic: 'Ngobrol bebas market, IHSG, crypto, sama kopi pagi',
  },
  {
    id: 'sinyal-crypto',
    label: '#sinyal-crypto',
    topic: 'Pantau BTC, ETH, SOL & altcoin setup real-time',
  },
  {
    id: 'saham-ihsg-us',
    label: '#saham-ihsg-us',
    topic: 'Diskusi emiten IDX, perbankan, & saham Nasdaq/US',
  },
  {
    id: 'curhat-margin',
    label: '#curhat-margin',
    topic: 'Tempat berbagi cerita kena SL, psikologi & risk management',
  },
];
