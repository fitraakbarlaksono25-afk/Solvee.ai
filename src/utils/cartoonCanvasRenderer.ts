import type {
  CartoonActorSpec,
  CartoonExpr,
  CartoonFx,
  CartoonLighting,
  CartoonPose,
  CartoonRole,
  CartoonSetting,
  CartoonSfx,
  CartoonShot,
  CartoonStoryboard,
  CartoonSubtitleStyle,
} from '../types/cartoonShort';
import { sanitizeOpuscarSvg, svgMarkupToDataUrl } from './opuscarSvgSanitizer';
import {
  evalExprArc,
  evalHandheld,
  evalHeroStaging,
  evalPoseArc,
  isBeatHold,
  resolveChoreography,
} from './cartoonChoreography';

/**
 * Renderer Animasi Kartun 9:16 bergaya cartoon-audio-short + Ref-1:
 * - Karakter bean-head 2D datar dengan outline plum gelap (#341d34), tanpa hidung, lengan garis tipis
 * - Dunia 3D cel-shaded perspektif dengan garis tinta hitam (#1a1420), kabut horizon, dan 7 preset cahaya dinamis
 * - Properti diegetik terbaca normal (tidak terbalik) seperti guci naga, potongan bandul dalam, gulungan, papan tanda
 * - Motion hidup: kamera smootherstep, Dutch roll, flip-shake benturan, white-flash lompatan waktu, kedip mata & gerak bibir
 * - Tanpa subtitle bawaan (opsional toggle bila pengguna meminta)
 */

const PLUM_INK = '#321c33';
const WORLD_INK = '#1b1420';

interface LightPalette {
  skyTop: string;
  skyMid: string;
  skyBot: string;
  horizonFog: string;
  sunColor: string;
  sunX: number;
  sunY: number;
  hillFar: string;
  hillNear: string;
  ground: string;
  groundDark: string;
  wall: string;
  wallShade: string;
  accent: string;
  tint: string;
  tintAlpha: number;
  isNight?: boolean;
}

const LIGHT_PALETTES: Record<CartoonLighting, LightPalette> = {
  morning: {
    skyTop: '#6ea8dc',
    skyMid: '#b5d6ec',
    skyBot: '#f8e2c4',
    horizonFog: '#f3e1cc',
    sunColor: '#fff1bd',
    sunX: 0.72,
    sunY: 0.24,
    hillFar: '#8ba2ba',
    hillNear: '#7aa078',
    ground: '#a7c67f',
    groundDark: '#7a9b5b',
    wall: '#ebe1cf',
    wallShade: '#c6b9a2',
    accent: '#d97736',
    tint: '#ffe4c4',
    tintAlpha: 0.08,
  },
  daylight: {
    skyTop: '#4e96db',
    skyMid: '#8bc2ee',
    skyBot: '#dff0fa',
    horizonFog: '#cfe4f2',
    sunColor: '#fff8d4',
    sunX: 0.78,
    sunY: 0.16,
    hillFar: '#7fa4be',
    hillNear: '#6ca06e',
    ground: '#92bf68',
    groundDark: '#69924b',
    wall: '#efe5d1',
    wallShade: '#c9bc9f',
    accent: '#c93832',
    tint: '#ffffff',
    tintAlpha: 0,
  },
  'golden-hour': {
    skyTop: '#563c78',
    skyMid: '#cf6f61',
    skyBot: '#f7c16c',
    horizonFog: '#eab073',
    sunColor: '#ffe899',
    sunX: 0.5,
    sunY: 0.42,
    hillFar: '#875776',
    hillNear: '#78514e',
    ground: '#9b7b48',
    groundDark: '#6f5532',
    wall: '#e6c5a3',
    wallShade: '#b38968',
    accent: '#d9483b',
    tint: '#ff8a3d',
    tintAlpha: 0.16,
  },
  twilight: {
    skyTop: '#242954',
    skyMid: '#564785',
    skyBot: '#c97e8c',
    horizonFog: '#7e6087',
    sunColor: '#f6d6ff',
    sunX: 0.28,
    sunY: 0.22,
    hillFar: '#3d3e69',
    hillNear: '#323859',
    ground: '#4a4e6b',
    groundDark: '#30344c',
    wall: '#b8b0c7',
    wallShade: '#7a7291',
    accent: '#eab308',
    tint: '#6d58b5',
    tintAlpha: 0.18,
    isNight: true,
  },
  night: {
    skyTop: '#0d1530',
    skyMid: '#1c2f5c',
    skyBot: '#395588',
    horizonFog: '#283f6c',
    sunColor: '#eaf2ff',
    sunX: 0.72,
    sunY: 0.18,
    hillFar: '#23355c',
    hillNear: '#1b2b4a',
    ground: '#2b4059',
    groundDark: '#1b2a3e',
    wall: '#8c96b2',
    wallShade: '#545d78',
    accent: '#f59e0b',
    tint: '#1e3a8a',
    tintAlpha: 0.22,
    isNight: true,
  },
  rain: {
    skyTop: '#334155',
    skyMid: '#526278',
    skyBot: '#8b99ab',
    horizonFog: '#6d7c90',
    sunColor: '#cbd5e1',
    sunX: 0.5,
    sunY: 0.18,
    hillFar: '#475569',
    hillNear: '#384657',
    ground: '#4a5a57',
    groundDark: '#313d3b',
    wall: '#a7b0ba',
    wallShade: '#6c7682',
    accent: '#38bdf8',
    tint: '#475569',
    tintAlpha: 0.22,
  },
  dramatic: {
    skyTop: '#4a1d1f',
    skyMid: '#b5542b',
    skyBot: '#f5be67',
    horizonFog: '#d98a4a',
    sunColor: '#fff2b2',
    sunX: 0.52,
    sunY: 0.34,
    hillFar: '#6e3730',
    hillNear: '#4d2a25',
    ground: '#7d5336',
    groundDark: '#4f3220',
    wall: '#d9bfa0',
    wallShade: '#8c6e54',
    accent: '#ef4444',
    tint: '#ea580c',
    tintAlpha: 0.14,
  },
};

const ROLE_STYLES: Record<
  CartoonRole,
  {
    robe: string;
    robeDark: string;
    trim: string;
    skin: string;
    hat: 'scholar' | 'emperor' | 'guard' | 'inventor' | 'cap' | 'goggles' | 'turban' | 'none';
    cape?: string;
    beard?: boolean;
    armor?: boolean;
    stout?: boolean;
  }
> = {
  scholar: { robe: '#2e59a8', robeDark: '#1e3a73', trim: '#e8b948', skin: '#f9dfc2', hat: 'scholar' },
  emperor: { robe: '#2d2438', robeDark: '#1b1424', trim: '#d93829', skin: '#f6d4b3', hat: 'emperor', cape: '#7d1f28', stout: true },
  guard: { robe: '#9b3333', robeDark: '#691e1e', trim: '#d9a845', skin: '#f3cfb0', hat: 'guard', armor: true },
  inventor: { robe: '#3d6f73', robeDark: '#26494d', trim: '#e6b85a', skin: '#f7dec2', hat: 'goggles' },
  villager: { robe: '#608c47', robeDark: '#3f5f2e', trim: '#e8d7b0', skin: '#e8ba93', hat: 'cap' },
  scientist: { robe: '#f1f5f9', robeDark: '#cbd5e1', trim: '#0284c7', skin: '#f7d8bc', hat: 'goggles' },
  merchant: { robe: '#7c3f8a', robeDark: '#50265c', trim: '#f0b849', skin: '#e6b48c', hat: 'turban', stout: true },
  explorer: { robe: '#9c6c3b', robeDark: '#694725', trim: '#f3e2be', skin: '#ecc29b', hat: 'cap', beard: true },
};

function smootherstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * c * (c * (c * 6 - 15) + 10);
}

function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function drawSkyAndBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  light: LightPalette,
  tSec: number,
  setting: CartoonSetting,
  setSeed = 0,
  setVariation: string = 'classic',
) {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  g.addColorStop(0, light.skyTop);
  g.addColorStop(0.55, light.skyMid);
  g.addColorStop(1, light.skyBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Variasi tata panggung: bingkai layar lebar (letterbox putih atas-bawah)
  if (setVariation === 'widescreen-bars') {
    ctx.fillStyle = '#0b0710';
    ctx.fillRect(0, 0, w, h * 0.06);
    ctx.fillRect(0, h * 0.94, w, h * 0.06);
  }
  // Variasi: horizon miring (skewed) untuk nuansa handheld/dutch
  if (setVariation === 'skewed-horizon') {
    ctx.save();
    ctx.translate(w / 2, h * 0.5);
    ctx.rotate((setSeed % 7 - 3) * 0.008);
    ctx.translate(-w / 2, -h * 0.5);
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, h * 0.5, w, h);
    ctx.restore();
  }
  // Variasi: split-frame (dinding kiri/kanan gelap menciptakan kolom komposisi)
  if (setVariation === 'split-frame') {
    ctx.fillStyle = 'rgba(12,8,18,0.22)';
    ctx.fillRect(0, 0, w * 0.14, h);
    ctx.fillRect(w * 0.86, 0, w * 0.14, h);
  }

  // Matahari / Bulan dengan pendar lembut
  const sx = w * light.sunX;
  const sy = h * light.sunY;
  const sr = light.isNight ? w * 0.085 : w * 0.14;
  const glow = ctx.createRadialGradient(sx, sy, sr * 0.1, sx, sy, sr * 2.6);
  glow.addColorStop(0, light.sunColor);
  glow.addColorStop(0.35, light.isNight ? 'rgba(220,235,255,0.28)' : 'rgba(255,232,165,0.38)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, sr * 2.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = light.sunColor;
  ctx.beginPath();
  ctx.arc(sx, sy, sr * 0.72, 0, Math.PI * 2);
  ctx.fill();

  // Bintang saat malam
  if (light.isNight) {
    ctx.fillStyle = 'rgba(255,255,240,0.8)';
    for (let i = 0; i < 36; i += 1) {
      const bx = hash01(i * 3.1) * w;
      const by = hash01(i * 7.7) * h * 0.44;
      const twinkle = 0.45 + 0.55 * Math.sin(tSec * 2.4 + i);
      ctx.globalAlpha = twinkle;
      ctx.beginPath();
      ctx.arc(bx, by, 1.5 + hash01(i * 2.3) * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Awan kartun datar bertinta lembut
  if (setting !== 'palace-hall' && setting !== 'cutaway-chamber' && setting !== 'lab-workshop') {
    const cloudDrift = (tSec * 14) % (w + 300);
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * w * 0.34 + cloudDrift) % (w + 260)) - 130;
      const cy = h * (0.12 + (i % 3) * 0.085);
      const cw = w * (0.2 + (i % 2) * 0.08);
      ctx.save();
      ctx.fillStyle = light.isNight ? 'rgba(130,152,195,0.45)' : 'rgba(255,252,242,0.82)';
      ctx.strokeStyle = light.isNight ? 'rgba(30,40,70,0.5)' : 'rgba(60,48,68,0.22)';
      ctx.lineWidth = Math.max(2, w * 0.003);
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw * 0.5, cw * 0.16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - cw * 0.24, cy + cw * 0.03, cw * 0.28, cw * 0.14, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + cw * 0.24, cy + cw * 0.02, cw * 0.3, cw * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawWorldSetting(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  setting: CartoonSetting,
  light: LightPalette,
  tSec: number,
  localP: number,
  narrationText = '',
  setSeed = 0,
  setVariation: string = 'classic',
) {
  const inkW = Math.max(2.5, w * 0.0042);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Geser horizon sedikit sesuai seed & variasi panggung
  const horizonBias = ((setSeed % 100) / 100 - 0.5) * 0.04;
  const groundY = h * (0.68 + horizonBias);
  const narLower = narrationText.toLowerCase();

  // Variasi: layered-depth menambah lapisan silhouette di belakang untuk kedalaman
  if (setVariation === 'layered-depth') {
    ctx.save();
    ctx.fillStyle = 'rgba(20,12,28,0.28)';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let i = 0; i <= 12; i += 1) {
      const px = (i / 12) * w;
      const py = groundY - (Math.sin((i + setSeed * 0.01) * 0.9) * 0.5 + 0.5) * h * 0.14;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(w, groundY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Variasi: round-vignette memberi bingkai oval sinematik
  if (setVariation === 'round-vignette') {
    ctx.save();
    const vg = ctx.createRadialGradient(w / 2, h * 0.5, w * 0.15, w / 2, h * 0.5, w * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  if (setting === 'palace-hall') {
    // Dinding batu istana bergaris tinta hitam
    ctx.fillStyle = light.wallShade;
    ctx.fillRect(0, 0, w, groundY);
    // Jendela mawar kaca patri di tengah atas
    const rx = w * 0.5;
    const ry = h * 0.18;
    const rr = w * 0.14;
    ctx.fillStyle = light.isNight ? '#334e8c' : '#e6a84c';
    ctx.strokeStyle = WORLD_INK;
    ctx.lineWidth = inkW;
    ctx.beginPath();
    ctx.arc(rx, ry, rr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + Math.cos(a) * rr, ry + Math.sin(a) * rr);
      ctx.stroke();
    }
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(rx, ry, rr * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pilar batu kiri-kanan
    for (const px of [w * 0.06, w * 0.82]) {
      ctx.fillStyle = light.wall;
      ctx.fillRect(px, h * 0.04, w * 0.12, groundY - h * 0.04);
      ctx.strokeRect(px, h * 0.04, w * 0.12, groundY - h * 0.04);
      // Kapitel
      ctx.fillStyle = light.wallShade;
      ctx.fillRect(px - w * 0.02, h * 0.04, w * 0.16, h * 0.04);
      ctx.strokeRect(px - w * 0.02, h * 0.04, w * 0.16, h * 0.04);
    }

    // Tirai merah & singgasana di tengah
    ctx.fillStyle = '#8e242c';
    ctx.beginPath();
    ctx.moveTo(w * 0.23, h * 0.28);
    ctx.lineTo(w * 0.77, h * 0.28);
    ctx.lineTo(w * 0.72, groundY);
    ctx.lineTo(w * 0.28, groundY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Singgasana emas-merah
    drawRoundedRect(ctx, w * 0.34, h * 0.36, w * 0.32, h * 0.29, w * 0.03);
    ctx.fillStyle = '#a62631';
    ctx.fill();
    ctx.lineWidth = inkW * 1.4;
    ctx.strokeStyle = '#d9a441';
    ctx.stroke();
    ctx.lineWidth = inkW;
    ctx.strokeStyle = WORLD_INK;
    ctx.stroke();

    // Obor kiri-kanan menyala
    for (const tx of [w * 0.2, w * 0.8]) {
      const flick = Math.sin(tSec * 14 + tx) * w * 0.008;
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.ellipse(tx, h * 0.44 + flick * 0.3, w * 0.035, h * 0.045, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.ellipse(tx, h * 0.45, w * 0.018, h * 0.025, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lantai keramik & karpet kerajaan
    ctx.fillStyle = '#6e6a7a';
    ctx.fillRect(0, groundY, w, h - groundY);
    ctx.strokeStyle = WORLD_INK;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(w, groundY);
    ctx.stroke();

    ctx.fillStyle = '#253c78';
    ctx.beginPath();
    ctx.moveTo(w * 0.3, groundY);
    ctx.lineTo(w * 0.7, groundY);
    ctx.lineTo(w * 0.92, h);
    ctx.lineTo(w * 0.08, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = inkW * 1.2;
    ctx.stroke();
    return;
  }

  if (setting === 'cutaway-chamber') {
    // Potongan dalam ruang mekanisme (terinspirasi shot bandul di dalam guci Ref-1!)
    ctx.fillStyle = light.isNight ? '#1e273d' : '#3a4152';
    ctx.fillRect(0, 0, w, h);

    // Dinding melingkar potongan
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.42, w * 0.08, w * 0.5, h * 0.45, w * 0.62);
    grad.addColorStop(0, '#f3d79e');
    grad.addColorStop(0.55, '#687187');
    grad.addColorStop(1, '#262b38');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.46, w * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = WORLD_INK;
    ctx.lineWidth = inkW * 1.4;
    ctx.stroke();

    // 8 tuas mengarah ke luar
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      ctx.strokeStyle = '#d9a441';
      ctx.lineWidth = w * 0.02;
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + Math.cos(a) * w * 0.14, h * 0.46 + Math.sin(a) * w * 0.14);
      ctx.lineTo(w * 0.5 + Math.cos(a) * w * 0.42, h * 0.46 + Math.sin(a) * w * 0.42);
      ctx.stroke();
      ctx.strokeStyle = WORLD_INK;
      ctx.lineWidth = inkW * 0.7;
      ctx.stroke();
    }

    // Bandul berat berayun di tengah
    const swing = Math.sin(tSec * 4.5) * 0.24 * (0.4 + localP * 0.6);
    const pivotX = w * 0.5;
    const pivotY = h * 0.05;
    const len = h * 0.42;
    const bx = pivotX + Math.sin(swing) * len;
    const by = pivotY + Math.cos(swing) * len;

    ctx.strokeStyle = '#2d2438';
    ctx.lineWidth = w * 0.025;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(bx, by);
    ctx.stroke();

    ctx.fillStyle = '#e5a93c';
    ctx.strokeStyle = WORLD_INK;
    ctx.lineWidth = inkW * 1.2;
    ctx.beginPath();
    ctx.ellipse(bx, by, w * 0.12, h * 0.075, -swing, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(bx - w * 0.035, by - h * 0.025, w * 0.03, h * 0.015, -0.4, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (setting === 'ocean-ship') {
    // Lautan ombak bergulung & kapal kayu (gaya Ref-5)
    const seaY = h * 0.56;
    ctx.fillStyle = light.isNight ? '#173859' : '#1f6f96';
    ctx.fillRect(0, seaY, w, h - seaY);
    for (let row = 0; row < 4; row += 1) {
      const ry = seaY + row * h * 0.11;
      const sway = Math.sin(tSec * 2.2 + row * 1.3) * w * 0.04;
      ctx.fillStyle = row % 2 === 0 ? (light.isNight ? '#214d75' : '#2a8ab5') : (light.isNight ? '#122c47' : '#175878');
      ctx.strokeStyle = WORLD_INK;
      ctx.lineWidth = inkW * 0.9;
      ctx.beginPath();
      ctx.moveTo(-20, h);
      ctx.lineTo(-20, ry);
      for (let x = -20; x <= w + 40; x += w * 0.14) {
        const wy = ry + Math.sin((x + sway) * 0.022 + tSec * 2.8 + row) * h * 0.026;
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(w + 40, h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Garis buih putih tipis di puncak ombak
      ctx.strokeStyle = 'rgba(240,250,255,0.65)';
      ctx.lineWidth = Math.max(2, w * 0.005);
      ctx.beginPath();
      for (let x = 0; x <= w; x += w * 0.08) {
        const wy = ry + Math.sin((x + sway) * 0.022 + tSec * 2.8 + row) * h * 0.026 + 4;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    // Kapal kayu hero mengapung
    const shipBob = Math.sin(tSec * 2.6) * h * 0.012;
    const shipTilt = Math.sin(tSec * 2.1) * 0.045;
    ctx.save();
    ctx.translate(w * 0.36, seaY + h * 0.04 + shipBob);
    ctx.rotate(shipTilt);
    // Tiang & layar
    ctx.fillStyle = '#5c3b22';
    ctx.strokeStyle = WORLD_INK;
    ctx.lineWidth = inkW;
    ctx.fillRect(-w * 0.015, -h * 0.27, w * 0.03, h * 0.26);
    ctx.strokeRect(-w * 0.015, -h * 0.27, w * 0.03, h * 0.26);
    ctx.fillStyle = '#f8f2e4';
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.25);
    ctx.quadraticCurveTo(w * 0.16, -h * 0.16, w * 0.04, -h * 0.06);
    ctx.lineTo(-w * 0.08, -h * 0.07);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Lambung kapal
    ctx.fillStyle = '#7c4d2b';
    ctx.beginPath();
    ctx.moveTo(-w * 0.24, -h * 0.02);
    ctx.lineTo(w * 0.24, -h * 0.02);
    ctx.lineTo(w * 0.16, h * 0.07);
    ctx.lineTo(-w * 0.18, h * 0.07);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    // Kapal bajak laut kecil di kejauhan jika narasi menyebut perompak/bajak laut
    if (/(bajak|perompak|kejar|pirate)/.test(narLower)) {
      const pBob = Math.sin(tSec * 3.1 + 1.2) * h * 0.01;
      ctx.save();
      ctx.translate(w * 0.78, seaY - h * 0.01 + pBob);
      ctx.fillStyle = '#2b2430';
      ctx.strokeStyle = WORLD_INK;
      ctx.lineWidth = inkW * 0.85;
      ctx.beginPath();
      ctx.moveTo(-w * 0.11, 0);
      ctx.lineTo(w * 0.11, 0);
      ctx.lineTo(w * 0.07, h * 0.045);
      ctx.lineTo(-w * 0.08, h * 0.045);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-w * 0.008, -h * 0.13, w * 0.016, h * 0.13);
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(-w * 0.06, -h * 0.11, w * 0.1, h * 0.06);
      ctx.strokeRect(-w * 0.06, -h * 0.11, w * 0.1, h * 0.06);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(-w * 0.01, -h * 0.08, w * 0.018, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    return;
  }

  if (setting === 'lab-workshop') {
    // Interior ruangan kerja / kantor / laboratorium / ruang gelap
    ctx.fillStyle = light.isNight ? '#242b3d' : '#d8ccb8';
    ctx.fillRect(0, 0, w, groundY);
    // Panel dinding kayu bawah
    ctx.fillStyle = light.isNight ? '#342925' : '#8b6343';
    ctx.fillRect(0, groundY - h * 0.16, w, h * 0.16);
    ctx.strokeStyle = WORLD_INK;
    ctx.lineWidth = inkW;
    ctx.beginPath();
    ctx.moveTo(0, groundY - h * 0.16);
    ctx.lineTo(w, groundY - h * 0.16);
    ctx.stroke();
    // Jendela besar
    ctx.fillStyle = light.isNight ? '#1e3a5f' : '#8fd3f4';
    drawRoundedRect(ctx, w * 0.1, h * 0.16, w * 0.3, h * 0.24, w * 0.02);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w * 0.25, h * 0.16);
    ctx.lineTo(w * 0.25, h * 0.4);
    ctx.moveTo(w * 0.1, h * 0.28);
    ctx.lineTo(w * 0.4, h * 0.28);
    ctx.stroke();
    // Rak buku / botol eksperimen di kanan
    ctx.fillStyle = '#6f4e37';
    ctx.fillRect(w * 0.56, h * 0.2, w * 0.34, h * 0.22);
    ctx.strokeRect(w * 0.56, h * 0.2, w * 0.34, h * 0.22);
    const bookCols = ['#dc2626', '#2563eb', '#eab308', '#16a34a', '#9333ea'];
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = bookCols[i];
      ctx.fillRect(w * (0.58 + i * 0.06), h * 0.23, w * 0.045, h * 0.16);
      ctx.strokeRect(w * (0.58 + i * 0.06), h * 0.23, w * 0.045, h * 0.16);
    }
    // Lantai papan kayu
    ctx.fillStyle = light.isNight ? '#3d2f28' : '#a87d56';
    ctx.fillRect(0, groundY, w, h - groundY);
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(w, groundY);
    ctx.stroke();
    // Meja kerja depan
    ctx.fillStyle = '#734b2e';
    ctx.fillRect(w * 0.12, groundY - h * 0.05, w * 0.76, h * 0.04);
    ctx.strokeRect(w * 0.12, groundY - h * 0.05, w * 0.76, h * 0.04);
    ctx.fillRect(w * 0.17, groundY - h * 0.01, w * 0.04, h * 0.1);
    ctx.strokeRect(w * 0.17, groundY - h * 0.01, w * 0.04, h * 0.1);
    ctx.fillRect(w * 0.79, groundY - h * 0.01, w * 0.04, h * 0.1);
    ctx.strokeRect(w * 0.79, groundY - h * 0.01, w * 0.04, h * 0.1);
    return;
  }

  // Bukit jauh & dekat (semua lanskap eksterior)
  ctx.fillStyle = light.hillFar;
  ctx.strokeStyle = WORLD_INK;
  ctx.lineWidth = inkW * 0.85;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.quadraticCurveTo(w * 0.25, h * 0.42, w * 0.52, h * 0.52);
  ctx.quadraticCurveTo(w * 0.78, h * 0.36, w, h * 0.5);
  ctx.lineTo(w, groundY + 40);
  ctx.lineTo(0, groundY + 40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Kastil/kota jauh
  if (setting === 'hill-sunset' || setting === 'courtyard' || setting === 'city-gate' || setting === 'mountain-cross') {
    const wallTop = setting === 'city-gate' ? h * 0.3 : h * 0.44;
    const castleX = setting === 'city-gate' ? w * 0.04 : w * 0.1;
    const castleW = setting === 'city-gate' ? w * 0.92 : w * 0.8;
    ctx.fillStyle = light.wall;
    ctx.strokeStyle = WORLD_INK;
    ctx.lineWidth = inkW;
    ctx.fillRect(castleX, wallTop, castleW, groundY - wallTop + 10);
    ctx.strokeRect(castleX, wallTop, castleW, groundY - wallTop + 10);
    // Menara & bendera
    for (const tx of [castleX + castleW * 0.08, castleX + castleW * 0.45, castleX + castleW * 0.8]) {
      const tw = w * 0.11;
      ctx.fillStyle = light.wallShade;
      ctx.fillRect(tx, wallTop - h * 0.08, tw, groundY - wallTop + h * 0.08);
      ctx.strokeRect(tx, wallTop - h * 0.08, tw, groundY - wallTop + h * 0.08);
      ctx.fillStyle = light.accent;
      ctx.beginPath();
      ctx.moveTo(tx - w * 0.01, wallTop - h * 0.08);
      ctx.lineTo(tx + tw * 0.5, wallTop - h * 0.15);
      ctx.lineTo(tx + tw + w * 0.01, wallTop - h * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    if (setting === 'city-gate') {
      // Gerbang kayu besar
      ctx.fillStyle = '#5a3a28';
      drawRoundedRect(ctx, w * 0.34, h * 0.42, w * 0.32, groundY - h * 0.42 + 8, w * 0.14);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Tanah / jalan
  if (setting === 'mountain-cross') {
    // Potongan lapisan tanah dramatis untuk klimaks twist
    const layers = [
      { y: groundY, h: h * 0.07, col: '#b07b4f' },
      { y: groundY + h * 0.07, h: h * 0.08, col: '#6d5041' },
      { y: groundY + h * 0.15, h: h * 0.08, col: '#3d334c' },
      { y: groundY + h * 0.23, h: h * 0.12, col: '#221c30' },
    ];
    for (const ly of layers) {
      ctx.fillStyle = ly.col;
      ctx.fillRect(0, ly.y, w, ly.h);
      ctx.strokeStyle = WORLD_INK;
      ctx.beginPath();
      ctx.moveTo(0, ly.y);
      ctx.lineTo(w, ly.y);
      ctx.stroke();
    }
    // Retakan lava/emas membelah tengah
    ctx.save();
    ctx.strokeStyle = '#ffdf6b';
    ctx.lineWidth = w * 0.025;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, groundY - 4);
    ctx.lineTo(w * 0.46, groundY + h * 0.09);
    ctx.lineTo(w * 0.54, groundY + h * 0.17);
    ctx.lineTo(w * 0.49, h);
    ctx.stroke();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = w * 0.012;
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.fillStyle = light.ground;
  ctx.fillRect(0, groundY, w, h - groundY);
  ctx.strokeStyle = WORLD_INK;
  ctx.lineWidth = inkW;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(w, groundY);
  ctx.stroke();

  if (setting === 'bridge-river') {
    // Sungai di bawah & jembatan ngarai / rel kereta
    ctx.fillStyle = '#2c7da0';
    ctx.fillRect(0, groundY, w, h - groundY);
    // Jembatan lengkung batu/baja
    ctx.fillStyle = '#9b7b63';
    ctx.fillRect(0, groundY - h * 0.05, w, h * 0.065);
    ctx.strokeRect(0, groundY - h * 0.05, w, h * 0.065);
    for (const px of [w * 0.14, w * 0.45, w * 0.76]) {
      ctx.fillStyle = '#6f5a4a';
      ctx.fillRect(px, groundY + h * 0.01, w * 0.09, h * 0.34);
      ctx.strokeRect(px, groundY + h * 0.01, w * 0.09, h * 0.34);
    }
    // Rel kereta perspektif bila narasi menyebut kereta/rel
    if (/(kereta|rel|lokomotif|stasiun)/.test(narLower)) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, groundY - h * 0.058, w, h * 0.014);
      ctx.strokeRect(0, groundY - h * 0.058, w, h * 0.014);
    }
    return;
  }

  if (setting === 'desert-ruins') {
    // Piramida & pilar reruntuhan kuno di kejauhan
    ctx.fillStyle = '#d4a359';
    ctx.beginPath();
    ctx.moveTo(w * 0.06, groundY);
    ctx.lineTo(w * 0.28, h * 0.36);
    ctx.lineTo(w * 0.5, groundY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b9823c';
    ctx.beginPath();
    ctx.moveTo(w * 0.52, groundY);
    ctx.lineTo(w * 0.72, h * 0.43);
    ctx.lineTo(w * 0.92, groundY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (setting === 'village-street') {
    const isGrave = /(kubur|makam|peti|hantu|mayat|nisan)/.test(narLower);
    if (isGrave) {
      // Pemakaman berkabut dengan nisan & pagar besi (Ref-6)
      for (const gx of [w * 0.16, w * 0.78]) {
        drawRoundedRect(ctx, gx - w * 0.08, groundY - h * 0.14, w * 0.16, h * 0.15, w * 0.06);
        ctx.fillStyle = '#64748b';
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#334155';
      for (let i = 0; i < 8; i += 1) {
        ctx.fillRect(w * (0.04 + i * 0.125), groundY - h * 0.09, w * 0.016, h * 0.095);
      }
    } else if (!/(pohon|hutan|jalan kosong|tunggul|mobil|derek|sheriff|polisi)/.test(narLower)) {
      // Rumah-rumah desa kiri-kanan
      for (const hx of [w * 0.04, w * 0.72]) {
        ctx.fillStyle = '#e7d8be';
        ctx.fillRect(hx, groundY - h * 0.16, w * 0.24, h * 0.16);
        ctx.strokeRect(hx, groundY - h * 0.16, w * 0.24, h * 0.16);
        ctx.fillStyle = '#a44a3f';
        ctx.beginPath();
        ctx.moveTo(hx - w * 0.02, groundY - h * 0.16);
        ctx.lineTo(hx + w * 0.12, groundY - h * 0.24);
        ctx.lineTo(hx + w * 0.26, groundY - h * 0.16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = light.isNight ? '#fde047' : '#64748b';
        ctx.fillRect(hx + w * 0.08, groundY - h * 0.11, w * 0.08, h * 0.06);
        ctx.strokeRect(hx + w * 0.08, groundY - h * 0.11, w * 0.08, h * 0.06);
      }
    }
  }

  // Jalan perspektif di tengah (aspal ber-garis kuning bila jalan raya/mobil/pohon)
  const isHighway = /(jalan|mobil|derek|sheriff|polisi|tabrak|fiksasi|setir|kecepatan)/.test(narLower);
  ctx.fillStyle = isHighway ? '#3f4652' : '#c9b38c';
  ctx.beginPath();
  ctx.moveTo(w * 0.34, groundY);
  ctx.lineTo(w * 0.66, groundY);
  ctx.lineTo(w * 0.96, h);
  ctx.lineTo(w * 0.04, h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (isHighway) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(3, w * 0.008);
    ctx.setLineDash([h * 0.03, h * 0.025]);
    ctx.beginPath();
    ctx.moveTo(w * 0.5, groundY + 4);
    ctx.lineTo(w * 0.5, h);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

export function inferEffectiveCartoonProp(shot: Pick<CartoonShot, 'propFocus' | 'title' | 'narration' | 'diegeticText' | 'setting'>): string {
  const txt = `${shot.title || ''} ${shot.narration || ''} ${shot.diegeticText || ''}`.toLowerCase();
  const raw = String(shot.propFocus || '').toLowerCase().trim();

  // Tolak prop spesifik yang bocor dari referensi lain jika narasi sama sekali tidak menyebutnya
  const isAllowedRaw = (p: string): boolean => {
    if (!p || p === 'none') return false;
    if (p === 'guci-naga') return /(guci|naga|seism|gempa|bola perunggu|katak)/.test(txt);
    if (p === 'bandul-dalam') return /(bandul|pendulum|tuas|mekanisme|guci)/.test(txt);
    if (p === 'minyak-badai') return /(minyak|oli|badai|sup|panci|tuang)/.test(txt);
    if (p === 'peti-mati') return /(peti|kubur|makam|terkubur|mayat|nisan)/.test(txt);
    if (p === 'lonceng') return /(lonceng|bel|dering)/.test(txt);
    if (p === 'koran') return /(koran|berita|headline|media|surat kabar)/.test(txt);
    if (p === 'buku-utang') return /(buku|utang|tagihan|debt|catatan|teh)/.test(txt);
    if (p === 'sertifikat') return /(sertifikat|surat kematian|akta|ijazah|kontrak|resmi)/.test(txt);
    if (p === 'timbangan') return /(timbang|adil|hukum|banding|keseimbangan|seimbang)/.test(txt);
    if (p === 'panah-neon') return /(neon|panah|jangan tabrak|rambu|fiksasi)/.test(txt);
    if (p === 'pohon') return /(pohon|tunggul|kayu|ditebang|tebang|kapak|batang|ranting)/.test(txt);
    if (p === 'mobil') return /(mobil|setir|sheriff|polisi|derek|tabrak|pengemudi|roda)/.test(txt);
    if (p === 'rel-kereta') return /(rel|kereta|lokomotif|celah|baja|jembatan)/.test(txt);
    if (p === 'termometer') return /(panas|suhu|termometer|musim panas|juli|memuai)/.test(txt);
    if (p === 'uang') return /(uang|duit|koin|gaji|modal|bayar|kaya|cash|untung|rugi|laba)/.test(txt);
    if (p === 'jam') return /(jam|waktu|pukul|menit|kalender|malam|detik)/.test(txt);
    if (p === 'api-ledakan') return /(api|ledak|bakar|bom|lava|panas|meledak)/.test(txt);
    return true;
  };

  if (isAllowedRaw(raw)) return raw;

  // Inferensi objek konkret paling dominan dari narasi
  if (/(peti mati|terkubur|di dalam peti)/.test(txt)) return 'peti-mati';
  if (/(panah neon|jangan tabrak|fiksasi target|papan neon)/.test(txt)) return 'panah-neon';
  if (/(tunggul|menanam pohon|pohon tunggal|pohon|kapak|menebang)/.test(txt)) return 'pohon';
  if (/(guci naga|guci|seism|bola perunggu|mulut naga)/.test(txt)) return 'guci-naga';
  if (/(bandul|pendulum|tuas)/.test(txt)) return 'bandul-dalam';
  if (/(lonceng|berdering|tali lonceng)/.test(txt)) return 'lonceng';
  if (/(buku besar|buku utang|utang|tagihan|debt)/.test(txt)) return 'buku-utang';
  if (/(sertifikat|surat kematian|kontrak|akta|ijazah)/.test(txt)) return 'sertifikat';
  if (/(koran|berita|headline|media)/.test(txt)) return 'koran';
  if (/(gulungan|naskah|perkamen|morse|sandi|surat)/.test(txt)) return 'gulungan';
  if (/(minyak|oli|panci minyak|sup berminyak)/.test(txt)) return 'minyak-badai';
  if (/(rel kereta|celah|rel besi|lokomotif|kereta)/.test(txt)) return 'rel-kereta';
  if (/(mobil|setir|sheriff|polisi|derek|menabrak|pengemudi)/.test(txt)) return 'mobil';
  if (/(termometer|musim panas|suhu|memuai)/.test(txt)) return 'termometer';
  if (/(uang|koin|cash|gaji|untung|rugi|laba|harga|mahal|murah)/.test(txt)) return 'uang';
  if (/(meledak|ledakan|api|terbakar|bom|lava)/.test(txt)) return 'api-ledakan';
  if (/(mesin uap|mesin|pabrik|gear|roda gigi)/.test(txt)) return 'mesin-uap';
  if (/(saklar|listrik|panel|tombol|server)/.test(txt)) return 'panel-saklar';
  if (/(timbang|hukum|adil|banding)/.test(txt)) return 'timbangan';
  if (/(menara|mercusuar|sinyal|tower)/.test(txt)) return 'menara';
  if (/(koper|tas|modal|bisnis|kantor)/.test(txt)) return 'koper';
  if (/(pukul|jam |kalender|02:00)/.test(txt)) return 'jam';
  if (/(papan|tanda|label|rambu|warning|awas)/.test(txt)) return 'papan-tanda';
  return 'none';
}

export function computeSpeechMouthOpen(narration: string, localP: number, tSec: number): number {
  const txt = String(narration || '').trim();
  if (!txt) return 0;
  const clamped = Math.max(0, Math.min(0.999, localP));
  const charIdx = Math.floor(clamped * txt.length);
  const ch = txt[charIdx] || ' ';
  if (/[.!?,;:—–\n]/.test(ch)) return 0;
  const wordStart = Math.max(0, txt.lastIndexOf(' ', charIdx) + 1);
  const nextSpace = txt.indexOf(' ', charIdx);
  const word = txt.slice(wordStart, nextSpace === -1 ? txt.length : nextSpace).toLowerCase();
  const vowelOpen = /[aoe]/.test(ch) ? 1.0 : /[iu]/.test(ch) ? 0.68 : /[a-z0-9]/.test(ch) ? 0.42 : 0.12;
  const syllable = 0.55 + 0.45 * Math.abs(Math.sin(tSec * (11.5 + (word.length % 4) * 1.6)));
  const emphasis = /[!]|(tidak|jangan|tiba|ledak|jatuh|ternyata|twist|gila|besar)/.test(word) ? 1.15 : 1;
  return Math.max(0, Math.min(1, vowelOpen * syllable * emphasis));
}

export function alignShotToNarration(shot: CartoonShot, idx: number, total: number): CartoonShot {
  const txt = `${shot.title || ''} ${shot.narration || ''}`.toLowerCase();
  const propFocus = inferEffectiveCartoonProp({ ...shot, propFocus: 'none' });

  // Deteksi latar terbaik dari isi narasi
  let setting: CartoonSetting = shot.setting;
  if (/(laut|kapal|ombak|badai laut|perompak|dek|samudra|pelaut|bajak laut)/.test(txt)) setting = 'ocean-ship';
  else if (/(jembatan|sungai|kereta|rel|ngarai|lokomotif)/.test(txt)) setting = 'bridge-river';
  else if (/(bawah tanah|retakan bumi|lapisan tanah|gempa terbesar|di bawah kaki)/.test(txt)) setting = 'mountain-cross';
  else if (/(di dalam guci|potongan dalam|mekanisme rahasia|bandul|pendulum)/.test(txt)) setting = 'cutaway-chamber';
  else if (/(istana|raja|kaisar|tahta|aula|singgasana)/.test(txt)) setting = 'palace-hall';
  else if (/(gerbang kota|benteng|diusir ke luar)/.test(txt)) setting = 'city-gate';
  else if (/(kantor|bos|karyawan|meja kerja|bengkel|lab|eksperimen|buku besar|buku utang|cangkir teh|ruang gelap)/.test(txt)) setting = 'lab-workshop';
  else if (/(gurun|pasir|piramida|reruntuhan)/.test(txt)) setting = 'desert-ruins';
  else if (/(bukit|matahari terbenam|senja|fajar)/.test(txt)) setting = 'hill-sunset';
  else if (/(kubur|makam|peti mati|nisan|desa|rumah|jalan|pohon|tunggul|mobil|polisi|sheriff|derek|fiksasi)/.test(txt)) setting = 'village-street';
  else if (/(halaman|alun-alun|lapangan)/.test(txt)) setting = 'courtyard';

  // Deteksi pencahayaan sesuai waktu/cuaca narasi
  let lighting: CartoonLighting = shot.lighting;
  if (/(hujan|badai|gerimis|topan|petir)/.test(txt)) lighting = 'rain';
  else if (/(malam|pukul 02|tengah malam|gelap|bulan|tidur|salju)/.test(txt)) lighting = 'night';
  else if (/(senja|matahari terbenam|sore|jingga)/.test(txt)) lighting = 'golden-hour';
  else if (/(fajar|pagi|matahari terbit)/.test(txt)) lighting = 'morning';
  else if (/(ledak|runtuh|hancur|gempa|klimaks|menabrak|twist)/.test(txt) || shot.isTwist) lighting = 'dramatic';
  else if (/(siang|cerah|terik|panas)/.test(txt)) lighting = 'daylight';

  // Deteksi FX & SFX
  let fx: CartoonFx = shot.fx;
  let sfx: CartoonSfx = shot.sfx;
  if (/(hujan|badai)/.test(txt)) { fx = 'rain'; sfx = 'whoosh'; }
  else if (/(tertawa|menertawakan|ngakak|lucu)/.test(txt)) { fx = 'laugh-tears'; sfx = 'laugh'; }
  else if (/(tidur|mengantuk|ngorok)/.test(txt)) { fx = 'zzz'; sfx = 'creak'; }
  else if (/(retak|gempa|runtuh|hancur|meledak|ledakan)/.test(txt)) { fx = 'crack'; sfx = shot.isTwist ? 'sting' : 'crash'; }
  else if (/(tabrak|hantam|jatuh)/.test(txt)) { fx = 'dust'; sfx = 'crash'; }
  else if (/(panas|uap|murka|marah|mendidih)/.test(txt)) { fx = 'steam'; sfx = 'whoosh'; }
  else if (/(lonceng|dering|bola jatuh|kilau|rahasia)/.test(txt)) { fx = 'sparkle'; sfx = 'ting'; }
  else if (/(getar|berguncang|mengerang)/.test(txt)) { fx = 'rumble'; sfx = 'rumble'; }

  // Deteksi ukuran kamera & gerak kamera yang komunikatif
  const shotSize = shot.isTwist || idx === total - 1
    ? 'payoff-wide'
    : idx === 0
      ? 'hook-mcu'
      : setting === 'cutaway-chamber'
        ? 'cutaway'
        : propFocus !== 'none' && /(lihat|tunjuk|dekat|di dalam|rahasia|tulisan|panah|buku|koran|sertifikat|celah)/.test(txt)
          ? 'closeup-prop'
          : shot.actors.length >= 2
            ? 'two-shot'
            : shot.shotSize;
  const camera = /(tabrak|ledak|gempa|runtuh|marah|murka|hancur)/.test(txt)
    ? 'shake'
    : /(diusir|meninggalkan|fajar|akhir)/.test(txt)
      ? 'pull-out'
      : /(kaget|malam|panik|aneh|rahasia)/.test(txt)
        ? 'dutch-roll'
        : /(lihat|dekat|fokus|tunjuk|dalam)/.test(txt)
          ? 'push-in'
          : shot.camera;

  // Sesuaikan mimik & pose aktor berdasarkan emosi narasi
  const moodExpr: CartoonExpr = /(tertawa|menertawakan|ngakak)/.test(txt)
    ? 'laugh'
    : /(kaget|panik|terjebak|runtuh|tabrak|hantam|jatuh|hancur)/.test(txt)
      ? 'shock'
      : /(marah|murka|kesal|tebang|kapak)/.test(txt)
        ? 'angry'
        : /(diusir|sedih|gagal|takut|disita)/.test(txt)
          ? 'sad'
          : /(licik|tersenyum|senyum|cerdik|rahasia|santai)/.test(txt)
            ? 'smug'
            : /(tidur|lelap)/.test(txt)
              ? 'snore'
              : 'determined';
  const moodPose: CartoonPose = /(tertawa|menertawakan)/.test(txt)
    ? 'laugh'
    : /(kaget|panik|tabrak|runtuh|hantam)/.test(txt)
      ? 'shock'
      : /(marah|murka|teriak)/.test(txt)
        ? 'arms-up'
        : /(lari|kejar|berlari)/.test(txt)
          ? 'run'
          : /(pikir|bingung|tanya|mengapa)/.test(txt)
            ? 'think'
            : /(tunjuk|lihat|menaruh|pasang|peringat)/.test(txt)
              ? 'point'
              : /(melambai|dadah|salam|santai)/.test(txt)
                ? 'wave'
                : 'present';

  const actors = (shot.actors || []).map((a, ai) => ({
    ...a,
    expr: ai === 0 || moodExpr === 'laugh' || moodExpr === 'shock' ? moodExpr : a.expr,
    pose: ai === 0 || moodPose === 'laugh' || moodPose === 'shock' ? moodPose : a.pose,
  }));

  return {
    ...shot,
    setting,
    lighting,
    propFocus,
    fx,
    sfx: shot.isTwist ? 'sting' : sfx,
    shotSize,
    camera,
    actors,
  };
}

function drawKeyProp(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  shot: CartoonShot,
  tSec: number,
) {
  const propFocus = inferEffectiveCartoonProp(shot);
  const diegeticText = shot.diegeticText;
  const isTwist = Boolean(shot.isTwist);
  if (!propFocus || propFocus === 'none') {
    if (diegeticText) {
      drawDiegeticSign(ctx, w * 0.5, h * 0.2, w * 0.46, h * 0.08, diegeticText);
    }
    return;
  }
  const inkW = Math.max(2.5, w * 0.0045);
  const cx = shot.shotSize === 'closeup-prop' || shot.shotSize === 'cutaway' ? w * 0.52 : w * 0.64;
  const baseY = h * 0.72;
  const bob = Math.sin(tSec * 2.8) * h * 0.009;
  const shakeX = isTwist ? Math.sin(tSec * 42) * w * 0.012 : 0;

  ctx.save();
  ctx.strokeStyle = WORLD_INK;
  ctx.lineWidth = inkW * 1.15;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (propFocus === 'guci-naga') {
    const jw = w * 0.34;
    const jh = h * 0.28;
    ctx.translate(cx + shakeX, baseY);
    drawRoundedRect(ctx, -jw * 0.5, -jh, jw, jh, jw * 0.28);
    const gg = ctx.createLinearGradient(-jw * 0.5, 0, jw * 0.5, 0);
    gg.addColorStop(0, '#6a7482');
    gg.addColorStop(0.45, '#aeb7c4');
    gg.addColorStop(1, '#4c5461');
    ctx.fillStyle = gg;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -jh, jw * 0.34, jh * 0.14, 0, Math.PI, Math.PI * 2);
    ctx.fillStyle = '#8b95a5';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.ellipse(0, -jh * 0.64, jw * 0.16, jh * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const drop = isTwist ? Math.min(1, (tSec % 1.4) / 0.65) : 0;
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, -jh * 0.5 + drop * jh * 0.48, jw * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5c6670';
    ctx.beginPath();
    ctx.ellipse(0, -jh * 0.06, jw * 0.19, jh * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (propFocus === 'bandul-dalam') {
    if (shot.setting !== 'cutaway-chamber') {
      ctx.translate(cx, baseY - h * 0.02);
      ctx.fillStyle = '#854d0e';
      ctx.fillRect(-w * 0.14, -h * 0.03, w * 0.28, h * 0.03);
      ctx.strokeRect(-w * 0.14, -h * 0.03, w * 0.28, h * 0.03);
      ctx.fillRect(-w * 0.12, -h * 0.28, w * 0.024, h * 0.25);
      ctx.strokeRect(-w * 0.12, -h * 0.28, w * 0.024, h * 0.25);
      ctx.fillRect(w * 0.096, -h * 0.28, w * 0.024, h * 0.25);
      ctx.strokeRect(w * 0.096, -h * 0.28, w * 0.024, h * 0.25);
      ctx.fillRect(-w * 0.13, -h * 0.29, w * 0.26, h * 0.025);
      ctx.strokeRect(-w * 0.13, -h * 0.29, w * 0.26, h * 0.025);
      const sw = Math.sin(tSec * 4.5) * 0.42;
      ctx.translate(0, -h * 0.27);
      ctx.rotate(sw);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, h * 0.16);
      ctx.stroke();
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(0, h * 0.18, w * 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (propFocus === 'pohon') {
    const isStump = /(tunggul|sisa|ditebang|setelah)/.test(`${shot.title} ${shot.narration}`.toLowerCase());
    ctx.translate(cx + shakeX, baseY);
    if (isStump) {
      ctx.fillStyle = '#7c4d2b';
      drawRoundedRect(ctx, -w * 0.09, -h * 0.08, w * 0.18, h * 0.09, w * 0.02);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d6b48c';
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.08, w * 0.09, h * 0.025, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#6f4525';
      ctx.fillRect(-w * 0.045, -h * 0.2, w * 0.09, h * 0.21);
      ctx.strokeRect(-w * 0.045, -h * 0.2, w * 0.09, h * 0.21);
      ctx.fillStyle = '#2f8f46';
      ctx.beginPath();
      ctx.arc(0, -h * 0.26, w * 0.14, 0, Math.PI * 2);
      ctx.arc(-w * 0.09, -h * 0.21, w * 0.095, 0, Math.PI * 2);
      ctx.arc(w * 0.09, -h * 0.21, w * 0.095, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (propFocus === 'panah-neon') {
    const blink = Math.floor(tSec * 4) % 2 === 0;
    ctx.translate(cx, baseY - h * 0.22);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-w * 0.02, h * 0.06, w * 0.04, h * 0.17);
    ctx.strokeRect(-w * 0.02, h * 0.06, w * 0.04, h * 0.17);
    ctx.fillStyle = blink ? '#ef4444' : '#b91c1c';
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.15, Math.PI * 0.75, Math.PI * 2.15);
    ctx.lineTo(w * 0.08, -h * 0.03);
    ctx.arc(0, 0, w * 0.085, Math.PI * 2.05, Math.PI * 0.75, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = blink ? '#fef08a' : '#f59e0b';
    for (let i = 0; i < 6; i += 1) {
      const a = Math.PI * (0.85 + i * 0.22);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * w * 0.118, Math.sin(a) * w * 0.118, w * 0.014, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (propFocus === 'mobil') {
    const isPolice = /(sheriff|polisi)/.test(`${shot.title} ${shot.narration}`.toLowerCase());
    ctx.translate(cx + shakeX, baseY - h * 0.01 + Math.sin(tSec * 12) * 2);
    // Bodi mobil
    drawRoundedRect(ctx, -w * 0.2, -h * 0.1, w * 0.4, h * 0.095, w * 0.03);
    ctx.fillStyle = isPolice ? '#f8fafc' : '#dc2626';
    ctx.fill();
    ctx.stroke();
    if (isPolice) {
      ctx.fillStyle = '#15803d';
      ctx.fillRect(-w * 0.19, -h * 0.055, w * 0.38, h * 0.04);
      ctx.fillStyle = Math.floor(tSec * 6) % 2 === 0 ? '#ef4444' : '#3b82f6';
      ctx.fillRect(-w * 0.04, -h * 0.18, w * 0.08, h * 0.024);
      ctx.strokeRect(-w * 0.04, -h * 0.18, w * 0.08, h * 0.024);
    }
    drawRoundedRect(ctx, -w * 0.12, -h * 0.16, w * 0.24, h * 0.075, w * 0.03);
    ctx.fillStyle = '#bae6fd';
    ctx.fill();
    ctx.stroke();
    for (const wx of [-w * 0.11, w * 0.11]) {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(wx, 0, w * 0.048, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(wx, 0, w * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (propFocus === 'lonceng') {
    ctx.translate(cx, baseY);
    ctx.fillStyle = '#6f4525';
    ctx.fillRect(-w * 0.022, -h * 0.26, w * 0.044, h * 0.26);
    ctx.strokeRect(-w * 0.022, -h * 0.26, w * 0.044, h * 0.26);
    ctx.fillRect(-w * 0.022, -h * 0.26, w * 0.16, h * 0.025);
    ctx.strokeRect(-w * 0.022, -h * 0.26, w * 0.16, h * 0.025);
    ctx.save();
    ctx.translate(w * 0.11, -h * 0.235);
    ctx.rotate(Math.sin(tSec * 8) * 0.28);
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.moveTo(-w * 0.07, h * 0.09);
    ctx.quadraticCurveTo(0, -h * 0.01, w * 0.07, h * 0.09);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(0, h * 0.1, w * 0.02, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (propFocus === 'peti-mati') {
    ctx.translate(cx, baseY - h * 0.02);
    ctx.fillStyle = '#5c3a21';
    ctx.beginPath();
    ctx.moveTo(-w * 0.11, -h * 0.23);
    ctx.lineTo(w * 0.11, -h * 0.23);
    ctx.lineTo(w * 0.16, -h * 0.13);
    ctx.lineTo(w * 0.1, 0);
    ctx.lineTo(-w * 0.1, 0);
    ctx.lineTo(-w * 0.16, -h * 0.13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.19);
    ctx.lineTo(0, -h * 0.04);
    ctx.moveTo(-w * 0.06, -h * 0.14);
    ctx.lineTo(w * 0.06, -h * 0.14);
    ctx.stroke();
  } else if (propFocus === 'minyak-badai') {
    ctx.translate(cx + shakeX, baseY + bob);
    drawRoundedRect(ctx, -w * 0.11, -h * 0.18, w * 0.22, h * 0.18, w * 0.03);
    ctx.fillStyle = '#eab308';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-w * 0.11, -h * 0.11, w * 0.22, h * 0.045);
    ctx.strokeRect(-w * 0.11, -h * 0.11, w * 0.22, h * 0.045);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(w * 0.07, -h * 0.22 + (tSec * 40 % 20), w * 0.025, h * 0.022, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (propFocus === 'buku-utang') {
    ctx.translate(cx, baseY - h * 0.03 + bob);
    drawRoundedRect(ctx, -w * 0.12, -h * 0.2, w * 0.24, h * 0.2, w * 0.025);
    ctx.fillStyle = '#7f1d1d';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(-w * 0.1, -h * 0.02, w * 0.22, h * 0.025);
    ctx.strokeRect(-w * 0.1, -h * 0.02, w * 0.22, h * 0.025);
    ctx.fillStyle = '#fde047';
    ctx.font = `900 ${Math.round(w * 0.055)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('UTANG', 0, -h * 0.1);
  } else if (propFocus === 'koran') {
    ctx.translate(cx, baseY - h * 0.02 + bob);
    drawRoundedRect(ctx, -w * 0.13, -h * 0.22, w * 0.26, h * 0.22, w * 0.015);
    ctx.fillStyle = '#f8f4e8';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-w * 0.1, -h * 0.19, w * 0.2, h * 0.04);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-w * 0.1, -h * 0.13, w * 0.09, h * 0.075);
    ctx.strokeRect(-w * 0.1, -h * 0.13, w * 0.09, h * 0.075);
    ctx.fillStyle = '#475569';
    for (let i = 0; i < 4; i += 1) ctx.fillRect(w * 0.01, -h * (0.125 - i * 0.02), w * 0.09, h * 0.01);
  } else if (propFocus === 'sertifikat' || propFocus === 'gulungan') {
    ctx.translate(cx, baseY - h * 0.02 + bob);
    drawRoundedRect(ctx, -w * 0.14, -h * 0.19, w * 0.28, h * 0.19, w * 0.02);
    ctx.fillStyle = propFocus === 'sertifikat' ? '#d9a441' : '#f5e8c7';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fffdf7';
    ctx.fillRect(-w * 0.12, -h * 0.17, w * 0.24, h * 0.15);
    ctx.strokeRect(-w * 0.12, -h * 0.17, w * 0.24, h * 0.15);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(w * 0.07, -h * 0.06, w * 0.032, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (propFocus === 'uang') {
    ctx.translate(cx, baseY - h * 0.01 + bob);
    for (let i = 0; i < 3; i += 1) {
      drawRoundedRect(ctx, -w * 0.13 + i * 8, -h * (0.06 + i * 0.045), w * 0.24, h * 0.065, 6);
      ctx.fillStyle = '#22c55e';
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#eab308';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.ellipse(w * 0.09, -h * (0.03 + i * 0.022), w * 0.055, h * 0.018, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (propFocus === 'rel-kereta') {
    ctx.translate(cx, baseY - h * 0.05);
    ctx.fillStyle = '#78350f';
    for (let i = -2; i <= 2; i += 1) {
      ctx.fillRect(i * w * 0.068 - w * 0.02, -h * 0.06, w * 0.04, h * 0.12);
      ctx.strokeRect(i * w * 0.068 - w * 0.02, -h * 0.06, w * 0.04, h * 0.12);
    }
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-w * 0.19, -h * 0.04, w * 0.175, h * 0.022);
    ctx.strokeRect(-w * 0.19, -h * 0.04, w * 0.175, h * 0.022);
    ctx.fillRect(w * 0.015, -h * 0.04, w * 0.175, h * 0.022);
    ctx.strokeRect(w * 0.015, -h * 0.04, w * 0.175, h * 0.022);
    ctx.fillRect(-w * 0.19, h * 0.02, w * 0.175, h * 0.022);
    ctx.strokeRect(-w * 0.19, h * 0.02, w * 0.175, h * 0.022);
    ctx.fillRect(w * 0.015, h * 0.02, w * 0.175, h * 0.022);
    ctx.strokeRect(w * 0.015, h * 0.02, w * 0.175, h * 0.022);
  } else if (propFocus === 'termometer') {
    const level = 0.4 + Math.abs(Math.sin(tSec * 1.5)) * 0.48;
    ctx.translate(cx, baseY);
    drawRoundedRect(ctx, -w * 0.04, -h * 0.25, w * 0.08, h * 0.22, w * 0.04);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-w * 0.018, -h * (0.04 + 0.18 * level), w * 0.036, h * 0.18 * level);
    ctx.beginPath();
    ctx.arc(0, -h * 0.03, w * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (propFocus === 'mesin-uap') {
    ctx.translate(cx, baseY);
    drawRoundedRect(ctx, -w * 0.16, -h * 0.12, w * 0.32, h * 0.12, 10);
    ctx.fillStyle = '#92400e';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.fillRect(-w * 0.09, -h * 0.26, w * 0.09, h * 0.15);
    ctx.strokeRect(-w * 0.09, -h * 0.26, w * 0.09, h * 0.15);
    ctx.save();
    ctx.translate(w * 0.08, -h * 0.07);
    ctx.rotate(tSec * 4);
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (propFocus === 'panel-saklar') {
    ctx.translate(cx, baseY);
    drawRoundedRect(ctx, -w * 0.12, -h * 0.23, w * 0.24, h * 0.23, 10);
    ctx.fillStyle = '#64748b';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = Math.floor(tSec * 4) % 2 === 0 ? '#ef4444' : '#7f1d1d';
    ctx.beginPath();
    ctx.arc(-w * 0.05, -h * 0.17, w * 0.025, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(w * 0.05, -h * 0.17, w * 0.025, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-w * 0.015, -h * 0.12, w * 0.03, h * 0.08);
    ctx.strokeRect(-w * 0.015, -h * 0.12, w * 0.03, h * 0.08);
  } else if (propFocus === 'timbangan') {
    ctx.translate(cx, baseY);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(-w * 0.02, -h * 0.23, w * 0.04, h * 0.23);
    ctx.strokeRect(-w * 0.02, -h * 0.23, w * 0.04, h * 0.23);
    ctx.save();
    ctx.translate(0, -h * 0.21);
    ctx.rotate(Math.sin(tSec * 2.5) * 0.16);
    ctx.fillRect(-w * 0.15, -h * 0.012, w * 0.3, h * 0.024);
    ctx.strokeRect(-w * 0.15, -h * 0.012, w * 0.3, h * 0.024);
    for (const px of [-w * 0.13, w * 0.13]) {
      ctx.beginPath();
      ctx.arc(px, h * 0.06, w * 0.048, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (propFocus === 'menara') {
    ctx.translate(cx, baseY);
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(-w * 0.08, 0);
    ctx.lineTo(-w * 0.045, -h * 0.25);
    ctx.lineTo(w * 0.045, -h * 0.25);
    ctx.lineTo(w * 0.08, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, -h * 0.27, w * 0.036, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (propFocus === 'koper') {
    ctx.translate(cx, baseY + bob);
    drawRoundedRect(ctx, -w * 0.13, -h * 0.13, w * 0.26, h * 0.13, 10);
    ctx.fillStyle = '#78350f';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#eab308';
    ctx.fillRect(-w * 0.04, -h * 0.16, w * 0.08, h * 0.035);
    ctx.strokeRect(-w * 0.04, -h * 0.16, w * 0.08, h * 0.035);
  } else if (propFocus === 'jam') {
    ctx.translate(cx, baseY - h * 0.13 + bob);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.sin(tSec * 2) * w * 0.075, -Math.cos(tSec * 2) * w * 0.075);
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.sin(tSec * 0.4) * w * 0.05, -Math.cos(tSec * 0.4) * w * 0.05);
    ctx.stroke();
  } else if (propFocus === 'api-ledakan') {
    const s = 0.92 + Math.sin(tSec * 14) * 0.1;
    ctx.translate(cx, baseY - h * 0.12);
    ctx.scale(s, s);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.14);
    ctx.quadraticCurveTo(w * 0.15, -h * 0.04, w * 0.09, h * 0.1);
    ctx.lineTo(-w * 0.09, h * 0.1);
    ctx.quadraticCurveTo(-w * 0.15, -h * 0.04, 0, -h * 0.14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, h * 0.02, w * 0.065, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.restore();
    drawDiegeticSign(ctx, w * 0.5, h * 0.22, w * 0.5, h * 0.095, diegeticText || propFocus.replace(/-/g, ' ').toUpperCase());
    return;
  }
  ctx.restore();

  if (diegeticText) {
    drawDiegeticSign(ctx, w * 0.5, h * 0.16, w * 0.46, h * 0.075, diegeticText);
  }
}

function drawDiegeticSign(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  sw: number,
  sh: number,
  text: string,
) {
  ctx.save();
  drawRoundedRect(ctx, cx - sw / 2, cy - sh / 2, sw, sh, sh * 0.18);
  ctx.fillStyle = '#f6ecd4';
  ctx.fill();
  ctx.lineWidth = Math.max(3, sw * 0.012);
  ctx.strokeStyle = WORLD_INK;
  ctx.stroke();
  ctx.fillStyle = '#2c1e2e';
  ctx.font = `800 ${Math.round(sh * 0.42)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 22), cx, cy + 1);
  ctx.restore();
}

function drawBeanHeadActor(
  ctx: CanvasRenderingContext2D,
  actor: CartoonActorSpec,
  cx: number,
  soleY: number,
  height: number,
  tSec: number,
  isSpeaking: boolean,
  mouthOpen = 0,
  isListener = false,
) {
  const st = ROLE_STYLES[actor.role] || ROLE_STYLES.scholar;
  const seed = actor.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const speakBounce = isSpeaking ? mouthOpen * height * 0.016 : 0;
  const idleBob = Math.sin(tSec * 3.1 + seed) * height * 0.012 + speakBounce;
  const laughTilt = actor.pose === 'laugh' ? Math.sin(tSec * 15 + seed) * 0.12 : 0;
  const talkTilt = isSpeaking
    ? Math.sin(tSec * 5.2 + seed) * 0.045
    : isListener
      ? Math.sin(tSec * 2.6 + seed) * 0.028
      : Math.sin(tSec * 1.4 + seed) * 0.012;
  const squashX = isSpeaking ? 1 + mouthOpen * 0.025 : 1;
  const squashY = isSpeaking ? 1 - mouthOpen * 0.018 : 1;
  const shockScale = actor.pose === 'shock' ? 1.06 + Math.sin(tSec * 18) * 0.015 : 1;
  const blink = (tSec + hash01(seed) * 5) % 3.4 < 0.12;

  const headR = height * 0.175;
  const ow = Math.max(3, height * 0.0135);
  const torsoH = height * 0.4;
  const torsoW = st.stout ? headR * 1.95 : headR * 1.55;
  const legH = height * 0.25;
  const facing = actor.facing ?? 0;

  ctx.save();
  ctx.translate(cx, soleY);
  ctx.scale(shockScale * squashX, shockScale * squashY);

  // Bayangan kontak tanah
  ctx.fillStyle = 'rgba(20,12,28,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 0, torsoW * 0.62, headR * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, -idleBob);
  ctx.rotate(laughTilt + talkTilt * 0.45);

  // Kaki garis tipis
  const hipY = -legH;
  ctx.strokeStyle = PLUM_INK;
  ctx.lineWidth = ow * 1.1;
  ctx.lineCap = 'round';
  const stepSwing = actor.pose === 'run' ? Math.sin(tSec * 13) * headR * 0.45 : 0;
  ctx.beginPath();
  ctx.moveTo(-torsoW * 0.2, hipY);
  ctx.lineTo(-torsoW * 0.24 - stepSwing, -ow * 0.3);
  ctx.moveTo(torsoW * 0.2, hipY);
  ctx.lineTo(torsoW * 0.24 + stepSwing, -ow * 0.3);
  ctx.stroke();

  // Sepatu
  ctx.lineWidth = ow * 1.3;
  ctx.beginPath();
  ctx.moveTo(-torsoW * 0.32 - stepSwing, -ow * 0.3);
  ctx.lineTo(-torsoW * 0.1 - stepSwing, -ow * 0.3);
  ctx.moveTo(torsoW * 0.14 + stepSwing, -ow * 0.3);
  ctx.lineTo(torsoW * 0.38 + stepSwing, -ow * 0.3);
  ctx.stroke();

  // Jubah belakang
  if (st.cape) {
    ctx.fillStyle = st.cape;
    ctx.strokeStyle = PLUM_INK;
    ctx.lineWidth = ow;
    ctx.beginPath();
    ctx.moveTo(-torsoW * 0.48, hipY - torsoH + headR * 0.15);
    ctx.lineTo(torsoW * 0.48, hipY - torsoH + headR * 0.15);
    ctx.lineTo(torsoW * 0.64, -legH * 0.4);
    ctx.lineTo(-torsoW * 0.64, -legH * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Badan (cel-shaded)
  const torsoTop = hipY - torsoH;
  drawRoundedRect(ctx, -torsoW / 2, torsoTop, torsoW, torsoH * 1.05, torsoW * 0.38);
  const bg = ctx.createLinearGradient(-torsoW / 2, 0, torsoW / 2, 0);
  bg.addColorStop(0, st.robeDark);
  bg.addColorStop(0.5, st.robe);
  bg.addColorStop(1, st.robe);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = PLUM_INK;
  ctx.lineWidth = ow;
  ctx.stroke();

  // Sabuk / trim
  ctx.fillStyle = st.trim;
  ctx.fillRect(-torsoW * 0.48, hipY - torsoH * 0.36, torsoW * 0.96, torsoH * 0.11);
  ctx.strokeRect(-torsoW * 0.48, hipY - torsoH * 0.36, torsoW * 0.96, torsoH * 0.11);

  if (st.armor) {
    // Sisik armor pengawal
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = Math.max(1.5, ow * 0.4);
    for (let r = 0; r < 3; r += 1) {
      const yy = torsoTop + torsoH * (0.25 + r * 0.16);
      ctx.beginPath();
      ctx.moveTo(-torsoW * 0.35, yy);
      ctx.lineTo(torsoW * 0.35, yy);
      ctx.stroke();
    }
  }

  // Lengan garis tipis sesuai pose
  const drawArm = (side: -1 | 1, pose: CartoonPose) => {
    const sx = side * torsoW * 0.46;
    const sy = torsoTop + torsoH * 0.2;
    let ex = sx + side * headR * 0.55;
    let ey = sy + torsoH * 0.42;
    let mx = sx + side * headR * 0.35;
    let my = sy + torsoH * 0.22;

    if (pose === 'arms-up' || pose === 'shock') {
      ex = sx + side * headR * 0.6;
      ey = torsoTop - headR * 1.1;
      mx = sx + side * headR * 0.65;
      my = torsoTop - headR * 0.3;
    } else if (pose === 'point' && side === (facing || 1)) {
      ex = sx + side * headR * 1.35;
      ey = sy - headR * 0.08;
      mx = sx + side * headR * 0.72;
      my = sy + headR * 0.05;
    } else if (pose === 'present' && side === (facing || 1)) {
      ex = sx + side * headR * 1.15;
      ey = sy - headR * 0.38;
      mx = sx + side * headR * 0.62;
      my = sy + headR * 0.12;
    } else if (pose === 'laugh') {
      ex = side * torsoW * 0.25;
      ey = torsoTop + torsoH * 0.58;
      mx = sx + side * headR * 0.32;
      my = sy + torsoH * 0.32;
    } else if (pose === 'wave' && side === 1) {
      ex = sx + headR * (0.72 + Math.sin(tSec * 9.5) * 0.24);
      ey = torsoTop - headR * (0.88 + Math.cos(tSec * 9.5) * 0.08);
      mx = sx + headR * 0.52;
      my = torsoTop - headR * 0.2;
    } else if (pose === 'think' && side === 1) {
      ex = headR * 0.28;
      ey = torsoTop - headR * (0.18 + Math.sin(tSec * 4) * 0.05);
      mx = sx + headR * 0.5;
      my = sy + headR * 0.22;
    } else if (pose === 'cross') {
      ex = -side * torsoW * 0.2;
      ey = sy + torsoH * 0.26;
      mx = sx + side * headR * 0.22;
      my = sy + torsoH * 0.26;
    }

    // Gerakan tangan komunikatif otomatis saat karakter berbicara
    if (isSpeaking && pose !== 'cross') {
      const gestureAmp = pose === 'point' || pose === 'present' ? headR * 0.22 : headR * 0.14;
      const gPhase = tSec * 7.8 + side * 1.4 + seed;
      ex += Math.sin(gPhase) * gestureAmp * 0.45;
      ey += Math.cos(gPhase) * gestureAmp - mouthOpen * headR * 0.12;
      mx += Math.sin(gPhase * 0.8) * gestureAmp * 0.25;
    }

    ctx.strokeStyle = PLUM_INK;
    ctx.lineWidth = ow * 1.05;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();

    ctx.fillStyle = st.skin;
    ctx.beginPath();
    ctx.arc(ex, ey, ow * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  drawArm(-1, actor.pose);
  drawArm(1, actor.pose);

  // Kepala bean-head datar oval mulus TANPA hidung + anggukan bicara
  const headCy = torsoTop - headR * 0.88 - (isSpeaking ? mouthOpen * headR * 0.08 : isListener ? Math.max(0, Math.sin(tSec * 4.2 + seed)) * headR * 0.04 : 0);
  const headRot = isSpeaking ? Math.sin(tSec * 6.4 + seed) * 0.075 : isListener ? Math.sin(tSec * 2.8 + seed) * 0.035 : 0;
  ctx.save();
  ctx.translate(0, headCy);
  ctx.rotate(headRot);
  ctx.fillStyle = st.skin;
  ctx.strokeStyle = PLUM_INK;
  ctx.lineWidth = ow * 1.15;
  ctx.beginPath();
  ctx.ellipse(0, 0, headR * 1.06, headR * 0.96, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Semburat pipi marah/malu/tawa
  if (actor.expr === 'laugh' || actor.expr === 'angry') {
    ctx.fillStyle = actor.expr === 'angry' ? 'rgba(239,68,68,0.34)' : 'rgba(244,114,182,0.28)';
    ctx.beginPath();
    ctx.ellipse(-headR * 0.5, headR * 0.2, headR * 0.2, headR * 0.11, 0, 0, Math.PI * 2);
    ctx.ellipse(headR * 0.5, headR * 0.2, headR * 0.2, headR * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Topi / Mahkota khas peran
  drawRoleHeadgear(ctx, st.hat, headR, ow);

  // Mata & alis & mulut (ekspresif + lip-sync aktif di semua emosi!)
  drawBeanFace(ctx, actor.expr, headR, ow, blink, facing, isSpeaking, tSec, mouthOpen);

  ctx.restore();
  ctx.restore();
}

function drawRoleHeadgear(
  ctx: CanvasRenderingContext2D,
  hat: (typeof ROLE_STYLES)[CartoonRole]['hat'],
  headR: number,
  ow: number,
) {
  ctx.strokeStyle = PLUM_INK;
  ctx.lineWidth = ow;
  if (hat === 'scholar') {
    ctx.fillStyle = '#241c2c';
    ctx.beginPath();
    ctx.ellipse(0, -headR * 0.68, headR * 0.85, headR * 0.35, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tusuk konde emas
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = ow * 1.1;
    ctx.beginPath();
    ctx.moveTo(-headR * 0.9, -headR * 0.78);
    ctx.lineTo(headR * 0.9, -headR * 0.78);
    ctx.stroke();
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(-headR * 0.88, -headR * 0.78, headR * 0.11, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'emperor') {
    ctx.fillStyle = '#1f1629';
    ctx.fillRect(-headR * 0.95, -headR * 0.92, headR * 1.9, headR * 0.24);
    ctx.strokeRect(-headR * 0.95, -headR * 0.92, headR * 1.9, headR * 0.24);
    // Manik rumbai mahkota
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = ow * 0.6;
    for (let i = -3; i <= 3; i += 1) {
      const mx = i * headR * 0.26;
      ctx.beginPath();
      ctx.moveTo(mx, -headR * 0.68);
      ctx.lineTo(mx, -headR * 0.38);
      ctx.stroke();
    }
  } else if (hat === 'guard') {
    ctx.fillStyle = '#8b95a5';
    ctx.beginPath();
    ctx.ellipse(0, -headR * 0.56, headR * 1.05, headR * 0.48, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Jambul merah
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(0, -headR * 1.04, headR * 0.28, headR * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'goggles') {
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(s * headR * 0.36, -headR * 0.55, headR * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (hat === 'turban') {
    ctx.fillStyle = '#e5a93c';
    ctx.beginPath();
    ctx.ellipse(0, -headR * 0.66, headR * 1.0, headR * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'cap') {
    ctx.fillStyle = '#5c4033';
    ctx.beginPath();
    ctx.ellipse(0, -headR * 0.6, headR * 0.96, headR * 0.36, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawBeanFace(
  ctx: CanvasRenderingContext2D,
  expr: CartoonExpr,
  headR: number,
  ow: number,
  blink: boolean,
  facing: number,
  isSpeaking: boolean,
  tSec: number,
  mouthOpen = 0,
) {
  const ox = facing * headR * 0.14;
  const ey = -headR * 0.04;
  const exOff = headR * 0.34;
  const speakBounce = isSpeaking ? mouthOpen : 0;
  const eyeDrift = Math.sin(tSec * 2.1) * headR * 0.025;
  ctx.strokeStyle = PLUM_INK;
  ctx.fillStyle = PLUM_INK;
  ctx.lineWidth = ow * 0.85;
  ctx.lineCap = 'round';

  // Alis (ikut naik-turun mengikuti tekanan bicara)
  const browLift = (expr === 'shock' ? -0.18 : expr === 'angry' ? 0.08 : expr === 'sad' ? -0.05 : 0) - speakBounce * 0.065;
  for (const s of [-1, 1]) {
    const bx = ox + s * exOff;
    const tilt = expr === 'angry' ? s * 0.08 : expr === 'sad' ? -s * 0.1 : expr === 'sly' && s === 1 ? -0.1 : 0;
    ctx.beginPath();
    ctx.moveTo(bx - headR * 0.18, ey - headR * (0.28 - browLift) - tilt * headR);
    ctx.lineTo(bx + headR * 0.18, ey - headR * (0.28 - browLift) + tilt * headR);
    ctx.stroke();
  }

  // Mata
  if (blink || expr === 'snore' || expr === 'laugh') {
    for (const s of [-1, 1]) {
      const mx = ox + s * exOff;
      ctx.beginPath();
      if (expr === 'laugh') {
        ctx.arc(mx, ey + headR * 0.04, headR * 0.15, Math.PI * 1.15, Math.PI * 1.85);
      } else {
        ctx.moveTo(mx - headR * 0.14, ey);
        ctx.lineTo(mx + headR * 0.14, ey);
      }
      ctx.stroke();
    }
  } else if (expr === 'shock') {
    for (const s of [-1, 1]) {
      const mx = ox + s * exOff;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(mx, ey, headR * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PLUM_INK;
      ctx.beginPath();
      ctx.arc(mx + eyeDrift * 0.6, ey, headR * 0.075, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (const s of [-1, 1]) {
      const mx = ox + s * exOff;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(mx, ey, headR * 0.17, expr === 'squint' ? headR * 0.08 : headR * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PLUM_INK;
      ctx.beginPath();
      ctx.arc(mx + facing * headR * 0.04 + eyeDrift, ey, headR * 0.065, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Air mata tawa bila expr === 'laugh'
  if (expr === 'laugh') {
    ctx.fillStyle = '#7dd3fc';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(ox + s * (exOff + headR * 0.2), ey + headR * 0.12, headR * 0.09, headR * 0.06, s * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Mulut dengan lip-sync ekspresif di SEMUA emosi
  const my = headR * 0.36;
  const openH = isSpeaking ? mouthOpen * headR * 0.19 : 0;
  ctx.fillStyle = '#5c1f30';
  if (expr === 'laugh') {
    const lh = headR * (0.26 + Math.abs(Math.sin(tSec * 14)) * 0.06);
    ctx.beginPath();
    ctx.arc(ox, my - headR * 0.06, lh, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e86e78';
    ctx.beginPath();
    ctx.ellipse(ox, my + lh * 0.55, lh * 0.45, lh * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox - lh * 0.72, my - headR * 0.05, lh * 1.44, headR * 0.075);
  } else if (expr === 'shock' || expr === 'snore') {
    ctx.beginPath();
    ctx.ellipse(ox, my + headR * 0.04, headR * (0.14 + mouthOpen * 0.05), headR * (0.17 + openH * 0.45 / headR), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (isSpeaking && openH > headR * 0.035) {
    // Mulut aktif terbuka dengan gigi atas & lidah saat bicara (termasuk sad/angry/determined!)
    const mw = headR * (0.15 + mouthOpen * 0.09);
    const invertY = expr === 'sad' || expr === 'angry' ? headR * 0.05 : 0;
    ctx.beginPath();
    ctx.ellipse(ox, my + invertY, mw, openH, 0, 0, Math.PI * 2);
    ctx.fill();
    if (openH > headR * 0.1) {
      ctx.fillStyle = '#e86e78';
      ctx.beginPath();
      ctx.ellipse(ox, my + invertY + openH * 0.45, mw * 0.55, openH * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox - mw * 0.62, my + invertY - openH * 0.68, mw * 1.24, Math.max(2, openH * 0.28));
    }
    ctx.stroke();
  } else if (expr === 'sad' || expr === 'angry' || expr === 'determined') {
    ctx.beginPath();
    ctx.arc(ox, my + headR * 0.18, headR * 0.2, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(ox, my - headR * 0.04, headR * 0.18, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
}

function drawFxOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, shot: CartoonShot, tSec: number, localP: number) {
  if (shot.fx === 'rain') {
    ctx.strokeStyle = 'rgba(220,235,255,0.45)';
    ctx.lineWidth = Math.max(1.5, w * 0.0025);
    for (let i = 0; i < 42; i += 1) {
      const rx = ((hash01(i * 4.7) * w) + tSec * 110) % w;
      const ry = ((hash01(i * 9.3) * h) + tSec * 920) % h;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 10, ry + 34);
      ctx.stroke();
    }
  } else if (shot.fx === 'sparkle') {
    for (let i = 0; i < 8; i += 1) {
      const sx = w * (0.2 + hash01(i * 5.1) * 0.6);
      const sy = h * (0.18 + hash01(i * 8.2) * 0.45);
      const pulse = Math.max(0, Math.sin(tSec * 6 + i * 1.4));
      const r = pulse * w * 0.025;
      if (r < 1) continue;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(sx, sy - r);
      ctx.lineTo(sx + r * 0.3, sy - r * 0.3);
      ctx.lineTo(sx + r, sy);
      ctx.lineTo(sx + r * 0.3, sy + r * 0.3);
      ctx.lineTo(sx, sy + r);
      ctx.lineTo(sx - r * 0.3, sy + r * 0.3);
      ctx.lineTo(sx - r, sy);
      ctx.lineTo(sx - r * 0.3, sy - r * 0.3);
      ctx.closePath();
      ctx.fill();
    }
  } else if (shot.fx === 'dust' || shot.fx === 'steam') {
    for (let i = 0; i < 6; i += 1) {
      const p = (localP + i * 0.18) % 1;
      const dx = w * (0.3 + i * 0.08) + Math.sin(tSec * 2 + i) * w * 0.04;
      const dy = h * (0.68 - p * 0.25);
      ctx.fillStyle = shot.fx === 'steam' ? `rgba(255,255,255,${(1 - p) * 0.45})` : `rgba(225,205,170,${(1 - p) * 0.45})`;
      ctx.beginPath();
      ctx.arc(dx, dy, w * (0.04 + p * 0.06), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (shot.fx === 'crack' || shot.fx === 'rumble') {
    // Kepulan asap vertikal besar di latar untuk ledakan/gempa klimaks
    for (let i = 0; i < 7; i += 1) {
      const p = (localP + i * 0.12) % 1;
      ctx.fillStyle = `rgba(218,178,132,${0.55 - p * 0.35})`;
      ctx.beginPath();
      ctx.arc(w * 0.5 + Math.sin(i * 2.5 + tSec * 3) * w * 0.08, h * (0.58 - i * 0.075), w * (0.08 + i * 0.015), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (shot.fx === 'zzz') {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = WORLD_INK;
    ctx.lineWidth = Math.max(2, w * 0.005);
    for (let i = 0; i < 3; i += 1) {
      const p = (tSec * 0.65 + i * 0.33) % 1;
      ctx.font = `900 ${Math.round(w * (0.055 + p * 0.03))}px system-ui, sans-serif`;
      const zx = w * 0.58 + p * w * 0.12;
      const zy = h * 0.38 - p * h * 0.14;
      ctx.strokeText('Z', zx, zy);
      ctx.fillText('Z', zx, zy);
    }
  }
}

export interface CartoonRenderOptions {
  showCaptions?: boolean;
  captionText?: string;
  subtitleStyle?: CartoonSubtitleStyle;
}

interface CartoonSvgLayerCacheEntry {
  id: string;
  src: string;
  img: HTMLImageElement | null;
  ready: boolean;
}

const cartoonSvgSplitCache = new Map<string, CartoonSvgLayerCacheEntry[]>();
const cartoonSvgOnLoadCallbacks = new Set<() => void>();

function loadSvgLayerEntry(entry: CartoonSvgLayerCacheEntry) {
  if (typeof Image === 'undefined' || entry.img) return;
  const img = new Image();
  entry.img = img;
  img.onload = () => {
    entry.ready = true;
    cartoonSvgOnLoadCallbacks.forEach((cb) => {
      try { cb(); } catch { /* ignore */ }
    });
  };
  img.onerror = () => {
    entry.ready = false;
  };
  img.src = entry.src;
}

function getOrParseCartoonSvgLayers(rawSvg: string): CartoonSvgLayerCacheEntry[] {
  const cached = cartoonSvgSplitCache.get(rawSvg);
  if (cached) return cached;
  const clean = sanitizeOpuscarSvg(rawSvg);
  if (!clean) {
    cartoonSvgSplitCache.set(rawSvg, []);
    return [];
  }
  const openMatch = /^<svg\b[^>]*>/i.exec(clean);
  const viewBoxAttr = (openMatch && /viewBox="([\d.\s-]+)"/i.exec(openMatch[0])?.[1]) || '0 0 540 960';
  const vb = viewBoxAttr.trim().split(/\s+/).map(Number);
  const vbW = vb[2] || 540;
  const vbH = vb[3] || 960;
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

  const defsMarkup = topBlocks.filter((b) => b.tag === 'defs').map((b) => b.text).join('');
  const header = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="${vbW}" height="${vbH}">${defsMarkup}`;
  const rawGroups = topBlocks.filter((b) => b.tag === 'g' && /<[a-z]/i.test(b.text.slice(b.text.indexOf('>') + 1)));

  let entries: CartoonSvgLayerCacheEntry[];
  if (rawGroups.length >= 2) {
    entries = rawGroups.slice(0, 6).map((g, idx) => {
      const idMatch = /\bid="([^"]+)"/i.exec(g.attrs);
      const id = (idMatch?.[1] || `layer-${idx + 1}`).toLowerCase();
      const markup = `${header}${g.text}</svg>`;
      return { id, src: svgMarkupToDataUrl(markup), img: null, ready: false };
    });
  } else {
    entries = [{ id: 'full', src: svgMarkupToDataUrl(clean), img: null, ready: false }];
  }

  entries.forEach(loadSvgLayerEntry);
  if (cartoonSvgSplitCache.size > 48) {
    const oldest = cartoonSvgSplitCache.keys().next().value;
    if (oldest) cartoonSvgSplitCache.delete(oldest);
  }
  cartoonSvgSplitCache.set(rawSvg, entries);
  return entries;
}

export function registerCartoonSvgLoadListener(cb: () => void): () => void {
  cartoonSvgOnLoadCallbacks.add(cb);
  return () => {
    cartoonSvgOnLoadCallbacks.delete(cb);
  };
}

export async function preloadCartoonSvgLayers(rawSvg: string, onLoad?: () => void): Promise<void> {
  if (!rawSvg) return;
  if (onLoad) cartoonSvgOnLoadCallbacks.add(onLoad);
  const layers = getOrParseCartoonSvgLayers(rawSvg);
  await Promise.all(
    layers.map(
      (l) =>
        new Promise<void>((resolve) => {
          if (l.ready) return resolve();
          loadSvgLayerEntry(l);
          const img = l.img;
          if (!img) return resolve();
          if (img.complete && img.naturalWidth > 0) {
            l.ready = true;
            return resolve();
          }
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          setTimeout(done, 1500);
        }),
    ),
  );
}

function drawAiCartoonSceneLayers(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rawSvg: string,
  localP: number,
  tSec: number,
): boolean {
  const layers = getOrParseCartoonSvgLayers(rawSvg);
  if (!layers.length) return false;
  const readyCount = layers.filter((l) => l.ready && l.img).length;
  if (readyCount === 0) return false;

  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    if (!layer.ready || !layer.img) continue;
    ctx.save();
    let dx = 0;
    let dy = 0;
    let scale = 1;
    let alpha = 1;
    if (layer.id === 'bg') {
      scale = 1.03;
    } else if (layer.id === 'midground') {
      dx = Math.sin(tSec * 0.65) * w * 0.008;
      dy = (0.5 - localP) * h * 0.012;
      scale = 1.02;
    } else if (layer.id === 'hero') {
      const pop = smootherstep(Math.min(1, localP * 5.2));
      scale = 0.94 + pop * 0.06 + Math.sin(tSec * 2.2) * 0.008;
      dy = (1 - pop) * h * 0.03 + Math.sin(tSec * 2.6) * h * 0.004;
    } else if (layer.id === 'highlights') {
      alpha = 0.78 + Math.sin(tSec * 5.5 + i) * 0.22;
      dy = Math.sin(tSec * 3.1) * h * 0.006;
    }
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(w / 2 + dx, h / 2 + dy);
    ctx.scale(scale, scale);
    ctx.drawImage(layer.img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  return true;
}

export interface ActiveSubtitleChunk {
  words: string[];
  activeWordIndex: number;
  text: string;
}

export function computeActiveSubtitleChunk(
  narration: string,
  localP: number,
  captionText?: string,
): ActiveSubtitleChunk | null {
  const txt = String(captionText || narration || '').replace(/\s+/g, ' ').trim();
  if (!txt) return null;
  const words = txt.split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  const weights = words.map((word) => {
    const clean = word.replace(/[^a-zA-Z0-9À-ÿ]/g, '');
    let weight = Math.max(0.9, clean.length * 0.22 + 0.55);
    if (/[.!?…]+$/.test(word)) weight += 0.95;
    else if (/[,;:—–]+$/.test(word)) weight += 0.45;
    return weight;
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
  const target = Math.max(0, Math.min(0.9999, localP)) * totalWeight;
  let acc = 0;
  let wi = words.length - 1;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (target <= acc) {
      wi = i;
      break;
    }
  }
  const chunkSize = 3;
  const chunkStart = Math.max(0, Math.floor(wi / chunkSize) * chunkSize);
  const chunkWords = words.slice(chunkStart, chunkStart + chunkSize);
  return {
    words: chunkWords,
    activeWordIndex: Math.max(0, wi - chunkStart),
    text: chunkWords.join(' '),
  };
}

function formatSrtTimestamp(sec: number): string {
  const clamped = Math.max(0, sec);
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = Math.floor(clamped % 60);
  const ms = Math.round((clamped - Math.floor(clamped)) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function generateCartoonSrt(board: CartoonStoryboard): string {
  const cues: string[] = [];
  let cueIdx = 1;
  for (const shot of board.shots) {
    const words = String(shot.narration || '').replace(/\s+/g, ' ').trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    const chunkSize = 3;
    const chunks: string[] = [];
    for (let i = 0; i < words.length; i += chunkSize) {
      chunks.push(words.slice(i, i + chunkSize).join(' '));
    }
    const dur = Math.max(0.4, shot.endSec - shot.startSec);
    chunks.forEach((chunk, ci) => {
      const t0 = shot.startSec + (ci / chunks.length) * dur;
      const t1 = shot.startSec + ((ci + 1) / chunks.length) * dur;
      cues.push(`${cueIdx++}\n${formatSrtTimestamp(t0)} --> ${formatSrtTimestamp(t1)}\n${chunk}`);
    });
  }
  return cues.join('\n\n');
}

export function renderCartoonFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  board: CartoonStoryboard,
  tSec: number,
  opts: CartoonRenderOptions = {},
) {
  if (!board.shots.length) return;
  const clampedT = Math.max(0, Math.min(board.totalDurationSec, tSec));
  const shot =
    board.shots.find((s) => clampedT >= s.startSec && clampedT < s.endSec) ||
    board.shots[board.shots.length - 1];
  const localT = Math.max(0, clampedT - shot.startSec);
  const localP = Math.max(0, Math.min(1, localT / Math.max(0.1, shot.durationSec)));
  const ease = smootherstep(localP);
  const light = LIGHT_PALETTES[shot.lighting] || LIGHT_PALETTES.daylight;

  ctx.save();
  // Kamera dinamis (smootherstep glide, Dutch roll, 7-frame flip-shake)
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let rot = 0;
  if (shot.camera === 'push-in') zoom = 1.0 + ease * 0.14;
  else if (shot.camera === 'pull-out') zoom = 1.15 - ease * 0.14;
  else if (shot.camera === 'crane-up') {
    zoom = 1.05;
    panY = (0.5 - ease) * h * 0.06;
  } else if (shot.camera === 'pan-left') {
    zoom = 1.1;
    panX = (0.5 - ease) * w * 0.07;
  } else if (shot.camera === 'pan-right') {
    zoom = 1.1;
    panX = (ease - 0.5) * w * 0.07;
  } else if (shot.camera === 'dutch-roll') {
    zoom = 1.08 + ease * 0.08;
    rot = Math.sin(ease * Math.PI * 0.85) * 0.075;
  } else if (shot.camera === 'shake') {
    zoom = 1.09;
    panX = Math.sin(tSec * 48) * w * 0.018;
    panY = Math.cos(tSec * 42) * h * 0.012;
  } else {
    // Creep halus — tidak pernah diam statis 4+ frame!
    zoom = 1.02 + ease * 0.04;
  }

  // === Koreografi AI: rig kamera multi-layer + staging ===
  const choreo = resolveChoreography(shot, board.title);
  const hh = evalHandheld(choreo, clampedT, w, h);
  // Rig kamera menentukan profil gerak yang berbeda antar adegan
  switch (choreo.cameraRig) {
    case 'handheld':
      panX += hh.x;
      panY += hh.y;
      rot += hh.roll * 0.6;
      break;
    case 'whip-pan':
      panX += Math.sin(ease * Math.PI) * w * 0.08 * (choreo.panBias || 0.3);
      break;
    case 'snap-zoom':
      zoom *= 1 + Math.pow(ease, 3) * 0.14;
      break;
    case 'dutch-drift':
      rot += (hh.roll || 0.06) * Math.sin(ease * Math.PI);
      break;
    case 'orbit':
      panX += Math.cos(ease * Math.PI * 1.2) * w * 0.03 * (choreo.panBias || 0.3);
      rot += hh.roll * 0.3;
      break;
    case 'crane':
      panY -= ease * h * 0.05;
      zoom *= 1 + ease * 0.04;
      break;
    case 'dolly':
    default:
      // Dolly halus mengikuti dollyFrom -> dollyTo
      zoom *= (choreo.dollyFrom ?? 1) + ((choreo.dollyTo ?? 1) - (choreo.dollyFrom ?? 1)) * ease;
      break;
  }
  // Handheld sisa tetap ada walau rig bukan handheld (getaran kecil sinematik)
  if (choreo.cameraRig !== 'handheld') {
    panX += hh.x * 0.35;
    panY += hh.y * 0.35;
  }

  ctx.translate(w / 2 + panX, h / 2 + panY);
  ctx.rotate(rot);
  ctx.scale(zoom, zoom);
  ctx.translate(-w / 2, -h / 2);

  // === Rencana koreografi & panggung per-adegan yang dirancang AI ===
  const choreo = resolveChoreography(shot, board.title);
  const beatHold = isBeatHold(choreo, localP * shot.durationSec);
  const staging = evalHeroStaging(choreo);

  const drewAiArtwork = shot.aiArtworkSvg
    ? drawAiCartoonSceneLayers(ctx, w, h, shot.aiArtworkSvg, localP, clampedT)
    : false;

  if (!drewAiArtwork) {
    // Panggung dirancang dengan variasi seed & tipe — bukan template seragam
    drawSkyAndBackdrop(ctx, w, h, light, clampedT, shot.setting, choreo.setSeed || 0, choreo.setVariation || 'classic');
    drawWorldSetting(ctx, w, h, shot.setting, light, clampedT, localP, `${shot.title} ${shot.narration}`, choreo.setSeed || 0, choreo.setVariation || 'classic');
    drawKeyProp(ctx, w, h, shot, clampedT);
  }

  // Gambar aktor beranimasi (kecuali mode ilustrasi penuh AI yang sudah menggambar karakternya)
  if (!(drewAiArtwork && shot.aiArtworkMode === 'full')) {
    const sortedActors = [...shot.actors].sort((a, b) => b.depth - a.depth);
    const sizeMult =
      shot.shotSize === 'hook-mcu' || shot.shotSize === 'reaction'
        ? 0.44
        : shot.shotSize === 'wide' || shot.shotSize === 'payoff-wide'
          ? 0.28
          : 0.36;
    const mouthOpen = beatHold ? 0 : computeSpeechMouthOpen(shot.narration, localP, clampedT);
    const activeSpeakerId =
      shot.actors.length >= 2 && localP > 0.56
        ? shot.actors[1].id
        : shot.actors[0]?.id;
    const heroId = sortedActors[sortedActors.length - 1]?.id;
    const secondId = sortedActors.length >= 2 ? sortedActors[sortedActors.length - 2]?.id : undefined;
    for (const actor of sortedActors) {
      const depthScale = 1.08 - actor.depth * 0.42;
      // Staging AI menggeser posisi aktor utama & pendamping
      const isHero = actor.id === heroId;
      const isSecond = actor.id === secondId;
      const stagedX = isHero
        ? staging.heroX
        : isSecond
          ? staging.secondX
          : actor.x;
      const stagedDepth = isHero ? staging.heroDepth : actor.depth;
      const ax = w * (0.5 + stagedX * 0.62);
      const soleY = h * (0.86 - stagedDepth * 0.17);
      const isSpeaking = Boolean(shot.narration.trim()) && actor.id === activeSpeakerId && !beatHold;
      const isListener = Boolean(shot.narration.trim()) && actor.id !== activeSpeakerId;
      // Mimik & pose berjenjang sesuai exprArc/poseArc per-adegan
      const stagedExpr = evalExprArc(choreo, localP, actor.expr);
      const stagedPose = evalPoseArc(choreo, localP, actor.pose);
      const stagedFacing: -1 | 0 | 1 = isHero && staging.heroFacing !== 0 ? staging.heroFacing : actor.facing ?? 0;
      const stagedActor: CartoonActorSpec = {
        ...actor,
        x: stagedX,
        depth: stagedDepth,
        expr: stagedExpr,
        pose: stagedPose,
        facing: stagedFacing,
      };
      drawBeanHeadActor(
        ctx,
        stagedActor,
        ax,
        soleY,
        h * sizeMult * depthScale,
        clampedT,
        isSpeaking,
        isSpeaking ? mouthOpen : 0,
        isListener,
      );
    }
  }

  drawFxOverlay(ctx, w, h, shot, clampedT, localP);

  // Tinting suasana pencahayaan
  if (light.tintAlpha > 0) {
    ctx.fillStyle = light.tint;
    ctx.globalAlpha = light.tintAlpha;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // Vinyet lembut kedalaman lensa (tanpa mengganggu ketajaman karakter)
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.34, w * 0.5, h * 0.5, h * 0.68);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(15,10,24,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // Flash putih 6-frame (~0.2 detik) untuk lompatan waktu / babak twist
  if (shot.flashIn && localT < 0.2) {
    const a = Math.max(0, 1 - localT / 0.2);
    ctx.fillStyle = `rgba(255,252,245,${a * 0.85})`;
    ctx.fillRect(0, 0, w, h);
  }

  // Subtitle sinkron kata demi kata (Shorts Karaoke, Bold Yellow, atau Classic Bar)
  if (opts.showCaptions && (opts.captionText || shot.narration)) {
    drawCartoonSubtitleOverlay(ctx, w, h, shot.narration, localP, {
      captionText: opts.captionText,
      subtitleStyle: opts.subtitleStyle,
    });
  }
}

export function drawCartoonSubtitleOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  narration: string,
  localP: number,
  opts: Pick<CartoonRenderOptions, 'captionText' | 'subtitleStyle'> = {},
) {
  const chunkInfo = computeActiveSubtitleChunk(narration, localP, opts.captionText);
  if (!chunkInfo) return;
  const style = opts.subtitleStyle || 'shorts-karaoke';
  const fontSize = Math.round(w * 0.064);
  ctx.save();
  ctx.font = `900 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const gap = Math.round(fontSize * 0.28);
  const wordWidths = chunkInfo.words.map((wd) => ctx.measureText(wd).width);
  const totalWidth = wordWidths.reduce((a, b) => a + b, 0) + gap * Math.max(0, chunkInfo.words.length - 1);
  const fitScale = totalWidth > w * 0.86 ? (w * 0.86) / totalWidth : 1;
  const effFont = Math.max(18, Math.round(fontSize * fitScale));
  ctx.font = `900 ${effFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const effGap = Math.round(effFont * 0.28);
  const effWidths = chunkInfo.words.map((wd) => ctx.measureText(wd).width);
  const lineW = effWidths.reduce((a, b) => a + b, 0) + effGap * Math.max(0, chunkInfo.words.length - 1);
  const cy = h * 0.84;

  if (style === 'classic-bar') {
    const padX = Math.round(effFont * 0.65);
    const padY = Math.round(effFont * 0.42);
    ctx.fillStyle = 'rgba(15, 10, 24, 0.82)';
    drawRoundedRect(ctx, w * 0.5 - lineW / 2 - padX, cy - effFont * 0.62 - padY * 0.5, lineW + padX * 2, effFont * 1.24 + padY, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  let cursorX = w * 0.5 - lineW / 2;
  ctx.lineWidth = Math.max(6, effFont * 0.22);
  ctx.strokeStyle = '#15101b';
  ctx.textAlign = 'center';

  chunkInfo.words.forEach((wd, wi) => {
    const wordCenterX = cursorX + effWidths[wi] / 2;
    const isActive = wi === chunkInfo.activeWordIndex;
    const popScale = style === 'shorts-karaoke' && isActive ? 1.12 : 1.0;
    ctx.save();
    ctx.translate(wordCenterX, cy);
    ctx.scale(popScale, popScale);
    if (style !== 'classic-bar') {
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      ctx.strokeText(wd, 0, 0);
      ctx.shadowBlur = 0;
    } else {
      ctx.lineWidth = Math.max(3, effFont * 0.12);
      ctx.strokeText(wd, 0, 0);
    }
    ctx.fillStyle =
      style === 'bold-yellow'
        ? '#fde047'
        : isActive
          ? '#fde047'
          : '#ffffff';
    ctx.fillText(wd, 0, 0);
    ctx.restore();
    cursorX += effWidths[wi] + effGap;
  });
  ctx.restore();
}

export function renderCartoonContactSheet(board: CartoonStoryboard): string {
  const cols = Math.min(3, Math.max(1, board.shots.length));
  const rows = Math.ceil(board.shots.length / cols);
  const cw = 270;
  const ch = 480;
  const pad = 16;
  const canvas = document.createElement('canvas');
  canvas.width = cols * cw + (cols + 1) * pad;
  canvas.height = rows * (ch + 36) + (rows + 1) * pad;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  board.shots.forEach((shot, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const x = pad + c * (cw + pad);
    const y = pad + r * (ch + 36 + pad);

    const tile = document.createElement('canvas');
    tile.width = cw;
    tile.height = ch;
    const tctx = tile.getContext('2d');
    if (tctx) {
      renderCartoonFrame(tctx, cw, ch, board, shot.startSec + shot.durationSec * 0.45, {
        showCaptions: false,
      });
      ctx.drawImage(tile, x, y);
    }
    ctx.strokeStyle = shot.isTwist ? '#f59e0b' : '#334155';
    ctx.lineWidth = shot.isTwist ? 3 : 1.5;
    ctx.strokeRect(x, y, cw, ch);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(
      `#${i + 1} · ${shot.title.slice(0, 22)}${shot.isTwist ? ' [TWIST]' : ''}`,
      x + 4,
      y + ch + 18,
    );
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 11px monospace';
    ctx.fillText(`${shot.startSec.toFixed(1)}-${shot.endSec.toFixed(1)}s · ${shot.lighting}`, x + 4, y + ch + 32);
  });

  return canvas.toDataURL('image/jpeg', 0.9);
}

export interface CartoonAdvancedLayer {
  index: number;
  title: string;
  startSec: number;
  endSec: number;
  lighting: CartoonLighting;
  setting: CartoonSetting;
  camera: string;
  fx: CartoonFx;
  sfx: CartoonSfx;
  isTwist: boolean;
  hasAiArtwork: boolean;
  narration: string;
}

/**
 * buildAdvancedLayer — membangun deskriptor layer lanjutan per shot untuk pipeline
 * render & ekspor studio. Menggabungkan metadata adegan (lighting, setting, kamera,
 * efek, suara) dengan informasi AI artwork sehingga komponen studio dapat mengonsumsi
 * struktur seragam tanpa mengakses field mentah shot secara langsung.
 */
export function buildAdvancedLayer(
  board: CartoonStoryboard,
  options: { includeNarration?: boolean; onlyAiArtwork?: boolean } = {},
): CartoonAdvancedLayer[] {
  const shots = Array.isArray(board?.shots) ? board.shots : [];
  return shots
    .map((shot, index) => ({
      index,
      title: shot.title || `Adegan ${index + 1}`,
      startSec: shot.startSec,
      endSec: shot.endSec,
      lighting: shot.lighting,
      setting: shot.setting,
      camera: shot.camera,
      fx: shot.fx,
      sfx: shot.sfx,
      isTwist: Boolean(shot.isTwist),
      hasAiArtwork: Boolean(shot.aiArtworkSvg),
      narration: options.includeNarration === false ? '' : shot.narration || '',
    }))
    .filter((layer) => (options.onlyAiArtwork ? layer.hasAiArtwork : true));
}

export function renderCartoonThumbnail(
  board: CartoonStoryboard,
  hookOverride?: string,
  shotIndex = 0,
): string {
  const w = 1080;
  const h = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const targetShot = board.shots[Math.max(0, Math.min(board.shots.length - 1, shotIndex))] || board.shots[0];
  renderCartoonFrame(ctx, w, h, board, targetShot.startSec + targetShot.durationSec * 0.45, {
    showCaptions: false,
  });

  // Teks hook 2–3 kata super terbaca di bagian atas tengah (sesuai Fase 6 Master Playbook v2)
  const hook = (hookOverride || board.hookText || 'TERNYATA!').trim().toUpperCase();
  if (hook) {
    ctx.save();
    ctx.font = '900 138px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 26;
    ctx.strokeStyle = '#140c1c';
    const lines = hook.split(/\s+/).length > 2
      ? [hook.split(/\s+/).slice(0, 2).join(' '), hook.split(/\s+/).slice(2, 4).join(' ')]
      : [hook];
    lines.forEach((ln, idx) => {
      const ly = 240 + idx * 148;
      ctx.strokeText(ln, w * 0.5, ly);
      const grad = ctx.createLinearGradient(0, ly - 60, 0, ly + 60);
      grad.addColorStop(0, '#fef08a');
      grad.addColorStop(1, '#f59e0b');
      ctx.fillStyle = grad;
      ctx.fillText(ln, w * 0.5, ly);
    });
    ctx.restore();
  }

  return canvas.toDataURL('image/png');
}
