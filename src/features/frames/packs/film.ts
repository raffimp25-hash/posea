import type { FrameDef, Palette } from '../types';
import {
  barcode,
  ellipsize,
  fillRect,
  fitText,
  footerTop,
  hline,
  mix,
  roundRectPath,
  seeded,
  setFont,
  spacedText,
  strokeSlot,
  withAlpha,
} from '../draw-utils';

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

function spacedWidth(ctx: CanvasRenderingContext2D, text: string, spacing: number): number {
  let w = 0;
  for (const ch of text) w += ctx.measureText(ch).width + spacing;
  return Math.max(0, w - spacing);
}

function diamond(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function star(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  inner = 0.44,
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * inner;
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(ang) * rad;
    const py = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Centred small-caps label with thin rules running out to x1 / x2. */
function flankLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  x1: number,
  x2: number,
  size: number,
  weight: number,
  family: 'serif' | 'sans' | 'mono',
  color: string,
  spacing: number,
  opts: { italic?: boolean; lineColor?: string; gap?: number; lineW?: number } = {},
): void {
  setFont(ctx, size, weight, family, opts.italic ?? false);
  const w = spacedWidth(ctx, text, spacing);
  ctx.fillStyle = color;
  ctx.textBaseline = 'alphabetic';
  spacedText(ctx, text, cx, y, spacing, 'center');
  const gap = opts.gap ?? 12;
  const ly = y - size * 0.32;
  const lx1 = Math.min(x1, cx - w / 2 - gap);
  const lx2 = Math.max(x2, cx + w / 2 + gap);
  ctx.save();
  ctx.strokeStyle = opts.lineColor ?? color;
  ctx.lineWidth = opts.lineW ?? 1;
  ctx.beginPath();
  if (lx1 < cx - w / 2 - gap - 2) {
    ctx.moveTo(lx1, ly);
    ctx.lineTo(cx - w / 2 - gap, ly);
  }
  if (lx2 > cx + w / 2 + gap + 2) {
    ctx.moveTo(cx + w / 2 + gap, ly);
    ctx.lineTo(lx2, ly);
  }
  ctx.stroke();
  ctx.restore();
}

/** Tiny glyph-free frame counter arrow + label, drawn as vector. */
function counterMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - size * 0.5);
  ctx.lineTo(x + size * 0.8, y);
  ctx.lineTo(x, y + size * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 1. Roll 35mm — photographic negative strip                          */
/* ------------------------------------------------------------------ */

function rollColors(p: Palette) {
  return {
    base: mix('#15171A', p.bg, 0.14),
    amber: mix('#E7A24A', p.accent, 0.32),
    amberHi: mix('#F7C77F', p.accent, 0.16),
    cream: '#F0E9D9',
    hole: mix('#F2EAD8', p.accent, 0.14),
  };
}

function filmCanister(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  hi: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  // film tongue with sprocket dots
  ctx.fillStyle = hi;
  ctx.fillRect(r * 0.7, -r * 0.3, r * 1.9, r * 0.6);
  ctx.fillStyle = 'rgba(20, 16, 12, 0.7)';
  for (let i = 0; i < 3; i++) {
    roundRectPath(ctx, r * (1.05 + i * 0.48), -r * 0.1, r * 0.22, r * 0.2, r * 0.05);
    ctx.fill();
  }
  // canister body
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.6, r * 0.22);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const roll35mm: FrameDef = {
  id: 'roll-35mm',
  name: 'Roll 35mm',
  category: 'film',
  categoryLabel: 'Film',
  blurb: 'Strip negatif 35mm dengan perforasi, nomor bingkai, dan tepi amber.',
  layouts: ['strip4', 'strip3', 'grid4'],
  primaryLayout: 'strip4',
  palettes: ['graphite', 'champagne', 'putih', 'rose'],
  slotRadius: 2,
  sampleTitle: 'Roll 35mm',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateText, dateShort } = a;
    ctx.save();
    const c = rollColors(p);
    const top = layout.slots[0].y;
    const ft = footerTop(layout);
    const compactTop = top > 90;

    // dark negative base + soft vertical sheen
    ctx.fillStyle = c.base;
    ctx.fillRect(0, 0, 600, D);
    const sheen = ctx.createLinearGradient(0, 0, 600, 0);
    sheen.addColorStop(0, 'rgba(255,255,255,0.07)');
    sheen.addColorStop(0.1, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.9, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(255,255,255,0.07)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 600, D);

    // amber negative-base edge bands
    const bandL = ctx.createLinearGradient(0, 0, 36, 0);
    bandL.addColorStop(0, withAlpha(c.amber, 0.36));
    bandL.addColorStop(0.45, withAlpha(c.amber, 0.12));
    bandL.addColorStop(1, withAlpha(c.amber, 0.26));
    ctx.fillStyle = bandL;
    ctx.fillRect(0, 0, 36, D);
    const bandR = ctx.createLinearGradient(564, 0, 600, 0);
    bandR.addColorStop(0, withAlpha(c.amber, 0.26));
    bandR.addColorStop(0.55, withAlpha(c.amber, 0.12));
    bandR.addColorStop(1, withAlpha(c.amber, 0.36));
    ctx.fillStyle = bandR;
    ctx.fillRect(564, 0, 36, D);
    ctx.fillStyle = withAlpha(c.amber, 0.55);
    ctx.fillRect(35.4, 0, 1.2, D);
    ctx.fillRect(563.4, 0, 1.2, D);

    // sprocket holes, both edges
    for (let y = 24; y <= D - 37; y += 31) {
      for (const hx of [8, 574]) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        roundRectPath(ctx, hx - 0.6, y - 0.6, 19.2, 14.2, 3.8);
        ctx.fill();
        ctx.fillStyle = c.hole;
        roundRectPath(ctx, hx, y, 18, 13, 3.2);
        ctx.fill();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.13)';
        ctx.fillRect(hx + 2, y + 1, 14, 2.6);
      }
    }

    // vertical edge markings
    setFont(ctx, 6.2, 700, 'mono');
    const tape = 'POSEA 400 · 36 EXP · COLOR NEGATIVE · ';
    let long = '';
    while (spacedWidth(ctx, long, 0.9) < D - 76) long += tape;
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.translate(35, D - 26);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = withAlpha(c.amberHi, 0.92);
    spacedText(ctx, long, 0, 0, 0.9, 'left');
    ctx.fillStyle = withAlpha(c.amberHi, 0.5);
    spacedText(ctx, long, 0, 534, 0.9, 'left');
    ctx.restore();

    // header
    if (compactTop) {
      filmCanister(ctx, 50, 38, 8.5, c.amber, c.amberHi);
      setFont(ctx, 8, 700, 'mono');
      ctx.fillStyle = c.amberHi;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, 'ROLL 35mm · POSEA 400', 75, 38, 1.5, 'left');
      setFont(ctx, 7, 600, 'mono');
      ctx.fillStyle = withAlpha(c.cream, 0.66);
      ctx.textAlign = 'right';
      spacedText(ctx, `COLOR NEGATIVE · ${dateShort}`, 564, 36, 1.1, 'right');
      fitText(ctx, title, 36, 90, 404, 46, 600, 'serif', { italic: true, color: c.cream, min: 18 });
    } else {
      filmCanister(ctx, 50, 34, 8.5, c.amber, c.amberHi);
      setFont(ctx, 8, 700, 'mono');
      ctx.fillStyle = c.amberHi;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, 'ROLL 35mm · POSEA 400', 75, 35, 1.5, 'left');
      fitText(ctx, title, 36, 60, 404, 31, 600, 'serif', { italic: true, color: c.cream, min: 16 });
    }
    // ISO badge
    const bw = 82;
    const bh = 38;
    const bx = 564 - bw;
    const by = top - 12 - bh;
    ctx.fillStyle = withAlpha(c.amber, 0.16);
    ctx.strokeStyle = withAlpha(c.amberHi, 0.85);
    ctx.lineWidth = 1.4;
    roundRectPath(ctx, bx, by, bw, bh, 5);
    ctx.fill();
    ctx.stroke();
    setFont(ctx, 6.2, 600, 'mono');
    ctx.fillStyle = c.amber;
    ctx.textBaseline = 'alphabetic';
    spacedText(ctx, 'ISO', bx + bw / 2, by + 12.5, 2, 'center');
    setFont(ctx, 16, 700, 'mono');
    ctx.fillStyle = c.cream;
    spacedText(ctx, '400', bx + bw / 2, by + 30, 1.4, 'center');

    // amber frame separators in vertical gaps
    for (let i = 0; i < layout.slots.length; i++) {
      const s = layout.slots[i];
      const n = layout.slots[i + 1];
      if (n && Math.abs(n.x - s.x) < 1 && n.y > s.y + s.h && n.y - (s.y + s.h) < 40) {
        const gy = (s.y + s.h + n.y) / 2;
        ctx.fillStyle = withAlpha(c.amber, 0.5);
        ctx.fillRect(36, gy - 0.5, 528, 1);
        ctx.fillStyle = withAlpha(c.amberHi, 0.85);
        ctx.fillRect(36, gy - 3.5, 1.2, 7);
        ctx.fillRect(562.8, gy - 3.5, 1.2, 7);
      }
    }
    // grid: column divider with rotated edge text
    if (layout.id === 'grid4') {
      const minY = Math.min(...layout.slots.map((s) => s.y));
      ctx.fillStyle = withAlpha(c.amber, 0.34);
      ctx.fillRect(299.4, minY, 1.2, ft - minY);
      ctx.save();
      ctx.translate(302.6, (minY + ft) / 2);
      ctx.rotate(Math.PI / 2);
      setFont(ctx, 6, 700, 'mono');
      ctx.fillStyle = withAlpha(c.amberHi, 0.78);
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, 'POSEA 400 · SAFETY FILM · POSEA 400', 0, 0, 1.1, 'center');
      ctx.restore();
    }

    // footer block
    ctx.fillStyle = withAlpha(c.amber, 0.6);
    ctx.fillRect(36, ft + 9, 528, 1);
    setFont(ctx, 22, 600, 'serif', true);
    ctx.fillStyle = c.cream;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('Posea 400', 36, ft + 36);
    setFont(ctx, 6.4, 600, 'mono');
    ctx.fillStyle = c.amberHi;
    spacedText(ctx, 'COLOR NEGATIVE · PROCESS C-41', 36, ft + 49, 0.9, 'left');
    barcode(ctx, 36, ft + 57, 118, 22, withAlpha(c.amberHi, 0.9), `${title}|${dateShort}`);
    // centre progress chevrons
    for (let i = 0; i < 3; i++) {
      const cx = 286 + i * 12;
      ctx.fillStyle = withAlpha(c.amberHi, 0.38 + i * 0.27);
      ctx.beginPath();
      ctx.moveTo(cx, ft + 33);
      ctx.lineTo(cx + 7, ft + 39);
      ctx.lineTo(cx, ft + 45);
      ctx.closePath();
      ctx.fill();
    }
    setFont(ctx, 6.3, 600, 'mono');
    ctx.fillStyle = withAlpha(c.cream, 0.62);
    spacedText(ctx, dateText.toUpperCase(), 300, ft + 63, 1, 'center');
    // right: title + studio line
    fitText(ctx, title, 564, ft + 36, 222, 22, 600, 'serif', {
      italic: true,
      color: c.cream,
      align: 'right',
      min: 12,
    });
    setFont(ctx, 6.6, 600, 'mono');
    ctx.fillStyle = c.amberHi;
    ctx.textAlign = 'right';
    spacedText(ctx, `POSEA STUDIO · ${dateShort}`, 564, ft + 49, 1.1, 'right');
    ctx.restore();
  },
  front(a) {
    const { ctx, layout, palette: p } = a;
    ctx.save();
    const c = rollColors(p);
    layout.slots.forEach((s, i) => {
      // rebate burn top & bottom of every exposure
      const g = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
      g.addColorStop(0, 'rgba(0,0,0,0.2)');
      g.addColorStop(0.07, 'rgba(0,0,0,0)');
      g.addColorStop(0.93, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,0.24)');
      ctx.fillStyle = g;
      ctx.fillRect(s.x, s.y, s.w, s.h);
      // viewfinder corner brackets
      ctx.save();
      ctx.strokeStyle = withAlpha(c.amberHi, 0.82);
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'square';
      const m = 7;
      const l = 15;
      const corners: [number, number, number, number][] = [
        [s.x + m, s.y + m, 1, 1],
        [s.x + s.w - m, s.y + m, -1, 1],
        [s.x + m, s.y + s.h - m, 1, -1],
        [s.x + s.w - m, s.y + s.h - m, -1, -1],
      ];
      for (const [cx, cy, dx, dy] of corners) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * l, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + dy * l);
        ctx.stroke();
      }
      ctx.restore();
      // frame number tag
      const tw = 34;
      const tx = s.x + s.w - 8 - tw;
      const ty = s.y + s.h - 22;
      fillRect(ctx, tx, ty, tw, 15, withAlpha(c.base, 0.86), 3);
      ctx.save();
      ctx.strokeStyle = withAlpha(c.amber, 0.72);
      ctx.lineWidth = 1;
      roundRectPath(ctx, tx, ty, tw, 15, 3);
      ctx.stroke();
      ctx.restore();
      setFont(ctx, 6.8, 700, 'mono');
      ctx.fillStyle = c.amberHi;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${String(i + 1).padStart(2, '0')}A`, tx + tw / 2, ty + 8.2);
    });
    ctx.restore();
  },
};

/* ------------------------------------------------------------------ */
/* 2. Senja 16mm — warm analog print with light leaks                  */
/* ------------------------------------------------------------------ */

function senjaColors(p: Palette) {
  return {
    paper: mix(p.bg, '#F7E8CE', 0.55),
    ink: mix('#3A2A1E', p.ink, 0.35),
    orange: '#A64316',
  };
}

function senjaLeaks(ctx: CanvasRenderingContext2D, D: number, tall: boolean): void {
  ctx.save();
  let g = ctx.createLinearGradient(0, 0, 150, 0);
  g.addColorStop(0, 'rgba(226,74,40,0.5)');
  g.addColorStop(0.4, 'rgba(242,134,56,0.22)');
  g.addColorStop(1, 'rgba(242,134,56,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 150, D);
  g = ctx.createLinearGradient(0, 0, 0, 120);
  g.addColorStop(0, 'rgba(255,176,74,0.52)');
  g.addColorStop(1, 'rgba(255,176,74,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 600, 120);
  const ry = tall ? D * 0.22 : D * 0.42;
  g = ctx.createRadialGradient(606, ry, 8, 606, ry, 260);
  g.addColorStop(0, 'rgba(224,76,40,0.52)');
  g.addColorStop(0.45, 'rgba(245,150,60,0.24)');
  g.addColorStop(1, 'rgba(245,150,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(340, ry - 270, 260, 540);
  g = ctx.createRadialGradient(0, D - 30, 8, 0, D - 30, 290);
  g.addColorStop(0, 'rgba(247,176,75,0.52)');
  g.addColorStop(0.5, 'rgba(240,120,60,0.2)');
  g.addColorStop(1, 'rgba(240,120,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, D - 320, 300, 320);
  ctx.restore();
}

function sunsetMark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  sun: string,
  line: string,
): void {
  ctx.save();
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = sun;
  ctx.lineWidth = Math.max(1.2, r * 0.13);
  ctx.lineCap = 'round';
  for (const ang of [-2.45, -2.0, -Math.PI / 2, -1.14, -0.69]) {
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * (r + 5), cy + Math.sin(ang) * (r + 5));
    ctx.lineTo(cx + Math.cos(ang) * (r + 5 + r * 0.55), cy + Math.sin(ang) * (r + 5 + r * 0.55));
    ctx.stroke();
  }
  ctx.strokeStyle = line;
  ctx.lineWidth = Math.max(1.3, r * 0.15);
  ctx.beginPath();
  ctx.moveTo(cx - r - 12, cy);
  ctx.lineTo(cx + r + 12, cy);
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const hw = r * (0.72 - i * 0.2);
    ctx.strokeStyle = sun;
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy + 6 + i * 6);
    ctx.lineTo(cx + hw, cy + 6 + i * 6);
    ctx.stroke();
  }
  ctx.restore();
}

function ledStamp(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color = '#FF8B2C',
): void {
  ctx.save();
  setFont(ctx, size, 700, 'mono');
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  // dark backing so the LED digits read on bright frames too
  ctx.shadowColor = 'rgba(18,6,0,0.72)';
  ctx.shadowBlur = size * 0.3;
  ctx.shadowOffsetX = size * 0.06;
  ctx.shadowOffsetY = size * 0.07;
  ctx.fillStyle = 'rgba(24,10,2,0.72)';
  ctx.fillText(text, x, y);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.shadowColor = 'rgba(255,104,16,0.92)';
  ctx.shadowBlur = size * 0.45;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.shadowBlur = size * 0.16;
  ctx.fillText(text, x, y);
  ctx.restore();
}

const senja16mm: FrameDef = {
  id: 'senja-16mm',
  name: 'Senja 16mm',
  category: 'film',
  categoryLabel: 'Film',
  blurb: 'Cetakan analog hangat dengan bocoran cahaya senja dan cap tanggal oranye.',
  layouts: ['strip3', 'polaroid1'],
  primaryLayout: 'strip3',
  palettes: ['champagne', 'putih', 'rose', 'sage'],
  slotRadius: 3,
  sampleTitle: 'Senja 16mm',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort } = a;
    ctx.save();
    const c = senjaColors(p);
    const ft = footerTop(layout);
    ctx.fillStyle = c.paper;
    ctx.fillRect(0, 0, 600, D);
    const tone = ctx.createLinearGradient(0, 0, 0, D);
    tone.addColorStop(0, 'rgba(255,255,255,0.16)');
    tone.addColorStop(1, 'rgba(120,70,30,0.09)');
    ctx.fillStyle = tone;
    ctx.fillRect(0, 0, 600, D);
    senjaLeaks(ctx, D, layout.id === 'strip3');
    if (layout.id === 'strip3') {
      setFont(ctx, 8, 700, 'mono');
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = c.orange;
      ctx.textAlign = 'left';
      spacedText(ctx, 'SENJA 16MM · POSEA', 38, 25, 1.7, 'left');
      setFont(ctx, 7.2, 600, 'mono');
      ctx.fillStyle = withAlpha(c.ink, 0.72);
      ctx.textAlign = 'right';
      spacedText(ctx, `03 FRAME · ${dateShort}`, 562, 25, 1.2, 'right');
      fitText(ctx, title, 38, 52, 350, 32, 600, 'serif', { italic: true, color: c.ink, min: 16 });
      sunsetMark(ctx, 510, 46, 7, c.orange, withAlpha(c.ink, 0.75));
      setFont(ctx, 6.8, 700, 'mono');
      ctx.fillStyle = c.orange;
      ctx.textAlign = 'left';
      spacedText(ctx, '200T', 534, 51, 1.2, 'left');
      fillRect(ctx, 38, 61, 524, 1, withAlpha(c.ink, 0.28));
      // gap captions between exposures
      layout.slots.forEach((s, i) => {
        if (!layout.slots[i + 1]) return;
        const gy = s.y + s.h;
        counterMark(ctx, 40, gy + 8, 6, c.orange);
        setFont(ctx, 7, 700, 'mono');
        ctx.fillStyle = c.orange;
        ctx.textBaseline = 'alphabetic';
        ctx.textAlign = 'left';
        ctx.fillText(`16MM · 0${i + 1}`, 50, gy + 11);
        setFont(ctx, 6.4, 600, 'mono');
        ctx.fillStyle = withAlpha(c.ink, 0.62);
        ctx.textAlign = 'right';
        ctx.fillText(`POSEA 200T · FR 0${i + 1}`, 560, gy + 11);
      });
      hline(ctx, 38, 562, ft + 8, withAlpha(c.ink, 0.3), 1);
    } else {
      setFont(ctx, 8, 700, 'mono');
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = c.orange;
      ctx.textAlign = 'left';
      spacedText(ctx, 'SENJA 16MM', 40, 24, 1.9, 'left');
      setFont(ctx, 7, 600, 'mono');
      ctx.fillStyle = withAlpha(c.ink, 0.7);
      ctx.textAlign = 'right';
      spacedText(ctx, dateShort, 560, 24, 1.2, 'right');
    }
    ctx.restore();
  },
  front(a) {
    const { ctx, layout, palette: p, title, dateText, dateShort } = a;
    ctx.save();
    const c = senjaColors(p);
    const s0 = layout.slots[0];
    const ft = footerTop(layout);
    if (layout.id === 'strip3') {
      layout.slots.forEach((s, i) => {
        const g = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
        g.addColorStop(0, 'rgba(60,26,8,0.24)');
        g.addColorStop(0.12, 'rgba(60,26,8,0)');
        g.addColorStop(0.88, 'rgba(60,26,8,0)');
        g.addColorStop(1, 'rgba(60,26,8,0.26)');
        ctx.fillStyle = g;
        ctx.fillRect(s.x, s.y, s.w, s.h);
        // warm leak bleeding over the left edge of each frame
        const lg = ctx.createLinearGradient(s.x, 0, s.x + 90, 0);
        lg.addColorStop(0, 'rgba(240,110,40,0.36)');
        lg.addColorStop(1, 'rgba(240,110,40,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(s.x, s.y, 90, s.h);
        const rg = ctx.createLinearGradient(s.x + s.w, s.y, s.x + s.w, s.y + 110);
        rg.addColorStop(0, 'rgba(255,180,90,0.3)');
        rg.addColorStop(1, 'rgba(255,180,90,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(s.x + s.w - 120, s.y, 120, 110);
        ledStamp(ctx, dateShort, s.x + s.w - 16, s.y + s.h - 16, 19);
        strokeSlot(ctx, s, withAlpha(c.ink, 0.22), 1, a.frame.slotRadius);
        if (i === 0) {
          // tiny 16MM frame counter on the first exposure
          setFont(ctx, 7, 700, 'mono');
          const label = '16MM  01';
          const cw = ctx.measureText(label).width + 26;
          fillRect(ctx, s.x + 12, s.y + 12, cw, 20, 'rgba(34,18,8,0.6)', 10);
          counterMark(ctx, s.x + 21, s.y + 22, 6, '#FFB067');
          ctx.fillStyle = '#FFB067';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, s.x + 28, s.y + 22.3);
        }
      });
      fitText(ctx, title, 38, ft + 44, 330, 28, 600, 'serif', { italic: true, color: c.ink, min: 14 });
      setFont(ctx, 7.2, 600, 'mono');
      ctx.fillStyle = c.orange;
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      spacedText(ctx, 'POSEA · SENJA 16MM', 38, ft + 63, 1.3, 'left');
      setFont(ctx, 7.4, 600, 'mono');
      ctx.fillStyle = withAlpha(c.ink, 0.68);
      ctx.fillText(dateText, 38, ft + 80);
      sunsetMark(ctx, 510, ft + 40, 11, c.orange, withAlpha(c.ink, 0.8));
      setFont(ctx, 6.4, 700, 'mono');
      ctx.fillStyle = c.orange;
      ctx.textAlign = 'center';
      spacedText(ctx, 'FR 03/03', 510, ft + 82, 1.3, 'center');
    } else {
      const g = ctx.createLinearGradient(0, s0.y, 0, s0.y + s0.h);
      g.addColorStop(0, 'rgba(60,26,8,0.2)');
      g.addColorStop(0.1, 'rgba(60,26,8,0)');
      g.addColorStop(0.9, 'rgba(60,26,8,0)');
      g.addColorStop(1, 'rgba(60,26,8,0.24)');
      ctx.fillStyle = g;
      ctx.fillRect(s0.x, s0.y, s0.w, s0.h);
      const lg = ctx.createLinearGradient(s0.x, s0.y, s0.x + 140, s0.y + 150);
      lg.addColorStop(0, 'rgba(244,120,44,0.42)');
      lg.addColorStop(1, 'rgba(244,120,44,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(s0.x, s0.y, 140, 160);
      // 16MM counter chip on the photo
      setFont(ctx, 7.2, 700, 'mono');
      const label = '16MM  01';
      const cw = ctx.measureText(label).width + 28;
      fillRect(ctx, s0.x + 14, s0.y + 14, cw, 21, 'rgba(34,18,8,0.66)', 10.5);
      counterMark(ctx, s0.x + 23, s0.y + 24.5, 6.4, '#FFB067');
      ctx.fillStyle = '#FFB067';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, s0.x + 31, s0.y + 25);
      ledStamp(ctx, dateShort, s0.x + s0.w - 20, s0.y + s0.h - 20, 26);
      strokeSlot(ctx, s0, withAlpha(c.ink, 0.26), 1, a.frame.slotRadius);
      // footer caption
      fitText(ctx, title, 46, ft + 70, 340, 42, 600, 'serif', { italic: true, color: c.ink, min: 20 });
      fillRect(ctx, 46, ft + 86, 56, 2, c.orange);
      setFont(ctx, 7.6, 700, 'mono');
      ctx.fillStyle = c.orange;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, 'SENJA 16MM · POSEA 200T', 46, ft + 106, 1.5, 'left');
      setFont(ctx, 8.8, 600, 'mono');
      ctx.fillStyle = withAlpha(c.ink, 0.78);
      ctx.fillText(dateText, 46, ft + 126);
      sunsetMark(ctx, 508, ft + 86, 24, c.orange, withAlpha(c.ink, 0.82));
      setFont(ctx, 6.6, 700, 'mono');
      ctx.fillStyle = c.orange;
      ctx.textAlign = 'center';
      spacedText(ctx, 'FR 01/01', 508, ft + 138, 1.3, 'center');
    }
    ctx.restore();
  },
};

/* ------------------------------------------------------------------ */
/* 3. Studio Kelabu — minimal editorial studio backdrop                */
/* ------------------------------------------------------------------ */

function studioColors(p: Palette) {
  if (p.id === 'graphite') {
    return {
      paper: '#23272D',
      ink: '#ECEEF1',
      sub: '#9AA1AA',
      ghost: 0.14,
      spot: 'rgba(255,255,255,0.07)',
      shade: 'rgba(0,0,0,0.5)',
    };
  }
  return {
    paper: mix(p.bg, '#DCE0E5', 0.55),
    ink: mix('#1C2127', p.ink, 0.28),
    sub: '#4D555E',
    ghost: 0.085,
    spot: 'rgba(255,255,255,0.42)',
    shade: 'rgba(24,28,34,0.2)',
  };
}

const studioKelabu: FrameDef = {
  id: 'studio-kelabu',
  name: 'Studio Kelabu',
  category: 'aesthetic',
  categoryLabel: 'Aesthetic',
  blurb: 'Latar studio abu-abu sejuk dengan huruf awal raksasa dan banyak ruang tenang.',
  layouts: ['magazine3', 'polaroid1'],
  primaryLayout: 'magazine3',
  palettes: ['putih', 'sage', 'rose', 'graphite'],
  slotRadius: 2,
  sampleTitle: 'Studio Kelabu',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort } = a;
    ctx.save();
    const c = studioColors(p);
    const top = layout.slots[0].y;
    ctx.fillStyle = c.paper;
    ctx.fillRect(0, 0, 600, D);
    // studio spotlight
    const spot = ctx.createRadialGradient(300, top + 110, 20, 300, top + 110, 430);
    spot.addColorStop(0, c.spot);
    spot.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, 600, D);
    // soft vignette
    const vig = ctx.createRadialGradient(300, D * 0.45, Math.min(220, D * 0.26), 300, D * 0.45, Math.hypot(300, D * 0.5));
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, c.shade);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, 600, D);

    // huge ghosted Fraunces initial
    const initial = ([...title.trim()][0] ?? 'P').toUpperCase();
    ctx.save();
    ctx.fillStyle = withAlpha(c.ink, c.ghost);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    if (layout.id === 'magazine3') {
      setFont(ctx, top - 4, 500, 'serif', true);
      ctx.fillText(initial, 590, top - 1);
    } else {
      setFont(ctx, 216, 500, 'serif', true);
      ctx.fillText(initial, 584, D - 14);
    }
    ctx.restore();

    ctx.textBaseline = 'alphabetic';
    if (layout.id === 'magazine3') {
      // top meta row
      fillRect(ctx, 24, 20, 5, 5, c.ink, 2.5);
      setFont(ctx, 8, 700, 'mono');
      ctx.fillStyle = c.ink;
      ctx.textAlign = 'left';
      spacedText(ctx, 'STUDIO KELABU', 36, 26.5, 2.4, 'left');
      setFont(ctx, 7.4, 500, 'mono');
      ctx.fillStyle = c.sub;
      ctx.textAlign = 'right';
      spacedText(ctx, `SESI ${dateShort}`, 576, 26.5, 1.4, 'right');
      hline(ctx, 24, 576, 39, withAlpha(c.ink, 0.32), 1);
      // editorial title
      fitText(ctx, title, 24, 97, 392, 58, 500, 'serif', { italic: true, color: c.ink, min: 24 });
      setFont(ctx, 6.8, 700, 'mono');
      ctx.fillStyle = c.sub;
      ctx.textAlign = 'left';
      spacedText(ctx, 'FOTOGRAFI EDITORIAL — POSEA STUDIO', 26, 117, 1.2, 'left');
    } else {
      fillRect(ctx, 38, 20, 5, 5, c.ink, 2.5);
      setFont(ctx, 8, 700, 'mono');
      ctx.fillStyle = c.ink;
      ctx.textAlign = 'left';
      spacedText(ctx, 'STUDIO KELABU', 50, 26.5, 2.4, 'left');
      setFont(ctx, 7.4, 500, 'mono');
      ctx.fillStyle = c.sub;
      ctx.textAlign = 'right';
      spacedText(ctx, `SESI ${dateShort}`, 562, 26.5, 1.4, 'right');
    }
    ctx.restore();
  },
  front(a) {
    const { ctx, layout, palette: p, title, dateText, dateShort } = a;
    ctx.save();
    const c = studioColors(p);
    const ft = footerTop(layout);
    const isMag = layout.id === 'magazine3';
    // index chips and keylines on every photo
    layout.slots.forEach((s, i) => {
      strokeSlot(ctx, s, withAlpha(c.ink, 0.22), 1, a.frame.slotRadius);
      const cx = s.x + (isMag ? 10 : 12);
      const cy = s.y + (isMag ? 10 : 12);
      fillRect(ctx, cx, cy, 30, 19, withAlpha(c.paper, 0.92), 9.5);
      setFont(ctx, 7, 700, 'mono');
      ctx.fillStyle = c.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`0${i + 1}`, cx + 15, cy + 10.2);
    });
    ctx.textBaseline = 'alphabetic';
    if (isMag) {
      const top = layout.slots[0].y;
      hline(ctx, 24, 576, ft + 12, withAlpha(c.ink, 0.32), 1);
      fillRect(ctx, 24, ft + 25, 5, 5, c.ink, 2.5);
      setFont(ctx, 8.4, 700, 'mono');
      ctx.fillStyle = c.ink;
      ctx.textAlign = 'left';
      spacedText(ctx, `Studio Posea · sesi ${dateShort}`, 37, ft + 30.5, 1.2, 'left');
      fitText(ctx, 'cahaya yang tenang, ruang yang jujur.', 24, ft + 62, 400, 21, 500, 'serif', {
        italic: true,
        color: c.ink,
        min: 13,
      });
      setFont(ctx, 7.2, 700, 'mono');
      ctx.fillStyle = c.sub;
      ctx.textAlign = 'right';
      spacedText(ctx, 'POSEA EDITORIAL · No. 03', 576, ft + 29, 1.2, 'right');
      setFont(ctx, 6.6, 500, 'mono');
      ctx.fillText(dateText.toUpperCase(), 576, ft + 43);
      hline(ctx, 24, 576, ft + 82, withAlpha(c.ink, 0.16), 1);
      setFont(ctx, 6.8, 700, 'mono');
      ctx.fillStyle = c.sub;
      ctx.textAlign = 'left';
      spacedText(ctx, '01 — POTRET', 24, ft + 98, 1.3, 'left');
      ctx.textAlign = 'center';
      spacedText(ctx, '02 — CAHAYA', 300, ft + 98, 1.3, 'center');
      ctx.textAlign = 'right';
      spacedText(ctx, '03 — RUANG', 576, ft + 98, 1.3, 'right');
      // vertical spine captions in the side margins
      const midY = (top + ft) / 2;
      ctx.save();
      ctx.translate(14.5, midY);
      ctx.rotate(-Math.PI / 2);
      setFont(ctx, 6.2, 700, 'mono');
      ctx.fillStyle = withAlpha(c.ink, 0.66);
      ctx.textAlign = 'center';
      spacedText(ctx, `POSEA EDITORIAL · ${dateShort}`, 0, 0, 1.6, 'center');
      ctx.restore();
      ctx.save();
      ctx.translate(584.5, midY);
      ctx.rotate(Math.PI / 2);
      setFont(ctx, 6.2, 700, 'mono');
      ctx.fillStyle = withAlpha(c.ink, 0.66);
      ctx.textAlign = 'center';
      spacedText(ctx, 'STUDIO KELABU · POSEA STUDIO', 0, 0, 1.6, 'center');
      ctx.restore();
    } else {
      fitText(ctx, title, 46, ft + 66, 352, 42, 500, 'serif', { italic: true, color: c.ink, min: 20 });
      fillRect(ctx, 46, ft + 86, 5, 5, c.ink, 2.5);
      setFont(ctx, 8.2, 700, 'mono');
      ctx.fillStyle = c.ink;
      ctx.textAlign = 'left';
      spacedText(ctx, `Studio Posea · sesi ${dateShort}`, 59, ft + 91.5, 1.2, 'left');
      fillRect(ctx, 46, ft + 104, 340, 1, withAlpha(c.ink, 0.26));
      fitText(ctx, 'cahaya yang tenang, ruang yang jujur.', 46, ft + 128, 350, 19, 500, 'serif', {
        italic: true,
        color: c.sub,
        min: 12,
      });
      setFont(ctx, 6.8, 700, 'mono');
      ctx.fillStyle = c.sub;
      spacedText(ctx, 'No. 03 — POSEA EDITORIAL', 46, ft + 152, 1.3, 'left');
    }
    ctx.restore();
  },
};

/* ------------------------------------------------------------------ */
/* 4. Cermin — ornate gilded mirror frame with museum plaque           */
/* ------------------------------------------------------------------ */

function cerminColors(p: Palette) {
  return {
    gold: mix('#CFA95E', p.accent, 0.3),
    goldHi: mix('#F4DFA8', p.accent, 0.14),
    goldLo: mix('#7A5B2B', p.accent, 0.2),
    wall: p.id === 'graphite' ? '#141519' : mix(mix('#1A1411', p.accent, 0.22), p.ink, 0.2),
  };
}

type CerminColors = ReturnType<typeof cerminColors>;

function goldGrad(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  c: CerminColors,
): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, c.goldHi);
  g.addColorStop(0.32, c.gold);
  g.addColorStop(0.62, c.goldLo);
  g.addColorStop(0.84, c.gold);
  g.addColorStop(1, c.goldHi);
  return g;
}

function bead(ctx: CanvasRenderingContext2D, x: number, y: number, c: CerminColors): void {
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.arc(x + 0.5, y + 0.7, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.gold;
  ctx.beginPath();
  ctx.arc(x, y, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = withAlpha(c.goldHi, 0.92);
  ctx.beginPath();
  ctx.arc(x - 0.5, y - 0.6, 0.8, 0, Math.PI * 2);
  ctx.fill();
}

function cerminOuter(ctx: CanvasRenderingContext2D, D: number, c: CerminColors): void {
  ctx.save();
  ctx.strokeStyle = goldGrad(ctx, 0, 0, 600, D, c);
  ctx.lineWidth = 2.2;
  ctx.strokeRect(8, 8, 584, D - 16);
  ctx.strokeStyle = withAlpha(c.goldHi, 0.72);
  ctx.lineWidth = 1;
  ctx.strokeRect(11.5, 11.5, 577, D - 23);
  ctx.strokeStyle = withAlpha(c.gold, 0.85);
  ctx.lineWidth = 1;
  ctx.strokeRect(14.5, 14.5, 571, D - 29);
  for (let x = 30; x <= 570; x += 13.5) {
    bead(ctx, x, 21.5, c);
    bead(ctx, x, D - 21.5, c);
  }
  for (let y = 35; y <= D - 35; y += 13.5) {
    bead(ctx, 21.5, y, c);
    bead(ctx, 578.5, y, c);
  }
  ctx.restore();
}

function cerminMoulding(
  ctx: CanvasRenderingContext2D,
  s: { x: number; y: number; w: number; h: number },
  c: CerminColors,
): void {
  ctx.save();
  ctx.strokeStyle = c.goldLo;
  ctx.lineWidth = 4.6;
  ctx.strokeRect(s.x - 4.6, s.y - 4.6, s.w + 9.2, s.h + 9.2);
  ctx.strokeStyle = goldGrad(ctx, s.x, s.y, s.x + s.w, s.y + s.h, c);
  ctx.lineWidth = 2.4;
  ctx.strokeRect(s.x - 1.2, s.y - 1.2, s.w + 2.4, s.h + 2.4);
  ctx.strokeStyle = withAlpha(c.goldHi, 0.8);
  ctx.lineWidth = 1;
  ctx.strokeRect(s.x - 6.8, s.y - 6.8, s.w + 13.6, s.h + 13.6);
  ctx.restore();
}

/** Baroque corner flourish anchored on a rectangle corner, growing inward. */
function baroqueCorner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  sx: number,
  sy: number,
  c: CerminColors,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale((sx * size) / 100, (sy * size) / 100);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.save();
    if (pass === 1) ctx.transform(0, 1, 1, 0, 0, 0);
    // drop shadow rib
    ctx.strokeStyle = 'rgba(0,0,0,0.36)';
    ctx.lineWidth = 6.6;
    ctx.beginPath();
    ctx.moveTo(30, 90);
    ctx.bezierCurveTo(34, 46, 52, 20, 92, 10);
    ctx.stroke();
    // gilded rib
    ctx.strokeStyle = c.gold;
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.moveTo(30, 88);
    ctx.bezierCurveTo(34, 46, 52, 20, 92, 10);
    ctx.stroke();
    // highlight
    ctx.strokeStyle = c.goldHi;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(34, 82);
    ctx.bezierCurveTo(40, 50, 56, 27, 88, 17);
    ctx.stroke();
    // curling tendril
    ctx.strokeStyle = c.gold;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(92, 10);
    ctx.bezierCurveTo(74, 8, 60, 16, 56, 27);
    ctx.bezierCurveTo(53.5, 35, 59, 40, 64, 36);
    ctx.bezierCurveTo(67, 33, 65, 28.5, 61, 30.5);
    ctx.stroke();
    // acanthus leaf
    ctx.fillStyle = c.gold;
    ctx.beginPath();
    ctx.moveTo(22, 76);
    ctx.bezierCurveTo(20, 56, 30, 40, 50, 29);
    ctx.bezierCurveTo(45, 44, 40, 58, 36, 80);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = withAlpha(c.goldHi, 0.9);
    ctx.beginPath();
    ctx.moveTo(25.5, 71);
    ctx.bezierCurveTo(26, 57, 33, 45, 45, 36);
    ctx.bezierCurveTo(40, 47, 35, 58, 32, 72);
    ctx.closePath();
    ctx.fill();
    // small bud
    ctx.fillStyle = c.gold;
    ctx.beginPath();
    ctx.ellipse(46, 84, 9, 4.4, -0.72, 0, Math.PI * 2);
    ctx.fill();
    // pearls
    ctx.fillStyle = c.goldHi;
    const pearls: [number, number, number][] = [
      [70, 34, 3.8],
      [58, 48, 2.8],
      [82, 52, 2.4],
      [42, 62, 2.2],
    ];
    for (const [px, py, pr] of pearls) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  // corner rosette
  ctx.fillStyle = c.goldLo;
  ctx.beginPath();
  ctx.arc(15, 15, 9.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.gold;
  ctx.beginPath();
  ctx.arc(15, 15, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.goldHi;
  ctx.beginPath();
  ctx.arc(15, 15, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function flourishCorners(
  ctx: CanvasRenderingContext2D,
  s: { x: number; y: number; w: number; h: number },
  size: number,
  c: CerminColors,
): void {
  baroqueCorner(ctx, s.x, s.y, size, 1, 1, c);
  baroqueCorner(ctx, s.x + s.w, s.y, size, -1, 1, c);
  baroqueCorner(ctx, s.x, s.y + s.h, size, 1, -1, c);
  baroqueCorner(ctx, s.x + s.w, s.y + s.h, size, -1, -1, c);
}

function museumPlaque(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  c: CerminColors,
  title: string,
  caption: string,
  titleSize: number,
): void {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, mix(c.goldHi, '#FFFFFF', 0.32));
  g.addColorStop(0.4, c.gold);
  g.addColorStop(0.72, c.gold);
  g.addColorStop(1, mix(c.gold, c.goldLo, 0.32));
  ctx.fillStyle = g;
  roundRectPath(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(42,28,12,0.58)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, x + 4, y + 4, w - 8, h - 8, 3);
  ctx.stroke();
  for (const sx of [x + 13, x + w - 13]) {
    ctx.fillStyle = 'rgba(58,42,18,0.78)';
    ctx.beginPath();
    ctx.arc(sx, y + h / 2, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = withAlpha(c.goldHi, 0.65);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(sx - 1.6, y + h / 2);
    ctx.lineTo(sx + 1.6, y + h / 2);
    ctx.stroke();
  }
  const ink = '#2B1D0E';
  fitText(ctx, title, x + w / 2, y + h * 0.48, w - 48, titleSize, 700, 'serif', {
    color: ink,
    align: 'center',
    min: 11,
  });
  hline(ctx, x + w / 2 - 36, x + w / 2 + 36, y + h * 0.58, withAlpha(ink, 0.4), 1);
  setFont(ctx, 6.8, 700, 'mono');
  ctx.fillStyle = withAlpha(ink, 0.95);
  ctx.textBaseline = 'alphabetic';
  spacedText(ctx, caption, x + w / 2, y + h * 0.8, 1.4, 'center');
  ctx.restore();
}

const cerminBerbingkai: FrameDef = {
  id: 'cermin-berbingkai',
  name: 'Cermin',
  category: 'klasik',
  categoryLabel: 'Klasik',
  blurb: 'Bingkai cermin antik berukir emas dengan pelat museum di bagian bawah.',
  layouts: ['polaroid1', 'strip4'],
  primaryLayout: 'polaroid1',
  palettes: ['champagne', 'graphite', 'rose', 'putih'],
  slotRadius: 0,
  sampleTitle: 'Cermin Kenangan',
  back(a) {
    const { ctx, D, layout, palette: p } = a;
    ctx.save();
    const c = cerminColors(p);
    ctx.fillStyle = c.wall;
    ctx.fillRect(0, 0, 600, D);
    // velvet light pooling in the middle of the wall
    const vel = ctx.createRadialGradient(300, D * 0.36, 30, 300, D * 0.42, Math.max(520, D * 0.62));
    vel.addColorStop(0, 'rgba(255,232,190,0.11)');
    vel.addColorStop(0.5, 'rgba(0,0,0,0.05)');
    vel.addColorStop(1, 'rgba(0,0,0,0.52)');
    ctx.fillStyle = vel;
    ctx.fillRect(0, 0, 600, D);
    cerminOuter(ctx, D, c);
    layout.slots.forEach((s) => cerminMoulding(ctx, s, c));
    if (layout.id === 'strip4') {
      flankLabel(ctx, 'GALERI POSEA', 300, 36, 46, 554, 8, 700, 'mono', c.goldHi, 3.2, {
        lineColor: withAlpha(c.gold, 0.6),
        gap: 14,
      });
      diamond(ctx, 300, 50, 3.4, c.gold);
      diamond(ctx, 287, 50, 1.6, withAlpha(c.goldHi, 0.85));
      diamond(ctx, 313, 50, 1.6, withAlpha(c.goldHi, 0.85));
      hline(ctx, 240, 281, 50, withAlpha(c.gold, 0.5), 1);
      hline(ctx, 319, 360, 50, withAlpha(c.gold, 0.5), 1);
    }
    ctx.restore();
  },
  front(a) {
    const { ctx, layout, palette: p, title, dateShort } = a;
    ctx.save();
    const c = cerminColors(p);
    const ft = footerTop(layout);
    if (layout.id === 'polaroid1') {
      const s = layout.slots[0];
      flourishCorners(ctx, s, 64, c);
      strokeSlot(ctx, s, withAlpha(c.goldHi, 0.34), 1, 0);
      // museum caption above plaque
      flankLabel(ctx, 'No. 07 — KOLEKSI PRIBADI', 300, ft + 30, 150, 450, 7.2, 700, 'mono', c.goldHi, 1.7, {
        lineColor: withAlpha(c.gold, 0.55),
        gap: 12,
      });
      diamond(ctx, 300, ft + 40, 2.4, withAlpha(c.gold, 0.9));
      museumPlaque(ctx, 150, ft + 44, 300, 82, c, title, `KOLEKSI POSEA · ${dateShort}`, 22);
      // bottom flourish divider
      const dy = ft + 142;
      hline(ctx, 190, 282, dy, withAlpha(c.gold, 0.6), 1);
      hline(ctx, 318, 410, dy, withAlpha(c.gold, 0.6), 1);
      diamond(ctx, 300, dy, 3.6, c.goldHi);
      diamond(ctx, 288, dy, 1.7, withAlpha(c.gold, 0.9));
      diamond(ctx, 312, dy, 1.7, withAlpha(c.gold, 0.9));
    } else {
      layout.slots.forEach((s, i) => {
        flourishCorners(ctx, s, 31, c);
        strokeSlot(ctx, s, withAlpha(c.goldHi, 0.3), 1, 0);
        const next = layout.slots[i + 1];
        if (next) {
          const gy = (s.y + s.h + next.y) / 2;
          diamond(ctx, 300, gy, 4, c.goldLo);
          diamond(ctx, 300, gy, 2.8, c.goldHi);
          hline(ctx, 236, 288, gy, withAlpha(c.gold, 0.7), 1);
          hline(ctx, 312, 364, gy, withAlpha(c.gold, 0.7), 1);
        }
      });
      museumPlaque(ctx, 135, ft + 8, 330, 58, c, title, `GALERI POSEA · ${dateShort}`, 19);
    }
    ctx.restore();
  },
};

/* ------------------------------------------------------------------ */
/* 5. Bioskop — movie premiere poster                                  */
/* ------------------------------------------------------------------ */

function bioskopColors(p: Palette) {
  if (p.id === 'graphite') {
    return {
      dark: true,
      paper: '#16181C',
      ink: '#F3EEE3',
      sub: '#A7A29A',
      red: mix('#D8453A', p.accent, 0.15),
      gold: mix('#D8B36A', p.accent, 0.35),
      cream: '#FFF6E6',
    };
  }
  return {
    dark: false,
    paper: mix(p.bg, p.id === 'putih' ? '#F7F3EA' : '#F4EDE1', 0.35),
    ink: mix('#181A1D', p.ink, 0.25),
    sub: mix(p.sub, '#3B3F45', 0.35),
    red: mix('#B82A24', p.accent, 0.12),
    gold: mix('#B08A46', p.accent, 0.35),
    cream: '#FFF8EC',
  };
}

type BioskopColors = ReturnType<typeof bioskopColors>;

/** Symmetric pair of laurel branches with a few berries. */
function drawLaurel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  berry: string,
): void {
  ctx.save();
  for (const side of [-1, 1]) {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const ang = Math.PI / 2 - side * t * Math.PI * 0.84;
      const rad = r - 5 - Math.sin(t * Math.PI) * 3 + t * 2;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      const dir = ang - side * (Math.PI / 2 - 0.3);
      const len = 6.6 - t * 2.2;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(dir);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(len * 0.55, 0, len, len * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.ellipse(len * 0.3, side * -len * 0.42, len * 0.62, len * 0.26, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (i === 1 || i === 4 || i === 7) {
        const br = r - 13 - Math.sin(t * Math.PI) * 2;
        ctx.fillStyle = berry;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * br, cy + Math.sin(ang) * br, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 4, cy + r - 1);
  ctx.lineTo(cx + 4, cy + r + 3);
  ctx.moveTo(cx + 4, cy + r - 1);
  ctx.lineTo(cx - 4, cy + r + 3);
  ctx.stroke();
  ctx.restore();
}

function festivalLaurel(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, c: BioskopColors): void {
  ctx.save();
  drawLaurel(ctx, cx, cy, r, c.ink, c.red);
  for (let i = 0; i < 5; i++) {
    const lift = 2 - Math.abs(i - 2);
    star(ctx, cx + (i - 2) * 7.4, cy - 4.5 - lift * 1.7, 3.1, i === 2 ? c.red : c.gold);
  }
  setFont(ctx, 12, 700, 'serif');
  ctx.fillStyle = c.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  spacedText(ctx, 'POSEA', cx, cy + 12, 1.2, 'center');
  setFont(ctx, 5.2, 700, 'mono');
  ctx.fillStyle = c.red;
  spacedText(ctx, 'PILIHAN', cx, cy + 21, 0.9, 'center');
  ctx.restore();
}

const bioskop: FrameDef = {
  id: 'bioskop',
  name: 'Bioskop',
  category: 'movie',
  categoryLabel: 'Movie',
  blurb: 'Poster film perdana dengan blok kredit, karangan bunga laurel, dan tagline.',
  layouts: ['magazine3', 'grid4'],
  primaryLayout: 'magazine3',
  palettes: ['graphite', 'putih', 'champagne', 'rose'],
  slotRadius: 0,
  sampleTitle: 'Bioskop',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort } = a;
    ctx.save();
    const c = bioskopColors(p);
    const top = layout.slots[0].y;
    const isMag = layout.id === 'magazine3';
    ctx.fillStyle = c.paper;
    ctx.fillRect(0, 0, 600, D);
    // paper grain specks
    const rand = seeded(`${title}-${dateShort}-bioskop`);
    ctx.fillStyle = withAlpha(c.ink, 0.05);
    for (let i = 0; i < 70; i++) {
      ctx.beginPath();
      ctx.arc(rand() * 600, rand() * D, 0.6 + rand() * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    // poster vignette
    const vig = ctx.createRadialGradient(300, D * 0.45, 200, 300, D * 0.45, 620);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, c.dark ? 'rgba(0,0,0,0.45)' : 'rgba(60,40,20,0.12)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, 600, D);

    // header: presents line, title, subtitle, double rule
    const yP = isMag ? 26 : 22;
    const yT = isMag ? 82 : 64;
    const yS = isMag ? 104 : 86;
    flankLabel(ctx, 'POSEA PICTURES MEMPERSEMBAHKAN', 300, yP, 24, 576, 7.2, 700, 'mono', c.sub, 2, {
      lineColor: withAlpha(c.sub, 0.5),
      gap: 12,
    });
    fitText(ctx, title.toUpperCase(), 300, yT, 552, isMag ? 54 : 44, 700, 'serif', {
      color: c.ink,
      align: 'center',
      min: 22,
    });
    flankLabel(ctx, 'SEBUAH FILM TENTANG KITA', 300, yS, 62, 538, 8.2, 700, 'sans', c.red, 2.6, {
      lineColor: withAlpha(c.red, 0.55),
      gap: 12,
    });
    fillRect(ctx, 24, top - 15, 552, 2, withAlpha(c.ink, 0.82));
    fillRect(ctx, 24, top - 10, 552, 0.8, withAlpha(c.ink, 0.4));
    ctx.restore();
  },
  front(a) {
    const { ctx, layout, palette: p, dateText, dateShort, song } = a;
    ctx.save();
    const c = bioskopColors(p);
    const ft = footerTop(layout);
    const s0 = layout.slots[0];
    const isMag = layout.id === 'magazine3';
    ctx.textBaseline = 'alphabetic';
    if (isMag) {
      layout.slots.forEach((s) => strokeSlot(ctx, s, withAlpha(c.ink, 0.3), 1, 0));
      // editorial chip on the hero photo
      setFont(ctx, 6.8, 700, 'mono');
      const chip = `FILM PILIHAN · ${dateShort}`;
      const cw = spacedWidth(ctx, chip, 1.2) + 20;
      fillRect(ctx, s0.x + 12, s0.y + 12, cw, 20, withAlpha(c.paper, 0.94), 2);
      ctx.fillStyle = c.red;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      spacedText(ctx, chip, s0.x + 22, s0.y + 22.4, 1.2, 'left');
      // red tagline banner across hero bottom
      const bh = 34;
      const by = s0.y + s0.h - bh;
      ctx.fillStyle = c.red;
      ctx.fillRect(s0.x, by, s0.w, bh);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(s0.x, by, s0.w, 2);
      flankLabel(ctx, 'SEGERA DI LAYAR KECILMU', 300, by + 21.5, s0.x + 20, s0.x + s0.w - 20, 10, 700, 'sans', c.cream, 3, {
        lineColor: withAlpha(c.cream, 0.6),
        gap: 16,
      });
      // billing block + laurel
      ctx.textBaseline = 'alphabetic';
      hline(ctx, 24, 576, ft + 8, withAlpha(c.ink, 0.6), 1.4);
      fitText(ctx, 'Segera di layar kecilmu.', 24, ft + 36, 350, 21, 600, 'serif', {
        italic: true,
        color: c.ink,
        min: 13,
      });
      const credits = [
        'DISUTURADANI OLEH POSEA STUDIO · DIPRODUKSI DI RUMAH',
        'DIBINTANGI OLEH KAMU & AKU · TATA FOTOGRAFI POSEA',
        `MUSIK: ${song.title} — ${song.artist}`,
        `POSEA PICTURES · ${dateText}`,
      ];
      credits.forEach((line, i) => {
        setFont(ctx, 6.2, 600, 'mono');
        ctx.fillStyle = i === 2 ? c.red : withAlpha(c.ink, 0.72);
        ctx.textAlign = 'left';
        ctx.fillText(ellipsize(ctx, line.toUpperCase(), 356), 24, ft + 54 + i * 12);
      });
      festivalLaurel(ctx, 506, ft + 52, 38, c);
    } else {
      layout.slots.forEach((s) => strokeSlot(ctx, s, withAlpha(c.ink, 0.28), 1, 0));
      // tagline between the two rows of stills
      const mid = (layout.slots[0].y + layout.slots[0].h + layout.slots[2].y) / 2;
      flankLabel(ctx, 'SEGERA DI LAYAR KECILMU', 300, mid + 3, 36, 564, 8.2, 700, 'sans', c.red, 2.6, {
        lineColor: withAlpha(c.red, 0.6),
        gap: 12,
      });
      // compact billing block + laurel
      hline(ctx, 24, 576, ft + 8, withAlpha(c.ink, 0.6), 1.4);
      fitText(ctx, 'Segera di layar kecilmu.', 24, ft + 31, 340, 17, 600, 'serif', {
        italic: true,
        color: c.ink,
        min: 12,
      });
      const credits = [
        'DISUTURADANI OLEH POSEA STUDIO · DIBINTANGI OLEH KAMU & AKU',
        'TATA FOTOGRAFI POSEA · DIPRODUKSI DI RUMAH',
        `MUSIK: ${song.title} — ${song.artist}`,
      ];
      credits.forEach((line, i) => {
        setFont(ctx, 6, 600, 'mono');
        ctx.fillStyle = i === 2 ? c.red : withAlpha(c.ink, 0.72);
        ctx.textAlign = 'left';
        ctx.fillText(ellipsize(ctx, line.toUpperCase(), 372), 24, ft + 46 + i * 10.5);
      });
      festivalLaurel(ctx, 508, ft + 46, 33, c);
    }
    ctx.restore();
  },
};

/* ------------------------------------------------------------------ */
/* 6. Layar Perak — golden-age cinema playbill                         */
/* ------------------------------------------------------------------ */

function perakColors(p: Palette) {
  const bases: Record<string, string> = {
    champagne: '#4A1420',
    putih: '#14233C',
    graphite: '#14171E',
    rose: '#3A1526',
    sage: '#15302C',
  };
  return {
    base: bases[p.id] ?? '#3A1522',
    gold: mix('#DDBE7E', p.accent, 0.28),
    goldHi: mix('#F7E3B0', p.accent, 0.12),
    goldLo: mix('#8C6D36', p.accent, 0.2),
    cream: '#F8E9C8',
  };
}

type PerakColors = ReturnType<typeof perakColors>;

function marqueePoints(D: number, polaroid: boolean): [number, number][] {
  const pts: [number, number][] = [];
  const y0 = polaroid ? 44 : 34;
  const y1 = D - y0;
  for (let y = y0; y <= y1; y += 44) pts.push([19, y], [581, y]);
  const edgeY = polaroid ? 17 : D - 17;
  for (let x = 44; x <= 556; x += 46) {
    if (polaroid) pts.push([x, 17]);
    pts.push([x, edgeY]);
  }
  return pts;
}

function marqueeBulbs(ctx: CanvasRenderingContext2D, pts: [number, number][], c: PerakColors): void {
  ctx.save();
  for (const [x, y] of pts) {
    ctx.fillStyle = 'rgba(255,214,140,0.08)';
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,206,120,0.17)';
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.goldLo;
    ctx.beginPath();
    ctx.arc(x, y, 5.2, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(x - 1.4, y - 1.6, 0.4, x, y, 4.4);
    g.addColorStop(0, '#FFF8DC');
    g.addColorStop(0.55, '#FFD98A');
    g.addColorStop(1, '#E9A64E');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function perakBorder(ctx: CanvasRenderingContext2D, D: number, c: PerakColors): void {
  ctx.save();
  ctx.strokeStyle = withAlpha(c.gold, 0.9);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(7.5, 7.5, 585, D - 15);
  ctx.strokeStyle = withAlpha(c.gold, 0.45);
  ctx.lineWidth = 1;
  ctx.strokeRect(11.2, 11.2, 577.6, D - 22.4);
  ctx.restore();
}

/** Art-deco stepped divider: line, ticks, diamonds, ziggurat centre. */
function decoDivider(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  half: number,
  color: string,
  hi: string,
): void {
  ctx.save();
  hline(ctx, cx - half, cx - 34, cy, withAlpha(color, 0.65), 1);
  hline(ctx, cx + 34, cx + half, cy, withAlpha(color, 0.65), 1);
  fillRect(ctx, cx - 22, cy - 2, 1.6, 4, color);
  fillRect(ctx, cx + 20.4, cy - 2, 1.6, 4, color);
  fillRect(ctx, cx - 30, cy - 1, 1.2, 2, withAlpha(color, 0.8));
  fillRect(ctx, cx + 28.8, cy - 1, 1.2, 2, withAlpha(color, 0.8));
  diamond(ctx, cx, cy, 3.6, hi);
  diamond(ctx, cx - 12, cy, 1.8, color);
  diamond(ctx, cx + 12, cy, 1.8, color);
  ctx.restore();
}

function gapLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  half: number,
  c: PerakColors,
): void {
  ctx.save();
  const label = `BABAK ${text}`;
  setFont(ctx, 6.6, 700, 'mono');
  ctx.fillStyle = c.goldHi;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = spacedWidth(ctx, label, 2.2);
  spacedText(ctx, label, cx, cy + 0.4, 2.2, 'center');
  ctx.strokeStyle = withAlpha(c.gold, 0.6);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - half, cy);
  ctx.lineTo(cx - w / 2 - 14, cy);
  ctx.moveTo(cx + w / 2 + 14, cy);
  ctx.lineTo(cx + half, cy);
  ctx.stroke();
  diamond(ctx, cx - w / 2 - 8, cy, 2.2, c.gold);
  diamond(ctx, cx + w / 2 + 8, cy, 2.2, c.gold);
  diamond(ctx, cx - half, cy, 2.6, withAlpha(c.goldHi, 0.85));
  diamond(ctx, cx + half, cy, 2.6, withAlpha(c.goldHi, 0.85));
  ctx.restore();
}

function decoBrackets(
  ctx: CanvasRenderingContext2D,
  s: { x: number; y: number; w: number; h: number },
  c: PerakColors,
): void {
  ctx.save();
  const corners: [number, number, number, number][] = [
    [s.x, s.y, 1, 1],
    [s.x + s.w, s.y, -1, 1],
    [s.x, s.y + s.h, 1, -1],
    [s.x + s.w, s.y + s.h, -1, -1],
  ];
  for (const [ox, oy, sx, sy] of corners) {
    const shapes: [number, number, number, number][] = [
      [7, 34, 1.8, 0.92],
      [12, 22, 1.2, 0.7],
    ];
    for (const [inset, arm, lw, alpha] of shapes) {
      ctx.strokeStyle = inset === 7 ? withAlpha(c.goldHi, alpha) : withAlpha(c.gold, alpha);
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(ox + sx * (inset + arm), oy + sy * inset);
      ctx.lineTo(ox + sx * inset, oy + sy * inset);
      ctx.lineTo(ox + sx * inset, oy + sy * (inset + arm));
      ctx.stroke();
    }
  }
  ctx.restore();
}

const layarPerak: FrameDef = {
  id: 'layar-perak',
  name: 'Layar Perak',
  category: 'movie',
  categoryLabel: 'Movie',
  blurb: 'Program teater era emas dengan bingkai deco dan lampu marquee berpendar.',
  layouts: ['strip3', 'polaroid1'],
  primaryLayout: 'strip3',
  palettes: ['champagne', 'putih', 'graphite', 'rose'],
  slotRadius: 0,
  sampleTitle: 'Layar Perak',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateText } = a;
    ctx.save();
    const c = perakColors(p);
    const ft = footerTop(layout);
    const isStrip = layout.id === 'strip3';
    ctx.fillStyle = c.base;
    ctx.fillRect(0, 0, 600, D);
    // warm marquee wash top and bottom, shadowed sides
    const warmTop = ctx.createRadialGradient(300, 30, 20, 300, 30, 330);
    warmTop.addColorStop(0, 'rgba(255,196,110,0.26)');
    warmTop.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = warmTop;
    ctx.fillRect(0, 0, 600, 390);
    const warmBot = ctx.createRadialGradient(300, D - 20, 20, 300, D - 20, 280);
    warmBot.addColorStop(0, 'rgba(255,196,110,0.18)');
    warmBot.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = warmBot;
    ctx.fillRect(0, D - 320, 600, 320);
    const side = ctx.createLinearGradient(0, 0, 600, 0);
    side.addColorStop(0, 'rgba(0,0,0,0.32)');
    side.addColorStop(0.09, 'rgba(0,0,0,0)');
    side.addColorStop(0.91, 'rgba(0,0,0,0)');
    side.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = side;
    ctx.fillRect(0, 0, 600, D);

    perakBorder(ctx, D, c);
    marqueeBulbs(ctx, marqueePoints(D, !isStrip), c);
    ctx.textBaseline = 'alphabetic';

    if (isStrip) {
      flankLabel(ctx, 'MALAM INI', 300, 26, 46, 554, 10, 600, 'serif', c.goldHi, 3.4, {
        italic: true,
        lineColor: withAlpha(c.gold, 0.6),
        gap: 14,
      });
      fitText(ctx, title.toUpperCase(), 300, 56, 508, 33, 700, 'serif', {
        color: c.cream,
        align: 'center',
        min: 15,
      });
      const acts = ['I', 'II', 'III'];
      layout.slots.forEach((s, i) => {
        const next = layout.slots[i + 1];
        if (!next) return;
        gapLabel(ctx, acts[i] ?? `${i + 1}`, 300, (s.y + s.h + next.y) / 2, 236, c);
      });
      // footer: divider, PERTUNJUKAN UTAMA, credits
      decoDivider(ctx, 300, ft + 9, 236, c.gold, c.goldHi);
      flankLabel(ctx, 'PERTUNJUKAN UTAMA', 300, ft + 37, 150, 450, 15, 600, 'serif', c.goldHi, 2.6, {
        lineColor: withAlpha(c.gold, 0.6),
        gap: 12,
      });
      setFont(ctx, 7, 700, 'mono');
      ctx.fillStyle = c.gold;
      ctx.textAlign = 'left';
      spacedText(ctx, 'POSEA THEATRE', 46, ft + 64, 1.8, 'left');
      setFont(ctx, 6.8, 600, 'mono');
      ctx.fillStyle = withAlpha(c.cream, 0.86);
      ctx.textAlign = 'center';
      spacedText(ctx, 'TIKET: KENANGAN', 300, ft + 64, 1.8, 'center');
      setFont(ctx, 7, 700, 'mono');
      ctx.fillStyle = c.gold;
      ctx.textAlign = 'right';
      spacedText(ctx, dateText.toUpperCase(), 554, ft + 64, 1.3, 'right');
    } else {
      flankLabel(ctx, 'MALAM INI', 300, 30, 46, 554, 9, 600, 'serif', c.goldHi, 3.2, {
        italic: true,
        lineColor: withAlpha(c.gold, 0.55),
        gap: 12,
      });
    }
    ctx.restore();
  },
  front(a) {
    const { ctx, layout, palette: p, title, dateShort } = a;
    ctx.save();
    const c = perakColors(p);
    const ft = footerTop(layout);
    ctx.textBaseline = 'alphabetic';
    if (layout.id === 'strip3') {
      layout.slots.forEach((s) => {
        strokeSlot(ctx, s, withAlpha(c.gold, 0.8), 1.2, 0);
        decoBrackets(ctx, s, c);
      });
    } else {
      const s = layout.slots[0];
      strokeSlot(ctx, s, withAlpha(c.gold, 0.85), 1.4, 0);
      decoBrackets(ctx, s, c);
      // playbill footer
      decoDivider(ctx, 300, ft + 14, 220, c.gold, c.goldHi);
      fitText(ctx, title.toUpperCase(), 300, ft + 52, 470, 34, 700, 'serif', {
        color: c.cream,
        align: 'center',
        min: 16,
      });
      flankLabel(ctx, 'PERTUNJUKAN UTAMA', 300, ft + 76, 130, 470, 13.5, 600, 'serif', c.goldHi, 2.6, {
        lineColor: withAlpha(c.gold, 0.6),
        gap: 12,
      });
      setFont(ctx, 7, 700, 'mono');
      ctx.fillStyle = c.gold;
      ctx.textAlign = 'left';
      spacedText(ctx, 'POSEA THEATRE', 48, ft + 104, 1.8, 'left');
      setFont(ctx, 6.8, 600, 'mono');
      ctx.fillStyle = withAlpha(c.cream, 0.86);
      ctx.textAlign = 'center';
      spacedText(ctx, 'TIKET: KENANGAN', 300, ft + 104, 1.6, 'center');
      setFont(ctx, 7, 700, 'mono');
      ctx.fillStyle = c.gold;
      ctx.textAlign = 'right';
      spacedText(ctx, dateShort, 552, ft + 104, 1.8, 'right');
      // ziggurat steps rising toward the bottom bulbs
      const sy = ft + 130;
      fillRect(ctx, 300 - 74, sy, 148, 2, withAlpha(c.goldHi, 0.9));
      fillRect(ctx, 300 - 50, sy + 6, 100, 1.6, withAlpha(c.gold, 0.8));
      fillRect(ctx, 300 - 28, sy + 12, 56, 1.4, withAlpha(c.gold, 0.65));
      diamond(ctx, 218, sy + 1, 3, c.gold);
      diamond(ctx, 382, sy + 1, 3, c.gold);
    }
    ctx.restore();
  },
};

export const FILM_PACK: FrameDef[] = [
  roll35mm,
  senja16mm,
  studioKelabu,
  cerminBerbingkai,
  bioskop,
  layarPerak,
];
