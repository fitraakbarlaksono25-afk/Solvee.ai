import type { OpuscarFilmProject, OpuscarScene, OpuscarWordTiming } from '../types/opuscar';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(x: number): number {
  const t = clamp01(x);
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(x: number): number {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBack(x: number, s = 1.6): number {
  const t = clamp01(x);
  return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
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

function getActiveWordChunk(
  wordTimings: OpuscarWordTiming[],
  clampedSec: number,
  chunkSize: number,
): { words: OpuscarWordTiming[]; activeIdx: number; localActive: number } {
  if (!wordTimings.length) return { words: [], activeIdx: 0, localActive: 0 };
  let activeIdx = wordTimings.findIndex((w) => clampedSec >= w.startSec && clampedSec < w.endSec);
  if (activeIdx === -1) {
    activeIdx = clampedSec >= wordTimings[wordTimings.length - 1].endSec ? wordTimings.length - 1 : 0;
  }
  const winStart = Math.floor(activeIdx / chunkSize) * chunkSize;
  return {
    words: wordTimings.slice(winStart, winStart + chunkSize),
    activeIdx,
    localActive: activeIdx - winStart,
  };
}

function drawMouseCursor(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1, clicking = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * (clicking ? 0.88 : 1), scale * (clicking ? 0.88 : 1));
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 34);
  ctx.lineTo(9, 25);
  ctx.lineTo(17, 40);
  ctx.lineTo(23, 37);
  ctx.lineTo(15, 22);
  ctx.lineTo(27, 22);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

// ===========================================================================
// 1. REFERENCE VIDEO: KALENDER DIVIDEN DOLAR 12/12 (@sahamus40)
// ===========================================================================
function drawDividendGridBackdrop(ctx: CanvasRenderingContext2D, W: number, H: number, t: number) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#040a11');
  bg.addColorStop(0.55, '#051314');
  bg.addColorStop(1, '#051d1a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle emerald bottom glow matching @sahamus40
  const glow = ctx.createRadialGradient(W * 0.5, H * 0.92, 20, W * 0.5, H * 0.92, W * 0.85);
  glow.addColorStop(0, 'rgba(16, 185, 129, 0.24)');
  glow.addColorStop(0.55, 'rgba(16, 185, 129, 0.08)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Fine grid background
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
  ctx.lineWidth = 1.2;
  const step = 64;
  const ox = (t * 6) % step;
  for (let x = -step + ox; x < W + step; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
}

function drawSelectionBoxCaption(
  ctx: CanvasRenderingContext2D,
  wordTimings: OpuscarWordTiming[],
  clampedSec: number,
  W: number,
  y: number,
  darkBg = true,
) {
  const { words, localActive } = getActiveWordChunk(wordTimings, clampedSec, 3);
  if (!words.length) return;
  const fontSize = 58;
  ctx.save();
  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  const padX = 18;
  const gap = 22;
  const widths = words.map((w) => ctx.measureText(w.word).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
  let cx = W / 2 - totalW / 2;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  words.forEach((w, idx) => {
    const ww = widths[idx];
    const isAct = idx === localActive;
    if (isAct) {
      const bx = cx - padX;
      const by = y - fontSize * 0.68;
      const bw = ww + padX * 2;
      const bh = fontSize * 1.36;
      ctx.fillStyle = darkBg ? 'rgba(16, 185, 129, 0.14)' : 'rgba(16, 185, 129, 0.18)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3.2;
      ctx.strokeRect(bx, by, bw, bh);

      // 4 crisp designer anchor handles at corners
      const hs = 11;
      [
        [bx - hs / 2, by - hs / 2],
        [bx + bw - hs / 2, by - hs / 2],
        [bx - hs / 2, by + bh - hs / 2],
        [bx + bw - hs / 2, by + bh - hs / 2],
      ].forEach(([hx, hy]) => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(hx, hy, hs, hs);
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 2.4;
        ctx.strokeRect(hx, hy, hs, hs);
      });
    }
    ctx.fillStyle = darkBg ? (isAct ? '#ecfdf5' : 'rgba(241,245,249,0.78)') : isAct ? '#065f46' : '#0f172a';
    ctx.fillText(w.word, cx + ww / 2, y);
    cx += ww + gap;
  });
  ctx.restore();
}

function drawCompanyGlyph(ctx: CanvasRenderingContext2D, kind: 'mcd' | 'pg' | 'jpm' | 'ko' | 'o', x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  const s = r / 32;
  ctx.scale(s, s);
  if (kind === 'mcd') {
    // Stylized burger icon
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, -4, 22, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(-23, -4, 46, 5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-21, 1, 42, 4);
    ctx.fillStyle = '#78350f';
    rr(ctx, -23, 5, 46, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    rr(ctx, -22, 13, 44, 8, 4);
    ctx.fill();
  } else if (kind === 'pg') {
    // Consumer care bottle
    ctx.fillStyle = '#60a5fa';
    rr(ctx, -14, -14, 28, 38, 8);
    ctx.fill();
    ctx.fillStyle = '#93c5fd';
    rr(ctx, -7, -23, 14, 10, 3);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    rr(ctx, -9, -2, 18, 16, 4);
    ctx.fill();
  } else if (kind === 'jpm') {
    // Bank pillar icon
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.moveTo(-24, -10);
    ctx.lineTo(0, -25);
    ctx.lineTo(24, -10);
    ctx.closePath();
    ctx.fill();
    [-16, -5, 6, 16].forEach((px) => {
      ctx.fillRect(px - 3, -7, 6, 22);
    });
    ctx.fillRect(-24, 16, 48, 6);
  } else if (kind === 'ko') {
    // Red soda bottle icon
    ctx.fillStyle = '#dc2626';
    rr(ctx, -11, -12, 22, 36, 7);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    rr(ctx, -6, -24, 12, 14, 3);
    ctx.fill();
    ctx.fillStyle = '#fecaca';
    ctx.fillRect(-10, -1, 20, 8);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, 3);
    ctx.quadraticCurveTo(0, -1, 7, 3);
    ctx.stroke();
  } else {
    // Realty Income emerald building
    ctx.fillStyle = '#10b981';
    rr(ctx, -18, -22, 36, 46, 5);
    ctx.fill();
    ctx.fillStyle = '#a7f3d0';
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        ctx.fillRect(-12 + col * 9, -15 + row * 10, 5, 6);
      }
    }
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(-5, 14, 10, 10);
  }
  ctx.restore();
}

function renderDividendReferenceFrame(
  ctx: CanvasRenderingContext2D,
  project: OpuscarFilmProject,
  sceneIdx: number,
  localSec: number,
  localT: number,
  clampedSec: number,
  W: number,
  H: number,
) {
  const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
  const isEndWhite = sceneIdx === 4 && localT < 0.64;

  if (isEndWhite) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, W, H);
  } else {
    drawDividendGridBackdrop(ctx, W, H, clampedSec);
  }

  // Minimal watermark top-left matching reference (NO progress bar, NO chapter badge!)
  if (!isEndWhite) {
    ctx.save();
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(project.handle || '@sahamus40', 54, 72);
    ctx.restore();
  }

  // Signature Selection-Box Caption at top zone
  drawSelectionBoxCaption(ctx, project.wordTimings, clampedSec, W, isEndWhite ? 265 : 275, !isEndWhite);

  const cx = W / 2;

  if (sceneIdx === 0) {
    // SCENE 1: 5 SAHAM AMERIKA · GAJIAN DOLAR TIAP BULAN + 4×3 Month Grid + 5 icon dock
    const pop = easeOutBack(localSec / 0.45);
    ctx.save();
    ctx.translate(cx, 415);
    ctx.scale(0.9 + 0.1 * pop, 0.9 + 0.1 * pop);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 72px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#10b981';
    const w5 = ctx.measureText('5 ').width;
    const wRest = ctx.measureText('SAHAM AMERIKA').width;
    ctx.textAlign = 'left';
    ctx.fillText('5', -(w5 + wRest) / 2, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('SAHAM AMERIKA', -(w5 + wRest) / 2 + w5, 0);
    ctx.restore();

    // Tilted green banner pill
    const banT = easeOutBack((localSec - 0.35) / 0.4);
    if (banT > 0.02) {
      ctx.save();
      ctx.translate(cx, 520);
      ctx.rotate(-0.025);
      ctx.scale(banT, banT);
      rr(ctx, -430, -48, 860, 96, 18);
      ctx.fillStyle = '#10b981';
      ctx.fill();
      ctx.fillStyle = '#04110f';
      ctx.font = '900 50px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GAJIAN DOLAR TIAP BULAN', 0, 2);
      ctx.restore();
    }

    // 4×3 calendar month grid lighting up progressively
    const litMonths = Math.min(12, Math.floor(localT * 15));
    const tileW = 205;
    const tileH = 165;
    const gap = 22;
    const startX = cx - (tileW * 4 + gap * 3) / 2;
    const startY = 660;
    for (let i = 0; i < 12; i += 1) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const x = startX + col * (tileW + gap);
      const y = startY + row * (tileH + gap);
      const isLit = i < litMonths;
      const tileScale = isLit ? easeOutBack(clamp01(localT * 15 - i)) : 1;
      ctx.save();
      ctx.translate(x + tileW / 2, y + tileH / 2);
      ctx.scale(0.92 + 0.08 * tileScale, 0.92 + 0.08 * tileScale);
      rr(ctx, -tileW / 2, -tileH / 2, tileW, tileH, 18);
      ctx.fillStyle = isLit ? '#046c4e' : '#0b1824';
      ctx.fill();
      ctx.strokeStyle = isLit ? '#34d399' : '#1e3a4c';
      ctx.lineWidth = isLit ? 3.5 : 2;
      ctx.stroke();

      ctx.fillStyle = isLit ? '#ecfdf5' : '#64748b';
      ctx.font = '800 28px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(MONTHS[i], 0, -34);

      ctx.fillStyle = isLit ? '#34d399' : '#334155';
      ctx.font = '900 66px "Bricolage Grotesque", sans-serif';
      ctx.fillText('$', 0, 26);
      ctx.restore();
    }

    // Bottom icon dock (5 company tiles)
    const icons: Array<'mcd' | 'pg' | 'jpm' | 'ko' | 'o'> = ['mcd', 'pg', 'jpm', 'ko', 'o'];
    const boxSize = 152;
    const igap = 28;
    const dockX = cx - (boxSize * 5 + igap * 4) / 2;
    const dockY = 1320;
    icons.forEach((ic, idx) => {
      const iProg = easeOutBack(clamp01((localSec - 0.15 - idx * 0.12) / 0.35));
      ctx.save();
      ctx.translate(dockX + idx * (boxSize + igap) + boxSize / 2, dockY + boxSize / 2);
      ctx.scale(iProg, iProg);
      rr(ctx, -boxSize / 2, -boxSize / 2, boxSize, boxSize, 26);
      ctx.fillStyle = '#0c1c28';
      ctx.fill();
      ctx.strokeStyle = '#1e3a4c';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      drawCompanyGlyph(ctx, ic, 0, 0, 44);
      ctx.restore();
    });
  } else if (sceneIdx === 1) {
    // SCENE 2: Rotating 12-Month Dividend Ring Wheel (MCD -> PG -> JPM -> 12/12)
    const subPhase = localT < 0.28 ? 0 : localT < 0.56 ? 1 : localT < 0.8 ? 2 : 3;
    const wheelY = 825;
    const outerR = 395;
    const innerR = 265;
    const mcdMonths = new Set([2, 5, 8, 11]); // Mar Jun Sep Des
    const pgMonths = new Set([1, 4, 7, 10]); // Feb Mei Agu Nov
    const jpmMonths = new Set([0, 3, 6, 9]); // Jan Apr Jul Okt

    for (let m = 0; m < 12; m += 1) {
      const a0 = -Math.PI / 2 + (m * Math.PI * 2) / 12 + 0.032;
      const a1 = -Math.PI / 2 + ((m + 1) * Math.PI * 2) / 12 - 0.032;
      let fill = '#0f202c';
      let lit = false;
      if (mcdMonths.has(m) && subPhase >= 0) {
        const show = subPhase > 0 || localT / 0.28 > Array.from(mcdMonths).indexOf(m) * 0.22;
        if (show) {
          fill = '#dc2626';
          lit = true;
        }
      }
      if (pgMonths.has(m) && subPhase >= 1) {
        const show = subPhase > 1 || (localT - 0.28) / 0.28 > Array.from(pgMonths).indexOf(m) * 0.22;
        if (show) {
          fill = '#2563eb';
          lit = true;
        }
      }
      if (jpmMonths.has(m) && subPhase >= 2) {
        const show = subPhase > 2 || (localT - 0.56) / 0.24 > Array.from(jpmMonths).indexOf(m) * 0.22;
        if (show) {
          fill = '#10b981';
          lit = true;
        }
      }
      ctx.beginPath();
      ctx.arc(cx, wheelY, outerR, a0, a1);
      ctx.arc(cx, wheelY, innerR, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = '#040b11';
      ctx.lineWidth = 6;
      ctx.stroke();

      const midA = (a0 + a1) / 2;
      const lx = cx + Math.cos(midA) * ((outerR + innerR) / 2);
      const ly = wheelY + Math.sin(midA) * ((outerR + innerR) / 2);
      ctx.save();
      ctx.fillStyle = lit ? '#ffffff' : '#64748b';
      ctx.font = '900 32px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(MONTHS[m], lx, ly);
      ctx.restore();
    }

    // Orbiting dollar coin around wheel
    const coinAng = -Math.PI / 2 + clampedSec * 2.1;
    const dcx = cx + Math.cos(coinAng) * (outerR + 38);
    const dcy = wheelY + Math.sin(coinAng) * (outerR + 38);
    ctx.beginPath();
    ctx.arc(dcx, dcy, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#10b981';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', dcx, dcy + 1);

    // Center hero readout
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (subPhase === 0) {
      drawCompanyGlyph(ctx, 'mcd', cx, wheelY - 90, 56);
      ctx.fillStyle = '#ef4444';
      ctx.font = '900 94px "Bricolage Grotesque", sans-serif';
      ctx.fillText('MCD', cx, wheelY + 5);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("McDONALD'S", cx, wheelY + 62);
      rr(ctx, cx - 135, wheelY + 95, 270, 54, 14);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 28px "JetBrains Mono", monospace';
      ctx.fillText('$1,93 / lembar', cx, wheelY + 123);
    } else if (subPhase === 1) {
      drawCompanyGlyph(ctx, 'pg', cx, wheelY - 90, 56);
      ctx.fillStyle = '#3b82f6';
      ctx.font = '900 94px "Bricolage Grotesque", sans-serif';
      ctx.fillText('PG', cx, wheelY + 5);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('PROCTER & GAMBLE', cx, wheelY + 62);
      rr(ctx, cx - 135, wheelY + 95, 270, 54, 14);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 28px "JetBrains Mono", monospace';
      ctx.fillText('$1,09 / lembar', cx, wheelY + 123);
    } else if (subPhase === 2) {
      drawCompanyGlyph(ctx, 'jpm', cx, wheelY - 90, 56);
      ctx.fillStyle = '#10b981';
      ctx.font = '900 94px "Bricolage Grotesque", sans-serif';
      ctx.fillText('JPM', cx, wheelY + 5);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('JPMORGAN', cx, wheelY + 62);
      rr(ctx, cx - 135, wheelY + 95, 270, 54, 14);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 28px "JetBrains Mono", monospace';
      ctx.fillText('$1,65 / lembar', cx, wheelY + 123);
    } else {
      ctx.fillStyle = '#facc15';
      ctx.font = '900 116px "Bricolage Grotesque", sans-serif';
      ctx.fillText('12/12', cx, wheelY - 24);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 32px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('BULAN DAPAT DOLAR', cx, wheelY + 46);
      rr(ctx, cx - 140, wheelY + 78, 280, 54, 14);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('cuma 3 saham', cx, wheelY + 106);
    }

    // Bottom ticker schedule legend pills
    const pills = [
      { label: 'MCD  Mar·Jun·Sep·Des', bg: '#dc2626', show: subPhase >= 0 },
      { label: 'PG   Feb·Mei·Agu·Nov', bg: '#2563eb', show: subPhase >= 1 },
      { label: 'JPM  Jan·Apr·Jul·Okt', bg: '#059669', show: subPhase >= 2 },
    ];
    const pw = 310;
    const pxStart = cx - (pw * 3 + 22 * 2) / 2;
    pills.forEach((pl, idx) => {
      if (!pl.show) return;
      rr(ctx, pxStart + idx * (pw + 22), 1320, pw, 64, 32);
      ctx.fillStyle = pl.bg;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 23px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pl.label, pxStart + idx * (pw + 22) + pw / 2, 1353);
    });

    // Golden KALENDER PENUH banner on final beat
    if (subPhase === 3) {
      const bt = easeOutBack((localT - 0.8) / 0.14);
      ctx.save();
      ctx.translate(cx, 1475);
      ctx.rotate(-0.02);
      ctx.scale(bt, bt);
      rr(ctx, -310, -48, 620, 96, 18);
      ctx.fillStyle = '#facc15';
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 50px "Bricolage Grotesque", sans-serif';
      ctx.fillText('KALENDER PENUH', 0, 2);
      ctx.restore();
    }
  } else if (sceneIdx === 2) {
    // SCENE 3: Coca-Cola 64-year Streak rising red bar chart card
    const cardX = 82;
    const cardY = 470;
    const cardW = W - 164;
    const cardH = 910;
    ctx.save();
    ctx.shadowColor = 'rgba(239, 68, 68, 0.35)';
    ctx.shadowBlur = 45;
    rr(ctx, cardX, cardY, cardW, cardH, 36);
    ctx.fillStyle = '#0a1622';
    ctx.fill();
    ctx.restore();
    rr(ctx, cardX, cardY, cardW, cardH, 36);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 56px "Bricolage Grotesque", sans-serif';
    ctx.fillText('COCA-COLA', cardX + 58, cardY + 95);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 28px "JetBrains Mono", monospace';
    ctx.fillText('kode KO', cardX + 58, cardY + 148);
    drawCompanyGlyph(ctx, 'ko', cardX + cardW - 95, cardY + 115, 62);

    const years = Math.round(easeOutCubic(Math.min(1, localT * 1.45)) * 64);
    ctx.fillStyle = '#f87171';
    ctx.font = '900 138px "Bricolage Grotesque", sans-serif';
    ctx.fillText(`${years}`, cardX + 58, cardY + 300);
    const nw = ctx.measureText(`${years}`).width;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '800 54px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('tahun', cardX + 76 + nw, cardY + 324);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('naikin dividen berturut-turut', cardX + 58, cardY + 398);

    rr(ctx, cardX + 58, cardY + 440, 290, 58, 12);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.fillText('$0,53 / kuartal', cardX + 82, cardY + 470);

    // 64 rising red bars
    const barCount = 56;
    const barAreaX = cardX + 58;
    const barAreaW = cardW - 116;
    const barBaseY = cardY + cardH - 110;
    const barMaxH = 260;
    const barStep = barAreaW / barCount;
    const progressBars = easeOutCubic(Math.min(1, localT * 1.4));
    for (let i = 0; i < barCount; i += 1) {
      const f = i / (barCount - 1);
      const visible = clamp01(progressBars * barCount - i);
      const bh = (28 + Math.pow(f, 1.35) * barMaxH) * visible;
      if (bh < 2) continue;
      ctx.fillStyle = i > barCount - 8 ? '#ef4444' : '#dc2626';
      ctx.fillRect(barAreaX + i * barStep, barBaseY - bh, Math.max(4, barStep - 4), bh);
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 26px "JetBrains Mono", monospace';
    ctx.fillText('1963', barAreaX, barBaseY + 44);
    ctx.textAlign = 'right';
    ctx.fillText('2026', barAreaX + barAreaW, barBaseY + 44);
  } else if (sceneIdx === 3) {
    // SCENE 4: Split between Realty Income (O) monthly grid -> Yield Comparison Bars
    if (localT < 0.45) {
      const cardX = 82;
      const cardY = 470;
      const cardW = W - 164;
      const cardH = 910;
      ctx.save();
      ctx.shadowColor = 'rgba(16, 185, 129, 0.32)';
      ctx.shadowBlur = 45;
      rr(ctx, cardX, cardY, cardW, cardH, 36);
      ctx.fillStyle = '#091820';
      ctx.fill();
      ctx.restore();
      rr(ctx, cardX, cardY, cardW, cardH, 36);
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 54px "Bricolage Grotesque", sans-serif';
      ctx.fillText('REALTY INCOME', cardX + 56, cardY + 95);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 26px "JetBrains Mono", monospace';
      ctx.fillText('kode O · pemilik ribuan gedung', cardX + 56, cardY + 148);
      drawCompanyGlyph(ctx, 'o', cardX + cardW - 95, cardY + 115, 62);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#10b981';
      ctx.font = '900 72px "Bricolage Grotesque", sans-serif';
      ctx.fillText('TIAP BULAN', cx, cardY + 260);

      const lit = Math.min(12, Math.floor((localT / 0.42) * 14));
      const tw = 172;
      const th = 142;
      const gap = 20;
      const gx = cx - (tw * 4 + gap * 3) / 2;
      const gy = cardY + 340;
      for (let i = 0; i < 12; i += 1) {
        const col = i % 4;
        const row = Math.floor(i / 4);
        const on = i < lit;
        rr(ctx, gx + col * (tw + gap), gy + row * (th + gap), tw, th, 16);
        ctx.fillStyle = on ? '#064e3b' : '#0f1f2e';
        ctx.fill();
        ctx.strokeStyle = on ? '#34d399' : '#1e3a4c';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = on ? '#d1fae5' : '#64748b';
        ctx.font = '800 24px "JetBrains Mono", monospace';
        ctx.fillText(MONTHS[i], gx + col * (tw + gap) + tw / 2, gy + row * (th + gap) + 38);
        if (on) {
          ctx.beginPath();
          ctx.arc(gx + col * (tw + gap) + tw / 2, gy + row * (th + gap) + 92, 26, 0, Math.PI * 2);
          ctx.fillStyle = '#10b981';
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 28px "Plus Jakarta Sans", sans-serif';
          ctx.fillText('$', gx + col * (tw + gap) + tw / 2, gy + row * (th + gap) + 93);
        }
      }
      rr(ctx, cardX + cardW - 320, cardY + cardH - 96, 265, 56, 12);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 26px "JetBrains Mono", monospace';
      ctx.fillText('$0,274 / bulan', cardX + cardW - 187, cardY + cardH - 67);
    } else {
      // Yield reality bar comparison
      const subP = clamp01((localT - 0.45) / 0.3);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 72px "Bricolage Grotesque", sans-serif';
      ctx.fillText('YIELD-NYA KECIL', cx, 495);

      const rows = [
        { code: 'MCD', name: "McDonald's", val: 2.8, txt: '2,8%', col: '#f87171', badge: '#7f1d1d' },
        { code: 'PG', name: 'Procter & Gamble', val: 2.5, txt: '2,5%', col: '#60a5fa', badge: '#1e3a8a' },
        { code: 'JPM', name: 'JPMorgan', val: 2.2, txt: '2,2%', col: '#34d399', badge: '#064e3b' },
        { code: 'KO', name: 'Coca-Cola', val: 2.3, txt: '2,3%', col: '#fb7185', badge: '#7f1d1d' },
        { code: 'O', name: 'Realty Income', val: 5.6, txt: '5,6%', col: '#34d399', badge: '#065f46' },
      ];
      rows.forEach((r, idx) => {
        const y = 635 + idx * 126;
        const barProg = easeOutCubic(clamp01(subP * 1.4 - idx * 0.14));
        rr(ctx, 84, y - 48, W - 168, 96, 18);
        ctx.fillStyle = '#0c1a27';
        ctx.fill();
        ctx.strokeStyle = '#1e3a4c';
        ctx.lineWidth = 2;
        ctx.stroke();

        rr(ctx, 108, y - 28, 96, 56, 12);
        ctx.fillStyle = r.badge;
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.font = '900 28px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(r.code, 156, y + 1);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(r.name, 228, y + 1);

        const maxBarW = 340;
        const bw = (r.val / 6.0) * maxBarW * barProg;
        rr(ctx, 515, y - 14, Math.max(12, bw), 28, 14);
        ctx.fillStyle = r.col;
        ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.font = '900 34px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(r.txt, W - 116, y + 1);
      });

      const bt = easeOutBack(clamp01((localT - 0.72) / 0.18));
      if (bt > 0.02) {
        ctx.save();
        ctx.translate(cx, 1345);
        ctx.rotate(-0.02);
        ctx.scale(bt, bt);
        rr(ctx, -400, -48, 800, 96, 18);
        ctx.fillStyle = '#10b981';
        ctx.fill();
        ctx.fillStyle = '#04110f';
        ctx.font = '900 46px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('KONSISTEN > CEPAT KAYA', 0, 2);
        ctx.restore();
      }
    }
  } else {
    // SCENE 5: White poll card -> Dark perspective Follow button clicked by cursor
    if (isEndWhite) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 66px "Bricolage Grotesque", sans-serif';
      ctx.fillStyle = '#0f172a';
      ctx.fillText('Kamu pilih', cx - 180, 480);
      ctx.fillStyle = '#10b981';
      ctx.fillText('yang mana?', cx + 175, 480);

      const stocks: Array<{ code: string; bg: string; g: 'mcd' | 'pg' | 'jpm' | 'ko' | 'o' }> = [
        { code: 'MCD', bg: '#dc2626', g: 'mcd' },
        { code: 'PG', bg: '#2563eb', g: 'pg' },
        { code: 'JPM', bg: '#059669', g: 'jpm' },
        { code: 'KO', bg: '#b91c1c', g: 'ko' },
        { code: 'O', bg: '#047857', g: 'o' },
      ];
      const sw = 166;
      const sh = 240;
      const gap = 22;
      const sx = cx - (sw * 5 + gap * 4) / 2;
      stocks.forEach((st, i) => {
        const pop = easeOutBack(clamp01(localSec * 2.2 - i * 0.14));
        ctx.save();
        ctx.translate(sx + i * (sw + gap) + sw / 2, 745);
        ctx.scale(pop, pop);
        rr(ctx, -sw / 2, -sh / 2, sw, sh, 28);
        ctx.fillStyle = st.bg;
        ctx.fill();
        drawCompanyGlyph(ctx, st.g, 0, -28, 46);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 34px "JetBrains Mono", monospace';
        ctx.fillText(st.code, 0, 68);
        ctx.restore();
      });

      // Comment input bar with animated typing
      rr(ctx, 108, 960, W - 216, 118, 59);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(174, 1019, 34, 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 22px "JetBrains Mono", monospace';
      ctx.fillText('US', 174, 1020);

      const typedFull = 'MCD | PG | JPM';
      const typed = typedFull.slice(0, Math.floor((localT / 0.6) * typedFull.length));
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 36px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(typed + (Math.floor(clampedSec * 3) % 2 === 0 ? '|' : ''), 234, 1020);

      ctx.beginPath();
      ctx.arc(W - 172, 1019, 34, 0, Math.PI * 2);
      ctx.fillStyle = '#10b981';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 32px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('➤', W - 170, 1020);
    } else {
      // Dark perspective grid + Follow -> Following cursor click
      const ep = clamp01((localT - 0.64) / 0.36);
      const clicked = ep > 0.52;
      // Perspective floor grid
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
      ctx.lineWidth = 2;
      for (let i = -8; i <= 8; i += 1) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 75, 1140);
        ctx.lineTo(cx + i * 240, H);
        ctx.stroke();
      }
      for (let y = 1140; y < H; y += 78) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 38px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Follow buat ide saham dolar berikutnya', cx, 610);

      rr(ctx, cx - 290, 680, 580, 150, 28);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 62px "Bricolage Grotesque", sans-serif';
      ctx.fillText(project.handle || '@sahamus40', cx, 756);

      rr(ctx, cx - 170, 915, 340, 98, 49);
      ctx.fillStyle = clicked ? '#065f46' : '#10b981';
      ctx.fill();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = clicked ? 3 : 0;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 40px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(clicked ? 'Following' : 'Follow', cx, 965);

      const curX = cx + 220 - easeOutCubic(clamp01(ep * 2)) * 185;
      const curY = 1160 - easeOutCubic(clamp01(ep * 2)) * 175;
      drawMouseCursor(ctx, curX, curY, 1.5, ep > 0.45 && ep < 0.62);

      ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
      ctx.font = '500 22px "DM Sans", sans-serif';
      ctx.fillText('Edukasi pasar, bukan ajakan beli atau jual.', cx, H - 110);
    }
  }
}

// ===========================================================================
// 2. REFERENCE VIDEO: DAPUR BROKER EMERALD (Realistis FX)
// ===========================================================================
function drawBrokerHostCharacter(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, t: number, isSpeaking: boolean, isAlert: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const bob = Math.sin(t * 2.8) * 5;
  ctx.translate(0, bob);

  // Soft stage rim shadow behind host
  const aura = ctx.createRadialGradient(0, -10, 12, 0, -10, 175);
  aura.addColorStop(0, isAlert ? 'rgba(239,68,68,0.22)' : 'rgba(16,185,129,0.28)');
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -10, 175, 0, Math.PI * 2);
  ctx.fill();

  // Torso (dark emerald jacket/shirt)
  rr(ctx, -64, 10, 128, 172, 42);
  ctx.fillStyle = '#064e3b';
  ctx.fill();
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Collar highlight
  ctx.fillStyle = '#a7f3d0';
  ctx.beginPath();
  ctx.moveTo(-22, 12);
  ctx.lineTo(0, 48);
  ctx.lineTo(22, 12);
  ctx.closePath();
  ctx.fill();

  // Animated pointing right arm gesturing toward explainer card
  const armWave = Math.sin(t * 3.5) * 0.08;
  ctx.save();
  ctx.translate(54, 46);
  ctx.rotate(-0.32 + armWave);
  rr(ctx, 0, -16, 122, 32, 16);
  ctx.fillStyle = '#065f46';
  ctx.fill();
  // Hand + pointing finger
  ctx.fillStyle = '#f1c29b';
  ctx.beginPath();
  ctx.arc(124, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  rr(ctx, 130, -8, 28, 12, 6);
  ctx.fill();
  ctx.restore();

  // Head
  ctx.fillStyle = '#f1c29b';
  ctx.beginPath();
  ctx.arc(0, -48, 56, 0, Math.PI * 2);
  ctx.fill();

  // Modern peci / cap matching reference host
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(-58, -68);
  ctx.quadraticCurveTo(0, -132, 58, -68);
  ctx.lineTo(54, -56);
  ctx.quadraticCurveTo(0, -76, -54, -56);
  ctx.closePath();
  ctx.fill();

  // Eyes (periodic blink)
  const blink = Math.sin(t * 1.9) > 0.96;
  ctx.fillStyle = '#0f172a';
  if (blink) {
    ctx.fillRect(-26, -50, 16, 4);
    ctx.fillRect(10, -50, 16, 4);
  } else {
    ctx.beginPath();
    ctx.arc(-18, -48, 6.5, 0, Math.PI * 2);
    ctx.arc(18, -48, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Speaking mouth animation
  const mouthOpen = isSpeaking ? 4 + Math.abs(Math.sin(t * 16)) * 10 : 3;
  ctx.fillStyle = '#7f1d1d';
  ctx.beginPath();
  ctx.ellipse(0, -20, 15, mouthOpen, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawBrokerCapsuleSubtitle(
  ctx: CanvasRenderingContext2D,
  wordTimings: OpuscarWordTiming[],
  clampedSec: number,
  W: number,
  y: number,
  isAlert: boolean,
) {
  const { words, localActive } = getActiveWordChunk(wordTimings, clampedSec, 4);
  if (!words.length) return;
  ctx.save();
  ctx.font = '800 38px "Plus Jakarta Sans", sans-serif';
  const gap = 16;
  const widths = words.map((w) => ctx.measureText(w.word).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
  const pillW = totalW + 76;
  const pillH = 88;
  rr(ctx, W / 2 - pillW / 2, y - pillH / 2, pillW, pillH, 24);
  ctx.fillStyle = isAlert ? 'rgba(30, 8, 10, 0.92)' : 'rgba(3, 24, 17, 0.92)';
  ctx.fill();
  ctx.strokeStyle = isAlert ? 'rgba(239,68,68,0.65)' : 'rgba(52,211,153,0.65)';
  ctx.lineWidth = 3;
  ctx.stroke();

  let cx = W / 2 - totalW / 2;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  words.forEach((w, idx) => {
    ctx.fillStyle = idx === localActive ? (isAlert ? '#fca5a5' : '#34d399') : '#f8fafc';
    ctx.fillText(w.word, cx, y + 1);
    cx += widths[idx] + gap;
  });
  ctx.restore();
}

function renderBrokerReferenceFrame(
  ctx: CanvasRenderingContext2D,
  project: OpuscarFilmProject,
  sceneIdx: number,
  localSec: number,
  localT: number,
  clampedSec: number,
  W: number,
  H: number,
) {
  const isAlert = sceneIdx === 2;
  const bg = ctx.createLinearGradient(0, 0, W, H);
  if (isAlert) {
    bg.addColorStop(0, '#140507');
    bg.addColorStop(0.55, '#2a080c');
    bg.addColorStop(1, '#0d0304');
  } else {
    bg.addColorStop(0, '#04271a');
    bg.addColorStop(0.55, '#07402c');
    bg.addColorStop(1, '#031c13');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle floor horizon glow line (signature Realistis FX stage!)
  const horizonY = 1045;
  ctx.fillStyle = isAlert ? 'rgba(239,68,68,0.08)' : 'rgba(16,185,129,0.08)';
  ctx.fillRect(0, horizonY, W, H - horizonY);
  // Perspective floor lines
  ctx.strokeStyle = isAlert ? 'rgba(239,68,68,0.16)' : 'rgba(52,211,153,0.14)';
  ctx.lineWidth = 1.6;
  for (let i = -6; i <= 6; i += 1) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + i * 110, horizonY);
    ctx.lineTo(W / 2 + i * 280, H);
    ctx.stroke();
  }
  ctx.strokeStyle = isAlert ? '#ef4444' : '#34d399';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(W, horizonY);
  ctx.stroke();

  // Brand + bold broadcast title at top center (NO progress bar, NO chapter badge!)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillStyle = isAlert ? '#fca5a5' : '#6ee7b7';
  const eyebrowMap = [
    'EDUKASI TRADING',
    'EDUKASI DASAR',
    'TIPE #1 · KONTRA LANGSUNG',
    'TIPE #2 · DUA JALUR',
    'REALITA BISNIS',
  ];
  ctx.fillText(`— ${eyebrowMap[sceneIdx] || 'DAPUR BROKER'} —`, W / 2, 162);

  const titleMap = [
    'ORDER LU KE MANA?',
    '2 JENIS DAPUR BROKER',
    'FULL MARKET MAKER',
    'BROKER HYBRID',
    'BROKER ITU BISNIS',
  ];
  ctx.font = '900 66px "Bricolage Grotesque", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(titleMap[sceneIdx] || 'DAPUR BROKER', W / 2, 232);

  // Central glass explainer card
  const cardX = 86;
  const cardY = 330;
  const cardW = W - 172;
  const cardH = 440;
  const cardPop = easeOutBack(localSec / 0.42);
  ctx.save();
  ctx.translate(W / 2, cardY + cardH / 2);
  ctx.scale(0.94 + 0.06 * cardPop, 0.94 + 0.06 * cardPop);
  ctx.translate(-W / 2, -(cardY + cardH / 2));

  rr(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fillStyle = isAlert ? 'rgba(28, 7, 10, 0.85)' : 'rgba(5, 34, 24, 0.86)';
  ctx.fill();
  ctx.strokeStyle = isAlert ? 'rgba(239,68,68,0.65)' : 'rgba(52,211,153,0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  if (sceneIdx === 0) {
    // Phone EURUSD BUY/SELL -> red hazard barrier -> PASAR DUNIA globe
    rr(ctx, cardX + 52, cardY + 58, 196, 320, 28);
    ctx.fillStyle = '#071410';
    ctx.fill();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#a7f3d0';
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.fillText('EURUSD', cardX + 150, cardY + 114);
    rr(ctx, cardX + 74, cardY + 150, 152, 72, 16);
    ctx.fillStyle = '#10b981';
    ctx.fill();
    rr(ctx, cardX + 74, cardY + 242, 152, 72, 16);
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('BUY', cardX + 150, cardY + 187);
    ctx.fillText('SELL', cardX + 150, cardY + 279);
    // Animated cursor clicking BUY
    drawMouseCursor(ctx, cardX + 170, cardY + 198, 1.0, Math.sin(clampedSec * 5) > 0.3);

    // Dashed flow line
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 5;
    ctx.setLineDash([12, 10]);
    ctx.lineDashOffset = -clampedSec * 45;
    ctx.beginPath();
    ctx.moveTo(cardX + 258, cardY + 215);
    ctx.lineTo(cardX + 610, cardY + 215);
    ctx.stroke();
    ctx.setLineDash([]);

    // Striped red barrier slamming down in center
    const barDrop = easeOutBack(clamp01((localSec - 0.55) / 0.38));
    if (barDrop > 0.02) {
      const bx = cardX + 412;
      ctx.save();
      ctx.beginPath();
      rr(ctx, bx - 18, cardY + 34, 36, 372 * barDrop, 12);
      ctx.clip();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(bx - 20, cardY + 30, 40, 380);
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 14;
      for (let sy = cardY; sy < cardY + 420; sy += 46) {
        ctx.beginPath();
        ctx.moveTo(bx - 30, sy);
        ctx.lineTo(bx + 30, sy + 28);
        ctx.stroke();
      }
      ctx.restore();

      // ? node in middle
      ctx.beginPath();
      ctx.arc(bx, cardY + 215, 38, 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.font = '900 42px "JetBrains Mono", monospace';
      ctx.fillText('?', bx, cardY + 217);
    }

    // PASAR DUNIA globe right
    const gx = cardX + 748;
    const gy = cardY + 185;
    ctx.strokeStyle = '#a7f3d0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(gx, gy, 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(gx, gy, 72, 26, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(gx, gy, 28, 72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 32px "Bricolage Grotesque", sans-serif';
    ctx.fillText('PASAR DUNIA', gx, gy + 114);
  } else if (sceneIdx === 1) {
    // 2 Side-by-side comparison cards: Full Market Maker vs Broker Hybrid
    rr(ctx, cardX + 42, cardY + 52, 392, 336, 24);
    ctx.fillStyle = 'rgba(239,68,68,0.14)';
    ctx.fill();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#fca5a5';
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.fillText('TIPE 01', cardX + 238, cardY + 104);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px "Bricolage Grotesque", sans-serif';
    ctx.fillText('FULL MARKET', cardX + 238, cardY + 190);
    ctx.fillText('MAKER', cardX + 238, cardY + 240);
    ctx.fillStyle = '#fecaca';
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.fillText('FULL B-BOOK', cardX + 238, cardY + 312);

    rr(ctx, cardX + 474, cardY + 52, 392, 336, 24);
    ctx.fillStyle = 'rgba(16,185,129,0.18)';
    ctx.fill();
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#6ee7b7';
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.fillText('TIPE 02', cardX + 670, cardY + 104);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px "Bricolage Grotesque", sans-serif';
    ctx.fillText('BROKER', cardX + 670, cardY + 190);
    ctx.fillText('HYBRID', cardX + 670, cardY + 240);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.fillText('A + B BOOK', cardX + 670, cardY + 312);
  } else if (sceneIdx === 2) {
    // Full B-Book Conflict: TRADER vs BROKER
    ctx.fillStyle = '#f87171';
    ctx.font = '800 28px "JetBrains Mono", monospace';
    ctx.fillText('B-BOOK  ·  KOTAK TERTUTUP', W / 2, cardY + 62);

    // Trader circle
    ctx.beginPath();
    ctx.arc(cardX + 205, cardY + 170, 56, 0, Math.PI * 2);
    ctx.fillStyle = '#064e3b';
    ctx.fill();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('TRADER', cardX + 205, cardY + 252);

    // VS badge
    ctx.beginPath();
    ctx.arc(W / 2, cardY + 170, 38, 0, Math.PI * 2);
    ctx.fillStyle = '#1f2937';
    ctx.fill();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 28px "Bricolage Grotesque", sans-serif';
    ctx.fillText('VS', W / 2, cardY + 172);

    // Broker circle
    ctx.beginPath();
    ctx.arc(cardX + cardW - 205, cardY + 170, 56, 0, Math.PI * 2);
    ctx.fillStyle = '#450a0a';
    ctx.fill();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('BROKER', cardX + cardW - 205, cardY + 252);

    // Conflict bars
    rr(ctx, cardX + 58, cardY + 292, cardW - 116, 54, 14);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 26px "JetBrains Mono", monospace';
    ctx.fillText('TRADER LOSS  =  BROKER UNTUNG  →', W / 2, cardY + 320);

    rr(ctx, cardX + 58, cardY + 360, cardW - 116, 50, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.fillStyle = '#fecaca';
    ctx.font = '800 24px "JetBrains Mono", monospace';
    ctx.fillText('←  TRADER PROFIT  =  BROKER BAYAR', W / 2, cardY + 386);
  } else if (sceneIdx === 3) {
    // Hybrid Router Diagram: Left Broker -> Top A-Book (green) / Bottom B-Book (gray)
    rr(ctx, cardX + 46, cardY + 124, 210, 192, 24);
    ctx.fillStyle = '#064e3b';
    ctx.fill();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 32px "Bricolage Grotesque", sans-serif';
    ctx.fillText('BROKER', cardX + 151, cardY + 195);
    ctx.fillStyle = '#6ee7b7';
    ctx.font = '800 28px "JetBrains Mono", monospace';
    ctx.fillText('HYBRID', cardX + 151, cardY + 242);

    // Animated split paths
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 5;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -clampedSec * 40;
    ctx.beginPath();
    ctx.moveTo(cardX + 256, cardY + 185);
    ctx.bezierCurveTo(cardX + 335, cardY + 185, cardX + 315, cardY + 115, cardX + 400, cardY + 115);
    ctx.stroke();
    ctx.strokeStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(cardX + 256, cardY + 250);
    ctx.bezierCurveTo(cardX + 335, cardY + 250, cardX + 315, cardY + 320, cardX + 400, cardY + 320);
    ctx.stroke();
    ctx.setLineDash([]);

    // A-Book card
    rr(ctx, cardX + 400, cardY + 42, 466, 152, 22);
    ctx.fillStyle = 'rgba(16,185,129,0.22)';
    ctx.fill();
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#6ee7b7';
    ctx.font = '900 34px "JetBrains Mono", monospace';
    ctx.fillText('A-BOOK', cardX + 436, cardY + 90);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Pasar Luar (Bank / LP)', cardX + 436, cardY + 132);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = '600 22px "DM Sans", sans-serif';
    ctx.fillText('Spread & Komisi Transparan', cardX + 436, cardY + 168);

    // B-Book card
    rr(ctx, cardX + 400, cardY + 240, 466, 152, 22);
    ctx.fillStyle = 'rgba(148,163,184,0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.45)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '900 34px "JetBrains Mono", monospace';
    ctx.fillText('B-BOOK', cardX + 436, cardY + 288);
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Diputar Internal', cardX + 436, cardY + 330);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 22px "DM Sans", sans-serif';
    ctx.fillText('Trader Asal-asalan', cardX + 436, cardY + 366);
  } else {
    // 3 Syarat Wajib checking off 0/3 -> 3/3 (authentic from reference video!)
    const checkedCount = localT > 0.72 ? 3 : localT > 0.48 ? 2 : localT > 0.24 ? 1 : 0;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 32px "Bricolage Grotesque", sans-serif';
    ctx.fillText('3 SYARAT WAJIB', cardX + 52, cardY + 62);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#34d399';
    ctx.font = '800 28px "JetBrains Mono", monospace';
    ctx.fillText(`${checkedCount} / 3${checkedCount === 3 ? ' · AMAN' : ''}`, cardX + cardW - 52, cardY + 62);

    const items = ['1. Regulasi Jelas', '2. Eksekusi Jujur', '3. Withdraw Lancar'];
    items.forEach((label, idx) => {
      const done = idx < checkedCount;
      const ry = cardY + 118 + idx * 102;
      rr(ctx, cardX + 48, ry, cardW - 96, 82, 18);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = done ? '#10b981' : '#cbd5e1';
      ctx.lineWidth = done ? 4 : 2;
      ctx.stroke();

      rr(ctx, cardX + 74, ry + 18, 46, 46, 12);
      ctx.fillStyle = done ? '#10b981' : '#e2e8f0';
      ctx.fill();
      if (done) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(cardX + 86, ry + 41);
        ctx.lineTo(cardX + 95, ry + 51);
        ctx.lineTo(cardX + 110, ry + 32);
        ctx.stroke();
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(label, cardX + 144, ry + 42);
    });
  }
  ctx.restore();

  // Persistent Callout Pill right next to host pointing hand
  const calloutTexts = [
    'STOP · ORDER TERTAHAN!',
    'BIAR NGGAK POLOS DI MARKET',
    'KONFLIK KEPENTINGAN',
    'PROFIT KONSISTEN → A-BOOK',
    'CEK DULU SEBELUM DEPOSIT',
  ];
  rr(ctx, 360, 815, 620, 74, 18);
  ctx.fillStyle = isAlert ? '#450a0a' : '#052e16';
  ctx.fill();
  ctx.strokeStyle = isAlert ? '#ef4444' : '#34d399';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isAlert ? '#fecaca' : '#6ee7b7';
  ctx.font = '900 30px "JetBrains Mono", monospace';
  ctx.fillText(calloutTexts[sceneIdx] || 'PAHAMI SISTEMNYA', 670, 853);

  // Vector Host Character on left stage
  drawBrokerHostCharacter(ctx, 215, 920, 1.32, clampedSec, localSec > 0.1, isAlert);

  // Signature Dark Emerald Capsule Karaoke Subtitle
  drawBrokerCapsuleSubtitle(ctx, project.wordTimings, clampedSec, W, 1185, isAlert);
}

// ===========================================================================
// 3. REFERENCE VIDEO: 10 ORANG IMPULSIF VS 1 STRATEGIS DI PULAU KOSONG
// ===========================================================================
function drawIslandCartoonChar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  shirtColor: string,
  hairColor: string,
  t: number,
  phase: number,
  opts?: { shocked?: boolean; shivering?: boolean; happy?: boolean; oliveVest?: boolean },
) {
  ctx.save();
  const shiver = opts?.shivering ? Math.sin(t * 42 + phase) * 3.5 : 0;
  const bounce = opts?.shivering ? 0 : Math.abs(Math.sin(t * 3.6 + phase)) * 4;
  ctx.translate(x + shiver, y - bounce);
  ctx.scale(scale, scale);

  // Ground shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 44, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Thin cartoon stick legs
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-7, 18);
  ctx.lineTo(-9, 41);
  ctx.moveTo(7, 18);
  ctx.lineTo(9, 41);
  ctx.stroke();

  // Boots
  ctx.fillStyle = opts?.oliveVest ? '#78350f' : '#dc2626';
  ctx.fillRect(-14, 38, 10, 7);
  ctx.fillRect(4, 38, 10, 7);

  // Capsule body
  rr(ctx, -18, -18, 36, 40, 12);
  ctx.fillStyle = opts?.oliveVest ? '#4d7c0f' : shirtColor;
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.stroke();

  if (opts?.oliveVest) {
    // Strategist jacket detail + belt
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(-4, -16, 8, 28);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-18, 10, 36, 6);
  }

  // Arms
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  if (opts?.shivering) {
    ctx.moveTo(-18, -6);
    ctx.lineTo(-4, 6);
    ctx.moveTo(18, -6);
    ctx.lineTo(4, 6);
  } else {
    ctx.moveTo(-18, -6);
    ctx.lineTo(-28, 10 + Math.sin(t * 5 + phase) * 5);
    ctx.moveTo(18, -6);
    ctx.lineTo(28, 10 - Math.sin(t * 5 + phase) * 5);
  }
  ctx.stroke();

  // Head
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.arc(0, -34, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Hair cap
  ctx.fillStyle = hairColor;
  ctx.beginPath();
  ctx.arc(0, -39, 21, Math.PI, 0);
  ctx.closePath();
  ctx.fill();

  // Expressive eyes
  ctx.fillStyle = '#0f172a';
  const eyeR = opts?.shocked ? 4 : 3;
  ctx.beginPath();
  ctx.arc(-7, -33, eyeR, 0, Math.PI * 2);
  ctx.arc(7, -33, eyeR, 0, Math.PI * 2);
  ctx.fill();

  // Mouth
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  if (opts?.shocked) {
    ctx.ellipse(0, -22, 5, 6, 0, 0, Math.PI * 2);
  } else if (opts?.shivering) {
    ctx.moveTo(-8, -22);
    ctx.lineTo(-3, -25);
    ctx.lineTo(3, -21);
    ctx.lineTo(8, -24);
  } else {
    ctx.arc(0, -26, 7, 0.2, Math.PI - 0.2);
  }
  ctx.stroke();
  ctx.restore();
}

function drawPalmTree(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, lean: number, t: number) {
  ctx.save();
  ctx.translate(x, y);
  const topX = lean + Math.sin(t * 1.8 + x) * 6;
  const topY = -h;
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 20;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(lean * 0.35, -h * 0.55, topX, topY);
  ctx.stroke();
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Fronds
  [-1.1, -0.5, 0.2, 0.9, 1.5].forEach((ang, i) => {
    ctx.save();
    ctx.translate(topX, topY);
    ctx.rotate(ang + Math.sin(t * 2.2 + i) * 0.08);
    ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#22c55e';
    ctx.beginPath();
    ctx.ellipse(38, 0, 48, 13, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  ctx.restore();
}

function drawIslandSpeechTag(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, bg: string) {
  ctx.save();
  ctx.font = '900 32px "Bricolage Grotesque", sans-serif';
  const tw = ctx.measureText(text).width + 48;
  const th = 62;
  rr(ctx, x - tw / 2, y - th / 2, tw, th, 16);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.stroke();
  // Little pointer triangle
  ctx.beginPath();
  ctx.moveTo(x - 14, y + th / 2 - 2);
  ctx.lineTo(x + 14, y + th / 2 - 2);
  ctx.lineTo(x, y + th / 2 + 18);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
  ctx.restore();
}

function drawIslandBoldSubtitle(ctx: CanvasRenderingContext2D, wordTimings: OpuscarWordTiming[], clampedSec: number, W: number, y: number) {
  const { words } = getActiveWordChunk(wordTimings, clampedSec, 3);
  if (!words.length) return;
  const line = words.map((w) => w.word).join(' ');
  ctx.save();
  ctx.font = '900 62px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 18;
  ctx.strokeText(line, W / 2, y);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(line, W / 2, y);
  ctx.restore();
}

function renderIslandReferenceFrame(
  ctx: CanvasRenderingContext2D,
  project: OpuscarFilmProject,
  sceneIdx: number,
  localSec: number,
  localT: number,
  clampedSec: number,
  W: number,
  H: number,
) {
  const isStorm = sceneIdx === 4;
  const isSunrise = sceneIdx === 5;
  const cx = W / 2;

  // Sky + Ocean full-bleed background matching tropical reference video
  const skyGrad = ctx.createLinearGradient(0, 0, 0, H * 0.56);
  if (isStorm) {
    skyGrad.addColorStop(0, '#0f172a');
    skyGrad.addColorStop(1, '#1e3a5f');
  } else if (isSunrise) {
    skyGrad.addColorStop(0, '#fb923c');
    skyGrad.addColorStop(0.6, '#fde68a');
    skyGrad.addColorStop(1, '#38bdf8');
  } else {
    skyGrad.addColorStop(0, '#0284c7');
    skyGrad.addColorStop(0.6, '#38bdf8');
    skyGrad.addColorStop(1, '#bae6fd');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);

  // Fluffy clouds (hidden during storm)
  if (!isStorm) {
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    [
      [210, 290, 95],
      [810, 250, 110],
      [510, 390, 75],
    ].forEach(([bx, by, r], i) => {
      const mx = bx + Math.sin(clampedSec * 0.4 + i) * 35;
      ctx.beginPath();
      ctx.arc(mx, by, r, 0, Math.PI * 2);
      ctx.arc(mx + r * 0.7, by + 10, r * 0.72, 0, Math.PI * 2);
      ctx.arc(mx - r * 0.65, by + 15, r * 0.65, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Deep vibrant ocean below
  const oceanGrad = ctx.createLinearGradient(0, H * 0.42, 0, H);
  if (isStorm) {
    oceanGrad.addColorStop(0, '#0f304d');
    oceanGrad.addColorStop(1, '#081826');
  } else {
    oceanGrad.addColorStop(0, '#0284c7');
    oceanGrad.addColorStop(0.45, '#0369a1');
    oceanGrad.addColorStop(1, '#0c4a6e');
  }
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, H * 0.42, W, H * 0.58);

  // Shimmering ocean wave streaks
  ctx.strokeStyle = isStorm ? 'rgba(148,163,184,0.2)' : 'rgba(186,230,253,0.42)';
  ctx.lineWidth = 5;
  for (let i = 0; i < 12; i += 1) {
    const wy = H * 0.46 + i * 74;
    const wx = ((i * 197 + clampedSec * 48) % (W + 240)) - 120;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + 70, wy - 12, wx + 140, wy);
    ctx.stroke();
  }

  const crowdColors = ['#ef4444', '#f97316', '#3b82f6', '#8b5cf6', '#eab308', '#ec4899'];
  const hairColors = ['#1e293b', '#451a03', '#facc15', '#7c2d12'];

  if (sceneIdx === 0 || sceneIdx === 1 || sceneIdx === 5) {
    // AERIAL DUAL-ISLAND SPLIT SHOT (exact composition from uploaded reference!)
    const camZoom = 1 + easeInOutCubic(localT) * 0.08;
    ctx.save();
    ctx.translate(cx, H * 0.5);
    ctx.scale(camZoom, camZoom);
    ctx.translate(-cx, -H * 0.5);

    // Back island (1 Orang Pintar)
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(665, 675, 290, 125, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(665, 660, 225, 86, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawPalmTree(ctx, 790, 645, 165, 28, clampedSec);
    drawPalmTree(ctx, 520, 650, 130, -24, clampedSec);
    drawIslandCartoonChar(ctx, 660, 625, 1.35, '#4d7c0f', '#1c1917', clampedSec, 0, { oliveVest: true });

    // Front island (10 Orang Impulsif)
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.ellipse(425, 1085, 425, 185, 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(425, 1065, 345, 132, 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawPalmTree(ctx, 185, 1055, 220, -32, clampedSec);
    drawPalmTree(ctx, 690, 1045, 190, 30, clampedSec);

    // Crowd of 7 visible stick characters bouncing happily
    for (let i = 0; i < 7; i += 1) {
      drawIslandCartoonChar(
        ctx,
        305 + i * 42,
        1030 + (i % 2) * 28,
        1.15,
        crowdColors[i % crowdColors.length],
        hairColors[i % hairColors.length],
        clampedSec,
        i * 0.9,
      );
    }

    if (sceneIdx === 0) {
      drawIslandSpeechTag(ctx, 430, 825, '10 ORANG BODOH', '#ef4444');
      drawIslandSpeechTag(ctx, 675, 435, '1 ORANG PINTAR', '#2563eb');
    } else {
      // Interactive SUBSCRIBE (red) & LIKE (blue) counters from reference video!
      rr(ctx, 135, 765, 390, 118, 28);
      ctx.fillStyle = '#dc2626';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 44px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('▶ SUBSCRIBE · 0', 330, 825);

      rr(ctx, 560, 415, 350, 118, 28);
      ctx.fillStyle = '#2563eb';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText('👍 LIKE · 0', 735, 475);
    }
    ctx.restore();
  } else if (sceneIdx === 2) {
    // SCENE 3: Strategist close-up building circular stone tide-pool fish trap
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(0, 860, W, 1060);
    // Bamboo forest backdrop
    for (let b = 0; b < 7; b += 1) {
      ctx.fillStyle = b % 2 === 0 ? '#16a34a' : '#15803d';
      ctx.fillRect(700 + b * 48, 340, 26, 560);
    }
    drawPalmTree(ctx, 140, 870, 340, 42, clampedSec);

    // Circular stone tide-pool trap
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(cx + 35, 1160, 290, 135, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let s = 0; s < 14; s += 1) {
      const a = (s * Math.PI * 2) / 14;
      ctx.fillStyle = s % 2 === 0 ? '#64748b' : '#475569';
      ctx.beginPath();
      ctx.arc(cx + 35 + Math.cos(a) * 280, 1160 + Math.sin(a) * 126, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    // Jumping fish inside trap
    const fishY = 1150 - Math.abs(Math.sin(clampedSec * 5.2)) * 55;
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.ellipse(cx + 45, fishY, 44, 22, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 85, fishY);
    ctx.lineTo(cx + 112, fishY - 18);
    ctx.lineTo(cx + 112, fishY + 18);
    ctx.closePath();
    ctx.fill();

    // Thought bubble with fish icon above strategist
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(cx - 170, 510, 125, 86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.ellipse(cx - 170, 510, 42, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    drawIslandCartoonChar(ctx, cx - 175, 815, 2.75, '#4d7c0f', '#1c1917', clampedSec, 0, { oliveVest: true });
    // Sharpened bamboo spear
    ctx.strokeStyle = '#84cc16';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(cx - 105, 800);
    ctx.lineTo(cx + 55, 1110);
    ctx.stroke();
  } else if (sceneIdx === 3) {
    // SCENE 4: Bamboo raft overload (capacity 3 -> 10 hop on -> sinks in splash rings!)
    const sinking = localT > 0.45;
    const sinkDrop = sinking ? easeOutCubic((localT - 0.45) / 0.4) * 145 : 0;

    // Expanding splash rings when raft sinks
    if (sinking) {
      [0, 0.35, 0.7].forEach((offset) => {
        const rp = (localT * 1.4 + offset) % 1;
        ctx.strokeStyle = `rgba(255,255,255,${(1 - rp) * 0.7})`;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.ellipse(cx, 1080, 180 + rp * 340, 68 + rp * 115, 0, 0, Math.PI * 2);
        ctx.stroke();
      });
    }

    // Bamboo raft logs
    ctx.save();
    ctx.translate(cx, 1030 + sinkDrop);
    for (let log = 0; log < 10; log += 1) {
      rr(ctx, -310 + log * 62, -55, 56, 150, 18);
      ctx.fillStyle = log % 2 === 0 ? '#a3e635' : '#84cc16';
      ctx.fill();
      ctx.strokeStyle = '#3f6212';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    ctx.restore();

    // Crowd standing on overloaded raft looking shocked!
    for (let i = 0; i < 8; i += 1) {
      drawIslandCartoonChar(
        ctx,
        245 + i * 82,
        895 + (i % 2) * 44 + sinkDrop * 0.72,
        1.85,
        crowdColors[i % crowdColors.length],
        hairColors[i % hairColors.length],
        clampedSec,
        i,
        { shocked: sinking },
      );
    }
    drawIslandSpeechTag(ctx, cx, 505, sinking ? 'TENGGELAM! (10 / 3)' : 'KAPASITAS: 3 ORANG', '#dc2626');
  } else {
    // SCENE 5: Night Rainstorm! Shivering crowd huddled under big tree with slanted rain streaks
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 960, W, 960);

    // Tree trunk + canopy shelter
    ctx.fillStyle = '#451a03';
    ctx.fillRect(cx - 56, 360, 112, 680);
    ctx.fillStyle = '#14532d';
    ctx.beginPath();
    ctx.arc(cx, 370, 390, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 6; i += 1) {
      drawIslandCartoonChar(
        ctx,
        215 + i * 130,
        935 + (i % 2) * 28,
        1.95,
        crowdColors[i % crowdColors.length],
        hairColors[i % hairColors.length],
        clampedSec,
        i * 1.1,
        { shivering: true },
      );
    }

    // Slanted pouring rain streaks
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.58)';
    ctx.lineWidth = 4;
    for (let r = 0; r < 52; r += 1) {
      const rx = ((r * 83 - clampedSec * 190) % (W + 200) + W + 200) % (W + 200) - 100;
      const ry = ((r * 139 + clampedSec * 980) % (H + 200)) - 100;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 28, ry + 78);
      ctx.stroke();
    }
    drawIslandSpeechTag(ctx, cx, 495, 'BADAI MALAM · TANPA ATAP', '#1d4ed8');
  }

  // Bold white black-outlined caption (exact match to uploaded video!)
  drawIslandBoldSubtitle(ctx, project.wordTimings, clampedSec, W, 1345);
}

// ===========================================================================
// PUBLIC DISPATCHER
// ===========================================================================
export function renderReferenceVideoFrame(
  ctx: CanvasRenderingContext2D,
  project: OpuscarFilmProject,
  clampedSec: number,
  width: number,
  height: number,
): boolean {
  const refId = project.referenceStyleId;
  if (!refId || !project.scenes.length) return false;

  const isWide = width > height;
  const isSquare = Math.abs(width - height) < 40;
  // Base composition designed in crisp 1080×1920 vertical canvas, cleanly letterboxed/scaled if aspect differs
  const VW = 1080;
  const VH = 1920;

  let sIdx = project.scenes.findIndex((s: OpuscarScene) => clampedSec >= s.startSec && clampedSec < s.endSec);
  if (sIdx === -1) sIdx = project.scenes.length - 1;
  const scene = project.scenes[sIdx];
  const localSec = Math.max(0, clampedSec - scene.startSec);
  const localT = clamp01(localSec / Math.max(0.1, scene.durationSec));

  ctx.save();
  // Match outer fill color for landscape/square exports
  ctx.fillStyle =
    refId === 'ref-dividend-wheel'
      ? '#051314'
      : refId === 'ref-broker-flow'
        ? '#04271a'
        : '#0369a1';
  ctx.fillRect(0, 0, width, height);

  if (isWide || isSquare) {
    // Fit entire 9:16 composition centered without cropping key graphics
    const scale = Math.min(width / VW, height / VH);
    const ox = (width - VW * scale) / 2;
    const oy = (height - VH * scale) / 2;
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
  } else {
    ctx.scale(width / VW, height / VH);
  }

  if (refId === 'ref-dividend-wheel') {
    renderDividendReferenceFrame(ctx, project, sIdx, localSec, localT, clampedSec, VW, VH);
  } else if (refId === 'ref-broker-flow') {
    renderBrokerReferenceFrame(ctx, project, sIdx, localSec, localT, clampedSec, VW, VH);
  } else if (refId === 'ref-island-versus') {
    renderIslandReferenceFrame(ctx, project, sIdx, localSec, localT, clampedSec, VW, VH);
  } else {
    ctx.restore();
    return false;
  }

  ctx.restore();
  return true;
}
