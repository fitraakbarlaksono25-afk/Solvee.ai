import type {
  MotionAiAccentColor,
  MotionAiHookKind,
  MotionAiVisualKind,
  OpuscarScene,
  OpuscarStyleDef,
  OpuscarSubtitleStyle,
  OpuscarWordTiming,
} from '../types/opuscar';
import { sanitizeOpuscarSvg } from './opuscarSvgSanitizer';

export interface MotionAiLook {
  bg: string;
  glow: string;
  ink: string;
  dark: boolean;
  card: string;
  cardLine: string;
  cardInk: string;
  disc: string;
  mark: string;
  markInk: string;
  accent: string;
  bar: string;
  badge: string;
  badgeInk: string;
  badgeLine: string;
  year: string;
  track: string;
}

export const MOTION_AI_COLOR_SCHEMES: Record<
  MotionAiAccentColor,
  { label: string; bg: string; glow: string; ink: string; dark: boolean }
> = {
  kuning: { label: 'Kuning', bg: '#ffb81c', glow: '#ffd76a', ink: '#17150f', dark: false },
  merah: { label: 'Merah', bg: '#e5484d', glow: '#ff7a7e', ink: '#ffffff', dark: true },
  biru: { label: 'Biru', bg: '#2f6fed', glow: '#6f9bff', ink: '#ffffff', dark: true },
  hijau: { label: 'Hijau', bg: '#18a058', glow: '#5fd394', ink: '#ffffff', dark: true },
  ungu: { label: 'Ungu', bg: '#7c4dff', glow: '#a98bff', ink: '#ffffff', dark: true },
  hitam: { label: 'Hitam', bg: '#17150f', glow: '#3a352a', ink: '#ffb81c', dark: true },
  krem: { label: 'Krem', bg: '#f6efe2', glow: '#ffffff', ink: '#17150f', dark: false },
};

const PREFIX_UNITS = new Set(['rp', 'us$', '$', 'rm', 's$']);

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const windowT = (t: number, start: number, end: number) =>
  end <= start ? (t >= start ? 1 : 0) : clamp01((t - start) / (end - start));
const easeInOutCubic = (x: number) =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const easeOutBackMotion = (x: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

function rrect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const parse = (h: string) => {
    const clean = h.replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const n = parseInt(full.slice(0, 6), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const [r1, g1, b1] = parse(hexA);
  const [r2, g2, b2] = parse(hexB);
  return `rgb(${Math.round(r1 * (1 - t) + r2 * t)},${Math.round(g1 * (1 - t) + g2 * t)},${Math.round(
    b1 * (1 - t) + b2 * t,
  )})`;
}

function isColorLight(color: string): boolean {
  if (!color.startsWith('#')) return false;
  const clean = color.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length < 6) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 155;
}

export function resolveMotionAiLook(
  style: OpuscarStyleDef,
  accentColorName?: MotionAiAccentColor,
): MotionAiLook {
  if (accentColorName && MOTION_AI_COLOR_SCHEMES[accentColorName]) {
    const c = MOTION_AI_COLOR_SCHEMES[accentColorName];
    return {
      bg: c.bg,
      glow: c.glow,
      ink: c.ink,
      dark: c.dark,
      card: '#ffffff',
      cardLine: c.dark ? 'rgba(255,255,255,0.16)' : 'rgba(23,21,15,0.12)',
      cardInk: '#17150f',
      disc: c.dark ? c.bg : '#17150f',
      mark: c.dark ? '#ffffff' : '#17150f',
      markInk: accentColorName === 'hitam' ? '#17150f' : c.bg,
      accent: c.dark ? '#ffb81c' : '#e5484d',
      bar: c.dark ? 'rgba(255,255,255,0.92)' : '#17150f',
      badge: '#17150f',
      badgeInk: '#ffb81c',
      badgeLine: '#ffffff',
      year: '#e5484d',
      track: c.dark ? 'rgba(255,255,255,0.16)' : 'rgba(23,21,15,0.12)',
    };
  }
  const p = style.palette;
  const dark = !isColorLight(p.bg);
  return {
    bg: p.bg,
    glow: p.bgSecondary,
    ink: p.ink,
    dark,
    card: p.surface.startsWith('#') ? p.surface : dark ? '#131b2b' : '#ffffff',
    cardLine: p.border,
    cardInk: p.ink,
    disc: p.accent,
    mark: p.accent,
    markInk: p.highlightText || (isColorLight(p.accent) ? '#0f172a' : '#ffffff'),
    accent: p.accent,
    bar: dark ? 'rgba(255,255,255,0.85)' : p.ink,
    badge: '#17150f',
    badgeInk: '#ffb81c',
    badgeLine: '#ffffff',
    year: p.accent,
    track: dark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.12)',
  };
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  family: string,
  weight: number | string,
  startPx: number,
  maxWidth: number,
  minPx = 28,
): number {
  let size = startPx;
  while (size > minPx) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 4;
  }
  ctx.font = `${weight} ${size}px ${family}`;
  return size;
}

function wrapLinesMax(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current);
      current = w;
      if (lines.length === maxLines) break;
    } else {
      current = candidate;
    }
  }
  if (lines.length < maxLines && current) lines.push(current);
  if (lines.length > maxLines) {
    const trimmed = lines.slice(0, maxLines);
    trimmed[maxLines - 1] = `${trimmed[maxLines - 1].replace(/\s*\S*$/, '')}…`;
    return trimmed;
  }
  return lines;
}

function parseIndoNumber(raw: string): { value: number; decimals: number } | null {
  const s = raw.trim();
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s) || /^\d{1,12}(,\d{1,2})?$/.test(s)) {
    const [intPart, decPart = ''] = s.split(',');
    return { value: Number(`${intPart.replace(/\./g, '')}.${decPart || '0'}`), decimals: decPart.length };
  }
  if (/^\d+(\.\d+)?$/.test(s)) {
    const parts = s.split('.');
    return { value: Number(s), decimals: parts[1]?.length || 0 };
  }
  return null;
}

function formatIndoNumber(val: number, decimals: number): string {
  const [intStr, decStr] = Math.abs(val).toFixed(decimals).split('.');
  const formattedInt = intStr.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${val < 0 ? '-' : ''}${formattedInt}${decStr ? `,${decStr}` : ''}`;
}

function formatAnimatedMetric(
  rawValue: string,
  unit: string,
  progress: number,
): { number: string; before: string; after: string } {
  const trimmed = rawValue.trim();
  const parsed = parseIndoNumber(trimmed);
  const cleanUnit = unit.trim();
  const isPrefix = PREFIX_UNITS.has(cleanUnit.toLowerCase());
  if (!parsed) {
    return {
      number: trimmed,
      before: isPrefix ? cleanUnit : '',
      after: isPrefix ? '' : cleanUnit,
    };
  }
  const scaled = progress >= 1 ? parsed.value : parsed.value * progress;
  return {
    number: formatIndoNumber(scaled, progress >= 1 ? parsed.decimals : Math.min(parsed.decimals, 1)),
    before: isPrefix ? cleanUnit : '',
    after: isPrefix ? '' : cleanUnit,
  };
}

// ---------------------------------------------------------------------------
// 1. SVG Top-Level Layer Splitter, Cartoon Rig Parser & Tight Ink Bounding Box
// ---------------------------------------------------------------------------
export interface ParsedSvgLayer {
  id: string;
  src: string;
}

interface ParsedSvgDescriptor {
  layers: ParsedSvgLayer[];
  viewBoxW: number;
  viewBoxH: number;
}

const svgSplitCache = new Map<string, ParsedSvgDescriptor>();
const svgImageCache = new Map<string, HTMLImageElement | null>();
const svgImagePending = new Set<string>();
const inkBoundsCache = new WeakMap<HTMLImageElement, [number, number, number, number]>();

function getOrLoadSvgLayerImage(src: string): HTMLImageElement | null {
  const hit = svgImageCache.get(src);
  if (hit !== undefined) return hit;
  if (!svgImagePending.has(src)) {
    svgImagePending.add(src);
    const img = new Image();
    img.onload = () => {
      svgImageCache.set(src, img);
      svgImagePending.delete(src);
    };
    img.onerror = () => {
      svgImageCache.set(src, null);
      svgImagePending.delete(src);
    };
    img.src = src;
  }
  return null;
}

export function splitSvgTopLayers(svgRaw: string, maxGroups = 7): ParsedSvgDescriptor {
  const clean = sanitizeOpuscarSvg(svgRaw) || svgRaw;
  const cacheKey = `${maxGroups}::${clean}`;
  const cached = svgSplitCache.get(cacheKey);
  if (cached) return cached;

  const openMatch = /^<svg\b[^>]*>/i.exec(clean);
  const viewBoxAttr =
    (openMatch && /viewBox="([\d.\s-]+)"/i.exec(openMatch[0])?.[1]) || '0 0 1000 1000';
  const vb = viewBoxAttr.trim().split(/\s+/).map(Number);
  const vbW = vb[2] || 1000;
  const vbH = vb[3] || 1000;
  const bodyStart = openMatch ? openMatch[0].length : 0;
  const bodyEnd = clean.lastIndexOf('</svg>');
  const inner = bodyEnd > bodyStart ? clean.slice(bodyStart, bodyEnd) : clean;

  const tagRe = /<(\/?)([A-Za-z][\w:-]*)([^>]*?)(\/?)>/g;
  const topBlocks: Array<{ tag: string; attrs: string; text: string }> = [];
  let depth = 0;
  let blockStart = 0;
  let activeMeta = { tag: '', attrs: '' };

  for (let m: RegExpExecArray | null; (m = tagRe.exec(inner)) !== null; ) {
    const isClose = Boolean(m[1]);
    const tag = m[2].toLowerCase();
    const attrs = m[3] || '';
    const selfClose = Boolean(m[4]);
    if (isClose) {
      depth--;
      if (depth === 0) {
        topBlocks.push({ ...activeMeta, text: inner.slice(blockStart, tagRe.lastIndex) });
      }
    } else {
      if (depth === 0) {
        blockStart = m.index;
        activeMeta = { tag, attrs };
      }
      if (selfClose) {
        if (depth === 0) {
          topBlocks.push({ ...activeMeta, text: inner.slice(blockStart, tagRe.lastIndex) });
        }
      } else {
        depth++;
      }
    }
  }

  const defsMarkup = topBlocks
    .filter((b) => b.tag === 'defs')
    .map((b) => b.text)
    .join('');
  const header = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="${vbW}" height="${vbH}">${defsMarkup}`;

  const rawGroups = topBlocks.filter(
    (b) => b.tag === 'g' && /<[a-z]/i.test(b.text.slice(b.text.indexOf('>') + 1)),
  );

  // Merge excess trailing groups into the final group so total <= maxGroups
  const mergedGroups =
    rawGroups.length > maxGroups
      ? [
          ...rawGroups.slice(0, maxGroups - 1),
          {
            tag: 'g',
            attrs: rawGroups[maxGroups - 1].attrs,
            text: `<g>${rawGroups
              .slice(maxGroups - 1)
              .map((g) => g.text)
              .join('')}</g>`,
          },
        ]
      : rawGroups;

  const layers: ParsedSvgLayer[] = mergedGroups.map((g, i) => {
    const idMatch = /\bid="([^"]+)"/i.exec(g.attrs);
    const id = idMatch?.[1] || `layer-${i + 1}`;
    const markup = `${header}${g.text}</svg>`;
    const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
    getOrLoadSvgLayerImage(src);
    return { id, src };
  });

  const result = { layers, viewBoxW: vbW, viewBoxH: vbH };
  svgSplitCache.set(cacheKey, result);
  return result;
}

export function preloadMotionAiSvgLayers(svgRaw: string): void {
  if (!svgRaw) return;
  const desc = splitSvgTopLayers(svgRaw, 7);
  desc.layers.forEach((l) => getOrLoadSvgLayerImage(l.src));
}

export function computeSvgInkBounds(img: HTMLImageElement): [number, number, number, number] {
  const hit = inkBoundsCache.get(img);
  if (hit) return hit;
  let bounds: [number, number, number, number] = [0, 0, 1, 1];
  try {
    const size = 96;
    const c =
      typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(size, size)
        : Object.assign(document.createElement('canvas'), { width: size, height: size });
    const ctx = c.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
    if (ctx) {
      ctx.drawImage(img, 0, 0, size, size);
      const data = ctx.getImageData(0, 0, size, size).data;
      let minX = size;
      let minY = size;
      let maxX = -1;
      let maxY = -1;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (data[(y * size + x) * 4 + 3] > 24) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX >= 0 && maxY >= 0) {
        bounds = [minX / size, minY / size, (maxX + 1) / size, (maxY + 1) / size];
      }
    }
  } catch {
    // cross-origin / fallback
  }
  inkBoundsCache.set(img, bounds);
  return bounds;
}

function drawCardShell(
  ctx: CanvasRenderingContext2D,
  look: MotionAiLook,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  hardShadow = false,
) {
  const rad = Math.min(radius, h / 2);
  if (hardShadow) {
    ctx.save();
    ctx.fillStyle = look.dark ? 'rgba(0,0,0,0.45)' : '#17150f';
    rrect(ctx, x + 10, y + 10, w, h, rad);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.20)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = look.card;
  rrect(ctx, x, y, w, h, rad);
  ctx.fill();
  ctx.restore();

  if (look.cardLine) {
    ctx.save();
    ctx.strokeStyle = look.cardLine;
    ctx.lineWidth = 4;
    rrect(ctx, x, y, w, h, rad);
    ctx.stroke();
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// 2. Layered Staggered SVG Stage (MotionAI `ilustrasi`)
// ---------------------------------------------------------------------------
export function drawMotionAiStaggeredSvgStage(
  ctx: CanvasRenderingContext2D,
  svgMarkup: string,
  fallbackImg: HTMLImageElement,
  look: MotionAiLook,
  cx: number,
  cy: number,
  cardW: number,
  cardH: number,
  localSec: number,
  animate: boolean,
): boolean {
  const desc = splitSvgTopLayers(svgMarkup, 7);
  const loadedLayers = desc.layers.map((l) => ({
    id: l.id,
    img: getOrLoadSvgLayerImage(l.src),
  }));
  const allReady = loadedLayers.length > 0 && loadedLayers.every((l) => Boolean(l.img && l.img.complete));
  const layersToDraw = allReady
    ? loadedLayers.map((l) => l.img!)
    : [fallbackImg];

  const cardSpring = animate ? easeOutBackMotion(windowT(localSec, 0, 0.45)) : 1;
  const radius = 32;

  ctx.save();
  ctx.globalAlpha = animate ? Math.min(1, windowT(localSec, 0, 0.25)) : 1;
  ctx.translate(cx, cy);
  ctx.scale(0.9 + 0.1 * cardSpring, 0.9 + 0.1 * cardSpring);
  ctx.translate(-cx, -cy);

  drawCardShell(ctx, look, cx - cardW / 2, cy - cardH / 2, cardW, cardH, radius);

  ctx.save();
  rrect(ctx, cx - cardW / 2, cy - cardH / 2, cardW, cardH, radius);
  ctx.clip();

  const boundsList = layersToDraw.map((img) => computeSvgInkBounds(img));
  const minX = Math.min(...boundsList.map((b) => b[0]));
  const minY = Math.min(...boundsList.map((b) => b[1]));
  const maxX = Math.max(...boundsList.map((b) => b[2]));
  const maxY = Math.max(...boundsList.map((b) => b[3]));
  const spanW = Math.max(0.15, maxX - minX);
  const spanH = Math.max(0.15, maxY - minY);
  const baseW = layersToDraw[0].naturalWidth || desc.viewBoxW || 900;
  const baseH = layersToDraw[0].naturalHeight || desc.viewBoxH || 900;
  const fitScale = Math.min((cardW * 0.87) / (spanW * baseW), (cardH * 0.85) / (spanH * baseH), 1.35);
  const drawW = baseW * fitScale;
  const drawH = baseH * fitScale;

  const zoom = animate ? 1 + 0.055 * easeInOutCubic(windowT(localSec, 1.4, 7.0)) : 1;
  const stageY = cy + (animate ? Math.sin(localSec * 1.4) * 5 : 0);

  ctx.translate(cx, stageY);
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -stageY);

  const originX = cx - ((minX + maxX) / 2) * drawW;
  const originY = stageY - ((minY + maxY) / 2) * drawH;

  layersToDraw.forEach((img, idx) => {
    const startAt = 0.28 + idx * 0.3;
    const dur = 0.48;
    const prog = animate ? windowT(localSec, startAt, startAt + dur) : 1;
    if (prog <= 0) return;

    const [lx, ty, rx, by] = boundsList[idx];
    const pivotX = originX + ((lx + rx) / 2) * drawW;
    const pivotY = originY + ((ty + by) / 2) * drawH;
    let sc = 0.42 + 0.58 * easeOutBackMotion(prog);
    if (animate && idx === layersToDraw.length - 1 && layersToDraw.length > 1 && prog >= 1) {
      sc *= 1 + 0.025 * Math.sin((localSec - startAt - dur) * 4);
    }
    ctx.save();
    ctx.globalAlpha = Math.min(1, prog * 2.4);
    ctx.translate(pivotX, pivotY + (1 - easeInOutCubic(prog)) * 36);
    ctx.scale(sc, sc);
    ctx.translate(-pivotX, -pivotY);
    ctx.drawImage(img, originX, originY, drawW, drawH);
    ctx.restore();
  });

  ctx.restore();
  ctx.restore();
  return true;
}

// ---------------------------------------------------------------------------
// 3. Skeletal Rigged Cartoon Character Animation (MotionAI `kartun`)
// ---------------------------------------------------------------------------
export function drawMotionAiCartoonRig(
  ctx: CanvasRenderingContext2D,
  svgMarkup: string,
  look: MotionAiLook,
  cx: number,
  baseY: number,
  charSize: number,
  localSec: number,
  animate: boolean,
): boolean {
  const desc = splitSvgTopLayers(svgMarkup, 12);
  const parts = desc.layers.map((l) => ({
    id: l.id.toLowerCase(),
    img: getOrLoadSvgLayerImage(l.src),
  }));
  const hasNamedParts = parts.some((p) =>
    ['body', 'head', 'eyes', 'mouth', 'arm-left', 'arm-right', 'legs'].includes(p.id),
  );
  if (!hasNamedParts || parts.some((p) => !p.img || !p.img.complete)) {
    return false;
  }

  const entrySpring = animate ? easeOutBackMotion(windowT(localSec, 0, 0.5)) : 1;
  const lt = animate ? localSec : 0;
  const xLeft = cx - charSize / 2;
  const yTop = baseY - charSize * 0.85;

  // Soft stage disc backdrop behind character
  ctx.save();
  ctx.globalAlpha = 0.9 * Math.min(1, windowT(localSec, 0, 0.3));
  ctx.fillStyle = isColorLight(look.card) ? look.card : '#fbf7ee';
  const discR = charSize * 0.44 * (0.85 + 0.15 * entrySpring);
  ctx.beginPath();
  ctx.ellipse(cx, baseY - charSize * 0.38, discR, discR, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(Math.max(0.01, entrySpring), Math.max(0.01, entrySpring));
  ctx.translate(-cx, -baseY);

  const partRect = (img: HTMLImageElement) => {
    const [l, t, r, b] = computeSvgInkBounds(img);
    return {
      l: xLeft + l * charSize,
      t: yTop + t * charSize,
      r: xLeft + r * charSize,
      b: yTop + b * charSize,
    };
  };

  const bounceY = animate ? Math.sin(lt * 3.2) * 9 : 0;
  const squashY = animate ? 1 + 0.012 * Math.sin(lt * 3.2 + 0.6) : 1;
  const headTilt = animate ? Math.sin(lt * 1.7) * 0.05 : 0;
  const armLeftRot = animate ? Math.sin(lt * 2.4) * 0.07 : 0;
  const armRightRot = animate ? Math.sin(lt * 5.2) * 0.16 * (0.65 + 0.35 * Math.sin(lt * 0.9)) : 0;
  const eyeScaleY = animate && lt % 3.1 > 2.96 ? 0.12 : 1;
  const mouthScaleY = animate ? 0.55 + 0.45 * Math.abs(Math.sin(lt * 9.5 + Math.sin(lt * 3.1) * 1.5)) : 1;

  const headImg = parts.find((p) => p.id === 'head')?.img ?? null;
  const headBox = headImg ? partRect(headImg) : null;
  const armRImg = parts.find((p) => p.id === 'arm-right')?.img ?? null;
  const armRBox = armRImg ? partRect(armRImg) : null;

  const rotateAround = (px: number, py: number, ang: number) => {
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.translate(-px, -py);
  };
  const scaleAround = (px: number, py: number, sx: number, sy: number) => {
    ctx.translate(px, py);
    ctx.scale(sx, sy);
    ctx.translate(-px, -py);
  };

  for (const { id, img } of parts) {
    if (!img) continue;
    const r = partRect(img);
    ctx.save();
    if (id === 'shadow') {
      scaleAround((r.l + r.r) / 2, (r.t + r.b) / 2, 1 - bounceY / 90, 1);
    } else if (id === 'back') {
      ctx.translate(0, animate ? Math.sin(lt * 1.4) * 6 : 0);
    } else if (id !== 'legs') {
      ctx.translate(0, bounceY);
      if (id === 'body') {
        scaleAround((r.l + r.r) / 2, r.b, 1, squashY);
      } else if (id === 'arm-left') {
        rotateAround(r.r - (r.r - r.l) * 0.15, r.t + 6, -armLeftRot);
      } else if ((id === 'arm-right' || id === 'front') && armRBox) {
        rotateAround(armRBox.l + (armRBox.r - armRBox.l) * 0.15, armRBox.t + 6, armRightRot);
      } else if ((id === 'head' || id === 'eyes' || id === 'mouth') && headBox) {
        rotateAround((headBox.l + headBox.r) / 2, headBox.b, headTilt);
        if (id === 'eyes') scaleAround((r.l + r.r) / 2, (r.t + r.b) / 2, 1, eyeScaleY);
        if (id === 'mouth') scaleAround((r.l + r.r) / 2, r.t, 1, mouthScaleY);
      }
    }
    ctx.drawImage(img, xLeft, yTop, charSize, charSize);
    ctx.restore();
  }

  ctx.restore();
  return true;
}

// ---------------------------------------------------------------------------
// 4. Full-Bleed Cinematic Parallax SVG Stage (MotionAI `sinematik`)
// ---------------------------------------------------------------------------
export function drawMotionAiCinematicParallax(
  ctx: CanvasRenderingContext2D,
  svgMarkup: string,
  fallbackImg: HTMLImageElement,
  look: MotionAiLook,
  W: number,
  H: number,
  localSec: number,
  animate: boolean,
): boolean {
  const desc = splitSvgTopLayers(svgMarkup, 7);
  const loaded = desc.layers.map((l) => getOrLoadSvgLayerImage(l.src));
  const ready = loaded.length > 0 && loaded.every((im) => Boolean(im && im.complete));
  const layers = ready ? (loaded as HTMLImageElement[]) : [fallbackImg];

  const totalLayers = Math.max(1, layers.length);
  const scaleBase = animate ? 1.03 + 0.065 * easeInOutCubic(Math.min(1, localSec / 8)) : 1.03;

  ctx.save();
  layers.forEach((img, i) => {
    const enterProg = animate ? windowT(localSec, 0.25 + i * 0.28, 0.72 + i * 0.28) : 1;
    if (enterProg <= 0) return;

    const imgAsp = (img.naturalWidth || W) / Math.max(1, img.naturalHeight || H);
    const cvsAsp = W / H;
    let drawW = W;
    let drawH = H;
    if (imgAsp > cvsAsp) {
      drawH = H;
      drawW = H * imgAsp;
    } else {
      drawW = W;
      drawH = W / imgAsp;
    }
    const ox = (W - drawW) / 2;
    const oy = (H - drawH) / 2;

    const depthRatio = totalLayers > 1 ? 0.4 + (i / (totalLayers - 1)) * 0.8 : 0.6;
    const driftX = animate ? Math.sin(localSec * 0.38) * 16 * depthRatio : 0;
    const layerScale = i > 0 ? 0.94 + 0.06 * easeInOutCubic(enterProg) : 1;
    const breath =
      animate && i === totalLayers - 1 && enterProg >= 1
        ? 1 + 0.015 * Math.sin((localSec - 1.2) * 3.2)
        : 1;

    ctx.save();
    ctx.globalAlpha = i === 0 ? 1 : Math.min(1, enterProg * 1.8);
    ctx.translate(W / 2 + driftX, H * 0.54 + (i > 0 ? (1 - easeInOutCubic(enterProg)) * 34 : 0));
    ctx.scale(scaleBase * layerScale * breath, scaleBase * layerScale * breath);
    ctx.translate(-W / 2, -H * 0.54);
    ctx.drawImage(img, ox, oy, drawW, drawH);
    ctx.restore();
  });

  // Top contrast scrim so headline remains legible on top of illustrated backgrounds
  const scrim = ctx.createLinearGradient(0, 0, 0, H * 0.46);
  scrim.addColorStop(0, hexToRgba(look.bg.startsWith('#') ? look.bg : '#0c1118', 0.9));
  scrim.addColorStop(0.58, hexToRgba(look.bg.startsWith('#') ? look.bg : '#0c1118', 0.62));
  scrim.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W, H * 0.46);
  ctx.restore();

  return true;
}

// ---------------------------------------------------------------------------
// 5. 9 MotionAI Procedural Infographic Visual Kinds Stage
// ---------------------------------------------------------------------------
export function drawMotionAiVisualKindStage(
  ctx: CanvasRenderingContext2D,
  scene: OpuscarScene,
  look: MotionAiLook,
  W: number,
  H: number,
  stageCenterY: number,
  stageWidth: number,
  stageHeight: number,
  localSec: number,
  fontDisplay: string,
  fontBody: string,
): boolean {
  const kind: MotionAiVisualKind = scene.visualKind || 'auto';
  if (kind === 'auto' || kind === 'ilustrasi' || kind === 'kartun' || kind === 'sinematik' || kind === 'foto') {
    return false;
  }

  const isWide = W > H;
  const xCenter = isWide ? W * 0.72 : W / 2;
  const items = (scene.items || []).filter(Boolean);
  const values = scene.values || [];
  const icons = scene.icons || [];

  ctx.save();

  if (kind === 'angka') {
    const rawNum = (scene.bigNumber || items[0] || '100').trim();
    const unit = (scene.unit || scene.bigNumberLabel || '').trim();
    const progress = easeInOutCubic(windowT(localSec, 0.2, 1.2));
    const parsed = parseIndoNumber(rawNum);
    const arcPct = unit === '%' && parsed ? Math.min(1, parsed.value / 100) : 1;
    const radius = Math.min(stageWidth, stageHeight) * 0.37;

    ctx.lineCap = 'round';
    ctx.lineWidth = isWide ? 24 : 32;
    ctx.strokeStyle = look.track;
    ctx.beginPath();
    ctx.arc(xCenter, stageCenterY, radius, 0, Math.PI * 2);
    ctx.stroke();

    if (progress > 0) {
      ctx.strokeStyle = look.accent;
      ctx.beginPath();
      ctx.arc(
        xCenter,
        stageCenterY,
        radius,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * arcPct * progress,
      );
      ctx.stroke();
    }

    const fmt = formatAnimatedMetric(rawNum, unit, progress);
    const pop = 1 + 0.08 * Math.sin(Math.PI * windowT(localSec, 1.2, 1.45));
    ctx.translate(xCenter, stageCenterY);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = look.ink;

    const mainStr = `${fmt.number}${fmt.after === '%' ? '%' : ''}`;
    const fullMetric = `${formatAnimatedMetric(rawNum, unit, 1).number}${fmt.after === '%' ? '%' : ''}`;
    const numFontPx = fitFontSize(ctx, fullMetric, fontDisplay, 900, Math.round(radius * 0.78), radius * 1.65, 52);
    const hasUnitAbove = Boolean(fmt.before);
    const hasUnitBelow = Boolean(fmt.after && fmt.after !== '%');
    const offsetY = hasUnitAbove ? 20 : hasUnitBelow ? -20 : 0;
    ctx.fillText(mainStr, 0, offsetY);

    ctx.globalAlpha = windowT(localSec, 0.2, 0.6);
    ctx.fillStyle = look.accent;
    if (hasUnitAbove) {
      fitFontSize(ctx, fmt.before, fontBody, 800, isWide ? 36 : 48, radius * 1.1, 24);
      ctx.fillText(fmt.before, 0, offsetY - numFontPx * 0.55 - 24);
    }
    if (hasUnitBelow) {
      fitFontSize(ctx, fmt.after, fontBody, 800, isWide ? 34 : 46, radius * 1.3, 24);
      ctx.fillText(fmt.after, 0, numFontPx * 0.55 + 22);
    }
    ctx.restore();
    return true;
  }

  if (kind === 'poin') {
    const list = (items.length ? items : [scene.headline, scene.subline || 'Langkah praktis']).slice(0, 4);
    const rowH = Math.min(138, (stageHeight - (list.length - 1) * 18) / Math.max(1, list.length));
    const cardW = Math.min(stageWidth, 860);
    const startY = stageCenterY - (list.length * rowH + (list.length - 1) * 18) / 2;
    const cardX = xCenter - cardW / 2;

    list.forEach((label, idx) => {
      const startAt = 0.2 + idx * 0.28;
      const p = windowT(localSec, startAt, startAt + 0.44);
      if (p <= 0) return;
      const slideX = (1 - easeOutBackMotion(p)) * 320;
      const ry = startY + idx * (rowH + 18);

      ctx.save();
      ctx.globalAlpha = Math.min(1, p * 2);
      ctx.translate(slideX, 0);
      drawCardShell(ctx, look, cardX, ry, cardW, rowH, 24);

      const discR = Math.min(44, rowH * 0.34);
      const discX = cardX + 26 + discR;
      const discY = ry + rowH / 2;
      ctx.fillStyle = look.disc;
      ctx.beginPath();
      ctx.arc(discX, discY, discR, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = `${Math.round(discR * 1.15)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(icons[idx] || ['✨', '⚡', '🎯', '🚀'][idx % 4], discX, discY + 2);

      ctx.fillStyle = look.cardInk;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      fitFontSize(ctx, label, fontBody, 700, Math.round(rowH * 0.34), cardW - (discR * 2 + 78), 24);
      ctx.fillText(label, discX + discR + 24, discY + 1);
      ctx.restore();
    });
    ctx.restore();
    return true;
  }

  if (kind === 'versus') {
    const leftText = items[0] || scene.objectLabel || 'Opsi A';
    const rightText = items[1] || 'Opsi B';
    const slideP = easeOutBackMotion(windowT(localSec, 0.18, 0.68));
    const alphaP = windowT(localSec, 0.18, 0.42);
    const gap = isWide ? 24 : 30;
    const cardW = Math.min(430, (stageWidth - gap) / 2);
    const cardH = Math.min(520, stageHeight * 0.85);
    const cardY = stageCenterY - cardH / 2;

    [0, 1].forEach((side) => {
      const cxSide = side === 0 ? xCenter - gap / 2 - cardW / 2 : xCenter + gap / 2 + cardW / 2;
      const dx = (side === 0 ? -520 : 520) * (1 - slideP);
      const label = side === 0 ? leftText : rightText;
      const ic = icons[side] || (side === 0 ? '⚡' : '🛡️');

      ctx.save();
      ctx.globalAlpha = alphaP;
      ctx.translate(dx, 0);
      drawCardShell(ctx, look, cxSide - cardW / 2, cardY, cardW, cardH, 32, true);

      ctx.font = `${Math.round(cardW * 0.42)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ic, cxSide, cardY + cardH * 0.38);

      ctx.fillStyle = look.cardInk;
      fitFontSize(ctx, label, fontBody, 800, Math.round(cardW * 0.12), cardW - 44, 24);
      const lines = wrapLinesMax(ctx, label, cardW - 44, 2);
      const lh = Math.round(cardW * 0.125);
      lines.forEach((line, li) => {
        ctx.fillText(line, cxSide, cardY + cardH * 0.74 + li * lh);
      });
      ctx.restore();
    });

    const vsProg = windowT(localSec, 0.68, 0.98);
    if (vsProg > 0) {
      const vsSpring = easeOutBackMotion(vsProg);
      const badgeR = isWide ? 48 : 74;
      ctx.save();
      ctx.translate(xCenter, stageCenterY - cardH * 0.06);
      ctx.rotate((-10 * Math.PI) / 180);
      ctx.scale(vsSpring, vsSpring);
      ctx.fillStyle = look.badge;
      ctx.beginPath();
      ctx.arc(0, 0, badgeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = isWide ? 6 : 9;
      ctx.strokeStyle = look.badgeLine;
      ctx.stroke();
      ctx.fillStyle = look.badgeInk;
      ctx.font = `900 ${Math.round(badgeR * 0.85)}px ${fontDisplay}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('VS', 0, 3);
      ctx.restore();
    }
    ctx.restore();
    return true;
  }

  if (kind === 'grafik') {
    const labels = (items.length ? items : ['Data A', 'Data B', 'Data C']).slice(0, 4);
    const nums = labels.map((_, i) => parseIndoNumber(values[i] || '')?.value ?? (i + 1) * 25);
    const maxVal = Math.max(...nums, 1);
    const unit = (scene.unit || '').trim();
    const rowStep = Math.min(188, stageHeight / Math.max(1, labels.length));
    const barH = Math.min(72, rowStep * 0.44);
    const leftX = xCenter - stageWidth / 2;
    const startY = stageCenterY - (labels.length * rowStep) / 2;
    const maxBarW = stageWidth * 0.6;

    labels.forEach((lbl, idx) => {
      const barStart = 0.25 + idx * 0.14;
      const anim = easeInOutCubic(windowT(localSec, barStart, barStart + 0.78));
      const fade = windowT(localSec, barStart - 0.12, barStart + 0.1);
      const ry = startY + idx * rowStep;

      ctx.save();
      ctx.globalAlpha = fade;
      ctx.fillStyle = look.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      fitFontSize(ctx, lbl, fontBody, 700, isWide ? 28 : 42, stageWidth - 20, 22);
      ctx.fillText(lbl, leftX, ry + 22);

      const barW = Math.max(24, maxBarW * (nums[idx] / maxVal) * anim);
      ctx.fillStyle = nums[idx] === maxVal ? look.accent : look.bar;
      rrect(ctx, leftX, ry + 54, barW, barH, Math.min(20, barH / 2));
      ctx.fill();

      const rawVal = values[idx] || String(nums[idx]);
      const fullFmt = formatAnimatedMetric(rawVal, unit, 1);
      const curFmt = formatAnimatedMetric(rawVal, unit, anim);
      const fullStr = `${fullFmt.before ? `${fullFmt.before} ` : ''}${fullFmt.number}${fullFmt.after === '%' ? '%' : fullFmt.after ? ` ${fullFmt.after}` : ''}`;
      const curStr = `${curFmt.before ? `${curFmt.before} ` : ''}${curFmt.number}${curFmt.after === '%' ? '%' : curFmt.after ? ` ${curFmt.after}` : ''}`;

      ctx.fillStyle = look.ink;
      fitFontSize(ctx, fullStr, fontDisplay, 900, isWide ? 34 : 52, stageWidth * 0.34, 24);
      ctx.fillText(curStr, leftX + barW + 18, ry + 54 + barH / 2 + 2);
      ctx.restore();
    });
    ctx.restore();
    return true;
  }

  if (kind === 'urutan') {
    const steps = (items.length ? items : [scene.headline, scene.subline || 'Tahap 2']).slice(0, 4);
    const stepH = Math.min(138, (stageHeight - (steps.length - 1) * 20) / Math.max(1, steps.length));
    const totalH = steps.length * stepH + (steps.length - 1) * 20;
    const startY = stageCenterY - totalH / 2;
    const leftX = xCenter - stageWidth / 2;
    const railX = leftX + 46;
    const centerYOf = (i: number) => startY + i * (stepH + 20) + stepH / 2;

    steps.forEach((text, i) => {
      const startAt = 0.22 + i * 0.32;
      const p = windowT(localSec, startAt, startAt + 0.38);
      if (p <= 0) return;

      if (i > 0) {
        const y0 = centerYOf(i - 1) + 34;
        const y1 = centerYOf(i) - 34;
        ctx.save();
        ctx.strokeStyle = look.mark;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(railX, y0);
        ctx.lineTo(railX, y0 + (y1 - y0) * easeInOutCubic(p));
        ctx.stroke();
        ctx.restore();
      }

      const nodeScale = easeOutBackMotion(p);
      ctx.save();
      ctx.translate(railX, centerYOf(i));
      ctx.scale(nodeScale, nodeScale);
      ctx.fillStyle = look.mark;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = look.markInk;
      ctx.font = `900 38px ${fontDisplay}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), 0, 2);
      ctx.restore();

      const cardX = railX + 54;
      const cardW = stageWidth - (cardX - leftX);
      const cardY = centerYOf(i) - stepH / 2;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p * 2);
      drawCardShell(ctx, look, cardX + (1 - easeOutBackMotion(p)) * 180, cardY, cardW, stepH, 22);
      ctx.translate((1 - easeOutBackMotion(p)) * 180, 0);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const yrMatch = /^(\d{3,4})\s+(.+)$/.exec(text);
      if (yrMatch) {
        ctx.fillStyle = look.year;
        ctx.font = `900 36px ${fontDisplay}`;
        ctx.fillText(yrMatch[1], cardX + 28, cardY + stepH * 0.32);
        ctx.fillStyle = look.cardInk;
        fitFontSize(ctx, yrMatch[2], fontBody, 700, 38, cardW - 56, 22);
        ctx.fillText(yrMatch[2], cardX + 28, cardY + stepH * 0.7);
      } else {
        ctx.fillStyle = look.cardInk;
        fitFontSize(ctx, text, fontBody, 700, 44, cardW - 56, 24);
        ctx.fillText(text, cardX + 28, cardY + stepH / 2 + 1);
      }
      ctx.restore();
    });
    ctx.restore();
    return true;
  }

  if (kind === 'kutipan') {
    const quoteText = items[0] || scene.headline;
    const words = quoteText.split(/\s+/).filter(Boolean);
    const maxW = Math.min(860, stageWidth);
    let qPx = isWide ? 48 : 74;
    let qLines: string[][] = [];
    for (; qPx >= 40; qPx -= 6) {
      ctx.font = `800 ${qPx}px ${fontDisplay}`;
      qLines = [];
      let cur: string[] = [];
      for (const w of words) {
        const test = [...cur, w].join(' ');
        if (cur.length && ctx.measureText(test).width > maxW) {
          qLines.push(cur);
          cur = [w];
        } else {
          cur.push(w);
        }
      }
      if (cur.length) qLines.push(cur);
      if (qLines.length <= 4) break;
    }

    const lineH = qPx * 1.18;
    const topY = stageCenterY - ((qLines.length - 1) * lineH) / 2;
    const qSpring = easeOutBackMotion(windowT(localSec, 0, 0.35));

    ctx.save();
    ctx.globalAlpha = 0.28 * Math.min(1, qSpring);
    ctx.fillStyle = look.accent;
    ctx.font = `900 ${isWide ? 180 : 260}px ${fontDisplay}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.translate(xCenter, topY - lineH * 0.8);
    ctx.scale(qSpring, qSpring);
    ctx.fillText('“', 0, 40);
    ctx.restore();

    ctx.font = `800 ${qPx}px ${fontDisplay}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const spaceW = ctx.measureText(' ').width;
    let wordIdx = 0;

    qLines.forEach((lineWords, li) => {
      const widths = lineWords.map((w) => ctx.measureText(w).width);
      const totalW = widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, lineWords.length - 1);
      let cursor = xCenter - totalW / 2;
      const ly = topY + li * lineH;
      lineWords.forEach((w, wi) => {
        const ws = 0.18 + wordIdx * 0.085;
        wordIdx++;
        const wp = easeInOutCubic(windowT(localSec, ws, ws + 0.24));
        if (wp > 0) {
          ctx.save();
          ctx.globalAlpha = wp;
          ctx.fillStyle = look.ink;
          ctx.fillText(w, cursor, ly + (1 - wp) * 26);
          ctx.restore();
        }
        cursor += widths[wi] + spaceW;
      });
    });

    const barP = easeInOutCubic(windowT(localSec, 0.18 + wordIdx * 0.085, 0.55 + wordIdx * 0.085));
    if (barP > 0) {
      ctx.fillStyle = look.accent;
      rrect(ctx, xCenter - 110 * barP, topY + qLines.length * lineH + 14, 220 * barP, 10, 5);
      ctx.fill();
    }
    ctx.restore();
    return true;
  }

  if (kind === 'chat') {
    const msgs = (items.length ? items : [scene.headline, scene.narration]).slice(0, 5);
    const winW = Math.min(860, stageWidth);
    const winH = Math.min(820, stageHeight);
    const winX = xCenter - winW / 2;
    const winY = stageCenterY - winH / 2;
    const openAlpha = easeInOutCubic(windowT(localSec, 0, 0.3));

    ctx.save();
    ctx.globalAlpha = openAlpha;
    ctx.fillStyle = look.dark ? 'rgba(0,0,0,0.32)' : 'rgba(255,255,255,0.68)';
    rrect(ctx, winX, winY, winW, winH, 28);
    ctx.fill();
    drawCardShell(ctx, look, winX, winY, winW, 112, 28);

    ctx.fillStyle = look.disc;
    ctx.beginPath();
    ctx.arc(winX + 66, winY + 56, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '46px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(scene.emoji || '💬', winX + 66, winY + 58);

    ctx.fillStyle = look.cardInk;
    ctx.textAlign = 'left';
    ctx.font = `800 34px ${fontBody}`;
    ctx.fillText(scene.objectLabel || 'Diskusi', winX + 120, winY + 42);
    ctx.globalAlpha = openAlpha * 0.65;
    ctx.font = `600 22px ${fontBody}`;
    ctx.fillText('online', winX + 120, winY + 76);
    ctx.restore();

    let fontPx = isWide ? 28 : 40;
    let lineH = Math.round(fontPx * 1.28);
    let bubbles: Array<{ ls: string[]; w: number; h: number; right: boolean }> = [];
    for (; fontPx >= 24; fontPx -= 3) {
      lineH = Math.round(fontPx * 1.28);
      ctx.font = `600 ${fontPx}px ${fontBody}`;
      bubbles = msgs.map((m, idx) => {
        const ls = wrapLinesMax(ctx, m, winW * 0.68, 3);
        const mw = Math.max(...ls.map((l) => ctx.measureText(l).width), 60);
        return { ls, w: mw + 48, h: ls.length * lineH + 34, right: idx % 2 === 1 };
      });
      if (bubbles.reduce((s, b) => s + b.h + 18, 0) <= winH - 140) break;
    }

    let cursorY = winY + 138;
    bubbles.forEach((b, idx) => {
      const popAt = 0.42 + idx * 0.82;
      const typing = windowT(localSec, popAt - 0.38, popAt);
      const pop = windowT(localSec, popAt, popAt + 0.34);
      const bx = b.right ? winX + winW - 26 - b.w : winX + 26;

      if (pop <= 0) {
        if (typing > 0 && typing < 1) {
          ctx.save();
          const tx = b.right ? winX + winW - 26 - 118 : winX + 26;
          ctx.fillStyle = b.right ? look.mark : look.card;
          rrect(ctx, tx, cursorY, 118, 60, 30);
          ctx.fill();
          for (let d = 0; d < 3; d++) {
            ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(localSec * 7 - d * 0.7));
            ctx.fillStyle = b.right ? look.markInk : look.cardInk;
            ctx.beginPath();
            ctx.arc(tx + 34 + d * 25, cursorY + 30, 7.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        return;
      }

      const sc = easeOutBackMotion(pop);
      const tailX = b.right ? bx + b.w : bx;
      ctx.save();
      ctx.globalAlpha = Math.min(1, pop * 2.5);
      ctx.translate(tailX, cursorY + b.h);
      ctx.scale(sc, sc);
      ctx.translate(-tailX, -(cursorY + b.h));
      ctx.fillStyle = b.right ? look.mark : look.card;
      rrect(ctx, bx, cursorY, b.w, b.h, 26);
      ctx.fill();
      if (!b.right && look.cardLine) {
        ctx.strokeStyle = look.cardLine;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.fillStyle = b.right ? look.markInk : look.cardInk;
      ctx.font = `600 ${fontPx}px ${fontBody}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      b.ls.forEach((line, li) => {
        ctx.fillText(line, bx + 24, cursorY + 17 + lineH / 2 + li * lineH);
      });
      ctx.restore();
      cursorY += b.h + 18;
    });
    ctx.restore();
    return true;
  }

  if (kind === 'checklist') {
    const list = (items.length ? items : [scene.headline, scene.subline || 'Siap dijalankan']).slice(0, 5);
    const rowH = Math.min(118, (stageHeight - (list.length - 1) * 18) / Math.max(1, list.length));
    const cardW = Math.min(860, stageWidth);
    const cardX = xCenter - cardW / 2;
    const startY = stageCenterY - (list.length * rowH + (list.length - 1) * 18) / 2;

    list.forEach((label, idx) => {
      const startAt = 0.22 + idx * 0.42;
      const p = windowT(localSec, startAt, startAt + 0.34);
      if (p <= 0) return;
      const checkP = easeInOutCubic(windowT(localSec, startAt + 0.22, startAt + 0.48));
      const ry = startY + idx * (rowH + 18);

      ctx.save();
      ctx.globalAlpha = Math.min(1, p * 2);
      ctx.translate((1 - easeOutBackMotion(p)) * 260, 0);
      drawCardShell(ctx, look, cardX, ry, cardW, rowH, 22);

      const boxSize = Math.min(54, rowH * 0.52);
      const bx = cardX + 34;
      const by = ry + rowH / 2 - boxSize / 2;
      ctx.lineWidth = 5;
      ctx.strokeStyle = look.mark;
      rrect(ctx, bx, by, boxSize, boxSize, 12);
      if (checkP > 0) {
        ctx.fillStyle = look.mark;
        ctx.save();
        ctx.globalAlpha = Math.min(1, p * 2) * Math.min(1, checkP * 1.4);
        ctx.fill();
        ctx.restore();
      }
      ctx.stroke();

      if (checkP > 0) {
        const p0x = bx + boxSize * 0.22;
        const p0y = by + boxSize * 0.53;
        const p1x = bx + boxSize * 0.43;
        const p1y = by + boxSize * 0.74;
        const p2x = bx + boxSize * 0.8;
        const p2y = by + boxSize * 0.29;
        const len1 = Math.hypot(p1x - p0x, p1y - p0y);
        const len2 = Math.hypot(p2x - p1x, p2y - p1y);
        const drawn = checkP * (len1 + len2);

        ctx.strokeStyle = look.markInk;
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(p0x, p0y);
        if (drawn <= len1) {
          const r = drawn / len1;
          ctx.lineTo(p0x + (p1x - p0x) * r, p0y + (p1y - p0y) * r);
        } else {
          ctx.lineTo(p1x, p1y);
          const r = (drawn - len1) / len2;
          ctx.lineTo(p1x + (p2x - p1x) * r, p1y + (p2y - p1y) * r);
        }
        ctx.stroke();
      }

      ctx.fillStyle = look.cardInk;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      fitFontSize(ctx, label, fontBody, 700, Math.round(rowH * 0.36), cardW - (boxSize + 92), 24);
      ctx.fillText(label, bx + boxSize + 28, ry + rowH / 2 + 1);
      ctx.restore();
    });
    ctx.restore();
    return true;
  }

  if (kind === 'emoji') {
    const emoji = scene.emoji || icons[0] || '✨';
    const sc = easeOutBackMotion(windowT(localSec, 0, 0.52));
    const bob = Math.sin(localSec * 1.7) * 14;
    const tilt = Math.sin(localSec * 1.1) * 0.035;
    const emSize = Math.min(stageWidth, stageHeight) * 0.56;

    // Emblem ring backdrop + ground shadow
    ctx.save();
    ctx.globalAlpha = Math.min(1, windowT(localSec, 0, 0.32));
    ctx.fillStyle = look.card;
    ctx.beginPath();
    ctx.arc(xCenter, stageCenterY, emSize * 0.54 * (0.85 + 0.15 * sc), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    const shCompress = 1 - bob / 140;
    ctx.beginPath();
    ctx.ellipse(xCenter, stageCenterY + emSize * 0.52, emSize * 0.36 * sc * shCompress, 26 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 14;
    ctx.translate(xCenter, stageCenterY - bob);
    ctx.rotate(tilt);
    ctx.scale(Math.max(0.01, sc), Math.max(0.01, sc));
    ctx.font = `${Math.round(emSize * 0.72)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 0, 6);
    ctx.restore();
    ctx.restore();
    return true;
  }

  ctx.restore();
  return false;
}

// ---------------------------------------------------------------------------
// 6. MotionAI 3-Second Top Hook Overlay (stiker, headline, tiktok, glitch...)
// ---------------------------------------------------------------------------
export function drawMotionAiHookOverlay(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  hookText: string | undefined,
  hookKind: MotionAiHookKind | undefined,
  hookColor: string | undefined,
  t: number,
) {
  const clean = (hookText || '').trim();
  if (!clean || !hookKind || hookKind === 'none' || t > 3.1) return;

  const isWide = W > H;
  const accentCol = hookColor || '#ffb81c';
  const entryP = clamp01(t / 0.25);
  const fadeOut = t > 2.65 ? clamp01((3.1 - t) / 0.45) : 1;
  const scalePop = t < 0.25 ? (entryP < 0.5 ? 0.8 : entryP < 0.9 ? 1.08 : 1) : 1;
  const dropY = hookKind === 'banner' ? (1 - entryP) * -45 : 0;
  const maxW = W * 0.84;
  const fontBase = isWide ? 36 : 52;

  ctx.save();
  ctx.globalAlpha = fadeOut;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.font = `900 ${fontBase}px "Plus Jakarta Sans", sans-serif`;
  const lines = wrapLinesMax(ctx, hookKind === 'headline' || hookKind === 'glitch' ? clean.toUpperCase() : clean, maxW, 2);
  const lh = fontBase * 1.24;
  const boxH = lines.length * lh + 26;
  const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width), 120);
  const yCenter = (isWide ? H * 0.14 : H * 0.13) + dropY;

  ctx.translate(W / 2, yCenter);
  ctx.scale(scalePop, scalePop);

  if (hookKind === 'stiker' || hookKind === 'banner') {
    const bw = maxLineW + 58;
    ctx.rotate((hookKind === 'stiker' ? -3.5 : -1.2) * (Math.PI / 180));
    if (hookKind === 'stiker') {
      ctx.shadowColor = 'rgba(0,0,0,0.34)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 8;
    } else {
      ctx.fillStyle = '#17150f';
      rrect(ctx, -bw / 2, -boxH / 2 + 8, bw, boxH, 14);
      ctx.fill();
    }
    ctx.fillStyle = accentCol;
    rrect(ctx, -bw / 2, -boxH / 2, bw, boxH, hookKind === 'stiker' ? 20 : 14);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    if (hookKind === 'stiker') {
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#17150f';
      ctx.stroke();
    }
    ctx.fillStyle = isColorLight(accentCol) ? '#17150f' : '#ffffff';
    lines.forEach((line, i) => {
      const ly = -boxH / 2 + 13 + lh / 2 + i * lh;
      ctx.fillText(line, 0, ly);
    });
  } else if (hookKind === 'tiktok') {
    lines.forEach((line, i) => {
      const lw = ctx.measureText(line).width + 42;
      const ly = -boxH / 2 + 13 + lh / 2 + i * lh;
      ctx.fillStyle = accentCol;
      rrect(ctx, -lw / 2, ly - lh / 2, lw, lh, 12);
      ctx.fill();
      ctx.fillStyle = isColorLight(accentCol) ? '#17150f' : '#ffffff';
      ctx.fillText(line, 0, ly + 2);
    });
  } else if (hookKind === 'headline') {
    lines.forEach((line, i) => {
      const ly = -boxH / 2 + 13 + lh / 2 + i * lh;
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#000000';
      ctx.strokeText(line, 0, ly);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(line, 0, ly);
    });
  } else if (hookKind === 'glitch') {
    const offsets = [[12, -5], [-9, 4], [7, 7], [-5, -3], [3, 1]];
    const frame = Math.floor(t * 20) % offsets.length;
    const [ox, oy] = t < 0.35 ? offsets[frame] : [4, 0];
    lines.forEach((line, i) => {
      const ly = -boxH / 2 + 13 + lh / 2 + i * lh;
      ctx.save();
      ctx.globalAlpha = fadeOut * 0.85;
      ctx.fillStyle = '#ff2e63';
      ctx.fillText(line, -ox, ly - oy);
      ctx.fillStyle = '#00e5ff';
      ctx.fillText(line, ox, ly + oy);
      ctx.restore();
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#000000';
      ctx.strokeText(line, 0, ly);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(line, 0, ly);
    });
  } else if (hookKind === 'ketik') {
    const full = lines.join(' ');
    const shownChars = entryP >= 1 ? full.length : Math.ceil(full.length * entryP);
    const bw = maxLineW + 52;
    ctx.fillStyle = hexToRgba('#0e0d0a', 0.9);
    rrect(ctx, -bw / 2, -boxH / 2, bw, boxH, 12);
    ctx.fill();
    ctx.font = `600 ${Math.round(fontBase * 0.78)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#ffffff';
    let rem = shownChars;
    lines.forEach((line, i) => {
      const slice = line.slice(0, Math.max(0, rem));
      const ly = -boxH / 2 + 13 + lh / 2 + i * lh;
      ctx.fillText(slice, 0, ly);
      rem -= line.length + 1;
    });
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 7. MotionAI 10 Viral Subtitle Presets (Dinamis, Hormozi, Bubble, Komik...)
// ---------------------------------------------------------------------------
export function renderMotionAiSubtitlePreset(
  ctx: CanvasRenderingContext2D,
  preset: OpuscarSubtitleStyle,
  wordTimings: OpuscarWordTiming[],
  activeIdx: number,
  clampedSec: number,
  W: number,
  H: number,
  subY: number,
): boolean {
  const isWide = W > H;
  const activeWord = wordTimings[activeIdx];
  if (!activeWord) return false;

  interface SubConfig {
    wordsPerPage: number;
    size: number;
    upper: boolean;
    italic: boolean;
    color: string;
    active: string;
    outline: string;
    stroke: number;
    shadow: 'none' | 'soft' | 'glow';
    bg: 'none' | 'line' | 'word' | 'active';
    bgColor: string;
    anim: 'none' | 'pop' | 'bounce' | 'naik' | 'fade';
    emphasisColor: string;
    font: string;
  }

  const baseScale = isWide ? 0.62 : 0.84;
  let cfg: SubConfig | null = null;

  switch (preset) {
    case 'dinamis':
      cfg = { wordsPerPage: 3, size: 78, upper: true, italic: false, color: '#ffffff', active: '#ffb81c', outline: '#000000', stroke: 14, shadow: 'none', bg: 'none', bgColor: '#0e0d0a', anim: 'pop', emphasisColor: '#ff6b4a', font: '"Plus Jakarta Sans", sans-serif' };
      break;
    case 'hormozi':
      cfg = { wordsPerPage: 2, size: 88, upper: true, italic: false, color: '#ffffff', active: '#ffe400', outline: '#000000', stroke: 14, shadow: 'soft', bg: 'none', bgColor: '#0e0d0a', anim: 'pop', emphasisColor: '#3ddc84', font: '"Bricolage Grotesque", "Plus Jakarta Sans", sans-serif' };
      break;
    case 'sorot':
      cfg = { wordsPerPage: 3, size: 72, upper: true, italic: false, color: '#ffffff', active: '#17150f', outline: '#000000', stroke: 9, shadow: 'none', bg: 'active', bgColor: '#ffb81c', anim: 'pop', emphasisColor: '#ffb81c', font: '"Plus Jakarta Sans", sans-serif' };
      break;
    case 'bubble':
      cfg = { wordsPerPage: 4, size: 60, upper: false, italic: false, color: '#17150f', active: '#ffb81c', outline: '#000000', stroke: 0, shadow: 'none', bg: 'word', bgColor: '#ffffff', anim: 'bounce', emphasisColor: '#ffb81c', font: '"Plus Jakarta Sans", sans-serif' };
      break;
    case 'anton':
      cfg = { wordsPerPage: 2, size: 96, upper: true, italic: false, color: '#ffffff', active: '#ff3b30', outline: '#000000', stroke: 12, shadow: 'none', bg: 'none', bgColor: '#0e0d0a', anim: 'naik', emphasisColor: '#ff3b30', font: '"Bricolage Grotesque", "Plus Jakarta Sans", sans-serif' };
      break;
    case 'komik':
      cfg = { wordsPerPage: 3, size: 84, upper: true, italic: false, color: '#ffe600', active: '#ffffff', outline: '#000000', stroke: 15, shadow: 'none', bg: 'none', bgColor: '#0e0d0a', anim: 'bounce', emphasisColor: '#ff3b30', font: '"Bricolage Grotesque", "Plus Jakarta Sans", sans-serif' };
      break;
    case 'neon':
      cfg = { wordsPerPage: 3, size: 74, upper: true, italic: true, color: '#ffffff', active: '#39ff88', outline: '#000000', stroke: 0, shadow: 'glow', bg: 'none', bgColor: '#0e0d0a', anim: 'fade', emphasisColor: '#ff4fd8', font: '"Plus Jakarta Sans", sans-serif' };
      break;
    case 'gaming':
      cfg = { wordsPerPage: 3, size: 76, upper: true, italic: true, color: '#ffffff', active: '#00e5ff', outline: '#000000', stroke: 13, shadow: 'glow', bg: 'none', bgColor: '#0e0d0a', anim: 'pop', emphasisColor: '#ff2e63', font: '"Plus Jakarta Sans", sans-serif' };
      break;
    case 'spidol':
      cfg = { wordsPerPage: 3, size: 70, upper: false, italic: false, color: '#ffffff', active: '#ffb81c', outline: '#000000', stroke: 10, shadow: 'none', bg: 'none', bgColor: '#0e0d0a', anim: 'naik', emphasisColor: '#ff6b4a', font: '"Plus Jakarta Sans", sans-serif' };
      break;
    case 'podcast':
      cfg = { wordsPerPage: 5, size: 48, upper: false, italic: false, color: '#ffffff', active: '#ffb81c', outline: '#000000', stroke: 0, shadow: 'soft', bg: 'none', bgColor: '#0e0d0a', anim: 'fade', emphasisColor: '#ffb81c', font: '"Plus Jakarta Sans", sans-serif' };
      break;
    default:
      return false;
  }

  const chunkStart = Math.floor(activeIdx / cfg.wordsPerPage) * cfg.wordsPerPage;
  const pageWords = wordTimings.slice(chunkStart, chunkStart + cfg.wordsPerPage);
  const pxSize = Math.round(cfg.size * baseScale);
  const fontSpec = `${cfg.italic ? 'italic ' : ''}900 ${pxSize}px ${cfg.font}`;

  ctx.save();
  ctx.font = fontSpec;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  const padBox = cfg.bg === 'word' || cfg.bg === 'active' ? Math.round(pxSize * 0.24) : 0;
  const spaceW = ctx.measureText(' ').width + (padBox > 0 ? padBox * 1.4 : Math.round(cfg.stroke * 0.4));
  const labels = pageWords.map((w) => (cfg.upper ? w.word.toUpperCase() : w.word));
  const widths = labels.map((l) => ctx.measureText(l).width);
  const rawTotalW = widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, labels.length - 1);
  const fit = Math.min(1, (W * 0.88) / Math.max(1, rawTotalW + padBox * 2 * labels.length));

  const elapsedActive = Math.max(0, clampedSec - activeWord.startSec);
  const stepPhase = elapsedActive < 0.05 ? 2 : elapsedActive < 0.11 ? 1 : 0;

  let cursorX = W / 2 - (rawTotalW * fit) / 2;
  labels.forEach((lbl, i) => {
    const isActive = chunkStart + i === activeIdx;
    const isEmphasis = /\d|%|\$|^rp/i.test(lbl) || lbl.length >= 8;
    const ww = widths[i] * fit;

    let animScale = 1;
    let animDy = 0;
    let tintMix = 1;
    if (isActive) {
      if (cfg.anim === 'pop') animScale = [1, 1.1, 1.22][stepPhase];
      else if (cfg.anim === 'bounce') {
        animScale = [1, 1.03, 1.07][stepPhase];
        animDy = [0, -7, -16][stepPhase] * baseScale;
      } else if (cfg.anim === 'naik') {
        animDy = [0, 5, 14][stepPhase] * baseScale;
        tintMix = [1, 0.78, 0.55][stepPhase];
      } else if (cfg.anim === 'fade') {
        tintMix = [1, 0.66, 0.33][stepPhase];
      }
    }

    const baseCol = isEmphasis && cfg.emphasisColor ? cfg.emphasisColor : cfg.color;
    let inkCol = baseCol;
    if (isActive && cfg.bg !== 'word') {
      inkCol = tintMix < 1 ? lerpHex(baseCol, cfg.active, tintMix) : cfg.active;
    }

    ctx.save();
    ctx.translate(cursorX + ww / 2, subY + animDy);
    ctx.scale(animScale * fit, animScale * fit);
    ctx.font = fontSpec;
    ctx.textAlign = 'center';

    const drawPill = cfg.bg === 'word' || (cfg.bg === 'active' && isActive);
    if (drawPill) {
      const fillCol =
        cfg.bg === 'word' && isActive
          ? tintMix < 1
            ? lerpHex(cfg.bgColor, cfg.active, tintMix)
            : cfg.active
          : cfg.bgColor;
      ctx.fillStyle = fillCol;
      rrect(ctx, -widths[i] / 2 - padBox, -pxSize * 0.64, widths[i] + padBox * 2, pxSize * 1.28, pxSize * 0.24);
      ctx.fill();
    }

    if (cfg.shadow === 'soft') {
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 4;
    } else if (cfg.shadow === 'glow') {
      ctx.shadowColor = isActive ? cfg.active : inkCol;
      ctx.shadowBlur = pxSize * 0.32;
    }

    if (cfg.stroke > 0 && !drawPill) {
      ctx.lineWidth = cfg.stroke * baseScale;
      ctx.strokeStyle = cfg.outline;
      ctx.strokeText(lbl, 0, 0);
      ctx.shadowColor = 'transparent';
    }

    ctx.fillStyle = inkCol;
    ctx.fillText(lbl, 0, 0);
    ctx.restore();

    cursorX += ww + spaceW * fit;
  });

  ctx.restore();
  return true;
}
