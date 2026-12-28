import type { FrameDef } from '../types';
import { ellipsize, fillRect, footerTop, mix, setFont, withAlpha } from '../draw-utils';
import {
  bow,
  cloud,
  daisy,
  doodleFace,
  fillTitle,
  gingham,
  heart,
  heartOutline,
  leaf,
  paint,
  rad,
  rainbow,
  roundLine,
  scallopPlate,
  scallops,
  spaced,
  sparkle,
  star,
  starOutline,
} from './kit';

/* ================================================================== */
/* 1. Gingham Krem — butter gingham with scalloped cream plates        */
/* ================================================================== */

const G_BROWN = '#5C421D';
const G_CREAM = '#FFFBF0';
const G_BUTTER = '#FBF0CE';
const G_GINGHAM = '#EFCE7A';
const G_PINK = '#F2A7B4';

const ginghamKrem: FrameDef = {
  id: 'gingham-krem',
  name: 'Gingham Krem',
  category: 'cute',
  categoryLabel: 'Cute',
  blurb: 'Kain gingham mentega dengan bingkai kerang krem, pita kecil, dan bunga daisy bermuka lucu.',
  layouts: ['strip4', 'grid4', 'polaroid1'],
  primaryLayout: 'strip4',
  palettes: ['champagne', 'putih', 'rose'],
  slotRadius: 20,
  sampleTitle: 'Gingham Krem',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort, dateText } = a;
    const id = layout.id;
    const top = layout.slots[0].y;
    const ft = footerTop(layout);
    const ginghamTone = p.id === 'rose' ? '#F0B7B4' : p.id === 'putih' ? '#EBD7A6' : G_GINGHAM;

    ctx.fillStyle = G_BUTTER;
    ctx.fillRect(0, 0, 600, D);
    gingham(ctx, 0, 0, 600, D, 24, ginghamTone, 0.4);

    // tiny butter dots on the plain squares
    ctx.fillStyle = withAlpha('#FFFFFF', 0.5);
    for (let yy = 12; yy < D; yy += 24) {
      for (let xx = 12; xx < 600; xx += 24) {
        if ((Math.round(xx / 24) + Math.round(yy / 24)) % 2 === 0) {
          ctx.beginPath();
          ctx.arc(xx, yy, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // cream header band with hanging scallops
    if (top >= 72) {
      ctx.fillStyle = G_CREAM;
      ctx.fillRect(0, 0, 600, top - 2);
      scallops(ctx, 0, 600, top - 2, 8, G_CREAM, 1);
      ctx.fillStyle = withAlpha(G_BROWN, 0.16);
      ctx.fillRect(0, top - 4, 600, 1.2);

      if (top >= 114) {
        fillTitle(ctx, title, 34, 78, 58, {
          family: 'serif',
          weight: 700,
          maxW: 400,
          stops: [
            [0, '#7A5A2A'],
            [1, G_BROWN],
          ],
          shadow: '#FFFFFF',
          shadowX: 2.2,
          shadowY: 2.4,
        });
        spaced(ctx, 'POSEA · EDISI GINGHAM', 37, 101, 7.8, withAlpha(G_BROWN, 0.82), { spacing: 1.8 });
        bow(ctx, 512, 56, 26, G_PINK, '#C97988', '#FFE3E8', -0.08);
        daisy(ctx, 556, 96, 17, G_CREAM, '#F0C96A', 10, 0.25, true, G_BROWN);
        sparkle(ctx, 462, 92, 8, '#F0C96A');
        heart(ctx, 446, 38, 7, G_PINK);
      } else {
        fillTitle(ctx, title, 300, 48, 36, {
          family: 'serif',
          weight: 700,
          align: 'center',
          maxW: 360,
          stops: [
            [0, '#7A5A2A'],
            [1, G_BROWN],
          ],
          shadow: '#FFFFFF',
          shadowX: 1.8,
          shadowY: 2,
        });
        bow(ctx, 58, 38, 16, G_PINK, '#C97988', '#FFE3E8', -0.1);
        daisy(ctx, 542, 38, 15, '#FFFFFF', '#F0C96A', 10, 0.2, true, G_BROWN);
        sparkle(ctx, 92, 56, 6, '#F0C96A');
        sparkle(ctx, 508, 56, 6, '#F0C96A');
      }
    } else {
      bow(ctx, 58, 22, 11, G_PINK, '#C97988', '#FFE3E8', -0.12);
      daisy(ctx, 544, 21, 10, G_CREAM, '#F0C96A', 10, 0.2, false);
    }

    // shadows + scalloped cream mats behind each window
    layout.slots.forEach((s) => {
      paint(ctx, s.x - 6, s.y - 4, s.w + 14, s.h + 16, 'rgba(92,66,29,0.16)', a.frame.slotRadius + 9);
    });
    layout.slots.forEach((s) => {
      scallopPlate(ctx, s.x - 8, s.y - 8, s.w + 16, s.h + 16, a.frame.slotRadius + 8, G_CREAM, 5.6, 15);
    });

    // cream footer band
    if (id === 'polaroid1') {
      ctx.fillStyle = G_CREAM;
      ctx.fillRect(0, ft - 2, 600, D - ft + 2);
      scallops(ctx, 0, 600, ft - 2, 8, G_CREAM, -1);
      bow(ctx, 300, ft + 26, 20, G_PINK, '#C97988', '#FFE3E8', 0.04);
      fillTitle(ctx, title, 300, ft + 86, 58, {
        family: 'serif',
        weight: 700,
        align: 'center',
        maxW: 470,
        stops: [
          [0, '#7A5A2A'],
          [1, G_BROWN],
        ],
        shadow: '#FFFFFF',
        shadowX: 2.2,
        shadowY: 2.4,
      });
      setFont(ctx, 8.4, 600, 'mono');
      ctx.fillStyle = withAlpha(G_BROWN, 0.84);
      ctx.textBaseline = 'alphabetic';
      spaced(ctx, `${dateText.toUpperCase()} · POSEA STUDIO`, 300, ft + 110, 1.6, 'center');
      heart(ctx, 258, ft + 132, 8, G_PINK);
      daisy(ctx, 300, ft + 130, 11, '#FFFFFF', '#F0C96A', 10, 0.2, true, G_BROWN);
      heart(ctx, 342, ft + 132, 8, G_PINK);
      daisy(ctx, 118, ft + 64, 13, '#FFFFFF', '#F0C96A', 10, 0.2, false);
      daisy(ctx, 482, ft + 64, 13, '#FFFFFF', '#F0C96A', 10, 0.5, false);
    } else {
      const fh = D - ft;
      ctx.fillStyle = G_CREAM;
      ctx.fillRect(0, ft, 600, fh);
      scallops(ctx, 0, 600, ft, 8, G_CREAM, -1);
      ctx.fillStyle = withAlpha(G_BROWN, 0.14);
      ctx.fillRect(0, ft + 1.4, 600, 1);
      const y1 = ft + (fh >= 96 ? 46 : 38);
      const y2 = y1 + 16;
      setFont(ctx, 18.5, 700, 'serif');
      ctx.fillStyle = G_BROWN;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(ellipsize(ctx, title, 330), 38, y1);
      setFont(ctx, 8.4, 600, 'mono');
      ctx.fillStyle = withAlpha(G_BROWN, 0.82);
      ctx.textAlign = 'right';
      ctx.fillText(dateShort, 562, y1);
      spaced(ctx, 'POSEA STUDIO · EDISI GINGHAM', 38, y2, 7.4, withAlpha(G_BROWN, 0.78), { spacing: 1.5 });
      bow(ctx, 522, y2 - 4, 7, G_PINK, '#C97988', '#FFE3E8', 0);
      heart(ctx, 542, y2 - 4, 6.5, G_PINK);
      daisy(ctx, 560, y2 - 4, 8, '#F6DE9C', '#E2A94A', 8, 0.2, false);
    }
  },
  front(a) {
    const { ctx, layout } = a;
    const rr = a.frame.slotRadius;
    layout.slots.forEach((s, i) => {
      const even = i % 2 === 0;
      roundLine(ctx, s.x - 0.6, s.y - 0.6, s.w + 1.2, s.h + 1.2, rr + 0.6, withAlpha(G_BROWN, 0.5), 2);
      roundLine(ctx, s.x + 1.8, s.y + 1.8, s.w - 3.6, s.h - 3.6, Math.max(0, rr - 1.4), 'rgba(255,255,255,0.8)', 1.6);

      // ribbon bow peeking over a top corner
      bow(ctx, even ? s.x + 24 : s.x + s.w - 24, s.y + 4, 13, G_PINK, '#C97988', '#FFE3E8', even ? -0.18 : 0.18);

      // daisy sticker on the opposite bottom corner
      daisy(ctx, even ? s.x + s.w - 20 : s.x + 20, s.y + s.h - 20, 14, '#FFFFFF', '#F0C96A', 10, even ? 0.2 : 0.5, true, G_BROWN);

      // number roundel
      const nx = even ? s.x + 22 : s.x + s.w - 22;
      const ny = s.y + 24;
      ctx.fillStyle = G_CREAM;
      ctx.beginPath();
      ctx.arc(nx, ny, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = withAlpha(G_BROWN, 0.6);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      setFont(ctx, 8.6, 700, 'mono');
      ctx.fillStyle = G_BROWN;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`0${i + 1}`, nx, ny + 0.4);
      ctx.textBaseline = 'alphabetic';

      // tiny heart
      heart(ctx, even ? s.x + s.w - 42 : s.x + 42, even ? s.y + 22 : s.y + s.h - 24, 6, G_PINK);
    });
  },
};

/* ================================================================== */
/* 2. Jendela Pink — pink dotted grid with bubblegum windows           */
/* ================================================================== */

const P_INK = '#7C3B53';
const P_PINK = '#F5A3B8';
const P_PINK_D = '#DD7C98';
const P_CREAM = '#FFF7F2';

const jendelaPink: FrameDef = {
  id: 'jendela-pink',
  name: 'Jendela Pink',
  category: 'cute',
  categoryLabel: 'Cute',
  blurb: 'Kisi titik merah muda, jendela kerang berwarna permen, dan wajah coretan kecil di sela bingkai.',
  layouts: ['strip4', 'grid4', 'polaroid1'],
  primaryLayout: 'strip4',
  palettes: ['rose', 'putih', 'champagne'],
  slotRadius: 26,
  sampleTitle: 'Jendela Pink',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort, dateText } = a;
    const id = layout.id;
    const top = layout.slots[0].y;
    const ft = footerTop(layout);
    const pink = p.id === 'champagne' ? '#F6B49A' : p.id === 'putih' ? '#F7B7C8' : P_PINK;
    const pinkD = p.id === 'champagne' ? '#D9825F' : p.id === 'putih' ? '#DE8CA0' : P_PINK_D;
    const base = p.id === 'champagne' ? '#FDF1EA' : '#FDEEF2';

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 600, D);

    // dotted grid
    ctx.fillStyle = withAlpha(pinkD, 0.36);
    for (let yy = 12; yy < D; yy += 22) {
      const off = (Math.round(yy / 22) % 2) * 11;
      for (let xx = 12 + off; xx < 600; xx += 22) {
        ctx.beginPath();
        ctx.arc(xx, yy, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // faint ruled lines
    ctx.fillStyle = withAlpha(pinkD, 0.1);
    for (let yy = 44; yy < D; yy += 66) ctx.fillRect(0, yy, 600, 1.2);

    // big soft cloud of colour behind the grid
    ctx.fillStyle = rad(ctx, 300, D * 0.42, 20, D * 0.6, [
      [0, 'rgba(255,255,255,0.5)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.fillRect(0, 0, 600, D);

    // scalloped bubblegum mats
    layout.slots.forEach((s) => {
      paint(ctx, s.x - 6, s.y - 4, s.w + 14, s.h + 16, 'rgba(124,59,83,0.14)', a.frame.slotRadius + 9);
    });
    layout.slots.forEach((s, i) => {
      const even = i % 2 === 0;
      scallopPlate(ctx, s.x - 8, s.y - 8, s.w + 16, s.h + 16, a.frame.slotRadius + 8, even ? pink : P_CREAM, 5.6, 15);
      if (!even) {
        scallopPlate(ctx, s.x - 4.4, s.y - 4.4, s.w + 8.8, s.h + 8.8, a.frame.slotRadius + 4.4, pink, 4, 17);
      }
    });

    const bubble = (text: string, x: number, y: number, size: number, align: 'left' | 'center' | 'right', maxW: number) =>
      fillTitle(ctx, text, x, y, size, {
        weight: 800,
        align,
        maxW,
        stops: [
          [0, '#FFE9EF'],
          [0.55, '#F9C2D1'],
          [1, '#F08FAE'],
        ],
        stroke: P_INK,
        strokeW: Math.max(3, size * 0.095),
        shadow: 'rgba(255,255,255,0.95)',
        shadowX: 2.4,
        shadowY: 2.8,
      });

    if (top >= 72) {
      if (top >= 114) {
        bubble(title, 34, 80, 58, 'left', 372);
        spaced(ctx, 'POSEA · JENDELA PINK', 37, 102, 7.8, withAlpha(P_INK, 0.86), { spacing: 1.8 });
        doodleFace(ctx, 508, 60, 24, P_INK, 'rgba(240,120,150,0.6)', P_CREAM);
        doodleFace(ctx, 556, 94, 14, P_INK, 'rgba(240,120,150,0.6)', P_CREAM);
        heart(ctx, 456, 36, 7, pinkD);
        sparkle(ctx, 462, 88, 8, pinkD);
      } else {
        bubble(title, 300, 47, 36, 'center', 372);
        doodleFace(ctx, 56, 36, 14, P_INK, 'rgba(240,120,150,0.6)', P_CREAM);
        bow(ctx, 544, 36, 16, P_CREAM, '#D8A9A0', '#FFFFFF', 0.12);
        sparkle(ctx, 92, 56, 6, pinkD);
        sparkle(ctx, 508, 56, 6, pinkD);
      }
    } else {
      doodleFace(ctx, 52, 18, 9, P_INK, 'rgba(240,120,150,0.6)', P_CREAM);
      star(ctx, 548, 17, 8, '#F7D27C', 5, 0.45, 0.2);
      starOutline(ctx, 548, 17, 8, P_INK, 1.4, 5, 0.45, 0.2);
    }

    if (id === 'polaroid1') {
      fillTitle(ctx, title, 300, ft + 68, 62, {
        weight: 800,
        align: 'center',
        maxW: 460,
        stops: [
          [0, '#FFE9EF'],
          [0.55, '#F9C2D1'],
          [1, '#F08FAE'],
        ],
        stroke: P_INK,
        strokeW: 5.8,
        shadow: 'rgba(255,255,255,0.95)',
        shadowX: 2.6,
        shadowY: 3,
      });
      setFont(ctx, 8.4, 600, 'mono');
      ctx.fillStyle = withAlpha(P_INK, 0.86);
      ctx.textBaseline = 'alphabetic';
      spaced(ctx, `${dateText.toUpperCase()} · POSEA STUDIO`, 300, ft + 94, 1.7, 'center');
      doodleFace(ctx, 102, ft + 62, 18, P_INK, 'rgba(240,120,150,0.6)', P_CREAM);
      doodleFace(ctx, 498, ft + 62, 18, P_INK, 'rgba(240,120,150,0.6)', P_CREAM);
      star(ctx, 272, ft + 118, 8, '#F7D27C', 5, 0.45, 0.2);
      starOutline(ctx, 272, ft + 118, 8, P_INK, 1.5, 5, 0.45, 0.2);
      heart(ctx, 300, ft + 116, 11, pinkD);
      heartOutline(ctx, 300, ft + 116, 11, P_INK, 1.5);
      star(ctx, 328, ft + 118, 8, '#F7D27C', 5, 0.45, -0.2);
      starOutline(ctx, 328, ft + 118, 8, P_INK, 1.5, 5, 0.45, -0.2);
    } else {
      const fh = D - ft;
      const y1 = ft + (fh >= 96 ? 42 : 34);
      const y2 = y1 + 16;
      fillRect(ctx, 22, y1 - 26, 556, 58, 'rgba(255,255,255,0.76)', 18);
      roundLine(ctx, 22, y1 - 26, 556, 58, 18, withAlpha(pinkD, 0.55), 1.6);
      setFont(ctx, 18, 800, 'sans');
      ctx.fillStyle = P_INK;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(ellipsize(ctx, title, 310), 40, y1);
      setFont(ctx, 8.4, 600, 'mono');
      ctx.fillStyle = withAlpha(P_INK, 0.84);
      ctx.textAlign = 'right';
      ctx.fillText(dateShort, 560, y1);
      spaced(ctx, 'POSEA STUDIO · JENDELA PINK', 40, y2, 7.2, withAlpha(P_INK, 0.8), { spacing: 1.4 });
      heart(ctx, 532, y2 - 4, 6, pinkD);
      sparkle(ctx, 552, y2 - 4, 6, '#F7D27C');
    }
  },
  front(a) {
    const { ctx, layout } = a;
    const rr = a.frame.slotRadius;
    layout.slots.forEach((s, i) => {
      const even = i % 2 === 0;
      roundLine(ctx, s.x + 1.4, s.y + 1.4, s.w - 2.8, s.h - 2.8, Math.max(0, rr - 1.4), 'rgba(255,255,255,0.9)', 2.6);

      // little bubble dots along the top edge
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(s.x + s.w * 0.5 - 14 + k * 14, s.y + 12, 3.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // heart sticker in the top corner
      const hx = even ? s.x + 22 : s.x + s.w - 22;
      const hy = s.y + 24;
      heart(ctx, hx, hy, 10, even ? P_PINK : '#F7D27C');
      heartOutline(ctx, hx, hy, 10, P_INK, 1.5);

      // sparkle on the other bottom corner
      sparkle(ctx, even ? s.x + s.w - 22 : s.x + 22, s.y + s.h - 22, 11, '#FFFFFF', 0.2);

      // number circle
      const nx = even ? s.x + s.w - 24 : s.x + 24;
      const ny = s.y + s.h - 24;
      ctx.fillStyle = P_CREAM;
      ctx.beginPath();
      ctx.arc(nx, ny, 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = P_INK;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      setFont(ctx, 8.8, 700, 'mono');
      ctx.fillStyle = P_INK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`0${i + 1}`, nx, ny + 0.4);
      ctx.textBaseline = 'alphabetic';
    });
  },
};

/* ================================================================== */
/* 3. Taman Biru — blue gingham with ruffled white plates              */
/* ================================================================== */

const T_BLUE = '#2F5C96';
const T_SKY = '#A9C8EF';
const T_DEEP = '#6D93C9';
const T_CREAM = '#FFFDF6';
const T_BASE = '#EDF4FC';

const tamanBiru: FrameDef = {
  id: 'taman-biru',
  name: 'Taman Biru',
  category: 'cute',
  categoryLabel: 'Cute',
  blurb: 'Gingham biru langit, bingkai ruffle putih, awan kecil, dan pita yang melambai di kepala bingkai.',
  layouts: ['strip3', 'grid4'],
  primaryLayout: 'strip3',
  palettes: ['putih', 'rose', 'sage'],
  slotRadius: 24,
  sampleTitle: 'Taman Biru',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort } = a;
    const top = layout.slots[0].y;
    const ft = footerTop(layout);
    const sky = p.id === 'rose' ? '#B7C9EE' : p.id === 'sage' ? '#A6CDDD' : T_SKY;
    const deep = p.id === 'rose' ? '#7E8FC8' : p.id === 'sage' ? '#6399AF' : T_DEEP;
    const base = p.id === 'rose' ? '#F3F1FC' : p.id === 'sage' ? '#EEF8FA' : T_BASE;

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 600, D);
    gingham(ctx, 0, 0, 600, D, 24, sky, 0.4);

    // scattered star confetti
    ctx.fillStyle = withAlpha(deep, 0.5);
    for (let yy = 20; yy < D; yy += 48) {
      for (let xx = 16 + ((Math.round(yy / 48) % 2) * 24); xx < 600; xx += 48) {
        ctx.beginPath();
        ctx.arc(xx, yy, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // white fluffy cloud band at the top for headers
    if (top >= 72) {
      ctx.fillStyle = T_CREAM;
      ctx.fillRect(0, 0, 600, top - 14);
      const count = 9;
      for (let i = 0; i < count; i++) {
        const cx = 34 + i * ((600 - 68) / (count - 1));
        ctx.beginPath();
        ctx.arc(cx, top - 14, 17 + (i % 3) * 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = withAlpha(deep, 0.2);
      ctx.fillRect(0, top - 2, 600, 1.2);

      if (top >= 114) {
        fillTitle(ctx, title, 34, 72, 54, {
          family: 'serif',
          weight: 700,
          maxW: 400,
          stops: [
            [0, '#4A79B8'],
            [1, T_BLUE],
          ],
          shadow: '#FFFFFF',
          shadowX: 2.2,
          shadowY: 2.4,
        });
        spaced(ctx, 'POSEA · TAMAN BIRU', 37, 93, 7.8, withAlpha(T_BLUE, 0.84), { spacing: 1.8 });
        cloud(ctx, 522, 48, 90, '#FFFFFF', withAlpha(deep, 0.3));
        rainbow(ctx, 548, 88, 30, ['#F3A9B8', '#F7D27C', '#A9D4B4', '#9DBDEB'], 5);
        cloud(ctx, 548, 88, 54, '#FFFFFF');
        sparkle(ctx, 64, 22, 7, '#F7D27C');
        star(ctx, 452, 32, 7, '#F7D27C', 5, 0.45, 0.2);
      } else {
        fillTitle(ctx, title, 300, 44, 36, {
          family: 'serif',
          weight: 700,
          align: 'center',
          maxW: 350,
          stops: [
            [0, '#4A79B8'],
            [1, T_BLUE],
          ],
          shadow: '#FFFFFF',
          shadowX: 1.8,
          shadowY: 2,
        });
        cloud(ctx, 56, 38, 62, '#FFFFFF', withAlpha(deep, 0.3));
        cloud(ctx, 546, 36, 58, '#FFFFFF', withAlpha(deep, 0.3));
        star(ctx, 300, 16, 6, '#F7D27C', 5, 0.45, 0.2);
        starOutline(ctx, 300, 16, 6, T_BLUE, 1.3, 5, 0.45, 0.2);
        sparkle(ctx, 98, 22, 6, '#F7D27C');
        sparkle(ctx, 504, 22, 6, '#F7D27C');
      }
    }

    // ruffled white plates with a blue rim
    layout.slots.forEach((s) => {
      paint(ctx, s.x - 6, s.y - 4, s.w + 14, s.h + 16, 'rgba(47,92,150,0.18)', a.frame.slotRadius + 9);
    });
    layout.slots.forEach((s) => {
      scallopPlate(ctx, s.x - 8, s.y - 8, s.w + 16, s.h + 16, a.frame.slotRadius + 8, T_CREAM, 6.6, 14);
    });
    layout.slots.forEach((s) => {
      roundLine(ctx, s.x - 2.4, s.y - 2.4, s.w + 4.8, s.h + 4.8, a.frame.slotRadius + 2.4, withAlpha(deep, 0.6), 1.8);
    });

    // ribbon tails flanking the first slot (drawn on the header, behind nothing)
    const ribbon = (x: number, y: number, dir: 1 | -1, color: string) => {
      ctx.save();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dir * 34, y);
      ctx.lineTo(x + dir * 30, y + 13);
      ctx.lineTo(x + dir * 38, y + 24);
      ctx.lineTo(x + dir * 4, y + 24);
      ctx.lineTo(x - dir * 4, y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(47,92,150,0.4)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    };
    if (top >= 72 && top < 100) {
      ribbon(128, top - 44, -1, '#F3A9B8');
      ribbon(472, top - 44, 1, '#F7D27C');
    }

    // footer
    const fh = D - ft;
    ctx.fillStyle = T_CREAM;
    ctx.fillRect(0, ft, 600, fh);
    const bumps = 9;
    for (let i = 0; i < bumps; i++) {
      const cx = 34 + i * ((600 - 68) / (bumps - 1));
      ctx.beginPath();
      ctx.arc(cx, ft, 14 + (i % 2) * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = withAlpha(deep, 0.22);
    ctx.fillRect(0, ft + 15, 600, 1.2);

    const y1 = ft + (fh >= 96 ? 52 : 46);
    const y2 = y1 + 16;
    setFont(ctx, 18.5, 700, 'serif');
    ctx.fillStyle = T_BLUE;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(ellipsize(ctx, title, 320), 38, y1);
    setFont(ctx, 8.4, 600, 'mono');
    ctx.fillStyle = withAlpha(T_BLUE, 0.84);
    ctx.textAlign = 'right';
    ctx.fillText(dateShort, 562, y1);
    spaced(ctx, 'POSEA STUDIO · TAMAN BIRU', 38, y2, 7.4, withAlpha(T_BLUE, 0.8), { spacing: 1.5 });
    cloud(ctx, 520, y2 - 6, 34, base, withAlpha(deep, 0.3));
    star(ctx, 548, y2 - 4, 6.5, '#F7D27C', 5, 0.45, 0.2);
    starOutline(ctx, 548, y2 - 4, 6.5, T_BLUE, 1.3, 5, 0.45, 0.2);
  },
  front(a) {
    const { ctx, layout } = a;
    const p = a.palette;
    const deep = p.id === 'rose' ? '#7E8FC8' : p.id === 'sage' ? '#6399AF' : T_DEEP;
    const rr = a.frame.slotRadius;
    layout.slots.forEach((s, i) => {
      const even = i % 2 === 0;
      roundLine(ctx, s.x + 1.2, s.y + 1.2, s.w - 2.4, s.h - 2.4, Math.max(0, rr - 1.2), withAlpha(deep, 0.5), 2);

      // stitched inner thread
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.roundRect(s.x + 6, s.y + 6, s.w - 12, s.h - 12, Math.max(0, rr - 5));
      ctx.stroke();
      ctx.restore();

      // bow at the top-left / top-right
      bow(ctx, even ? s.x + 26 : s.x + s.w - 26, s.y + 6, 15, '#F3A9B8', '#C97988', '#FFE3E8', even ? -0.14 : 0.14);

      // cloud or star in the bottom corner
      if (even) cloud(ctx, s.x + s.w - 34, s.y + s.h - 24, 46, '#FFFFFF', withAlpha(deep, 0.3));
      else {
        star(ctx, s.x + 24, s.y + s.h - 24, 13, '#F7D27C', 5, 0.45, 0.2);
        starOutline(ctx, s.x + 24, s.y + s.h - 24, 13, T_BLUE, 1.6, 5, 0.45, 0.2);
      }
      sparkle(ctx, even ? s.x + 24 : s.x + s.w - 24, s.y + s.h - 24, 8, '#FFFFFF');

      // number pill
      const px = even ? s.x + 12 : s.x + s.w - 46;
      const py = even ? s.y + 12 : s.y + s.h - 30;
      fillRect(ctx, px, py, 34, 19, T_BLUE, 9.5);
      setFont(ctx, 8.6, 700, 'mono');
      ctx.fillStyle = T_CREAM;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`0${i + 1}`, px + 17, py + 9.8);
      ctx.textBaseline = 'alphabetic';
    });
  },
};

/* ================================================================== */
/* 4. Pagar Hijau — garden trellis with cream windows                  */
/* ================================================================== */

const H_GREEN = '#39623F';
const H_LEAF = '#6C9B6E';
const H_CREAM = '#FBF8EC';
const H_BASE = '#F2F5E7';

const pagarHijau: FrameDef = {
  id: 'pagar-hijau',
  name: 'Pagar Hijau',
  category: 'cute',
  categoryLabel: 'Cute',
  blurb: 'Kisi taman hijau zaitun, jendela krem bertepi garis, dan tangkai daun kecil yang menjalar di sudut.',
  layouts: ['grid4', 'magazine3'],
  primaryLayout: 'grid4',
  palettes: ['sage', 'putih', 'champagne'],
  slotRadius: 22,
  sampleTitle: 'Pagar Hijau',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort } = a;
    const id = layout.id;
    const top = layout.slots[0].y;
    const ft = footerTop(layout);
    const green = p.id === 'champagne' ? '#7C7A3F' : p.id === 'putih' ? '#4F6E52' : H_GREEN;
    const leafTone = p.id === 'champagne' ? '#B9A45C' : H_LEAF;
    const base = p.id === 'champagne' ? '#FAF4E3' : H_BASE;

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 600, D);

    // trellis lattice
    const cell = 26;
    for (let x = -D; x < 600 + D; x += cell) {
      ctx.strokeStyle = withAlpha(green, 0.2);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + D, D);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + D, 0);
      ctx.lineTo(x, D);
      ctx.stroke();
    }
    ctx.fillStyle = withAlpha(green, 0.09);
    for (let yy = 26; yy < D; yy += 52) {
      for (let xx = 26; xx < 600; xx += 52) {
        ctx.beginPath();
        ctx.moveTo(xx, yy - 5);
        ctx.lineTo(xx + 5, yy);
        ctx.lineTo(xx, yy + 5);
        ctx.lineTo(xx - 5, yy);
        ctx.closePath();
        ctx.fill();
      }
    }

    // header: title + leaf sprigs
    if (top >= 72) {
      ctx.fillStyle = withAlpha(H_CREAM, 0.9);
      ctx.fillRect(0, 0, 600, top - 8);
      ctx.fillStyle = withAlpha(green, 0.22);
      ctx.fillRect(0, top - 9, 600, 1.4);
      ctx.fillStyle = green;
      for (let xx = 8; xx < 600; xx += 12) {
        ctx.beginPath();
        ctx.arc(xx, top - 9, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      const isMag = id === 'magazine3';
      fillTitle(ctx, title, 36, isMag ? 84 : 74, isMag ? 64 : 56, {
        family: 'serif',
        weight: 700,
        maxW: isMag ? 378 : 392,
        stops: [
          [0, mix(green, '#FFFFFF', 0.22)],
          [0.6, green],
          [1, mix(green, '#0E1F11', 0.25)],
        ],
        shadow: withAlpha('#FFFFFF', 0.9),
        shadowX: 2.2,
        shadowY: 2.4,
      });
      spaced(ctx, 'POSEA · TAMAN RAHASIA', 39, isMag ? 108 : 95, 7.8, withAlpha(green, 0.84), { spacing: 1.8 });

      // sprigs on the right
      const sx = 512;
      const sy = isMag ? 74 : 64;
      ctx.save();
      ctx.strokeStyle = mix(green, '#0E1F11', 0.15);
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx + 34, sy + 26);
      ctx.quadraticCurveTo(sx + 8, sy + 8, sx - 10, sy - 16);
      ctx.stroke();
      ctx.restore();
      leaf(ctx, sx + 16, sy + 16, 22, 10, leafTone, 0.5);
      leaf(ctx, sx - 4, sy - 2, 22, 10, mix(leafTone, '#FFFFFF', 0.12), -0.5);
      leaf(ctx, sx + 10, sy - 6, 19, 8, withAlpha(leafTone, 0.85), -1.1);
      leaf(ctx, sx - 10, sy - 17, 18, 8, mix(leafTone, '#FFFFFF', 0.2), 0.2);
      daisy(ctx, sx + 34, sy + 24, 15, '#FFFFFF', '#EBC66C', 10, 0.2, true, green);
      daisy(ctx, sx + 56, sy + 4, 9, '#F7E4B0', '#E2A94A', 8, 0.5, false);
      sparkle(ctx, 464, 40, 7, '#EBC66C');
      if (isMag) {
        star(ctx, 464, 112, 6, '#EBC66C', 5, 0.45, 0.2);
        sparkle(ctx, 68, 116, 6, leafTone);
      }
    }

    // cream print plates with striped rings
    layout.slots.forEach((s) => {
      paint(ctx, s.x - 6, s.y - 4, s.w + 14, s.h + 16, 'rgba(57,98,63,0.16)', a.frame.slotRadius + 9);
    });
    layout.slots.forEach((s) => {
      const r = a.frame.slotRadius;
      paint(ctx, s.x - 9, s.y - 9, s.w + 18, s.h + 18, H_CREAM, r + 9);
      roundLine(ctx, s.x - 9, s.y - 9, s.w + 18, s.h + 18, r + 9, green, 2.2);
      // pale outer ring like a stitched garden bed
      roundLine(ctx, s.x - 12.5, s.y - 12.5, s.w + 25, s.h + 25, r + 12.5, withAlpha(green, 0.32), 1.6);
      roundLine(ctx, s.x - 4.4, s.y - 4.4, s.w + 8.8, s.h + 8.8, r + 4.4, withAlpha(leafTone, 0.9), 2.6);
    });

    // footer
    const fh = D - ft;
    ctx.fillStyle = withAlpha(H_CREAM, 0.92);
    ctx.fillRect(0, ft + 4, 600, fh - 4);
    ctx.fillStyle = green;
    for (let xx = 8; xx < 600; xx += 12) {
      ctx.beginPath();
      ctx.arc(xx, ft + 4, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    const y1 = ft + (fh >= 100 ? 48 : 38);
    const y2 = y1 + 16;
    setFont(ctx, 18.5, 700, 'serif');
    ctx.fillStyle = green;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(ellipsize(ctx, title, 320), 38, y1);
    setFont(ctx, 8.4, 600, 'mono');
    ctx.fillStyle = withAlpha(green, 0.84);
    ctx.textAlign = 'right';
    ctx.fillText(dateShort, 562, y1);
    spaced(ctx, 'POSEA STUDIO · TAMAN RAHASIA', 38, y2, 7.4, withAlpha(green, 0.8), { spacing: 1.5 });
    leaf(ctx, 512, y2 - 4, 15, 7, leafTone, -0.5);
    leaf(ctx, 526, y2 - 4, 15, 7, withAlpha(leafTone, 0.8), 0.5);
    sparkle(ctx, 548, y2 - 4, 7, '#EBC66C');
  },
  front(a) {
    const { ctx, layout } = a;
    const p = a.palette;
    const green = p.id === 'champagne' ? '#7C7A3F' : p.id === 'putih' ? '#4F6E52' : H_GREEN;
    const leafTone = p.id === 'champagne' ? '#B9A45C' : H_LEAF;
    const rr = a.frame.slotRadius;
    layout.slots.forEach((s, i) => {
      const even = i % 2 === 0;
      roundLine(ctx, s.x + 1.4, s.y + 1.4, s.w - 2.8, s.h - 2.8, Math.max(0, rr - 1.4), 'rgba(255,255,255,0.85)', 1.8);

      // sprig at the top-right corner
      const lx = even ? s.x + s.w - 16 : s.x + 16;
      const ly = s.y + 16;
      const dir = even ? -1 : 1;
      leaf(ctx, lx + dir * 10, ly - 2, 20, 9, leafTone, dir * 0.7);
      leaf(ctx, lx - dir * 2, ly + 6, 18, 8, withAlpha(leafTone, 0.82), -dir * 0.3);

      // tiny berries on the opposite bottom corner
      const bx = even ? s.x + 20 : s.x + s.w - 20;
      const by = s.y + s.h - 20;
      ctx.fillStyle = '#EBC66C';
      ctx.beginPath();
      ctx.arc(bx - 6, by, 4.2, 0, Math.PI * 2);
      ctx.arc(bx + 5, by - 3, 4.2, 0, Math.PI * 2);
      ctx.arc(bx, by + 6, 4.2, 0, Math.PI * 2);
      ctx.fill();

      // number roundel
      const nx = even ? s.x + s.w - 22 : s.x + 22;
      const ny = s.y + s.h - 22;
      ctx.fillStyle = green;
      ctx.beginPath();
      ctx.arc(nx, ny, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = H_CREAM;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      setFont(ctx, 8.8, 700, 'mono');
      ctx.fillStyle = H_CREAM;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`0${i + 1}`, nx, ny + 0.4);
      ctx.textBaseline = 'alphabetic';
    });
  },
};

export const DOODLE_PACK: FrameDef[] = [ginghamKrem, jendelaPink, tamanBiru, pagarHijau];
