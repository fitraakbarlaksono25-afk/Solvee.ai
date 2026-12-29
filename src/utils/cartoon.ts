/**
 * cartoon.ts — Modul Karakter & Efek Kartun 2D/3D (cartoon-short-kit & toon.ts)
 * Mengintegrasikan pustaka Pen, blob superellips kepala, garis tepi plum asimetris,
 * busana tentara, bangsawan, warga, dan Romawi, serta efek animasi kartun.
 */

import * as ToonBase from './toon';

// Re-export semua konstanta, tipe, dan kelas inti dari toon.ts
export * from './toon';

export const STEEL = '#aeb6bf';
export const BRASS = '#d9a845';
export const LEATHER = '#7a4a2a';

export interface RomanOutfit {
  tunic: string;
  cape?: string;
  skin: string;
  helmet?: boolean | 'old';
  armor?: boolean;
  spear?: boolean;
  shield?: boolean;
  beard?: string;
  brows?: string;
  toga?: string;
  hair?: string;
  stout?: boolean;
  dress?: string;
  cap?: string;
  apron?: string;
  moustache?: string;
  moss?: boolean;
}

export const ROMAN_OUTFITS: Record<string, RomanOutfit> = {
  legion: {
    tunic: '#b8322f',
    cape: '#8f2228',
    skin: ToonBase.SKIN,
    helmet: true,
    armor: true,
    spear: true,
    shield: true,
  },
  old: {
    tunic: '#9c4a3c',
    cape: '#6e3330',
    skin: '#f3d6bb',
    helmet: 'old',
    armor: true,
    spear: true,
    shield: false,
    beard: '#f4f1ea',
    brows: '#f4f1ea',
  },
  toga: {
    tunic: '#f1ead8',
    skin: '#f5c9a0',
    toga: '#6b3c8f',
    hair: '#3b2a20',
    stout: true,
  },
  civA: { tunic: '#4f7fb8', skin: '#f5c9a0', hair: '#5a3b2a' },
  civB: { tunic: '#d9a441', skin: ToonBase.SKIN, hair: '#2b211c', dress: '#c25a7a' },
  civC: { tunic: '#5d8a3a', skin: '#c99067', hair: '#1e1714', stout: true },
  workA: { tunic: '#8a5d3b', skin: '#f5c9a0', cap: '#c2733a', apron: '#d8c9a6' },
  workB: { tunic: '#3f6a6f', skin: '#ecd0b6', cap: '#5b4a8a', moustache: '#4a3020' },
};

export interface RomanFrontOpts {
  expr?: string;
  blink?: number;
  look?: number;
  facing?: number;
  seed?: number;
  L?: string;
  R?: string;
  tilt?: number;
  headTilt?: number;
  bob?: number;
  nohelmet?: boolean;
  light?: number;
  web?: boolean;
  step?: number;
  wv?: number;
  lift?: number;
  swirl?: number;
}

/** Gambar karakter dengan gaya cartoon.ts / toon.ts pada kanvas 2D standar */
export function drawToonCharacter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  role: string,
  opts: {
    expr?: string;
    facing?: number;
    pose?: string;
    light?: number;
    blink?: number;
    seed?: number;
  } = {},
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const pen = new ToonBase.Pen(ctx);
  const expr = (opts.expr as ToonBase.Expr) || 'neutral';
  const facing = opts.facing ?? 0;
  const pose = opts.pose || 'stand';
  const seed = opts.seed ?? 3;
  const light = opts.light ?? (-120 * Math.PI) / 180;
  const blink = opts.blink ?? 0;

  // Pilih busana sesuai role
  let outfit: ToonBase.Outfit;
  switch (role) {
    case 'guard':
    case 'legion':
      outfit = ToonBase.RIFLEMAN;
      break;
    case 'emperor':
    case 'officer':
      outfit = ToonBase.OFFICER;
      break;
    case 'scholar':
    case 'scientist':
    case 'inventor':
      outfit = ToonBase.PARENT;
      break;
    case 'kid':
      outfit = ToonBase.KID;
      break;
    case 'merchant':
      outfit = ToonBase.townsfolk(1);
      break;
    case 'villager':
    default:
      outfit = ToonBase.townsfolk(0);
      break;
  }

  const facingVal: -1 | 0 | 1 = facing > 0 ? 1 : facing < 0 ? -1 : 0;
  const modeVal = pose === 'run' ? 'march' : 'stand';
  const waveVal = pose === 'wave' ? 0.8 : undefined;

  try {
    ToonBase.bodyFront(pen, outfit, {
      expr,
      mode: modeVal,
      wave: waveVal,
      facing: facingVal,
      light,
      blink,
      seed,
    });
  } catch {
    ToonBase.bodyFront(pen, outfit, {
      expr: 'neutral',
      mode: 'stand',
      facing: 0,
      light,
      blink: 0,
      seed: 1,
    });
  }

  ctx.restore();
}

/** Helper untuk menghitung pusat kepala karakter */
export const headCenter = (seed = 3) => {
  const H = ToonBase.headBlob(seed, 118, 0);
  const HH = 2 * H.b;
  return 975 - 1.38 * HH - 1.08 * HH - H.b;
};
