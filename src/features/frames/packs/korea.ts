import type { FrameDef, Rect } from '../types';
import {
  compact,
  dashedLine,
  ellipsize,
  fillRect,
  fitSize,
  fitText,
  footerTop,
  mix,
  roundRectPath,
  seeded,
  setFont,
  spacedText,
  strokeSlot,
  withAlpha,
} from '../draw-utils';

type Ctx = CanvasRenderingContext2D;
type TapePat = 'stripe' | 'dot' | 'grid' | 'check';

/* ------------------------------------------------------------------ */
/* Shared doodle helpers (all vector, no glyphs or emoji)              */
/* ------------------------------------------------------------------ */

function dot(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function heartPath(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.85, y - s * 1.05, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.85, y - s * 1.05, x + s * 1.5, y - s * 0.1, x, y + s * 0.9);
  ctx.closePath();
}

function drawHeart(
  ctx: Ctx,
  x: number,
  y: number,
  s: number,
  color: string,
  rot = 0,
  outline?: string,
  lw = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  heartPath(ctx, 0, 0, s);
  ctx.fillStyle = color;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  ctx.restore();
}

/** Hand-drawn outline heart with a small highlight stroke. */
function sketchHeart(ctx: Ctx, x: number, y: number, s: number, color: string, lw = 2): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  heartPath(ctx, x, y, s);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - s * 0.66, y - s * 0.22);
  ctx.quadraticCurveTo(x - s * 0.5, y - s * 0.58, x - s * 0.24, y - s * 0.46);
  ctx.stroke();
  ctx.restore();
}

function drawSparkle(
  ctx: Ctx,
  x: number,
  y: number,
  r: number,
  color: string,
  rot = 0,
  outline?: string,
  lw = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const q = r * 0.16;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(q, -q, r, 0);
  ctx.quadraticCurveTo(q, q, 0, r);
  ctx.quadraticCurveTo(-q, q, -r, 0);
  ctx.quadraticCurveTo(-q, -q, 0, -r);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  ctx.restore();
}

function drawStar(
  ctx: Ctx,
  x: number,
  y: number,
  r: number,
  color: string,
  rot = 0,
  inner = 0.48,
  outline?: string,
  lw = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * inner;
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(ang) * rr;
    const py = Math.sin(ang) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  ctx.restore();
}

/** Ribbon bow: two loops, inner folds, two tails and a knot. `s` is roughly half the bow width. */
function drawBow(
  ctx: Ctx,
  x: number,
  y: number,
  s: number,
  fill: string,
  shade: string,
  rot = 0,
  edge?: [string, number],
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const outline = (): void => {
    if (!edge) return;
    ctx.strokeStyle = edge[0];
    ctx.lineWidth = edge[1];
    ctx.stroke();
  };
  ctx.fillStyle = shade;
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(d * 2, 2);
    ctx.quadraticCurveTo(d * s * 0.5, s * 0.5, d * s * 0.74, s * 1.0);
    ctx.lineTo(d * s * 0.44, s * 0.86);
    ctx.lineTo(d * s * 0.22, s * 1.04);
    ctx.quadraticCurveTo(d * s * 0.14, s * 0.5, 0, s * 0.14);
    ctx.closePath();
    ctx.fill();
    outline();
  }
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(d * s * 0.25, -s * 0.78, d * s * 1.18, -s * 0.8, d * s * 1.02, -s * 0.1);
    ctx.bezierCurveTo(d * s * 0.95, s * 0.28, d * s * 0.4, s * 0.2, 0, 0);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    outline();
    if (!edge) {
      ctx.strokeStyle = withAlpha(shade, 0.6);
      ctx.lineWidth = Math.max(0.9, s * 0.055);
      ctx.beginPath();
      ctx.moveTo(d * s * 0.16, -s * 0.04);
      ctx.quadraticCurveTo(d * s * 0.5, -s * 0.24, d * s * 0.8, -s * 0.16);
      ctx.stroke();
    }
  }
  ctx.fillStyle = edge ? fill : mix(fill, shade, 0.35);
  roundRectPath(ctx, -s * 0.18, -s * 0.23, s * 0.36, s * 0.46, s * 0.13);
  ctx.fill();
  outline();
  ctx.restore();
}

/** Puffy cloud built from overlapping circles. `w` is the full width. */
function drawCloud(ctx: Ctx, x: number, y: number, w: number, color: string, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  const blobs: [number, number, number][] = [
    [-0.28, -0.04, 0.2],
    [-0.07, -0.17, 0.25],
    [0.16, -0.09, 0.22],
    [0.32, 0.05, 0.16],
    [-0.36, 0.1, 0.14],
    [0.0, 0.11, 0.25],
  ];
  ctx.beginPath();
  for (const [bx, by, br] of blobs) {
    ctx.moveTo(x + bx * w + br * w, y + by * w);
    ctx.arc(x + bx * w, y + by * w, br * w, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
}

/** Album photo corner: a crescent hugging a rounded slot corner. */
function cornerBand(
  ctx: Ctx,
  cx: number,
  cy: number,
  sx: number,
  sy: number,
  r: number,
  band: number,
  color: string,
  line: string,
): void {
  const R = r + band;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sx, sy);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(R, 0);
  ctx.arc(0, 0, R, 0, Math.PI / 2, false);
  ctx.lineTo(0, r);
  ctx.arc(0, 0, r, Math.PI / 2, 0, true);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = line;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function bandCorners(ctx: Ctx, s: Rect, r: number, band: number, color: string, line: string): void {
  cornerBand(ctx, s.x, s.y, 1, 1, r, band, color, line);
  cornerBand(ctx, s.x + s.w, s.y, -1, 1, r, band, color, line);
  cornerBand(ctx, s.x + s.w, s.y + s.h, -1, -1, r, band, color, line);
  cornerBand(ctx, s.x, s.y + s.h, 1, -1, r, band, color, line);
}

/** Semi-transparent washi tape strip with pinked ends and a printed pattern. */
function washi(ctx: Ctx, cx: number, cy: number, w: number, h: number, color: string, rot: number, pat: TapePat): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  const hw = w / 2;
  const hh = h / 2;
  const n = 4;
  ctx.beginPath();
  ctx.moveTo(-hw + 3, -hh);
  ctx.lineTo(hw - 3, -hh);
  for (let i = 0; i < n; i++) ctx.lineTo(hw - (i % 2 === 0 ? 0 : 4), -hh + ((i + 0.5) * h) / n);
  ctx.lineTo(hw - 3, hh);
  ctx.lineTo(-hw + 3, hh);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(-hw + (i % 2 === 0 ? 0 : 4), -hh + ((i + 0.5) * h) / n);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  if (pat === 'stripe') {
    ctx.lineWidth = 2.4;
    for (let x = -w; x < w; x += 9) {
      ctx.beginPath();
      ctx.moveTo(x, hh);
      ctx.lineTo(x + h, -hh);
      ctx.stroke();
    }
  } else if (pat === 'dot') {
    let row = 0;
    for (let y = -hh + 4; y < hh; y += 8, row++) {
      for (let x = -hw + (row % 2 === 0 ? 4 : 8); x < hw; x += 9) dot(ctx, x, y, 1.9, 'rgba(255,255,255,0.55)');
    }
  } else if (pat === 'grid') {
    ctx.lineWidth = 1.1;
    for (let x = -w; x < w; x += 7) {
      ctx.beginPath();
      ctx.moveTo(x, -hh);
      ctx.lineTo(x, hh);
      ctx.stroke();
    }
    for (let y = -hh; y < hh; y += 7) {
      ctx.beginPath();
      ctx.moveTo(-hw, y);
      ctx.lineTo(hw, y);
      ctx.stroke();
    }
  } else {
    const cell = 7;
    for (let r = 0; r * cell < h; r++) {
      for (let c = 0; c * cell < w + cell; c++) {
        if ((r + c) % 2 === 0) ctx.fillRect(-hw + c * cell - 2, -hh + r * cell, cell, cell);
      }
    }
  }
  ctx.restore();
}

/** Hand-drawn tick inside a small rounded checkbox. */
function checkbox(ctx: Ctx, x: number, y: number, size: number, color: string, tick: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  roundRectPath(ctx, x, y, size, size, 3);
  ctx.stroke();
  ctx.strokeStyle = tick;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x + size * 0.2, y + size * 0.52);
  ctx.lineTo(x + size * 0.44, y + size * 0.76);
  ctx.lineTo(x + size * 0.92, y + size * 0.06);
  ctx.stroke();
  ctx.restore();
}

/** Text set along the top arc of a circle, centered on `midAngle` (-PI/2 = straight up). */
function arcText(
  ctx: Ctx,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  midAngle: number,
  size: number,
  weight: number,
  color: string,
  spacing = 0,
): void {
  ctx.save();
  setFont(ctx, size, weight, 'sans');
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = [...text];
  const ws = chars.map((c) => ctx.measureText(c).width);
  const total = ws.reduce((acc, w) => acc + w, 0) + spacing * (chars.length - 1);
  let acc = -total / 2;
  chars.forEach((ch, i) => {
    const mid = acc + ws[i] / 2;
    acc += ws[i] + spacing;
    const ang = midAngle + mid / radius;
    ctx.save();
    ctx.translate(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius);
    ctx.rotate(ang + Math.PI / 2);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  });
  ctx.restore();
}

function drawDrop(ctx: Ctx, x: number, y: number, s: number, color: string, shine: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -s * 1.2);
  ctx.bezierCurveTo(s * 0.3, -s * 0.6, s, -s * 0.2, s, s * 0.28);
  ctx.arc(0, s * 0.28, s, 0, Math.PI);
  ctx.bezierCurveTo(-s, -s * 0.2, -s * 0.3, -s * 0.6, 0, -s * 1.2);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = shine;
  ctx.lineWidth = s * 0.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, s * 0.28, s * 0.58, Math.PI * 0.62, Math.PI * 0.95);
  ctx.stroke();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 1. Pastel Korea                                                     */
/* ------------------------------------------------------------------ */
const PK_INK = '#3C4D68';
const PK_BLUSH = '#F4BCCB';
const PK_DEEP = '#D9788F';

const pastelKorea: FrameDef = {
  id: 'pastel-korea',
  name: 'Pastel Korea',
  category: 'korea',
  categoryLabel: 'Korea',
  blurb: 'Kertas biru bayi dengan awan lembut, pita, dan sudut foto membulat.',
  layouts: ['strip4', 'grid4'],
  primaryLayout: 'strip4',
  palettes: ['putih', 'rose', 'sage', 'champagne'],
  slotRadius: 22,
  sampleTitle: 'our little moment',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort } = a;
    const paper = mix('#E6F0FB', p.bg, 0.12);
    const c = compact(layout);
    const ft = footerTop(layout);
    const avail = D - ft;
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 600, D);
    // Soft corner washes
    dot(ctx, 566, 26, 190, withAlpha(PK_BLUSH, 0.3));
    dot(ctx, 500, 70, 120, withAlpha('#FFFFFF', 0.42));
    dot(ctx, 40, D - 16, 170, withAlpha('#FFFFFF', 0.5));
    dot(ctx, 572, D - 30, 150, withAlpha('#BFD3F2', 0.4));
    // Clouds in header and footer margins
    if (c) {
      drawCloud(ctx, 46, 26, 62, '#FFFFFF', 0.92);
      drawCloud(ctx, 556, 36, 56, '#FFFFFF', 0.86);
      drawCloud(ctx, 164, 18, 30, '#FFFFFF', 0.6);
    } else {
      drawCloud(ctx, 60, 34, 78, '#FFFFFF', 0.94);
      drawCloud(ctx, 542, 44, 70, '#FFFFFF', 0.88);
      drawCloud(ctx, 182, 22, 36, '#FFFFFF', 0.62);
      drawCloud(ctx, 424, 24, 32, '#FFFFFF', 0.62);
    }
    drawCloud(ctx, 68, ft + avail * 0.46, 62, '#FFFFFF', 0.9);
    drawCloud(ctx, 534, ft + avail * 0.42, 58, '#FFFFFF', 0.86);
    // White photo mats
    layout.slots.forEach((s) => {
      ctx.save();
      ctx.shadowColor = 'rgba(60,80,110,0.2)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = '#FFFFFF';
      roundRectPath(ctx, s.x - 7, s.y - 7, s.w + 14, s.h + 14, 28);
      ctx.fill();
      ctx.restore();
    });
    // Header
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    if (c) {
      setFont(ctx, 7.8, 700, 'sans');
      ctx.fillStyle = withAlpha(PK_INK, 0.72);
      spacedText(ctx, `PASTEL KOREA · ${dateShort}`, 300, 23, 2.2, 'center');
      fitText(ctx, title, 300, 52, 336, 27, 500, 'serif', { italic: true, color: PK_INK, align: 'center', min: 15 });
      drawBow(ctx, 104, 40, 11, PK_BLUSH, PK_DEEP, -0.16);
      drawSparkle(ctx, 488, 32, 8, '#FFFFFF', 0.2);
      drawSparkle(ctx, 500, 48, 4.5, PK_DEEP, 0.2);
    } else {
      setFont(ctx, 8.4, 700, 'sans');
      ctx.fillStyle = withAlpha(PK_INK, 0.72);
      spacedText(ctx, `PASTEL KOREA · ${dateShort}`, 300, 36, 2.6, 'center');
      fitText(ctx, title, 300, 80, 336, 34, 500, 'serif', { italic: true, color: PK_INK, align: 'center', min: 16 });
      drawBow(ctx, 98, 62, 14, PK_BLUSH, PK_DEEP, -0.16);
      drawSparkle(ctx, 492, 54, 10, '#FFFFFF', 0.2);
      drawSparkle(ctx, 508, 72, 5.5, PK_DEEP, 0.2);
      drawHeart(ctx, 480, 76, 5, PK_DEEP, -0.3);
    }
  },
  front(a) {
    const { ctx, D, layout, dateText, dateShort } = a;
    const c = compact(layout);
    const ft = footerTop(layout);
    const avail = D - ft;
    const r = a.frame.slotRadius;
    layout.slots.forEach((s) => {
      bandCorners(ctx, s, r, 7, '#FFFFFF', withAlpha(PK_INK, 0.16));
      strokeSlot(ctx, s, withAlpha(PK_INK, 0.16), 1.2, r);
    });
    // Tiny clasps on the seams between mats
    if (c) {
      for (let i = 1; i < layout.slots.length; i++) {
        const prev = layout.slots[i - 1];
        const y = prev.y + prev.h + 8;
        drawSparkle(ctx, 300, y, 7, PK_BLUSH, 0);
        drawSparkle(ctx, 300, y, 3, PK_DEEP, 0);
      }
    } else {
      drawSparkle(ctx, 300, 272, 7.5, PK_BLUSH, 0);
      drawSparkle(ctx, 300, 272, 3.2, PK_DEEP, 0);
      drawSparkle(ctx, 300, 580, 7.5, PK_BLUSH, 0);
      drawSparkle(ctx, 300, 580, 3.2, PK_DEEP, 0);
      drawHeart(ctx, 300, 422, 6.5, PK_BLUSH, 0, PK_DEEP, 1.2);
    }
    // Footer
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    if (avail >= 96) {
      fitText(ctx, dateText, 300, ft + 38, 330, 25, 500, 'serif', { italic: true, color: PK_INK, align: 'center', min: 14 });
      fillRect(ctx, 176, ft + 51, 88, 1, withAlpha(PK_INK, 0.3));
      fillRect(ctx, 336, ft + 51, 88, 1, withAlpha(PK_INK, 0.3));
      drawHeart(ctx, 300, ft + 51, 5, PK_DEEP, 0);
      setFont(ctx, 7.6, 700, 'sans');
      ctx.fillStyle = withAlpha(PK_INK, 0.68);
      spacedText(ctx, 'SEBUAH KENANGAN KECIL · POSEA', 300, ft + 80, 1.8, 'center');
    } else {
      fitText(ctx, dateText, 300, ft + 33, 330, 21, 500, 'serif', { italic: true, color: PK_INK, align: 'center', min: 13 });
      fillRect(ctx, 186, ft + 45, 88, 1, withAlpha(PK_INK, 0.3));
      fillRect(ctx, 326, ft + 45, 88, 1, withAlpha(PK_INK, 0.3));
      drawHeart(ctx, 300, ft + 45, 4.4, PK_DEEP, 0);
      setFont(ctx, 7, 700, 'sans');
      ctx.fillStyle = withAlpha(PK_INK, 0.68);
      spacedText(ctx, `POSEA · PASTEL KOREA · ${dateShort}`, 300, ft + 70, 1.6, 'center');
    }
  },
};

/* ------------------------------------------------------------------ */
/* 2. Seoul Diary                                                      */
/* ------------------------------------------------------------------ */
const SD_INK = '#323A4C';
const SD_ROSE = '#D97B86';

const seoulDiary: FrameDef = {
  id: 'seoul-diary',
  name: 'Seoul Diary',
  category: 'korea',
  categoryLabel: 'Korea',
  blurb: 'Halaman buku catatan bergaris dengan selotip washi dan centang kecil.',
  layouts: ['grid4', 'grid6'],
  primaryLayout: 'grid4',
  palettes: ['putih', 'sage', 'rose', 'champagne'],
  slotRadius: 6,
  sampleTitle: 'Seoul Diary',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateText } = a;
    const paper = mix('#FBF6EC', p.bg, 0.16);
    const top = layout.slots[0].y;
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 600, D);
    // Ruled notebook lines
    for (let y = 40; y < D - 12; y += 28) fillRect(ctx, 0, y, 600, 1, withAlpha('#8FA9CC', 0.42));
    // Pink margin rule + little binder holes
    fillRect(ctx, 22, 0, 1.4, D, withAlpha(SD_ROSE, 0.55));
    for (let y = 36; y < D - 20; y += 56) dot(ctx, 11, y, 3.4, withAlpha(SD_INK, 0.22));
    // Header
    setFont(ctx, 8.2, 600, 'mono');
    ctx.fillStyle = p.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    spacedText(ctx, 'CATATAN HARIAN', 38, 30, 1.6, 'left');
    ctx.fillStyle = withAlpha(SD_INK, 0.62);
    setFont(ctx, 8, 600, 'mono');
    ctx.textAlign = 'right';
    ctx.fillText(dateText.toUpperCase(), 564, 30);
    fitText(ctx, title, 36, 72, 352, 38, 500, 'serif', { italic: true, color: SD_INK, min: 18 });
    // Mini checklist
    const items = ['senyum', 'pose', 'kenangan'];
    items.forEach((label, i) => {
      const y = 42 + i * 16;
      checkbox(ctx, 424, y - 9.5, 11, withAlpha(SD_INK, 0.7), p.accent === '#B39A70' ? SD_ROSE : p.accent);
      setFont(ctx, 8.8, 500, 'mono');
      ctx.textAlign = 'left';
      ctx.fillStyle = withAlpha(SD_INK, 0.86);
      ctx.fillText(label, 442, y);
    });
    // Header divider
    fillRect(ctx, 22, top - 12, 566, 1.6, withAlpha(SD_INK, 0.42));
    fillRect(ctx, 22, top - 8, 566, 1, withAlpha(SD_INK, 0.22));
    // White pasted-photo mats
    layout.slots.forEach((s) => {
      ctx.save();
      ctx.shadowColor = 'rgba(50,45,35,0.18)';
      ctx.shadowBlur = 7;
      ctx.shadowOffsetY = 2.5;
      ctx.fillStyle = '#FFFDF8';
      roundRectPath(ctx, s.x - 6, s.y - 6, s.w + 12, s.h + 12, 8);
      ctx.fill();
      ctx.restore();
    });
  },
  front(a) {
    const { ctx, D, layout, palette: p, dateShort } = a;
    const tight = layout.id === 'grid6';
    const ft = footerTop(layout);
    const avail = D - ft;
    const tapes = [
      withAlpha('#9FC2AE', 0.82),
      withAlpha('#F0B4B2', 0.82),
      withAlpha('#F1D28C', 0.84),
      withAlpha(p.accent, 0.72),
      withAlpha('#B7C4E8', 0.82),
    ];
    const pats: TapePat[] = ['stripe', 'dot', 'grid', 'check'];
    layout.slots.forEach((s, i) => {
      const col = tapes[(i + (tight ? 1 : 0)) % tapes.length];
      const pat = pats[(i + (tight ? 2 : 0)) % pats.length];
      if (tight) {
        washi(ctx, s.x + 36, s.y + 2, 80, 20, col, -0.13, pat);
      } else {
        const right = i % 2 === 1;
        washi(ctx, right ? s.x + s.w - 42 : s.x + 42, s.y + 3, 84, 22, col, right ? 0.13 : -0.13, pat);
      }
      strokeSlot(ctx, s, withAlpha(SD_INK, 0.22), 1, a.frame.slotRadius);
    });
    // Footer note
    dashedLine(ctx, 36, 566, ft + 8, withAlpha(SD_INK, 0.36), 1, [3, 4]);
    const size = tight ? 20 : 23;
    const base = tight ? ft + 42 : ft + 46;
    sketchHeart(ctx, 52, base - 7, tight ? 9 : 10.5, SD_ROSE, 2);
    fitText(ctx, 'hari yang manis untuk diingat', 74, base, tight ? 306 : 320, size, 500, 'serif', {
      italic: true,
      color: SD_INK,
      min: 13,
    });
    setFont(ctx, tight ? 7.8 : 8.3, 600, 'mono');
    ctx.fillStyle = withAlpha(SD_INK, 0.68);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(ellipsize(ctx, `HAL. 01 · ${dateShort}`, 130), 566, base - 2);
    drawSparkle(ctx, 430, tight ? base - 14 : base - 16, 4.5, p.accent, 0);
    drawSparkle(ctx, 444, tight ? base - 2 : base - 3, 2.5, SD_ROSE, 0);
    if (avail >= 88) dashedLine(ctx, 36, 566, ft + 62, withAlpha(SD_INK, 0.24), 1, [3, 4]);
  },
};

/* ------------------------------------------------------------------ */
/* 3. Sakura                                                           */
/* ------------------------------------------------------------------ */

function petalPath(ctx: Ctx, s: number): void {
  ctx.beginPath();
  ctx.moveTo(0, s * 0.5);
  ctx.bezierCurveTo(-s * 0.62, s * 0.22, -s * 0.62, -s * 0.36, -s * 0.18, -s * 0.5);
  ctx.lineTo(0, -s * 0.32);
  ctx.lineTo(s * 0.18, -s * 0.5);
  ctx.bezierCurveTo(s * 0.62, -s * 0.36, s * 0.62, s * 0.22, 0, s * 0.5);
  ctx.closePath();
}

function drawPetal(ctx: Ctx, x: number, y: number, s: number, rot: number, color: string, alpha = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  petalPath(ctx, s);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

/** Five-petal sakura blossom with notched petals and a tiny stamen ring. */
function drawSakura(ctx: Ctx, x: number, y: number, r: number, rot: number, petal: string, center: string, alpha = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 5);
    ctx.translate(0, -r * 0.58);
    petalPath(ctx, r);
    ctx.fillStyle = petal;
    ctx.fill();
    ctx.strokeStyle = withAlpha(center, 0.32);
    ctx.lineWidth = Math.max(0.6, r * 0.035);
    ctx.beginPath();
    ctx.moveTo(0, r * 0.32);
    ctx.lineTo(0, r * 0.08);
    ctx.stroke();
    ctx.restore();
  }
  dot(ctx, 0, 0, r * 0.2, center);
  ctx.fillStyle = withAlpha('#A94762', 0.7);
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI) / 3 + 0.3;
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * r * 0.3, Math.sin(ang) * r * 0.3, Math.max(0.55, r * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function twig(ctx: Ctx, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, width: number, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.stroke();
  ctx.restore();
}

const SK_BRANCH = '#7B5B5E';
const SK_P1 = '#F8C6D0';
const SK_P2 = '#F2A6B9';
const SK_P3 = '#FDE0E4';
const SK_CORE = '#D66A85';

const sakura: FrameDef = {
  id: 'sakura',
  name: 'Sakura',
  category: 'korea',
  categoryLabel: 'Korea',
  blurb: 'Cahaya jendela merah muda dengan dahan sakura dan kelopak yang beterbangan.',
  layouts: ['strip3', 'polaroid1'],
  primaryLayout: 'strip3',
  palettes: ['rose', 'putih', 'champagne', 'sage'],
  slotRadius: 16,
  sampleTitle: 'Sakura',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort } = a;
    const isPolaroid = layout.id === 'polaroid1';
    const ft = footerTop(layout);
    const paper = mix('#FBEDE9', p.bg, 0.2);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 600, D);
    // Window light falling diagonally across the page
    const g = ctx.createLinearGradient(0, 0, 600, D);
    g.addColorStop(0, 'rgba(255,255,255,0.62)');
    g.addColorStop(0.42, 'rgba(255,255,255,0.08)');
    g.addColorStop(1, 'rgba(255,238,234,0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 600, D);
    // Soft shoji lattice, barely there
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 5;
    for (let x = 40; x < 600; x += 130) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x - 60, isPolaroid ? 120 : 150);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, isPolaroid ? 70 : 96);
    ctx.lineTo(600, isPolaroid ? 20 : 46);
    ctx.stroke();
    ctx.restore();
    dot(ctx, 48, 26, 96, withAlpha('#F7C3CE', 0.32));
    dot(ctx, 566, D - 30, 120, withAlpha('#F7C3CE', 0.28));

    if (!isPolaroid) {
      // Header: title on the left, branch sweeping in from the top right
      setFont(ctx, 8, 600, 'mono');
      ctx.fillStyle = '#B5637A';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, `SAKURA · ${dateShort}`, 36, 26, 2, 'left');
      fitText(ctx, title, 36, 50, 332, 30, 500, 'serif', { italic: true, color: '#4B3438', min: 16 });
      twig(ctx, 606, 10, 528, 12, 430, 46, 5, SK_BRANCH);
      twig(ctx, 556, 20, 540, 2, 500, 4, 3, SK_BRANCH);
      twig(ctx, 498, 32, 478, 24, 458, 32, 2.6, SK_BRANCH);
      twig(ctx, 588, 18, 574, 36, 548, 50, 3, SK_BRANCH);
      dot(ctx, 468, 27, 3.2, '#E98FA6');
      dot(ctx, 556, 50, 3, '#E98FA6');
      drawSakura(ctx, 444, 47, 18, 0.3, SK_P1, SK_CORE);
      drawSakura(ctx, 502, 10, 12, 0.8, SK_P3, SK_CORE);
      drawSakura(ctx, 558, 24, 10, 0.15, SK_P2, SK_CORE);
      drawPetal(ctx, 404, 26, 13, 0.7, SK_P2, 0.92);
      drawPetal(ctx, 384, 54, 9, -0.4, SK_P1, 0.85);
      // Footer branch, bottom left
      twig(ctx, -6, D - 12, 54, D - 66, 140, D - 56, 5, SK_BRANCH);
      twig(ctx, 98, D - 64, 90, D - 44, 72, D - 34, 3, SK_BRANCH);
      drawSakura(ctx, 122, D - 62, 16, 0.2, SK_P1, SK_CORE);
      drawSakura(ctx, 166, D - 52, 10, 0.9, SK_P2, SK_CORE);
      dot(ctx, 74, D - 32, 3.2, '#E98FA6');
      drawSakura(ctx, 560, ft + 46, 10, 0.5, SK_P3, SK_CORE, 0.95);
      // Footer copy
      fitText(ctx, a.dateText, 368, ft + 44, 310, 24, 500, 'serif', {
        italic: true,
        color: '#4B3438',
        align: 'center',
        min: 13,
      });
      setFont(ctx, 7.6, 600, 'sans');
      ctx.fillStyle = withAlpha('#4B3438', 0.66);
      spacedText(ctx, 'POSEA STUDIO · SAKURA', 368, ft + 68, 2, 'center');
    } else {
      // Polaroid: branch along the bottom left of the caption area
      twig(ctx, -8, D - 10, 50, D - 86, 178, D - 72, 6, SK_BRANCH);
      twig(ctx, 44, D - 64, 66, D - 108, 104, D - 122, 4, SK_BRANCH);
      twig(ctx, 122, D - 76, 142, D - 96, 128, D - 116, 3, SK_BRANCH);
      drawSakura(ctx, 150, D - 78, 19, 0.25, SK_P1, SK_CORE);
      drawSakura(ctx, 98, D - 124, 13, 0.7, SK_P3, SK_CORE);
      drawSakura(ctx, 200, D - 64, 10, 0.1, SK_P2, SK_CORE);
      drawSakura(ctx, 48, D - 52, 10, 0.5, SK_P2, SK_CORE);
      drawSakura(ctx, 128, D - 116, 8, 0.9, SK_P1, SK_CORE);
      dot(ctx, 76, D - 36, 3.4, '#E98FA6');
      // Caption block on the right
      fitText(ctx, title, 386, ft + 62, 312, 34, 500, 'serif', {
        italic: true,
        color: '#4B3438',
        align: 'center',
        min: 17,
      });
      fillRect(ctx, 344, ft + 76, 84, 1, withAlpha('#B5637A', 0.5));
      drawSakura(ctx, 386, ft + 76, 7.5, 0.3, SK_P2, SK_CORE);
      fitText(ctx, a.dateText, 386, ft + 104, 300, 22, 500, 'serif', {
        italic: true,
        color: '#4B3438',
        align: 'center',
        min: 13,
      });
      setFont(ctx, 7.6, 600, 'sans');
      ctx.fillStyle = withAlpha('#4B3438', 0.66);
      spacedText(ctx, 'POSEA STUDIO · SAKURA', 386, ft + 132, 2, 'center');
      drawSakura(ctx, 562, ft + 42, 11, 0.4, SK_P2, SK_CORE, 0.95);
    }
  },
  front(a) {
    const { ctx, D, layout } = a;
    const isPolaroid = layout.id === 'polaroid1';
    const r = a.frame.slotRadius;
    const rand = seeded(`${a.title}-sakura-${layout.id}`);
    const cols = [SK_P1, SK_P3, SK_P2, '#FFF6F7'];
    layout.slots.forEach((s, i) => {
      strokeSlot(ctx, s, withAlpha('#A8566D', 0.32), 1.2, r);
      const colsN = isPolaroid ? 7 : 3;
      for (let k = 0; k < colsN; k++) {
        // Drift petals along the slot edges so faces stay readable
        const side = (i + k) % 4;
        const jx = (rand() - 0.5) * 46;
        const jy = (rand() - 0.5) * 30;
        let px = s.x + 28 + rand() * (s.w - 56);
        let py = s.y + 22 + rand() * 16;
        if (side === 1) {
          px = s.x + s.w - 26 - rand() * 20;
          py = s.y + 34 + rand() * (s.h - 68);
        } else if (side === 2) {
          py = s.y + s.h - 20 - rand() * 14;
        } else if (side === 3) {
          px = s.x + 26 + rand() * 22;
          py = s.y + 36 + rand() * (s.h - 72);
        }
        const size = 12 + rand() * 7;
        drawPetal(ctx, px + jx * 0.3, py + jy * 0.3, size, rand() * Math.PI * 2, cols[(i + k) % cols.length], 0.9);
      }
    });
    // Petals drifting through the gutters
    if (!isPolaroid) {
      for (let i = 1; i < layout.slots.length; i++) {
        const gy = layout.slots[i].y - 8;
        for (let k = 0; k < 4; k++) {
          drawPetal(
            ctx,
            70 + rand() * 460,
            gy + (rand() - 0.5) * 10,
            10 + rand() * 6,
            rand() * Math.PI * 2,
            cols[(i + k) % cols.length],
            0.92,
          );
        }
      }
      drawSakura(ctx, 388, 76, 13, 0.4, SK_P1, SK_CORE, 0.96);
      drawSakura(ctx, 46, D - 8, 12, 0.7, SK_P3, SK_CORE, 0.95);
    } else {
      const s = layout.slots[0];
      drawSakura(ctx, s.x + s.w - 30, s.y + 34, 17, 0.35, SK_P1, SK_CORE, 0.96);
      drawSakura(ctx, s.x + 36, s.y + s.h - 36, 14, 0.8, SK_P3, SK_CORE, 0.95);
      drawPetal(ctx, 300, 24, 15, 0.5, SK_P2, 0.92);
      drawPetal(ctx, 236, 676, 13, 1.1, SK_P1, 0.9);
      drawPetal(ctx, 562, 650, 13, -0.5, SK_P2, 0.9);
    }
  },
};

/* ------------------------------------------------------------------ */
/* 4. Kafe Susu                                                        */
/* ------------------------------------------------------------------ */
const KM_BLUE = '#4E86D8';
const KM_DEEP = '#2C5596';
const KM_CREAM = '#FFF8EA';
const KM_BUTTER = '#F6D27A';

/** Round "FRESH MILK" seal: arched caps, inner ring and a little milk drop. */
function milkBadge(ctx: Ctx, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  dot(ctx, 0, 0, r, KM_BLUE);
  ctx.strokeStyle = withAlpha(KM_CREAM, 0.85);
  ctx.lineWidth = Math.max(1.4, r * 0.035);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
  ctx.stroke();
  dot(ctx, 0, 0, r * 0.85, KM_CREAM);
  arcText(ctx, 'FRESH MILK', 0, 0, r * 0.64, -Math.PI / 2, r * 0.2, 800, KM_DEEP, r * 0.02);
  dot(ctx, -r * 0.64, r * 0.2, r * 0.04, KM_BLUE);
  dot(ctx, r * 0.64, r * 0.2, r * 0.04, KM_BLUE);
  drawDrop(ctx, 0, -r * 0.04, r * 0.23, KM_BLUE, KM_CREAM);
  setFont(ctx, r * 0.135, 800, 'sans');
  ctx.fillStyle = KM_BLUE;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SUSU SEGAR', 0, r * 0.52);
  ctx.restore();
}

function cowSpot(ctx: Ctx, x: number, y: number, s: number, color: string, rot = 0, alpha = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-s * 0.9, -s * 0.1);
  ctx.bezierCurveTo(-s * 0.8, -s * 0.7, -s * 0.1, -s * 0.85, s * 0.35, -s * 0.55);
  ctx.bezierCurveTo(s * 0.9, -s * 0.4, s * 1.0, s * 0.2, s * 0.55, s * 0.5);
  ctx.bezierCurveTo(s * 0.2, s * 0.9, -s * 0.5, s * 0.75, -s * 0.75, s * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Pill label with tracked caps text. */
function labelStrip(ctx: Ctx, x: number, y: number, w: number, h: number, bg: string, fg: string, text: string): void {
  fillRect(ctx, x, y, w, h, bg, h / 2);
  setFont(ctx, h * 0.42, 800, 'sans');
  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  spacedText(ctx, text, x + w / 2, y + h / 2 + 0.6, 1.2, 'center');
  ctx.textBaseline = 'alphabetic';
}

const kafeSusu: FrameDef = {
  id: 'kafe-susu',
  name: 'Kafe Susu',
  category: 'korea',
  categoryLabel: 'Korea',
  blurb: 'Kertas susu krem dan biru dengan stempel FRESH MILK serta bercak sapi lucu.',
  layouts: ['polaroid1', 'grid4'],
  primaryLayout: 'polaroid1',
  palettes: ['putih', 'champagne', 'sage', 'rose'],
  slotRadius: 14,
  sampleTitle: 'Kafe Susu',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort } = a;
    const isPolaroid = layout.id === 'polaroid1';
    const ft = footerTop(layout);
    const paper = mix('#FBF3E3', p.bg, 0.1);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 600, D);
    // Carton outline
    roundRectPath(ctx, 7.5, 7.5, 585, D - 15, 18);
    ctx.strokeStyle = KM_BLUE;
    ctx.lineWidth = 3;
    ctx.stroke();
    roundRectPath(ctx, 14, 14, 572, D - 28, 12);
    ctx.strokeStyle = withAlpha(KM_BLUE, 0.35);
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Cow spots tucked into margins
    if (isPolaroid) {
      cowSpot(ctx, 28, D - 22, 17, withAlpha(KM_BLUE, 0.9), 0.3);
      cowSpot(ctx, 582, D - 26, 12, withAlpha(KM_BLUE, 0.75), -0.4);
      cowSpot(ctx, 580, ft + 22, 12, withAlpha(KM_BLUE, 0.75), -0.4);
      cowSpot(ctx, 24, 26, 12, withAlpha(KM_BLUE, 0.8), 0.6);
      cowSpot(ctx, 578, 578, 10, withAlpha(KM_BLUE, 0.7), 0.2);
    } else {
      cowSpot(ctx, 568, 22, 18, withAlpha(KM_BLUE, 0.88), 0.4);
      cowSpot(ctx, 22, 430, 10, withAlpha(KM_BLUE, 0.7), 0.2);
      cowSpot(ctx, 580, 330, 11, withAlpha(KM_BLUE, 0.7), -0.3);
      cowSpot(ctx, 40, ft + 66, 17, withAlpha(KM_BLUE, 0.85), 0.2);
      cowSpot(ctx, 568, ft + 24, 12, withAlpha(KM_BLUE, 0.75), -0.2);
      // Header
      milkBadge(ctx, 72, 60, 36);
      setFont(ctx, 9, 800, 'sans');
      ctx.fillStyle = KM_BLUE;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, 'KAFE SUSU · SUSU SEGAR', 122, 36, 1.8, 'left');
      fitText(ctx, title, 122, 78, 322, 38, 800, 'sans', { color: KM_DEEP, min: 18 });
      // Date tag
      ctx.save();
      ctx.translate(510, 58);
      ctx.rotate(0.05);
      fillRect(ctx, -52, -13, 104, 26, KM_BUTTER, 8);
      setFont(ctx, 9, 800, 'sans');
      ctx.fillStyle = KM_DEEP;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(dateShort, 0, 0.8);
      ctx.restore();
    }
  },
  front(a) {
    const { ctx, layout, dateText, dateShort } = a;
    const isPolaroid = layout.id === 'polaroid1';
    const ft = footerTop(layout);
    const r = a.frame.slotRadius;
    layout.slots.forEach((s, i) => {
      strokeSlot(ctx, s, KM_BLUE, 2.4, r);
      // Batch number chip
      const cx = s.x + 22;
      const cy = s.y + s.h - 22;
      dot(ctx, cx, cy, 14, KM_BLUE);
      ctx.strokeStyle = KM_CREAM;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.stroke();
      setFont(ctx, 10, 800, 'sans');
      ctx.fillStyle = KM_CREAM;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`0${i + 1}`, cx, cy + 0.6);
      ctx.textBaseline = 'alphabetic';
    });
    if (isPolaroid) {
      const s = layout.slots[0];
      // Tiny drops resting on the photo corners
      drawDrop(ctx, s.x + s.w - 28, s.y + 30, 9, KM_BLUE, KM_CREAM);
      drawDrop(ctx, s.x + s.w - 44, s.y + 44, 5, withAlpha(KM_BLUE, 0.7), KM_CREAM);
      // Caption block
      setFont(ctx, 9, 800, 'sans');
      ctx.fillStyle = KM_BLUE;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, 'KAFE SUSU · SUSU SEGAR', 42, ft + 32, 1.8, 'left');
      fitText(ctx, a.title, 40, ft + 78, 312, 42, 800, 'sans', { color: KM_DEEP, min: 20 });
      labelStrip(ctx, 40, ft + 92, 272, 26, KM_BLUE, KM_CREAM, 'FRESH MILK · 100% SEGAR');
      setFont(ctx, 10.5, 700, 'sans');
      ctx.fillStyle = withAlpha(KM_DEEP, 0.82);
      ctx.textAlign = 'left';
      ctx.fillText(ellipsize(ctx, dateText, 250), 42, ft + 142);
      dot(ctx, 42 + Math.min(250, ctx.measureText(dateText).width + 18), ft + 138, 3, KM_BUTTER);
      milkBadge(ctx, 506, ft + 86, 50);
    } else {
      labelStrip(ctx, 168, ft + 20, 264, 26, KM_BLUE, KM_CREAM, 'FRESH MILK · SUSU SEGAR');
      setFont(ctx, 10, 800, 'sans');
      ctx.fillStyle = KM_DEEP;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, `${dateText.toUpperCase()} · ${dateShort}`, 300, ft + 68, 1.2, 'center');
    }
  },
};

/* ------------------------------------------------------------------ */
/* 5. Surat Cinta                                                      */
/* ------------------------------------------------------------------ */
const SC_PAPER = '#FCF5E9';
const SC_INK = '#3B2B2E';
const SC_RED = '#C9565A';
const SC_BLUE = '#3F63B8';
const SC_SEAL = '#B4525C';
const SC_SEAL_LIGHT = '#C96A72';

/** Classic airmail border: alternating red/blue diagonal stripes clipped to the edge band. */
function airmailBorder(ctx: Ctx, D: number, band: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 600, D);
  ctx.rect(band, band, 600 - band * 2, D - band * 2);
  ctx.clip('evenodd');
  ctx.fillStyle = '#FBF4E6';
  ctx.fillRect(0, 0, 600, D);
  const diag = Math.hypot(600, D);
  ctx.translate(300, D / 2);
  ctx.rotate(-Math.PI / 4);
  for (let x = -diag; x < diag; x += 22) {
    ctx.fillStyle = SC_RED;
    ctx.fillRect(x, -diag, 7, diag * 2);
    ctx.fillStyle = SC_BLUE;
    ctx.fillRect(x + 11, -diag, 7, diag * 2);
  }
  ctx.restore();
}

/** Postage stamp with perforated edges and a tiny original landscape. */
function postageStamp(ctx: Ctx, cx: number, cy: number, w: number, h: number, rot: number, paper: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.shadowColor = 'rgba(60,40,30,0.22)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#FFFDF8';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  const m = 4.5;
  ctx.fillStyle = '#F7D6D8';
  ctx.fillRect(-w / 2 + m, -h / 2 + m, w - 2 * m, h - 2 * m);
  dot(ctx, w * 0.16, -h * 0.17, w * 0.1, '#FFF3E2');
  ctx.fillStyle = '#A7C3B3';
  ctx.beginPath();
  ctx.moveTo(-w / 2 + m, h / 2 - m);
  ctx.lineTo(-w / 2 + m, h * 0.1);
  ctx.quadraticCurveTo(-w * 0.08, -h * 0.08, w / 2 - m, h * 0.18);
  ctx.lineTo(w / 2 - m, h / 2 - m);
  ctx.closePath();
  ctx.fill();
  drawHeart(ctx, -w * 0.08, -h * 0.1, w * 0.19, SC_RED, -0.12);
  setFont(ctx, w * 0.2, 700, 'serif');
  ctx.fillStyle = '#FFFDF8';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('P', -w / 2 + m + 2.5, h / 2 - m - 2);
  // Perforation bites
  for (let i = 0; i <= 6; i++) {
    dot(ctx, -w / 2 + (i * w) / 6, -h / 2, 2.5, paper);
    dot(ctx, -w / 2 + (i * w) / 6, h / 2, 2.5, paper);
  }
  for (let i = 0; i <= 7; i++) {
    dot(ctx, -w / 2, -h / 2 + (i * h) / 7, 2.5, paper);
    dot(ctx, w / 2, -h / 2 + (i * h) / 7, 2.5, paper);
  }
  ctx.restore();
}

/** Double-ring postmark with three wavy cancellation lines running to the right. */
function postmark(ctx: Ctx, cx: number, cy: number, r: number, color: string, waves = 54): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = color;
  setFont(ctx, r * 0.34, 700, 'sans');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('POSEA', cx, cy - r * 0.12);
  setFont(ctx, r * 0.2, 600, 'mono');
  ctx.fillText('STUDIO', cx, cy + r * 0.24);
  const x0 = cx + r * 0.98;
  ctx.lineWidth = 1.5;
  for (const k of [-1, 0, 1]) {
    const yy = cy + k * r * 0.32;
    ctx.beginPath();
    ctx.moveTo(x0, yy);
    let up = k !== 0;
    for (let x = x0; x < x0 + waves; x += 6) {
      ctx.quadraticCurveTo(x + 1.5, yy + (up ? -3.4 : 3.4), x + 3, yy);
      up = !up;
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Scalloped wax seal with an embossed heart. */
function waxSeal(ctx: Ctx, x: number, y: number, r: number, deep: string, light: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = 'rgba(60,25,30,0.3)';
  ctx.shadowBlur = r * 0.22;
  ctx.shadowOffsetY = r * 0.1;
  const n = 16;
  ctx.beginPath();
  for (let i = 0; i <= n * 2; i++) {
    const a = (i * Math.PI) / n - 0.25;
    const rr = i % 2 === 0 ? r : r * 0.88;
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = deep;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  dot(ctx, 0, 0, r * 0.68, light);
  ctx.strokeStyle = withAlpha('#FFFFFF', 0.32);
  ctx.lineWidth = Math.max(1, r * 0.035);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
  ctx.stroke();
  heartPath(ctx, 0, -r * 0.05, r * 0.36);
  ctx.fillStyle = deep;
  ctx.fill();
  ctx.strokeStyle = withAlpha('#FFFFFF', 0.42);
  ctx.lineWidth = Math.max(1, r * 0.04);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-r * 0.1, -r * 0.05, r * 0.2, Math.PI * 0.95, Math.PI * 1.45);
  ctx.stroke();
  ctx.strokeStyle = withAlpha('#FFFFFF', 0.26);
  ctx.lineWidth = Math.max(1, r * 0.05);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.8, Math.PI * 1.08, Math.PI * 1.36);
  ctx.stroke();
  ctx.restore();
}

const suratCinta: FrameDef = {
  id: 'surat-cinta',
  name: 'Surat Cinta',
  category: 'korea',
  categoryLabel: 'Korea',
  blurb: 'Surat cinta berbingkai aerogram dengan perangko, cap pos, dan segel lilin.',
  layouts: ['strip3', 'polaroid1'],
  primaryLayout: 'strip3',
  palettes: ['putih', 'rose', 'champagne', 'sage'],
  slotRadius: 8,
  sampleTitle: 'Surat Cinta',
  back(a) {
    const { ctx, D, layout, palette: p } = a;
    const isPolaroid = layout.id === 'polaroid1';
    const ft = footerTop(layout);
    const paper = mix(SC_PAPER, p.bg, 0.14);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 600, D);
    // Fold creases of a letter that traveled in an envelope
    const folds = isPolaroid ? [ft + 30] : [D / 3, (D * 2) / 3];
    folds.forEach((y) => {
      fillRect(ctx, 0, y, 600, 1, withAlpha(SC_INK, 0.09));
      fillRect(ctx, 0, y + 1, 600, 1, 'rgba(255,255,255,0.5)');
    });
    // Faint watermark heart in the caption area
    if (isPolaroid) {
      sketchHeart(ctx, 318, ft + 86, 34, withAlpha(SC_RED, 0.1), 3);
    }
    // Inner hairline rules
    ctx.strokeStyle = withAlpha(SC_INK, 0.28);
    ctx.lineWidth = 1;
    ctx.strokeRect(20.5, 20.5, 559, D - 41);
    ctx.strokeStyle = withAlpha(SC_RED, 0.35);
    ctx.strokeRect(24.5, 24.5, 551, D - 49);
    airmailBorder(ctx, D, 12);
    if (!isPolaroid) {
      const w = (() => {
        setFont(ctx, 31, 500, 'serif', true);
        return ctx.measureText('Untukmu,').width;
      })();
      setFont(ctx, 8.4, 600, 'mono');
      ctx.fillStyle = SC_RED;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, `SURAT CINTA · ${a.dateShort}`, 38, 38, 1.8, 'left');
      setFont(ctx, 31, 500, 'serif', true);
      ctx.fillStyle = SC_INK;
      ctx.fillText('Untukmu,', 36, 64);
      if (38 + w + 12 < 470) {
        setFont(ctx, 9, 600, 'mono');
        ctx.fillStyle = withAlpha(SC_INK, 0.78);
        ctx.fillText(ellipsize(ctx, a.title.toUpperCase(), 468 - (38 + w + 12)), 38 + w + 12, 62);
      }
    }
  },
  front(a) {
    const { ctx, layout, palette: p, title, dateText, dateShort } = a;
    const isPolaroid = layout.id === 'polaroid1';
    const ft = footerTop(layout);
    const paper = mix(SC_PAPER, p.bg, 0.14);
    layout.slots.forEach((s) => {
      strokeSlot(ctx, s, withAlpha(SC_INK, 0.3), 1.2, a.frame.slotRadius);
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1;
      roundRectPath(ctx, s.x + 4, s.y + 4, s.w - 8, s.h - 8, Math.max(2, a.frame.slotRadius - 3.5));
      ctx.stroke();
      ctx.restore();
    });
    if (isPolaroid) {
      // Caption: handwritten-style salutation and signature
      fitText(ctx, 'Dengan sayang,', 42, ft + 46, 300, 22, 500, 'serif', {
        italic: true,
        color: withAlpha(SC_INK, 0.82),
        min: 14,
      });
      const size = fitText(ctx, title, 42, ft + 90, 366, 38, 600, 'serif', { italic: true, color: SC_INK, min: 19 });
      setFont(ctx, size, 600, 'serif', true);
      const tw = Math.min(366, ctx.measureText(title).width);
      ctx.strokeStyle = withAlpha(SC_RED, 0.55);
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(42, ft + 100);
      ctx.quadraticCurveTo(42 + tw * 0.5, ft + 107, 42 + tw + 10, ft + 98);
      ctx.quadraticCurveTo(42 + tw + 18, ft + 96, 42 + tw + 22, ft + 100);
      ctx.stroke();
      setFont(ctx, 9, 600, 'mono');
      ctx.fillStyle = withAlpha(SC_INK, 0.7);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, `${dateText.toUpperCase()} · ${dateShort}`, 42, ft + 126, 1.2, 'left');
      setFont(ctx, 7.6, 600, 'mono');
      ctx.fillStyle = withAlpha(SC_INK, 0.55);
      spacedText(ctx, 'SEBUAH SURAT KECIL UNTUK DIKENANG', 42, ft + 146, 1.4, 'left');
      drawHeart(ctx, 52, ft + 70, 4.5, SC_RED, -0.2);
      drawHeart(ctx, 64, ft + 62, 3, SC_RED, 0.2);
      // Stamp, postmark, seal
      postageStamp(ctx, 542, ft + 44, 48, 58, 0.06, paper);
      postmark(ctx, 484, ft + 50, 17, withAlpha(SC_BLUE, 0.55), 46);
      waxSeal(ctx, 522, ft + 116, 38, SC_SEAL, SC_SEAL_LIGHT);
    } else {
      fillRect(ctx, 38, ft + 14, 372, 1, withAlpha(SC_INK, 0.2));
      drawSparkle(ctx, 300, ft + 14, 4, SC_RED, 0);
      // Salutation and signature in the footer
      fitText(ctx, 'Dengan sayang,', 38, ft + 34, 260, 18, 500, 'serif', {
        italic: true,
        color: withAlpha(SC_INK, 0.82),
        min: 12,
      });
      fitText(ctx, title, 38, ft + 61, 372, 29, 600, 'serif', { italic: true, color: SC_INK, min: 15 });
      setFont(ctx, 8, 600, 'mono');
      ctx.fillStyle = withAlpha(SC_INK, 0.68);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, dateText.toUpperCase(), 38, ft + 80, 1, 'left');
      drawHeart(ctx, 420, ft + 56, 5, SC_RED, -0.25);
      drawHeart(ctx, 434, ft + 44, 3.6, SC_RED, 0.25);
      // Stamp + postmark in the header
      postageStamp(ctx, 544, 38, 44, 54, 0.06, paper);
      postmark(ctx, 488, 44, 16, withAlpha(SC_BLUE, 0.55), 44);
      // Wax seal in the footer
      waxSeal(ctx, 522, ft + 46, 30, SC_SEAL, SC_SEAL_LIGHT);
    }
  },
};

/* ------------------------------------------------------------------ */
/* 6. Stiker Acak                                                      */
/* ------------------------------------------------------------------ */
const ST_OUT = '#4A3B36';
const ST_WHITE = '#FFFFFF';
const ST_FILL = ['#FFD46B', '#F7A9BC', '#9FD0F5', '#A9E0C4', '#C9B8F0', '#F58E7E', '#FFE7C2'];
const ST_SHADE = ['#F0B94A', '#E07F99', '#73B0E0', '#7CC3A3', '#A692DC', '#E06E62', '#F3CBA0'];

type StickerKind = 'smiley' | 'daisy' | 'star' | 'bow' | 'sparkle' | 'heart' | 'wow' | 'cute';
type Placement = [StickerKind, number, number, number, number, number];

function beginSticker(ctx: Ctx, x: number, y: number, s: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(60,40,30,0.28)';
  ctx.shadowBlur = Math.max(4, s * 0.3);
  ctx.shadowOffsetY = Math.max(2, s * 0.1);
}

function clearShadow(ctx: Ctx): void {
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}

function stSmiley(ctx: Ctx, x: number, y: number, s: number, rot: number, fill: string): void {
  beginSticker(ctx, x, y, s, rot);
  ctx.lineWidth = s * 0.3;
  ctx.strokeStyle = ST_WHITE;
  ctx.fillStyle = ST_WHITE;
  ctx.beginPath();
  ctx.arc(0, 0, s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  clearShadow(ctx);
  dot(ctx, 0, 0, s, fill);
  ctx.strokeStyle = ST_OUT;
  ctx.lineWidth = Math.max(1.5, s * 0.11);
  ctx.beginPath();
  ctx.arc(0, 0, s, 0, Math.PI * 2);
  ctx.stroke();
  dot(ctx, -s * 0.34, -s * 0.16, s * 0.11, ST_OUT);
  dot(ctx, s * 0.34, -s * 0.16, s * 0.11, ST_OUT);
  dot(ctx, -s * 0.58, s * 0.16, s * 0.14, 'rgba(240,120,140,0.55)');
  dot(ctx, s * 0.58, s * 0.16, s * 0.14, 'rgba(240,120,140,0.55)');
  ctx.strokeStyle = ST_OUT;
  ctx.lineWidth = Math.max(1.5, s * 0.11);
  ctx.beginPath();
  ctx.arc(0, s * 0.04, s * 0.46, Math.PI * 0.16, Math.PI * 0.84);
  ctx.stroke();
  ctx.restore();
}

function daisyPetals(ctx: Ctx, s: number): void {
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.56, s * 0.3, s * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
}

function stDaisy(ctx: Ctx, x: number, y: number, s: number, rot: number, petal: string, center: string): void {
  beginSticker(ctx, x, y, s * 1.2, rot);
  ctx.fillStyle = ST_WHITE;
  ctx.strokeStyle = ST_WHITE;
  ctx.lineWidth = s * 0.3;
  daisyPetals(ctx, s);
  clearShadow(ctx);
  ctx.fillStyle = petal;
  ctx.strokeStyle = ST_OUT;
  ctx.lineWidth = Math.max(1.4, s * 0.085);
  daisyPetals(ctx, s);
  dot(ctx, 0, 0, s * 0.37, center);
  ctx.strokeStyle = ST_OUT;
  ctx.lineWidth = Math.max(1.4, s * 0.085);
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.37, 0, Math.PI * 2);
  ctx.stroke();
  dot(ctx, -s * 0.1, -s * 0.1, s * 0.07, 'rgba(255,255,255,0.6)');
  ctx.restore();
}

function stStar(ctx: Ctx, x: number, y: number, s: number, rot: number, fill: string): void {
  beginSticker(ctx, x, y, s, rot);
  drawStar(ctx, 0, 0, s, ST_WHITE, 0, 0.48, ST_WHITE, s * 0.42);
  clearShadow(ctx);
  drawStar(ctx, 0, 0, s, fill, 0, 0.48, ST_OUT, Math.max(1.5, s * 0.11));
  dot(ctx, -s * 0.13, -s * 0.12, s * 0.09, 'rgba(255,255,255,0.6)');
  ctx.restore();
}

function stHeart(ctx: Ctx, x: number, y: number, s: number, rot: number, fill: string): void {
  beginSticker(ctx, x, y, s * 1.3, rot);
  drawHeart(ctx, 0, 0, s, ST_WHITE, 0, ST_WHITE, s * 0.44);
  clearShadow(ctx);
  drawHeart(ctx, 0, 0, s, fill, 0, ST_OUT, Math.max(1.5, s * 0.12));
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = Math.max(1.2, s * 0.1);
  ctx.beginPath();
  ctx.arc(-s * 0.42, -s * 0.26, s * 0.26, Math.PI * 0.95, Math.PI * 1.42);
  ctx.stroke();
  ctx.restore();
}

function stSparkle(ctx: Ctx, x: number, y: number, s: number, rot: number, fill: string): void {
  beginSticker(ctx, x, y, s * 1.2, rot);
  drawSparkle(ctx, 0, 0, s, ST_WHITE, 0, ST_WHITE, s * 0.38);
  clearShadow(ctx);
  drawSparkle(ctx, 0, 0, s, fill, 0, ST_OUT, Math.max(1.2, s * 0.1));
  ctx.restore();
}

function stBow(ctx: Ctx, x: number, y: number, s: number, rot: number, fill: string, shade: string): void {
  beginSticker(ctx, x, y, s * 1.4, rot);
  drawBow(ctx, 0, 0, s, ST_WHITE, ST_WHITE, 0, [ST_WHITE, s * 0.42]);
  clearShadow(ctx);
  drawBow(ctx, 0, 0, s, fill, shade, 0, [ST_OUT, Math.max(1.5, s * 0.1)]);
  ctx.strokeStyle = withAlpha(shade, 0.9);
  ctx.lineWidth = Math.max(1.1, s * 0.06);
  ctx.lineCap = 'round';
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(d * s * 0.2, -s * 0.03);
    ctx.quadraticCurveTo(d * s * 0.52, -s * 0.22, d * s * 0.8, -s * 0.15);
    ctx.stroke();
  }
  ctx.restore();
}

function stBubble(ctx: Ctx, x: number, y: number, s: number, rot: number, text: string, bg: string): void {
  beginSticker(ctx, x, y, s * 0.64, rot);
  const w = s;
  const h = s * 0.62;
  const r = h * 0.46;
  const tailPath = (grow: number, inset: number): void => {
    ctx.beginPath();
    ctx.moveTo(-w * 0.22 + inset, h / 2 - 2.5 + inset);
    ctx.lineTo(-w * 0.3 - grow * 0.4, h / 2 + h * 0.3 + grow);
    ctx.lineTo(w * 0.03 - inset, h / 2 - 2.5 + inset);
    ctx.closePath();
  };
  // White die-cut backing
  ctx.fillStyle = ST_WHITE;
  ctx.strokeStyle = ST_WHITE;
  ctx.lineWidth = s * 0.15;
  roundRectPath(ctx, -w / 2, -h / 2, w, h, r);
  ctx.fill();
  ctx.stroke();
  tailPath(s * 0.075, -s * 0.075);
  ctx.fill();
  clearShadow(ctx);
  // Bubble body and tail
  ctx.fillStyle = bg;
  roundRectPath(ctx, -w / 2, -h / 2, w, h, r);
  ctx.fill();
  tailPath(0, 0);
  ctx.fill();
  ctx.strokeStyle = ST_OUT;
  ctx.lineWidth = Math.max(1.8, s * 0.042);
  roundRectPath(ctx, -w / 2, -h / 2, w, h, r);
  ctx.stroke();
  // Hide the bottom outline where the tail joins, then stroke the tail edges
  ctx.fillStyle = bg;
  tailPath(0, 1.5);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-w * 0.3, h / 2 + h * 0.3);
  ctx.lineTo(w * 0.03, h / 2 - 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-w * 0.3, h / 2 + h * 0.3);
  ctx.lineTo(-w * 0.22 + 1.5, h / 2 - 2);
  ctx.stroke();
  setFont(ctx, h * 0.47, 800, 'sans');
  ctx.fillStyle = ST_OUT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, -h * 0.03);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

function drawSticker(ctx: Ctx, kind: StickerKind, x: number, y: number, s: number, rot: number, ci: number): void {
  const fill = ST_FILL[ci % ST_FILL.length];
  const shade = ST_SHADE[ci % ST_SHADE.length];
  switch (kind) {
    case 'smiley':
      stSmiley(ctx, x, y, s, rot, fill);
      break;
    case 'daisy':
      stDaisy(ctx, x, y, s, rot, ci % 2 === 0 ? '#FFFFFF' : fill, ci % 2 === 0 ? '#FFC64D' : '#FFF6E4');
      break;
    case 'star':
      stStar(ctx, x, y, s, rot, fill);
      break;
    case 'bow':
      stBow(ctx, x, y, s, rot, fill, shade);
      break;
    case 'sparkle':
      stSparkle(ctx, x, y, s, rot, fill);
      break;
    case 'heart':
      stHeart(ctx, x, y, s, rot, fill);
      break;
    case 'wow':
      stBubble(ctx, x, y, s, rot, 'wow!', '#FFD66E');
      break;
    default:
      stBubble(ctx, x, y, s, rot, 'cute!', '#F8A9BD');
      break;
  }
}

function drawStickers(ctx: Ctx, list: Placement[]): void {
  list.forEach(([kind, x, y, s, rot, ci]) => drawSticker(ctx, kind, x, y, s, rot, ci));
}

/** Chunky sans title with a pastel marker swipe behind it. */
function titleSwipe(ctx: Ctx, text: string, x: number, base: number, maxW: number, size: number): void {
  const fs = fitSize(ctx, text, maxW, size, 800, 'sans', false, 18);
  setFont(ctx, fs, 800, 'sans');
  const tw = Math.min(maxW, ctx.measureText(text).width);
  ctx.save();
  ctx.translate(x, base);
  ctx.rotate(-0.022);
  fillRect(ctx, -6, -fs * 0.78, tw + 24, fs * 0.84, 'rgba(255,214,110,0.72)', fs * 0.24);
  ctx.restore();
  setFont(ctx, fs, 800, 'sans');
  ctx.fillStyle = ST_OUT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(ellipsize(ctx, text, maxW), x, base);
}

const STICKER_GRID4: Placement[] = [
  // header doodles
  ['smiley', 420, 62, 18, -0.12, 0],
  ['wow', 500, 44, 82, -0.07, 0],
  ['star', 562, 32, 14, 0.22, 1],
  ['sparkle', 558, 70, 8, 0, 4],
  // corners and seams of the four photos
  ['star', 290, 116, 15, -0.2, 0],
  ['bow', 552, 112, 17, 0.16, 1],
  ['sparkle', 300, 266, 9, 0, 0],
  ['cute', 300, 421, 86, 0.03, 1],
  ['smiley', 40, 436, 19, -0.18, 0],
  ['sparkle', 300, 578, 9, 0, 4],
  ['heart', 44, 724, 13, -0.22, 1],
  ['daisy', 556, 724, 17, 0.22, 2],
];

const STICKER_POLAROID: Placement[] = [
  ['smiley', 58, 62, 23, -0.16, 0],
  ['cute', 532, 52, 86, 0.06, 1],
  ['daisy', 48, 540, 17, -0.25, 3],
  ['sparkle', 548, 540, 10, 0, 4],
  ['bow', 468, 636, 24, 0.12, 1],
  ['star', 546, 616, 17, 0.2, 0],
  ['daisy', 538, 682, 18, -0.1, 2],
  ['sparkle', 436, 692, 10, 0, 4],
  ['heart', 478, 704, 9, -0.15, 5],
];

const STICKER_STRIP4: Placement[] = [
  // header
  ['cute', 480, 38, 78, -0.06, 1],
  ['star', 560, 28, 14, 0.2, 0],
  ['sparkle', 558, 56, 7, 0, 4],
  // corners along the strip
  ['daisy', 550, 88, 18, 0.2, 2],
  ['sparkle', 54, 444, 9, 0, 0],
  ['star', 50, 838, 15, -0.2, 0],
  ['heart', 550, 486, 14, 0.22, 1],
  ['bow', 548, 880, 20, 0.16, 1],
  ['cute', 86, 1300, 84, -0.07, 1],
  ['smiley', 48, 1228, 20, -0.15, 0],
  ['star', 552, 1622, 16, 0.25, 1],
  ['daisy', 550, 1456, 15, 0.2, 3],
  ['sparkle', 300, 856, 8, 0, 4],
];

const stikerAcak: FrameDef = {
  id: 'stiker-acak',
  name: 'Stiker Acak',
  category: 'cute',
  categoryLabel: 'Cute',
  blurb: 'Buku tempel krem penuh stiker coretan: wajah senyum, daisy, pita, dan balon kata.',
  layouts: ['grid4', 'polaroid1', 'strip4'],
  primaryLayout: 'grid4',
  palettes: ['putih', 'rose', 'champagne', 'sage'],
  slotRadius: 16,
  sampleTitle: 'Stiker Acak',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort } = a;
    const isPolaroid = layout.id === 'polaroid1';
    const isStrip = layout.id === 'strip4';
    ctx.fillStyle = mix('#FBF4E6', p.bg, 0.12);
    ctx.fillRect(0, 0, 600, D);
    // Pastel washes
    dot(ctx, 566, 26, 170, withAlpha('#BFDDF8', 0.42));
    dot(ctx, 30, D - 22, 160, withAlpha('#FAD0DB', 0.42));
    dot(ctx, 300, D * 0.5, 210, withAlpha('#FFF2C8', 0.28));
    // Confetti scatter
    const rand = seeded(`${title}-${layout.id}-confetti`);
    const cols = ['#F7A9BC', '#9FD0F5', '#FFD66E', '#A9E0C4', '#C9B8F0'];
    for (let i = 0; i < 96; i++) {
      const x = rand() * 600;
      const y = rand() * D;
      const kind = i % 3;
      const c = withAlpha(cols[i % cols.length], 0.5);
      const r = 1.6 + rand() * 2.2;
      if (kind === 0) {
        dot(ctx, x, y, r, c);
      } else if (kind === 1) {
        ctx.strokeStyle = c;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, r + 0.8, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        drawSparkle(ctx, x, y, r * 2, c, rand() * 2);
      }
    }
    // White photo mats
    layout.slots.forEach((s) => {
      ctx.save();
      ctx.shadowColor = 'rgba(70,50,35,0.2)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = '#FFFFFF';
      roundRectPath(ctx, s.x - 7, s.y - 7, s.w + 14, s.h + 14, 24);
      ctx.fill();
      ctx.restore();
    });
    if (!isPolaroid) {
      const kickerY = isStrip ? 21 : 30;
      const base = isStrip ? 54 : 72;
      setFont(ctx, 8.2, 700, 'mono');
      ctx.fillStyle = withAlpha(ST_OUT, 0.62);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, `BUKU STIKER · ${dateShort}`, 36, kickerY, 1.6, 'left');
      titleSwipe(ctx, title, 36, base, isStrip ? 306 : 320, isStrip ? 34 : 40);
    }
  },
  front(a) {
    const { ctx, layout, dateShort } = a;
    const isPolaroid = layout.id === 'polaroid1';
    const isStrip = layout.id === 'strip4';
    const ft = footerTop(layout);
    if (isPolaroid) {
      drawStickers(ctx, STICKER_POLAROID);
      strokeSlot(ctx, layout.slots[0], withAlpha(ST_OUT, 0.2), 1, a.frame.slotRadius);
      setFont(ctx, 8.4, 700, 'mono');
      ctx.fillStyle = withAlpha(ST_OUT, 0.62);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, `STIKER ACAK · ${dateShort}`, 40, ft + 28, 1.6, 'left');
      titleSwipe(ctx, a.title, 40, ft + 74, 336, 40);
      fitText(ctx, 'tempelan kecil untuk hari yang besar', 40, ft + 102, 340, 19, 500, 'serif', {
        italic: true,
        color: withAlpha(ST_OUT, 0.84),
        min: 13,
      });
      labelStrip(ctx, 40, ft + 118, 266, 24, '#FFD66E', ST_OUT, `POSEA STICKER CLUB · ${dateShort}`);
    } else if (isStrip) {
      layout.slots.forEach((s) => strokeSlot(ctx, s, withAlpha(ST_OUT, 0.2), 1, a.frame.slotRadius));
      drawStickers(ctx, STICKER_STRIP4);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      fitText(ctx, 'dibuat dengan hati & banyak stiker', 300, ft + 36, 420, 21, 500, 'serif', {
        italic: true,
        color: withAlpha(ST_OUT, 0.86),
        align: 'center',
        min: 13,
      });
      labelStrip(ctx, 165, ft + 50, 270, 26, '#FFD66E', ST_OUT, `POSEA STICKER CLUB · ${dateShort}`);
      drawHeart(ctx, 142, ft + 63, 6, '#F7A9BC', -0.2, ST_OUT, 1.3);
      drawSparkle(ctx, 458, ft + 62, 8, '#9FD0F5', 0, ST_OUT, 1.2);
      setFont(ctx, 7.2, 700, 'mono');
      ctx.fillStyle = withAlpha(ST_OUT, 0.58);
      spacedText(ctx, `POSEA · STIKER ACAK · ${dateShort}`, 300, ft + 93, 1.4, 'center');
    } else {
      layout.slots.forEach((s) => strokeSlot(ctx, s, withAlpha(ST_OUT, 0.2), 1, a.frame.slotRadius));
      drawStickers(ctx, STICKER_GRID4);
      labelStrip(ctx, 165, ft + 38, 270, 26, '#FFD66E', ST_OUT, `POSEA STICKER CLUB · ${dateShort}`);
      drawHeart(ctx, 142, ft + 51, 6, '#F7A9BC', -0.2, ST_OUT, 1.3);
      drawSparkle(ctx, 458, ft + 50, 8, '#9FD0F5', 0, ST_OUT, 1.2);
      setFont(ctx, 7.2, 700, 'mono');
      ctx.fillStyle = withAlpha(ST_OUT, 0.58);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, `POSEA · STIKER ACAK · ${dateShort}`, 300, ft + 81, 1.4, 'center');
    }
  },
};

export const KOREA_PACK: FrameDef[] = [
  pastelKorea,
  seoulDiary,
  sakura,
  kafeSusu,
  suratCinta,
  stikerAcak,
];
