import type { FrameDef } from '../types';
import { ellipsize, fillRect, footerTop, mix, roundRectPath, setFont, withAlpha } from '../draw-utils';
import {
  bow,
  checker,
  daisy,
  fillTitle,
  gingham,
  heart,
  heartOutline,
  lin,
  paint,
  rad,
  roundLine,
  scallopPlate,
  spaced,
  sparkle,
  star,
  starOutline,
  stitchRect,
  vGrad,
  type Ctx,
} from './kit';

/* ================================================================== */
/* Shared marks for the Y2K / chrome chapter                           */
/* ================================================================== */

const PIXEL_HEART = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];

function pixelHeart(ctx: Ctx, cx: number, cy: number, cell: number, color: string, shadow?: string): void {
  const x0 = cx - (7 * cell) / 2;
  const y0 = cy - (6 * cell) / 2;
  const draw = (ox: number, oy: number, c: string) => {
    ctx.fillStyle = c;
    for (let r = 0; r < 6; r++) {
      for (let col = 0; col < 7; col++) {
        if (PIXEL_HEART[r][col] === '1') ctx.fillRect(x0 + col * cell + ox, y0 + r * cell + oy, cell + 0.35, cell + 0.35);
      }
    }
  };
  if (shadow) draw(cell * 0.6, cell * 0.6, shadow);
  draw(0, 0, color);
}

function pixelPlus(ctx: Ctx, cx: number, cy: number, size: number, color: string, rot = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.fillRect(-size, -size * 0.28, size * 2, size * 0.56);
  ctx.fillRect(-size * 0.28, -size, size * 0.56, size * 2);
  ctx.restore();
}

/** Four-point metallic glint. */
function glint(ctx: Ctx, cx: number, cy: number, r: number, color: string, outline?: string, rot = 0): void {
  star(ctx, cx, cy, r, color, 4, 0.28, rot);
  if (outline) starOutline(ctx, cx, cy, r, outline, 1.5, 4, 0.28, rot);
}

/** Tiny upside-down V chevron used as denim stitching mark. */
function chevron(ctx: Ctx, cx: number, cy: number, w: number, color: string, lw = 2): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - w, cy + w * 0.55);
  ctx.lineTo(cx, cy - w * 0.4);
  ctx.lineTo(cx + w, cy + w * 0.55);
  ctx.stroke();
  ctx.restore();
}

/* ================================================================== */
/* 1. Cekren Y2K — checkerboard film strip                             */
/* ================================================================== */

const cekrenY2k: FrameDef = {
  id: 'cekren-y2k',
  name: 'Cekren Y2K',
  category: 'y2k',
  categoryLabel: 'Y2K',
  blurb: 'Papan catur hitam-putih, bintang piksel, dan nomor bingkai ala rol film milenium.',
  layouts: ['strip4', 'grid4', 'polaroid1'],
  primaryLayout: 'strip4',
  palettes: ['putih', 'rose', 'graphite'],
  slotRadius: 2,
  sampleTitle: 'Cekren Y2K',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort, dateText } = a;
    const id = layout.id;
    const top = layout.slots[0].y;
    const ft = footerTop(layout);
    const ink = '#17191D';
    const paper = mix(p.bg, '#FFFFFF', 0.64);
    const pop = p.id === 'rose' ? '#DE6F8B' : p.id === 'graphite' ? '#AEB6C2' : '#D9B98A';

    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 600, D);

    // dotted cutting-mat paper
    ctx.fillStyle = withAlpha(ink, 0.07);
    for (let yy = 12; yy < D; yy += 24) {
      for (let xx = 12; xx < 600; xx += 24) ctx.fillRect(xx - 0.8, yy - 0.8, 1.6, 1.6);
    }

    // checkerboard frame: top + bottom bands, then the two side columns
    checker(ctx, 0, 0, 600, 36, 18, ink, '#FFFFFF');
    checker(ctx, 0, D - 36, 600, 36, 18, ink, '#FFFFFF');
    checker(ctx, 0, 36, 36, D - 72, 18, ink, '#FFFFFF');
    checker(ctx, 564, 36, 36, D - 72, 18, ink, '#FFFFFF');
    roundLine(ctx, 36.5, 36.5, 527, D - 73, 0, ink, 1.4);
    roundLine(ctx, 35.5, 35.5, 529, D - 71, 0, '#FFFFFF', 1.6);

    if (top >= 72) {
      if (id === 'magazine3') {
        fillTitle(ctx, title.toUpperCase(), 56, 92, 62, {
          weight: 800,
          maxW: 380,
          stops: [
            [0, ink],
            [1, mix(ink, pop, 0.34)],
          ],
          shadow: pop,
          shadowX: 3,
          shadowY: 3,
          spacing: 0.5,
        });
        spaced(ctx, 'POSEA STUDIO · CEKREN EDISI 2000AN', 57, 113, 8, withAlpha(ink, 0.82), { spacing: 1.6 });
        pixelHeart(ctx, 512, 86, 6, pop, ink);
        sparkle(ctx, 468, 62, 10, ink);
        pixelPlus(ctx, 558, 110, 7, pop, 0.2);
      } else if (top >= 114) {
        fillTitle(ctx, title.toUpperCase(), 54, 88, 54, {
          weight: 800,
          maxW: 350,
          stops: [
            [0, ink],
            [1, mix(ink, pop, 0.34)],
          ],
          shadow: pop,
          shadowX: 3,
          shadowY: 3,
          spacing: 0.5,
        });
        pixelHeart(ctx, 538, 62, 3.8, pop, ink);
        spaced(ctx, 'POSEA · SERI 01', 548, 92, 8, withAlpha(ink, 0.84), { align: 'right', spacing: 1.4 });
        sparkle(ctx, 488, 86, 9, ink);
      } else {
        fillTitle(ctx, title.toUpperCase(), 300, 60, 29, {
          weight: 800,
          align: 'center',
          maxW: 400,
          stops: [
            [0, ink],
            [1, mix(ink, pop, 0.34)],
          ],
          shadow: pop,
          shadowX: 2.2,
          shadowY: 2.2,
          spacing: 2,
        });
        glint(ctx, 64, 54, 12, '#FFFFFF', ink, 0.1);
        glint(ctx, 536, 54, 12, '#FFFFFF', ink, -0.1);
        pixelPlus(ctx, 94, 56, 5, ink, 0.2);
        pixelPlus(ctx, 506, 56, 5, ink, 0.2);
      }
    }

    if (id === 'polaroid1') {
      fillTitle(ctx, title.toUpperCase(), 300, ft + 58, 56, {
        weight: 800,
        align: 'center',
        maxW: 470,
        stops: [
          [0, ink],
          [1, mix(ink, pop, 0.4)],
        ],
        shadow: pop,
        shadowX: 3,
        shadowY: 3,
        spacing: 1,
      });
      // zigzag underline
      ctx.save();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const px = 180 + i * 10;
        const py = ft + 74 + (i % 2 === 0 ? -3.4 : 3.4);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
      spaced(ctx, `${dateText.toUpperCase()} · POSEA STUDIO`, 300, ft + 97, 8.2, withAlpha(ink, 0.86), {
        align: 'center',
        spacing: 1.6,
      });
      pixelHeart(ctx, 252, ft + 120, 2.8, pop, ink);
      pixelHeart(ctx, 300, ft + 117, 3.8, ink);
      pixelHeart(ctx, 348, ft + 120, 2.8, pop, ink);
      sparkle(ctx, 386, ft + 118, 8, ink);
      sparkle(ctx, 214, ft + 118, 8, ink);
    } else {
      const fh = D - 36 - ft;
      const y1 = ft + (fh >= 78 ? 38 : fh >= 60 ? 32 : 24);
      const y2 = y1 + 15;
      setFont(ctx, 11.5, 800, 'sans');
      ctx.fillStyle = ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(ellipsize(ctx, title.toUpperCase(), 320), 52, y1);
      setFont(ctx, 8, 600, 'mono');
      ctx.fillStyle = ink;
      ctx.textAlign = 'right';
      ctx.fillText(dateShort, 548, y1);
      setFont(ctx, 7.2, 500, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.72);
      ctx.textAlign = 'left';
      spaced(ctx, 'POSEA STUDIO · CEKREN EDISI 2000AN', 52, y2, 7.2, withAlpha(ink, 0.72), { spacing: 1.4 });
      ctx.textAlign = 'right';
      setFont(ctx, 7.2, 600, 'mono');
      ctx.fillText('NO. 001', 518, y2);
      pixelHeart(ctx, 534, y2 - 4, 2.1, pop, ink);
    }

    // small plate riding the bottom checker band
    fillRect(ctx, 246, D - 47, 108, 22, '#FFFFFF', 5);
    roundLine(ctx, 246, D - 47, 108, 22, 5, ink, 1.3);
    setFont(ctx, 7.4, 700, 'mono');
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    spaced(ctx, 'POSEA · EST. 2000', 300, D - 35.5, 7.4, ink, { align: 'center', spacing: 1.3 });
    ctx.textBaseline = 'alphabetic';
  },
  front(a) {
    const { ctx, layout } = a;
    const rr = a.frame.slotRadius;
    layout.slots.forEach((s, i) => {
      roundLine(ctx, s.x - 0.6, s.y - 0.6, s.w + 1.2, s.h + 1.2, rr + 0.6, '#17191D', 2.4);
      roundLine(ctx, s.x + 1.7, s.y + 1.7, s.w - 3.4, s.h - 3.4, Math.max(0, rr - 1), 'rgba(255,255,255,0.86)', 1.3);

      const onRight = i % 2 === 0;
      const px = onRight ? s.x + s.w - 3 : s.x + 3;
      const py = s.y + 6;
      glint(ctx, px, py, 15, '#FFFFFF', '#17191D', onRight ? 0.12 : -0.12);

      // slot number plate
      fillRect(ctx, s.x + 9, s.y + s.h - 27, 34, 18, '#FFFFFF', 4);
      roundLine(ctx, s.x + 9, s.y + s.h - 27, 34, 18, 4, '#17191D', 1.2);
      setFont(ctx, 8.6, 700, 'mono');
      ctx.fillStyle = '#17191D';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`0${i + 1}`, s.x + 26, s.y + s.h - 17.6);
      ctx.textBaseline = 'alphabetic';
    });
  },
};

/* ================================================================== */
/* 2. Denim Kantong — stitched blue denim with heart pockets           */
/* ================================================================== */

function denimTexture(ctx: Ctx, D: number, denim: string, dark: string): void {
  ctx.save();
  ctx.fillStyle = vGrad(ctx, 0, D, [
    [0, mix(denim, '#FFFFFF', 0.14)],
    [0.45, denim],
    [1, dark],
  ]);
  ctx.fillRect(0, 0, 600, D);
  // twill diagonal weave
  ctx.lineWidth = 1;
  for (let x = -D; x < 600; x += 8) {
    ctx.strokeStyle = 'rgba(8,18,36,0.12)';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + D, D);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(x + 3, 0);
    ctx.lineTo(x + D + 3, D);
    ctx.stroke();
  }
  // soft faded centre light
  ctx.fillStyle = rad(ctx, 300, D * 0.4, 40, D * 0.7, [
    [0, 'rgba(255,255,255,0.16)'],
    [0.6, 'rgba(255,255,255,0.03)'],
    [1, 'rgba(0,0,0,0.14)'],
  ]);
  ctx.fillRect(0, 0, 600, D);
  ctx.restore();
}

const denimKantong: FrameDef = {
  id: 'denim-kantong',
  name: 'Denim Kantong',
  category: 'y2k',
  categoryLabel: 'Y2K',
  blurb: 'Denim biru bertunas dengan jahitan putih, saku hati, dan pita kecil di sudut.',
  layouts: ['strip4', 'grid4', 'polaroid1'],
  primaryLayout: 'strip4',
  palettes: ['putih', 'rose', 'sage'],
  slotRadius: 16,
  sampleTitle: 'Denim Kantong',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort, dateText } = a;
    const id = layout.id;
    const top = layout.slots[0].y;
    const ft = footerTop(layout);
    const denim = mix('#3F608D', p.accent, p.id === 'putih' ? 0.06 : 0.2);
    const dark = mix(denim, '#0C1626', 0.46);
    const cream = '#F5F0E3';
    const blush = '#F2BCC4';

    denimTexture(ctx, D, denim, dark);

    // double white stitch frame
    stitchRect(ctx, 11, 11, 578, D - 22, 24, cream, 2.2, [8, 6]);
    stitchRect(ctx, 18.5, 18.5, 563, D - 37, 19, withAlpha(cream, 0.55), 1.2, [6, 5]);

    // lace mats that peek out from under every photo
    layout.slots.forEach((s) => {
      scallopPlate(ctx, s.x - 4, s.y - 4, s.w + 8, s.h + 8, a.frame.slotRadius + 4, cream, 4.4, 13.5);
    });

    if (top >= 72) {
      if (top >= 114) {
        // stitched heart patch
        const px = 42;
        const py = top >= 130 ? 40 : 28;
        fillRect(ctx, px + 2, py + 3, 66, 66, 'rgba(8,14,26,0.3)', 16);
        fillRect(ctx, px, py, 66, 66, cream, 16);
        stitchRect(ctx, px + 5, py + 5, 56, 56, 12, denim, 1.6, [5, 4]);
        heart(ctx, px + 33, py + 32, 17, denim);
        heartOutline(ctx, px + 33, py + 32, 17, dark, 1.4);
        sparkle(ctx, px + 51, py + 18, 6, dark);

        const tx = 126;
        const ty = top >= 130 ? 88 : 78;
        fillTitle(ctx, title, tx, ty, top >= 130 ? 54 : 48, {
          family: 'serif',
          weight: 700,
          maxW: 318,
          stops: [
            [0, '#FFFFFF'],
            [0.55, cream],
            [1, '#DBD3BE'],
          ],
          shadow: 'rgba(8,14,26,0.55)',
          shadowX: 2.4,
          shadowY: 3,
        });
        setFont(ctx, 7.8, 600, 'mono');
        ctx.fillStyle = withAlpha(cream, 0.86);
        ctx.textBaseline = 'alphabetic';
        spaced(ctx, 'POSEA · EDISI DENIM', tx + 2, ty + (top >= 130 ? 24 : 22), 7.8, withAlpha(cream, 0.86), { spacing: 1.7 });

        bow(ctx, 520, top >= 130 ? 76 : 66, top >= 130 ? 21 : 18, cream, '#CDBE9F', '#FFFFFF', 0.12);
        daisy(ctx, 560, top >= 130 ? 112 : 100, 12, blush, '#F7E6B8', 8, 0.3, false);
      } else {
        // header ribbon for the 72px strips
        fillRect(ctx, 146, 20, 316, 40, 'rgba(8,14,26,0.34)', 9);
        fillRect(ctx, 144, 17, 316, 40, cream, 9);
        stitchRect(ctx, 150, 23, 304, 28, 6, denim, 1.5, [6, 4]);
        setFont(ctx, 27, 700, 'serif');
        ctx.fillStyle = dark;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(ellipsize(ctx, title, 250), 302, 45.5);
        heart(ctx, 122, 37, 9, blush);
        heartOutline(ctx, 122, 37, 9, cream, 1.2);
        heart(ctx, 484, 36, 7, cream);
        bow(ctx, 540, 35, 12, blush, '#C98994', '#FFE3E7', -0.12);
      }
    } else {
      // polaroid: little bow & hearts peeking at the top corners
      bow(ctx, 52, 24, 13, blush, '#C98994', '#FFE3E7', -0.15);
      heart(ctx, 548, 27, 9, cream);
      sparkle(ctx, 526, 22, 7, cream);
    }

    if (id === 'polaroid1') {
      fillTitle(ctx, title, 300, ft + 78, 56, {
        family: 'serif',
        weight: 700,
        align: 'center',
        maxW: 450,
        stops: [
          [0, '#FFFFFF'],
          [0.55, cream],
          [1, '#D9D0BA'],
        ],
        shadow: 'rgba(8,14,26,0.5)',
        shadowX: 2.4,
        shadowY: 3,
      });
      ctx.save();
      ctx.strokeStyle = withAlpha(cream, 0.8);
      ctx.lineWidth = 1.8;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(96, ft + 93);
      ctx.lineTo(504, ft + 93);
      ctx.stroke();
      ctx.restore();
      setFont(ctx, 8.4, 600, 'mono');
      ctx.fillStyle = withAlpha(cream, 0.88);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      spaced(ctx, `${dateText.toUpperCase()} · POSEA STUDIO`, 300, ft + 114, 1.5, 'center');
      heart(ctx, 268, ft + 136, 8, blush);
      heart(ctx, 300, ft + 137, 12, blush);
      heart(ctx, 332, ft + 136, 8, blush);
      sparkle(ctx, 356, ft + 134, 7, cream);
      sparkle(ctx, 244, ft + 134, 7, cream);
    } else {
      const fh = D - 18 - ft;
      const y1 = ft + (fh >= 80 ? 42 : fh >= 64 ? 34 : 27);
      const y2 = y1 + 16;
      setFont(ctx, 16, 700, 'serif');
      ctx.fillStyle = cream;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(ellipsize(ctx, title, 330), 42, y1);
      setFont(ctx, 8, 600, 'mono');
      ctx.fillStyle = withAlpha(cream, 0.9);
      ctx.textAlign = 'right';
      ctx.fillText(dateShort, 558, y1);
      setFont(ctx, 7.4, 500, 'mono');
      ctx.fillStyle = withAlpha(cream, 0.78);
      ctx.textAlign = 'left';
      spaced(ctx, 'POSEA STUDIO · EDISI DENIM', 42, y2, 7.4, withAlpha(cream, 0.78), { spacing: 1.5 });
      // little stitched hearts on the right
      heart(ctx, 514, y2 - 4, 6, blush);
      heart(ctx, 534, y2 - 5, 8, cream);
      heart(ctx, 554, y2 - 4, 6, blush);
    }
  },
  front(a) {
    const { ctx, layout } = a;
    const p = a.palette;
    const denim = mix('#3F608D', p.accent, p.id === 'putih' ? 0.06 : 0.2);
    const dark = mix(denim, '#0C1626', 0.46);
    const cream = '#F5F0E3';
    const blush = '#F2BCC4';
    const rr = a.frame.slotRadius;
    layout.slots.forEach((s, i) => {
      // stitched seam just outside the photo
      stitchRect(ctx, s.x - 4.2, s.y - 4.2, s.w + 8.4, s.h + 8.4, rr + 4.2, denim, 1.6, [6, 5]);
      roundLine(ctx, s.x - 0.8, s.y - 0.8, s.w + 1.6, s.h + 1.6, rr + 0.8, dark, 2);
      roundLine(ctx, s.x + 1.6, s.y + 1.6, s.w - 3.2, s.h - 3.2, Math.max(0, rr - 1.4), 'rgba(255,255,255,0.5)', 1.1);

      // heart charm pinned to alternating corners
      const right = i % 2 === 0;
      const hx = right ? s.x + s.w - 2 : s.x + 2;
      const hy = right ? s.y + 4 : s.y + s.h - 4;
      heart(ctx, hx, hy, 11, blush);
      heartOutline(ctx, hx, hy, 11, cream, 1.6);
      ctx.save();
      ctx.strokeStyle = 'rgba(120,60,76,0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx - 5, hy - 1);
      ctx.quadraticCurveTo(hx - 1, hy - 4, hx + 3, hy - 2);
      ctx.stroke();
      ctx.restore();

      // chevron pocket mark at the bottom right of the first slot
      if (i === 0) chevron(ctx, s.x + s.w - 26, s.y + s.h - 18, 9, withAlpha(cream, 0.85), 2);
    });
  },
};

/* ================================================================== */
/* 3. Lengkung Biru — blue arch windows with bows & pixel tiles        */
/* ================================================================== */

const lengkungBiru: FrameDef = {
  id: 'lengkung-biru',
  name: 'Lengkung Biru',
  category: 'y2k',
  categoryLabel: 'Y2K',
  blurb: 'Jendela lengkung biru dengan pita krem, ubin piksel, dan bunga merah muda di sudut.',
  layouts: ['grid4', 'strip4', 'polaroid1'],
  primaryLayout: 'grid4',
  palettes: ['putih', 'rose', 'graphite'],
  slotRadius: 28,
  sampleTitle: 'Lengkung Biru',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort, dateText } = a;
    const id = layout.id;
    const top = layout.slots[0].y;
    const ft = footerTop(layout);
    const blue = mix('#4A6C9B', p.accent, 0.12);
    const dark = mix(blue, '#0C1626', 0.5);
    const cream = '#F8F2E6';
    const blush = '#F3B6C5';
    const paper = mix(p.bg, '#FFFFFF', 0.5);

    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 600, D);
    gingham(ctx, 0, 0, 600, D, 26, mix(blue, '#FFFFFF', 0.7), 0.14);

    // pixel trim
    checker(ctx, 0, 0, 600, 12, 12, dark, cream);
    checker(ctx, 0, D - 12, 600, 12, 12, dark, cream);
    pixelPlus(ctx, 18, 30, 4.6, dark, 0.2);
    pixelPlus(ctx, 582, 30, 4.6, dark, 0.2);

    // blue denim plates that hold each photo
    layout.slots.forEach((s) => {
      paint(ctx, s.x - 8, s.y - 8, s.w + 16, s.h + 16, 'rgba(20,32,50,0.18)', 30);
    });
    layout.slots.forEach((s) => {
      const g = lin(ctx, s.x - 8, s.y - 8, s.x + s.w + 8, s.y + s.h + 8, [
        [0, mix(blue, '#FFFFFF', 0.28)],
        [0.45, blue],
        [1, dark],
      ]);
      paint(ctx, s.x - 8, s.y - 8, s.w + 16, s.h + 16, g, 28);
      roundLine(ctx, s.x - 4.4, s.y - 4.4, s.w + 8.8, s.h + 8.8, 24, 'rgba(255,255,255,0.3)', 1.6);
    });

    if (top >= 72) {
      if (top >= 114) {
        fillTitle(ctx, title, 30, 78, 52, {
          family: 'serif',
          weight: 700,
          maxW: 372,
          stops: [
            [0, dark],
            [1, blue],
          ],
          shadow: 'rgba(255,255,255,0.9)',
          shadowX: 2.2,
          shadowY: 2.6,
        });
        setFont(ctx, 7.8, 600, 'mono');
        ctx.fillStyle = withAlpha(dark, 0.86);
        ctx.textBaseline = 'alphabetic';
        spaced(ctx, 'POSEA STUDIO · JENDELA EDISI 2000AN', 31, 100, 7.8, withAlpha(dark, 0.86), { spacing: 1.6 });
        bow(ctx, 500, 56, top >= 130 ? 24 : 20, cream, '#CDBE9F', '#FFFFFF', -0.1);
        daisy(ctx, 556, 82, 16, blush, '#F9E4B4', 8, 0.3, true, dark);
        sparkle(ctx, 474, 92, 8, dark);
      } else {
        fillTitle(ctx, title, 300, 46, 34, {
          family: 'serif',
          weight: 700,
          align: 'center',
          maxW: 380,
          stops: [
            [0, dark],
            [1, blue],
          ],
          shadow: 'rgba(255,255,255,0.9)',
          shadowX: 2,
          shadowY: 2.2,
        });
        spaced(ctx, 'POSEA · EDISI JENDELA', 300, 62, 7.4, withAlpha(dark, 0.84), { align: 'center', spacing: 1.8 });
        bow(ctx, 62, 36, 15, cream, '#CDBE9F', '#FFFFFF', -0.12);
        daisy(ctx, 538, 36, 14, blush, '#F9E4B4', 8, 0.2, true, dark);
        sparkle(ctx, 88, 26, 6, dark);
        sparkle(ctx, 512, 26, 6, dark);
      }
    }

    if (id === 'polaroid1') {
      bow(ctx, 300, ft + 32, 20, cream, '#CDBE9F', '#FFFFFF', 0.05);
      fillTitle(ctx, title, 300, ft + 92, 56, {
        family: 'serif',
        weight: 700,
        align: 'center',
        maxW: 440,
        stops: [
          [0, dark],
          [1, blue],
        ],
        shadow: 'rgba(255,255,255,0.9)',
        shadowX: 2.4,
        shadowY: 2.8,
      });
      setFont(ctx, 8.4, 600, 'mono');
      ctx.fillStyle = withAlpha(dark, 0.86);
      ctx.textBaseline = 'alphabetic';
      spaced(ctx, `${dateText.toUpperCase()} · POSEA STUDIO`, 300, ft + 116, 1.6, 'center');
      daisy(ctx, 112, ft + 52, 17, blush, '#F9E4B4', 8, 0.2, true, dark);
      daisy(ctx, 488, ft + 52, 17, blush, '#F9E4B4', 8, 0.6, true, dark);
      sparkle(ctx, 160, ft + 128, 8, dark);
      sparkle(ctx, 440, ft + 128, 8, dark);
    } else {
      const fh = D - 12 - ft;
      const y1 = ft + (fh >= 80 ? 42 : fh >= 68 ? 36 : 27);
      const y2 = y1 + 16;
      setFont(ctx, 17, 700, 'serif');
      ctx.fillStyle = dark;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(ellipsize(ctx, title, 320), 30, y1);
      setFont(ctx, 8, 600, 'mono');
      ctx.fillStyle = withAlpha(dark, 0.86);
      ctx.textAlign = 'right';
      ctx.fillText(dateShort, 570, y1);
      setFont(ctx, 7.4, 500, 'mono');
      ctx.fillStyle = withAlpha(dark, 0.78);
      ctx.textAlign = 'left';
      spaced(ctx, 'POSEA STUDIO · LENGKUNG BIRU', 30, y2, 7.4, withAlpha(dark, 0.78), { spacing: 1.5 });
      pixelPlus(ctx, 532, y2 - 4, 4.6, dark, 0.25);
      pixelPlus(ctx, 554, y2 - 4, 4.6, blush, 0.25);
    }
  },
  front(a) {
    const { ctx, layout } = a;
    const p = a.palette;
    const blue = mix('#4A6C9B', p.accent, 0.12);
    const dark = mix(blue, '#0C1626', 0.5);
    const cream = '#F8F2E6';
    const blush = '#F3B6C5';
    const rr = a.frame.slotRadius;
    const last = layout.slots.length - 1;
    layout.slots.forEach((s, i) => {
      // cream arch ring + hairline
      roundLine(ctx, s.x + 1.5, s.y + 1.5, s.w - 3, s.h - 3, Math.max(0, rr - 1.5), cream, 3.4);
      roundLine(ctx, s.x + 5.6, s.y + 5.6, s.w - 11.2, s.h - 11.2, Math.max(0, rr - 5.6), withAlpha(dark, 0.55), 1.2);

      // pixel checker tile in the top-left corner
      const tx = s.x + 8;
      const ty = s.y + 8;
      ctx.save();
      roundRectPath(ctx, tx, ty, 20, 20, 4);
      ctx.clip();
      checker(ctx, tx, ty, 20, 20, 10, dark, cream);
      ctx.restore();
      roundLine(ctx, tx, ty, 20, 20, 4, dark, 1.2);

      // sparkle in the opposite corner
      glint(ctx, s.x + s.w - 10, s.y + 12, 12, '#FFFFFF', dark, 0.1);

      // number pill
      const pillW = 34;
      fillRect(ctx, s.x + 10, s.y + s.h - 28, pillW, 18, cream, 9);
      setFont(ctx, 8.4, 700, 'mono');
      ctx.fillStyle = dark;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`0${i + 1}`, s.x + 10 + pillW / 2, s.y + s.h - 18.6);
      ctx.textBaseline = 'alphabetic';

      if (i === 0 || i === last) {
        daisy(ctx, s.x + s.w - 2, s.y + s.h - 2, i === 0 ? 14 : 16, blush, '#F9E4B4', 8, 0.2, true, dark);
      }
      if (i === 0 && layout.slots.length > 1) {
        bow(ctx, s.x + s.w - 26, s.y + 4, 13, cream, '#CDBE9F', '#FFFFFF', 0.14);
        heart(ctx, s.x + 14, s.y + s.h - 44, 6, blush);
      }
    });
  },
};

/* ================================================================== */
/* 4. Kaca Hitam — glossy black chrome polaroid                        */
/* ================================================================== */

const kacaHitam: FrameDef = {
  id: 'kaca-hitam',
  name: 'Kaca Hitam',
  category: 'y2k',
  categoryLabel: 'Y2K',
  blurb: 'Kertas hitam mengilap dengan judul serif metalik dan tepi foto bergerigi krem.',
  layouts: ['polaroid1', 'strip4'],
  primaryLayout: 'polaroid1',
  palettes: ['graphite', 'putih', 'rose'],
  slotRadius: 4,
  sampleTitle: 'Kaca Hitam',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort, dateText } = a;
    const id = layout.id;
    const top = layout.slots[0].y;
    const ft = footerTop(layout);
    const tint = p.id === 'rose' ? '#E9C0C4' : p.id === 'putih' ? '#DED6C6' : '#D4BE93';
    const cream = '#EDEAE2';

    // glossy black spotlight
    ctx.fillStyle = rad(ctx, 300, D * 0.42, 30, D * 0.78, [
      [0, '#3D434C'],
      [0.42, '#22262C'],
      [0.82, '#121417'],
      [1, '#0A0B0D'],
    ]);
    ctx.fillRect(0, 0, 600, D);

    // diagonal light sweep
    ctx.save();
    const sweep = lin(ctx, 0, 0, 600, D, [
      [0, 'rgba(255,255,255,0)'],
      [0.34, 'rgba(255,255,255,0.08)'],
      [0.44, 'rgba(255,255,255,0.02)'],
      [0.6, 'rgba(255,255,255,0.07)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.fillStyle = sweep;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(320, 0);
    ctx.lineTo(600, D);
    ctx.lineTo(280, D);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // silver hairline border
    ctx.save();
    ctx.strokeStyle = lin(ctx, 14, 14, 586, D - 14, [
      [0, '#F7F8FA'],
      [0.25, '#8E95A0'],
      [0.5, '#E6E9EE'],
      [0.75, '#7F8691'],
      [1, '#DDE1E6'],
    ]);
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, 14, 14, 572, D - 28, 18);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    roundRectPath(ctx, 20, 20, 560, D - 40, 14);
    ctx.stroke();
    ctx.restore();

    // scalloped cream mats
    layout.slots.forEach((s) => {
      scallopPlate(ctx, s.x - 3, s.y - 3, s.w + 6, s.h + 6, 8, cream, 4.4, 14);
    });

    const chromeText = (text: string, x: number, y: number, size: number, align: 'left' | 'center' | 'right', maxW: number) =>
      fillTitle(ctx, text, x, y, size, {
        family: 'serif',
        weight: 600,
        italic: true,
        align,
        maxW,
        stops: [
          [0, '#FFFFFF'],
          [0.36, '#D9DEE6'],
          [0.6, '#8C94A0'],
          [0.8, '#E9ECF1'],
          [1, '#B7BEC9'],
        ],
        shadow: 'rgba(0,0,0,0.65)',
        shadowX: 2.4,
        shadowY: 3.2,
      });

    if (top >= 72) {
      spaced(ctx, 'POSEA STUDIO', 30, 27, 6.8, 'rgba(255,255,255,0.6)', { spacing: 1.8 });
      spaced(ctx, 'Y2K ARCHIVE', 570, 27, 6.8, 'rgba(255,255,255,0.6)', { align: 'right', spacing: 1.8 });
      chromeText(title, 300, 52, 46, 'center', 430);
      glint(ctx, 60, 36, 12, '#F4F6F9', 'rgba(20,22,26,0.8)', 0.1);
      glint(ctx, 540, 36, 12, '#F4F6F9', 'rgba(20,22,26,0.8)', -0.1);
      sparkle(ctx, 92, 52, 6, tint);
      sparkle(ctx, 508, 52, 6, tint);
    }

    if (id === 'polaroid1') {
      spaced(ctx, 'POSEA STUDIO', 38, 34, 7, 'rgba(255,255,255,0.6)', { spacing: 2 });
      spaced(ctx, 'Y2K ARCHIVE', 562, 34, 7, 'rgba(255,255,255,0.6)', { align: 'right', spacing: 2 });
      glint(ctx, 64, 48, 11, tint, 'rgba(16,18,22,0.8)', 0.1);
      glint(ctx, 536, 48, 11, tint, 'rgba(16,18,22,0.8)', -0.1);

      chromeText(title, 300, ft + 74, 64, 'center', 470);
      ctx.fillStyle = lin(ctx, 80, 0, 520, 0, [
        [0, 'rgba(255,255,255,0)'],
        [0.2, 'rgba(255,255,255,0.65)'],
        [0.5, '#FFFFFF'],
        [0.8, 'rgba(255,255,255,0.65)'],
        [1, 'rgba(255,255,255,0)'],
      ]);
      ctx.fillRect(80, ft + 90, 440, 1.4);
      setFont(ctx, 8.4, 600, 'mono');
      ctx.fillStyle = 'rgba(244,246,249,0.86)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      spaced(ctx, `${dateText.toUpperCase()} · POSEA STUDIO`, 300, ft + 112, 1.7, 'center');
      sparkle(ctx, 268, ft + 134, 7, tint);
      sparkle(ctx, 300, ft + 130, 10, '#F4F6F9');
      sparkle(ctx, 332, ft + 134, 7, tint);
      star(ctx, 252, ft + 132, 4.5, tint, 5, 0.44);
      star(ctx, 348, ft + 132, 4.5, tint, 5, 0.44);
    } else {
      ctx.fillStyle = lin(ctx, 30, 0, 570, 0, [
        [0, 'rgba(255,255,255,0)'],
        [0.16, 'rgba(255,255,255,0.5)'],
        [0.84, 'rgba(255,255,255,0.5)'],
        [1, 'rgba(255,255,255,0)'],
      ]);
      ctx.fillRect(30, ft + 14, 540, 1.3);
      setFont(ctx, 18, 600, 'serif');
      ctx.fillStyle = '#F0F2F5';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(ellipsize(ctx, title, 300), 32, ft + 44);
      setFont(ctx, 8, 600, 'mono');
      ctx.fillStyle = 'rgba(244,246,249,0.82)';
      ctx.textAlign = 'right';
      ctx.fillText(dateShort, 568, ft + 42);
      setFont(ctx, 7.4, 500, 'mono');
      ctx.fillStyle = 'rgba(244,246,249,0.62)';
      ctx.textAlign = 'left';
      spaced(ctx, `${dateText.toUpperCase()} · POSEA STUDIO`, 32, ft + 62, 7.4, 'rgba(244,246,249,0.62)', { spacing: 1.5 });
      sparkle(ctx, 520, ft + 54, 7, tint);
      sparkle(ctx, 544, ft + 50, 10, '#F4F6F9');
      sparkle(ctx, 566, ft + 56, 6, tint);
    }
  },
  front(a) {
    const { ctx, layout } = a;
    const p = a.palette;
    const tint = p.id === 'rose' ? '#E9C0C4' : p.id === 'putih' ? '#DED6C6' : '#D4BE93';
    const rr = a.frame.slotRadius;
    layout.slots.forEach((s, i) => {
      // creamy edge + thin chrome line
      roundLine(ctx, s.x + 1.4, s.y + 1.4, s.w - 2.8, s.h - 2.8, Math.max(0, rr - 1), 'rgba(255,255,255,0.72)', 1.5);

      // corner brackets
      ctx.save();
      ctx.strokeStyle = '#F3F1EA';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const inset = 11;
      const len = 18;
      const corners: [number, number, number, number][] = [
        [s.x + inset, s.y + inset, 1, 1],
        [s.x + s.w - inset, s.y + inset, -1, 1],
        [s.x + inset, s.y + s.h - inset, 1, -1],
        [s.x + s.w - inset, s.y + s.h - inset, -1, -1],
      ];
      for (const [cx, cy, dx, dy] of corners) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * len, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + dy * len);
        ctx.stroke();
      }
      ctx.restore();

      const right = i % 2 === 0;
      glint(ctx, right ? s.x + s.w - 3 : s.x + 3, right ? s.y + 4 : s.y + s.h - 4, 15, '#F4F6F9', 'rgba(16,18,22,0.9)', right ? 0.1 : -0.1);

      setFont(ctx, 8.6, 600, 'mono');
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.textAlign = right ? 'left' : 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(`0${i + 1}`, right ? s.x + s.w - 34 : s.x + 34, s.y + s.h - 14);

      if (i === 0) star(ctx, s.x + 34, s.y + 22, 5.5, tint, 5, 0.44, 0.2);
    });
  },
};

export const CHROME_PACK: FrameDef[] = [cekrenY2k, denimKantong, lengkungBiru, kacaHitam];
