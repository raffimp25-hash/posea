import type { FrameCategory, FrameDef, FrameDrawArgs, Palette } from './types';
import {
  MONO,
  SANS,
  SERIF,
  barcode,
  compact,
  dashedLine,
  drawCopyLines,
  drawFlower,
  drawMark,
  drawStamp,
  ellipsize,
  fillRect,
  fitSize,
  fitText,
  footerTop,
  hline,
  mix,
  roundRectPath,
  seeded,
  setFont,
  strokeSlot,
  withAlpha,
} from './draw-utils';
import { CHROME_PACK } from './packs/chrome';
import { DOODLE_PACK } from './packs/doodle';
import { FILM_PACK } from './packs/film';
import { KOREA_PACK } from './packs/korea';
import { POPART_PACK } from './packs/popart';
import { STUDIO_PACK } from './packs/studio';
import { Y2K_PACK } from './packs/y2k';
import { ZINE_PACK } from './packs/zine';

export const CATEGORIES: { id: FrameCategory | 'semua'; label: string }[] = [
  { id: 'semua', label: 'Semua' },
  { id: 'koran', label: 'Koran' },
  { id: 'musik', label: 'Musik' },
  { id: 'modern', label: 'Modern' },
  { id: 'aesthetic', label: 'Aesthetic' },
  { id: 'cute', label: 'Cute' },
  { id: 'klasik', label: 'Klasik' },
  { id: 'y2k', label: 'Y2K' },
  { id: 'korea', label: 'Korea' },
  { id: 'film', label: 'Film' },
  { id: 'movie', label: 'Movie' },
];

function pill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  bg: string,
  fg: string,
  align: 'left' | 'right' = 'left',
): void {
  setFont(ctx, size, 600, 'mono');
  const w = ctx.measureText(text).width + 20;
  const px = align === 'right' ? x - w : x;
  fillRect(ctx, px, y, w, 22, bg, 11);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, px + w / 2, y + 11.6);
  ctx.textBaseline = 'alphabetic';
}

function drawVinyl(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, p: Palette): void {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#17191c';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  for (let k = 0.62; k <= 0.96; k += 0.085) {
    ctx.strokeStyle = `rgba(255,255,255,${k > 0.9 ? 0.14 : 0.06})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(cx, cy, r * k, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = r * 0.06;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.82, Math.PI * 0.92, Math.PI * 1.28);
  ctx.stroke();

  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#17191c';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function gingham(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, p: Palette): void {
  const rows = 2;
  const cell = h / rows;
  ctx.save();
  for (let r = 0; r < rows; r++) {
    for (let cx = x, i = 0; cx < x + w; cx += cell, i++) {
      ctx.fillStyle = (i + r) % 2 === 0 ? withAlpha(p.accent, 0.62) : withAlpha(p.ink, 0.07);
      ctx.fillRect(cx, y + r * cell, Math.min(cell, x + w - cx), cell);
    }
  }
  ctx.restore();
}

function slotLine(ctx: CanvasRenderingContext2D, a: FrameDrawArgs): void {
  a.layout.slots.forEach((s) => strokeSlot(ctx, s, withAlpha(a.palette.ink, 0.24), 1, a.frame.slotRadius));
}

function miniMeta(
  ctx: CanvasRenderingContext2D,
  x: number,
  labelY: number,
  label: string,
  value: string,
  p: Palette,
  align: CanvasTextAlign = 'left',
): void {
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  setFont(ctx, 7.2, 600, 'mono');
  ctx.fillStyle = p.sub;
  ctx.fillText(label, x, labelY);
  setFont(ctx, 9.2, 600, 'mono');
  ctx.fillStyle = p.ink;
  ctx.fillText(ellipsize(ctx, value, 150), x, labelY + 13);
}

/* ------------------------------------------------------------------ */
/* 1. Kabar Pagi                                                       */
/* ------------------------------------------------------------------ */
const kabarPagi: FrameDef = {
  id: 'kabar-pagi',
  name: 'Kabar Pagi',
  category: 'koran',
  categoryLabel: 'Koran',
  blurb: 'Halaman depan koran dengan masthead serif dan kolom rapi.',
  layouts: ['strip4', 'grid4', 'magazine3'],
  primaryLayout: 'magazine3',
  palettes: ['putih', 'sage', 'rose', 'champagne'],
  slotRadius: 0,
  sampleTitle: 'Kabar Pagi',
  back(a) {
    const { ctx, D, layout, palette: p, title } = a;
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, 600, D);
    const top = layout.slots[0].y;
    ctx.strokeStyle = withAlpha(p.ink, 0.2);
    ctx.lineWidth = 1;
    ctx.strokeRect(13.5, 13.5, 573, D - 27);
    const mast = title.toUpperCase();
    if (compact(layout)) {
      fillRect(ctx, 24, 15, 552, 2, p.ink);
      const s = fitSize(ctx, mast, 552, 40, 700, 'serif', false, 18);
      setFont(ctx, s, 700, 'serif');
      ctx.fillStyle = p.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(ellipsize(ctx, mast, 552), 24, 55);
      fillRect(ctx, 24, 63, 552, 1, p.ink);
    } else {
      fillRect(ctx, 24, 15, 552, 2, p.ink);
      const s = fitSize(ctx, mast, 552, 64, 700, 'serif', false, 22);
      setFont(ctx, s, 700, 'serif');
      ctx.fillStyle = p.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(ellipsize(ctx, mast, 552), 24, top - 36);
      setFont(ctx, 9.2, 600, 'sans');
      ctx.fillStyle = withAlpha(p.ink, 0.78);
      ctx.textAlign = 'left';
      ctx.fillText('EDISI PAGI', 24, top - 15);
      ctx.textAlign = 'center';
      ctx.fillText(a.dateText.toUpperCase(), 300, top - 15);
      ctx.textAlign = 'right';
      ctx.fillText('POSEA STUDIO', 576, top - 15);
      fillRect(ctx, 24, top - 9, 552, 1, p.ink);
    }
  },
  front(a) {
    const { ctx, D, layout, palette: p, title, dateText } = a;
    const ft = footerTop(layout);
    const avail = D - ft;
    const rand = seeded(`${title}-${dateText}`);
    fillRect(ctx, 24, ft + 10, 552, 1, withAlpha(p.ink, 0.55));
    setFont(ctx, 8.4, 500, 'mono');
    ctx.fillStyle = withAlpha(p.ink, 0.82);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(ellipsize(ctx, `LIPUTAN FOTO · ${title.toUpperCase()}`, 360), 24, ft + avail * 0.32);
    ctx.textAlign = 'right';
    ctx.fillText(dateText.toUpperCase(), 576, ft + avail * 0.32);
    const y = ft + avail * 0.48;
    const cw = (552 - 36) / 3;
    const rows = avail >= 110 ? 3 : 2;
    for (let c = 0; c < 3; c++) {
      drawCopyLines(ctx, 24 + c * (cw + 18), y, cw, rows, withAlpha(p.ink, 0.42), rand, 8, 2.4);
    }
    layout.slots.forEach((s) => strokeSlot(ctx, s, withAlpha(p.ink, 0.22), 1, 0));
  },
};

/* ------------------------------------------------------------------ */
/* 2. Tabloid Malam                                                    */
/* ------------------------------------------------------------------ */
const tabloidMalam: FrameDef = {
  id: 'tabloid-malam',
  name: 'Tabloid Malam',
  category: 'koran',
  categoryLabel: 'Koran',
  blurb: 'Sampul tabloid monokrom dengan judul besar dan satu aksen tenang.',
  layouts: ['magazine3', 'grid4'],
  primaryLayout: 'magazine3',
  palettes: ['graphite', 'putih', 'champagne'],
  slotRadius: 6,
  sampleTitle: 'Edisi Malam',
  back(a) {
    const { ctx, layout, palette: p, title, dateText } = a;
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, 600, a.D);
    const top = layout.slots[0].y;
    ctx.save();
    ctx.strokeStyle = withAlpha(p.accent, 0.55);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(566, 4, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    setFont(ctx, 8.8, 600, 'mono');
    ctx.fillStyle = p.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('EDISI MALAM', 24, 28);
    ctx.textAlign = 'center';
    ctx.fillStyle = withAlpha(p.ink, 0.72);
    ctx.fillText('No. 027', 300, 28);
    ctx.textAlign = 'right';
    ctx.fillText(dateText.toUpperCase(), 532, 28);
    const mast = title.toUpperCase();
    const s = fitSize(ctx, mast, 552, 66, 800, 'sans', false, 22);
    setFont(ctx, s, 800, 'sans');
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'left';
    ctx.fillText(ellipsize(ctx, mast, 552), 24, top - 15);
    fillRect(ctx, 24, top - 8, 552, 2.6, p.accent);
  },
  front(a) {
    const { ctx, layout, palette: p, title, dateText } = a;
    const ft = footerTop(layout);
    const rand = seeded(`tabloid-${title}`);
    fillRect(ctx, 24, ft + 12, 38, 3, p.accent);
    fillRect(ctx, 70, ft + 13, 506, 1, withAlpha(p.ink, 0.25));
    setFont(ctx, 8.6, 600, 'mono');
    ctx.fillStyle = p.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(ellipsize(ctx, `FOTO UTAMA · ${title.toUpperCase()}`, 370), 24, ft + 33);
    ctx.textAlign = 'right';
    ctx.fillStyle = withAlpha(p.ink, 0.72);
    ctx.fillText(dateText.toUpperCase(), 576, ft + 33);
    drawCopyLines(ctx, 24, ft + 46, 552, 2, withAlpha(p.ink, 0.34), rand, 8, 2.4);
    layout.slots.forEach((s) => strokeSlot(ctx, s, withAlpha(p.ink, 0.2), 1, a.frame.slotRadius));
  },
};

/* ------------------------------------------------------------------ */
/* 3. Lagu Pilihan                                                     */
/* ------------------------------------------------------------------ */
/** Square album cover thumbnail with a small play disc, used by Lagu Pilihan. */
function drawCoverThumb(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  size: number,
  r: number,
  p: Palette,
): void {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.25)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = p.accent;
  roundRectPath(ctx, x, y, size, size, r);
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, x, y, size, size, r);
  ctx.clip();
  if (iw && ih) {
    const scale = Math.max(size / iw, size / ih);
    const sw = size / scale;
    const sh = size / scale;
    ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, size, size);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y, size, size * 0.34);
  } else {
    ctx.fillStyle = p.bg;
    ctx.fillRect(x, y, size, size);
  }
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, x + 0.75, y + 0.75, size - 1.5, size - 1.5, Math.max(2, r - 0.75));
  ctx.strokeStyle = withAlpha(p.ink, 0.28);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  const pr = Math.max(8, size * 0.2);
  const px = x + size - pr * 0.25;
  const py = y + size - pr * 0.25;
  ctx.save();
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.bg;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = p.bg;
  ctx.beginPath();
  ctx.moveTo(px - pr * 0.3, py - pr * 0.42);
  ctx.lineTo(px + pr * 0.46, py);
  ctx.lineTo(px - pr * 0.3, py + pr * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

const laguPilihan: FrameDef = {
  id: 'lagu-pilihan',
  name: 'Lagu Pilihan',
  category: 'musik',
  categoryLabel: 'Musik',
  blurb: 'Now playing dengan judul lagu, artis, dan bilah progres yang bisa diisi sendiri.',
  layouts: ['strip3', 'magazine3'],
  primaryLayout: 'magazine3',
  palettes: ['graphite', 'sage', 'putih'],
  slotRadius: 12,
  sampleTitle: 'Senja di Jendela',
  back(a) {
    const { ctx, layout, palette: p, title, dateText, song } = a;
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, 600, a.D);
    const artist = song.artist.trim() || 'Posea Studio';
    if (compact(layout)) {
      setFont(ctx, 7.8, 600, 'mono');
      ctx.fillStyle = p.accent;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('SEDANG DIPUTAR', 24, 19);
      ctx.textAlign = 'right';
      ctx.fillText('SISI A · 01', 516, 19);
      if (a.cover) {
        drawCoverThumb(ctx, a.cover, 524, 9, 48, 10, p);
      } else {
        ctx.fillStyle = p.accent;
        ctx.beginPath();
        ctx.arc(554, 36, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.bg;
        ctx.beginPath();
        ctx.moveTo(550, 30);
        ctx.lineTo(561, 36);
        ctx.lineTo(550, 42);
        ctx.closePath();
        ctx.fill();
      }
      fitText(ctx, title, 24, 42, 470, 30, 600, 'serif', { color: p.ink, min: 14 });
      setFont(ctx, 12, 500, 'sans');
      ctx.fillStyle = p.sub;
      ctx.textAlign = 'left';
      ctx.fillText(ellipsize(ctx, artist, 430), 24, 59);
      fillRect(ctx, 24, 65, 552, 2, withAlpha(p.ink, 0.18), 1);
      fillRect(ctx, 24, 65, 210, 2, p.accent, 1);
    } else {
      setFont(ctx, 8.6, 600, 'mono');
      ctx.fillStyle = p.accent;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('SEDANG DIPUTAR', 24, 29);
      ctx.textAlign = 'right';
      ctx.fillText('SISI A · 01', 492, 29);
      if (a.cover) {
        drawCoverThumb(ctx, a.cover, 500, 20, 72, 14, p);
      } else {
        ctx.fillStyle = p.accent;
        ctx.beginPath();
        ctx.arc(544, 64, 25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.bg;
        ctx.beginPath();
        ctx.moveTo(538, 53);
        ctx.lineTo(554, 64);
        ctx.lineTo(538, 75);
        ctx.closePath();
        ctx.fill();
      }
      fitText(ctx, title, 24, 72, 470, 44, 600, 'serif', { color: p.ink, min: 18 });
      setFont(ctx, 14, 500, 'sans');
      ctx.fillStyle = p.sub;
      ctx.textAlign = 'left';
      ctx.fillText(ellipsize(ctx, artist, 430), 24, 94);
      fillRect(ctx, 24, 112, 464, 3, withAlpha(p.ink, 0.16), 1.5);
      fillRect(ctx, 24, 112, 176, 3, p.accent, 1.5);
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.arc(200, 113.5, 4.6, 0, Math.PI * 2);
      ctx.fill();
      setFont(ctx, 8, 500, 'mono');
      ctx.fillStyle = p.sub;
      ctx.textAlign = 'left';
      ctx.fillText('1:24', 24, 127);
      ctx.textAlign = 'right';
      ctx.fillText('3:42', 488, 127);
      ctx.fillText(dateText.toUpperCase(), 576, 127);
      ctx.textAlign = 'left';
    }
  },
  front(a) {
    const { ctx, D, layout, palette: p, dateText } = a;
    const ft = footerTop(layout);
    const avail = D - ft;
    fillRect(ctx, 24, ft + 10, 552, 1, withAlpha(p.ink, 0.35));
    const base = ft + avail * 0.64;
    const heights = [6, 15, 10, 22, 13, 26, 9, 18, 7, 20];
    heights.forEach((h, i) => {
      fillRect(ctx, 24 + i * 8, base - h, 3.4, h, i % 3 === 0 ? p.accent : withAlpha(p.ink, 0.55), 1.6);
    });
    setFont(ctx, 8.8, 600, 'mono');
    ctx.fillStyle = p.sub;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('POSEA SESSION', 122, base - 2);
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'right';
    ctx.fillText(dateText.toUpperCase(), 576, base - 2);
    slotLine(ctx, a);
  },
};

/* ------------------------------------------------------------------ */
/* 4. Sampul Album                                                     */
/* ------------------------------------------------------------------ */
const sampulAlbum: FrameDef = {
  id: 'sampul-album',
  name: 'Sampul Album',
  category: 'musik',
  categoryLabel: 'Musik',
  blurb: 'Sleeve vinyl minimalis dengan daftar lagu dan piringan hitam di sudut.',
  layouts: ['polaroid1', 'grid4'],
  primaryLayout: 'polaroid1',
  palettes: ['champagne', 'putih', 'sage', 'graphite'],
  slotRadius: 6,
  sampleTitle: 'Sisi A',
  back(a) {
    const { ctx, layout, palette: p, title } = a;
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, 600, a.D);
    if (layout.id !== 'polaroid1') {
      setFont(ctx, 8.5, 600, 'mono');
      ctx.fillStyle = p.accent;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('POSEA RECORDS', 24, 30);
      ctx.textAlign = 'right';
      ctx.fillStyle = withAlpha(p.ink, 0.7);
      ctx.fillText('PS-004 · SISI A', 576, 30);
      fitText(ctx, title, 24, 82, 552, 46, 600, 'serif', { color: p.ink, min: 20 });
      fillRect(ctx, 24, 98, 552, 1, withAlpha(p.ink, 0.35));
    }
  },
  front(a) {
    const { ctx, layout, palette: p, title } = a;
    if (layout.id === 'polaroid1') {
      const s = layout.slots[0];
      pill(ctx, 'PS-004 · SISI A', s.x + 14, s.y + 14, 8, p.bg, p.ink);
      drawVinyl(ctx, 504, 556, 58, p);
      const top = footerTop(layout);
      setFont(ctx, 8.5, 600, 'mono');
      ctx.fillStyle = p.accent;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('POSEA RECORDS · 33⅓ RPM', 36, top + 24);
      fitText(ctx, title, 36, top + 68, 408, 36, 600, 'serif', { color: p.ink, min: 18 });
      const tracks = ['01  Senja di Jendela', '02  Ruang Tunggu', '03  Pulang'];
      setFont(ctx, 8.6, 500, 'mono');
      ctx.fillStyle = withAlpha(p.ink, 0.72);
      tracks.forEach((t, i) => ctx.fillText(t, 36, top + 94 + i * 15));
      ctx.textAlign = 'right';
      ctx.fillStyle = withAlpha(p.ink, 0.56);
      ctx.fillText('SISI B · TETAP DI RUMAH', 576, top + 146);
      strokeSlot(ctx, s, withAlpha(p.ink, 0.2), 1, a.frame.slotRadius);
    } else {
      layout.slots.forEach((s, i) => {
        fillRect(ctx, s.x + 8, s.y + s.h - 25, 28, 17, p.bg, 8.5);
        setFont(ctx, 7.2, 600, 'mono');
        ctx.fillStyle = p.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`A${i + 1}`, s.x + 22, s.y + s.h - 16);
        ctx.textBaseline = 'alphabetic';
        strokeSlot(ctx, s, withAlpha(p.ink, 0.22), 1, a.frame.slotRadius);
      });
      const ft = footerTop(layout);
      fillRect(ctx, 24, ft + 12, 552, 1, withAlpha(p.ink, 0.4));
      setFont(ctx, 8.5, 600, 'mono');
      ctx.fillStyle = withAlpha(p.ink, 0.7);
      ctx.textAlign = 'left';
      ctx.fillText('EMPAT LAGU UNTUK DIINGAT', 24, ft + 40);
      ctx.textAlign = 'right';
      ctx.fillStyle = p.accent;
      ctx.fillText('POSEA RECORDS · 33⅓ RPM', 576, ft + 40);
      fillRect(ctx, 24, ft + 56, 552, 1, withAlpha(p.ink, 0.16));
    }
  },
};

/* ------------------------------------------------------------------ */
/* 5. Sampul                                                           */
/* ------------------------------------------------------------------ */
const sampul: FrameDef = {
  id: 'sampul',
  name: 'Sampul',
  category: 'modern',
  categoryLabel: 'Modern',
  blurb: 'Sampul majalah editorial dengan masthead besar, nomor edisi, dan barcode.',
  layouts: ['magazine3', 'polaroid1'],
  primaryLayout: 'magazine3',
  palettes: ['putih', 'rose', 'sage', 'champagne', 'graphite'],
  slotRadius: 10,
  sampleTitle: 'Posea',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateText } = a;
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, 600, D);
    if (layout.id === 'polaroid1') return;
    const top = layout.slots[0].y;
    setFont(ctx, 8.5, 600, 'mono');
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('EDISI No. 04', 24, 27);
    ctx.textAlign = 'center';
    ctx.fillStyle = p.sub;
    ctx.fillText(dateText.toUpperCase(), 300, 27);
    ctx.textAlign = 'right';
    ctx.fillStyle = p.accent;
    ctx.fillText('POSEA', 576, 27);
    const mast = title.toUpperCase();
    const s = fitSize(ctx, mast, 552, 88, 650, 'serif', false, 30);
    setFont(ctx, s, 650, 'serif');
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'left';
    ctx.fillText(ellipsize(ctx, mast, 552), 24, top - 15);
  },
  front(a) {
    const { ctx, layout, palette: p, title, dateText, dateShort } = a;
    const s0 = layout.slots[0];
    if (layout.id === 'magazine3') {
      pill(ctx, `EDISI KOLEKTOR · ${dateShort}`, s0.x + 14, s0.y + 14, 8, p.bg, p.ink);
      const ft = footerTop(layout);
      fillRect(ctx, 24, ft + 10, 552, 1, withAlpha(p.ink, 0.35));
      setFont(ctx, 8.4, 600, 'mono');
      ctx.fillStyle = p.accent;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('POSEA · EDISI KOLEKTOR', 24, ft + 34);
      fitText(ctx, `${title} · potret, gaya, dan cerita harian.`, 24, ft + 58, 420, 17, 500, 'serif', {
        italic: true,
        color: p.ink,
        min: 11,
      });
      barcode(ctx, 470, ft + 26, 106, 30, withAlpha(p.ink, 0.85), title);
      setFont(ctx, 7.4, 500, 'mono');
      ctx.fillStyle = p.sub;
      ctx.textAlign = 'left';
      ctx.fillText(dateShort, 470, ft + 68);
      layout.slots.forEach((s) => strokeSlot(ctx, s, withAlpha(p.ink, 0.18), 1, a.frame.slotRadius));
    } else {
      pill(ctx, `POSEA · ${dateShort}`, s0.x + 14, s0.y + 14, 8, p.bg, p.ink);
      const ft = footerTop(layout);
      setFont(ctx, 8.4, 600, 'mono');
      ctx.fillStyle = p.accent;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('EDISI No. 04 · SAMPUL', 36, ft + 28);
      const mast = title.toUpperCase();
      const s = fitSize(ctx, mast, 528, 62, 650, 'serif', false, 26);
      setFont(ctx, s, 650, 'serif');
      ctx.fillStyle = p.ink;
      ctx.fillText(ellipsize(ctx, mast, 528), 36, ft + 98);
      fillRect(ctx, 36, ft + 114, 528, 1, withAlpha(p.ink, 0.4));
      barcode(ctx, 478, ft + 126, 86, 26, withAlpha(p.ink, 0.85), title);
      setFont(ctx, 8.2, 500, 'mono');
      ctx.fillStyle = withAlpha(p.ink, 0.7);
      ctx.fillText(`${dateText.toUpperCase()} · FOTO UTAMA`, 36, ft + 144);
      strokeSlot(ctx, s0, withAlpha(p.ink, 0.2), 1, a.frame.slotRadius);
    }
  },
};

/* ------------------------------------------------------------------ */
/* 6. Tiket                                                            */
/* ------------------------------------------------------------------ */
const tiket: FrameDef = {
  id: 'tiket',
  name: 'Tiket',
  category: 'modern',
  categoryLabel: 'Modern',
  blurb: 'Boarding pass bersih dengan perforasi, gate, kursi, dan tanggal.',
  layouts: ['magazine3', 'polaroid1'],
  primaryLayout: 'polaroid1',
  palettes: ['putih', 'sage', 'champagne', 'graphite'],
  slotRadius: 12,
  sampleTitle: 'Pulang',
  back(a) {
    const { ctx, layout, palette: p, title, dateShort } = a;
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, 600, a.D);
    if (layout.id !== 'magazine3') return;
    setFont(ctx, 12.5, 700, 'sans');
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('POSEA AIR', 24, 28);
    setFont(ctx, 8.4, 600, 'mono');
    ctx.fillStyle = p.accent;
    ctx.textAlign = 'right';
    ctx.fillText('BOARDING PASS', 576, 28);
    fitText(ctx, title, 24, 68, 372, 34, 700, 'sans', { color: p.ink, min: 18 });
    setFont(ctx, 7.2, 500, 'mono');
    ctx.fillStyle = p.sub;
    ctx.textAlign = 'right';
    ctx.fillText('GATE', 576, 46);
    setFont(ctx, 22, 700, 'sans');
    ctx.fillStyle = p.ink;
    ctx.fillText('04', 576, 68);
    setFont(ctx, 8, 600, 'mono');
    ctx.fillStyle = p.ink;
    ctx.fillText('KURSI 2A', 508, 68);
    dashedLine(ctx, 24, 576, 84, withAlpha(p.ink, 0.42), 1, [5, 5]);
    miniMeta(ctx, 24, 100, 'TANGGAL', dateShort, p);
    miniMeta(ctx, 214, 100, 'PENERBANGAN', 'PS-027', p);
    miniMeta(ctx, 404, 100, 'KELAS', 'JENDELA', p);
  },
  front(a) {
    const { ctx, layout, palette: p, title, dateShort, D } = a;
    const isPolaroid = layout.id === 'polaroid1';
    const s0 = layout.slots[0];
    const ft = footerTop(layout);
    if (isPolaroid) {
      pill(ctx, 'POSEA AIR · PS-027', s0.x + 14, s0.y + 14, 8, p.bg, p.ink);
      pill(ctx, 'GATE 04', s0.x + s0.w - 14, s0.y + 14, 8, p.bg, p.ink, 'right');
    }
    const perfo = ft + (isPolaroid ? 24 : 14);
    fillRect(ctx, 24, perfo + 13, 38, 3, p.accent);
    setFont(ctx, 7.2, 600, 'mono');
    ctx.fillStyle = p.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('PENUMPANG', 24, perfo + 31);
    fitText(ctx, title, 24, perfo + 54, 380, 25, 700, 'sans', { color: p.ink, min: 14 });
    barcode(ctx, 470, perfo + 22, 106, 30, withAlpha(p.ink, 0.85), title);
    const my = perfo + (isPolaroid ? 82 : 73);
    miniMeta(ctx, 24, my, 'TANGGAL', dateShort, p);
    miniMeta(ctx, 196, my, 'PENERBANGAN', 'PS-027', p);
    miniMeta(ctx, 388, my, 'KELAS', 'JENDELA', p);
    if (isPolaroid) {
      setFont(ctx, 7.4, 500, 'mono');
      ctx.fillStyle = withAlpha(p.ink, 0.62);
      ctx.textAlign = 'center';
      ctx.fillText('TERIMA KASIH SUDAH TERBANG BERSAMA POSEA', 300, D - 24);
    }
    layout.slots.forEach((s) => strokeSlot(ctx, s, withAlpha(p.ink, 0.2), 1, a.frame.slotRadius));
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(0, perfo, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(600, perfo, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    dashedLine(ctx, 24, 576, perfo, withAlpha(p.ink, 0.42), 1, [6, 5]);
  },
};

/* ------------------------------------------------------------------ */
/* 7. Arsip 35mm                                                       */
/* ------------------------------------------------------------------ */
const arsip35mm: FrameDef = {
  id: 'arsip-35mm',
  name: 'Arsip 35mm',
  category: 'aesthetic',
  categoryLabel: 'Aesthetic',
  blurb: 'Contact sheet film dengan lubang perforasi, nomor bingkai, dan kode waktu.',
  layouts: ['grid4', 'grid6', 'strip3'],
  primaryLayout: 'grid4',
  palettes: ['putih', 'sage', 'champagne', 'graphite'],
  slotRadius: 2,
  sampleTitle: 'Gulungan 04',
  back(a) {
    const { ctx, layout, palette: p, title, dateShort } = a;
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, 600, a.D);
    const top = layout.slots[0].y;
    const c = compact(layout);
    setFont(ctx, 8.4, 600, 'mono');
    ctx.fillStyle = p.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('ARSIP 35MM', 24, 24);
    ctx.textAlign = 'center';
    ctx.fillStyle = withAlpha(p.ink, 0.72);
    ctx.fillText('GULUNGAN 04', 300, 24);
    ctx.textAlign = 'right';
    ctx.fillText(dateShort, 576, 24);
    if (c) {
      fitText(ctx, title, 24, 55, 330, 28, 500, 'serif', { italic: true, color: p.ink, min: 14 });
      setFont(ctx, 8, 600, 'mono');
      ctx.fillStyle = withAlpha(p.ink, 0.62);
      ctx.textAlign = 'right';
      ctx.fillText('ISO 400', 576, 53);
    } else {
      fitText(ctx, title, 24, 80, 360, 34, 500, 'serif', { italic: true, color: p.ink, min: 16 });
      setFont(ctx, 8, 600, 'mono');
      ctx.fillStyle = withAlpha(p.ink, 0.62);
      ctx.textAlign = 'right';
      ctx.fillText('ISO 400 · 36 EXP', 576, 78);
    }
    hline(ctx, 24, 576, top - 10, withAlpha(p.ink, 0.5), 1);
  },
  front(a) {
    const { ctx, layout, palette: p, dateText, D } = a;
    const top = layout.slots[0].y;
    const ft = footerTop(layout);
    const avail = D - ft;
    for (let y = top + 8; y < ft - 12; y += 26) {
      fillRect(ctx, 10, y, 12, 15, withAlpha(p.ink, 0.27), 2.5);
      fillRect(ctx, 578, y, 12, 15, withAlpha(p.ink, 0.27), 2.5);
    }
    layout.slots.forEach((s, i) => {
      strokeSlot(ctx, s, withAlpha(p.ink, 0.28), 1, a.frame.slotRadius);
      fillRect(ctx, s.x + s.w - 42, s.y + s.h - 23, 32, 15, p.bg, 3);
      setFont(ctx, 7.2, 600, 'mono');
      ctx.fillStyle = p.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${12 + i}A`, s.x + s.w - 26, s.y + s.h - 15.2);
      ctx.textBaseline = 'alphabetic';
    });
    fillRect(ctx, 24, ft + 10, 552, 1, withAlpha(p.ink, 0.5));
    const y1 = ft + avail * 0.4;
    const y2 = ft + avail * 0.63;
    setFont(ctx, 8.3, 600, 'mono');
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'left';
    ctx.fillText('POSEA DARKROOM · ILFORD HP5 · 400 ISO', 24, y1);
    ctx.textAlign = 'right';
    ctx.fillText('HAL. 01/01', 576, y1);
    setFont(ctx, 7.8, 500, 'mono');
    ctx.fillStyle = withAlpha(p.ink, 0.64);
    ctx.textAlign = 'left';
    ctx.fillText(`FOTO: POSEA STUDIO · ${dateText.toUpperCase()}`, 24, y2);
    ctx.textAlign = 'right';
    ctx.fillText(`BINGKAI 12–${11 + layout.slots.length}A`, 576, y2);
  },
};

/* ------------------------------------------------------------------ */
/* 8. Polaroid                                                         */
/* ------------------------------------------------------------------ */
const polaroid: FrameDef = {
  id: 'polaroid',
  name: 'Polaroid',
  category: 'aesthetic',
  categoryLabel: 'Aesthetic',
  blurb: 'Polaroid putih klasik dengan ruang caption dan tanggal di bawah foto.',
  layouts: ['polaroid1', 'grid4'],
  primaryLayout: 'polaroid1',
  palettes: ['putih', 'rose', 'sage', 'champagne'],
  slotRadius: 2,
  sampleTitle: 'Hari yang Tenang',
  back(a) {
    const { ctx, layout, palette: p, title, dateText } = a;
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, 600, a.D);
    if (layout.id === 'polaroid1') {
      const s = layout.slots[0];
      ctx.save();
      ctx.shadowColor = 'rgba(20,22,25,0.22)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = mix(p.bg, '#FFFFFF', 0.65);
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.restore();
      ctx.strokeStyle = withAlpha(p.ink, 0.11);
      ctx.lineWidth = 1;
      ctx.strokeRect(11.5, 11.5, 577, a.D - 23);
    } else {
      fitText(ctx, title, 300, 68, 552, 42, 500, 'serif', {
        italic: true,
        color: p.ink,
        align: 'center',
        min: 20,
      });
      setFont(ctx, 8.4, 500, 'mono');
      ctx.fillStyle = withAlpha(p.ink, 0.7);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(dateText.toUpperCase(), 300, 90);
      layout.slots.forEach((s) => {
        ctx.save();
        ctx.shadowColor = 'rgba(20,22,25,0.2)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = mix(p.bg, '#FFFFFF', 0.72);
        roundRectPath(ctx, s.x - 5, s.y - 5, s.w + 10, s.h + 18, 3);
        ctx.fill();
        ctx.restore();
      });
    }
  },
  front(a) {
    const { ctx, D, layout, palette: p, title, dateText } = a;
    if (layout.id === 'polaroid1') {
      const s = layout.slots[0];
      strokeSlot(ctx, s, withAlpha(p.ink, 0.14), 1, a.frame.slotRadius);
      const ft = footerTop(layout);
      fitText(ctx, title, 48, ft + 82, 430, 38, 500, 'serif', { italic: true, color: p.ink, min: 18 });
      setFont(ctx, 10, 500, 'mono');
      ctx.fillStyle = withAlpha(p.ink, 0.7);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(dateText, 48, ft + 112);
      drawMark(ctx, 512, ft + 100, 9, withAlpha(p.ink, 0.72));
      setFont(ctx, 20, 600, 'serif');
      ctx.fillStyle = p.ink;
      ctx.textAlign = 'left';
      ctx.fillText('Posea', 526, ft + 107);
    } else {
      const words = ['satu', 'dua', 'tiga', 'empat', 'lima', 'enam'];
      layout.slots.forEach((s, i) => {
        strokeSlot(ctx, s, withAlpha(p.ink, 0.16), 1, a.frame.slotRadius);
        setFont(ctx, 10.5, 500, 'serif', true);
        ctx.fillStyle = withAlpha(p.ink, 0.76);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(words[i] ?? `${i + 1}`, s.x - 2, s.y + s.h + 9);
      });
      setFont(ctx, 8.2, 500, 'mono');
      ctx.fillStyle = withAlpha(p.ink, 0.66);
      ctx.textAlign = 'center';
      ctx.fillText(`POSEA STUDIO · ${dateText.toUpperCase()}`, 300, D - 24);
    }
  },
};

/* ------------------------------------------------------------------ */
/* 9. Buku Tempel                                                      */
/* ------------------------------------------------------------------ */
const bukuTempel: FrameDef = {
  id: 'buku-tempel',
  name: 'Buku Tempel',
  category: 'cute',
  categoryLabel: 'Cute',
  blurb: 'Kertas krem hangat, selotip kertas, dan satu bunga kering di sudut.',
  layouts: ['grid4', 'grid6', 'strip4'],
  primaryLayout: 'grid4',
  palettes: ['putih', 'rose', 'champagne', 'sage'],
  slotRadius: 2,
  sampleTitle: 'Hari Minggu',
  back(a) {
    const { ctx, layout, palette: p, title, dateText, dateShort } = a;
    const paper = mix(p.bg, '#FAF6EF', 0.46);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 600, a.D);
    ctx.strokeStyle = withAlpha(p.ink, 0.12);
    ctx.lineWidth = 1;
    ctx.strokeRect(14.5, 14.5, 571, a.D - 29);
    if (compact(layout)) {
      fitText(ctx, title, 34, 50, 380, 34, 600, 'serif', { italic: true, color: p.ink, min: 18 });
      setFont(ctx, 8.2, 600, 'mono');
      ctx.fillStyle = withAlpha(p.ink, 0.66);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(`BUKU TEMPEL · ${dateShort}`, 566, 46);
    } else {
      fitText(ctx, title, 34, 74, 390, 42, 600, 'serif', { italic: true, color: p.ink, min: 20 });
      setFont(ctx, 8.2, 600, 'mono');
      ctx.fillStyle = p.accent;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('BUKU TEMPEL', 566, 50);
      ctx.fillStyle = withAlpha(p.ink, 0.66);
      ctx.fillText(dateText.toUpperCase(), 566, 66);
    }
  },
  front(a) {
    const { ctx, D, layout, palette: p, dateText } = a;
    const ft = footerTop(layout);
    const avail = D - ft;
    const tapes = [
      withAlpha(p.accent, 0.76),
      'rgba(201,156,154,0.78)',
      'rgba(150,172,150,0.8)',
      'rgba(214,190,150,0.82)',
    ];
    layout.slots.forEach((s, i) => {
      const onRight = i % 2 === 1;
      const tc = tapes[(i + (layout.id === 'grid6' ? 1 : 0) + (layout.id === 'strip4' ? 2 : 0)) % tapes.length];
      ctx.save();
      ctx.translate(onRight ? s.x + s.w - 46 : s.x + 46, s.y + 1);
      ctx.rotate(onRight ? 0.13 : -0.13);
      fillRect(ctx, -38, -10, 76, 20, tc, 1.5);
      ctx.strokeStyle = 'rgba(255,255,255,0.34)';
      ctx.lineWidth = 1;
      for (let x = -28; x <= 28; x += 14) {
        ctx.beginPath();
        ctx.moveTo(x, -7);
        ctx.lineTo(x, 7);
        ctx.stroke();
      }
      ctx.restore();
      strokeSlot(ctx, s, withAlpha(p.ink, 0.15), 1, a.frame.slotRadius);
    });
    setFont(ctx, 8.3, 500, 'mono');
    ctx.fillStyle = withAlpha(p.ink, 0.68);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(dateText.toUpperCase(), 34, ft + avail * 0.5);
    ctx.textAlign = 'right';
    ctx.fillText('POSEA · BUKU TEMPEL', 530, ft + avail * 0.5);
    drawFlower(ctx, 556, ft + avail * 0.45 - 3, 11, withAlpha('#C99C9A', 0.88), withAlpha(p.accent, 0.96));
  },
};

/* ------------------------------------------------------------------ */
/* 10. Warung Manis                                                    */
/* ------------------------------------------------------------------ */
const warungManis: FrameDef = {
  id: 'warung-manis',
  name: 'Warung Manis',
  category: 'cute',
  categoryLabel: 'Cute',
  blurb: 'Label warung nostalgia dengan stempel bulat, daftar belanja, dan pita gingham.',
  layouts: ['polaroid1', 'strip4', 'grid6'],
  primaryLayout: 'polaroid1',
  palettes: ['putih', 'rose', 'sage', 'champagne'],
  slotRadius: 8,
  sampleTitle: 'Warung Manis',
  back(a) {
    const { ctx, layout, palette: p, title, dateText, dateShort } = a;
    const paper = mix(p.bg, '#FBF6EC', 0.35);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 600, a.D);
    roundRectPath(ctx, 14, 14, 572, a.D - 28, 18);
    ctx.strokeStyle = withAlpha(p.ink, 0.38);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    roundRectPath(ctx, 22, 22, 556, a.D - 44, 12);
    ctx.strokeStyle = withAlpha(p.ink, 0.2);
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (layout.id === 'polaroid1') return;
    if (compact(layout)) {
      fitText(ctx, title, 34, 49, 360, 36, 700, 'serif', { color: p.ink, min: 18 });
      setFont(ctx, 8.2, 600, 'mono');
      ctx.fillStyle = p.accent;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(`POSEA · ${dateShort}`, 566, 45);
    } else {
      fitText(ctx, title, 34, 70, 360, 42, 700, 'serif', { color: p.ink, min: 20 });
      setFont(ctx, 8.2, 600, 'mono');
      ctx.fillStyle = p.accent;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('POSEA STUDIO', 566, 48);
      ctx.fillStyle = withAlpha(p.ink, 0.68);
      ctx.fillText(dateText.toUpperCase(), 566, 64);
    }
  },
  front(a) {
    const { ctx, D, layout, palette: p, title, dateShort } = a;
    const paper = mix(p.bg, '#FBF6EC', 0.35);
    const ft = footerTop(layout);
    const avail = D - ft;
    if (layout.id === 'polaroid1') {
      const s = layout.slots[0];
      pill(ctx, 'POSEA · KENANGAN LOKAL', s.x + 14, s.y + 14, 8, p.bg, p.ink);
      strokeSlot(ctx, s, withAlpha(p.ink, 0.22), 1, a.frame.slotRadius);
      fitText(ctx, title, 40, ft + 54, 350, 38, 700, 'serif', { color: p.ink, min: 20 });
      setFont(ctx, 8.2, 600, 'mono');
      ctx.fillStyle = p.accent;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('SATU POSA, BANYAK CERITA', 40, ft + 74);
      const items: [string, string][] = [
        ['1× senyum manis', 'gratis'],
        ['1× pose canggung', 'bonus'],
      ];
      items.forEach(([left, right], i) => {
        const y = ft + 98 + i * 16;
        setFont(ctx, 9.2, 500, 'mono');
        ctx.fillStyle = withAlpha(p.ink, 0.84);
        ctx.textAlign = 'left';
        ctx.fillText(left, 40, y);
        const lw = ctx.measureText(left).width;
        ctx.textAlign = 'right';
        ctx.fillText(right, 432, y);
        const rw = ctx.measureText(right).width;
        ctx.save();
        ctx.strokeStyle = withAlpha(p.ink, 0.35);
        ctx.lineWidth = 1;
        ctx.setLineDash([1, 5]);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(40 + lw + 8, y - 3);
        ctx.lineTo(432 - rw - 8, y - 3);
        ctx.stroke();
        ctx.restore();
      });
      drawStamp(ctx, 512, ft + 94, 44, p.accent, paper);
      gingham(ctx, 30, D - 28, 540, 10, p);
    } else {
      dashedLine(ctx, 30, 570, ft + 8, withAlpha(p.ink, 0.36), 1, [4, 4]);
      setFont(ctx, 8.8, 500, 'mono');
      ctx.fillStyle = withAlpha(p.ink, 0.84);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('1× senyum manis  ·  1× tatapan hangat', 36, ft + avail * 0.46);
      ctx.textAlign = 'right';
      ctx.fillStyle = withAlpha(p.ink, 0.68);
      ctx.fillText(dateShort, 498, ft + avail * 0.46);
      drawStamp(ctx, 536, ft + avail * 0.36, 24, p.accent, paper);
      gingham(ctx, 30, D - 26, 540, 8, p);
      layout.slots.forEach((s) => strokeSlot(ctx, s, withAlpha(p.ink, 0.18), 1, a.frame.slotRadius));
    }
  },
};

/* ------------------------------------------------------------------ */
/* 11. Pita Klasik                                                     */
/* ------------------------------------------------------------------ */
const pitaKlasik: FrameDef = {
  id: 'pita-klasik',
  name: 'Pita Klasik',
  category: 'klasik',
  categoryLabel: 'Klasik',
  blurb: 'Photostrip putih minimalis dengan monogram kecil dan tanggal di kaki strip.',
  layouts: ['strip4', 'strip3', 'grid4'],
  primaryLayout: 'strip4',
  palettes: ['putih', 'sage', 'rose', 'champagne', 'graphite'],
  slotRadius: 10,
  sampleTitle: 'Posea',
  back(a) {
    const { ctx, layout, palette: p, title, dateShort } = a;
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, 600, a.D);
    const top = layout.slots[0].y;
    const c = compact(layout);
    drawMark(ctx, 38, c ? 31 : 44, c ? 9 : 12, p.accent);
    fitText(ctx, title, c ? 56 : 60, c ? 43 : 59, 380, c ? 28 : 38, 600, 'serif', {
      color: p.ink,
      min: 15,
    });
    setFont(ctx, 8.4, 600, 'mono');
    ctx.fillStyle = withAlpha(p.ink, 0.64);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(dateShort, 564, c ? 40 : 50);
    if (!c) fillRect(ctx, 36, top - 16, 528, 1, withAlpha(p.ink, 0.25));
  },
  front(a) {
    const { ctx, D, layout, palette: p, dateText } = a;
    slotLine(ctx, a);
    const ft = footerTop(layout);
    const avail = D - ft;
    const base = ft + (avail >= 96 ? 40 : 36);
    hline(ctx, 250, 276, base - 8, withAlpha(p.ink, 0.36), 1);
    hline(ctx, 324, 350, base - 8, withAlpha(p.ink, 0.36), 1);
    setFont(ctx, 26, 600, 'serif');
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('Posea', 300, base);
    setFont(ctx, 8, 500, 'mono');
    ctx.fillStyle = withAlpha(p.ink, 0.64);
    ctx.fillText(dateText.toUpperCase(), 300, base + 18);
  },
};

/* ------------------------------------------------------------------ */
/* 12. Resi Kenangan                                                   */
/* ------------------------------------------------------------------ */
const resiKenangan: FrameDef = {
  id: 'resi-kenangan',
  name: 'Resi Kenangan',
  category: 'klasik',
  categoryLabel: 'Klasik',
  blurb: 'Struk panjang berisi “1× senyum, 2× tawa”, garis putus-putus, dan total kenangan.',
  layouts: ['strip4', 'strip3', 'grid4'],
  primaryLayout: 'strip4',
  palettes: ['putih', 'rose', 'sage', 'champagne'],
  slotRadius: 4,
  sampleTitle: 'Resi Kenangan',
  back(a) {
    const { ctx, palette: p, title } = a;
    const paper = mix(p.bg, '#FFFDF8', 0.55);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 600, a.D);
    setFont(ctx, 8.2, 600, 'mono');
    ctx.fillStyle = p.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('POSEA STUDIO', 300, 22);
    fitText(ctx, title, 300, 48, 480, 30, 700, 'sans', { color: p.ink, align: 'center', min: 16 });
    dashedLine(ctx, 28, 572, 62, withAlpha(p.ink, 0.45), 1, [5, 5]);
  },
  front(a) {
    const { ctx, D, layout, palette: p, title, dateShort } = a;
    const ft = footerTop(layout);
    const avail = D - ft;
    const tight = avail < 100;
    dashedLine(ctx, 28, 572, ft + 8, withAlpha(p.ink, 0.45), 1, [5, 5]);
    const rows: [string, string][] = [
      ['1× senyum', 'tawa'],
      ['1× pose', 'gratis'],
      ['TOTAL', 'kenangan'],
    ];
    rows.forEach(([left, right], i) => {
      const y = ft + (tight ? 22 : 25) + i * (tight ? 12 : 13.5);
      const total = i === 2;
      setFont(ctx, total ? (tight ? 8.8 : 9.4) : tight ? 8.3 : 8.9, total ? 700 : 500, 'mono');
      ctx.fillStyle = total ? p.ink : withAlpha(p.ink, 0.84);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(left, 36, y);
      const lw = ctx.measureText(left).width;
      ctx.textAlign = 'right';
      ctx.fillText(right, 508, y);
      const rw = ctx.measureText(right).width;
      ctx.save();
      ctx.strokeStyle = withAlpha(p.ink, 0.36);
      ctx.lineWidth = 1;
      ctx.setLineDash([1, 5]);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(36 + lw + 8, y - 3);
      ctx.lineTo(508 - rw - 8, y - 3);
      ctx.stroke();
      ctx.restore();
    });
    const by = ft + avail - (tight ? 31 : 37);
    barcode(ctx, 478, by, 86, 18, withAlpha(p.ink, 0.82), title);
    setFont(ctx, 7.3, 500, 'mono');
    ctx.fillStyle = withAlpha(p.ink, 0.7);
    ctx.textAlign = 'left';
    ctx.fillText(`TERIMA KASIH SUDAH BERGAYA · ${dateShort}`, 36, by + 10);
    slotLine(ctx, a);
  },
};

export const FRAMES: FrameDef[] = [
  kabarPagi,
  tabloidMalam,
  laguPilihan,
  sampulAlbum,
  sampul,
  tiket,
  arsip35mm,
  polaroid,
  bukuTempel,
  warungManis,
  pitaKlasik,
  resiKenangan,
  ...Y2K_PACK,
  ...KOREA_PACK,
  ...FILM_PACK,
  ...STUDIO_PACK,
  ...CHROME_PACK,
  ...ZINE_PACK,
  ...POPART_PACK,
  ...DOODLE_PACK,
];

export const FRAME_MAP: Record<string, FrameDef> = Object.fromEntries(FRAMES.map((f) => [f.id, f]));

export function framesForLayout(layoutId: string): FrameDef[] {
  return FRAMES.filter((f) => (f.layouts as string[]).includes(layoutId));
}

// Re-export for convenience in canvas modules.
export { MONO, SANS, SERIF };
