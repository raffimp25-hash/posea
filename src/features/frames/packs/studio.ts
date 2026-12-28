import type { FrameDef, Palette } from '../types';
import {
  barcode,
  compact,
  dashedLine,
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

type Ctx = CanvasRenderingContext2D;

/* ------------------------------------------------------------------ */
/* Shared studio helpers (all vector, no glyphs or emoji)              */
/* ------------------------------------------------------------------ */

function inkAccent(p: Palette): string {
  return mix(p.accent, p.ink, 0.32);
}

function tag(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  h: number,
  size: number,
  bg: string,
  fg: string,
  align: 'left' | 'right' = 'left',
  padX = 10,
  family: 'sans' | 'mono' = 'mono',
  weight: number | string = 700,
): void {
  setFont(ctx, size, weight, family);
  const w = ctx.measureText(text).width + padX * 2;
  const px = align === 'right' ? x - w : x;
  fillRect(ctx, px, y, w, h, bg, h / 2);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, px + w / 2, y + h / 2 + 0.6);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
}

function dots(ctx: Ctx, x1: number, x2: number, y: number, color: string, r = 1.05, gap = 4.2): void {
  if (x2 <= x1) return;
  ctx.save();
  ctx.fillStyle = color;
  for (let x = x1; x <= x2; x += gap) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function notch(ctx: Ctx, y: number, r: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.arc(0, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(600, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function tape(ctx: Ctx, cx: number, cy: number, len: number, h: number, rot: number, color: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-len / 2, -h / 2);
  ctx.lineTo(len / 2, -h / 2);
  const teeth = 4;
  const step = h / teeth;
  for (let i = 0; i < teeth; i++) ctx.lineTo(len / 2 + (i % 2 === 0 ? 2.4 : 0.2), -h / 2 + step * (i + 0.5));
  ctx.lineTo(len / 2, h / 2);
  ctx.lineTo(-len / 2, h / 2);
  for (let i = teeth - 1; i >= 0; i--) ctx.lineTo(-len / 2 - (i % 2 === 0 ? 2.4 : 0.2), -h / 2 + step * (i + 0.5));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.26)';
  ctx.fillRect(-len / 2 + 4, -h / 2 + 2.2, len - 8, 1.8);
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 1;
  for (let x = -len / 2 + 10; x < len / 2 - 6; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, -h / 2 + 1);
    ctx.lineTo(x + 6, h / 2 - 1);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.1)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-len / 2, -h / 2 + 0.6);
  ctx.lineTo(len / 2, -h / 2 + 0.6);
  ctx.moveTo(-len / 2, h / 2 - 0.6);
  ctx.lineTo(len / 2, h / 2 - 0.6);
  ctx.stroke();
  ctx.restore();
}

function coffeeRing(ctx: Ctx, cx: number, cy: number, r: number, color: string, width: number): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(cx, cy, r, -0.55, 2.35);
  ctx.stroke();
  ctx.lineWidth = width * 0.55;
  ctx.beginPath();
  ctx.arc(cx + r * 0.02, cy - r * 0.02, r * 0.9, 2.75, 5.9);
  ctx.stroke();
  ctx.lineWidth = Math.max(0.8, width * 0.18);
  ctx.beginPath();
  ctx.arc(cx - r * 0.03, cy + r * 0.03, r * 0.78, 0.3, 2.1);
  ctx.stroke();
  ctx.restore();
}

function doodleHeart(ctx: Ctx, cx: number, cy: number, s: number, color: string, lw = 1.8, rot = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, s * 0.95);
  ctx.bezierCurveTo(-s * 1.45, s * 0.05, -s * 0.95, -s * 0.95, -s * 0.3, -s * 0.6);
  ctx.bezierCurveTo(-s * 0.1, -s * 0.5, 0, -s * 0.3, 0, -s * 0.18);
  ctx.bezierCurveTo(0, -s * 0.3, s * 0.1, -s * 0.5, s * 0.3, -s * 0.6);
  ctx.bezierCurveTo(s * 0.95, -s * 0.95, s * 1.45, s * 0.05, 0, s * 0.95);
  ctx.stroke();
  ctx.restore();
}

function doodleArrow(
  ctx: Ctx,
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number,
  color: string,
  lw = 1.8,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(cx, cy, x2, y2);
  ctx.stroke();
  const ang = Math.atan2(y2 - cy, x2 - cx);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - Math.cos(ang + s * 0.55) * 9, y2 - Math.sin(ang + s * 0.55) * 9);
    ctx.stroke();
  }
  ctx.restore();
}

function paperClip(ctx: Ctx, cx: number, cy: number, h: number, rot: number): void {
  const w = h * 0.32;
  const iw = w * 0.52;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.lineCap = 'round';
  ctxClip(ctx, w, h, iw, '#7F858C', 2.6);
  ctx.translate(0.7, 0.9);
  ctxClip(ctx, w, h, iw, 'rgba(255,255,255,0.55)', 1);
  ctx.restore();
}

function coffeeCup(ctx: Ctx, cx: number, cy: number, s: number, ink: string, accent: string): void {
  const w = s * 0.56;
  const h = s * 0.46;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // saucer
  ctx.strokeStyle = withAlpha(ink, 0.7);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy + h * 0.62, w * 0.86, h * 0.2, 0, 0, Math.PI * 2);
  ctx.stroke();
  // handle
  ctx.beginPath();
  ctx.arc(cx + w * 0.56, cy, h * 0.28, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();
  // cup body
  ctx.fillStyle = '#FCF7EE';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.56, cy - h * 0.5);
  ctx.lineTo(cx + w * 0.56, cy - h * 0.5);
  ctx.quadraticCurveTo(cx + w * 0.5, cy + h * 0.46, cx, cy + h * 0.56);
  ctx.quadraticCurveTo(cx - w * 0.5, cy + h * 0.46, cx - w * 0.56, cy - h * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // coffee + accent band
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.ellipse(cx, cy - h * 0.5, w * 0.56, h * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = withAlpha(ink, 0.45);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.42, cy + h * 0.08);
  ctx.quadraticCurveTo(cx, cy + h * 0.24, cx + w * 0.42, cy + h * 0.08);
  ctx.stroke();
  // steam
  ctx.strokeStyle = withAlpha(ink, 0.55);
  ctx.lineWidth = 1.5;
  for (const dx of [-w * 0.24, w * 0.1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx, cy - h * 0.72);
    ctx.bezierCurveTo(cx + dx - 7, cy - h * 0.96, cx + dx + 7, cy - h * 1.12, cx + dx, cy - h * 1.36);
    ctx.stroke();
  }
  ctx.restore();
}

function ctxClip(ctx: Ctx, w: number, h: number, iw: number, color: string, lw: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  roundRectPath(ctx, -w / 2, -h / 2, w, h, w / 2);
  ctx.stroke();
  roundRectPath(ctx, -iw / 2, -h / 2 + h * 0.16, iw, h * 0.68, iw / 2);
  ctx.stroke();
}

function waves(ctx: Ctx, x: number, y: number, len: number, amp: number, rows: number, gap: number, color: string, lw = 1.4): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  const step = len / 4;
  for (let r = 0; r < rows; r++) {
    const yy = y + r * gap;
    ctx.beginPath();
    ctx.moveTo(x, yy);
    for (let i = 0; i < 4; i++) {
      ctx.quadraticCurveTo(x + step * i + step * 0.5, yy + (i % 2 === 0 ? -amp : amp), x + step * (i + 1), yy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function sunsetDot(ctx: Ctx, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#F0B65B';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.fillStyle = '#DF6E55';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.08, r * 0.46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2F7382';
  ctx.fillRect(cx - r, cy + r * 0.3, r * 2, r);
  ctx.strokeStyle = '#F6E7CE';
  ctx.lineWidth = Math.max(1.2, r * 0.12);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.55, cy + r * 0.58);
  ctx.quadraticCurveTo(cx - r * 0.3, cy + r * 0.44, cx, cy + r * 0.58);
  ctx.quadraticCurveTo(cx + r * 0.3, cy + r * 0.72, cx + r * 0.55, cy + r * 0.58);
  ctx.stroke();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 1. Tiket Konser                                                     */
/* ------------------------------------------------------------------ */
const tiketKonser: FrameDef = {
  id: 'tiket-konser',
  name: 'Tiket Konser',
  category: 'musik',
  categoryLabel: 'Musik',
  blurb: 'Stub tiket konser dengan sobekan perforasi, kursi, dan barcode.',
  layouts: ['strip3', 'magazine3'],
  primaryLayout: 'strip3',
  palettes: ['rose', 'champagne', 'graphite'],
  slotRadius: 4,
  sampleTitle: 'Malam Musik',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort } = a;
    const dark = p.id === 'graphite';
    const paper = dark ? mix(p.bg, '#14161A', 0.25) : mix(p.bg, '#FCF6EF', 0.42);
    const ink = p.ink;
    const acc = inkAccent(p);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 600, D);
    if (compact(layout)) {
      fillRect(ctx, 0, 0, 600, 17, ink);
      setFont(ctx, 7.4, 700, 'mono');
      ctx.fillStyle = paper;
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, 'POSEA LIVE', 36, 11.6, 1.5);
      spacedText(ctx, 'TIKET KONSER · ADMIT ONE', 564, 11.6, 1.1, 'right');
      setFont(ctx, 7, 700, 'mono');
      ctx.fillStyle = acc;
      ctx.textAlign = 'left';
      ctx.fillText('SATU MALAM · PINTU 18.30', 36, 31);
      fitText(ctx, title.toUpperCase(), 36, 59, 360, 33, 800, 'sans', { color: ink, min: 15 });
      ctx.textAlign = 'right';
      setFont(ctx, 11, 700, 'mono');
      ctx.fillStyle = ink;
      ctx.fillText('ADMIT ONE', 564, 44);
      setFont(ctx, 7.6, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.7);
      ctx.fillText('KURSI 2A · PINTU 04', 564, 58);
      dashedLine(ctx, 18, 582, 66, withAlpha(ink, 0.45), 1.2, [6, 5]);
      notch(ctx, 66, 7);
    } else {
      fillRect(ctx, 0, 0, 600, 32, ink);
      setFont(ctx, 8.4, 700, 'mono');
      ctx.fillStyle = paper;
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, 'POSEA LIVE', 36, 20.5, 1.8);
      spacedText(ctx, 'TIKET KONSER · SATU MALAM', 564, 20.5, 1.3, 'right');
      setFont(ctx, 7.6, 700, 'mono');
      ctx.fillStyle = acc;
      ctx.textAlign = 'left';
      ctx.fillText(`MALAM INI · ${dateShort} · PINTU 18.30`, 36, 53);
      fitText(ctx, title.toUpperCase(), 36, 92, 370, 42, 800, 'sans', { color: ink, min: 19 });
      hline(ctx, 36, 336, 104, withAlpha(ink, 0.3), 1);
      setFont(ctx, 7.8, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.7);
      ctx.fillText('POSEA LIVE PRESENTS · SATU MALAM PENUH LAGU', 36, 118);
      ctx.save();
      ctx.translate(494, 84);
      ctx.rotate(-0.06);
      fillRect(ctx, -68, -32, 136, 64, paper, 6);
      roundRectPath(ctx, -68, -32, 136, 64, 6);
      ctx.strokeStyle = acc;
      ctx.lineWidth = 2;
      ctx.stroke();
      roundRectPath(ctx, -61, -25, 122, 50, 3);
      ctx.strokeStyle = withAlpha(ink, 0.55);
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      setFont(ctx, 13.5, 700, 'mono');
      ctx.fillText('ADMIT ONE', 0, -1);
      setFont(ctx, 6.4, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.72);
      ctx.fillText('POSEA LIVE · POSEA STUDIO', 0, 15);
      ctx.restore();
      ctx.textAlign = 'left';
      dashedLine(ctx, 16, 584, 126, withAlpha(ink, 0.45), 1.2, [6, 5]);
      notch(ctx, 126, 9);
    }
  },
  front(a) {
    const { ctx, layout, palette: p, title, dateShort } = a;
    const ink = p.ink;
    const acc = inkAccent(p);
    const ft = footerTop(layout);
    layout.slots.forEach((s) => strokeSlot(ctx, s, withAlpha(ink, 0.28), 1.2, a.frame.slotRadius));
    ctx.textBaseline = 'alphabetic';
    if (compact(layout)) {
      dashedLine(ctx, 18, 582, ft + 12, withAlpha(ink, 0.45), 1.2, [6, 5]);
      notch(ctx, ft + 12, 8);
      const fields: [string, string, number][] = [
        ['KURSI', '2A · BARIS C', 36],
        ['TANGGAL', dateShort, 172],
        ['MASUK', '18.30', 302],
      ];
      fields.forEach(([label, value, x]) => {
        setFont(ctx, 6.6, 700, 'mono');
        ctx.fillStyle = acc;
        ctx.textAlign = 'left';
        ctx.fillText(label, x, ft + 34);
        setFont(ctx, label === 'TANGGAL' ? 11 : 14, 700, label === 'TANGGAL' ? 'mono' : 'sans');
        ctx.fillStyle = ink;
        ctx.fillText(value, x, ft + 53);
      });
      barcode(ctx, 432, ft + 30, 132, 26, withAlpha(ink, 0.88), `${title}-${dateShort}`);
      setFont(ctx, 6.4, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.7);
      ctx.textAlign = 'right';
      ctx.fillText('PS-027 · ADMIT ONE', 564, ft + 68);
      setFont(ctx, 6.4, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.58);
      ctx.textAlign = 'left';
      ctx.fillText('TANPA PENGEMBALIAN · SATU MALAM · POSEA LIVE', 36, ft + 82);
    } else {
      dashedLine(ctx, 16, 584, ft + 14, withAlpha(ink, 0.45), 1.2, [6, 5]);
      notch(ctx, ft + 14, 9);
      const cells: [string, string][] = [
        ['KURSI', '2A'],
        ['BARIS', 'C'],
        ['PINTU', '04'],
      ];
      cells.forEach(([label, value], i) => {
        const x = 36 + i * 90;
        roundRectPath(ctx, x, ft + 30, 82, 34, 4);
        ctx.strokeStyle = withAlpha(ink, 0.42);
        ctx.lineWidth = 1;
        ctx.stroke();
        setFont(ctx, 6.2, 700, 'mono');
        ctx.fillStyle = acc;
        ctx.textAlign = 'left';
        ctx.fillText(label, x + 10, ft + 43);
        setFont(ctx, 15, 800, 'sans');
        ctx.fillStyle = ink;
        ctx.fillText(value, x + 10, ft + 59);
      });
      barcode(ctx, 410, ft + 30, 154, 32, withAlpha(ink, 0.88), `${title}-${dateShort}`);
      setFont(ctx, 6.6, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.7);
      ctx.textAlign = 'right';
      ctx.fillText('PS-027-ADMIT · POSEA LIVE', 564, ft + 75);
      hline(ctx, 36, 384, ft + 80, withAlpha(ink, 0.25), 1);
      setFont(ctx, 7, 700, 'mono');
      ctx.fillStyle = acc;
      ctx.textAlign = 'left';
      ctx.fillText('TANGGAL', 36, ft + 96);
      setFont(ctx, 10.5, 600, 'mono');
      ctx.fillStyle = ink;
      ctx.fillText(dateShort, 92, ft + 96);
      setFont(ctx, 6.4, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.58);
      ctx.fillText('TANPA PENGEMBALIAN · SATU MALAM PENUH LAGU', 36, ft + 111);
      ctx.textAlign = 'right';
      ctx.fillText('ADMIT ONE', 564, ft + 96);
    }
  },
};
/* ------------------------------------------------------------------ */
/* 2. Piringan Hitam                                                   */
/* ------------------------------------------------------------------ */
const VINYL_TRACKS: [string, string, string][] = [
  ['A1', 'Melodi Jendela', '3:42'],
  ['A2', 'Kereta Terakhir', '4:08'],
  ['A3', 'Hujan di Teras', '3:15'],
];

function vinylDisc(ctx: Ctx, cx: number, cy: number, r: number, label: string, labelInk: string, ring: string, hole: string): void {
  ctx.save();
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.32)';
  ctx.shadowBlur = r * 0.16;
  ctx.shadowOffsetY = r * 0.07;
  ctx.fillStyle = '#141519';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  for (let k = 0.93; k > 0.4; k -= 0.062) {
    ctx.strokeStyle = k > 0.88 ? 'rgba(255,255,255,0.17)' : 'rgba(255,255,255,0.075)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(cx, cy, r * k, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = r * 0.05;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.8, Math.PI * 1.06, Math.PI * 1.33);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.8, Math.PI * 0.08, Math.PI * 0.2);
  ctx.stroke();
  ctx.fillStyle = label;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ring;
  ctx.lineWidth = Math.max(0.9, r * 0.016);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.17, 0.4, 3.6);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = hole;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = labelInk;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  setFont(ctx, Math.max(5, r * 0.075), 700, 'mono');
  ctx.fillText('POSEA', cx, cy + r * 0.23);
  ctx.restore();
}

const piringanHitam: FrameDef = {
  id: 'piringan-hitam',
  name: 'Piringan Hitam',
  category: 'musik',
  categoryLabel: 'Musik',
  blurb: 'Sleeve vinyl kraft dengan piringan hitam mengintip dan daftar lagu sisi A.',
  layouts: ['polaroid1', 'grid4'],
  primaryLayout: 'polaroid1',
  palettes: ['champagne', 'sage', 'graphite'],
  slotRadius: 3,
  sampleTitle: 'Sisi A',
  back(a) {
    const { ctx, D, layout, palette: p, title } = a;
    const dark = p.id === 'graphite';
    const paper = dark ? mix(p.bg, '#40372E', 0.5) : mix(p.bg, '#EAD8BC', 0.42);
    const ink = p.ink;
    const sub = withAlpha(ink, 0.66);
    const acc = inkAccent(p);
    const labelInk = dark ? '#2A2620' : '#FBF5E8';
    const hole = dark ? '#2B2622' : '#F6EFE2';
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 600, D);
    const rand = seeded(`vinyl-${title}`);
    ctx.fillStyle = withAlpha(dark ? '#FFFFFF' : '#3A2A18', 0.05);
    for (let i = 0; i < 90; i++) ctx.fillRect(rand() * 600, rand() * D, 1.2 + rand() * 1.8, 0.8);
    ctx.strokeStyle = withAlpha(ink, 0.22);
    ctx.lineWidth = 1;
    ctx.strokeRect(13.5, 13.5, 573, D - 27);
    ctx.textBaseline = 'alphabetic';
    if (layout.id === 'polaroid1') {
      vinylDisc(ctx, 62, 54, 96, p.accent, labelInk, hole, hole);
      setFont(ctx, 7.4, 700, 'mono');
      ctx.fillStyle = acc;
      ctx.textAlign = 'right';
      spacedText(ctx, 'POSEA RECORDINGS · PS-033', 564, 28, 1.1, 'right');
    } else {
      setFont(ctx, 8, 700, 'mono');
      ctx.fillStyle = acc;
      ctx.textAlign = 'left';
      spacedText(ctx, 'POSEA RECORDINGS · PS-033', 36, 30, 1.2);
      fitText(ctx, title, 36, 70, 320, 40, 600, 'serif', { color: ink, min: 18 });
      hline(ctx, 36, 280, 84, withAlpha(ink, 0.32), 1);
      setFont(ctx, 7.6, 600, 'mono');
      ctx.fillStyle = sub;
      ctx.fillText('SISI A · 33⅓ RPM · STEREO', 36, 99);
      vinylDisc(ctx, 470, 98, 86, p.accent, labelInk, hole, hole);
    }
  },
  front(a) {
    const { ctx, layout, palette: p, title, dateText, dateShort } = a;
    const dark = p.id === 'graphite';
    const ink = p.ink;
    const sub = withAlpha(ink, 0.66);
    const acc = inkAccent(p);
    const ft = footerTop(layout);
    layout.slots.forEach((s) => strokeSlot(ctx, s, withAlpha(ink, 0.34), 1.2, a.frame.slotRadius));
    ctx.textBaseline = 'alphabetic';
    if (layout.id === 'polaroid1') {
      setFont(ctx, 7.8, 700, 'mono');
      ctx.fillStyle = acc;
      ctx.textAlign = 'left';
      spacedText(ctx, 'SISI A · 33⅓ RPM · STEREO', 40, ft + 28, 1.2);
      fitText(ctx, title, 40, ft + 62, 360, 34, 600, 'serif', { color: ink, min: 17 });
      fillRect(ctx, 40, ft + 73, 44, 3, p.accent, 1.5);
      VINYL_TRACKS.forEach(([code, name, dur], i) => {
        const y = ft + 94 + i * 15;
        setFont(ctx, 7.6, 700, 'mono');
        ctx.fillStyle = acc;
        ctx.fillText(code, 40, y);
        setFont(ctx, 9.4, 500, 'mono');
        ctx.fillStyle = withAlpha(ink, 0.88);
        ctx.fillText(name, 72, y);
        const nw = ctx.measureText(name).width;
        setFont(ctx, 8, 600, 'mono');
        ctx.fillStyle = sub;
        ctx.textAlign = 'right';
        ctx.fillText(dur, 354, y);
        dots(ctx, 72 + nw + 7, 354 - 26, y - 3, withAlpha(ink, 0.38), 0.9, 4);
        ctx.textAlign = 'left';
      });
      const bx = 492;
      const by = ft + 74;
      const br = 46;
      ctx.save();
      ctx.fillStyle = dark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.32)';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(bx, by, br - 5.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      setFont(ctx, 23, 600, 'serif');
      ctx.fillText('33⅓', bx, by + 2);
      setFont(ctx, 7, 700, 'mono');
      ctx.fillStyle = acc;
      spacedText(ctx, 'RPM', bx, by + 16, 1.6, 'center');
      setFont(ctx, 6, 600, 'mono');
      ctx.fillStyle = sub;
      spacedText(ctx, 'SIDE A', bx, by + 27, 1.1, 'center');
      ctx.restore();
      hline(ctx, 40, 560, ft + 140, withAlpha(ink, 0.22), 1);
      setFont(ctx, 7, 600, 'mono');
      ctx.fillStyle = sub;
      ctx.textAlign = 'left';
      ctx.fillText(ellipsize(ctx, `POSEA RECORDINGS · ${dateText.toUpperCase()}`, 360), 40, ft + 156);
      ctx.textAlign = 'right';
      ctx.fillText('STEREO · PS-033', 560, ft + 156);
    } else {
      hline(ctx, 36, 564, ft + 9, withAlpha(ink, 0.38), 1);
      setFont(ctx, 6.8, 700, 'mono');
      ctx.fillStyle = acc;
      ctx.textAlign = 'left';
      spacedText(ctx, 'SISI A · DAFTAR LAGU', 36, ft + 25, 1.1);
      VINYL_TRACKS.forEach(([code, name, dur], i) => {
        const y = ft + 40 + i * 12.5;
        setFont(ctx, 7, 700, 'mono');
        ctx.fillStyle = acc;
        ctx.fillText(code, 36, y);
        setFont(ctx, 8.4, 500, 'mono');
        ctx.fillStyle = withAlpha(ink, 0.88);
        ctx.fillText(name, 62, y);
        const nw = ctx.measureText(name).width;
        setFont(ctx, 7.4, 600, 'mono');
        ctx.fillStyle = sub;
        ctx.textAlign = 'right';
        ctx.fillText(dur, 312, y);
        dots(ctx, 62 + nw + 6, 312 - 24, y - 3, withAlpha(ink, 0.36), 0.85, 4);
        ctx.textAlign = 'left';
      });
      const bx = 516;
      const by = ft + 46;
      ctx.save();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, by, 25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(bx, by, 21, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      setFont(ctx, 13, 600, 'serif');
      ctx.fillText('33⅓', bx, by + 1);
      setFont(ctx, 5.4, 700, 'mono');
      ctx.fillStyle = acc;
      spacedText(ctx, 'RPM · SIDE A', bx, by + 12, 0.8, 'center');
      ctx.restore();
      ctx.textAlign = 'left';
      setFont(ctx, 6.8, 600, 'mono');
      ctx.fillStyle = sub;
      ctx.fillText(ellipsize(ctx, `POSEA RECORDINGS · ${dateText.toUpperCase()}`, 330), 36, ft + 81);
      ctx.textAlign = 'right';
      ctx.fillText(`PS-033 · ${dateShort}`, 564, ft + 81);
    }
  },
};
/* ------------------------------------------------------------------ */
/* 3. Kilat News                                                       */
/* ------------------------------------------------------------------ */
const NEWS_RED = '#C62F32';

const kilatNews: FrameDef = {
  id: 'kilat-news',
  name: 'Kilat News',
  category: 'koran',
  categoryLabel: 'Koran',
  blurb: 'Overlay siaran berita TV: pil LANGSUNG, bingkai bidik, dan ticker berjalan.',
  layouts: ['grid4', 'strip4'],
  primaryLayout: 'grid4',
  palettes: ['graphite', 'putih', 'rose'],
  slotRadius: 2,
  sampleTitle: 'Kabar Siang',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateText } = a;
    const ink = p.ink;
    const acc = inkAccent(p);
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, 600, D);
    ctx.save();
    ctx.strokeStyle = withAlpha(ink, 0.05);
    ctx.lineWidth = 1;
    for (let x = 24; x <= 576; x += 69) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, D);
      ctx.stroke();
    }
    for (let y = 8; y < D; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(600, y + 0.5);
      ctx.stroke();
    }
    ctx.restore();
    ctx.textBaseline = 'alphabetic';
    if (compact(layout)) {
      fillRect(ctx, 0, 0, 600, 22, ink);
      fillRect(ctx, 24, 7, 8, 8, NEWS_RED);
      setFont(ctx, 8.8, 800, 'sans');
      ctx.fillStyle = p.bg;
      ctx.textAlign = 'left';
      ctx.fillText('KILAT NEWS', 39, 15.6);
      setFont(ctx, 7.2, 600, 'mono');
      ctx.fillStyle = withAlpha(p.bg, 0.78);
      ctx.textAlign = 'right';
      spacedText(ctx, '18.30 WIB · CH 04 · SIARAN LANGSUNG', 576, 15.2, 1.1, 'right');
      // LANGSUNG pill + headline on one line
      setFont(ctx, 8.6, 800, 'sans');
      const tw = ctx.measureText('LANGSUNG').width;
      const pw = 24 + tw + 11;
      fillRect(ctx, 24, 31, pw, 21, NEWS_RED, 10.5);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(24 + 13, 41.5, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillText('LANGSUNG', 24 + 21, 44.6);
      ctx.fillStyle = ink;
      fitText(ctx, title.toUpperCase(), 24 + pw + 12, 48, 576 - (24 + pw + 12), 25, 800, 'sans', { color: ink, min: 14 });
      fillRect(ctx, 24, 59, 552, 1.4, withAlpha(ink, 0.3));
      fillRect(ctx, 24, 57.6, 96, 4, NEWS_RED);
    } else {
      fillRect(ctx, 0, 0, 600, 22, ink);
      fillRect(ctx, 24, 7, 8, 8, NEWS_RED);
      setFont(ctx, 8.8, 800, 'sans');
      ctx.fillStyle = p.bg;
      ctx.textAlign = 'left';
      ctx.fillText('KILAT NEWS', 39, 15.6);
      setFont(ctx, 6.8, 600, 'mono');
      ctx.fillStyle = withAlpha(p.bg, 0.76);
      spacedText(ctx, 'BULETIN VISUAL POSEA TV', 300, 15, 1.2, 'center');
      spacedText(ctx, 'CH 04', 576, 15, 1.2, 'right');
      // LANGSUNG pill
      setFont(ctx, 9.4, 800, 'sans');
      const tw = ctx.measureText('LANGSUNG').width;
      const pw = 15 + 7 + tw + 14;
      fillRect(ctx, 24, 34, pw, 22, NEWS_RED, 11);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(24 + 15, 45, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillText('LANGSUNG', 24 + 23, 48.4);
      setFont(ctx, 7.6, 700, 'mono');
      ctx.fillStyle = ink;
      spacedText(ctx, 'LAPORAN LANGSUNG DARI LOKASI', 24 + pw + 12, 48.4, 1.1);
      // timestamp block
      ctx.textAlign = 'right';
      setFont(ctx, 6.4, 700, 'mono');
      ctx.fillStyle = acc;
      spacedText(ctx, 'WAKTU SIAR', 576, 38, 1.2, 'right');
      setFont(ctx, 12, 700, 'mono');
      ctx.fillStyle = ink;
      ctx.fillText('18.30 WIB', 576, 52);
      setFont(ctx, 6.8, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.68);
      ctx.fillText(dateText.toUpperCase(), 576, 63);
      // headline
      fitText(ctx, title.toUpperCase(), 24, 100, 552, 46, 800, 'sans', { color: ink, min: 22 });
      fillRect(ctx, 24, 106, 552, 1.4, withAlpha(ink, 0.3));
      fillRect(ctx, 24, 104.6, 128, 4.2, NEWS_RED);
    }
  },
  front(a) {
    const { ctx, D, layout, palette: p, title, dateText, dateShort } = a;
    const ink = p.ink;
    const bg = p.bg;
    const acc = inkAccent(p);
    const ft = footerTop(layout);
    const c = compact(layout);
    layout.slots.forEach((s) => {
      strokeSlot(ctx, s, withAlpha(ink, 0.24), 1, a.frame.slotRadius);
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.94)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'square';
      const b = 14;
      const o = 7;
      const corners: [number, number, number, number][] = [
        [s.x + o, s.y + o, 1, 1],
        [s.x + s.w - o, s.y + o, -1, 1],
        [s.x + o, s.y + s.h - o, 1, -1],
        [s.x + s.w - o, s.y + s.h - o, -1, -1],
      ];
      corners.forEach(([x, y, dx, dy]) => {
        ctx.beginPath();
        ctx.moveTo(x + dx * b, y);
        ctx.lineTo(x, y);
        ctx.lineTo(x, y + dy * b);
        ctx.stroke();
      });
      ctx.restore();
    });
    // ticker tape
    const tickH = c ? 30 : 28;
    const ty = D - tickH;
    fillRect(ctx, 0, ty, 600, tickH, ink);
    fillRect(ctx, 0, ty - 2.5, 600, 2.5, NEWS_RED);
    const lw = c ? 128 : 118;
    fillRect(ctx, 0, ty, lw, tickH, NEWS_RED);
    setFont(ctx, c ? 8.6 : 8.2, 800, 'sans');
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BERITA TERKINI', lw / 2, ty + tickH / 2 + 0.8);
    ctx.fillStyle = NEWS_RED;
    for (let i = 0; i < 2; i++) {
      const x = lw + 7 + i * 7;
      ctx.beginPath();
      ctx.moveTo(x, ty + tickH / 2 - 5);
      ctx.lineTo(x + 5, ty + tickH / 2);
      ctx.lineTo(x, ty + tickH / 2 + 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(lw + 24, ty, 600 - lw - 34, tickH);
    ctx.clip();
    setFont(ctx, 8.2, 600, 'mono');
    ctx.fillStyle = withAlpha(bg, 0.95);
    ctx.textAlign = 'left';
    const tick = `FOTO LANGSUNG  ·  ${title.toUpperCase()}  ·  ${dateText.toUpperCase()}  ·  POSEA TV  ·  KIRIM FOTO TERBAIKMU HARI INI  ·  `;
    ctx.fillText(tick, lw + 26, ty + tickH / 2 + 0.8);
    ctx.fillText(tick, lw + 26 + ctx.measureText(tick).width, ty + tickH / 2 + 0.8);
    ctx.restore();
    ctx.textBaseline = 'alphabetic';
    // lower third
    const y0 = ft + 8;
    const y1 = ty - 2.5;
    const lh = y1 - y0;
    fillRect(ctx, 24, y0 + 2, 5, lh - 8, NEWS_RED, 1);
    setFont(ctx, 6.8, 700, 'mono');
    ctx.fillStyle = acc;
    ctx.textAlign = 'left';
    spacedText(ctx, 'LAPORAN LANGSUNG · POSEA TV', 38, y0 + 12, 1, 'left');
    fitText(ctx, title.toUpperCase(), 38, y0 + (lh >= 56 ? 35 : 30), 374, 18, 800, 'sans', { color: ink, min: 11 });
    roundRectPath(ctx, 426, y0, 150, lh - 4, 4);
    ctx.strokeStyle = withAlpha(ink, 0.55);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    const midY = y0 + (lh - 4) / 2;
    ctx.fillStyle = NEWS_RED;
    ctx.beginPath();
    ctx.arc(441, midY, 3.4, 0, Math.PI * 2);
    ctx.fill();
    setFont(ctx, 8.4, 800, 'mono');
    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.fillText('LIVE', 450, midY + 3.2);
    setFont(ctx, 9.6, 700, 'mono');
    ctx.textAlign = 'right';
    ctx.fillText('18.30 WIB', 566, midY + 3.4);
    setFont(ctx, 6.4, 600, 'mono');
    ctx.fillStyle = withAlpha(ink, 0.62);
    ctx.textAlign = 'left';
    ctx.fillText(dateShort, 38, y0 + 24);
  },
};
/* ------------------------------------------------------------------ */
/* 4. Kopi Pagi                                                        */
/* ------------------------------------------------------------------ */
const kopiPagi: FrameDef = {
  id: 'kopi-pagi',
  name: 'Kopi Pagi',
  category: 'aesthetic',
  categoryLabel: 'Aesthetic',
  blurb: 'Kertas kafe krem dengan noda cangkir, selotip, dan catatan pesanan pagi.',
  layouts: ['polaroid1', 'grid4'],
  primaryLayout: 'polaroid1',
  palettes: ['champagne', 'sage', 'putih'],
  slotRadius: 4,
  sampleTitle: 'Kopi Pagi',
  back(a) {
    const { ctx, D, layout, palette: p, title } = a;
    const ink = p.ink;
    const acc = inkAccent(p);
    const paper = mix(p.bg, '#F3E7D3', 0.55);
    const stain = '#B58A62';
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 600, D);
    // dotted tablecloth grid
    ctx.save();
    ctx.fillStyle = withAlpha(ink, 0.07);
    for (let y = 18; y < D; y += 22) {
      for (let x = 18; x < 600; x += 22) {
        ctx.beginPath();
        ctx.arc(x, y, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    coffeeRing(ctx, 522, D - 74, 44, withAlpha(stain, 0.34), 5);
    coffeeRing(ctx, 68, 64, 24, withAlpha(stain, 0.24), 3);
    ctx.textBaseline = 'alphabetic';
    if (layout.id !== 'polaroid1') {
      fillRect(ctx, 0, 0, 600, 6, ink);
      setFont(ctx, 8.2, 700, 'mono');
      ctx.fillStyle = acc;
      ctx.textAlign = 'left';
      spacedText(ctx, 'POSEA COFFEE · MEJA 04', 36, 38, 1.4);
      fitText(ctx, title, 36, 84, 370, 46, 600, 'serif', { italic: true, color: ink, min: 24 });
      coffeeCup(ctx, 512, 62, 52, ink, acc);
      ctx.textAlign = 'right';
      setFont(ctx, 6.8, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.62);
      spacedText(ctx, 'PESANAN PAGI', 564, 36, 1.1, 'right');
      dashedLine(ctx, 36, 564, 100, withAlpha(ink, 0.34), 1.2, [6, 5]);
    } else {
      setFont(ctx, 7, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.6);
      ctx.textAlign = 'right';
      spacedText(ctx, 'POSEA COFFEE', 560, 20, 1.2, 'right');
    }
  },
  front(a) {
    const { ctx, layout, palette: p, title, dateShort } = a;
    const ink = p.ink;
    const acc = inkAccent(p);
    const paper = mix(p.bg, '#F3E7D3', 0.55);
    const tapeColor = withAlpha(mix(p.accent, '#D8C3A2', 0.45), 0.86);
    const ft = footerTop(layout);
    const polaroid = layout.id === 'polaroid1';
    layout.slots.forEach((s) => {
      strokeSlot(ctx, s, withAlpha(ink, 0.32), 1.3, a.frame.slotRadius);
      fillRect(ctx, s.x + 12, s.y + 12, 22, 22, withAlpha('#FFFFFF', 0.86), 4);
      fillRect(ctx, s.x + 16, s.y + 16, 14, 14, withAlpha(p.accent, 0.7), 3);
    });
    const first = layout.slots[0];
    const last = layout.slots[layout.slots.length - 1];
    tape(ctx, first.x + 20, first.y + 2, 58, 17, -0.58, tapeColor);
    tape(ctx, last.x + last.w - 20, last.y + 2, 58, 17, 0.58, tapeColor);
    ctx.textBaseline = 'alphabetic';
    if (polaroid) {
      setFont(ctx, 7.4, 700, 'mono');
      ctx.fillStyle = acc;
      ctx.textAlign = 'left';
      spacedText(ctx, 'POSEA COFFEE · STRUK PAGI', 40, ft + 28, 1.3);
      ctx.textAlign = 'right';
      ctx.fillStyle = withAlpha(ink, 0.66);
      spacedText(ctx, 'MEJA 04', 560, ft + 28, 1.2, 'right');
      fitText(ctx, title, 40, ft + 68, 370, 36, 600, 'serif', { italic: true, color: ink, min: 19 });
      coffeeCup(ctx, 506, ft + 60, 58, ink, acc);
      dashedLine(ctx, 40, 560, ft + 82, withAlpha(ink, 0.38), 1.2, [5, 4]);
      const rows: [string, string][] = [
        ['Kopi susu gula aren', '28K'],
        ['Roti bakar cokelat', '18K'],
      ];
      rows.forEach(([name, price], i) => {
        const y = ft + 100 + i * 16;
        setFont(ctx, 9, 500, 'mono');
        ctx.fillStyle = withAlpha(ink, 0.88);
        ctx.textAlign = 'left';
        ctx.fillText(name, 40, y);
        const nw = ctx.measureText(name).width;
        setFont(ctx, 9, 600, 'mono');
        ctx.fillStyle = ink;
        ctx.textAlign = 'right';
        ctx.fillText(price, 348, y);
        dots(ctx, 40 + nw + 8, 348 - 30, y - 3, withAlpha(ink, 0.36), 0.9, 4.2);
      });
      hline(ctx, 40, 348, ft + 128, withAlpha(ink, 0.24), 1);
      setFont(ctx, 8.6, 700, 'mono');
      ctx.fillStyle = ink;
      ctx.textAlign = 'left';
      ctx.fillText('TOTAL', 40, ft + 146);
      ctx.fillText('46K', 348, ft + 146);
      ctx.textAlign = 'right';
      setFont(ctx, 7, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.62);
      ctx.fillText(`TUNAI · ${dateShort}`, 560, ft + 146);
      barcode(ctx, 392, ft + 100, 166, 22, withAlpha(ink, 0.82), `kopi-${title}`);
      setFont(ctx, 6.2, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.58);
      spacedText(ctx, 'TERIMA KASIH · SAMPAI PAGI LAGI', 558, ft + 134, 0.9, 'right');
      ctx.textAlign = 'left';
    } else {
      dashedLine(ctx, 36, 564, ft + 12, withAlpha(ink, 0.36), 1.2, [6, 5]);
      setFont(ctx, 7.2, 700, 'mono');
      ctx.fillStyle = acc;
      ctx.textAlign = 'left';
      spacedText(ctx, 'POSEA COFFEE · STRUK PAGI', 36, ft + 31, 1.2);
      fitText(ctx, title, 36, ft + 62, 300, 28, 600, 'serif', { italic: true, color: ink, min: 16 });
      coffeeCup(ctx, 458, ft + 48, 42, ink, acc);
      tag(ctx, 'TOTAL 46K', 564, ft + 20, 21, 7.6, ink, paper, 'right', 10);
      setFont(ctx, 7.2, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.66);
      ctx.textAlign = 'right';
      ctx.fillText(`MEJA 04 · ${dateShort}`, 564, ft + 66);
      ctx.textAlign = 'left';
    }
  },
};

/* ------------------------------------------------------------------ */
/* 5. Liburan Pantai                                                   */
/* ------------------------------------------------------------------ */
const liburanPantai: FrameDef = {
  id: 'liburan-pantai',
  name: 'Liburan Pantai',
  category: 'modern',
  categoryLabel: 'Modern',
  blurb: 'Tiket pulang pergi ke pantai dengan pita laut, matahari terbenam, dan garis ombak.',
  layouts: ['strip4', 'polaroid1'],
  primaryLayout: 'strip4',
  palettes: ['sage', 'champagne', 'putih'],
  slotRadius: 6,
  sampleTitle: 'Liburan Pantai',
  back(a) {
    const { ctx, D, layout, palette: p, title } = a;
    const ink = p.ink;
    const sea = '#2E6E7A';
    const sand = mix(p.bg, '#F3E7D0', 0.52);
    const c = compact(layout);
    ctx.fillStyle = sand;
    ctx.fillRect(0, 0, 600, D);
    ctx.textBaseline = 'alphabetic';
    if (c) {
      fillRect(ctx, 0, 0, 600, 21, sea);
      setFont(ctx, 7.4, 700, 'mono');
      ctx.fillStyle = '#F7F1E4';
      ctx.textAlign = 'left';
      spacedText(ctx, 'POSEA TRAVEL', 36, 13.6, 1.6);
      ctx.textAlign = 'right';
      spacedText(ctx, 'TIKET PULANG PERGI · PANTAI', 564, 13.6, 1.1, 'right');
      fitText(ctx, title, 36, 55, 380, 34, 600, 'serif', { italic: true, color: ink, min: 19 });
      sunsetDot(ctx, 534, 48, 23);
      setFont(ctx, 6.8, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.64);
      ctx.textAlign = 'left';
      spacedText(ctx, 'BERANGKAT 12.00 WIB · GERBANG 07', 36, 68, 1, 'left');
    } else {
      fillRect(ctx, 0, 0, 600, 16, sea);
      setFont(ctx, 7.4, 700, 'mono');
      ctx.fillStyle = '#F7F1E4';
      ctx.textAlign = 'left';
      spacedText(ctx, 'POSEA TRAVEL', 40, 11.4, 1.6);
      ctx.textAlign = 'right';
      spacedText(ctx, 'TIKET PULANG PERGI', 560, 11.4, 1.2, 'right');
    }
    waves(ctx, 36, D - 24, 528, 5, 1, 7, withAlpha(sea, 0.35), 1.6);
  },
  front(a) {
    const { ctx, layout, palette: p, title, dateShort } = a;
    const ink = p.ink;
    const sea = '#2E6E7A';
    const deep = '#234F5C';
    const pad = p.accent;
    const ft = footerTop(layout);
    const polaroid = layout.id === 'polaroid1';
    layout.slots.forEach((s, i) => {
      strokeSlot(ctx, s, sea, 2.4, a.frame.slotRadius);
      strokeSlot(ctx, { x: s.x + 5, y: s.y + 5, w: s.w - 10, h: s.h - 10 }, withAlpha('#FFFFFF', 0.72), 1, Math.max(0, a.frame.slotRadius - 2));
      tag(ctx, `0${i + 1}`, s.x + 10, s.y + 10, 17, 6.8, sea, '#F7F1E4', 'left', 6);
    });
    ctx.textBaseline = 'alphabetic';
    if (polaroid) {
      waves(ctx, 40, ft + 16, 300, 5, 2, 9, withAlpha(sea, 0.6), 1.7);
      setFont(ctx, 7.2, 700, 'mono');
      ctx.fillStyle = sea;
      ctx.textAlign = 'left';
      spacedText(ctx, 'TIKET LIBURAN · PULANG PERGI', 40, ft + 46, 1.2);
      fitText(ctx, title, 40, ft + 84, 330, 38, 600, 'serif', { italic: true, color: ink, min: 20 });
      const cols: [string, string][] = [
        ['TUJUAN', 'PANTAI'],
        ['GERBANG', '07'],
        ['WAKTU', '12.00'],
      ];
      cols.forEach(([k, v], i) => {
        const x = 40 + i * 82;
        setFont(ctx, 6.2, 700, 'mono');
        ctx.fillStyle = withAlpha(ink, 0.56);
        ctx.textAlign = 'left';
        spacedText(ctx, k, x, ft + 104, 1);
        setFont(ctx, 8.4, 700, 'mono');
        ctx.fillStyle = ink;
        ctx.fillText(v, x, ft + 117);
      });
      sunsetDot(ctx, 508, ft + 62, 36);
      dashedLine(ctx, 40, 560, ft + 130, withAlpha(ink, 0.36), 1.2, [7, 5]);
      barcode(ctx, 40, ft + 141, 190, 20, deep, `pantai-${title}`);
      setFont(ctx, 6.8, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.66);
      ctx.textAlign = 'right';
      ctx.fillText(`POSEA TRAVEL · ${dateShort.toUpperCase()} · 12.00 WIB`, 560, ft + 154);
      ctx.textAlign = 'left';
    } else {
      fillRect(ctx, 0, ft, 600, 5, pad);
      waves(ctx, 36, ft + 17, 180, 4, 1, 6, withAlpha(sea, 0.7), 1.6);
      setFont(ctx, 7, 700, 'mono');
      ctx.fillStyle = sea;
      ctx.textAlign = 'left';
      spacedText(ctx, 'TIKET LIBURAN · PULANG PERGI', 36, ft + 37, 1.2);
      fitText(ctx, title, 36, ft + 68, 280, 32, 600, 'serif', { italic: true, color: ink, min: 17 });
      dashedLine(ctx, 392, 392, ft + 8, withAlpha(ink, 0.34), 1.2, [4, 4]);
      // vertical perforation drawn as dots
      for (let y = ft + 12; y < ft + 94; y += 7) {
        ctx.save();
        ctx.fillStyle = withAlpha(ink, 0.34);
        ctx.beginPath();
        ctx.arc(396, y, 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      sunsetDot(ctx, 438, ft + 34, 18);
      setFont(ctx, 6.4, 700, 'mono');
      ctx.fillStyle = sea;
      ctx.textAlign = 'left';
      spacedText(ctx, 'TUJUAN', 466, ft + 24, 1.1);
      fitText(ctx, 'Pantai', 466, ft + 44, 100, 20, 600, 'serif', { italic: true, color: ink, min: 13 });
      barcode(ctx, 412, ft + 56, 150, 17, deep, `pantai-${title}`);
      setFont(ctx, 6.2, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.62);
      ctx.fillText(dateShort.toUpperCase(), 412, ft + 90);
      ctx.textAlign = 'right';
      ctx.fillText('GERBANG 07 · 12.00', 564, ft + 90);
      ctx.textAlign = 'left';
    }
  },
};

/* ------------------------------------------------------------------ */
/* 6. Polaroid Lipat                                                   */
/* ------------------------------------------------------------------ */
const polaroidLipat: FrameDef = {
  id: 'polaroid-lipat',
  name: 'Polaroid Lipat',
  category: 'klasik',
  categoryLabel: 'Klasik',
  blurb: 'Bingkai polaroid putih tebal di atas meja kain, lengkap dengan klip kertas dan selotip.',
  layouts: ['grid4', 'magazine3'],
  primaryLayout: 'grid4',
  palettes: ['putih', 'champagne', 'sage'],
  slotRadius: 2,
  sampleTitle: 'Album Lipat',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateText } = a;
    const ink = p.ink;
    const acc = inkAccent(p);
    const linen = mix(p.bg, '#E7DECD', 0.58);
    const tapeColor = withAlpha(mix(p.accent, '#D7C3A2', 0.5), 0.8);
    const c = compact(layout);
    ctx.fillStyle = linen;
    ctx.fillRect(0, 0, 600, D);
    ctx.save();
    ctx.strokeStyle = withAlpha(ink, 0.05);
    ctx.lineWidth = 1;
    for (let x = -D; x < 600 + D; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + D, D);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, D);
      ctx.lineTo(x + D, 0);
      ctx.stroke();
    }
    ctx.restore();
    ctx.textBaseline = 'alphabetic';
    const topY = c ? 46 : 48;
    if (c) {
      tape(ctx, 300, 22, 126, 24, -0.035, tapeColor);
      setFont(ctx, 7.4, 700, 'mono');
      ctx.fillStyle = acc;
      ctx.textAlign = 'left';
      spacedText(ctx, 'ALBUM LIPAT · POSEA INSTANT', 36, topY, 1.3);
      fitText(ctx, title, 36, 84, 390, 46, 600, 'serif', { italic: true, color: ink, min: 24 });
      paperClip(ctx, 548, 56, 54, 0.42);
      doodleHeart(ctx, 560, 92, 9, withAlpha(acc, 0.8), 1.7, 0.18);
    } else {
      tape(ctx, 300, 28, 150, 27, -0.03, tapeColor);
      setFont(ctx, 8, 700, 'mono');
      ctx.fillStyle = acc;
      ctx.textAlign = 'left';
      spacedText(ctx, 'ALBUM LIPAT · POSEA INSTANT', 36, 68, 1.4);
      fitText(ctx, title, 36, 112, 390, 54, 600, 'serif', { italic: true, color: ink, min: 26 });
      ctx.textAlign = 'right';
      setFont(ctx, 7, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.62);
      spacedText(ctx, dateText.toUpperCase(), 564, 86, 1.1, 'right');
      paperClip(ctx, 552, 102, 46, 0.5);
      doodleArrow(ctx, 438, 96, 414, 74, 398, 78, withAlpha(acc, 0.8), 1.8);
    }
  },
  front(a) {
    const { ctx, layout, palette: p, title, dateShort } = a;
    const ink = p.ink;
    const acc = inkAccent(p);
    const matte = '#FBF8F2';
    const matteInk = '#2B2E33';
    const tapeColor = withAlpha(mix(p.accent, '#D7C3A2', 0.45), 0.82);
    const ft = footerTop(layout);
    const tight = compact(layout);
    const border = tight ? 6 : 5;
    const extra = tight ? 9 : 10;
    layout.slots.forEach((s, i) => {
      const ox = s.x - border;
      const oy = s.y - border;
      const ow = s.w + border * 2;
      const oh = s.h + border + extra;
      ctx.save();
      // soft drop shadow on the table
      fillRect(ctx, ox + 1.5, oy + 2.5, ow, oh, withAlpha('#1F2429', 0.16), 2);
      // matte frame strips around the photo (photo itself stays untouched inside the slot)
      fillRect(ctx, ox, oy, ow, border, matte);
      fillRect(ctx, s.x, s.y + s.h, s.w, extra, matte);
      fillRect(ctx, ox, s.y, border, s.h, matte);
      fillRect(ctx, s.x + s.w, s.y, border, s.h, matte);
      ctx.strokeStyle = withAlpha(matteInk, 0.12);
      ctx.lineWidth = 0.8;
      ctx.strokeRect(s.x + 0.4, s.y + 0.4, s.w - 0.8, s.h - 0.8);
      // handwritten-style caption on the thick bottom border
      setFont(ctx, tight ? 5.4 : 5.8, 600, 'mono');
      ctx.fillStyle = withAlpha(matteInk, 0.76);
      ctx.textAlign = 'left';
      const caption = tight ? `POSEA INSTANT · 0${i + 1}` : i === 0 ? `POSEA INSTANT · 01 · ${title}` : `POSEA INSTANT · 0${i + 1}`;
      ctx.fillText(ellipsize(ctx, caption, s.w - 20), s.x + 2, s.y + s.h + extra - 2.2);
      doodleHeart(ctx, s.x + s.w - 6, s.y + s.h + extra / 2, tight ? 2.3 : 2.6, withAlpha(acc, 0.9), 1.2, 0.1);
      ctx.restore();
    });
    const first = layout.slots[0];
    const last = layout.slots[layout.slots.length - 1];
    tape(ctx, first.x + 22, first.y - 2, 56, 17, -0.54, tapeColor);
    if (last !== first) tape(ctx, last.x + last.w - 22, last.y + last.h - border, 54, 16, -0.5, tapeColor);
    ctx.textBaseline = 'alphabetic';
    if (tight) {
      const s1 = layout.slots[1];
      paperClip(ctx, s1.x + s1.w - 26, s1.y + 12, 42, 0.38);
      dashedLine(ctx, 36, 564, ft + 11, withAlpha(ink, 0.3), 1.2, [6, 5]);
      setFont(ctx, 7.2, 700, 'mono');
      ctx.fillStyle = acc;
      ctx.textAlign = 'left';
      spacedText(ctx, 'ALBUM LIPAT · POSEA INSTANT', 36, ft + 31, 1.2);
      fitText(ctx, title, 36, ft + 62, 330, 29, 600, 'serif', { italic: true, color: ink, min: 16 });
      barcode(ctx, 428, ft + 28, 136, 19, withAlpha(ink, 0.82), `lipat-${title}`);
      setFont(ctx, 6.8, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.64);
      ctx.textAlign = 'right';
      ctx.fillText(`${dateShort} · 4 BINGKAI`, 564, ft + 66);
      ctx.textAlign = 'left';
    } else {
      dashedLine(ctx, 36, 564, ft + 14, withAlpha(ink, 0.3), 1.2, [6, 5]);
      setFont(ctx, 7.4, 700, 'mono');
      ctx.fillStyle = acc;
      ctx.textAlign = 'left';
      spacedText(ctx, 'ALBUM LIPAT · POSEA INSTANT', 36, ft + 38, 1.3);
      fitText(ctx, title, 36, ft + 76, 320, 36, 600, 'serif', { italic: true, color: ink, min: 19 });
      barcode(ctx, 416, ft + 34, 148, 21, withAlpha(ink, 0.82), `lipat-${title}`);
      setFont(ctx, 7, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.64);
      ctx.textAlign = 'right';
      ctx.fillText(`${dateShort} · LIPAT & SIMPAN`, 564, ft + 76);
      ctx.textAlign = 'left';
    }
  },
};

export const STUDIO_PACK: FrameDef[] = [
  tiketKonser,
  piringanHitam,
  kilatNews,
  kopiPagi,
  liburanPantai,
  polaroidLipat,
];
