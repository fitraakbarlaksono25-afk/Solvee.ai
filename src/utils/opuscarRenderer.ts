import { getOpuscarStyleBySlug } from '../data/opuscarCatalog';
import { KARAOKE_FILL_CYCLE } from '../data/studioPresets';
import {
  drawMotionAiCartoonRig,
  drawMotionAiCinematicParallax,
  drawMotionAiHookOverlay,
  drawMotionAiStaggeredSvgStage,
  drawMotionAiVisualKindStage,
  renderMotionAiSubtitlePreset,
  resolveMotionAiLook,
  splitSvgTopLayers,
} from './motionAiCanvasEngine';
import { renderReferenceVideoFrame } from './opuscarReferenceRenderer';
import type {
  MotionAiVisualKind,
  OpuscarAspect,
  OpuscarFilmProject,
  OpuscarObjectId,
  OpuscarScene,
  OpuscarStyleDef,
  OpuscarSubtitleStyle,
} from '../types/opuscar';

export function getAspectDimensions(aspect: OpuscarAspect, hd = false): { w: number; h: number } {
  if (aspect === '16:9') return hd ? { w: 1280, h: 720 } : { w: 960, h: 540 };
  if (aspect === '1:1') return hd ? { w: 1080, h: 1080 } : { w: 720, h: 720 };
  return hd ? { w: 1080, h: 1920 } : { w: 720, h: 1280 };
}

export interface OpuscarBurst {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  age: number; // seconds since spawn (0..0.9)
  color?: string;
}

export interface OpuscarRenderOptions {
  energy?: 'calm' | 'dynamic' | 'extreme';
  layoutMode?: 'auto' | 'cinematic' | 'card';
  pointerX?: number; // -1..1 parallax tilt
  pointerY?: number; // -1..1 parallax tilt
  bursts?: OpuscarBurst[];
  subtitleStyle?: OpuscarSubtitleStyle;
  logoImage?: HTMLImageElement | null;
  photoImages?: HTMLImageElement[];
  customSvgImages?: Record<string, HTMLImageElement>;
}

function easeOutCubic(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(x: number, overshoot = 1.65): number {
  const t = Math.max(0, Math.min(1, x));
  return 1 + (overshoot + 1) * Math.pow(t - 1, 3) + overshoot * Math.pow(t - 1, 2);
}

function easeInCubic(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * t;
}

function easeSwissSnap(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function animateBigNumberText(raw: string, progress: number): string {
  const p = easeOutCubic(progress);
  if (p >= 0.99) return raw;
  const m = raw.match(/^([^0-9\-]*)(\-?\d+(?:[.,]\d+)?)(.*)$/);
  if (!m) return raw;
  const [, prefix, numStr, suffix] = m;
  const hasComma = numStr.includes(',');
  const normalized = parseFloat(numStr.replace(',', '.'));
  if (!Number.isFinite(normalized)) return raw;
  const val = normalized * p;
  const decimals = numStr.includes('.') || hasComma ? 1 : 0;
  const formatted = decimals > 0 ? val.toFixed(decimals) : String(Math.round(val));
  return `${prefix}${hasComma ? formatted.replace('.', ',') : formatted}${suffix}`;
}

function drawKineticParticles(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  style: OpuscarStyleDef,
  energyMul: number,
  px: number,
  py: number,
) {
  const p = style.palette;
  const count = energyMul > 1.25 ? 24 : energyMul > 0.7 ? 16 : 9;
  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const seed = i * 7.31 + 1.9;
    const depth = 0.4 + seededRand(seed + 1) * 1.1;
    const speedY = (14 + seededRand(seed + 2) * 32) * energyMul;
    const baseX = seededRand(seed + 3) * W;
    const baseY = seededRand(seed + 4) * H;
    const x = ((baseX + Math.sin(t * (0.7 + depth * 0.4) + seed) * 28 * energyMul + px * 26 * depth) % W + W) % W;
    const y = ((baseY - t * speedY + py * 18 * depth) % H + H) % H;
    const size = (3.5 + seededRand(seed + 5) * 8) * (0.85 + 0.25 * Math.sin(t * 2.5 + seed));
    const rot = t * (0.6 + seededRand(seed + 6) * 1.4) * (i % 2 === 0 ? 1 : -1);
    const col = i % 3 === 0 ? p.accent : i % 3 === 1 ? p.accentSecondary : p.ink;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = (i % 3 === 2 ? 0.1 : 0.22) * Math.min(1.2, 0.7 + energyMul * 0.4);
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    const shape = i % 4;
    if (shape === 0) {
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 1) {
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.8, 0, Math.PI * 2);
      ctx.stroke();
    } else if (shape === 2) {
      ctx.beginPath();
      ctx.moveTo(0, -size);
      ctx.lineTo(size * 0.65, 0);
      ctx.lineTo(0, size);
      ctx.lineTo(-size * 0.65, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(-size * 0.8, -1.6, size * 1.6, 3.2);
      ctx.fillRect(-1.6, -size * 0.8, 3.2, size * 1.6);
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawSpeedLines(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  maxR: number,
  t: number,
  alpha: number,
  color: string,
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  const rays = 20;
  for (let i = 0; i < rays; i += 1) {
    const ang = (i * Math.PI * 2) / rays + Math.sin(t * 2 + i) * 0.04;
    const inner = maxR * (0.44 + seededRand(i * 3.1 + Math.floor(t * 14)) * 0.14);
    const outer = maxR * (0.86 + seededRand(i * 5.7) * 0.24);
    ctx.lineWidth = i % 2 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
    ctx.lineTo(Math.cos(ang) * outer, Math.sin(ang) * outer);
    ctx.stroke();
  }
  ctx.restore();
}

function drawInteractiveBursts(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  bursts: OpuscarBurst[] | undefined,
  accent: string,
  secondary: string,
) {
  if (!bursts || !bursts.length) return;
  ctx.save();
  for (const b of bursts) {
    if (b.age < 0 || b.age > 0.9) continue;
    const p = b.age / 0.9;
    const ease = easeOutCubic(p);
    const bx = b.x * W;
    const by = b.y * H;
    const ringR = 14 + ease * Math.min(W, H) * 0.18;
    ctx.globalAlpha = (1 - p) * 0.85;
    ctx.strokeStyle = b.color || accent;
    ctx.lineWidth = Math.max(1.5, 8 * (1 - p));
    ctx.beginPath();
    ctx.arc(bx, by, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // Secondary trailing ring
    if (p > 0.08) {
      ctx.globalAlpha = (1 - p) * 0.45;
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 3 * (1 - p);
      ctx.beginPath();
      ctx.arc(bx, by, ringR * 0.68, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Spark particles radiating outward
    const sparks = 14;
    for (let i = 0; i < sparks; i += 1) {
      const ang = (i * Math.PI * 2) / sparks + b.x * 5;
      const dist = 16 + ease * (110 + (i % 3) * 48);
      const sx = bx + Math.cos(ang) * dist;
      const sy = by + Math.sin(ang) * dist + p * p * 36;
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = i % 2 === 0 ? accent : '#facc15';
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1.5, (1 - p) * (i % 2 === 0 ? 7 : 5)), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function getFont(style: OpuscarStyleDef): string {
  if (style.fontRole === 'mono') return '"JetBrains Mono", ui-monospace, monospace';
  if (style.fontRole === 'bricolage') return '"Bricolage Grotesque", "Plus Jakarta Sans", system-ui, sans-serif';
  if (style.fontRole === 'dm') return '"DM Sans", system-ui, sans-serif';
  return '"Plus Jakarta Sans", system-ui, sans-serif';
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// ---------------------------------------------------------------------------
// 1. Style-Native Procedural Backgrounds & Material Passes
// ---------------------------------------------------------------------------
function drawStyleBackground(
  ctx: CanvasRenderingContext2D,
  style: OpuscarStyleDef,
  W: number,
  H: number,
  t: number,
  showGrain: boolean,
) {
  const p = style.palette;
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);

  switch (style.engine) {
    case 'editorial-iso': {
      const g1 = ctx.createRadialGradient(W * 0.5, H * 0.36, 20, W * 0.5, H * 0.36, Math.max(W, H) * 0.55);
      g1.addColorStop(0, 'rgba(254, 240, 138, 0.35)');
      g1.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, W, H);

      const g2 = ctx.createRadialGradient(W * 0.8, H * 0.68, 20, W * 0.8, H * 0.68, Math.max(W, H) * 0.45);
      g2.addColorStop(0, 'rgba(186, 230, 253, 0.25)');
      g2.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = p.grid;
      ctx.lineWidth = 1.2;
      const step = Math.round(Math.min(W, H) / 14);
      for (let x = step; x < W; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = step; y < H; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      break;
    }

    case 'blueprint': {
      const grad = ctx.createRadialGradient(W * 0.5, H * 0.45, 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      grad.addColorStop(0, p.bgSecondary);
      grad.addColorStop(1, p.bg);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Minor + major engineering drafting grid
      const minor = 28;
      for (let x = 0; x < W; x += minor) {
        ctx.strokeStyle = x % (minor * 4) === 0 ? 'rgba(219,234,254,0.22)' : p.grid;
        ctx.lineWidth = x % (minor * 4) === 0 ? 1.5 : 0.8;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += minor) {
        ctx.strokeStyle = y % (minor * 4) === 0 ? 'rgba(219,234,254,0.22)' : p.grid;
        ctx.lineWidth = y % (minor * 4) === 0 ? 1.5 : 0.8;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      // Double architectural drafting border
      ctx.strokeStyle = 'rgba(219,234,254,0.65)';
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 24, W - 48, H - 48);
      ctx.lineWidth = 1;
      ctx.strokeRect(32, 32, W - 64, H - 64);
      // Registration corner crosshairs
      [
        [24, 24],
        [W - 24, 24],
        [24, H - 24],
        [W - 24, H - 24],
      ].forEach(([cx, cy]) => {
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy);
        ctx.lineTo(cx + 10, cy);
        ctx.moveTo(cx, cy - 10);
        ctx.lineTo(cx, cy + 10);
        ctx.stroke();
      });
      break;
    }

    case 'swiss-motion': {
      // Strict flat matte page + crisp white paper sheet + hairline grid (zero gradients/shadows!)
      const m = Math.round(W * 0.045);
      ctx.fillStyle = p.bgSecondary;
      ctx.fillRect(m, m, W - m * 2, H - m * 2);

      ctx.strokeStyle = p.grid;
      ctx.lineWidth = 1;
      const cols = 6;
      const cw = (W - m * 2) / cols;
      for (let i = 0; i <= cols; i += 1) {
        const x = m + i * cw;
        ctx.beginPath();
        ctx.moveTo(x, m);
        ctx.lineTo(x, H - m);
        ctx.stroke();
      }
      const rows = 10;
      const rh = (H - m * 2) / rows;
      for (let j = 0; j <= rows; j += 1) {
        const y = m + j * rh;
        ctx.beginPath();
        ctx.moveTo(m, y);
        ctx.lineTo(W - m, y);
        ctx.stroke();
      }
      // Signature Swiss signal bar along left margin
      ctx.fillStyle = p.accent;
      ctx.fillRect(m, m, 10, H * 0.14);
      break;
    }

    case 'ascii-crt': {
      const grad = ctx.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      grad.addColorStop(0, p.bgSecondary);
      grad.addColorStop(1, p.bg);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Ambient drifting ASCII matrix field (sparse dim phosphor dots)
      ctx.font = '14px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(255, 170, 51, 0.09)';
      const glyphs = ['.', ':', '+', '-', '=', '·'];
      const cellX = 24;
      const cellY = 24;
      for (let y = 20; y < H; y += cellY) {
        for (let x = 14; x < W; x += cellX) {
          const r = seededRand(x * 0.13 + y * 0.37 + Math.floor(t * 2) * 0.7);
          if (r > 0.78) {
            ctx.fillText(glyphs[Math.floor(r * glyphs.length) % glyphs.length], x, y);
          }
        }
      }
      break;
    }

    case 'chalkboard': {
      const grad = ctx.createRadialGradient(W * 0.35, H * 0.25, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
      grad.addColorStop(0, p.bgSecondary);
      grad.addColorStop(1, p.bg);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Painted faint chalk guide grid
      ctx.strokeStyle = p.grid;
      ctx.lineWidth = 1;
      for (let x = 80; x < W - 40; x += 80) {
        ctx.beginPath();
        ctx.moveTo(x, 40);
        ctx.lineTo(x, H - 40);
        ctx.stroke();
      }
      for (let y = 80; y < H - 40; y += 80) {
        ctx.beginPath();
        ctx.moveTo(40, y);
        ctx.lineTo(W - 40, y);
        ctx.stroke();
      }
      // Subtle wooden classroom frame border
      ctx.strokeStyle = '#785032';
      ctx.lineWidth = 22;
      ctx.strokeRect(11, 11, W - 22, H - 22);
      ctx.strokeStyle = '#a0724c';
      ctx.lineWidth = 3;
      ctx.strokeRect(22, 22, W - 44, H - 44);
      break;
    }

    case 'risograph': {
      // Unbleached warm paper + visible halftone dot clusters + registration marks
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, W, H);

      // Top-right coral halftone circle blob
      ctx.fillStyle = `${p.accent}22`;
      const cx1 = W * 0.82;
      const cy1 = H * 0.16;
      for (let y = -160; y <= 160; y += 16) {
        for (let x = -160; x <= 160; x += 16) {
          const d = Math.hypot(x, y);
          if (d < 150) {
            ctx.beginPath();
            ctx.arc(cx1 + x, cy1 + y, (1 - d / 160) * 6.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      // Bottom-left teal halftone circle blob
      ctx.fillStyle = `${p.accentSecondary}24`;
      const cx2 = W * 0.18;
      const cy2 = H * 0.84;
      for (let y = -150; y <= 150; y += 16) {
        for (let x = -150; x <= 150; x += 16) {
          const d = Math.hypot(x, y);
          if (d < 145) {
            ctx.beginPath();
            ctx.arc(cx2 + x, cy2 + y, (1 - d / 155) * 6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      // Corner print registration targets
      [
        [36, 36],
        [W - 36, 36],
        [36, H - 36],
        [W - 36, H - 36],
      ].forEach(([rx, ry]) => {
        ctx.strokeStyle = p.ink;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(rx, ry, 8, 0, Math.PI * 2);
        ctx.moveTo(rx - 13, ry);
        ctx.lineTo(rx + 13, ry);
        ctx.moveTo(rx, ry - 13);
        ctx.lineTo(rx, ry + 13);
        ctx.stroke();
      });
      break;
    }

    case 'dark-keynote': {
      const lift = ctx.createRadialGradient(W * 0.5, H * 0.18, 10, W * 0.5, H * 0.25, Math.max(W, H) * 0.65);
      lift.addColorStop(0, `${p.accent}1f`);
      lift.addColorStop(0.4, 'rgba(30, 41, 59, 0.25)');
      lift.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lift;
      ctx.fillRect(0, 0, W, H);

      // 48px hairline grid (every 4th line slightly stronger)
      const step = 48;
      for (let x = 0; x < W; x += step) {
        ctx.strokeStyle = x % (step * 4) === 0 ? 'rgba(255,255,255,0.08)' : p.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += step) {
        ctx.strokeStyle = y % (step * 4) === 0 ? 'rgba(255,255,255,0.08)' : p.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      break;
    }

    case 'ukiyoe': {
      // Washi paper + Rising vermilion sun + layered Great Wave cresting bands + Mount Fuji
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, W, H);

      // Vermilion sun
      ctx.beginPath();
      ctx.arc(W * 0.72, H * 0.2, Math.min(W, H) * 0.11, 0, Math.PI * 2);
      ctx.fillStyle = p.accent;
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.globalAlpha = 1;

      // Subtle Mount Fuji silhouette
      ctx.beginPath();
      ctx.moveTo(W * 0.12, H * 0.72);
      ctx.quadraticCurveTo(W * 0.42, H * 0.56, W * 0.47, H * 0.49);
      ctx.lineTo(W * 0.53, H * 0.49);
      ctx.quadraticCurveTo(W * 0.58, H * 0.56, W * 0.88, H * 0.72);
      ctx.closePath();
      ctx.fillStyle = `${p.accentSecondary}24`;
      ctx.fill();

      // Animated indigo wave ribbons at bottom
      [0, 1, 2].forEach((layer) => {
        ctx.beginPath();
        const baseY = H * (0.83 + layer * 0.05);
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 24) {
          const y = baseY + Math.sin(x * 0.012 + t * (1.2 + layer * 0.3) + layer * 1.4) * (18 + layer * 4);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fillStyle = layer === 0 ? `${p.accentSecondary}22` : layer === 1 ? `${p.accentSecondary}35` : `${p.accentSecondary}52`;
        ctx.fill();
        ctx.strokeStyle = p.ink;
        ctx.globalAlpha = 0.25;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.globalAlpha = 1;
      });
      // Woodblock frame
      ctx.strokeStyle = p.ink;
      ctx.lineWidth = 4;
      ctx.strokeRect(20, 20, W - 40, H - 40);
      break;
    }

    case 'watercolor': {
      // Soft wet-on-wet organic blooming watercolor washes
      const blobs = [
        { x: W * 0.24, y: H * 0.22, r: W * 0.34, col: `${p.accent}1f` },
        { x: W * 0.78, y: H * 0.32, r: W * 0.32, col: `${p.accentSecondary}1c` },
        { x: W * 0.45, y: H * 0.76, r: W * 0.38, col: `${p.highlightBg}42` },
      ];
      blobs.forEach((b, idx) => {
        const wobble = Math.sin(t * 0.7 + idx * 2) * 14;
        const g = ctx.createRadialGradient(b.x + wobble, b.y, 12, b.x, b.y, b.r);
        g.addColorStop(0, b.col);
        g.addColorStop(0.75, b.col);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(b.x + wobble, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }

    case 'bauhaus-shapes': {
      // Bold geometric primary composition + diagonal construction line
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, W, H);
      ctx.beginPath();
      ctx.arc(W * 0.88, H * 0.14, W * 0.18, 0, Math.PI * 2);
      ctx.fillStyle = p.accent;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(W * 0.08, H * 0.86, W * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = p.accentSecondary;
      ctx.fill();
      ctx.fillStyle = p.highlightBg;
      ctx.fillRect(W * 0.08, H * 0.04, W * 0.22, 16);
      ctx.strokeStyle = p.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.26);
      ctx.lineTo(W, H * 0.06);
      ctx.stroke();
      break;
    }

    case 'halftone-dossier': {
      // Manila archive folder + newsprint dot border + diagonal dossier lines
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(31, 29, 26, 0.06)';
      for (let y = 16; y < H; y += 22) {
        for (let x = 16; x < W; x += 22) {
          if (x < 90 || x > W - 90 || y < 80 || y > H - 80) {
            ctx.beginPath();
            ctx.arc(x, y, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.strokeStyle = p.border;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(26, 26, W - 52, H - 52);
      // Red TOP SECRET / ARSIP diagonal corner stamp
      ctx.save();
      ctx.translate(W - 120, 120);
      ctx.rotate(0.24);
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = 3;
      ctx.strokeRect(-72, -20, 144, 40);
      ctx.fillStyle = p.accent;
      ctx.font = '800 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('BUKTI #01', 0, 1);
      ctx.restore();
      break;
    }

    case 'papercut-red': {
      // Layered shadow paper-cut frame + warm lantern glow
      const glow = ctx.createRadialGradient(W * 0.5, H * 0.42, 30, W * 0.5, H * 0.45, Math.max(W, H) * 0.65);
      glow.addColorStop(0, p.bgSecondary);
      glow.addColorStop(1, p.bg);
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      // Ornate cut-out layered corners
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = 3;
      ctx.strokeRect(28, 28, W - 56, H - 56);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(40, 40, W - 80, H - 80);
      [
        [40, 40],
        [W - 40, 40],
        [40, H - 40],
        [W - 40, H - 40],
      ].forEach(([cx, cy]) => {
        ctx.beginPath();
        ctx.arc(cx, cy, 18, 0, Math.PI * 2);
        ctx.fillStyle = p.bg;
        ctx.fill();
        ctx.strokeStyle = p.accent;
        ctx.stroke();
      });
      break;
    }

    case 'circuit-board': {
      // Dark solder mask + orthogonal 45°-bevel copper PCB traces + moving electron pulses
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = p.grid;
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      const traces = [
        [
          [0, H * 0.16],
          [W * 0.22, H * 0.16],
          [W * 0.28, H * 0.22],
          [W * 0.48, H * 0.22],
        ],
        [
          [W, H * 0.28],
          [W * 0.78, H * 0.28],
          [W * 0.72, H * 0.34],
          [W * 0.56, H * 0.34],
        ],
        [
          [0, H * 0.78],
          [W * 0.28, H * 0.78],
          [W * 0.34, H * 0.72],
          [W * 0.62, H * 0.72],
        ],
      ];
      traces.forEach((pts, idx) => {
        ctx.beginPath();
        pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.strokeStyle = `${p.accent}55`;
        ctx.lineWidth = 3;
        ctx.stroke();
        // Solder pad circles
        const last = pts[pts.length - 1];
        ctx.beginPath();
        ctx.arc(last[0], last[1], 7, 0, Math.PI * 2);
        ctx.fillStyle = p.bg;
        ctx.fill();
        ctx.strokeStyle = p.accent;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // Animated electron pulse
        const u = ((t * 0.45 + idx * 0.33) % 1) * (pts.length - 1);
        const seg = Math.min(pts.length - 2, Math.floor(u));
        const frac = u - seg;
        const ex = pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * frac;
        const ey = pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * frac;
        ctx.beginPath();
        ctx.arc(ex, ey, 6, 0, Math.PI * 2);
        ctx.fillStyle = p.accentSecondary;
        ctx.fill();
      });
      break;
    }

    case 'pop-art': {
      // Bold Ben-Day comic dots + sunburst wedge accents
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = `${p.accent}2c`;
      for (let y = 14; y < H; y += 22) {
        for (let x = 14; x < W; x += 22) {
          ctx.beginPath();
          ctx.arc(x + ((y / 22) % 2 === 0 ? 0 : 11), y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.strokeStyle = p.ink;
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, W - 20, H - 20);
      break;
    }

    case 'pixel-rpg': {
      // Starfield retro RPG night sky + chunky ground horizon
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 42; i += 1) {
        const sx = Math.floor(seededRand(i * 3.1) * (W / 8)) * 8;
        const sy = Math.floor(seededRand(i * 7.3) * (H * 0.7 / 8)) * 8;
        const blink = Math.sin(t * 2.5 + i) > 0.2 ? 8 : 4;
        ctx.fillStyle = i % 3 === 0 ? p.accentSecondary : '#fef9c3';
        ctx.fillRect(sx, sy, blink, blink);
      }
      // Subtle pixel border frame
      ctx.strokeStyle = p.border;
      ctx.lineWidth = 4;
      ctx.strokeRect(20, 20, W - 40, H - 40);
      break;
    }

    case 'stained-glass': {
      // Glowing leaded gothic stained glass facets
      const g = ctx.createRadialGradient(W * 0.5, H * 0.3, 20, W * 0.5, H * 0.45, Math.max(W, H) * 0.65);
      g.addColorStop(0, `${p.accent}35`);
      g.addColorStop(0.5, `${p.accentSecondary}22`);
      g.addColorStop(1, p.bg);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // Gothic leaded diamond tracery
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 3;
      const step = 96;
      for (let x = -H; x < W + H; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + H, H);
        ctx.moveTo(x + H, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(26, 26, W - 52, H - 52);
      break;
    }

    case 'infinite-canvas': {
      // madhavsomani/animation-skills: dark dotted infinite board + sketched node frames + red marker callout
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, W, H);
      const spacing = 34;
      const ox = (t * 8) % spacing;
      const oy = (t * 4) % spacing;
      ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
      for (let x = ox; x < W; x += spacing) {
        for (let y = oy; y < H; y += spacing) {
          ctx.fillRect(x, y, 2, 2);
        }
      }
      // Subtle sketched canvas frame guides
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.09)';
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 1.5;
      rr(ctx, 42, 42, W - 84, H - 84, 18);
      ctx.stroke();
      ctx.setLineDash([]);
      // Signature red annotation corner bracket
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(42, 110);
      ctx.lineTo(42, 42);
      ctx.lineTo(110, 42);
      ctx.moveTo(W - 42, H - 110);
      ctx.lineTo(W - 42, H - 42);
      ctx.lineTo(W - 110, H - 42);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'retro-space-poster': {
      // madhavsomani/animation-skills: vintage travel poster with striped sun, teal hills & orbital arcs
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, W, H);
      const sunX = W * 0.5;
      const sunY = H * 0.42;
      const sunR = Math.min(W, H) * 0.28;
      // Striped sun disc
      ctx.save();
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.clip();
      const sGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
      sGrad.addColorStop(0, p.accent);
      sGrad.addColorStop(1, p.highlightBg);
      ctx.fillStyle = sGrad;
      ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
      ctx.fillStyle = p.bg;
      for (let i = 0; i < 6; i += 1) {
        const sy = sunY + sunR * 0.08 + i * (sunR * 0.16);
        ctx.fillRect(sunX - sunR, sy, sunR * 2, 4 + i * 3);
      }
      ctx.restore();
      // Orbital ellipse arcs
      ctx.save();
      ctx.strokeStyle = `${p.ink}25`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 10]);
      ctx.beginPath();
      ctx.ellipse(sunX, sunY, sunR * 1.48, sunR * 0.56, -0.22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      // Layered teal hills at bottom
      ctx.fillStyle = p.accentSecondary;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.78);
      ctx.quadraticCurveTo(W * 0.28, H * 0.68, W * 0.58, H * 0.77);
      ctx.quadraticCurveTo(W * 0.82, H * 0.83, W, H * 0.73);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = `${p.ink}18`;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.86);
      ctx.quadraticCurveTo(W * 0.4, H * 0.79, W, H * 0.88);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'glass-launch': {
      // charlie947/motion-graphics-skills: calm frosted glass Apple-grade launch stage (zero cheap glow)
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, p.bg);
      bgGrad.addColorStop(1, p.bgSecondary);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);
      // Soft architectural tonal plane
      ctx.fillStyle = `${p.accent}0b`;
      rr(ctx, W * 0.055, H * 0.06, W * 0.89, H * 0.88, 36);
      ctx.fill();
      ctx.strokeStyle = p.border;
      ctx.lineWidth = 1.5;
      rr(ctx, W * 0.055, H * 0.06, W * 0.89, H * 0.88, 36);
      ctx.stroke();
      // Subtle top light refraction hairline
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(W * 0.1, H * 0.062);
      ctx.lineTo(W * 0.9, H * 0.062);
      ctx.stroke();
      break;
    }

    case 'kinetic-cut': {
      // wmzspace/claude-motion-skills: kinetic-cut editorial frame with crisp beat-bar & subtle chromatic edge
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, W, H);
      const pulse = Math.abs(Math.sin(t * Math.PI * 2));
      // Diagonal speed stripe texture
      ctx.strokeStyle = `${p.ink}0a`;
      ctx.lineWidth = 18;
      for (let i = -H; i < W + H; i += 140) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i - H * 0.35, H);
        ctx.stroke();
      }
      // Chromatic aberration edge lines (signature kinetic-cut cue)
      ctx.strokeStyle = 'rgba(255, 59, 92, 0.38)';
      ctx.lineWidth = 3;
      ctx.strokeRect(20 + pulse * 4, 20, W - 40, H - 40);
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.32)';
      ctx.strokeRect(20 - pulse * 4, 20, W - 40, H - 40);
      // Equalizer beat bars along top edge
      const barCount = 12;
      const bw = 18;
      const startX = W / 2 - (barCount * (bw + 8)) / 2;
      for (let b = 0; b < barCount; b += 1) {
        const bh = 6 + Math.abs(Math.sin(t * 7 + b * 0.85)) * 18;
        ctx.fillStyle = b % 3 === 0 ? p.accent : `${p.ink}44`;
        ctx.fillRect(startX + b * (bw + 8), H - 30 - bh, bw, bh);
      }
      break;
    }

    case 'notebook-doodle': {
      // deenukhan/animation-styles: spiral-bound lined notebook paper with blue rules & red margin
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, W, H);
      const lineStep = 44;
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.22)';
      ctx.lineWidth = 1.3;
      for (let y = 96; y < H; y += lineStep) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      // Vertical red margin line
      const marginX = 96;
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(marginX, 0);
      ctx.lineTo(marginX, H);
      ctx.stroke();
      // Left spiral punch holes
      for (let y = 84; y < H - 40; y += 112) {
        ctx.beginPath();
        ctx.arc(42, y, 16, 0, Math.PI * 2);
        ctx.fillStyle = '#d6d3d1';
        ctx.fill();
        ctx.strokeStyle = 'rgba(15,23,42,0.18)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Spiral wire loop
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, y - 4);
        ctx.lineTo(38, y - 4);
        ctx.stroke();
      }
      break;
    }

    case 'exploded-3d': {
      // artemnovitckii/claude-animation-skills: dark studio /breakdown exploded-view plates & leader lines
      const rad = ctx.createRadialGradient(W * 0.5, H * 0.48, 24, W * 0.5, H * 0.5, Math.max(W, H) * 0.68);
      rad.addColorStop(0, p.bgSecondary);
      rad.addColorStop(1, p.bg);
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, W, H);
      // Isometric floating layer plates behind hero
      ctx.save();
      const plateYBase = H * 0.52;
      for (let l = -1; l <= 1; l += 1) {
        const py = plateYBase + l * 68;
        ctx.beginPath();
        ctx.moveTo(W * 0.5, py - 90);
        ctx.lineTo(W * 0.78, py - 10);
        ctx.lineTo(W * 0.5, py + 70);
        ctx.lineTo(W * 0.22, py - 10);
        ctx.closePath();
        ctx.fillStyle = l === 0 ? `${p.accent}14` : 'rgba(255,255,255,0.03)';
        ctx.fill();
        ctx.strokeStyle = l === 0 ? `${p.accent}55` : 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      // Vertical explosion axis dashed line
      ctx.setLineDash([6, 8]);
      ctx.strokeStyle = `${p.accent}66`;
      ctx.beginPath();
      ctx.moveTo(W * 0.5, H * 0.22);
      ctx.lineTo(W * 0.5, H * 0.8);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      break;
    }

    case 'cutaway-3d': {
      // Viral 3D cutaway explainer stage (irishabh96/cutaway + orionsheep/inkwork-mechanical-drawing + PouyanJay/mechanica)
      const isStudioLab = style.slug === 'cutaway-studio-lab';
      const isDarkEngine = style.slug === 'mechanica-dark-engine';

      if (isStudioLab) {
        // Crisp light blue studio teardown stage
        const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
        bgGrad.addColorStop(0, '#f0f9ff');
        bgGrad.addColorStop(0.62, '#e0f2fe');
        bgGrad.addColorStop(1, '#cbd5e1');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);
        // Subtle isometric studio floor plane & grid
        const floorY = H * 0.64;
        ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
        ctx.fillRect(0, floorY, W, H - floorY);
        ctx.strokeStyle = 'rgba(14, 116, 144, 0.14)';
        ctx.lineWidth = 1.2;
        for (let i = -8; i <= 16; i += 1) {
          ctx.beginPath();
          ctx.moveTo(W * 0.5 + i * 95, floorY);
          ctx.lineTo(W * 0.5 + i * 190, H);
          ctx.stroke();
        }
        for (let y = floorY; y < H; y += 38) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
        }
        // Studio soft top spotlight
        const glow = ctx.createRadialGradient(W * 0.5, H * 0.35, 30, W * 0.5, H * 0.42, Math.max(W, H) * 0.6);
        glow.addColorStop(0, 'rgba(255,255,255,0.72)');
        glow.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, H);
      } else if (isDarkEngine) {
        // Dark metallic workshop inspired by PouyanJay/mechanica
        const rad = ctx.createRadialGradient(W * 0.5, H * 0.44, 40, W * 0.5, H * 0.48, Math.max(W, H) * 0.72);
        rad.addColorStop(0, '#334155');
        rad.addColorStop(0.55, '#1e293b');
        rad.addColorStop(1, '#090f1d');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, W, H);
        // Subtle steel deck floor
        const floorY = H * 0.63;
        const fGrad = ctx.createLinearGradient(0, floorY, 0, H);
        fGrad.addColorStop(0, '#1e293b');
        fGrad.addColorStop(1, '#020617');
        ctx.fillStyle = fGrad;
        ctx.fillRect(0, floorY, W, H - floorY);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, floorY);
        ctx.lineTo(W, floorY);
        ctx.stroke();
        // Technical grid on dark deck
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
        ctx.lineWidth = 1;
        for (let i = -8; i <= 16; i += 1) {
          ctx.beginPath();
          ctx.moveTo(W * 0.5 + i * 85, floorY);
          ctx.lineTo(W * 0.5 + i * 190, H);
          ctx.stroke();
        }
        // Overhead workshop cone light
        const cone = ctx.createLinearGradient(W * 0.5, 0, W * 0.5, H * 0.65);
        cone.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
        cone.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(W * 0.34, 0);
        ctx.lineTo(W * 0.66, 0);
        ctx.lineTo(W * 0.88, H * 0.65);
        ctx.lineTo(W * 0.12, H * 0.65);
        ctx.closePath();
        ctx.fill();
      } else {
        // Warm turquoise tiled kitchen backsplash + wooden countertop (viral rice-cooker explainer!)
        const wallH = H * 0.61;
        const wallGrad = ctx.createLinearGradient(0, 0, 0, wallH);
        wallGrad.addColorStop(0, '#135c64');
        wallGrad.addColorStop(0.55, '#1c7c85');
        wallGrad.addColorStop(1, '#146169');
        ctx.fillStyle = wallGrad;
        ctx.fillRect(0, 0, W, wallH);

        // Subway tile grout grid
        const tileW = W > H ? 96 : 112;
        const tileH = W > H ? 42 : 48;
        ctx.save();
        ctx.strokeStyle = 'rgba(226, 244, 245, 0.16)';
        ctx.lineWidth = 2;
        for (let row = 0; row * tileH < wallH; row += 1) {
          const y = row * tileH;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
          const off = (row % 2) * (tileW * 0.5);
          for (let x = -tileW + off; x < W + tileW; x += tileW) {
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x, Math.min(wallH, y + tileH));
            ctx.stroke();
          }
        }
        // Soft warm bokeh window / kitchen jars silhouettes near wall back
        const bokehGlow = ctx.createRadialGradient(W * 0.22, wallH * 0.3, 10, W * 0.22, wallH * 0.3, W * 0.38);
        bokehGlow.addColorStop(0, 'rgba(255, 247, 224, 0.22)');
        bokehGlow.addColorStop(1, 'rgba(255, 247, 224, 0)');
        ctx.fillStyle = bokehGlow;
        ctx.fillRect(0, 0, W, wallH);

        ctx.fillStyle = 'rgba(255, 244, 224, 0.08)';
        rr(ctx, W * 0.08, wallH - 130, 56, 120, 14);
        ctx.fill();
        rr(ctx, W * 0.16, wallH - 96, 44, 86, 10);
        ctx.fill();
        rr(ctx, W * 0.82, wallH - 148, 62, 138, 16);
        ctx.fill();
        ctx.restore();

        // Wooden plank countertop
        const counterGrad = ctx.createLinearGradient(0, wallH, 0, H);
        counterGrad.addColorStop(0, '#c88d5c');
        counterGrad.addColorStop(0.28, '#b97b49');
        counterGrad.addColorStop(1, '#7c4a24');
        ctx.fillStyle = counterGrad;
        ctx.fillRect(0, wallH, W, H - wallH);

        // Counter backsplash trim shadow
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.fillRect(0, wallH, W, 14);
        ctx.fillStyle = 'rgba(255, 248, 236, 0.18)';
        ctx.fillRect(0, wallH - 4, W, 4);

        // Wood grain perspective lines
        ctx.strokeStyle = 'rgba(92, 51, 23, 0.26)';
        ctx.lineWidth = 2;
        for (let i = 1; i <= 7; i += 1) {
          const gy = wallH + (H - wallH) * (i / 8);
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(W, gy + Math.sin(i * 1.7) * 5);
          ctx.stroke();
        }
        // Subtle radial stage vignette for crisp focus
        const vig = ctx.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.28, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(7, 22, 26, 0.36)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, W, H);
      }
      break;
    }

    case 'crosshatch-ink': {
      // jxngrx/animate-skills: archival cotton paper with fine directional pen crosshatching & ink frame
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, W, H);
      // Corner crosshatch shadows
      ctx.save();
      ctx.strokeStyle = `${p.ink}18`;
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 240; i += 10) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(0, i);
        ctx.moveTo(W - i, H);
        ctx.lineTo(W, H - i);
        ctx.stroke();
      }
      for (let i = 0; i < 160; i += 12) {
        ctx.beginPath();
        ctx.moveTo(W - i, 0);
        ctx.lineTo(W, i);
        ctx.moveTo(0, H - i);
        ctx.lineTo(i, H);
        ctx.stroke();
      }
      ctx.strokeStyle = p.border;
      ctx.lineWidth = 3;
      ctx.strokeRect(24, 24, W - 48, H - 48);
      ctx.lineWidth = 1;
      ctx.strokeRect(32, 32, W - 64, H - 64);
      ctx.restore();
      break;
    }
  }

  // Optional subtle tactile film grain (skip on Swiss, Keynote, & Glass Launch!)
  if (showGrain && style.engine !== 'swiss-motion' && style.engine !== 'dark-keynote' && style.engine !== 'glass-launch') {
    ctx.save();
    const isDarkStage =
      style.engine === 'chalkboard' ||
      style.engine === 'ascii-crt' ||
      style.engine === 'exploded-3d' ||
      style.engine === 'cutaway-3d' ||
      style.engine === 'infinite-canvas' ||
      style.engine === 'kinetic-cut' ||
      style.engine === 'blueprint' ||
      style.engine === 'circuit-board' ||
      style.engine === 'stained-glass' ||
      style.engine === 'pixel-rpg';
    ctx.fillStyle = isDarkStage ? 'rgba(255,255,255,0.028)' : 'rgba(15,23,42,0.028)';
    for (let i = 0; i < 160; i += 1) {
      const gx = seededRand(i * 1.9 + Math.floor(t * 12)) * W;
      const gy = seededRand(i * 4.3 + Math.floor(t * 12)) * H;
      ctx.fillRect(gx, gy, 2, 2);
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// 2. 20 Adaptive Procedural Objects (styled per active Lemo-Opuscar engine!)
// ---------------------------------------------------------------------------
function drawCalloutPill(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  lx: number,
  ly: number,
  text: string,
  accent: string,
) {
  ctx.save();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(lx, ly);
  ctx.stroke();
  ctx.strokeStyle = '#fffaf0';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(ax, ay, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.font = '800 10.5px "JetBrains Mono", monospace';
  const tw = ctx.measureText(text).width + 16;
  const th = 22;
  const bx = lx - tw / 2;
  const by = ly - th / 2;
  rr(ctx, bx, by, tw, th, 999);
  ctx.fillStyle = '#fff8ec';
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, lx, ly + 0.5);
  ctx.restore();
}

function drawCutawayHeroObject(
  ctx: CanvasRenderingContext2D,
  obj: OpuscarObjectId,
  t: number,
  localT: number,
  meta?: { label?: string; bigNumber?: string; chapter?: string },
): boolean {
  const metaText = `${meta?.label || ''} ${meta?.bigNumber || ''} ${meta?.chapter || ''}`.toUpperCase();

  switch (obj) {
    case 'rice-cooker-cutaway': {
      const isDry = metaText.includes('AIR HABIS') || metaText.includes('103');
      const isHeating = metaText.includes('PEMANAS') || metaText.includes('80') || isDry;
      const isEcho = metaText.includes('PELAKU') || metaText.includes('ECHO') || metaText.includes('FISIKA');
      const pulse = 0.5 + 0.5 * Math.sin(t * 7);

      // Soft cast shadow on countertop
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 82, 86, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Feet
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      rr(ctx, -64, 68, 22, 12, 4);
      ctx.fill();
      ctx.stroke();
      rr(ctx, 42, 68, 22, 12, 4);
      ctx.fill();
      ctx.stroke();

      // Outer white enamel shell (sliced cutaway!)
      const shellGrad = ctx.createLinearGradient(-84, -40, 84, 70);
      shellGrad.addColorStop(0, '#ffffff');
      shellGrad.addColorStop(0.55, '#f1f5f9');
      shellGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = shellGrad;
      ctx.beginPath();
      ctx.moveTo(-78, -32);
      ctx.quadraticCurveTo(-84, 56, -62, 72);
      ctx.lineTo(62, 72);
      ctx.quadraticCurveTo(84, 56, 78, -32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Decorative coral/red side stripe on intact left edge
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(-79, 8);
      ctx.lineTo(-68, 8);
      ctx.lineTo(-66, 22);
      ctx.lineTo(-78, 22);
      ctx.closePath();
      ctx.fill();

      // Dark cross-section interior cavity
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(-66, -28);
      ctx.quadraticCurveTo(-68, 52, -52, 62);
      ctx.lineTo(52, 62);
      ctx.quadraticCurveTo(68, 52, 66, -28);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Inner brushed aluminum pot
      const potGrad = ctx.createLinearGradient(-56, -22, 56, 30);
      potGrad.addColorStop(0, '#94a3b8');
      potGrad.addColorStop(0.4, '#e2e8f0');
      potGrad.addColorStop(1, '#64748b');
      ctx.fillStyle = potGrad;
      ctx.beginPath();
      ctx.moveTo(-58, -24);
      ctx.lineTo(-52, 24);
      ctx.quadraticCurveTo(0, 36, 52, 24);
      ctx.lineTo(58, -24);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Pot interior (water + rice grains)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-52, -20);
      ctx.lineTo(-47, 20);
      ctx.quadraticCurveTo(0, 30, 47, 20);
      ctx.lineTo(52, -20);
      ctx.closePath();
      ctx.clip();

      ctx.fillStyle = isDry ? '#3f2e22' : '#0ea5e9';
      ctx.globalAlpha = isDry ? 0.35 : 0.45;
      ctx.fillRect(-56, isDry ? 18 : -10, 112, 46);
      ctx.globalAlpha = 1;

      // Steaming rice bed mound
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath();
      ctx.moveTo(-52, 6);
      ctx.quadraticCurveTo(0, -10, 52, 6);
      ctx.lineTo(52, 34);
      ctx.lineTo(-52, 34);
      ctx.closePath();
      ctx.fill();

      // Individual rice grain ticks
      ctx.strokeStyle = '#d6d3d1';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 24; i += 1) {
        const gx = -38 + (i % 8) * 11 + Math.sin(i * 2.1) * 2;
        const gy = 3 + Math.floor(i / 8) * 8 + (isDry ? -2 : 0);
        ctx.beginPath();
        ctx.ellipse(gx, gy, 3.2, 1.4, (i % 3) * 0.4 - 0.4, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Boiling bubbles when water is present
      if (!isDry) {
        for (let b = 0; b < 7; b += 1) {
          const bx = -36 + b * 12 + Math.sin(t * 4 + b) * 3;
          const by = 4 - ((t * 28 + b * 11) % 24);
          ctx.beginPath();
          ctx.arc(bx, by, 2.2 + (b % 2) * 1.4, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.fill();
        }
      }
      ctx.restore();

      // Cutaway lid half-dome (tilted slightly open/sliced)
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-76, -32);
      ctx.quadraticCurveTo(-50, -76, 0, -76);
      ctx.quadraticCurveTo(50, -76, 76, -32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Lid handle knob
      rr(ctx, -18, -86, 36, 12, 5);
      ctx.fillStyle = '#334155';
      ctx.fill();
      ctx.stroke();
      // Steam vent & rising steam wisps
      for (let s = 0; s < 3; s += 1) {
        const sy = -82 - ((t * 36 + s * 22) % 44);
        const sx = 22 + s * 8 + Math.sin(t * 3 + s) * 5;
        ctx.strokeStyle = `rgba(255,255,255,${0.75 - ((t * 36 + s * 22) % 44) / 56})`;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy + 12);
        ctx.quadraticCurveTo(sx + 6, sy + 4, sx - 2, sy - 6);
        ctx.stroke();
      }

      // Glowing heating plate directly under pot
      const coilColor = isDry ? '#ff3d00' : isHeating ? '#f97316' : '#fb923c';
      ctx.save();
      ctx.shadowColor = coilColor;
      ctx.shadowBlur = isDry ? 18 : 10;
      rr(ctx, -46, 32, 92, 10, 5);
      ctx.fillStyle = coilColor;
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1.6;
      rr(ctx, -46, 32, 92, 10, 5);
      ctx.stroke();

      // Central ferrite magnet & steel spring switch assembly
      rr(ctx, -12, 34, 24, 14, 2);
      ctx.fillStyle = isDry ? '#ef4444' : '#3b82f6';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      rr(ctx, -12, 48, 24, 7, 2);
      ctx.fillStyle = '#ef4444';
      ctx.fill();
      ctx.stroke();

      // Spring zigzag below magnet
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 55);
      ctx.lineTo(-7, 58);
      ctx.lineTo(7, 61);
      ctx.lineTo(-5, 64);
      ctx.lineTo(0, 67);
      ctx.stroke();

      // Blue magnetic field arcs when focusing on magnet
      if (isEcho || !isDry) {
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.45 + pulse * 0.45})`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(0, 44, 19, -Math.PI * 0.78, -Math.PI * 0.22);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 44, 19, Math.PI * 0.22, Math.PI * 0.78);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Red front COOK switch lever + glowing indicator lamp
      rr(ctx, 64, 34, 26, 14, 5);
      ctx.fillStyle = '#ef4444';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(72, 16, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = isDry ? '#facc15' : '#22c55e';
      ctx.fill();
      ctx.stroke();

      // Live electric pulse wire running from coil to side lever
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(42, 37);
      ctx.lineTo(54, 48);
      ctx.lineTo(66, 42);
      ctx.stroke();
      const px = 42 + ((t * 40) % 24);
      ctx.beginPath();
      ctx.arc(px, 44, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#fef08a';
      ctx.fill();

      // Cutaway leader-line callout pills (viral explainer signature!)
      drawCalloutPill(ctx, -32, 37, -106, 26, isDry ? 'AIR HABIS' : 'PIRING PEMANAS', isDry ? '#ef4444' : '#f97316');
      drawCalloutPill(ctx, 10, 50, 102, 72, isEcho ? 'MAGNET FERIT' : 'PEGAS + MAGNET', '#2563eb');
      if (localT < 0.25) {
        // Dramatic vertical slice glint sweeping down on entry
        const sy = -90 + (localT / 0.25) * 190;
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, sy - 24);
        ctx.lineTo(0, sy + 24);
        ctx.stroke();
      }
      return true;
    }

    case 'magnet-spring-switch': {
      const isReleased = metaText.includes('CETEK') || metaText.includes('HANGAT') || metaText.includes('LEPAS');
      const popFrac = isReleased ? Math.min(1, localT * 2.2) : 0;
      const bounce = isReleased ? Math.sin(popFrac * Math.PI) * 8 : 0;
      const gapY = isReleased ? 26 + bounce : 0;
      const pulse = 0.5 + 0.5 * Math.sin(t * 9);

      // Cylindrical steel cutaway housing
      ctx.fillStyle = '#0f172a';
      rr(ctx, -64, -76, 128, 152, 16);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.stroke();
      // Cutaway inner sheen
      const inGrad = ctx.createLinearGradient(-56, 0, 56, 0);
      inGrad.addColorStop(0, '#1e293b');
      inGrad.addColorStop(0.5, '#334155');
      inGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = inGrad;
      rr(ctx, -56, -68, 112, 136, 12);
      ctx.fill();

      // Top heat plate contact + ferrite cap (turns glowing orange when overheated!)
      const feritColor = isReleased ? '#f97316' : '#94a3b8';
      ctx.save();
      if (isReleased) {
        ctx.shadowColor = '#ff3d00';
        ctx.shadowBlur = 20;
      }
      rr(ctx, -40, -56, 80, 22, 5);
      ctx.fillStyle = feritColor;
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('FERIT', 0, -45);

      // Helical steel spring between magnet & bottom base
      const magY = -30 + gapY;
      const springTop = magY + 34;
      const springBottom = 58;
      const coils = 5;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 4.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, springTop);
      for (let i = 0; i <= coils; i += 1) {
        const sy = springTop + ((springBottom - springTop) * i) / coils;
        const sx = i === 0 || i === coils ? 0 : i % 2 === 0 ? -24 : 24;
        ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      // Red/Blue permanent magnet block
      ctx.fillStyle = '#ef4444';
      rr(ctx, -36, magY, 72, 17, 3);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#2563eb';
      rr(ctx, -36, magY + 17, 72, 17, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '800 11px "JetBrains Mono", monospace';
      ctx.fillText('N', 0, magY + 9);
      ctx.fillText('S', 0, magY + 26);

      // Magnetic field arcs (strong & pulsing when engaged, snapped off when released)
      if (!isReleased) {
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.55 + pulse * 0.45})`;
        ctx.lineWidth = 2.8;
        ctx.setLineDash([5, 4]);
        for (let r = 1; r <= 2; r += 1) {
          ctx.beginPath();
          ctx.arc(-36, -30, 12 + r * 9, -Math.PI * 0.85, Math.PI * 0.3);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(36, -30, 12 + r * 9, Math.PI * 0.7, Math.PI * 1.85);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      } else {
        // Spiky viral CETEK! burst badge when spring pops free
        ctx.save();
        ctx.translate(64, -22);
        const sc = 0.85 + Math.sin(t * 14) * 0.08;
        ctx.scale(sc, sc);
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let i = 0; i < 12; i += 1) {
          const ang = (i * Math.PI * 2) / 12;
          const rad = i % 2 === 0 ? 36 : 23;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#b91c1c';
        ctx.font = '900 13px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('CETEK!', 0, 1);
        ctx.restore();
      }

      // Leader line callouts
      drawCalloutPill(ctx, -38, -45, -108, -56, isReleased ? 'KEPANASAN!' : 'TARIK KUAT', isReleased ? '#ef4444' : '#2563eb');
      drawCalloutPill(ctx, 22, 42, 108, 52, isReleased ? 'PEGAS MENANG' : 'PEGAS TEKAN', '#f97316');
      return true;
    }

    case 'piston-engine-cutaway': {
      const ang = t * 5.2;
      const pistonY = -28 + Math.sin(ang) * 24;
      const crankX = Math.cos(ang) * 20;
      const crankY = 44 + Math.sin(ang) * 20;
      const igniting = Math.sin(ang) < -0.82;

      // Cylinder block cutaway
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.2;
      rr(ctx, -56, -74, 112, 152, 12);
      ctx.fill();
      ctx.stroke();

      // Inner bore
      ctx.fillStyle = igniting ? '#f97316' : '#0f172a';
      ctx.fillRect(-38, -62, 76, 86);
      if (igniting) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.ellipse(0, -50, 28, 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Spark plug top
      rr(ctx, -8, -94, 16, 28, 3);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -64, igniting ? 9 : 3, 0, Math.PI * 2);
      ctx.fillStyle = igniting ? '#facc15' : '#94a3b8';
      ctx.fill();

      // Connecting rod
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, pistonY + 18);
      ctx.lineTo(crankX, crankY);
      ctx.stroke();

      // Piston crown
      const pg = ctx.createLinearGradient(-35, 0, 35, 0);
      pg.addColorStop(0, '#94a3b8');
      pg.addColorStop(0.5, '#f1f5f9');
      pg.addColorStop(1, '#64748b');
      ctx.fillStyle = pg;
      rr(ctx, -35, pistonY - 12, 70, 34, 4);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Crankshaft disk
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(0, 44, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(crankX, crankY, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawCalloutPill(ctx, 8, -76, 98, -70, 'BUSI', '#facc15');
      drawCalloutPill(ctx, -35, pistonY + 4, -104, 0, 'PISTON', '#38bdf8');
      return true;
    }

    case 'battery-cell-cutaway': {
      // Cylindrical Li-ion casing cutaway
      rr(ctx, -74, -44, 148, 88, 12);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      // Positive terminal nub
      rr(ctx, 74, -18, 14, 36, 4);
      ctx.fillStyle = '#94a3b8';
      ctx.fill();
      ctx.stroke();

      // Anode (copper/orange left) & Cathode (teal/blue right)
      rr(ctx, -64, -34, 52, 68, 6);
      ctx.fillStyle = '#ea580c';
      ctx.fill();
      rr(ctx, 12, -34, 52, 68, 6);
      ctx.fillStyle = '#0284c7';
      ctx.fill();
      // Separator glowing strip
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-5, -36, 10, 72);

      // Animated flowing electrons / ions inside cell
      for (let i = 0; i < 6; i += 1) {
        const px = -56 + ((t * 58 + i * 22) % 112);
        const py = -22 + (i % 3) * 22;
        ctx.beginPath();
        ctx.arc(px, py, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#facc15';
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      // External load wire arc above
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-74, -22);
      ctx.bezierCurveTo(-90, -82, 90, -82, 82, -20);
      ctx.stroke();

      drawCalloutPill(ctx, -38, 10, -86, 68, 'ANODA -', '#ea580c');
      drawCalloutPill(ctx, 38, 10, 86, 68, 'KATODA +', '#0284c7');
      return true;
    }

    case 'camera-lens-cutaway': {
      // Anodized lens barrel cutaway
      rr(ctx, -82, -52, 148, 104, 10);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Curved cyan glass optical elements
      ctx.strokeStyle = '#38bdf8';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.36)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(-44, 0, 12, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-8, 0, 9, 36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Breathing iris diaphragm blades
      const openH = 12 + (0.5 + 0.5 * Math.sin(t * 2.5)) * 16;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(16, -44, 8, 44 - openH);
      ctx.fillRect(16, openH, 8, 44 - openH);

      // CMOS sensor plane
      ctx.fillStyle = '#10b981';
      ctx.fillRect(54, -26, 8, 52);

      // Converging light ray cone
      ctx.fillStyle = 'rgba(250, 204, 21, 0.32)';
      ctx.beginPath();
      ctx.moveTo(-98, -32);
      ctx.lineTo(-44, -28);
      ctx.lineTo(18, -openH);
      ctx.lineTo(54, 0);
      ctx.lineTo(18, openH);
      ctx.lineTo(-44, 28);
      ctx.lineTo(-98, 32);
      ctx.closePath();
      ctx.fill();

      drawCalloutPill(ctx, 20, -28, 22, -74, 'IRIS', '#facc15');
      drawCalloutPill(ctx, 58, 18, 92, 62, 'SENSOR', '#10b981');
      return true;
    }

    case 'circuit-relay-cutaway': {
      const closed = Math.sin(t * 3) > -0.15;
      // Clear relay housing
      rr(ctx, -74, -56, 148, 112, 10);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Copper electromagnet coil
      rr(ctx, -56, -24, 48, 56, 5);
      ctx.fillStyle = '#d97706';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();
      for (let i = 0; i < 6; i += 1) {
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-54, -18 + i * 8);
        ctx.lineTo(-10, -18 + i * 8);
        ctx.stroke();
      }
      // Magnetic arcs pulling arm
      if (closed) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(-8, 2, 18, -0.8, 0.8);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // Pivoting contact arm
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(14, 38);
      ctx.lineTo(closed ? 22 : 42, -26);
      ctx.stroke();
      // Output lamp indicator
      ctx.beginPath();
      ctx.arc(48, -26, 11, 0, Math.PI * 2);
      ctx.fillStyle = closed ? '#facc15' : '#475569';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();

      drawCalloutPill(ctx, -32, 6, -92, 68, 'KOIL TEMBAGA', '#d97706');
      drawCalloutPill(ctx, 48, -26, 94, -68, closed ? 'KONTAK ON' : 'OFF', closed ? '#22c55e' : '#ef4444');
      return true;
    }

    case 'jet-turbine-cutaway': {
      // Aerodynamic nacelle casing cutaway
      const nacGrad = ctx.createLinearGradient(-90, -50, 90, 50);
      nacGrad.addColorStop(0, '#334155');
      nacGrad.addColorStop(0.5, '#64748b');
      nacGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = nacGrad;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      rr(ctx, -88, -48, 176, 96, 14);
      ctx.fill();
      ctx.stroke();

      // Bypass air duct channel (top & bottom)
      ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.fillRect(-82, -44, 164, 14);
      ctx.fillRect(-82, 30, 164, 14);

      // Rotating fan rotor hub & blades on left
      const fanAngle = t * 9;
      ctx.save();
      ctx.translate(-62, 0);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 8; i += 1) {
        const a = fanAngle + (i * Math.PI) / 4;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
        ctx.lineTo(Math.cos(a) * 36, Math.sin(a) * 36);
        ctx.stroke();
      }
      ctx.restore();

      // Axial compressor stages (stepped gray disks)
      const compStages = [
        { x: -36, h: 48, w: 9 },
        { x: -24, h: 42, w: 8 },
        { x: -14, h: 36, w: 7 },
        { x: -5, h: 30, w: 6 },
      ];
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      compStages.forEach((st) => {
        rr(ctx, st.x, -st.h / 2, st.w, st.h, 2);
        ctx.fill();
        ctx.stroke();
      });

      // Annular combustion chamber with pulsing fiery flame (1700°C)
      const flamePulse = 0.5 + 0.5 * Math.sin(t * 14);
      const fireGrad = ctx.createRadialGradient(16, 0, 2, 16, 0, 26);
      fireGrad.addColorStop(0, '#fef08a');
      fireGrad.addColorStop(0.45, '#f97316');
      fireGrad.addColorStop(1, 'rgba(239, 68, 68, 0.1)');
      ctx.fillStyle = fireGrad;
      ctx.beginPath();
      ctx.ellipse(16, 0, 20 + flamePulse * 4, 14 + flamePulse * 2, 0, 0, Math.PI * 2);
      ctx.fill();

      // High & low pressure turbine disks
      ctx.fillStyle = '#cbd5e1';
      rr(ctx, 36, -18, 8, 36, 2);
      ctx.fill();
      ctx.stroke();
      rr(ctx, 47, -22, 9, 44, 2);
      ctx.fill();
      ctx.stroke();

      // Exhaust cone & high-speed shockwave plume
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(58, -12);
      ctx.lineTo(76, 0);
      ctx.lineTo(58, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing supersonic jet thrust plume
      const thrustGrad = ctx.createLinearGradient(74, 0, 110, 0);
      thrustGrad.addColorStop(0, 'rgba(249, 115, 22, 0.85)');
      thrustGrad.addColorStop(0.4, 'rgba(56, 189, 248, 0.7)');
      thrustGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = thrustGrad;
      ctx.beginPath();
      ctx.moveTo(76, -10);
      ctx.lineTo(108 + flamePulse * 6, 0);
      ctx.lineTo(76, 10);
      ctx.closePath();
      ctx.fill();

      drawCalloutPill(ctx, -62, -34, -86, -72, 'FAN TITANIUM', '#38bdf8');
      drawCalloutPill(ctx, 16, 0, 18, -68, '1700°C RUANG BAKAR', '#f97316');
      drawCalloutPill(ctx, 84, 0, 92, 68, '70,000 LBF', '#facc15');
      return true;
    }

    case 'submarine-hull-cutaway': {
      // Deep sea ambient pressure vectors
      const wave = Math.sin(t * 3.5);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.8;
      [-70, -35, 0, 35, 70].forEach((ox) => {
        // Top inward hydrostatic force arrows
        ctx.beginPath();
        ctx.moveTo(ox, -68 - wave * 3);
        ctx.lineTo(ox, -52);
        ctx.lineTo(ox - 3, -56);
        ctx.moveTo(ox, -52);
        ctx.lineTo(ox + 3, -56);
        ctx.stroke();
        // Bottom inward hydrostatic force arrows
        ctx.beginPath();
        ctx.moveTo(ox, 68 + wave * 3);
        ctx.lineTo(ox, 52);
        ctx.lineTo(ox - 3, 56);
        ctx.moveTo(ox, 52);
        ctx.lineTo(ox + 3, 56);
        ctx.stroke();
      });

      // Teardrop outer hull cutaway
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-84, 0);
      ctx.bezierCurveTo(-84, -46, 56, -46, 78, 0);
      ctx.bezierCurveTo(56, 46, -84, 46, -84, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Outer ballast flood tanks (with animated water line)
      ctx.fillStyle = 'rgba(14, 165, 233, 0.35)';
      ctx.fillRect(-70, -38, 32, 14);
      ctx.fillRect(-70, 24, 32, 14);
      ctx.fillRect(36, -38, 30, 14);
      ctx.fillRect(36, 24, 30, 14);

      // Central thick-walled spherical titanium pressure cabin (12 cm thick wall)
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(-8, 0, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Inner pressurized sphere cabin
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(-8, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      // Glowing control cockpit monitors
      ctx.fillStyle = '#10b981';
      ctx.fillRect(-18, -8, 8, 16);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-6, -8, 8, 16);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(6, -8, 8, 16);

      // Propeller on stern
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 4;
      const propA = t * 6;
      ctx.beginPath();
      ctx.moveTo(82, Math.sin(propA) * 18);
      ctx.lineTo(82, -Math.sin(propA) * 18);
      ctx.stroke();

      drawCalloutPill(ctx, -8, -36, -10, -74, 'BOLA TITANIUM 12CM', '#38bdf8');
      drawCalloutPill(ctx, -54, 30, -82, 68, 'TANGKI BALAS', '#0284c7');
      drawCalloutPill(ctx, 48, 0, 92, -64, '1,000 ATMOSFER', '#f43f5e');
      return true;
    }

    case 'watch-tourbillon-cutaway': {
      // Circular perlage watch movement base
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Concentric movement bridges & perlage pattern
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.25)';
      ctx.lineWidth = 1.2;
      for (let r = 20; r <= 56; r += 12) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Revolving Tourbillon Carriage Cage (anti-gravity rotation 1 rpm)
      const rot = t * 1.6;
      ctx.save();
      ctx.rotate(rot);

      // Golden brass balance wheel rim with regulation weight screws
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI) / 4;
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 44, Math.sin(a) * 44, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3-arm skeleton tourbillon bridge
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 3.6;
      for (let i = 0; i < 3; i += 1) {
        const a = (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 42, Math.sin(a) * 42);
        ctx.stroke();
      }

      // Breathing Invar hairspring spiral (28,800 vph oscillation)
      const pulse = Math.sin(t * 12);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let theta = 0; theta < Math.PI * 6; theta += 0.25) {
        const rad = 5 + (theta / (Math.PI * 6)) * (20 + pulse * 3.5);
        const sx = Math.cos(theta) * rad;
        const sy = Math.sin(theta) * rad;
        if (theta === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      // Central synthetic ruby jewel bearing
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.restore();

      drawCalloutPill(ctx, 0, -44, 0, -78, 'SANGKAR PUTAR 1 RPM', '#fbbf24');
      drawCalloutPill(ctx, 32, 28, 86, 68, '28,800 VPH', '#38bdf8');
      drawCalloutPill(ctx, -30, 24, -84, 68, 'RUBY ANTI-GESEK', '#e11d48');
      return true;
    }

    case 'neural-brain-mesh': {
      // Neural network node columns
      const layers = [
        { x: -58, count: 4, label: 'INPUT' },
        { x: -18, count: 5, label: 'HIDDEN 1' },
        { x: 18, count: 5, label: 'HIDDEN 2' },
        { x: 58, count: 3, label: 'OUTPUT' },
      ];

      // Draw all synpatic weight connections
      for (let l = 0; l < layers.length - 1; l += 1) {
        const left = layers[l];
        const right = layers[l + 1];
        for (let i = 0; i < left.count; i += 1) {
          const ly = ((i - (left.count - 1) / 2) * 88) / Math.max(1, left.count - 1);
          for (let j = 0; j < right.count; j += 1) {
            const ry = ((j - (right.count - 1) / 2) * 88) / Math.max(1, right.count - 1);
            const active = Math.sin(t * 5 + i * 2 + j * 3) > 0.15;
            ctx.strokeStyle = active ? 'rgba(56, 189, 248, 0.7)' : 'rgba(100, 116, 139, 0.22)';
            ctx.lineWidth = active ? 2 : 1;
            ctx.beginPath();
            ctx.moveTo(left.x, ly);
            ctx.lineTo(right.x, ry);
            ctx.stroke();
          }
        }
      }

      // Draw nodes with glowing activation states
      layers.forEach((l, lIdx) => {
        for (let i = 0; i < l.count; i += 1) {
          const y = ((i - (l.count - 1) / 2) * 88) / Math.max(1, l.count - 1);
          const act = 0.5 + 0.5 * Math.sin(t * 6 + lIdx * 2 + i * 1.5);
          ctx.beginPath();
          ctx.arc(l.x, y, 7, 0, Math.PI * 2);
          ctx.fillStyle = lIdx === 3 ? (act > 0.6 ? '#10b981' : '#334155') : act > 0.5 ? '#38bdf8' : '#1e293b';
          ctx.fill();
          ctx.strokeStyle = lIdx === 3 ? '#34d399' : '#0284c7';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      });

      drawCalloutPill(ctx, -58, -44, -86, -72, '0.4s WATCHTIME', '#38bdf8');
      drawCalloutPill(ctx, 0, 44, 0, 74, 'EMBEDDING VEKTOR', '#a855f7');
      drawCalloutPill(ctx, 58, -32, 88, -72, 'PREDIKSI FYP', '#10b981');
      return true;
    }

    case 'black-hole-vortex': {
      // Distorted spacetime grid warping inward
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.lineWidth = 1.2;
      for (let r = 38; r <= 88; r += 14) {
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 0.45, 0.2, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Relativistic plasma jets (firing top & bottom)
      const jetPulse = Math.sin(t * 12);
      const jetGrad = ctx.createLinearGradient(0, -96, 0, 96);
      jetGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      jetGrad.addColorStop(0.2, 'rgba(56, 189, 248, 0.85)');
      jetGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.9)');
      jetGrad.addColorStop(0.8, 'rgba(168, 85, 247, 0.85)');
      jetGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.strokeStyle = jetGrad;
      ctx.lineWidth = 4 + jetPulse;
      ctx.beginPath();
      ctx.moveTo(0, -92);
      ctx.lineTo(0, 92);
      ctx.stroke();

      // Swirling glowing relativistic accretion disk with Doppler beaming
      const diskGrad = ctx.createRadialGradient(0, 0, 24, 0, 0, 74);
      diskGrad.addColorStop(0, 'rgba(254, 240, 138, 0.9)');
      diskGrad.addColorStop(0.4, 'rgba(249, 115, 22, 0.8)');
      diskGrad.addColorStop(0.8, 'rgba(56, 189, 248, 0.4)');
      diskGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = diskGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, 74, 28, -0.22, 0, Math.PI * 2);
      ctx.fill();

      // Relativistic Einstein photon ring (bright distorted halo)
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, 31, 0, Math.PI * 2);
      ctx.stroke();

      // Pitch black Event Horizon & Singularity Core
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(0, 0, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      drawCalloutPill(ctx, 0, -28, 0, -78, 'CAKRAWALA PERISTIWA', '#38bdf8');
      drawCalloutPill(ctx, -56, 12, -88, 68, 'ACCRETION DISK', '#f97316');
      drawCalloutPill(ctx, 48, 12, 88, 68, 'DILATASI WAKTU', '#facc15');
      return true;
    }

    default:
      return false;
  }
}

function drawOpuscarObject(
  ctx: CanvasRenderingContext2D,
  obj: OpuscarObjectId,
  cx: number,
  cy: number,
  scale: number,
  style: OpuscarStyleDef,
  t: number,
  localT: number,
  meta?: { label?: string; bigNumber?: string; chapter?: string },
) {
  if (obj === 'none') return;
  const p = style.palette;
  const isWireframe =
    style.engine === 'blueprint' ||
    style.engine === 'chalkboard' ||
    style.engine === 'ascii-crt' ||
    style.engine === 'circuit-board' ||
    style.engine === 'exploded-3d' ||
    style.engine === 'infinite-canvas';
  const strokeCol = isWireframe || p.border.startsWith('rgba(') ? p.ink : p.border;
  const fillPrimary = isWireframe ? 'rgba(255,255,255,0.06)' : p.surface;
  const bob = style.engine === 'swiss-motion' || style.engine === 'glass-launch' ? 0 : Math.sin(t * 2.1 + cx * 0.01) * 5;
  const strokeW = style.engine === 'pop-art' ? 5.5 : style.engine === 'blueprint' || style.engine === 'crosshatch-ink' ? 2.6 : 3.4;

  // Render full-color shaded cutaway objects directly for authentic mechanical clarity!
  if (
    !isWireframe &&
    (obj === 'rice-cooker-cutaway' ||
      obj === 'magnet-spring-switch' ||
      obj === 'piston-engine-cutaway' ||
      obj === 'battery-cell-cutaway' ||
      obj === 'camera-lens-cutaway' ||
      obj === 'circuit-relay-cutaway' ||
      obj === 'jet-turbine-cutaway' ||
      obj === 'submarine-hull-cutaway' ||
      obj === 'watch-tourbillon-cutaway' ||
      obj === 'neural-brain-mesh' ||
      obj === 'black-hole-vortex')
  ) {
    ctx.save();
    ctx.translate(cx, cy + bob * 0.45);
    ctx.scale(scale, scale);
    drawCutawayHeroObject(ctx, obj, t, localT, meta);
    ctx.restore();
    return;
  }

  // Special Risograph dual-ink offset pass helper
  const drawShape = (drawFn: (offX: number, offY: number, ink: string, fill: string) => void) => {
    if (style.engine === 'risograph') {
      ctx.save();
      ctx.globalAlpha = 0.72;
      drawFn(-5, -3, p.accentSecondary, `${p.accentSecondary}33`);
      drawFn(5, 3, p.accent, `${p.accent}33`);
      ctx.globalAlpha = 1;
      drawFn(0, 0, p.ink, 'rgba(255,255,255,0.02)');
      ctx.restore();
    } else if (style.engine === 'pop-art') {
      ctx.save();
      drawFn(8, 8, '#09090b', '#09090b');
      drawFn(0, 0, strokeCol, fillPrimary);
      ctx.restore();
    } else {
      drawFn(0, 0, strokeCol, fillPrimary);
    }
  };

  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(scale, scale);

  // Subtle shadow disc for solid editorial styles
  if (!isWireframe && style.engine !== 'swiss-motion' && style.engine !== 'pop-art') {
    ctx.beginPath();
    ctx.ellipse(0, 108, 86, 20, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.09)';
    ctx.fill();
  }

  // ASCII CRT renders crisp monochrome phosphor glyph frame around silhouette
  if (style.engine === 'ascii-crt') {
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'center';
    const artRows = getAsciiSilhouette(obj);
    artRows.forEach((row, idx) => {
      ctx.fillText(row, 0, -80 + idx * 21);
    });
    ctx.restore();
    return;
  }

  drawShape((ox, oy, ink, fill) => {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.strokeStyle = ink;
    ctx.fillStyle = fill;
    ctx.lineWidth = strokeW;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    switch (obj) {
      case 'balance-scale': {
        // Base & pillar
        ctx.beginPath();
        ctx.moveTo(-48, 82);
        ctx.lineTo(48, 82);
        ctx.moveTo(0, 82);
        ctx.lineTo(0, -64);
        ctx.stroke();
        // Tilting beam
        const tilt = Math.sin(t * 1.8) * 0.14;
        ctx.save();
        ctx.translate(0, -56);
        ctx.rotate(tilt);
        ctx.beginPath();
        ctx.moveTo(-88, 0);
        ctx.lineTo(88, 0);
        ctx.stroke();
        // Left pan
        ctx.beginPath();
        ctx.moveTo(-80, 0);
        ctx.lineTo(-102, 54);
        ctx.lineTo(-58, 54);
        ctx.closePath();
        ctx.fillStyle = p.accent;
        ctx.fill();
        ctx.stroke();
        // Right pan
        ctx.beginPath();
        ctx.moveTo(80, 0);
        ctx.lineTo(58, 54);
        ctx.lineTo(102, 54);
        ctx.closePath();
        ctx.fillStyle = p.accentSecondary;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        break;
      }

      case 'trading-candlestick': {
        rr(ctx, -96, -86, 192, 168, style.engine === 'swiss-motion' || style.engine === 'pixel-rpg' ? 0 : 18);
        ctx.fill();
        ctx.stroke();
        const candles = [
          { x: -60, y1: 42, y2: -10, o: 26, c: 2, bull: true },
          { x: -30, y1: 28, y2: -22, o: 4, c: 16, bull: false },
          { x: 0, y1: 18, y2: -46, o: 12, c: -32, bull: true },
          { x: 30, y1: -8, y2: -58, o: -30, c: -16, bull: false },
          { x: 60, y1: -18, y2: -74, o: -22, c: -62, bull: true },
        ];
        const grow = easeOutCubic(Math.min(1, localT * 1.4));
        candles.forEach((c) => {
          const top = Math.min(c.o, c.c) * grow;
          const h = Math.max(8, Math.abs(c.c - c.o) * grow);
          ctx.beginPath();
          ctx.moveTo(c.x, c.y1 * grow);
          ctx.lineTo(c.x, c.y2 * grow);
          ctx.stroke();
          ctx.fillStyle = c.bull ? p.accent : p.accentSecondary;
          ctx.fillRect(c.x - 10, top, 20, h);
          ctx.strokeRect(c.x - 10, top, 20, h);
        });
        break;
      }

      case 'bar-growth': {
        const grow = easeOutCubic(Math.min(1, localT * 1.5));
        [
          { x: -78, h: 42 * grow, col: p.accentSecondary },
          { x: -36, h: 78 * grow, col: p.accentSecondary },
          { x: 6, h: 118 * grow, col: p.accent },
          { x: 48, h: 158 * grow, col: p.accent },
        ].forEach((b) => {
          ctx.fillStyle = b.col;
          ctx.fillRect(b.x, 76 - b.h, 30, b.h);
          ctx.strokeRect(b.x, 76 - b.h, 30, b.h);
        });
        ctx.beginPath();
        ctx.moveTo(-94, 76);
        ctx.lineTo(94, 76);
        ctx.stroke();
        break;
      }

      case 'megaphone-viral': {
        ctx.save();
        ctx.rotate(-0.18);
        ctx.beginPath();
        ctx.moveTo(-76, -18);
        ctx.lineTo(42, -62);
        ctx.lineTo(42, 48);
        ctx.lineTo(-76, 12);
        ctx.closePath();
        ctx.fillStyle = p.accent;
        ctx.fill();
        ctx.stroke();
        rr(ctx, -64, 14, 24, 52, 6);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.stroke();
        // Sound waves
        [1, 2].forEach((ring) => {
          ctx.beginPath();
          ctx.arc(54, -7, 18 * ring + ((t * 24) % 14), -0.65, 0.65);
          ctx.strokeStyle = p.accentSecondary;
          ctx.stroke();
        });
        ctx.restore();
        break;
      }

      case 'server-lock': {
        rr(ctx, -66, -86, 132, 168, style.engine === 'swiss-motion' ? 0 : 12);
        ctx.fill();
        ctx.stroke();
        for (let i = 0; i < 3; i += 1) {
          const sy = -62 + i * 44;
          ctx.strokeRect(-48, sy, 96, 28);
          ctx.beginPath();
          ctx.arc(-32, sy + 14, 5, 0, Math.PI * 2);
          ctx.fillStyle = i % 2 === 0 ? p.accent : p.accentSecondary;
          ctx.fill();
        }
        // Padlock front
        rr(ctx, 26, 20, 56, 48, 8);
        ctx.fillStyle = p.accent;
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(54, 20, 16, Math.PI, 0);
        ctx.stroke();
        break;
      }

      case 'shield-vault': {
        ctx.beginPath();
        ctx.moveTo(0, -90);
        ctx.lineTo(74, -56);
        ctx.lineTo(64, 26);
        ctx.quadraticCurveTo(0, 92, 0, 92);
        ctx.quadraticCurveTo(0, 92, -64, 26);
        ctx.lineTo(-74, -56);
        ctx.closePath();
        ctx.fillStyle = p.accent;
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -4, 30, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isWireframe ? p.ink : '#0f172a';
        ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Rp', 0, -2);
        break;
      }

      case 'bot-radar': {
        [78, 52, 26].forEach((r, idx) => {
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.strokeStyle = idx === 0 ? p.accentSecondary : ink;
          ctx.setLineDash(idx === 0 ? [8, 6] : []);
          ctx.stroke();
        });
        ctx.setLineDash([]);
        const a = t * 2.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 76, Math.sin(a) * 76);
        ctx.strokeStyle = p.accent;
        ctx.lineWidth = 4;
        ctx.stroke();
        [0.4, 2.3, 4.3].forEach((ang, i) => {
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * (44 + i * 12), Math.sin(ang) * (44 + i * 12), 9, 0, Math.PI * 2);
          ctx.fillStyle = p.accent;
          ctx.fill();
          ctx.stroke();
        });
        break;
      }

      case 'checklist-board': {
        rr(ctx, -68, -82, 136, 168, 12);
        ctx.fill();
        ctx.stroke();
        rr(ctx, -28, -96, 56, 24, 6);
        ctx.fillStyle = p.accent;
        ctx.fill();
        ctx.stroke();
        for (let i = 0; i < 3; i += 1) {
          const y = -34 + i * 42;
          ctx.fillStyle = p.accent;
          ctx.fillRect(-44, y - 10, 20, 20);
          ctx.strokeRect(-44, y - 10, 20, 20);
          ctx.beginPath();
          ctx.moveTo(-12, y);
          ctx.lineTo(44, y);
          ctx.stroke();
        }
        break;
      }

      case 'magnifier-lens': {
        ctx.beginPath();
        ctx.arc(-14, -14, 52, 0, Math.PI * 2);
        ctx.fillStyle = `${p.accentSecondary}33`;
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(24, 24);
        ctx.lineTo(74, 74);
        ctx.lineWidth = strokeW * 2.2;
        ctx.stroke();
        break;
      }

      case 'rocket-ipo': {
        ctx.beginPath();
        ctx.moveTo(0, -90);
        ctx.quadraticCurveTo(44, -36, 36, 44);
        ctx.lineTo(-36, 44);
        ctx.quadraticCurveTo(-44, -36, 0, -90);
        ctx.closePath();
        ctx.fillStyle = p.accent;
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -18, 15, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.stroke();
        // Flame
        ctx.beginPath();
        ctx.moveTo(-18, 48);
        ctx.lineTo(0, 88 + Math.sin(t * 20) * 8);
        ctx.lineTo(18, 48);
        ctx.closePath();
        ctx.fillStyle = p.accentSecondary;
        ctx.fill();
        break;
      }

      case 'hourglass-time': {
        ctx.beginPath();
        ctx.moveTo(-54, -76);
        ctx.lineTo(54, -76);
        ctx.lineTo(8, 0);
        ctx.lineTo(54, 76);
        ctx.lineTo(-54, 76);
        ctx.lineTo(-8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-36, 68);
        ctx.lineTo(36, 68);
        ctx.lineTo(0, 26);
        ctx.closePath();
        ctx.fillStyle = p.accent;
        ctx.fill();
        break;
      }

      case 'brass-key': {
        ctx.save();
        ctx.rotate(-0.4);
        ctx.beginPath();
        ctx.arc(-44, 0, 34, 0, Math.PI * 2);
        ctx.fillStyle = p.accent;
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(-10, -10, 96, 20);
        ctx.strokeRect(-10, -10, 96, 20);
        ctx.fillRect(54, 10, 14, 24);
        ctx.fillRect(72, 10, 12, 20);
        ctx.restore();
        break;
      }

      case 'microchip-cpu': {
        rr(ctx, -56, -56, 112, 112, 8);
        ctx.fillStyle = p.accentSecondary;
        ctx.fill();
        ctx.stroke();
        for (let i = -36; i <= 36; i += 24) {
          ctx.beginPath();
          ctx.moveTo(i, -56);
          ctx.lineTo(i, -82);
          ctx.moveTo(i, 56);
          ctx.lineTo(i, 82);
          ctx.moveTo(-56, i);
          ctx.lineTo(-82, i);
          ctx.moveTo(56, i);
          ctx.lineTo(82, i);
          ctx.stroke();
        }
        ctx.fillStyle = p.accent;
        ctx.fillRect(-28, -28, 56, 56);
        ctx.strokeRect(-28, -28, 56, 56);
        break;
      }

      case 'laptop-ui': {
        // Upper display bezel
        rr(ctx, -78, -74, 156, 102, 10);
        ctx.fill();
        ctx.stroke();
        // Browser chrome top strip + 3 traffic-light dots
        ctx.fillStyle = `${p.ink}10`;
        ctx.fillRect(-70, -64, 140, 20);
        ['#fb7185', '#fbbf24', '#34d399'].forEach((col, i) => {
          ctx.beginPath();
          ctx.arc(-56 + i * 13, -54, 4, 0, Math.PI * 2);
          ctx.fillStyle = col;
          ctx.fill();
        });
        // Inner UI blocks
        rr(ctx, -60, -34, 68, 48, 6);
        ctx.fillStyle = p.accent;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = p.accentSecondary;
        ctx.fillRect(18, -32, 44, 12);
        ctx.strokeRect(18, -32, 44, 12);
        ctx.fillRect(18, -12, 44, 24);
        ctx.strokeRect(18, -12, 44, 24);
        // Slanted keyboard base
        ctx.beginPath();
        ctx.moveTo(-78, 30);
        ctx.lineTo(78, 30);
        ctx.lineTo(98, 72);
        ctx.lineTo(-98, 72);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.stroke();
        // Trackpad cutout
        rr(ctx, -24, 52, 48, 12, 4);
        ctx.fillStyle = `${p.ink}22`;
        ctx.fill();
        break;
      }

      case 'envelope-leak': {
        // Emerging document / leaked API token sheet
        const slide = Math.sin(t * 2.2) * 5;
        rr(ctx, -56, -84 + slide, 112, 92, 8);
        ctx.fillStyle = p.accent;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = p.highlightText;
        ctx.font = '700 16px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('KEY_LIVE', 0, -56 + slide);
        ctx.beginPath();
        ctx.moveTo(-36, -34 + slide);
        ctx.lineTo(36, -34 + slide);
        ctx.stroke();
        // Open envelope back & pocket
        rr(ctx, -78, -24, 156, 98, 10);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-76, -22);
        ctx.lineTo(0, 32);
        ctx.lineTo(76, -22);
        ctx.stroke();
        // Alert badge
        ctx.beginPath();
        ctx.arc(58, -46, 20, 0, Math.PI * 2);
        ctx.fillStyle = '#fb7185';
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('!', 58, -45);
        break;
      }

      case 'paper-plane': {
        ctx.save();
        ctx.rotate(-0.18);
        // Dashed flight trail
        ctx.beginPath();
        ctx.moveTo(-92, 46);
        ctx.quadraticCurveTo(-56, 36, -32, 16);
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = p.accentSecondary;
        ctx.stroke();
        ctx.setLineDash([]);
        // Main upper wing
        ctx.beginPath();
        ctx.moveTo(-68, -6);
        ctx.lineTo(84, -46);
        ctx.lineTo(22, 62);
        ctx.lineTo(-4, 16);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.stroke();
        // Center fold shadow
        ctx.beginPath();
        ctx.moveTo(-4, 16);
        ctx.lineTo(84, -46);
        ctx.lineTo(-26, 4);
        ctx.closePath();
        ctx.fillStyle = p.accent;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        break;
      }

      case 'trophy-podium': {
        // Podium base
        rr(ctx, -64, 48, 128, 32, 6);
        ctx.fillStyle = p.accentSecondary;
        ctx.fill();
        ctx.stroke();
        // Cup handles
        ctx.beginPath();
        ctx.arc(-44, -36, 22, Math.PI * 0.5, Math.PI * 1.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(44, -36, 22, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.stroke();
        // Cup bowl
        ctx.beginPath();
        ctx.moveTo(-44, -68);
        ctx.lineTo(44, -68);
        ctx.quadraticCurveTo(42, 4, 0, 12);
        ctx.quadraticCurveTo(-42, 4, -44, -68);
        ctx.closePath();
        ctx.fillStyle = p.accent;
        ctx.fill();
        ctx.stroke();
        // Stem
        ctx.fillRect(-10, 12, 20, 36);
        ctx.strokeRect(-10, 12, 20, 36);
        break;
      }

      case 'mountain-sun': {
        // Rising sun disc
        ctx.beginPath();
        ctx.arc(38, -42, 28, 0, Math.PI * 2);
        ctx.fillStyle = p.accentSecondary;
        ctx.fill();
        ctx.stroke();
        // Back peak
        ctx.beginPath();
        ctx.moveTo(-24, 64);
        ctx.lineTo(36, -24);
        ctx.lineTo(88, 64);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.stroke();
        // Main front peak
        ctx.beginPath();
        ctx.moveTo(-88, 64);
        ctx.lineTo(-18, -56);
        ctx.lineTo(52, 64);
        ctx.closePath();
        ctx.fillStyle = p.accent;
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'lantern-glow': {
        // Top hook line & cap
        ctx.beginPath();
        ctx.moveTo(0, -90);
        ctx.lineTo(0, -68);
        ctx.stroke();
        rr(ctx, -26, -68, 52, 14, 4);
        ctx.fillStyle = ink;
        ctx.fill();
        // Lantern body
        ctx.beginPath();
        ctx.ellipse(0, -4, 52, 56, 0, 0, Math.PI * 2);
        ctx.fillStyle = p.accent;
        ctx.fill();
        ctx.stroke();
        // Inner ribs
        ctx.beginPath();
        ctx.ellipse(0, -4, 24, 56, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Bottom cap + tassel
        rr(ctx, -26, 48, 52, 14, 4);
        ctx.fillStyle = ink;
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, 62);
        ctx.lineTo(0, 90);
        ctx.stroke();
        break;
      }

      case 'dna-helix': {
        const rungs = 9;
        for (let i = 0; i < rungs; i += 1) {
          const y = -68 + i * 17;
          const phase = t * 2.8 + i * 0.58;
          const x1 = Math.sin(phase) * 44;
          const x2 = -x1;
          const z = Math.cos(phase);
          ctx.strokeStyle = i % 2 === 0 ? p.accent : p.accentSecondary;
          ctx.lineWidth = 4.2;
          ctx.globalAlpha = 0.5 + (z + 1) * 0.25;
          ctx.beginPath();
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          ctx.stroke();

          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(x1, y, 7.5 + z * 2.2, 0, Math.PI * 2);
          ctx.fillStyle = p.accent;
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(x2, y, 7.5 - z * 2.2, 0, Math.PI * 2);
          ctx.fillStyle = p.accentSecondary;
          ctx.fill();
          ctx.stroke();
        }
        // Floating cellular spheres
        for (let c = 0; c < 3; c += 1) {
          const cx = (c - 1) * 66 + Math.sin(t * 1.9 + c * 2) * 8;
          const cy = -44 + c * 42 + Math.cos(t * 2.2 + c) * 9;
          ctx.beginPath();
          ctx.arc(cx, cy, 5, 0, Math.PI * 2);
          ctx.fillStyle = c === 1 ? '#facc15' : p.accent;
          ctx.globalAlpha = 0.72;
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      }

      case 'solar-orbit': {
        // Orbit tracks
        const tracks = [
          { rx: 86, ry: 30, rot: -0.25, speed: 1.5, r: 9, col: '#38bdf8', ring: false },
          { rx: 64, ry: 22, rot: 0.28, speed: -2.2, r: 10.5, col: '#f59e0b', ring: true },
          { rx: 46, ry: 17, rot: -0.1, speed: 3.1, r: 6.5, col: '#f43f5e', ring: false },
        ];
        tracks.forEach((tr) => {
          ctx.save();
          ctx.rotate(tr.rot);
          ctx.strokeStyle = `${p.ink}44`;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.ellipse(0, 0, tr.rx, tr.ry, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          const ang = t * tr.speed;
          const pxO = Math.cos(ang) * tr.rx;
          const pyO = Math.sin(ang) * tr.ry;
          if (tr.ring) {
            ctx.strokeStyle = '#fde68a';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.ellipse(pxO, pyO, tr.r * 1.9, tr.r * 0.65, -0.35, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(pxO, pyO, tr.r, 0, Math.PI * 2);
          ctx.fillStyle = tr.col;
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        });
        // Glowing Sun core
        const sunPulse = 28 + Math.sin(t * 3.8) * 2.5;
        const sunGlow = ctx.createRadialGradient(0, 0, 6, 0, 0, sunPulse * 2.1);
        sunGlow.addColorStop(0, '#fef08a');
        sunGlow.addColorStop(0.5, 'rgba(251,146,60,0.45)');
        sunGlow.addColorStop(1, 'rgba(251,146,60,0)');
        ctx.fillStyle = sunGlow;
        ctx.beginPath();
        ctx.arc(0, 0, sunPulse * 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, sunPulse, 0, Math.PI * 2);
        ctx.fillStyle = '#fb923c';
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.8;
        ctx.stroke();
        break;
      }

      case 'heart-pulse': {
        const beatPhase = (t * 1.8) % 1;
        const beat = beatPhase < 0.16 ? 1 + Math.sin((beatPhase / 0.16) * Math.PI) * 0.14 : beatPhase < 0.34 ? 1 + Math.sin(((beatPhase - 0.16) / 0.18) * Math.PI) * 0.08 : 1;
        // Expanding pulse halo
        ctx.save();
        ctx.globalAlpha = Math.max(0, 0.35 - beatPhase * 0.35);
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 2, 54 + beatPhase * 42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Stylized heart
        ctx.save();
        ctx.scale(beat, beat);
        ctx.beginPath();
        ctx.moveTo(0, 56);
        ctx.bezierCurveTo(-76, 12, -80, -56, -24, -56);
        ctx.bezierCurveTo(-8, -56, 0, -40, 0, -34);
        ctx.bezierCurveTo(0, -40, 8, -56, 24, -56);
        ctx.bezierCurveTo(80, -56, 76, 12, 0, 56);
        ctx.closePath();
        const hg = ctx.createLinearGradient(-40, -50, 40, 56);
        hg.addColorStop(0, '#fb7185');
        hg.addColorStop(1, '#e11d48');
        ctx.fillStyle = hg;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3.2;
        ctx.stroke();
        // Gloss highlight
        ctx.beginPath();
        ctx.ellipse(-28, -28, 12, 7, -0.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fill();
        ctx.restore();

        // Live ECG heartbeat line
        ctx.beginPath();
        for (let i = -84; i <= 84; i += 4) {
          const u = ((i + 84) / 168 + t * 0.9) % 1;
          let ey = 0;
          if (u > 0.42 && u < 0.47) ey = -10 * Math.sin(((u - 0.42) / 0.05) * Math.PI);
          else if (u >= 0.47 && u < 0.51) ey = 14 * Math.sin(((u - 0.47) / 0.04) * Math.PI);
          else if (u >= 0.51 && u < 0.57) ey = -34 * Math.sin(((u - 0.51) / 0.06) * Math.PI);
          else if (u >= 0.57 && u < 0.62) ey = 18 * Math.sin(((u - 0.57) / 0.05) * Math.PI);
          if (i === -84) ctx.moveTo(i, 4 + ey);
          else ctx.lineTo(i, 4 + ey);
        }
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.6;
        ctx.lineJoin = 'round';
        ctx.stroke();
        break;
      }

      case 'compass-map': {
        // Outer folded map diamond card
        ctx.save();
        ctx.rotate(-0.08 + Math.sin(t * 0.8) * 0.03);
        rr(ctx, -78, -62, 156, 124, 14);
        ctx.fillStyle = '#fef3c7';
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        ctx.stroke();
        // Dashed route arc
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 6]);
        ctx.lineDashOffset = -t * 28;
        ctx.beginPath();
        ctx.moveTo(-54, 34);
        ctx.bezierCurveTo(-20, -40, 26, 48, 52, -32);
        ctx.stroke();
        ctx.setLineDash([]);
        // Destination pin
        ctx.beginPath();
        ctx.arc(52, -32, 7.5, 0, Math.PI * 2);
        ctx.fillStyle = '#dc2626';
        ctx.fill();
        ctx.restore();
        // Rotating brass compass rose
        ctx.beginPath();
        ctx.arc(0, 0, 48, 0, Math.PI * 2);
        ctx.fillStyle = '#f8fafc';
        ctx.fill();
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.save();
        ctx.rotate(Math.sin(t * 1.4) * 0.65 - 0.35);
        ctx.beginPath();
        ctx.moveTo(0, -38);
        ctx.lineTo(10, 0);
        ctx.lineTo(0, 38);
        ctx.lineTo(-10, 0);
        ctx.closePath();
        ctx.fillStyle = '#e11d48';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(10, 0);
        ctx.lineTo(0, 38);
        ctx.lineTo(-10, 0);
        ctx.closePath();
        ctx.fillStyle = '#1e293b';
        ctx.fill();
        ctx.restore();
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = '#facc15';
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.stroke();
        break;
      }

      case 'book-spark': {
        const flip = Math.sin(t * 2.2) * 0.14;
        // Left & right open pages
        ctx.fillStyle = '#fffbeb';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -28);
        ctx.quadraticCurveTo(-40, -56, -82, -32);
        ctx.lineTo(-82, 42);
        ctx.quadraticCurveTo(-40, 22, 0, 48);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, -28);
        ctx.quadraticCurveTo(40, -56, 82, -32);
        ctx.lineTo(82, 42);
        ctx.quadraticCurveTo(40, 22, 0, 48);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Book spine & color cover rim
        ctx.strokeStyle = p.accent;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-84, 48);
        ctx.quadraticCurveTo(-42, 30, 0, 55);
        ctx.quadraticCurveTo(42, 30, 84, 48);
        ctx.stroke();

        // Animated turning sheet
        ctx.save();
        ctx.scale(Math.cos(flip * 4), 1);
        ctx.beginPath();
        ctx.moveTo(0, -28);
        ctx.quadraticCurveTo(26, -64, 52, -46);
        ctx.lineTo(52, 24);
        ctx.quadraticCurveTo(26, 12, 0, 46);
        ctx.closePath();
        ctx.fillStyle = '#fef3c7';
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        // Page text lines
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.4;
        for (let l = 0; l < 3; l += 1) {
          ctx.beginPath();
          ctx.moveTo(-64, -12 + l * 16);
          ctx.lineTo(-18, -2 + l * 16);
          ctx.stroke();
        }
        // Rising golden sparks
        for (let s = 0; s < 5; s += 1) {
          const rise = ((t * 0.9 + s * 0.21) % 1);
          const sx = (s - 2) * 24 + Math.sin(t * 3 + s * 1.7) * 9;
          const sy = -22 - rise * 68;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(t * 2 + s);
          ctx.globalAlpha = 1 - rise;
          ctx.fillStyle = s % 2 === 0 ? '#facc15' : p.accent;
          const sr = 6.5 - rise * 2.5;
          ctx.beginPath();
          ctx.moveTo(0, -sr);
          ctx.lineTo(sr * 0.4, -sr * 0.4);
          ctx.lineTo(sr, 0);
          ctx.lineTo(sr * 0.4, sr * 0.4);
          ctx.lineTo(0, sr);
          ctx.lineTo(-sr * 0.4, sr * 0.4);
          ctx.lineTo(-sr, 0);
          ctx.lineTo(-sr * 0.4, -sr * 0.4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        break;
      }

      case 'quiz-burst': {
        // Starburst polygon pulsing
        const pts = 12;
        const rot = t * 0.6;
        ctx.save();
        ctx.rotate(rot);
        ctx.beginPath();
        for (let i = 0; i < pts * 2; i += 1) {
          const ang = (i * Math.PI) / pts;
          const rad = i % 2 === 0 ? 78 + Math.sin(t * 6 + i) * 5 : 54;
          if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
          else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        }
        ctx.closePath();
        ctx.fillStyle = '#facc15';
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();

        // Bold bouncy Question Mark badge
        const qBounce = 1 + Math.sin(t * 5.2) * 0.08;
        ctx.save();
        ctx.scale(qBounce, qBounce);
        ctx.fillStyle = '#7c3aed';
        ctx.beginPath();
        ctx.arc(0, 0, 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 58px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', 0, 3);
        ctx.restore();

        // Orbiting confetti bits
        const confettiCols = ['#ec4899', '#22c55e', '#38bdf8', '#f97316'];
        for (let c = 0; c < 8; c += 1) {
          const ca = c * (Math.PI / 4) + t * 1.4;
          const cr = 88 + Math.sin(t * 4 + c) * 6;
          ctx.save();
          ctx.translate(Math.cos(ca) * cr, Math.sin(ca) * cr);
          ctx.rotate(t * 4 + c);
          ctx.fillStyle = confettiCols[c % confettiCols.length];
          ctx.fillRect(-5, -3, 10, 6);
          ctx.restore();
        }
        break;
      }

      case 'clapper-reel': {
        // Film reel behind clapper
        ctx.save();
        ctx.translate(36, -34);
        ctx.rotate(t * 2.1);
        ctx.beginPath();
        ctx.arc(0, 0, 38, 0, Math.PI * 2);
        ctx.fillStyle = '#1e293b';
        ctx.fill();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 3;
        ctx.stroke();
        for (let h = 0; h < 5; h += 1) {
          const ha = (h * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.arc(Math.cos(ha) * 19, Math.sin(ha) * 19, 6.5, 0, Math.PI * 2);
          ctx.fillStyle = '#f8fafc';
          ctx.fill();
        }
        ctx.restore();

        // Clapperboard base
        rr(ctx, -68, -22, 128, 86, 10);
        ctx.fillStyle = '#0f172a';
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        ctx.stroke();
        // Slate horizontal stripes
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-54, 10); ctx.lineTo(46, 10);
        ctx.moveTo(-54, 34); ctx.lineTo(46, 34);
        ctx.stroke();
        ctx.fillStyle = p.accent;
        ctx.font = '800 18px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('TAKE 01', -4, 52);

        // Hinged snapping clapper stick
        const clapAng = -0.22 - Math.abs(Math.sin(t * 2.4)) * 0.3;
        ctx.save();
        ctx.translate(-68, -22);
        ctx.rotate(clapAng);
        rr(ctx, 0, -24, 128, 22, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        for (let s = 0; s < 5; s += 1) {
          ctx.beginPath();
          ctx.moveTo(8 + s * 24, -24);
          ctx.lineTo(20 + s * 24, -24);
          ctx.lineTo(12 + s * 24, -2);
          ctx.lineTo(0 + s * 24, -2);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        break;
      }

      case 'crescent-mosque': {
        // Soft night aura
        const glow = ctx.createRadialGradient(0, -14, 12, 0, -14, 92);
        glow.addColorStop(0, 'rgba(250,204,21,0.35)');
        glow.addColorStop(1, 'rgba(250,204,21,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -14, 92, 0, Math.PI * 2);
        ctx.fill();

        // Dome silhouette
        ctx.fillStyle = p.accentSecondary;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-64, 62);
        ctx.lineTo(-64, 18);
        ctx.quadraticCurveTo(-50, -34, 0, -48);
        ctx.quadraticCurveTo(50, -34, 64, 18);
        ctx.lineTo(64, 62);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Arch doorway glow
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(-18, 62);
        ctx.lineTo(-18, 28);
        ctx.quadraticCurveTo(0, 6, 18, 28);
        ctx.lineTo(18, 62);
        ctx.closePath();
        ctx.fill();

        // Crescent moon floating above
        ctx.save();
        ctx.translate(38, -56 + Math.sin(t * 1.5) * 4);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.bg;
        ctx.beginPath();
        ctx.arc(9, -6, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Twinkling stars
        for (let s = 0; s < 5; s += 1) {
          const sx = -62 + s * 30;
          const sy = -62 + (s % 2) * 18;
          const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.8 + s * 1.3));
          ctx.globalAlpha = tw;
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      }

      case 'price-tag-boom': {
        // Starburst background
        ctx.save();
        ctx.rotate(-t * 0.45);
        ctx.beginPath();
        for (let i = 0; i < 20; i += 1) {
          const a = (i * Math.PI) / 10;
          const r = i % 2 === 0 ? 88 : 66;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fillStyle = '#fef08a';
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.restore();

        // Swinging promo tag
        ctx.save();
        ctx.rotate(-0.2 + Math.sin(t * 3.1) * 0.08);
        ctx.beginPath();
        ctx.moveTo(-64, -28);
        ctx.lineTo(28, -28);
        ctx.lineTo(66, 0);
        ctx.lineTo(28, 28);
        ctx.lineTo(-64, 28);
        ctx.closePath();
        ctx.fillStyle = '#ef4444';
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3.2;
        ctx.stroke();
        // Hole punch
        ctx.beginPath();
        ctx.arc(40, 0, 7, 0, Math.PI * 2);
        ctx.fillStyle = '#fffbeb';
        ctx.fill();
        ctx.stroke();
        // Percent label
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 32px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('DISKON', -12, 1);
        ctx.restore();
        break;
      }

      case 'chef-pot': {
        // Rising aromatic steam waves
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        for (let s = 0; s < 3; s += 1) {
          const sx = (s - 1) * 28;
          const phase = (t * 2 + s * 0.8);
          ctx.globalAlpha = 0.55 + Math.sin(phase) * 0.3;
          ctx.beginPath();
          ctx.moveTo(sx, -16);
          ctx.bezierCurveTo(sx - 12, -38, sx + 12, -52, sx, -76);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // Popping pot lid
        const lidPop = Math.abs(Math.sin(t * 4.2)) * 12;
        ctx.save();
        ctx.translate(0, -14 - lidPop);
        ctx.rotate(Math.sin(t * 4.2) * 0.08);
        ctx.beginPath();
        ctx.ellipse(0, 0, 62, 14, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#cbd5e1';
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -16, 10, 0, Math.PI * 2);
        ctx.fillStyle = '#f97316';
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Pot body & side handles
        ctx.fillStyle = '#ea580c';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3.2;
        rr(ctx, -80, -2, 22, 18, 6); ctx.fill(); ctx.stroke();
        rr(ctx, 58, -2, 22, 18, 6); ctx.fill(); ctx.stroke();
        rr(ctx, -60, -10, 120, 74, 24);
        ctx.fillStyle = '#f97316';
        ctx.fill();
        ctx.stroke();
        // Gloss band
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        rr(ctx, -46, 6, 16, 42, 8);
        ctx.fill();
        break;
      }

      case 'paw-nature': {
        // Botanical leaf wreath behind
        ctx.save();
        for (let l = -1; l <= 1; l += 2) {
          ctx.save();
          ctx.scale(l, 1);
          ctx.rotate(0.45 + Math.sin(t * 2) * 0.06);
          ctx.fillStyle = '#22c55e';
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(58, 12, 34, 14, -0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();

        // Main paw pad
        const bob = Math.sin(t * 3.2) * 4;
        ctx.save();
        ctx.translate(0, bob);
        ctx.fillStyle = p.accent;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 22, 38, 30, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 4 toe pads
        const toes = [
          { x: -42, y: -22, r: 15, rot: -0.35 },
          { x: -16, y: -42, r: 16, rot: -0.1 },
          { x: 16, y: -42, r: 16, rot: 0.1 },
          { x: 42, y: -22, r: 15, rot: 0.35 },
        ];
        toes.forEach((to) => {
          ctx.save();
          ctx.translate(to.x, to.y);
          ctx.rotate(to.rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, to.r, to.r * 1.18, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });
        ctx.restore();
        break;
      }

      case 'ghost-lantern': {
        // Misty eerie glow ring
        const pulse = 0.25 + 0.12 * Math.sin(t * 3);
        const mg = ctx.createRadialGradient(0, 0, 12, 0, 0, 96);
        mg.addColorStop(0, `rgba(168,85,247,${pulse + 0.2})`);
        mg.addColorStop(1, 'rgba(15,23,42,0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(0, 0, 96, 0, Math.PI * 2);
        ctx.fill();

        // Friendly stylized floating spirit silhouette
        const gx = Math.sin(t * 1.9) * 10;
        const gy = Math.cos(t * 2.5) * 6;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-42, 46);
        ctx.lineTo(-42, -16);
        ctx.arc(0, -16, 42, Math.PI, 0, false);
        ctx.lineTo(42, 46);
        ctx.quadraticCurveTo(28, 30, 14, 48);
        ctx.quadraticCurveTo(0, 62, -14, 46);
        ctx.quadraticCurveTo(-28, 30, -42, 46);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Glowing eyes
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.ellipse(-14, -14, 6, 8, 0, 0, Math.PI * 2);
        ctx.ellipse(14, -14, 6, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#a855f7';
        ctx.beginPath();
        ctx.arc(-14, -16, 2.5, 0, Math.PI * 2);
        ctx.arc(14, -16, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }

      case 'soccer-pitch': {
        // Mini green pitch disc
        ctx.fillStyle = '#16a34a';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 40, 82, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 40, 26, 9, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Curve flight trail
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -t * 36;
        ctx.beginPath();
        ctx.moveTo(-64, 34);
        ctx.quadraticCurveTo(-18, -56, 28, -14);
        ctx.stroke();
        ctx.setLineDash([]);

        // Spinning soccer ball
        const by = -18 + Math.abs(Math.sin(t * 3.8)) * -22;
        ctx.save();
        ctx.translate(10, by);
        ctx.rotate(t * 3.6);
        ctx.beginPath();
        ctx.arc(0, 0, 36, 0, Math.PI * 2);
        ctx.fillStyle = '#f8fafc';
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        ctx.stroke();
        // Pentagon center patch
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        for (let i = 0; i < 5; i += 1) {
          const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
          const x = Math.cos(a) * 14;
          const y = Math.sin(a) * 14;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        break;
      }

      case 'coin-stack-flow': {
        // Rising curved arrow
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-62, 34);
        ctx.quadraticCurveTo(-10, 6, 54, -46);
        ctx.stroke();
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.moveTo(58, -50);
        ctx.lineTo(40, -48);
        ctx.lineTo(54, -30);
        ctx.closePath();
        ctx.fill();

        // 3 animated coin stacks
        const stacks = [
          { x: -46, count: 2 },
          { x: 0, count: 4 },
          { x: 46, count: 6 },
        ];
        stacks.forEach((st, idx) => {
          for (let c = 0; c < st.count; c += 1) {
            const lift = c === st.count - 1 ? Math.sin(t * 3.5 + idx) * 4 : 0;
            const cy = 54 - c * 13 + lift;
            ctx.beginPath();
            ctx.ellipse(st.x, cy, 20, 8.5, 0, 0, Math.PI * 2);
            ctx.fillStyle = c === st.count - 1 ? '#fde047' : '#f59e0b';
            ctx.fill();
            ctx.strokeStyle = ink;
            ctx.lineWidth = 2.2;
            ctx.stroke();
          }
        });
        break;
      }

      case 'gamepad-retro': {
        const tiltG = Math.sin(t * 2.5) * 0.08;
        ctx.save();
        ctx.rotate(tiltG);
        // Retro controller shell
        rr(ctx, -76, -34, 152, 74, 34);
        ctx.fillStyle = '#e2e8f0';
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3.2;
        ctx.stroke();
        // D-pad
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-48, -14, 12, 34);
        ctx.fillRect(-59, -3, 34, 12);
        // Colored action buttons
        const btnCols = ['#ef4444', '#facc15', '#22c55e', '#3b82f6'];
        const btnPos = [
          { x: 42, y: -12 },
          { x: 56, y: 2 },
          { x: 42, y: 16 },
          { x: 28, y: 2 },
        ];
        btnPos.forEach((bp, idx) => {
          const glowBtn = Math.sin(t * 6 + idx * 1.4) > 0.4;
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, glowBtn ? 8.5 : 7, 0, Math.PI * 2);
          ctx.fillStyle = btnCols[idx];
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 2;
          ctx.stroke();
        });
        // Floating pixel sparks
        ctx.fillStyle = p.accent;
        for (let s = 0; s < 3; s += 1) {
          const pxS = -24 + s * 24;
          const pyS = -54 - ((t * 32 + s * 14) % 28);
          ctx.fillRect(pxS, pyS, 7, 7);
        }
        ctx.restore();
        break;
      }

      case 'brain-spark': {
        // Glowing idea rays
        const rays = 10;
        for (let r = 0; r < rays; r += 1) {
          const ra = (r * Math.PI * 2) / rays + t * 0.35;
          const rIn = 46;
          const rOut = 66 + Math.sin(t * 5 + r) * 8;
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(Math.cos(ra) * rIn, -18 + Math.sin(ra) * rIn);
          ctx.lineTo(Math.cos(ra) * rOut, -18 + Math.sin(ra) * rOut);
          ctx.stroke();
        }
        // Lightbulb glass dome
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, -18, 42, Math.PI * 0.78, Math.PI * 0.22, false);
        ctx.lineTo(18, 36);
        ctx.lineTo(-18, 36);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Screw base
        rr(ctx, -18, 36, 36, 22, 6);
        ctx.fillStyle = '#94a3b8';
        ctx.fill();
        ctx.stroke();
        // Filament zig-zag
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-12, 22);
        ctx.lineTo(-10, -10);
        ctx.lineTo(0, -24);
        ctx.lineTo(10, -10);
        ctx.lineTo(12, 22);
        ctx.stroke();
        break;
      }

      case 'island-versus': {
        // Vibrant ocean base disc
        const oceanGrad = ctx.createRadialGradient(0, 18, 12, 0, 18, 108);
        oceanGrad.addColorStop(0, '#38bdf8');
        oceanGrad.addColorStop(1, '#0284c7');
        ctx.fillStyle = oceanGrad;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 26, 102, 54, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Animated water ripple arcs
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(-38, 34, 42 + Math.sin(t * 2.4) * 4, 22, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(42, 4, 34 + Math.cos(t * 2.1) * 3, 18, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Left island (10 crowd - red tag)
        ctx.fillStyle = '#fde68a';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(-38, 30, 38, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Palm tree left
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-60, 26);
        ctx.quadraticCurveTo(-68, 4, -58, -14);
        ctx.stroke();
        ctx.fillStyle = '#16a34a';
        ctx.beginPath();
        ctx.ellipse(-58, -16, 18, 8, -0.35 + Math.sin(t * 2.2) * 0.08, 0, Math.PI * 2);
        ctx.fill();
        // Cute cluster of stick figures
        for (let i = 0; i < 4; i += 1) {
          const fx = -46 + i * 9;
          const fy = 22 + Math.sin(t * 4.5 + i) * 2.2;
          ctx.fillStyle = i % 2 === 0 ? '#ef4444' : '#f97316';
          ctx.beginPath();
          ctx.arc(fx, fy - 7, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(fx - 2.5, fy - 2, 5, 9);
        }
        // Floating red callout
        rr(ctx, -78, -46, 68, 22, 6);
        ctx.fillStyle = '#ef4444';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('10 ORANG', -44, -35);

        // Right island (1 strategist - blue tag)
        ctx.fillStyle = '#fef3c7';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(42, 4, 29, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Lone strategist figure
        const sx = 42;
        const sy = -4 + Math.sin(t * 3.1) * 1.6;
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(sx, sy - 10, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(sx - 4, sy - 4, 8, 12);
        // Floating blue callout
        rr(ctx, 14, -62, 64, 22, 6);
        ctx.fillStyle = '#2563eb';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillText('1 PINTAR', 46, -51);
        break;
      }

      case 'dividend-wheel': {
        const months = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
        const segCols = [
          '#10b981', // JAN JPM
          '#3b82f6', // FEB PG
          '#ef4444', // MAR MCD
        ];
        const outerR = 82;
        const innerR = 48;
        const litCount = 1 + (Math.floor(t * 3.2) % 12);

        for (let m = 0; m < 12; m += 1) {
          const a0 = -Math.PI / 2 + (m * Math.PI * 2) / 12 + 0.03;
          const a1 = -Math.PI / 2 + ((m + 1) * Math.PI * 2) / 12 - 0.03;
          const isLit = m < litCount || t % 6 > 4.2;
          ctx.beginPath();
          ctx.arc(0, 0, outerR, a0, a1);
          ctx.arc(0, 0, innerR, a1, a0, true);
          ctx.closePath();
          ctx.fillStyle = isLit ? segCols[m % 3] : '#132a26';
          ctx.fill();
          ctx.strokeStyle = '#05110f';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Month label
          const midA = (a0 + a1) / 2;
          const lx = Math.cos(midA) * ((outerR + innerR) / 2);
          const ly = Math.sin(midA) * ((outerR + innerR) / 2);
          ctx.fillStyle = isLit ? '#ffffff' : '#64748b';
          ctx.font = '800 9.5px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(months[m], lx, ly);
        }

        // Orbiting dollar coin
        const ca = -Math.PI / 2 + t * 2.2;
        const cxD = Math.cos(ca) * (outerR + 12);
        const cyD = Math.sin(ca) * (outerR + 12);
        ctx.beginPath();
        ctx.arc(cxD, cyD, 10.5, 0, Math.PI * 2);
        ctx.fillStyle = '#10b981';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 11px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('$', cxD, cyD + 0.5);

        // Center 12/12 readout
        ctx.fillStyle = '#0a1f1c';
        ctx.beginPath();
        ctx.arc(0, 0, innerR - 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.font = '900 26px "Bricolage Grotesque", sans-serif';
        ctx.fillText('12/12', 0, -5);
        ctx.fillStyle = '#a7f3d0';
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.fillText('BULAN DOLAR', 0, 14);
        break;
      }

      case 'broker-flow-split': {
        // Left source phone/order node
        rr(ctx, -96, -34, 48, 68, 9);
        ctx.fillStyle = '#062b1f';
        ctx.fill();
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 2.6;
        ctx.stroke();
        rr(ctx, -89, -18, 34, 14, 4);
        ctx.fillStyle = '#10b981';
        ctx.fill();
        rr(ctx, -89, 2, 34, 14, 4);
        ctx.fillStyle = '#ef4444';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 8px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('BUY', -72, -11);
        ctx.fillText('SELL', -72, 9);

        // Animated split routing pipes
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([7, 5]);
        ctx.lineDashOffset = -t * 36;
        ctx.beginPath();
        ctx.moveTo(-48, -10);
        ctx.bezierCurveTo(-18, -10, -12, -38, 22, -38);
        ctx.stroke();

        ctx.strokeStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(-48, 10);
        ctx.bezierCurveTo(-18, 10, -12, 38, 22, 38);
        ctx.stroke();
        ctx.setLineDash([]);

        // Center barrier/router gate
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-10, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.font = '900 13px "JetBrains Mono", monospace';
        ctx.fillText('?', -10, 1);

        // Moving order packet dots
        const pProg = (t * 0.9) % 1;
        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.arc(-48 + pProg * 70, -10 - pProg * 28, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f87171';
        ctx.beginPath();
        ctx.arc(-48 + ((pProg + 0.5) % 1) * 70, 10 + ((pProg + 0.5) % 1) * 28, 5, 0, Math.PI * 2);
        ctx.fill();

        // Top right A-Book card
        rr(ctx, 22, -60, 74, 44, 8);
        ctx.fillStyle = 'rgba(16,185,129,0.22)';
        ctx.fill();
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.fillStyle = '#a7f3d0';
        ctx.font = '800 11px "JetBrains Mono", monospace';
        ctx.fillText('A-BOOK', 59, -43);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '600 8.5px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('PASAR DUNIA', 59, -29);

        // Bottom right B-Book card
        rr(ctx, 22, 16, 74, 44, 8);
        ctx.fillStyle = 'rgba(239,68,68,0.22)';
        ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.fillStyle = '#fecaca';
        ctx.font = '800 11px "JetBrains Mono", monospace';
        ctx.fillText('B-BOOK', 59, 33);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '600 8.5px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('INTERNAL DESK', 59, 47);
        break;
      }

      case 'radar-globe':
      default: {
        ctx.beginPath();
        ctx.arc(0, 0, 72, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = p.accent;
        ctx.beginPath();
        ctx.ellipse(0, 0, 72, 26, 0.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, 26, 72, 0.12, 0, Math.PI * 2);
        ctx.stroke();
        // Orbiting telemetry node
        const gx = Math.cos(t * 2) * 70;
        const gy = Math.sin(t * 2) * 26;
        ctx.beginPath();
        ctx.arc(gx, gy, 8, 0, Math.PI * 2);
        ctx.fillStyle = p.accent;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.stroke();
        break;
      }
    }
    ctx.restore();
  });

  // Blueprint dimension arrows around object
  if (style.engine === 'blueprint') {
    ctx.strokeStyle = 'rgba(219,234,254,0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-98, 108);
    ctx.lineTo(98, 108);
    ctx.moveTo(-98, 100);
    ctx.lineTo(-98, 116);
    ctx.moveTo(98, 100);
    ctx.lineTo(98, 116);
    ctx.stroke();
    ctx.fillStyle = '#bae6fd';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('180 mm', 0, 128);
  }

  ctx.restore();
}

function getAsciiSilhouette(obj: OpuscarObjectId): string[] {
  switch (obj) {
    case 'trading-candlestick':
    case 'bar-growth':
      return [
        '          +##+      ',
        '          +##+  @@  ',
        '      ::  +##+  @@  ',
        '  ..  ::  +##+  @@  ',
        '  %%  ::  +##+  @@  ',
        '  %%  ::  +##+  @@  ',
        '====================',
      ];
    case 'shield-vault':
      return [
        '    /----------\\    ',
        '   |   ██████   |   ',
        '   |   ██Rp██   |   ',
        '    \\  ██████  /    ',
        '     \\        /     ',
        '      \\______/      ',
      ];
    case 'bot-radar':
      return [
        '       .----.       ',
        '    .-   /    -.    ',
        '   /    *--->   \\   ',
        '   \\      o     /   ',
        '    `-.______.-`    ',
      ];
    default:
      return [
        '   +============+   ',
        '   |  @@@@@@@@  |   ',
        '   |  @@ OK @@  |   ',
        '   |  @@@@@@@@  |   ',
        '   +============+   ',
      ];
  }
}

// ---------------------------------------------------------------------------
// 2b. Thematic Ambient Stage Props behind Hero Illustration
// ---------------------------------------------------------------------------
function drawCreativeSceneProps(
  ctx: CanvasRenderingContext2D,
  obj: OpuscarObjectId,
  cx: number,
  cy: number,
  radius: number,
  t: number,
  p: OpuscarStyleDef['palette'],
  alpha: number,
) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = alpha;

  const isCosmic = obj === 'solar-orbit' || obj === 'black-hole-vortex' || obj === 'crescent-mosque' || obj === 'ghost-lantern';
  const isNature = obj === 'paw-nature' || obj === 'mountain-sun' || obj === 'dna-helix' || obj === 'chef-pot';
  const isPlayful = obj === 'quiz-burst' || obj === 'price-tag-boom' || obj === 'gamepad-retro' || obj === 'soccer-pitch' || obj === 'clapper-reel';

  if (isCosmic) {
    // Soft radial aura + twinkling four-point stars
    const rg = ctx.createRadialGradient(0, 0, radius * 0.2, 0, 0, radius * 1.35);
    rg.addColorStop(0, `${p.accent}33`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.35, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI * 2) / 8 + t * 0.12;
      const dist = radius * (0.95 + (i % 3) * 0.16);
      const sx = Math.cos(a) * dist;
      const sy = Math.sin(a) * dist * 0.65;
      const sr = 5 + 4 * Math.abs(Math.sin(t * 2.4 + i * 1.7));
      ctx.fillStyle = i % 2 === 0 ? '#fef08a' : p.accent;
      ctx.beginPath();
      ctx.moveTo(sx, sy - sr);
      ctx.lineTo(sx + sr * 0.32, sy - sr * 0.32);
      ctx.lineTo(sx + sr, sy);
      ctx.lineTo(sx + sr * 0.32, sy + sr * 0.32);
      ctx.lineTo(sx, sy + sr);
      ctx.lineTo(sx - sr * 0.32, sy + sr * 0.32);
      ctx.lineTo(sx - sr, sy);
      ctx.lineTo(sx - sr * 0.32, sy - sr * 0.32);
      ctx.closePath();
      ctx.fill();
    }
  } else if (isNature) {
    // Organic floating petals/bubbles halo
    for (let i = 0; i < 7; i += 1) {
      const a = (i * Math.PI * 2) / 7 - t * 0.22;
      const dist = radius * (0.92 + Math.sin(t * 1.4 + i) * 0.12);
      ctx.save();
      ctx.translate(Math.cos(a) * dist, Math.sin(a) * dist * 0.62);
      ctx.rotate(a + t);
      ctx.fillStyle = i % 2 === 0 ? `${p.accent}66` : `${p.accentSecondary}55`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (isPlayful) {
    // Dynamic burst ticks & floating geometric badges
    for (let i = 0; i < 10; i += 1) {
      const a = (i * Math.PI * 2) / 10 + t * 0.25;
      const dist = radius * (1.02 + (i % 2) * 0.16);
      const sx = Math.cos(a) * dist;
      const sy = Math.sin(a) * dist * 0.65;
      ctx.fillStyle = i % 3 === 0 ? p.accent : i % 3 === 1 ? '#facc15' : p.accentSecondary;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(t * 2.5 + i);
      if (i % 2 === 0) {
        ctx.fillRect(-7, -3.5, 14, 7);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  } else {
    // Crisp editorial compass ticks around the stage
    ctx.strokeStyle = `${p.accent}44`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i += 1) {
      const a = (i * Math.PI * 2) / 12 + t * 0.14;
      const r1 = radius * 1.04;
      const r2 = radius * (i % 3 === 0 ? 1.18 : 1.11);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1 * 0.56);
      ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2 * 0.56);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 3. Camera Transform Matrix (DIRECTOR.md §8)
// ---------------------------------------------------------------------------
function applyCameraMatrix(
  ctx: CanvasRenderingContext2D,
  scene: OpuscarScene,
  W: number,
  H: number,
  localT: number,
  localSec: number,
  globalT: number,
  energyMul: number,
  px: number,
  py: number,
) {
  let zoom = 1;
  let tx = 0;
  let ty = 0;
  let rot = 0;
  const e = easeOutCubic(localT);
  const impactShake = localSec < 0.28 ? Math.sin(localSec * 65) * (1 - localSec / 0.28) * 9 * energyMul : 0;

  switch (scene.camera) {
    case 'push-in':
      zoom = 1 + e * 0.1 * energyMul;
      break;
    case 'pull-out':
      zoom = 1 + (1 - e) * 0.12 * energyMul;
      break;
    case 'pan-left':
      zoom = 1.05;
      tx = (34 - e * 68) * energyMul;
      rot = (0.008 - e * 0.016) * energyMul;
      break;
    case 'pan-right':
      zoom = 1.05;
      tx = (-34 + e * 68) * energyMul;
      rot = (-0.008 + e * 0.016) * energyMul;
      break;
    case 'dolly-tilt':
      zoom = 1.03 + e * 0.06 * energyMul;
      ty = (24 - e * 48) * energyMul;
      break;
    case 'beat-punch':
      zoom = 1 + Math.max(0, 0.14 - localT * 0.42) * energyMul + Math.sin(globalT * 6.2) * 0.012 * energyMul;
      tx = impactShake;
      ty = impactShake * 0.45;
      break;
    case 'handheld-drift':
      zoom = 1.05;
      tx = Math.sin(globalT * 1.9) * 14 * energyMul;
      ty = Math.cos(globalT * 1.45) * 10 * energyMul;
      rot = Math.sin(globalT * 1.1) * 0.012 * energyMul;
      break;
    case 'static':
    default:
      // Gentle living breathing camera so it never looks like a frozen PPT slide
      zoom = 1.01 + Math.sin(globalT * 1.8) * 0.012 * energyMul;
      break;
  }

  // Subtle rhythmic impact on hard cuts too
  if (scene.transition === 'cut' || scene.transition === 'flash-snap') {
    zoom += Math.max(0, 0.09 - localSec * 0.36) * energyMul;
    tx += impactShake * 0.7;
  }

  // Interactive parallax camera shift from pointer/touch
  tx += px * 18 * energyMul;
  ty += py * 14 * energyMul;
  rot += px * 0.01 * energyMul;

  ctx.translate(W / 2 + tx, H / 2 + ty);
  ctx.rotate(rot);
  ctx.scale(zoom, zoom);
  ctx.translate(-W / 2, -H / 2);
}

// ---------------------------------------------------------------------------
// 4. Headline & Style-Native Subtitle Renderers
// ---------------------------------------------------------------------------
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

function drawCustomSvgSceneStage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  scene: OpuscarScene,
  cx: number,
  cy: number,
  boxW: number,
  boxH: number,
  clamped: number,
  localT: number,
  springIn: number,
  exitT: number,
  energyMul: number,
  px: number,
  py: number,
  accentColor: string,
  inkColor: string,
) {
  const mood = scene.customSceneMood || 'daylight';
  const radius = Math.min(34, boxW * 0.048);
  const scale = Math.max(0.18, Math.min(1.06, springIn)) * (1 - exitT * 0.08);
  const floatY = Math.sin(clamped * 2.1 * energyMul) * 6 * energyMul;
  const tilt = Math.sin(clamped * 1.15) * 0.012 * energyMul + px * 0.02;

  ctx.save();
  ctx.translate(cx + px * 16 * energyMul + exitT * 70, cy + floatY + py * 12 * energyMul);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.max(0, 1 - exitT * 0.9);

  // Comic/editorial solid offset shadow for depth
  ctx.save();
  rr(ctx, -boxW / 2 + 10, -boxH / 2 + 12, boxW, boxH, radius);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.fill();
  ctx.restore();

  // Clip rounded illustrated stage
  ctx.save();
  rr(ctx, -boxW / 2, -boxH / 2, boxW, boxH, radius);
  ctx.clip();

  // Base neutral backing
  ctx.fillStyle =
    mood === 'night'
      ? '#0f172a'
      : mood === 'twilight'
        ? '#1e1b4b'
        : mood === 'rain'
          ? '#334155'
          : mood === 'golden-hour'
            ? '#fef3c7'
            : '#f8fafc';
  ctx.fillRect(-boxW / 2, -boxH / 2, boxW, boxH);

  // Animated Ken Burns pan/zoom inside the SVG frame based on camera move
  const camZoom =
    scene.camera === 'pull-out'
      ? 1.16 - localT * 0.12 * energyMul
      : scene.camera === 'beat-punch'
        ? 1.04 + Math.sin(Math.min(1, localT * 3) * Math.PI) * 0.12 * energyMul
        : 1.03 + localT * 0.11 * energyMul;
  const panDirX =
    scene.camera === 'pan-left'
      ? -1
      : scene.camera === 'pan-right'
        ? 1
        : Math.sin(clamped * 0.7) * 0.35;
  const panX = panDirX * (localT - 0.5) * 44 * energyMul + px * -18;
  const panY = (scene.camera === 'dolly-tilt' ? (localT - 0.5) * -32 : (localT - 0.5) * 14) + py * -14;

  const natW = img.naturalWidth || 800;
  const natH = img.naturalHeight || 800;
  const imgRatio = natW / natH;
  const boxRatio = boxW / boxH;
  let drawW = boxW;
  let drawH = boxH;
  if (imgRatio > boxRatio) {
    drawH = boxH;
    drawW = boxH * imgRatio;
  } else {
    drawW = boxW;
    drawH = boxW / imgRatio;
  }
  drawW *= camZoom;
  drawH *= camZoom;
  ctx.drawImage(img, -drawW / 2 + panX, -drawH / 2 + panY, drawW, drawH);

  // Dynamic time-of-day atmospheric lighting wash
  const wash = ctx.createLinearGradient(0, -boxH / 2, 0, boxH / 2);
  if (mood === 'golden-hour') {
    wash.addColorStop(0, 'rgba(251, 146, 60, 0.22)');
    wash.addColorStop(0.6, 'rgba(250, 204, 21, 0.08)');
    wash.addColorStop(1, 'rgba(124, 45, 18, 0.24)');
  } else if (mood === 'twilight') {
    wash.addColorStop(0, 'rgba(99, 102, 241, 0.26)');
    wash.addColorStop(0.55, 'rgba(236, 72, 153, 0.08)');
    wash.addColorStop(1, 'rgba(15, 23, 42, 0.34)');
  } else if (mood === 'night') {
    wash.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
    wash.addColorStop(1, 'rgba(2, 6, 23, 0.45)');
  } else if (mood === 'rain') {
    wash.addColorStop(0, 'rgba(51, 65, 85, 0.3)');
    wash.addColorStop(1, 'rgba(15, 23, 42, 0.34)');
  } else if (mood === 'dramatic') {
    wash.addColorStop(0, 'rgba(15, 23, 42, 0.14)');
    wash.addColorStop(1, 'rgba(127, 29, 29, 0.22)');
  } else if (mood === 'morning') {
    wash.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
    wash.addColorStop(1, 'rgba(254, 243, 199, 0.16)');
  } else if (mood === 'warm') {
    wash.addColorStop(0, 'rgba(251, 191, 36, 0.12)');
    wash.addColorStop(1, 'rgba(180, 83, 9, 0.16)');
  } else {
    wash.addColorStop(0, 'rgba(255, 255, 255, 0.06)');
    wash.addColorStop(1, 'rgba(15, 23, 42, 0.12)');
  }
  ctx.fillStyle = wash;
  ctx.fillRect(-boxW / 2, -boxH / 2, boxW, boxH);

  // Mood-matched live atmospheric particles (rain streaks / sparkles / golden dust)
  if (mood === 'rain') {
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const rx = ((i * 73 + clamped * 160) % (boxW + 100)) - boxW / 2 - 50;
      const ry = ((i * 97 + clamped * 760) % (boxH + 80)) - boxH / 2 - 40;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 10, ry + 28);
      ctx.stroke();
    }
  } else {
    const particleColor =
      mood === 'night'
        ? 'rgba(248, 250, 252, 0.65)'
        : mood === 'golden-hour' || mood === 'warm'
          ? 'rgba(254, 240, 138, 0.58)'
          : mood === 'dramatic'
            ? 'rgba(251, 146, 60, 0.58)'
            : `${accentColor}66`;
    for (let i = 0; i < 12; i++) {
      const ang = clamped * (0.4 + (i % 4) * 0.15) + i * 1.3;
      const pxDot = Math.sin(ang * 1.1 + i) * (boxW * 0.42);
      const pyDot = ((i * 89 - clamped * (22 + (i % 3) * 14)) % boxH + boxH) % boxH - boxH / 2;
      const rad = 2.5 + (i % 3) * 1.6;
      ctx.beginPath();
      ctx.arc(pxDot, pyDot, rad, 0, Math.PI * 2);
      ctx.fillStyle = particleColor;
      ctx.fill();
    }
  }

  ctx.restore();

  // Crisp cel-shaded frame outline
  rr(ctx, -boxW / 2, -boxH / 2, boxW, boxH, radius);
  ctx.strokeStyle = inkColor;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.restore();
}

export function renderOpuscarFrame(
  ctx: CanvasRenderingContext2D,
  project: OpuscarFilmProject,
  currentSec: number,
  width: number,
  height: number,
  options?: OpuscarRenderOptions,
) {
  const style = getOpuscarStyleBySlug(project.styleSlug);
  const p = style.palette;
  const font = getFont(style);
  const isWide = width > height;
  const isSquare = Math.abs(width - height) < 40;
  const W = isWide ? 1280 : isSquare ? 1080 : 1080;
  const H = isWide ? 720 : isSquare ? 1080 : 1920;
  const energyMode = options?.energy || 'dynamic';
  const energyMul = energyMode === 'extreme' ? 1.45 : energyMode === 'calm' ? 0.55 : 1.0;
  const px = Math.max(-1, Math.min(1, options?.pointerX || 0));
  const py = Math.max(-1, Math.min(1, options?.pointerY || 0));

  const clampedTop = Math.max(0, Math.min(project.totalDurationSec || 1, currentSec));
  if (project.referenceStyleId && renderReferenceVideoFrame(ctx, project, clampedTop, width, height)) {
    return;
  }

  ctx.save();
  ctx.scale(width / W, height / H);

  const scenes = project.scenes;
  if (!scenes.length) {
    drawStyleBackground(ctx, style, W, H, currentSec, project.showFilmGrain);
    drawKineticParticles(ctx, W, H, currentSec, style, energyMul, px, py);
    ctx.restore();
    return;
  }

  const clamped = Math.max(0, Math.min(project.totalDurationSec || 1, currentSec));
  let sIdx = scenes.findIndex((s) => clamped >= s.startSec && clamped < s.endSec);
  if (sIdx === -1) sIdx = scenes.length - 1;
  const scene = scenes[sIdx];
  const localSec = Math.max(0, clamped - scene.startSec);
  const remSec = Math.max(0, scene.endSec - clamped);
  const localT = Math.min(1, localSec / Math.max(0.1, scene.durationSec));
  const enterT = easeSwissSnap(Math.min(1, localSec / 0.42));
  const springIn = easeOutBack(Math.min(1, localSec / 0.52), energyMode === 'extreme' ? 2.2 : 1.5);
  const exitT = sIdx < scenes.length - 1 && remSec < 0.24 ? easeInCubic(1 - remSec / 0.24) : 0;

  // Dynamic alternating shot layout so scenes feel like real animation, NOT PPT!
  const requestedLayout = options?.layoutMode || 'auto';
  const layoutKind: 'hero' | 'split' | 'card' =
    requestedLayout === 'cinematic'
      ? sIdx % 2 === 0 ? 'hero' : 'split'
      : requestedLayout === 'card'
        ? 'card'
        : sIdx === 0 || scene.camera === 'beat-punch' || scene.transition === 'flash-snap'
          ? 'hero'
          : sIdx % 3 === 1
            ? 'split'
            : 'card';

  const activeAccent = scene.accentColorName || project.accentColorName;
  const look = resolveMotionAiLook(style, activeAccent);
  const resolvedVisualKind: MotionAiVisualKind = scene.visualKind || 'auto';

  // Background stays grounded with subtle interactive parallax
  drawStyleBackground(ctx, style, W, H, clamped, project.showFilmGrain);
  if (activeAccent) {
    ctx.fillStyle = look.bg;
    ctx.fillRect(0, 0, W, H);
    const radial = ctx.createRadialGradient(W * 0.5, H * 0.48, 20, W * 0.5, H * 0.48, Math.max(W, H) * 0.65);
    radial.addColorStop(0, `${look.glow}55`);
    radial.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, W, H);
  }

  // Optional user-uploaded photo backdrop with smooth Ken Burns motion & measured scrim
  const photoList = options?.photoImages;
  if (photoList && photoList.length > 0) {
    const img = photoList[sIdx % photoList.length];
    if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
      ctx.save();
      const kbZoom = 1.04 + localT * (0.08 * energyMul);
      const kbPanX = (sIdx % 2 === 0 ? 1 : -1) * (localT - 0.5) * 32 * energyMul + px * 10;
      const kbPanY = (localT - 0.5) * 18 + py * 8;
      const imgAspect = img.naturalWidth / img.naturalHeight;
      const canvasAspect = W / H;
      let drawW = W;
      let drawH = H;
      if (imgAspect > canvasAspect) {
        drawH = H;
        drawW = H * imgAspect;
      } else {
        drawW = W;
        drawH = W / imgAspect;
      }
      drawW *= kbZoom;
      drawH *= kbZoom;
      ctx.globalAlpha = 0.88;
      ctx.drawImage(img, (W - drawW) / 2 + kbPanX, (H - drawH) / 2 + kbPanY, drawW, drawH);
      const scrim = ctx.createLinearGradient(0, 0, 0, H);
      scrim.addColorStop(0, 'rgba(9, 13, 22, 0.72)');
      scrim.addColorStop(0.45, 'rgba(9, 13, 22, 0.42)');
      scrim.addColorStop(1, 'rgba(9, 13, 22, 0.82)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  drawKineticParticles(ctx, W, H, clamped, style, energyMul, px, py);

  const customSvgImgPre = options?.customSvgImages?.[scene.id];
  const hasCustomSvgPre = Boolean(customSvgImgPre && customSvgImgPre.complete && customSvgImgPre.naturalWidth > 0);
  const isCinematicFullSvg =
    hasCustomSvgPre &&
    Boolean(scene.customSvgMarkup) &&
    (resolvedVisualKind === 'sinematik' ||
      (resolvedVisualKind === 'auto' && (style.slug === 'motionai-explainer' || style.slug === 'motionai-manuskrip')));

  // Transition clip mask + dynamic leading edge glow!
  ctx.save();
  let flashOverlayAlpha = 0;
  let fadeAlpha = 1;
  if (localSec < 0.42) {
    const tr = easeOutCubic(localSec / 0.42);
    if (scene.transition === 'wipe-left') {
      const slant = 90;
      const edgeX = -slant + (W + slant * 2) * tr;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(edgeX + slant, 0);
      ctx.lineTo(edgeX, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.clip();
    } else if (scene.transition === 'wipe-up') {
      ctx.beginPath();
      ctx.rect(0, H * (1 - tr), W, H * tr);
      ctx.clip();
    } else if (scene.transition === 'iris-open' || scene.transition === 'ink-bloom') {
      const rad = Math.hypot(W, H) * 0.58 * easeOutBack(localSec / 0.42, 0.7);
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, Math.max(1, rad), 0, Math.PI * 2);
      ctx.clip();
    } else if (scene.transition === 'spin') {
      const spinE = easeOutBack(localSec / 0.42, 0.9);
      const rot = (1 - Math.min(1, localSec / 0.42)) * 0.42;
      const sc = 0.8 + 0.2 * spinE;
      ctx.translate(W / 2, H / 2);
      ctx.rotate(rot);
      ctx.scale(sc, sc);
      ctx.translate(-W / 2, -H / 2);
      fadeAlpha = Math.min(1, tr * 1.4);
    } else if (scene.transition === 'fade-smooth') {
      fadeAlpha = tr;
    } else if (scene.transition === 'flash-snap') {
      flashOverlayAlpha = Math.max(0, 1 - localSec / 0.22) * 0.65;
    }
  }
  ctx.globalAlpha = fadeAlpha;

  // Camera transform with spring shake, breathing zoom, and pointer parallax
  ctx.save();
  applyCameraMatrix(ctx, scene, W, H, localT, localSec, clamped, energyMul, px, py);

  if (isCinematicFullSvg && customSvgImgPre && scene.customSvgMarkup) {
    drawMotionAiCinematicParallax(ctx, scene.customSvgMarkup, customSvgImgPre, look, W, H, localSec, true);
  }

  // Kinetic speedlines burst on shot entry or energetic hero scenes!
  const speedlineAlpha =
    layoutKind === 'hero'
      ? Math.max(0.08 * energyMul, (1 - Math.min(1, localSec / 0.55)) * 0.36 * energyMul)
      : Math.max(0, (1 - Math.min(1, localSec / 0.42)) * 0.26 * energyMul);
  const stageYBase = isWide ? 415 : isSquare ? 590 : scene.bigNumber ? 885 : 815;
  const stageXHero = isWide ? (layoutKind === 'hero' ? W * 0.73 : W * 0.72) : W * 0.5;
  if (!isCinematicFullSvg) {
    drawSpeedLines(ctx, stageXHero, stageYBase, isWide ? 360 : 540, clamped, speedlineAlpha, activeAccent ? look.accent : p.accent);
  }

  // Progress bar across top
  if (project.showProgressBar) {
    const pr = Math.max(0, Math.min(1, clamped / Math.max(0.1, project.totalDurationSec)));
    const padX = isWide ? 56 : 64;
    const barY = isWide ? 36 : 58;
    ctx.fillStyle = activeAccent ? look.track : `${p.ink}18`;
    rr(ctx, padX, barY, W - padX * 2, 7, 4);
    ctx.fill();
    ctx.fillStyle = activeAccent ? look.accent : p.accent;
    rr(ctx, padX, barY, Math.max(8, (W - padX * 2) * pr), 7, 4);
    ctx.fill();
    // Glowing playhead tip dot
    ctx.beginPath();
    ctx.arc(padX + (W - padX * 2) * pr, barY + 3.5, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15';
    ctx.fill();
  }

  const hasPhotoBg = Boolean(options?.photoImages && options.photoImages.length > 0 && options.photoImages[sIdx % options.photoImages.length]?.complete);
  const isDarkCutawayStage =
    hasPhotoBg ||
    (isCinematicFullSvg && look.dark) ||
    (style.engine === 'cutaway-3d' && style.slug !== 'cutaway-studio-lab');
  const stageHeaderInk = isDarkCutawayStage ? '#fffaf0' : activeAccent ? look.ink : p.ink;
  const stageMutedInk = isDarkCutawayStage
    ? 'rgba(255, 248, 236, 0.85)'
    : activeAccent
      ? look.dark
        ? 'rgba(255, 255, 255, 0.8)'
        : 'rgba(23, 21, 15, 0.72)'
      : p.muted;

  // Top Header Row (optional brand logo + handle left, chapter right)
  const padX = isWide ? 56 : 64;
  const headerY = isWide ? 74 : 122;
  let handleTextX = padX;
  const logoImg = options?.logoImage;
  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
    const logoSize = isWide ? 36 : 44;
    ctx.save();
    rr(ctx, padX, headerY - logoSize / 2, logoSize, logoSize, 10);
    ctx.clip();
    ctx.drawImage(logoImg, padX, headerY - logoSize / 2, logoSize, logoSize);
    ctx.restore();
    ctx.save();
    rr(ctx, padX, headerY - logoSize / 2, logoSize, logoSize, 10);
    ctx.strokeStyle = isDarkCutawayStage ? 'rgba(255,255,255,0.35)' : `${p.ink}22`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    handleTextX = padX + logoSize + 14;
  }
  ctx.font = `700 ${isWide ? 18 : 22}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = stageHeaderInk;
  ctx.fillText(project.handle || '@solvee.id', handleTextX, headerY);

  // Optional chapter pill badge (hidden by default for clean broadcast output)
  if (project.showTopMotif) {
    const chapText = `${scene.chapter} · ${style.name.toUpperCase()}`;
    ctx.font = `700 ${isWide ? 14 : 17}px "JetBrains Mono", monospace`;
    const chapW = ctx.measureText(chapText).width + 26;
    ctx.save();
    ctx.translate(W - padX - chapW / 2, headerY);
    ctx.scale(Math.min(1, 0.75 + enterT * 0.25), Math.min(1, 0.75 + enterT * 0.25));
    rr(ctx, -chapW / 2, -18, chapW, 36, 999);
    ctx.fillStyle = isDarkCutawayStage ? 'rgba(9,9,11,0.42)' : `${p.ink}10`;
    ctx.fill();
    ctx.strokeStyle = isDarkCutawayStage ? 'rgba(255,255,255,0.22)' : `${p.ink}25`;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = stageMutedInk;
    ctx.textAlign = 'center';
    ctx.fillText(chapText, 0, 1);
    ctx.restore();
  }

  // Headline Block — staggered word-by-word kinetic entrance + exit swoosh!
  const headlineAlign: CanvasTextAlign =
    style.engine === 'swiss-motion' || (layoutKind === 'split' && !isWide) ? 'left' : 'center';
  const headlineX =
    headlineAlign === 'left' ? padX : isWide ? W * 0.36 : W / 2;
  const headlineMaxW = isWide ? W * 0.54 : W - padX * 2;
  const headlineTop = isWide ? 172 : isSquare ? 210 : layoutKind === 'hero' ? 295 : 275;
  const headlineSize = isWide ? 48 : isSquare ? 50 : layoutKind === 'hero' ? 66 : 60;

  // Kicker with spring slide-in
  ctx.save();
  const kickerT = easeOutBack(Math.min(1, localSec / 0.32), 1.4);
  ctx.globalAlpha = Math.max(0, (1 - exitT) * Math.min(1, localSec / 0.18));
  ctx.translate(headlineX + (1 - kickerT) * (headlineAlign === 'left' ? -36 : 0) + exitT * -45, headlineTop - (isWide ? 48 : 66) - (1 - kickerT) * 18);
  ctx.textAlign = headlineAlign;
  ctx.font = `800 ${isWide ? 15 : 20}px "JetBrains Mono", monospace`;
  ctx.fillStyle = isDarkCutawayStage ? '#facc15' : activeAccent ? look.accent : p.accent;
  ctx.fillText(`● ${scene.kicker}`, 0, 0);
  ctx.restore();

  // Staggered word-by-word animated Headline!
  ctx.font = `800 ${headlineSize}px ${font}`;
  const lines = wrapText(ctx, scene.headline, headlineMaxW);
  const hlLower = (scene.highlightWord || '').trim().toLowerCase();
  let globalWordIdx = 0;

  lines.forEach((line, lineIdx) => {
    const ly = headlineTop + lineIdx * (headlineSize * 1.24);
    const lw = ctx.measureText(line).width;
    const lineStartX = headlineAlign === 'center' ? headlineX - lw / 2 : headlineX;
    const spaceW = ctx.measureText(' ').width;
    const lineWords = line.split(/\s+/).filter(Boolean);
    let cursorX = lineStartX;

    ctx.textAlign = 'left';
    lineWords.forEach((word) => {
      const wDelay = globalWordIdx * 0.048;
      globalWordIdx += 1;
      const wProg = Math.max(0, Math.min(1, (localSec - wDelay) / 0.34));
      const wSpring = easeOutBack(wProg, energyMode === 'extreme' ? 2.1 : 1.4);
      const ww = ctx.measureText(word).width;
      const cleanWord = word.toLowerCase().replace(/[^a-z0-9°%]/g, '');
      const isHighlight =
        hlLower.length > 0 &&
        hlLower.split(/\s+/).some((hw) => {
          const cleanHw = hw.replace(/[^a-z0-9°%]/g, '');
          return cleanHw && (cleanWord === cleanHw || (cleanHw.length >= 3 && cleanWord.includes(cleanHw)));
        });

      ctx.save();
      const wordOffsetY = (1 - wSpring) * (36 * energyMul) - exitT * (30 + lineIdx * 12);
      const wordRot = (1 - wSpring) * (lineIdx % 2 === 0 ? -0.09 : 0.09) * energyMul;
      ctx.globalAlpha = Math.max(0, Math.min(1, wProg * 2.2) * (1 - exitT));
      ctx.translate(cursorX + ww / 2, ly + wordOffsetY);
      ctx.rotate(wordRot);
      const sc = Math.max(0.2, 0.72 + wSpring * 0.28 + (isHighlight ? Math.sin(clamped * 5.2) * 0.025 * energyMul : 0));
      ctx.scale(sc, sc);

      if (isHighlight) {
        // Animated highlighter wipe pill behind punch word
        const swipeW = (ww + 20) * easeOutCubic(Math.min(1, Math.max(0, (localSec - wDelay - 0.06) / 0.26)));
        const bx = -ww / 2 - 10;
        const by = -headlineSize * 0.56;
        const bh = headlineSize * 1.1;
        const hlBg = activeAccent ? look.mark : p.highlightBg;
        const hlInk = activeAccent ? look.markInk : p.highlightText;
        if (style.engine === 'swiss-motion' || style.engine === 'pixel-rpg') {
          ctx.fillStyle = hlBg;
          ctx.fillRect(bx, by, swipeW, bh);
        } else {
          rr(ctx, bx, by, Math.max(4, swipeW), bh, 12);
          ctx.fillStyle = hlBg;
          ctx.fill();
          if (style.engine !== 'dark-keynote') {
            ctx.strokeStyle = activeAccent ? look.cardLine : p.border;
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
        }
        ctx.fillStyle = hlInk;
        ctx.fillText(word, -ww / 2, 0);
      } else {
        if (isDarkCutawayStage) {
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 6;
          ctx.lineJoin = 'round';
          ctx.strokeText(word, -ww / 2, 0);
        }
        ctx.fillStyle = stageHeaderInk;
        ctx.fillText(word, -ww / 2, 0);
      }
      ctx.restore();
      cursorX += ww + spaceW;
    });
  });

  // Animated Subline slide-up
  if (scene.subline) {
    const subProg = Math.max(0, Math.min(1, (localSec - 0.22) / 0.36));
    const subE = easeOutCubic(subProg);
    ctx.save();
    ctx.globalAlpha = subE * (1 - exitT);
    ctx.textAlign = headlineAlign;
    ctx.font = `500 ${isWide ? 19 : 25}px ${font}`;
    ctx.fillStyle = stageMutedInk;
    ctx.fillText(
      scene.subline,
      headlineX,
      headlineTop + lines.length * (headlineSize * 1.24) + 20 + (1 - subE) * 22,
    );
    ctx.restore();
  }

  // Optional Hero Big Number with live COUNT-UP roll animation & spring pop!
  if (scene.bigNumber && resolvedVisualKind !== 'angka') {
    const numX = isWide ? W * 0.77 : layoutKind === 'split' ? W * 0.74 : W / 2;
    const numY = isWide ? 206 : isSquare ? 485 : layoutKind === 'split' ? 580 : 590;
    const numProg = Math.max(0, Math.min(1, (localSec - 0.1) / 0.58));
    const numPop = easeOutBack(Math.min(1, Math.max(0, (localSec - 0.08) / 0.42)), 1.85);
    const displayNum = animateBigNumberText(scene.bigNumber, numProg);

    if (style.engine === 'cutaway-3d') {
      const upper = scene.bigNumber.toUpperCase();
      const isHot = upper.includes('103') || upper.includes('CETEK') || upper.includes('PANAS');
      const isMid = upper.includes('100') || upper.includes('80');
      const badgeBg = isHot ? '#dc2626' : isMid ? '#ea580c' : '#2563eb';
      const pulseScale = numPop * (isHot ? 1 + Math.sin(clamped * 11) * 0.06 * energyMul : 1 + Math.sin(clamped * 4) * 0.02);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - exitT);
      ctx.translate(numX + px * -10, numY + py * -8);
      ctx.scale(Math.max(0.1, pulseScale), Math.max(0.1, pulseScale));
      ctx.rotate(Math.sin(clamped * 5) * (isHot ? 0.035 : 0.012) * energyMul);
      ctx.font = `900 ${isWide ? 36 : 52}px "Plus Jakarta Sans", sans-serif`;
      const tw = ctx.measureText(displayNum).width + 54;
      const th = isWide ? 62 : 84;
      rr(ctx, -tw / 2, -th / 2, tw, th, 999);
      ctx.fillStyle = badgeBg;
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(displayNum, 0, 2);
      if (scene.bigNumberLabel) {
        ctx.font = `800 ${isWide ? 13 : 17}px "JetBrains Mono", monospace`;
        ctx.fillStyle = isDarkCutawayStage ? '#fffaf0' : '#0f172a';
        ctx.fillText(scene.bigNumberLabel, 0, th / 2 + 24);
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - exitT);
      ctx.translate(numX + px * -10, numY + py * -8);
      ctx.scale(Math.max(0.1, numPop), Math.max(0.1, numPop));
      ctx.textAlign = 'center';
      ctx.font = `800 ${isWide ? 84 : 112}px ${font}`;
      ctx.fillStyle = p.accent;
      ctx.fillText(displayNum, 0, 0);
      if (scene.bigNumberLabel) {
        ctx.font = `700 ${isWide ? 14 : 18}px "JetBrains Mono", monospace`;
        ctx.fillStyle = p.muted;
        ctx.fillText(scene.bigNumberLabel, 0, isWide ? 56 : 70);
      }
      ctx.restore();
    }
  }

  // Hero Object Stage with orbiting motion rings, parallax depth & squash-stretch spring entrance!
  const stageY = isWide ? 420 : isSquare ? 595 : layoutKind === 'hero' ? 910 : scene.bigNumber ? 895 : 805;
  const hasSecondary = scene.objectSecondary !== 'none';
  const baseObjScale = isWide
    ? (hasSecondary ? 0.96 : layoutKind === 'hero' ? 1.24 : 1.1)
    : isSquare
      ? (hasSecondary ? 0.96 : layoutKind === 'hero' ? 1.32 : 1.15)
      : hasSecondary
        ? 1.15
        : layoutKind === 'hero'
          ? 1.78
          : 1.5;
  const objX1 = isWide
    ? W * 0.72
    : hasSecondary
      ? W * 0.3
      : layoutKind === 'split'
        ? W * 0.44 + Math.sin(clamped * 0.9) * 18 * energyMul
        : W * 0.5;
  const objX2 = isWide ? W * 0.87 : W * 0.71;
  const parallaxObjX = px * 28 * energyMul;
  const parallaxObjY = py * 20 * energyMul;

  const customSvgImg = customSvgImgPre;
  const hasCustomSvg = hasCustomSvgPre;
  let drewMotionAiStage = isCinematicFullSvg;

  if (isCinematicFullSvg) {
    // Already rendered full-bleed cinematic parallax SVG behind headline
  } else if (hasCustomSvg && customSvgImg && scene.customSvgMarkup) {
    const svgBoxW = isWide ? Math.min(540, W * 0.44) : isSquare ? 600 : W - padX * 2 - 24;
    const svgBoxH = isWide ? 470 : isSquare ? 470 : layoutKind === 'hero' ? 670 : scene.bigNumber ? 560 : 620;
    const svgCX = isWide ? W * 0.72 : W / 2;
    const svgCY = isWide ? H * 0.52 : isSquare ? 595 : layoutKind === 'hero' ? 915 : scene.bigNumber ? 915 : 855;
    if (resolvedVisualKind === 'kartun') {
      const drewRig = drawMotionAiCartoonRig(
        ctx,
        scene.customSvgMarkup,
        look,
        svgCX,
        svgCY + svgBoxH * 0.42,
        Math.min(svgBoxW, svgBoxH) * 0.96,
        localSec,
        true,
      );
      if (!drewRig) {
        drawMotionAiStaggeredSvgStage(
          ctx,
          scene.customSvgMarkup,
          customSvgImg,
          look,
          svgCX,
          svgCY,
          svgBoxW,
          svgBoxH,
          localSec,
          true,
        );
      }
      drewMotionAiStage = true;
    } else if (
      resolvedVisualKind === 'ilustrasi' ||
      (resolvedVisualKind === 'auto' && splitSvgTopLayers(scene.customSvgMarkup, 7).layers.length > 1)
    ) {
      drawMotionAiStaggeredSvgStage(
        ctx,
        scene.customSvgMarkup,
        customSvgImg,
        look,
        svgCX,
        svgCY,
        svgBoxW,
        svgBoxH,
        localSec,
        true,
      );
      drewMotionAiStage = true;
    } else {
      // Full-stage AI-generated custom SVG illustration with animated camera & mood lighting
      drawCustomSvgSceneStage(
        ctx,
        customSvgImg,
        scene,
        svgCX,
        svgCY,
        svgBoxW,
        svgBoxH,
        clamped,
        localT,
        springIn,
        exitT,
        energyMul,
        px,
        py,
        activeAccent ? look.accent : p.accent,
        isDarkCutawayStage ? 'rgba(255,255,255,0.45)' : activeAccent ? look.ink : p.ink,
      );
    }
  } else {
    const motionStageW = isWide ? Math.min(540, W * 0.46) : isSquare ? 680 : W - padX * 2;
    const motionStageH = isWide ? H * 0.64 : isSquare ? 500 : 720;
    const motionStageY = isWide ? H * 0.54 : isSquare ? 610 : 940;
    drewMotionAiStage = drawMotionAiVisualKindStage(
      ctx,
      scene,
      look,
      W,
      H,
      motionStageY,
      motionStageW,
      motionStageH,
      localSec,
      font,
      font,
    );

    if (!drewMotionAiStage) {
      // Thematic ambient motion props behind hero illustration
      drawCreativeSceneProps(
        ctx,
        scene.objectPrimary,
        objX1 + parallaxObjX * 0.45,
        stageY + parallaxObjY * 0.45,
        isWide ? 142 : layoutKind === 'hero' ? 235 : 190,
        clamped * energyMul,
        p,
        Math.max(0, Math.min(1, enterT * (1 - exitT) * 0.9)),
      );

      // Dynamic orbiting geometric rings behind hero object (gives instant 2D/3D animation energy!)
      ctx.save();
      ctx.translate(objX1 + parallaxObjX * 0.55, stageY + parallaxObjY * 0.55);
      ctx.globalAlpha = Math.max(0, Math.min(1, enterT * (1 - exitT)));
      const orbitR = isWide ? 142 : layoutKind === 'hero' ? 235 : 190;
      ctx.strokeStyle = `${p.accent}45`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 10]);
      ctx.rotate(clamped * 0.45 * energyMul);
      ctx.beginPath();
      ctx.ellipse(0, 0, orbitR, orbitR * 0.52, 0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // Orbiting glowing satellite bead
      const satAng = clamped * 2.1 * energyMul;
      const sx = Math.cos(satAng) * orbitR;
      const sy = Math.sin(satAng) * orbitR * 0.52;
      ctx.beginPath();
      ctx.arc(sx, sy, 8, 0, Math.PI * 2);
      ctx.fillStyle = p.accent;
      ctx.fill();
      ctx.restore();

      // Animated ground contact shadow that breathes opposite to floating bob!
      const floatBob = Math.sin(clamped * 2.8 * energyMul) * 10 * energyMul;
      ctx.save();
      ctx.fillStyle = isDarkCutawayStage ? 'rgba(0,0,0,0.32)' : `${p.ink}18`;
      const shScale = 1 - floatBob * 0.012;
      ctx.beginPath();
      ctx.ellipse(
        objX1 + parallaxObjX,
        stageY + (isWide ? 102 : 148),
        (isWide ? 82 : 118) * shScale,
        (isWide ? 12 : 16) * shScale,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();

      if (hasSecondary && !isWide) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(objX1 + 70 + parallaxObjX, stageY - 12);
        ctx.quadraticCurveTo(W / 2, stageY - 135 - Math.sin(clamped * 4) * 16, objX2 - 70 + parallaxObjX * 0.8, stageY - 12);
        ctx.strokeStyle = p.accent;
        ctx.lineWidth = 3.5;
        ctx.setLineDash([10, 8]);
        ctx.lineDashOffset = -clamped * 68 * energyMul;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Hero object squash-stretch spring pop entrance + exit drift!
      const objMeta = { label: scene.objectLabel, bigNumber: scene.bigNumber, chapter: scene.chapter };
      const objSlideX = layoutKind === 'split' ? (1 - springIn) * -190 : 0;
      const objSlideY = layoutKind === 'hero' ? (1 - springIn) * 110 : (1 - springIn) * 65;
      const squashX = 1 + (1 - Math.min(1.15, springIn)) * 0.22 + exitT * 0.14;
      const squashY = 1 - (1 - Math.min(1.15, springIn)) * 0.16 - exitT * 0.08;
      const tilt = Math.sin(clamped * 1.9) * 0.045 * energyMul + px * 0.06;

      ctx.save();
      ctx.translate(objX1 + objSlideX + parallaxObjX + exitT * 90, stageY + objSlideY + floatBob + parallaxObjY);
      ctx.rotate(tilt);
      ctx.scale(squashX, squashY);
      ctx.globalAlpha = Math.max(0, 1 - exitT * 0.85);
      drawOpuscarObject(ctx, scene.objectPrimary, 0, 0, baseObjScale * Math.max(0.1, springIn), style, clamped, localT, objMeta);
      ctx.restore();

      if (hasSecondary && !isWide) {
        const secSpring = easeOutBack(Math.max(0, Math.min(1, (localSec - 0.12) / 0.45)), 1.7);
        ctx.save();
        ctx.translate(objX2 + (1 - secSpring) * 140 + parallaxObjX * 0.8, stageY - floatBob * 0.7 + parallaxObjY * 0.7);
        ctx.rotate(-tilt * 0.8);
        ctx.globalAlpha = Math.max(0, secSpring * (1 - exitT));
        drawOpuscarObject(ctx, scene.objectSecondary, 0, 0, baseObjScale * 0.84 * Math.max(0.1, secSpring), style, clamped + 1.2, localT, objMeta);
        ctx.restore();
      }
    }
  }

  if (scene.objectLabel && !hasCustomSvg && !drewMotionAiStage) {
    const labelX = isWide ? objX1 + parallaxObjX * 0.6 : W / 2 + parallaxObjX * 0.4;
    const labelY = stageY + (isWide ? 128 : layoutKind === 'hero' ? 202 : 178) + (1 - enterT) * 20;
    ctx.save();
    ctx.globalAlpha = enterT * (1 - exitT);
    ctx.font = `800 ${isWide ? 14 : 18}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(scene.objectLabel).width + 32;
    const th = isWide ? 32 : 40;
    rr(ctx, labelX - tw / 2, labelY - th / 2, tw, th, 999);
    ctx.fillStyle = style.engine === 'editorial-iso' || style.engine === 'cutaway-3d' || layoutKind === 'hero' ? p.surface : `${p.surface}ee`;
    ctx.fill();
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = p.ink;
    ctx.fillText(scene.objectLabel, labelX, labelY);
    ctx.restore();
  }

  // Optional Lower Data Area — hidden by default so no unwanted checklist sits under hero objects!
  const cardW = isWide ? W * 0.52 : W - padX * 2;
  const cardX = padX;
  const cardY = isWide ? 430 : isSquare ? 770 : layoutKind === 'hero' ? 1210 : 1140;
  const rows = project.showBottomCard ? scene.cardRows.slice(0, 2) : [];

  if (rows.length > 0 && layoutKind === 'hero' && !isWide) {
    // Sleek animated floating pill chips instead of a heavy PPT table!
    rows.forEach((row, rIdx) => {
      const chipProg = Math.max(0, Math.min(1, (localSec - 0.18 - rIdx * 0.12) / 0.4));
      const chipSpring = easeOutBack(chipProg, 1.6);
      const chipY = cardY + rIdx * 84 + (1 - chipSpring) * 44;
      const chipSlide = rIdx % 2 === 0 ? (1 - chipSpring) * -60 : (1 - chipSpring) * 60;
      ctx.save();
      ctx.globalAlpha = Math.max(0, chipProg * (1 - exitT));
      ctx.translate(chipSlide + px * -12, 0);
      rr(ctx, cardX, chipY, cardW, 68, 999);
      ctx.fillStyle = p.surface;
      ctx.fill();
      ctx.strokeStyle = p.border;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Pulsing accent status dot
      ctx.beginPath();
      ctx.arc(cardX + 34, chipY + 34, 7 + Math.sin(clamped * 6 + rIdx) * 1.6, 0, Math.PI * 2);
      ctx.fillStyle = rIdx === 0 ? p.accent : p.accentSecondary;
      ctx.fill();

      ctx.fillStyle = p.muted;
      ctx.font = `700 18px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(row.key.toUpperCase(), cardX + 58, chipY + 34);

      ctx.fillStyle = p.ink;
      ctx.font = `800 22px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'right';
      ctx.fillText(row.value, cardX + cardW - 32, chipY + 34);
      ctx.restore();
    });
  } else if (rows.length > 0) {
    const rowCount = Math.max(1, rows.length);
    const cardH = (isWide ? 56 : 70) + rowCount * (isWide ? 48 : 66) + 22;
    const cardSpring = easeOutBack(Math.min(1, Math.max(0, (localSec - 0.1) / 0.44)), 1.25);

    ctx.save();
    ctx.globalAlpha = Math.max(0, enterT * (1 - exitT));
    ctx.translate(px * -10, (1 - cardSpring) * 60 + exitT * 45);
    const rad = style.engine === 'swiss-motion' || style.engine === 'pixel-rpg' || style.engine === 'blueprint' ? 0 : 18;
    if (style.engine === 'pop-art') {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(cardX + 7, cardY + 7, cardW, cardH);
    }
    rr(ctx, cardX, cardY, cardW, cardH, rad);
    ctx.fillStyle = p.surface;
    ctx.fill();
    ctx.strokeStyle = p.border;
    ctx.lineWidth = style.engine === 'pop-art' ? 4 : style.engine === 'dark-keynote' ? 1.5 : 2.5;
    ctx.stroke();

    const headerCY = cardY + (isWide ? 28 : 36);
    let titleOffsetX = 24;
    if (style.engine === 'editorial-iso') {
      ['#fb7185', '#fbbf24', '#34d399'].forEach((dotCol, dIdx) => {
        ctx.beginPath();
        ctx.arc(cardX + 26 + dIdx * 18, headerCY, isWide ? 4.5 : 5.5, 0, Math.PI * 2);
        ctx.fillStyle = dotCol;
        ctx.fill();
      });
      titleOffsetX = 82;
    }

    ctx.fillStyle = p.muted;
    ctx.font = `700 ${isWide ? 14 : 18}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(scene.cardTitle, cardX + titleOffsetX, headerCY);

    rows.forEach((row, rIdx) => {
      const rProg = easeOutCubic(Math.min(1, Math.max(0, (localSec - 0.18 - rIdx * 0.12) / 0.35)));
      const ry = cardY + (isWide ? 54 : 74) + rIdx * (isWide ? 48 : 66);
      ctx.save();
      ctx.globalAlpha = rProg;
      ctx.translate((1 - rProg) * 28, 0);
      ctx.strokeStyle = `${p.ink}18`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cardX + 20, ry);
      ctx.lineTo(cardX + cardW - 20, ry);
      ctx.stroke();

      // Animated live accent bar along bottom of each row
      const barMaxW = cardW - 48;
      ctx.fillStyle = `${p.accent}24`;
      ctx.fillRect(cardX + 24, ry + (isWide ? 40 : 54), barMaxW, 3);
      ctx.fillStyle = rIdx === 0 ? p.accent : p.accentSecondary;
      ctx.fillRect(cardX + 24, ry + (isWide ? 40 : 54), barMaxW * rProg * (rIdx === 0 ? 0.88 : 0.7), 3);

      ctx.fillStyle = p.ink;
      ctx.font = `600 ${isWide ? 16 : 22}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.fillText(row.key, cardX + 24, ry + (isWide ? 22 : 30));

      ctx.fillStyle = p.accent;
      ctx.textAlign = 'right';
      ctx.fillText(row.value, cardX + cardW - 24, ry + (isWide ? 22 : 30));
      ctx.restore();
    });
    ctx.restore();
  }

  ctx.restore(); // end camera
  ctx.restore(); // end transition clip

  // Transition flash burst overlay (on flash-snap)
  if (flashOverlayAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = flashOverlayAlpha;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // Interactive click/tap shockwave & spark bursts!
  drawInteractiveBursts(ctx, W, H, options?.bursts, activeAccent ? look.accent : p.accent, p.accentSecondary);

  // MotionAI first-3-second viral hook banner/sticker/glitch overlay
  drawMotionAiHookOverlay(ctx, W, H, project.hookText, project.hookKind, project.hookColor || look.accent, clamped);

  // 5. Style-Native Subtitle Bar (outside camera matrix!)
  if (project.showSubtitles && project.wordTimings.length > 0) {
    let activeIdx = project.wordTimings.findIndex((w) => clamped >= w.startSec && clamped < w.endSec);
    if (activeIdx === -1) activeIdx = clamped >= project.wordTimings[project.wordTimings.length - 1].endSec ? project.wordTimings.length - 1 : 0;
    const active = project.wordTimings[activeIdx];
    const subY = isWide ? H - 62 : isSquare ? H - 80 : 1590;

    const requestedSub = options?.subtitleStyle || project.subtitleStyle || 'auto';
    const resolvedSub: OpuscarSubtitleStyle =
      requestedSub !== 'auto'
        ? requestedSub
        : style.slug.startsWith('motionai-')
          ? 'dinamis'
          : style.engine === 'ascii-crt'
            ? 'terminal-log'
            : style.engine === 'cutaway-3d'
              ? 'karaoke-pop'
              : style.engine === 'dark-keynote' || style.engine === 'exploded-3d' || style.engine === 'infinite-canvas'
                ? 'classic-bar'
                : style.engine === 'glass-launch'
                  ? 'frost-glass'
                  : style.engine === 'kinetic-cut'
                    ? 'kinetic-rgb'
                    : style.engine === 'swiss-motion'
                      ? 'editorial-rule'
                      : style.engine === 'pixel-rpg'
                        ? 'rpg-box'
                        : 'karaoke-pill';

    if (renderMotionAiSubtitlePreset(ctx, resolvedSub, project.wordTimings, activeIdx, clamped, W, H, subY)) {
      // Rendered by MotionAI viral subtitle engine
    } else if (resolvedSub === 'terminal-log') {
      const winStart = Math.max(0, activeIdx - 5);
      const line = project.wordTimings.slice(winStart, activeIdx + 1).map((w) => w.word).join(' ').toUpperCase();
      ctx.fillStyle = 'rgba(16, 12, 5, 0.92)';
      ctx.fillRect(0, subY - 34, W, 68);
      ctx.strokeStyle = p.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, subY - 34);
      ctx.lineTo(W, subY - 34);
      ctx.stroke();
      ctx.font = `700 ${isWide ? 20 : 26}px "JetBrains Mono", monospace`;
      ctx.fillStyle = p.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`> ${line}${Math.floor(clamped * 2.5) % 2 === 0 ? '█' : ''}`, 42, subY);
    } else if (resolvedSub === 'karaoke-pop') {
      const chunkSize = isWide ? 4 : 3;
      const winStart = Math.floor(activeIdx / chunkSize) * chunkSize;
      const words = project.wordTimings.slice(winStart, winStart + chunkSize);
      const baseSize = isWide ? 34 : 52;
      ctx.font = `900 ${baseSize}px "Plus Jakarta Sans", sans-serif`;
      const spaceW = ctx.measureText(' ').width;
      const totalW = words.reduce((acc, w) => acc + ctx.measureText(w.word).width, 0) + spaceW * Math.max(0, words.length - 1);
      let cursorX = W / 2 - totalW / 2;

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      words.forEach((w, idx) => {
        const isCurrent = winStart + idx === activeIdx;
        const ww = ctx.measureText(w.word).width;
        ctx.save();
        ctx.translate(cursorX + ww / 2, subY);
        if (isCurrent) {
          ctx.scale(1.1, 1.1);
        }
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = isWide ? 9 : 13;
        ctx.strokeText(w.word, -ww / 2, 0);
        ctx.fillStyle = isCurrent ? '#facc15' : '#ffffff';
        ctx.fillText(w.word, -ww / 2, 0);
        ctx.restore();
        cursorX += ww + spaceW;
      });
    } else if (resolvedSub === 'outline-bold') {
      const chunkSize = isWide ? 5 : 4;
      const winStart = Math.floor(activeIdx / chunkSize) * chunkSize;
      const line = project.wordTimings.slice(winStart, winStart + chunkSize).map((w) => w.word).join(' ').toUpperCase();
      ctx.font = `900 ${isWide ? 30 : 44}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = isWide ? 8 : 12;
      ctx.strokeText(line, W / 2, subY);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(line, W / 2, subY);
    } else if (resolvedSub === 'selection-box') {
      // @sahamus40 inspired designer bounding box with 4 corner anchor handles
      const chunkSize = isWide ? 4 : 3;
      const winStart = Math.floor(activeIdx / chunkSize) * chunkSize;
      const words = project.wordTimings.slice(winStart, winStart + chunkSize);
      const baseSize = isWide ? 28 : 40;
      ctx.font = `800 ${baseSize}px "Bricolage Grotesque", sans-serif`;
      const spaceW = ctx.measureText(' ').width + 14;
      const totalW = words.reduce((acc, w) => acc + ctx.measureText(w.word).width + 20, 0) + spaceW * Math.max(0, words.length - 1);
      let cursorX = W / 2 - totalW / 2;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      words.forEach((w, idx) => {
        const isCurrent = winStart + idx === activeIdx;
        const ww = ctx.measureText(w.word).width + 20;
        const bh = baseSize * 1.4;
        if (isCurrent) {
          ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
          ctx.fillRect(cursorX, subY - bh / 2, ww, bh);
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 2.4;
          ctx.strokeRect(cursorX, subY - bh / 2, ww, bh);
          // 4 tiny designer corner anchor squares
          const hs = 8;
          ctx.fillStyle = '#ffffff';
          const corners = [
            [cursorX - hs / 2, subY - bh / 2 - hs / 2],
            [cursorX + ww - hs / 2, subY - bh / 2 - hs / 2],
            [cursorX - hs / 2, subY + bh / 2 - hs / 2],
            [cursorX + ww - hs / 2, subY + bh / 2 - hs / 2],
          ];
          corners.forEach(([cx, cy]) => {
            ctx.fillRect(cx, cy, hs, hs);
            ctx.strokeRect(cx, cy, hs, hs);
          });
        }
        ctx.fillStyle = isCurrent ? '#ecfdf5' : isDarkCutawayStage ? '#f8fafc' : p.ink;
        ctx.fillText(w.word, cursorX + ww / 2, subY);
        cursorX += ww + spaceW;
      });
    } else if (resolvedSub === 'highlight-box') {
      const chunkSize = isWide ? 4 : 3;
      const winStart = Math.floor(activeIdx / chunkSize) * chunkSize;
      const words = project.wordTimings.slice(winStart, winStart + chunkSize);
      const baseSize = isWide ? 28 : 40;
      ctx.font = `800 ${baseSize}px "Plus Jakarta Sans", sans-serif`;
      const spaceW = ctx.measureText(' ').width + 10;
      const totalW = words.reduce((acc, w) => acc + ctx.measureText(w.word).width + 18, 0) + spaceW * Math.max(0, words.length - 1);
      let cursorX = W / 2 - totalW / 2;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      words.forEach((w, idx) => {
        const isCurrent = winStart + idx === activeIdx;
        const ww = ctx.measureText(w.word).width + 18;
        if (isCurrent) {
          rr(ctx, cursorX, subY - baseSize * 0.72, ww, baseSize * 1.44, 10);
          ctx.fillStyle = p.accent;
          ctx.fill();
        }
        ctx.fillStyle = isCurrent ? '#ffffff' : isDarkCutawayStage ? '#f8fafc' : p.ink;
        ctx.fillText(w.word, cursorX + ww / 2, subY);
        cursorX += ww + spaceW;
      });
    } else if (resolvedSub === 'minimal-clean') {
      const chunkSize = isWide ? 6 : 5;
      const winStart = Math.floor(activeIdx / chunkSize) * chunkSize;
      const line = project.wordTimings.slice(winStart, winStart + chunkSize).map((w) => w.word).join(' ');
      ctx.font = `600 ${isWide ? 22 : 31}px ${font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = isDarkCutawayStage ? '#ffffff' : p.ink;
      ctx.fillText(line, W / 2, subY);
      ctx.shadowBlur = 0;
    } else if (resolvedSub === 'classic-bar') {
      const winStart = Math.floor(activeIdx / 4) * 4;
      const line = project.wordTimings.slice(winStart, winStart + 4).map((w) => w.word).join(' ');
      ctx.font = `600 ${isWide ? 22 : 30}px ${font}`;
      const lw = ctx.measureText(line).width + 64;
      rr(ctx, W / 2 - lw / 2, subY - 32, lw, 64, 32);
      ctx.fillStyle = 'rgba(15, 20, 32, 0.88)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(line, W / 2, subY);
    } else if (resolvedSub === 'frost-glass') {
      const winStart = Math.floor(activeIdx / 5) * 5;
      const line = project.wordTimings.slice(winStart, winStart + 5).map((w) => w.word).join(' ');
      ctx.font = `600 ${isWide ? 22 : 29}px ${font}`;
      const lw = ctx.measureText(line).width + 58;
      rr(ctx, W / 2 - lw / 2, subY - 30, lw, 60, 30);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(line, W / 2, subY);
    } else if (resolvedSub === 'kinetic-rgb') {
      const winStart = Math.floor(activeIdx / 3) * 3;
      const line = project.wordTimings.slice(winStart, winStart + 3).map((w) => w.word).join(' ').toUpperCase();
      ctx.font = `900 ${isWide ? 28 : 40}px ${font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255, 59, 92, 0.78)';
      ctx.fillText(line, W / 2 + 3, subY);
      ctx.fillStyle = 'rgba(0, 229, 255, 0.7)';
      ctx.fillText(line, W / 2 - 3, subY);
      ctx.fillStyle = isDarkCutawayStage ? '#ffffff' : p.ink;
      ctx.fillText(line, W / 2, subY);
    } else if (resolvedSub === 'editorial-rule') {
      const winStart = Math.floor(activeIdx / 4) * 4;
      const line = project.wordTimings.slice(winStart, winStart + 4).map((w) => w.word).join(' ');
      ctx.fillStyle = p.accent;
      ctx.fillRect(padX, subY - 26, 6, 52);
      ctx.fillStyle = isDarkCutawayStage ? '#ffffff' : p.ink;
      ctx.font = `700 ${isWide ? 24 : 34}px ${font}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(line, padX + 20, subY);
    } else if (resolvedSub === 'rpg-box') {
      const winStart = Math.floor(activeIdx / 5) * 5;
      const line = project.wordTimings.slice(winStart, winStart + 5).map((w) => w.word).join(' ');
      rr(ctx, padX, subY - 40, W - padX * 2, 80, 6);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = `700 ${isWide ? 18 : 24}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${line} ▼`, padX + 24, subY);
    } else {
      // Bouncing word-by-word karaoke pill
      const fillCol = style.engine === 'editorial-iso' ? KARAOKE_FILL_CYCLE[activeIdx % KARAOKE_FILL_CYCLE.length] : p.highlightBg;
      ctx.font = `800 ${isWide ? 28 : 42}px ${font}`;
      const ww = ctx.measureText(active.word).width + 64;
      const hh = isWide ? 58 : 78;
      rr(ctx, W / 2 - ww / 2, subY - hh / 2, ww, hh, style.engine === 'blueprint' ? 4 : hh / 2);
      ctx.fillStyle = fillCol;
      ctx.fill();
      ctx.strokeStyle = p.border;
      ctx.lineWidth = style.engine === 'pop-art' ? 4 : 3;
      ctx.stroke();
      ctx.fillStyle = style.engine === 'editorial-iso' ? '#0f172a' : p.highlightText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(active.word, W / 2, subY);
    }
  }

  // CRT scanlines & subtle curved glass vignette post pass
  if (style.engine === 'ascii-crt') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 0; y < H; y += 4) {
      ctx.fillRect(0, y, W, 1.5);
    }
    const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 5. Film Contact Sheet Generator (DIRECTOR.md §5 Storyboard Proof Sheet)
// ---------------------------------------------------------------------------
export function renderOpuscarContactSheet(project: OpuscarFilmProject): HTMLCanvasElement {
  const cols = 3;
  const rows = Math.max(1, Math.ceil(project.scenes.length / cols));
  const thumbW = project.aspect === '16:9' ? 360 : 220;
  const thumbH = project.aspect === '16:9' ? 202 : project.aspect === '1:1' ? 220 : 390;
  const pad = 28;
  const metaH = 54;
  const headerH = 86;

  const canvas = document.createElement('canvas');
  canvas.width = pad + cols * (thumbW + pad);
  canvas.height = headerH + rows * (thumbH + metaH + pad) + pad;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const style = getOpuscarStyleBySlug(project.styleSlug);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${project.title} — Contact Sheet (${style.name})`, pad, 38);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.fillText(`${project.scenes.length} shots · ${project.totalDurationSec.toFixed(1)}s · ${project.aspect} · Lemo-Opuscar Engine`, pad, 62);

  project.scenes.forEach((s, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = pad + col * (thumbW + pad);
    const y = headerH + row * (thumbH + metaH + pad);

    const tile = document.createElement('canvas');
    tile.width = thumbW;
    tile.height = thumbH;
    const tctx = tile.getContext('2d')!;
    renderOpuscarFrame(tctx, project, s.startSec + s.durationSec * 0.45, thumbW, thumbH);
    ctx.drawImage(tile, x, y);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, thumbW, thumbH);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText(`${String(idx + 1).padStart(2, '0')} · ${s.camera.toUpperCase()} · ${s.durationSec.toFixed(1)}s`, x, y + thumbH + 18);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '400 12px "DM Sans", sans-serif';
    ctx.fillText(s.headline.slice(0, 34), x, y + thumbH + 38);
  });

  return canvas;
}
