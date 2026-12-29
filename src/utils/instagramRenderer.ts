import { IG_THEMES } from '../data/instagramPresets';
import type { IgAspectRatio, IgBackdropStyle, IgGeneratedPost, IgSlideItem } from '../types/instagram';

export function getIgDimensions(aspect: IgAspectRatio): { w: number; h: number } {
  return aspect === '1:1' ? { w: 1080, h: 1080 } : { w: 1080, h: 1350 };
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

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let line = words[0];
  for (let i = 1; i < words.length; i += 1) {
    const test = `${line} ${words[i]}`;
    if (ctx.measureText(test).width > maxW) {
      lines.push(line);
      line = words[i];
    } else {
      line = test;
    }
  }
  lines.push(line);
  return lines;
}

function drawCardShell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  fill: string,
  stroke: string,
  lineWidth: number,
  isHardShadow: boolean,
  hardShadowColor: string,
) {
  if (isHardShadow) {
    rr(ctx, x + 8, y + 8, w, h, radius);
    ctx.fillStyle = hardShadowColor;
    ctx.fill();
  }
  rr(ctx, x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function drawHighlightedHeadline(
  ctx: CanvasRenderingContext2D,
  text: string,
  highlightWord: string,
  x: number,
  y: number,
  maxW: number,
  fontSize: number,
  ink: string,
  hlBg: string,
  hlText: string,
  sharpCorners: boolean,
): number {
  ctx.font = `800 ${fontSize}px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const lines = wrapLines(ctx, text, maxW).slice(0, 4);
  const hlLower = highlightWord.trim().toLowerCase();
  const lineH = fontSize * 1.24;

  lines.forEach((line, idx) => {
    const ly = y + idx * lineH;
    if (hlLower && line.toLowerCase().includes(hlLower)) {
      const start = line.toLowerCase().indexOf(hlLower);
      const before = line.slice(0, start);
      const match = line.slice(start, start + highlightWord.trim().length);
      const after = line.slice(start + highlightWord.trim().length);
      const bw = ctx.measureText(before).width;
      const mw = ctx.measureText(match).width;

      ctx.fillStyle = ink;
      ctx.fillText(before, x, ly);

      if (sharpCorners) {
        ctx.fillStyle = hlBg;
        ctx.fillRect(x + bw - 8, ly - fontSize * 0.56, mw + 16, fontSize * 1.1);
      } else {
        rr(ctx, x + bw - 8, ly - fontSize * 0.56, mw + 16, fontSize * 1.1, 12);
        ctx.fillStyle = hlBg;
        ctx.fill();
      }
      ctx.fillStyle = hlText;
      ctx.fillText(match, x + bw, ly);
      ctx.fillStyle = ink;
      ctx.fillText(after, x + bw + mw, ly);
    } else {
      ctx.fillStyle = ink;
      ctx.fillText(line, x, ly);
    }
  });

  return y + lines.length * lineH;
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  backdrop: IgBackdropStyle | undefined,
  W: number,
  H: number,
  gridColor: string,
  accentColor: string,
) {
  const mode = backdrop || 'grid';
  if (mode === 'clean') return;

  if (mode === 'dots') {
    ctx.fillStyle = gridColor;
    const step = 44;
    for (let x = step; x < W; x += step) {
      for (let y = step; y < H; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }

  if (mode === 'diagonal') {
    ctx.save();
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1.4;
    const gap = 54;
    for (let i = -H; i < W + H; i += gap) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + H * 0.65, H);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (mode === 'corners') {
    ctx.save();
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 4;
    const m = 34;
    const len = 42;
    // Top-left
    ctx.beginPath();
    ctx.moveTo(m, m + len);
    ctx.lineTo(m, m);
    ctx.lineTo(m + len, m);
    ctx.stroke();
    // Top-right
    ctx.beginPath();
    ctx.moveTo(W - m - len, m);
    ctx.lineTo(W - m, m);
    ctx.lineTo(W - m, m + len);
    ctx.stroke();
    // Bottom-left
    ctx.beginPath();
    ctx.moveTo(m, H - m - len);
    ctx.lineTo(m, H - m);
    ctx.lineTo(m + len, H - m);
    ctx.stroke();
    // Bottom-right
    ctx.beginPath();
    ctx.moveTo(W - m - len, H - m);
    ctx.lineTo(W - m, H - m);
    ctx.lineTo(W - m, H - m - len);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Default: Crisp editorial grid
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1.2;
  const step = 72;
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
}

function drawReactionCharacter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  mood: 'confident' | 'panic',
  ink: string,
  accent: string,
) {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.beginPath();
  ctx.arc(0, 82, 58, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = mood === 'confident' ? accent : '#475569';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = ink;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fillStyle = '#fde68a';
  ctx.fill();
  ctx.stroke();

  if (mood === 'confident') {
    ctx.fillStyle = '#111827';
    rr(ctx, -30, -14, 24, 15, 4);
    ctx.fill();
    rr(ctx, 6, -14, 24, 15, 4);
    ctx.fill();
    ctx.fillRect(-6, -9, 12, 4);
    ctx.beginPath();
    ctx.arc(2, 12, 14, 0.1 * Math.PI, 0.85 * Math.PI);
    ctx.lineWidth = 4;
    ctx.stroke();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-15, -6, 10, 0, Math.PI * 2);
    ctx.arc(15, -6, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(-15, -6, 3.5, 0, Math.PI * 2);
    ctx.arc(15, -6, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(34, -22);
    ctx.quadraticCurveTo(44, -8, 34, -4);
    ctx.quadraticCurveTo(24, -8, 34, -22);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-14, 16);
    ctx.quadraticCurveTo(-5, 8, 0, 16);
    ctx.quadraticCurveTo(5, 24, 14, 16);
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  ctx.restore();
}

function renderMemeBody(
  ctx: CanvasRenderingContext2D,
  slide: IgSlideItem,
  post: IgGeneratedPost,
  W: number,
  H: number,
  padX: number,
) {
  const theme = IG_THEMES[post.theme] || IG_THEMES['editorial-cream'];
  const layout = slide.memeLayout || 'expectation-reality';
  const topY = 175;
  const contentW = W - padX * 2;
  const isSharp = post.theme === 'swiss-paper';
  const isBrutal = post.theme === 'neo-brutal-id';

  if (layout === 'chat-wa') {
    const afterH = drawHighlightedHeadline(
      ctx,
      slide.headline,
      slide.highlightWord,
      padX,
      topY + 14,
      contentW,
      50,
      theme.ink,
      theme.highlightBg,
      theme.highlightText,
      isSharp,
    );

    const chatY = afterH + 18;
    const chatH = H - chatY - 195;
    drawCardShell(ctx, padX, chatY, contentW, chatH, isSharp ? 0 : 24, '#efeae2', theme.border, isBrutal ? 4 : 2.5, isBrutal, theme.ink);

    // WA Header Bar
    ctx.save();
    rr(ctx, padX, chatY, contentW, chatH, isSharp ? 0 : 24);
    ctx.clip();
    ctx.fillStyle = '#075e54';
    ctx.fillRect(padX, chatY, contentW, 74);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`💬 ${slide.leftTitle || 'Grup Sinyal Tongkrongan'}`, padX + 28, chatY + 37);
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#a7f3d0';
    ctx.fillText('online', padX + contentW - 28, chatY + 37);
    ctx.restore();

    let cy = chatY + 106;
    const incoming = (slide.leftPoints && slide.leftPoints.length ? slide.leftPoints : ['Bang koin ini naik 40%, masuk sekarang masih keburu gak?']).slice(0, 2);
    const outgoing = (slide.rightPoints && slide.rightPoints.length ? slide.rightPoints : ['Cek jarak SL dulu bro, jangan beli di pucuk!']).slice(0, 2);

    const drawBubble = (msg: string, isOut: boolean, senderLabel: string) => {
      if (cy > chatY + chatH - 95) return;
      ctx.font = '600 25px "Plus Jakarta Sans", sans-serif';
      const maxBubbleW = contentW * 0.74;
      const lines = wrapLines(ctx, msg, maxBubbleW - 44).slice(0, 3);
      const textW = Math.max(...lines.map((l) => ctx.measureText(l).width), 160);
      const bw = Math.min(maxBubbleW, Math.max(220, textW + 46));
      const bh = 44 + lines.length * 34;
      const bx = isOut ? padX + contentW - bw - 28 : padX + 28;

      rr(ctx, bx, cy, bw, bh, 16);
      ctx.fillStyle = isOut ? '#d9fdd3' : '#ffffff';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = '700 17px "JetBrains Mono", monospace';
      ctx.fillStyle = isOut ? '#047857' : '#b45309';
      ctx.fillText(senderLabel, bx + 20, cy + 20);

      ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#111827';
      lines.forEach((l, i) => {
        ctx.fillText(l, bx + 20, cy + 48 + i * 32);
      });

      ctx.font = '600 15px "JetBrains Mono", monospace';
      ctx.fillStyle = isOut ? '#0284c7' : '#64748b';
      ctx.textAlign = 'right';
      ctx.fillText(isOut ? '20:14 ✓✓' : '20:13', bx + bw - 16, cy + bh - 14);
      cy += bh + 20;
    };

    const pairs = Math.max(incoming.length, outgoing.length);
    for (let i = 0; i < pairs; i += 1) {
      if (incoming[i]) drawBubble(incoming[i], false, slide.leftTitle || 'TEMAN FOMO');
      if (outgoing[i]) drawBubble(outgoing[i], true, slide.rightTitle || 'TRADER WARAS');
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = theme.muted;
    ctx.font = '600 27px "Plus Jakarta Sans", sans-serif';
    const bLines = wrapLines(ctx, slide.body, contentW).slice(0, 2);
    bLines.forEach((l, i) => ctx.fillText(l, padX, chatY + chatH + 40 + i * 36));
    return;
  }

  if (layout === 'tweet-hottake') {
    const cardY = topY + 34;
    const cardH = H - cardY - 220;
    drawCardShell(
      ctx,
      padX,
      cardY,
      contentW,
      cardH,
      isSharp ? 0 : 28,
      theme.surface,
      theme.border,
      isBrutal ? 4 : 2.5,
      isBrutal,
      theme.ink,
    );

    // Avatar + Author Header
    const avX = padX + 64;
    const avY = cardY + 64;
    ctx.beginPath();
    ctx.arc(avX, avY, 32, 0, Math.PI * 2);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.fillStyle = theme.accentText;
    ctx.font = '800 24px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((post.handle || '@SLV').replace('@', '').slice(0, 2).toUpperCase(), avX, avY + 1);

    ctx.textAlign = 'left';
    ctx.fillStyle = theme.ink;
    ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${slide.authorQuoteName || 'Meja Riset'} ✓`, padX + 114, cardY + 52);
    ctx.fillStyle = theme.muted;
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(`${post.handle || '@solvee.id'} · X / Threads ID`, padX + 114, cardY + 84);

    if (slide.memeStamp) {
      ctx.font = '800 18px "JetBrains Mono", monospace';
      const sw = Math.min(230, ctx.measureText(slide.memeStamp.toUpperCase()).width + 28);
      rr(ctx, padX + contentW - sw - 34, cardY + 42, sw, 38, isSharp ? 0 : 8);
      ctx.fillStyle = theme.highlightBg;
      ctx.fill();
      ctx.fillStyle = theme.highlightText;
      ctx.textAlign = 'center';
      ctx.fillText(slide.memeStamp.toUpperCase(), padX + contentW - sw / 2 - 34, cardY + 61);
    }

    const afterH = drawHighlightedHeadline(
      ctx,
      slide.headline,
      slide.highlightWord,
      padX + 38,
      cardY + 158,
      contentW - 76,
      54,
      theme.ink,
      theme.highlightBg,
      theme.highlightText,
      isSharp,
    );

    ctx.fillStyle = theme.muted;
    ctx.font = '500 29px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    const bLines = wrapLines(ctx, slide.body, contentW - 76).slice(0, 5);
    bLines.forEach((l, i) => ctx.fillText(l, padX + 38, afterH + 22 + i * 42));

    // Bottom X / Threads Engagement Row
    const engY = cardY + cardH - 58;
    ctx.strokeStyle = theme.border;
    ctx.globalAlpha = 0.2;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX + 36, engY - 34);
    ctx.lineTo(padX + contentW - 36, engY - 34);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = theme.muted;
    ctx.font = '600 21px "JetBrains Mono", monospace';
    ctx.fillText(slide.statLabel || '♡ 1.8K   ↻ 412   ⛉ 930 Simpan', padX + 38, engY);
    return;
  }

  if (layout === 'tier-list') {
    const afterH = drawHighlightedHeadline(
      ctx,
      slide.headline,
      slide.highlightWord,
      padX,
      topY + 16,
      contentW,
      54,
      theme.ink,
      theme.highlightBg,
      theme.highlightText,
      isSharp,
    );

    const rows = (slide.bullets && slide.bullets.length
      ? slide.bullets
      : [
          'S: Pasang SL & hitung ukuran posisi sebelum entry',
          'A: Sabar nunggu pullback di area support kuat',
          'B: Cek berita dulu walau kadang telat eksekusi',
          'F: All-in ikut FOMO FYP lalu bingung pas nyangkut',
        ]
    ).slice(0, 4);

    const tierColors = [
      { badge: '#ef4444', tag: 'S' },
      { badge: '#f59e0b', tag: 'A' },
      { badge: '#10b981', tag: 'B' },
      { badge: '#6366f1', tag: 'F' },
    ];

    let rowY = afterH + 24;
    const availH = H - rowY - 210;
    const rowH = Math.min(132, Math.floor((availH - (rows.length - 1) * 16) / rows.length));

    rows.forEach((rawRow, idx) => {
      const m = rawRow.match(/^([SABCDF])\s*[:\-]\s*(.+)$/i);
      const badgeTag = (m ? m[1] : tierColors[idx]?.tag || 'S').toUpperCase();
      const rowText = m ? m[2] : rawRow;
      const badgeColor = tierColors[idx]?.badge || theme.accent;

      drawCardShell(
        ctx,
        padX,
        rowY,
        contentW,
        rowH,
        isSharp ? 0 : 18,
        theme.surface,
        theme.border,
        isBrutal ? 3.5 : 2,
        isBrutal,
        theme.ink,
      );

      ctx.save();
      rr(ctx, padX, rowY, 108, rowH, isSharp ? 0 : 16);
      ctx.fillStyle = badgeColor;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 44px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeTag, padX + 54, rowY + rowH / 2);
      ctx.restore();

      ctx.textAlign = 'left';
      ctx.fillStyle = theme.ink;
      ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
      const ls = wrapLines(ctx, rowText, contentW - 148).slice(0, 2);
      ls.forEach((l, li) => {
        ctx.fillText(l, padX + 132, rowY + (ls.length === 1 ? rowH / 2 : rowH * 0.36 + li * 34));
      });
      rowY += rowH + 16;
    });

    ctx.fillStyle = theme.muted;
    ctx.font = '600 27px "Plus Jakarta Sans", sans-serif';
    const bLines = wrapLines(ctx, slide.body, contentW).slice(0, 2);
    bLines.forEach((l, i) => ctx.fillText(l, padX, rowY + 26 + i * 36));
    return;
  }

  if (layout === 'verdict-stamp') {
    const afterH = drawHighlightedHeadline(
      ctx,
      slide.headline,
      slide.highlightWord,
      padX,
      topY + 18,
      contentW,
      56,
      theme.ink,
      theme.highlightBg,
      theme.highlightText,
      isSharp,
    );

    const cardY = afterH + 26;
    const cardH = H - cardY - 205;
    drawCardShell(
      ctx,
      padX,
      cardY,
      contentW,
      cardH,
      isSharp ? 0 : 24,
      theme.surface,
      theme.border,
      isBrutal ? 4 : 3,
      isBrutal,
      theme.ink,
    );

    ctx.fillStyle = theme.accent;
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText((slide.statLabel || 'PUTUSAN ANALISA SINGKAT').toUpperCase(), padX + 36, cardY + 46);

    const items = (slide.bullets?.length ? slide.bullets : [slide.body]).slice(0, 4);
    let cy = cardY + 104;
    items.forEach((item, i) => {
      ctx.fillStyle = theme.accent;
      ctx.font = '800 24px "JetBrains Mono", monospace';
      ctx.fillText(`0${i + 1}`, padX + 36, cy);
      ctx.fillStyle = theme.ink;
      ctx.font = '600 27px "Plus Jakarta Sans", sans-serif';
      const ls = wrapLines(ctx, item, contentW - 120).slice(0, 2);
      ls.forEach((l, li) => ctx.fillText(l, padX + 90, cy + li * 36));
      cy += ls.length * 36 + 26;
    });

    // Big Diagonal Stamp
    const stampTxt = (slide.memeStamp || 'WAJIB CEK SL').toUpperCase();
    ctx.save();
    ctx.translate(W / 2, cardY + cardH - 96);
    ctx.rotate(-0.08);
    ctx.font = '800 42px "JetBrains Mono", monospace';
    const sw = Math.min(contentW - 80, Math.max(320, ctx.measureText(stampTxt).width + 72));
    rr(ctx, -sw / 2, -40, sw, 80, 12);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stampTxt, 0, 2);
    ctx.restore();
    return;
  }

  if (layout === 'trader-notes') {
    const noteY = topY + 10;
    const noteH = H - noteY - 170;
    rr(ctx, padX, noteY, contentW, noteH, 26);
    ctx.fillStyle = '#fffdf5';
    ctx.fill();
    ctx.strokeStyle = '#d6d3d1';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.save();
    rr(ctx, padX, noteY, contentW, noteH, 26);
    ctx.clip();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(padX, noteY, contentW, 74);
    ctx.fillStyle = '#78350f';
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`CATATAN · ${slide.kicker}`, padX + 34, noteY + 37);

    ctx.strokeStyle = 'rgba(120, 113, 108, 0.16)';
    ctx.lineWidth = 1.5;
    for (let ly = noteY + 130; ly < noteY + noteH; ly += 64) {
      ctx.beginPath();
      ctx.moveTo(padX + 28, ly);
      ctx.lineTo(padX + contentW - 28, ly);
      ctx.stroke();
    }
    ctx.restore();

    const afterH = drawHighlightedHeadline(
      ctx,
      slide.headline,
      slide.highlightWord,
      padX + 42,
      noteY + 150,
      contentW - 84,
      54,
      '#111827',
      '#fde047',
      '#111827',
      false,
    );

    const items = slide.bullets?.length ? slide.bullets : [slide.body];
    ctx.font = '600 32px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    let curY = afterH + 34;
    items.slice(0, 4).forEach((item, idx) => {
      const boxY = curY;
      rr(ctx, padX + 42, boxY - 16, 32, 32, 8);
      ctx.fillStyle = idx === items.length - 1 ? '#059669' : '#ef4444';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.fillText(idx === items.length - 1 ? '✓' : '!', padX + 51, boxY + 1);

      ctx.fillStyle = '#1f2937';
      ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
      const ls = wrapLines(ctx, item, contentW - 140).slice(0, 2);
      ls.forEach((l, li) => {
        ctx.fillText(l, padX + 94, boxY + li * 40);
      });
      curY += ls.length * 40 + 30;
    });

    if (slide.memeStamp) {
      ctx.save();
      ctx.translate(W - padX - 180, noteY + noteH - 110);
      ctx.rotate(-0.14);
      rr(ctx, -140, -34, 280, 68, 12);
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.font = '800 28px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(slide.memeStamp.toUpperCase(), 0, 2);
      ctx.restore();
    }
    return;
  }

  if (layout === 'chart-panic') {
    const afterH = drawHighlightedHeadline(
      ctx,
      slide.headline,
      slide.highlightWord,
      padX,
      topY + 26,
      contentW,
      58,
      theme.ink,
      theme.highlightBg,
      theme.highlightText,
      isSharp,
    );

    const boxY = afterH + 22;
    const boxH = H - boxY - 210;
    drawCardShell(ctx, padX, boxY, contentW, boxH, isSharp ? 0 : 24, theme.surface, theme.border, 3, isBrutal, theme.ink);

    const pts = [
      [padX + 70, boxY + boxH * 0.35],
      [padX + contentW * 0.28, boxY + boxH * 0.22],
      [padX + contentW * 0.45, boxY + boxH * 0.72],
      [padX + contentW * 0.68, boxY + boxH * 0.78],
      [padX + contentW - 70, boxY + boxH * 0.24],
    ];
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 7;
    ctx.stroke();

    const labels = [
      { idx: 1, tag: slide.leftTitle || 'BELI DI PUCUK', col: '#ef4444', dy: -38 },
      { idx: 3, tag: slide.rightTitle || 'PANIK CUT LOSS', col: '#f59e0b', dy: 42 },
      { idx: 4, tag: slide.memeStamp || 'LANGSUNG TERBANG', col: '#10b981', dy: -36 },
    ];
    labels.forEach((lbl) => {
      const [px, py] = pts[lbl.idx];
      ctx.beginPath();
      ctx.arc(px, py, 13, 0, Math.PI * 2);
      ctx.fillStyle = lbl.col;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.font = '800 20px "JetBrains Mono", monospace';
      const tw = ctx.measureText(lbl.tag).width + 26;
      const bx = Math.max(padX + 18, Math.min(padX + contentW - tw - 18, px - tw / 2));
      const by = py + lbl.dy - 18;
      rr(ctx, bx, by, tw, 36, 8);
      ctx.fillStyle = lbl.col;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(lbl.tag, bx + tw / 2, by + 18);
    });

    ctx.fillStyle = theme.muted;
    ctx.font = '600 29px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    const bl = wrapLines(ctx, slide.body, contentW).slice(0, 2);
    bl.forEach((l, idx) => ctx.fillText(l, padX, boxY + boxH + 46 + idx * 38));
    return;
  }

  // Default expectation-reality split panels
  const afterH = drawHighlightedHeadline(
    ctx,
    slide.headline,
    slide.highlightWord,
    padX,
    topY + 24,
    contentW,
    56,
    theme.ink,
    theme.highlightBg,
    theme.highlightText,
    isSharp,
  );

  const panelY = afterH + 26;
  const panelH = H - panelY - 220;
  const gap = 24;
  const halfW = (contentW - gap) / 2;

  drawCardShell(ctx, padX, panelY, halfW, panelH, isSharp ? 0 : 22, theme.surface, theme.border, isBrutal ? 3.5 : 3, isBrutal, theme.ink);
  ctx.fillStyle = theme.accent;
  ctx.font = '800 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText((slide.leftTitle || 'NIAT AWAL').toUpperCase(), padX + halfW / 2, panelY + 42);
  drawReactionCharacter(ctx, padX + halfW / 2, panelY + 135, 'confident', '#111827', theme.accent);

  ctx.fillStyle = theme.ink;
  ctx.font = '600 25px "Plus Jakarta Sans", sans-serif';
  const leftLines = wrapLines(ctx, slide.leftPoints?.join(' ') || 'Masuk pelan, modal rapi, ikut rencana.', halfW - 44).slice(0, 4);
  leftLines.forEach((l, i) => ctx.fillText(l, padX + halfW / 2, panelY + 275 + i * 36));

  const rx = padX + halfW + gap;
  drawCardShell(ctx, rx, panelY, halfW, panelH, isSharp ? 0 : 22, theme.surface, '#ef4444', isBrutal ? 3.5 : 3, isBrutal, '#ef4444');
  ctx.fillStyle = '#ef4444';
  ctx.font = '800 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText((slide.rightTitle || 'REALITANYA').toUpperCase(), rx + halfW / 2, panelY + 42);
  drawReactionCharacter(ctx, rx + halfW / 2, panelY + 135, 'panic', '#111827', '#ef4444');

  ctx.fillStyle = theme.ink;
  ctx.font = '600 25px "Plus Jakarta Sans", sans-serif';
  const rightLines = wrapLines(ctx, slide.rightPoints?.join(' ') || 'Liat candle hijau langsung all-in tanpa SL.', halfW - 44).slice(0, 4);
  rightLines.forEach((l, i) => ctx.fillText(l, rx + halfW / 2, panelY + 275 + i * 36));

  ctx.fillStyle = theme.muted;
  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  const bLines = wrapLines(ctx, slide.body, contentW).slice(0, 2);
  bLines.forEach((l, idx) => ctx.fillText(l, padX, panelY + panelH + 46 + idx * 36));
}

export function renderInstagramSlideFrame(
  ctx: CanvasRenderingContext2D,
  post: IgGeneratedPost,
  slideIdx: number,
  W: number,
  H: number,
) {
  const theme = IG_THEMES[post.theme] || IG_THEMES['editorial-cream'];
  const slide = post.slides[slideIdx] || post.slides[0];
  if (!slide) return;
  const total = post.slides.length;
  const padX = 76;
  const contentW = W - padX * 2;
  const isSwiss = post.theme === 'swiss-paper';
  const isBrutal = post.theme === 'neo-brutal-id';

  ctx.save();
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, W, H);

  drawBackdrop(ctx, post.backdrop, W, H, theme.grid, theme.accent);

  // Header bar: Handle + Slide Index / Kicker
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = theme.muted;
  ctx.fillText(post.handle || '@solvee.id', padX, 74);

  ctx.textAlign = 'right';
  ctx.fillStyle = theme.accent;
  const badgeRight = total > 1 ? `${slideIdx + 1} / ${total} · ${slide.kicker}` : slide.kicker;
  ctx.fillText(badgeRight.toUpperCase(), W - padX, 74);

  // Thin structural divider under header
  ctx.strokeStyle = theme.border;
  ctx.globalAlpha = isBrutal ? 0.65 : 0.25;
  ctx.lineWidth = isBrutal ? 3 : 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, 114);
  ctx.lineTo(W - padX, 114);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Render body by format & slide role
  if (post.format === 'meme' || slide.role === 'meme') {
    renderMemeBody(ctx, slide, post, W, H, padX);
  } else if (slide.role === 'quote' || post.format === 'quote') {
    // Editorial Quote Card
    const cardY = 188;
    const cardH = H - 350;
    drawCardShell(ctx, padX, cardY, contentW, cardH, isSwiss ? 0 : 28, theme.surface, theme.border, isBrutal ? 4 : 2.5, isBrutal, theme.ink);

    // Oversized Quotation Glyph
    ctx.fillStyle = theme.accent;
    ctx.font = '800 130px "Bricolage Grotesque", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('“', padX + 46, cardY + 86);

    const afterH = drawHighlightedHeadline(
      ctx,
      slide.headline,
      slide.highlightWord,
      padX + 52,
      cardY + 185,
      contentW - 104,
      62,
      theme.ink,
      theme.highlightBg,
      theme.highlightText,
      isSwiss,
    );

    ctx.fillStyle = theme.muted;
    ctx.font = '500 30px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    const qLines = wrapLines(ctx, slide.body, contentW - 104).slice(0, 4);
    qLines.forEach((l, i) => ctx.fillText(l, padX + 52, afterH + 34 + i * 44));

    // Attribution pill bottom-left inside quote card
    const attrText = slide.authorQuoteName || slide.statLabel || `${post.handle || '@solvee.id'} · Catatan Riset`;
    ctx.font = '700 22px "JetBrains Mono", monospace';
    const aw = Math.min(contentW - 104, ctx.measureText(attrText).width + 44);
    rr(ctx, padX + 52, cardY + cardH - 96, aw, 48, isSwiss ? 0 : 12);
    ctx.fillStyle = theme.bgSecondary;
    ctx.fill();
    ctx.fillStyle = theme.ink;
    ctx.textAlign = 'left';
    ctx.fillText(attrText, padX + 74, cardY + cardH - 72);
  } else if (slide.role === 'breaking' || post.format === 'breaking') {
    // Breaking / Financial Tabloid Card
    ctx.font = '800 20px "JetBrains Mono", monospace';
    const tagTxt = `⚡ ${slide.kicker || 'RADAR PASAR RI'}`;
    const tagW = Math.min(contentW, ctx.measureText(tagTxt).width + 38);
    rr(ctx, padX, 162, tagW, 44, isSwiss ? 0 : 10);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.fillStyle = theme.accentText;
    ctx.textAlign = 'left';
    ctx.fillText(tagTxt, padX + 18, 184);

    const afterH = drawHighlightedHeadline(
      ctx,
      slide.headline,
      slide.highlightWord,
      padX,
      250,
      contentW,
      58,
      theme.ink,
      theme.highlightBg,
      theme.highlightText,
      isSwiss,
    );

    let cursorY = afterH + 18;
    ctx.fillStyle = theme.muted;
    ctx.font = '500 28px "Plus Jakarta Sans", sans-serif';
    const bLines = wrapLines(ctx, slide.body, contentW).slice(0, 3);
    bLines.forEach((l, i) => ctx.fillText(l, padX, cursorY + i * 38));
    cursorY += bLines.length * 38 + 24;

    if (slide.statValue) {
      drawCardShell(ctx, padX, cursorY, contentW, 132, isSwiss ? 0 : 18, theme.surface, theme.accent, 3, isBrutal, theme.ink);
      ctx.fillStyle = theme.accent;
      ctx.font = '800 54px "JetBrains Mono", monospace';
      ctx.fillText(slide.statValue, padX + 30, cursorY + 52);
      if (slide.statLabel) {
        ctx.fillStyle = theme.muted;
        ctx.font = '700 19px "JetBrains Mono", monospace';
        ctx.fillText(slide.statLabel.toUpperCase(), padX + 30, cursorY + 102);
      }
      cursorY += 154;
    }

    if (slide.bullets && slide.bullets.length > 0) {
      slide.bullets.slice(0, 3).forEach((b, idx) => {
        if (cursorY > H - 175) return;
        const ls = wrapLines(ctx, b, contentW - 100).slice(0, 2);
        const cardH = Math.max(76, 34 + ls.length * 34);
        drawCardShell(ctx, padX, cursorY, contentW, cardH, isSwiss ? 0 : 14, theme.surface, theme.border, 2, isBrutal, theme.ink);
        ctx.fillStyle = theme.accent;
        ctx.font = '800 22px "JetBrains Mono", monospace';
        ctx.fillText(`0${idx + 1}`, padX + 24, cursorY + cardH / 2);
        ctx.fillStyle = theme.ink;
        ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
        ls.forEach((l, li) => ctx.fillText(l, padX + 74, cursorY + (ls.length === 1 ? cardH / 2 : 34 + li * 34)));
        cursorY += cardH + 16;
      });
    }
  } else if (slide.role === 'comparison') {
    const afterH = drawHighlightedHeadline(
      ctx,
      slide.headline,
      slide.highlightWord,
      padX,
      195,
      contentW,
      58,
      theme.ink,
      theme.highlightBg,
      theme.highlightText,
      isSwiss,
    );
    ctx.fillStyle = theme.muted;
    ctx.font = '500 28px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    const subLines = wrapLines(ctx, slide.body, contentW).slice(0, 2);
    subLines.forEach((l, i) => ctx.fillText(l, padX, afterH + 14 + i * 38));

    const boxY = afterH + 34 + subLines.length * 38;
    const boxH = H - boxY - 165;
    const halfW = (contentW - 24) / 2;

    drawCardShell(ctx, padX, boxY, halfW, boxH, isSwiss ? 0 : 22, theme.surface, theme.border, 2.5, isBrutal, theme.ink);
    ctx.fillStyle = '#ef4444';
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.fillText(`✕ ${(slide.leftTitle || 'KEBIASAAN LAMA').toUpperCase()}`, padX + 28, boxY + 46);
    ctx.fillStyle = theme.ink;
    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    let ly = boxY + 108;
    (slide.leftPoints || []).slice(0, 4).forEach((pt) => {
      const ls = wrapLines(ctx, `• ${pt}`, halfW - 56).slice(0, 3);
      ls.forEach((l, li) => ctx.fillText(l, padX + 28, ly + li * 34));
      ly += ls.length * 34 + 22;
    });

    const rx = padX + halfW + 24;
    drawCardShell(ctx, rx, boxY, halfW, boxH, isSwiss ? 0 : 22, theme.surface, theme.accent, 3, isBrutal, theme.accent);
    ctx.fillStyle = theme.accent;
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.fillText(`✓ ${(slide.rightTitle || 'CARA TERUKUR').toUpperCase()}`, rx + 28, boxY + 46);
    ctx.fillStyle = theme.ink;
    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    let ry = boxY + 108;
    (slide.rightPoints || []).slice(0, 4).forEach((pt) => {
      const ls = wrapLines(ctx, `• ${pt}`, halfW - 56).slice(0, 3);
      ls.forEach((l, li) => ctx.fillText(l, rx + 28, ry + li * 34));
      ry += ls.length * 34 + 22;
    });
  } else if (post.format === 'infographic' || slide.role === 'stat') {
    const afterH = drawHighlightedHeadline(
      ctx,
      slide.headline,
      slide.highlightWord,
      padX,
      195,
      contentW,
      58,
      theme.ink,
      theme.highlightBg,
      theme.highlightText,
      isSwiss,
    );

    let cursorY = afterH + 16;
    ctx.fillStyle = theme.muted;
    ctx.font = '500 28px "Plus Jakarta Sans", sans-serif';
    const subLines = wrapLines(ctx, slide.body, contentW).slice(0, 2);
    subLines.forEach((l, i) => ctx.fillText(l, padX, cursorY + i * 38));
    cursorY += subLines.length * 38 + 26;

    if (slide.statValue) {
      drawCardShell(ctx, padX, cursorY, contentW, 185, isSwiss ? 0 : 22, theme.surface, theme.accent, 3, isBrutal, theme.ink);
      ctx.fillStyle = theme.accent;
      ctx.font = '800 84px "JetBrains Mono", monospace';
      ctx.fillText(slide.statValue, padX + 36, cursorY + 78);
      if (slide.statLabel) {
        ctx.fillStyle = theme.muted;
        ctx.font = '700 21px "JetBrains Mono", monospace';
        ctx.fillText(slide.statLabel.toUpperCase(), padX + 36, cursorY + 144);
      }
      cursorY += 210;
    }

    if (slide.chartSeries && slide.chartSeries.length > 0) {
      const chH = 220;
      drawCardShell(ctx, padX, cursorY, contentW, chH, isSwiss ? 0 : 20, theme.surface, theme.border, 2, isBrutal, theme.ink);

      const maxVal = Math.max(1, ...slide.chartSeries.map((c) => Number(c.value) || 0));
      const items = slide.chartSeries.slice(0, 4);
      const colW = (contentW - 72) / items.length;
      items.forEach((item, idx) => {
        const bx = padX + 48 + idx * colW;
        const barW = Math.min(72, colW * 0.56);
        const barH = Math.max(22, ((Number(item.value) || 0) / maxVal) * 110);
        const by = cursorY + chH - 52 - barH;
        ctx.fillStyle = idx === items.length - 1 ? theme.accent : `${theme.ink}44`;
        rr(ctx, bx, by, barW, barH, isSwiss ? 0 : 8);
        ctx.fill();

        ctx.fillStyle = theme.ink;
        ctx.font = '700 20px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(item.value), bx + barW / 2, by - 16);
        ctx.fillStyle = theme.muted;
        ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(item.label.slice(0, 12), bx + barW / 2, cursorY + chH - 26);
      });
      ctx.textAlign = 'left';
      cursorY += chH + 22;
    }

    if (slide.bullets && slide.bullets.length > 0) {
      slide.bullets.slice(0, 4).forEach((b, idx) => {
        if (cursorY > H - 175) return;
        drawCardShell(ctx, padX, cursorY, contentW, 74, isSwiss ? 0 : 14, theme.surface, theme.border, 1.8, isBrutal, theme.ink);
        ctx.fillStyle = theme.accent;
        ctx.font = '800 22px "JetBrains Mono", monospace';
        ctx.fillText(String(idx + 1).padStart(2, '0'), padX + 24, cursorY + 37);

        ctx.fillStyle = theme.ink;
        ctx.font = '600 25px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(b.slice(0, 52), padX + 76, cursorY + 37);
        cursorY += 88;
      });
    }
  } else {
    // Cover / Content / Soft-Sell CTA slide
    const isCover = slide.role === 'cover';
    const isCta = slide.role === 'cta';
    const headlineSize = isCover ? 72 : 58;
    const startY = isCover ? 280 : 210;

    const afterH = drawHighlightedHeadline(
      ctx,
      slide.headline,
      slide.highlightWord,
      padX,
      startY,
      contentW,
      headlineSize,
      theme.ink,
      theme.highlightBg,
      theme.highlightText,
      isSwiss,
    );

    let cursorY = afterH + 28;
    ctx.fillStyle = theme.muted;
    ctx.font = `500 ${isCover ? 33 : 29}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'left';
    const bodyLines = wrapLines(ctx, slide.body, contentW).slice(0, 5);
    bodyLines.forEach((l, i) => ctx.fillText(l, padX, cursorY + i * 44));
    cursorY += bodyLines.length * 44 + 34;

    if (slide.bullets && slide.bullets.length > 0) {
      slide.bullets.slice(0, 4).forEach((b) => {
        if (cursorY > H - 180) return;
        const bLines = wrapLines(ctx, b, contentW - 88).slice(0, 2);
        const cardH = Math.max(78, 34 + bLines.length * 38);
        drawCardShell(
          ctx,
          padX,
          cursorY,
          contentW,
          cardH,
          isSwiss ? 0 : 16,
          theme.surface,
          isCta ? theme.accent : theme.border,
          isCta ? 3 : 2,
          isBrutal,
          theme.ink,
        );

        ctx.fillStyle = theme.accent;
        ctx.font = '800 24px "JetBrains Mono", monospace';
        ctx.fillText(isCta ? '→' : '•', padX + 26, cursorY + cardH / 2);

        ctx.fillStyle = theme.ink;
        ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
        bLines.forEach((bl, bi) => {
          ctx.fillText(bl, padX + 64, cursorY + (bLines.length === 1 ? cardH / 2 : 34 + bi * 36));
        });
        cursorY += cardH + 18;
      });
    }

    if (isCta) {
      const ctaY = Math.min(H - 220, Math.max(cursorY + 12, H - 255));
      rr(ctx, padX, ctaY, contentW, 86, isSwiss ? 0 : 18);
      ctx.fillStyle = theme.accent;
      ctx.fill();
      ctx.fillStyle = theme.accentText;
      ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Cek gratis di ${post.handle || '@solvee.id'} · Link di Bio`, W / 2, ctaY + 43);
    }
  }

  // Soft-Sell / Brand Footer Strip (consistent across every post/slide)
  ctx.strokeStyle = theme.border;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, H - 108);
  ctx.lineTo(W - padX, H - 108);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.textAlign = 'left';
  ctx.fillStyle = theme.muted;
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(slide.softSellFooter || 'Riset rapi sebelum entry · Solvee', padX, H - 62);

  if (total > 1 && slideIdx < total - 1) {
    ctx.textAlign = 'right';
    ctx.fillStyle = theme.accent;
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText('GESER →', W - padX, H - 62);
  }

  ctx.restore();
}
