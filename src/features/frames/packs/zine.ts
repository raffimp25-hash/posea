import type { FrameDef } from '../types';
import { barcode, ellipsize, fillRect, footerTop, hline, mix, setFont, withAlpha } from '../draw-utils';
import {
  burst,
  checker,
  daisy,
  fillTitle,
  gingham,
  halftone,
  handStar,
  roundLine,
  spaced,
  sparkle,
  spiral,
  squiggle,
  star,
  starOutline,
  tape,
  tornPaper,
  type Ctx,
} from './kit';

/* ================================================================== */
/* Shared zine helpers                                                 */
/* ================================================================== */

function tilted(ctx: Ctx, cx: number, cy: number, rot: number, draw: () => void): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.translate(-cx, -cy);
  draw();
  ctx.restore();
}

/** Vertical gap centres between rows of slots (where torn strips can sit). */
function rowGaps(slots: { y: number; h: number }[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < slots.length; i++) {
    const prev = slots[i - 1];
    if (slots[i].y > prev.y + prev.h - 1) {
      const g = Math.round((prev.y + prev.h + slots[i].y) / 2);
      if (!out.includes(g)) out.push(g);
    }
  }
  return out;
}

/* ================================================================== */
/* 1. Zine Tempel — cut-out paper collage                              */
/* ================================================================== */

const zineTempel: FrameDef = {
  id: 'zine-tempel',
  name: 'Zine Tempel',
  category: 'modern',
  categoryLabel: 'Modern',
  blurb: 'Kertas sobekan, pita perekat, dan angka stensil yang ditempel acak seperti zine jalanan.',
  layouts: ['grid4', 'magazine3', 'polaroid1'],
  primaryLayout: 'grid4',
  palettes: ['putih', 'rose', 'champagne'],
  slotRadius: 3,
  sampleTitle: 'Zine Tempel',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort, dateText } = a;
    const id = layout.id;
    const top = layout.slots[0].y;
    const ft = footerTop(layout);
    const ink = '#1B1B1E';
    const paper = mix(p.bg, '#F1EBDD', 0.66);
    const white = '#FBF8F0';
    const pink = p.id === 'rose' ? '#EFA3A8' : '#ECA9B2';
    const butter = p.id === 'champagne' ? '#EAC27C' : '#EBCB92';
    const blue = '#9FB4CF';

    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 600, D);
    halftone(ctx, 0, 0, 600, D, withAlpha(ink, 0.16), 7.5, 2.4, 'tr');
    halftone(ctx, 0, 0, 600, D, withAlpha(ink, 0.13), 8, 2.2, 'bl');

    // torn scraps tucked behind the photos along the margins
    const sideColors = [pink, ink, blue, butter, white, pink];
    layout.slots.forEach((s, i) => {
      const c1 = sideColors[i % sideColors.length];
      const c2 = sideColors[(i + 3) % sideColors.length];
      const len = Math.min(s.h - 24, 120);
      tornPaper(ctx, 2, s.y + 16 + (i % 2) * 12, 44, len, c1, `zt-l-${i}`, i % 2 === 0 ? -0.05 : 0.04);
      tornPaper(ctx, 556, s.y + s.h - len - 16 - (i % 2) * 14, 42, len, c2, `zt-r-${i}`, i % 2 === 0 ? 0.05 : -0.04);
    });
    // torn strips bridging the gaps between rows
    rowGaps(layout.slots).forEach((g, gi) => {
      tornPaper(ctx, 16, g - 5, 568, 10, gi % 2 === 0 ? butter : pink, `zt-g-${gi}`, gi % 2 === 0 ? -0.006 : 0.008, '');
    });

    if (top >= 72) {
      if (id === 'magazine3') {
        tornPaper(ctx, 32, 18, 414, 94, pink, 'zt-head-m', -0.02);
        tilted(ctx, 220, 66, -0.02, () => {
          fillTitle(ctx, title, 52, 88, 66, {
            weight: 800,
            maxW: 372,
            stops: [
              [0, ink],
              [1, '#2B2A2E'],
            ],
            shadow: butter,
            shadowX: 3.4,
            shadowY: 3.6,
          });
        });
        spaced(ctx, 'POSEA ZINE · EDISI JALANAN', 56, 107, 8, withAlpha(ink, 0.8), { spacing: 1.7 });
        burst(ctx, 506, 66, 42, butter, 13, 0.8, 0.2, ink, 2.4);
        setFont(ctx, 20, 800, 'sans');
        ctx.fillStyle = ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('01', 506, 67);
        ctx.textBaseline = 'alphabetic';
        tape(ctx, 438, 24, 62, 16, 0.55, white, 0.92);
        handStar(ctx, 556, 114, 12, ink, 2.2, 0.3);
        sparkle(ctx, 468, 118, 7, pink);
      } else if (top >= 114) {
        tornPaper(ctx, 32, 14, 374, 86, pink, 'zt-head-g', -0.02);
        tilted(ctx, 200, 58, -0.02, () => {
          fillTitle(ctx, title, 50, 82, 60, {
            weight: 800,
            maxW: 336,
            stops: [
              [0, ink],
              [1, '#2B2A2E'],
            ],
            shadow: butter,
            shadowX: 3.2,
            shadowY: 3.4,
          });
        });
        spaced(ctx, 'POSEA ZINE', 55, 102, 7.2, withAlpha(ink, 0.78), { spacing: 2.2 });
        burst(ctx, 498, 56, 35, butter, 13, 0.8, 0.18, ink, 2.2);
        setFont(ctx, 16, 800, 'sans');
        ctx.fillStyle = ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('01', 498, 57);
        ctx.textBaseline = 'alphabetic';
        tape(ctx, 398, 22, 54, 15, 0.55, white, 0.92);
        handStar(ctx, 556, 98, 12, ink, 2.2, 0.25);
        sparkle(ctx, 460, 102, 6, blue);
      } else {
        // 72px strip header
        tornPaper(ctx, 32, 11, 356, 50, ink, 'zt-head-s', -0.015);
        tilted(ctx, 200, 35, -0.015, () => {
          fillTitle(ctx, title, 50, 46, 31, {
            weight: 800,
            maxW: 310,
            stops: [
              [0, white],
              [1, '#EFE8D8'],
            ],
            shadow: 'rgba(0,0,0,0.35)',
            shadowX: 2,
            shadowY: 2.2,
            spacing: 0.6,
          });
        });
        burst(ctx, 468, 36, 25, butter, 12, 0.8, 0.16, ink, 2);
        setFont(ctx, 11.5, 800, 'sans');
        ctx.fillStyle = ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('01', 468, 36.5);
        ctx.textBaseline = 'alphabetic';
        tape(ctx, 382, 20, 46, 14, 0.55, white, 0.92);
        handStar(ctx, 544, 46, 11, ink, 2.2, 0.2);
        sparkle(ctx, 522, 22, 6, pink);
      }
    } else {
      // polaroid: scraps peeking around the top corners
      tornPaper(ctx, -14, 4, 92, 26, butter, 'zt-p-l', -0.28);
      tornPaper(ctx, 536, 6, 80, 24, ink, 'zt-p-r', 0.24);
    }

    if (id === 'polaroid1') {
      tornPaper(ctx, 106, ft + 14, 388, 96, white, 'zt-p-card', -0.015);
      tilted(ctx, 300, ft + 62, -0.015, () => {
        fillTitle(ctx, title, 300, ft + 62, 46, {
          weight: 800,
          align: 'center',
          maxW: 326,
          stops: [
            [0, ink],
            [1, '#2B2A2E'],
          ],
          shadow: pink,
          shadowX: 3,
          shadowY: 3.2,
        });
      });
      squiggle(ctx, 204, ft + 78, 192, 4, 3.6, pink, 2.8);
      setFont(ctx, 7.8, 600, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.82);
      ctx.textBaseline = 'alphabetic';
      spaced(ctx, `${dateText.toUpperCase()} · POSEA ZINE`, 300, ft + 98, 1.6, 'center');
      tape(ctx, 138, ft + 20, 52, 14, -0.55, butter, 0.94);
      tape(ctx, 462, ft + 20, 52, 14, 0.55, blue, 0.94);

      // black numeral tag + barcode
      ctx.save();
      ctx.translate(58, ft + 58);
      ctx.rotate(-0.06);
      fillRect(ctx, -21, -21, 42, 42, ink, 3);
      setFont(ctx, 17, 800, 'sans');
      ctx.fillStyle = white;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('01', 0, 1);
      ctx.restore();
      barcode(ctx, 486, ft + 44, 72, 26, ink, 'zine-tempel');
      handStar(ctx, 548, ft + 92, 11, ink, 2.2, 0.2);
      ctx.textBaseline = 'alphabetic';
    } else {
      const fh = D - ft;
      const hp = fh >= 110 ? 50 : fh >= 96 ? 44 : 40;
      const yp = ft + Math.round((fh - hp) / 2) - 4;
      tornPaper(ctx, 34, yp, 326, hp, ink, 'zt-foot', -0.012);
      tilted(ctx, 190, yp + hp / 2, -0.012, () => {
        setFont(ctx, hp >= 44 ? 16.5 : 14.5, 800, 'sans');
        ctx.fillStyle = white;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(ellipsize(ctx, title.toUpperCase(), 282), 50, yp + hp * 0.66);
      });
      tape(ctx, 42, yp + 2, 46, 13, -0.5, butter, 0.94);

      setFont(ctx, 9.4, 700, 'mono');
      ctx.fillStyle = ink;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(dateShort, 568, yp + hp * 0.52);
      setFont(ctx, 7.2, 500, 'mono');
      ctx.fillStyle = withAlpha(ink, 0.75);
      spaced(ctx, 'POSEA ZINE · EDISI 01', 568, yp + hp * 0.52 + 14, 1.4, 'right');
      handStar(ctx, 548, yp + hp - 4, 8, ink, 1.8, 0.3);
    }
  },
  front(a) {
    const { ctx, layout } = a;
    const rr = a.frame.slotRadius;
    const ink = '#1B1B1E';
    const white = '#FBF8F0';
    layout.slots.forEach((s, i) => {
      roundLine(ctx, s.x - 1, s.y - 1, s.w + 2, s.h + 2, rr + 1, ink, 2.4);
      roundLine(ctx, s.x + 2.4, s.y + 2.4, s.w - 4.8, s.h - 4.8, Math.max(0, rr), white, 2);

      const left = i % 2 === 0;
      const cx = left ? s.x + 16 : s.x + s.w - 16;
      const cy = s.y + 2;
      const tapeColor = left ? '#EBC67F' : i % 4 === 1 ? '#F1A9B6' : '#A9BDD6';
      tape(ctx, cx, cy, 52, 14, left ? -0.72 : 0.72, tapeColor, 0.95);

      // black numeral tag in the opposite bottom corner
      const tx = left ? s.x + s.w - 35 : s.x + 7;
      const ty = s.y + s.h - 25;
      fillRect(ctx, tx, ty, 28, 19, ink, 2.5);
      setFont(ctx, 8.6, 700, 'mono');
      ctx.fillStyle = white;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`0${i + 1}`, tx + 14, ty + 10.2);

      // three marker ticks on the other bottom corner
      ctx.save();
      ctx.strokeStyle = white;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      const bx = left ? s.x + 15 : s.x + s.w - 15;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(bx + k * 5.5 - 3.4, s.y + s.h - 10);
        ctx.lineTo(bx + k * 5.5 + 3.4, s.y + s.h - 19);
        ctx.stroke();
      }
      ctx.restore();
      ctx.textBaseline = 'alphabetic';
    });
  },
};

/* ================================================================== */
/* 2. Jalanan Hitam — black scrapbook with white marker doodles        */
/* ================================================================== */

function blackPaper(ctx: Ctx, D: number): void {
  const ink = '#131417';
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, 600, D);
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let yy = 10; yy < D; yy += 24) {
    for (let xx = 10; xx < 600; xx += 24) {
      const odd = ((xx + yy) / 24) % 2 === 0;
      if (odd) ctx.fillRect(xx + 5, yy + 3, 1.2, 1.2);
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  ctx.beginPath();
  ctx.ellipse(300, D * 0.42, 260, D * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
}

const jalananHitam: FrameDef = {
  id: 'jalanan-hitam',
  name: 'Jalanan Hitam',
  category: 'modern',
  categoryLabel: 'Modern',
  blurb: 'Kertas hitam dengan coretan spidol putih, pita perekat, dan sudut papan catur.',
  layouts: ['grid4', 'strip4', 'polaroid1'],
  primaryLayout: 'grid4',
  palettes: ['graphite', 'putih', 'rose'],
  slotRadius: 2,
  sampleTitle: 'Jalanan Hitam',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort, dateText } = a;
    const id = layout.id;
    const top = layout.slots[0].y;
    const ft = footerTop(layout);
    const paper = '#F4F1E8';
    const pop = p.id === 'rose' ? '#F0A9B6' : p.id === 'putih' ? '#E7D8AE' : '#D4BE93';

    blackPaper(ctx, D);

    // black & white checker bands
    checker(ctx, 0, 0, 600, 28, 14, paper);
    checker(ctx, 0, D - 28, 600, 28, 14, paper);

    // white marker doodles in the margins and row gaps
    rowGaps(layout.slots).forEach((g, gi) => {
      handStar(ctx, 18, g, 8, withAlpha(paper, 0.9), 1.8, gi * 0.4);
      spiral(ctx, 582, g, 7.5, pop, 1.8, 2.2);
    });
    layout.slots.forEach((s, i) => {
      if (i % 2 === 0) {
        sparkle(ctx, 14, s.y + s.h * 0.5, 6, pop);
        plusMark(ctx, 586, s.y + s.h * 0.34, 5, paper);
      } else {
        plusMark(ctx, 14, s.y + s.h * 0.66, 5, paper);
        sparkle(ctx, 586, s.y + s.h * 0.5, 6, pop);
      }
    });

    if (top >= 72) {
      if (top >= 114) {
        fillTitle(ctx, title, 28, 86, 58, {
          family: 'serif',
          weight: 800,
          italic: true,
          maxW: 372,
          stops: [
            [0, '#FFFFFF'],
            [1, '#DAD6CA'],
          ],
          shadow: 'rgba(0,0,0,0.55)',
          shadowX: 2,
          shadowY: 2.6,
        });
        squiggle(ctx, 32, 99, 178, 3.2, 4, pop, 2.4);
        spaced(ctx, 'POSEA ZINE · NO. 02', 574, 50, 6.8, withAlpha(paper, 0.7), { align: 'right', spacing: 1.8 });
        handStar(ctx, 508, 78, 24, paper, 2.4, 0.2);
        spiral(ctx, 558, 98, 10, pop, 2, 2.2);
        sparkle(ctx, 460, 54, 8, pop);
        tape(ctx, 338, 104, 56, 14, -0.5, pop, 0.9);
      } else {
        fillTitle(ctx, title, 300, 58, 34, {
          family: 'serif',
          weight: 800,
          italic: true,
          align: 'center',
          maxW: 380,
          stops: [
            [0, '#FFFFFF'],
            [1, '#DAD6CA'],
          ],
          shadow: 'rgba(0,0,0,0.55)',
          shadowX: 1.8,
          shadowY: 2.4,
        });
        handStar(ctx, 56, 48, 12, paper, 2, 0.2);
        handStar(ctx, 544, 48, 12, paper, 2, -0.2);
        spiral(ctx, 80, 40, 5, pop, 1.6, 2);
        spiral(ctx, 520, 40, 5, pop, 1.6, 2);
        sparkle(ctx, 300, 66, 5, pop);
      }
    }

    if (id === 'polaroid1') {
      fillTitle(ctx, title, 300, ft + 68, 62, {
        family: 'serif',
        weight: 800,
        italic: true,
        align: 'center',
        maxW: 470,
        stops: [
          [0, '#FFFFFF'],
          [1, '#DAD6CA'],
        ],
        shadow: 'rgba(0,0,0,0.55)',
        shadowX: 2.2,
        shadowY: 2.8,
      });
      squiggle(ctx, 186, ft + 84, 228, 4, 3.4, pop, 2.6);
      setFont(ctx, 8.2, 600, 'mono');
      ctx.fillStyle = withAlpha(paper, 0.86);
      ctx.textBaseline = 'alphabetic';
      spaced(ctx, `${dateText.toUpperCase()} · POSEA STUDIO`, 300, ft + 108, 1.7, 'center');
      handStar(ctx, 252, ft + 128, 10, paper, 2, 0.2);
      handStar(ctx, 300, ft + 128, 13, pop, 2.2, 0.1);
      handStar(ctx, 348, ft + 128, 10, paper, 2, -0.2);
      sparkle(ctx, 222, ft + 128, 6, pop);
      sparkle(ctx, 380, ft + 128, 6, pop);
    } else {
      const fh = D - 28 - ft;
      const y1 = ft + (fh >= 70 ? 36 : 30);
      const y2 = y1 + 15;
      setFont(ctx, 17.5, 700, 'serif');
      ctx.fillStyle = paper;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(ellipsize(ctx, title, 320), 28, y1);
      setFont(ctx, 8.4, 600, 'mono');
      ctx.fillStyle = withAlpha(paper, 0.86);
      ctx.textAlign = 'right';
      ctx.fillText(dateShort, 572, y1);
      spaced(ctx, 'POSEA STUDIO · ZINE JALANAN', 28, y2, 7.4, pop, { spacing: 1.5 });
      handStar(ctx, 552, y2 - 4, 7, paper, 1.8, 0.3);
      spiral(ctx, 530, y2 - 4, 5.5, withAlpha(paper, 0.8), 1.6, 1.8);
    }
  },
  front(a) {
    const { ctx, layout } = a;
    const p = a.palette;
    const paper = '#F4F1E8';
    const pop = p.id === 'rose' ? '#F0A9B6' : p.id === 'putih' ? '#E7D8AE' : '#D4BE93';
    const rr = a.frame.slotRadius;
    const single = layout.id === 'polaroid1';
    layout.slots.forEach((s, i) => {
      // sketchy double white border
      roundLine(ctx, s.x - 1.5, s.y - 1.5, s.w + 3, s.h + 3, rr + 1.5, paper, 2);
      roundLine(ctx, s.x + 1.6, s.y + 1.6, s.w - 3.2, s.h - 3.2, Math.max(0, rr), withAlpha(paper, 0.55), 1.1);

      const left = i % 2 === 0;
      const cx = left ? s.x + 16 : s.x + s.w - 16;
      tape(ctx, cx, s.y + 6, 54, 14.5, left ? -0.68 : 0.68, left ? pop : '#EFE9DA', 0.92);

      // checker tile on the opposite top corner
      const tilt = left ? s.x + s.w - 26 : s.x + 8;
      ctx.save();
      ctx.beginPath();
      ctx.rect(tilt, s.y + 8, 18, 18);
      ctx.clip();
      checker(ctx, tilt, s.y + 8, 18, 18, 9, paper);
      ctx.restore();

      // marker doodle on the bottom corner
      const bx = left ? s.x + s.w - 22 : s.x + 22;
      const by = s.y + s.h - 22;
      if (single) handStar(ctx, bx + (left ? -4 : 4), by - 6, 16, paper, 2.2, 0.2);
      else handStar(ctx, bx, by, 11, paper, 2, 0.2);
      sparkle(ctx, left ? s.x + 18 : s.x + s.w - 18, s.y + s.h - 16, 5, pop);

      setFont(ctx, 8.6, 600, 'mono');
      ctx.fillStyle = paper;
      ctx.textAlign = left ? 'left' : 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(`0${i + 1}`, left ? s.x + 12 : s.x + s.w - 12, s.y + s.h - 10);
    });
    // polaroid: tape the top corners with contrasting pieces
    if (single) {
      const s = layout.slots[0];
      tape(ctx, s.x + 28, s.y + 24, 62, 16, -0.72, '#EFE9DA', 0.92);
      tape(ctx, s.x + s.w - 28, s.y + 24, 62, 16, 0.72, pop, 0.92);
    }
  },
};

function plusMark(ctx: Ctx, cx: number, cy: number, size: number, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - size, cy);
  ctx.lineTo(cx + size, cy);
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx, cy + size);
  ctx.stroke();
  ctx.restore();
}

/* ================================================================== */
/* 3. Zine Pink — bubblegum pink cut-out zine                          */
/* ================================================================== */

const zinePink: FrameDef = {
  id: 'zine-pink',
  name: 'Zine Pink',
  category: 'modern',
  categoryLabel: 'Modern',
  blurb: 'Merah muda terang dengan potongan koran biru, stiker bintang kuning, dan coretan tinta.',
  layouts: ['strip4', 'grid4', 'polaroid1'],
  primaryLayout: 'strip4',
  palettes: ['rose', 'champagne', 'putih'],
  slotRadius: 4,
  sampleTitle: 'Zine Pink',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort, dateText } = a;
    const id = layout.id;
    const top = layout.slots[0].y;
    const ft = footerTop(layout);
    const ink = '#191A1E';
    const cream = '#FFF4E6';
    const blue = '#3C5B8C';
    const yellow = '#F6D06B';
    const pink = p.id === 'rose' ? '#F29BB5' : p.id === 'champagne' ? '#F3A4B2' : '#F18FAD';

    ctx.fillStyle = pink;
    ctx.fillRect(0, 0, 600, D);
    halftone(ctx, 0, 0, 600, D, withAlpha(ink, 0.34), 8, 3.4, 'bl');
    halftone(ctx, 0, 0, 600, D, withAlpha(cream, 0.5), 9, 2.6, 'tr');

    // torn newsprint strips tucked into the margins
    const stripColors = [ink, cream, blue, ink, yellow, cream];
    layout.slots.forEach((s, i) => {
      const len = Math.min(s.h - 20, 150);
      const c1 = stripColors[i % stripColors.length];
      const c2 = stripColors[(i + 2) % stripColors.length];
      tornPaper(ctx, 4, s.y + 14 + (i % 2) * 18, 26, len, c1, `zp-l-${i}`, i % 2 === 0 ? -0.03 : 0.03);
      tornPaper(ctx, 570, s.y + s.h - len - 14 - (i % 2) * 18, 26, len, c2, `zp-r-${i}`, i % 2 === 0 ? 0.03 : -0.03);
    });

    // scattered marker doodles
    const doodle = (x: number, y: number, k: number) => {
      plusMark(ctx, x, y, 6 * k, ink);
      sparkle(ctx, x + 16 * k, y + 12 * k, 6 * k, cream);
      spiral(ctx, x - 14 * k, y + 22 * k, 7 * k, ink, 1.8, 2);
    };

    if (top >= 72) {
      if (top >= 114) {
        tornPaper(ctx, 26, 22, 176, 70, blue, 'zp-head-patch', -0.035, 'rgba(15,15,20,0.28)');
        handStar(ctx, 64, 56, 20, cream, 2.4, 0.2);
        setFont(ctx, 7.4, 600, 'mono');
        ctx.fillStyle = cream;
        ctx.textBaseline = 'alphabetic';
        spaced(ctx, 'EDISI 03', 94, 62, 7.4, cream, { spacing: 1.5 });
        tape(ctx, 150, 26, 44, 13, 0.55, yellow, 0.94);
        fillTitle(ctx, title, 214, 84, 62, {
          weight: 800,
          maxW: 360,
          stops: [
            [0, '#FFF9EF'],
            [1, '#FFE6D4'],
          ],
          stroke: ink,
          strokeW: 5.5,
          shadow: '#B8436A',
          shadowX: 3.6,
          shadowY: 4.4,
        });
        spaced(ctx, 'POSEA ZINE · EDISI JALANAN', 217, 104, 7.6, ink, { spacing: 1.6 });
        star(ctx, 554, 34, 13, yellow, 5, 0.46, 0.2);
        starOutline(ctx, 554, 34, 13, ink, 1.8, 5, 0.46, 0.2);
        doodle(548, 78, 1.1);
        tape(ctx, 332, 24, 52, 14, -0.5, cream, 0.92);
      } else {
        fillTitle(ctx, title, 300, 46, 42, {
          weight: 800,
          align: 'center',
          maxW: 380,
          stops: [
            [0, '#FFF9EF'],
            [1, '#FFE6D4'],
          ],
          stroke: ink,
          strokeW: 5,
          shadow: '#B8436A',
          shadowX: 3,
          shadowY: 3.8,
        });
        spaced(ctx, 'POSEA ZINE · EDISI JALANAN', 300, 63, 7.2, ink, { align: 'center', spacing: 1.8 });
        tornPaper(ctx, -10, 12, 58, 44, blue, 'zp-strip-tab', -0.12, 'rgba(15,15,20,0.25)');
        handStar(ctx, 22, 35, 11, cream, 2, 0.2);
        star(ctx, 522, 34, 12, yellow, 5, 0.46, 0.25);
        starOutline(ctx, 522, 34, 12, ink, 1.8, 5, 0.46, 0.25);
        plusMark(ctx, 548, 48, 6, ink);
        sparkle(ctx, 488, 54, 6, cream);
        spiral(ctx, 68, 56, 6, ink, 1.8, 2);
      }
    } else {
      star(ctx, 52, 14, 9, yellow, 5, 0.46, 0.2);
      starOutline(ctx, 52, 14, 9, ink, 1.6, 5, 0.46, 0.2);
      plusMark(ctx, 544, 14, 6, ink);
      sparkle(ctx, 568, 18, 6, cream);
    }

    if (id === 'polaroid1') {
      fillTitle(ctx, title, 300, ft + 72, 64, {
        weight: 800,
        align: 'center',
        maxW: 460,
        stops: [
          [0, '#FFF9EF'],
          [1, '#FFE6D4'],
        ],
        stroke: ink,
        strokeW: 6,
        shadow: '#B8436A',
        shadowX: 4,
        shadowY: 4.8,
      });
      setFont(ctx, 8.4, 600, 'mono');
      ctx.fillStyle = ink;
      ctx.textBaseline = 'alphabetic';
      spaced(ctx, `${dateText.toUpperCase()} · POSEA STUDIO`, 300, ft + 98, 1.8, 'center');
      star(ctx, 270, ft + 122, 11, yellow, 5, 0.46, 0.15);
      starOutline(ctx, 270, ft + 122, 11, ink, 1.8, 5, 0.46, 0.15);
      star(ctx, 300, ft + 118, 15, cream, 5, 0.46, 0.25);
      starOutline(ctx, 300, ft + 118, 15, ink, 1.8, 5, 0.46, 0.25);
      star(ctx, 330, ft + 122, 11, yellow, 5, 0.46, 0.35);
      starOutline(ctx, 330, ft + 122, 11, ink, 1.8, 5, 0.46, 0.35);
      plusMark(ctx, 120, ft + 50, 6, ink);
      plusMark(ctx, 478, ft + 112, 5, ink);
      sparkle(ctx, 366, ft + 118, 7, cream);
    } else {
      const fh = D - ft;
      const lh = fh >= 96 ? 56 : 48;
      const yl = ft + Math.round((fh - lh) / 2) - 4;
      tornPaper(ctx, 24, yl, 374, lh, blue, 'zp-foot', -0.016, 'rgba(15,15,20,0.3)');
      tilted(ctx, 210, yl + lh / 2, -0.016, () => {
        fillTitle(ctx, title, 40, yl + lh * 0.54, lh >= 54 ? 25 : 22, {
          weight: 800,
          maxW: 286,
          stops: [
            [0, '#FFF9EF'],
            [1, '#FFE6D4'],
          ],
          shadow: 'rgba(10,12,20,0.35)',
          shadowX: 1.8,
          shadowY: 2.2,
        });
        setFont(ctx, 7.2, 600, 'mono');
        ctx.fillStyle = withAlpha(cream, 0.9);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        spaced(ctx, 'POSEA STUDIO · EDISI JALANAN', 42, yl + lh - 10, 7.2, withAlpha(cream, 0.9), { spacing: 1.4 });
      });
      tape(ctx, 36, yl + 3, 46, 13, -0.5, yellow, 0.94);

      setFont(ctx, 10, 800, 'mono');
      ctx.fillStyle = ink;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(dateShort, 572, yl + lh * 0.42);
      setFont(ctx, 7.2, 600, 'mono');
      ctx.fillStyle = ink;
      spaced(ctx, 'ZINE PINK · 03', 572, yl + lh * 0.42 + 14, 1.4, 'right');
      handStar(ctx, 562, yl + lh - 8, 9, ink, 1.9, 0.25);
      sparkle(ctx, 442, yl + 12, 7, ink);
      plusMark(ctx, 466, yl + lh - 8, 5, ink);
      doodle(428, yl + lh * 0.52, 0.8);
    }
  },
  front(a) {
    const { ctx, layout } = a;
    const ink = '#191A1E';
    const cream = '#FFF4E6';
    layout.slots.forEach((s, i) => {
      // cut-out cream paper frame
      roundLine(ctx, s.x - 5, s.y - 5, s.w + 10, s.h + 10, 9, ink, 2.3);
      roundLine(ctx, s.x - 2, s.y - 2, s.w + 4, s.h + 4, 6, withAlpha(ink, 0.22), 1);

      const left = i % 2 === 0;
      // checker block on the top corner
      const cx = left ? s.x + 8 : s.x + s.w - 26;
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx, s.y + 8, 18, 18);
      ctx.clip();
      checker(ctx, cx, s.y + 8, 18, 18, 9, ink, cream);
      ctx.restore();

      // tape on the opposite bottom corner
      const tx = left ? s.x + 18 : s.x + s.w - 18;
      tape(ctx, tx, s.y + s.h - 2, 46, 13, left ? 0.62 : -0.5, '#F6D06B', 0.94);

      // number badge
      const bx = left ? s.x + s.w - 16 : s.x + 16;
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(bx, s.y + s.h - 16, 10, 0, Math.PI * 2);
      ctx.fill();
      setFont(ctx, 8.4, 700, 'mono');
      ctx.fillStyle = cream;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${i + 1}`, bx, s.y + s.h - 15.6);

      // little cream star freckles
      if (!left) sparkle(ctx, s.x + 16, s.y + 16, 7, cream);
      else sparkle(ctx, s.x + s.w - 16, s.y + s.h - 34, 6, cream);
      ctx.textBaseline = 'alphabetic';
    });
  },
};

/* ================================================================== */
/* 4. Kolase Krem — muted vintage cream collage                        */
/* ================================================================== */

const kolaseKrem: FrameDef = {
  id: 'kolase-krem',
  name: 'Kolase Krem',
  category: 'aesthetic',
  categoryLabel: 'Aesthetic',
  blurb: 'Krem hangat, kain gingham, perangko kecil, dan pita kertas yang tenang seperti buku harian lama.',
  layouts: ['magazine3', 'grid4', 'polaroid1'],
  primaryLayout: 'magazine3',
  palettes: ['champagne', 'putih', 'sage'],
  slotRadius: 2,
  sampleTitle: 'Kolase Krem',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort, dateText } = a;
    const id = layout.id;
    const top = layout.slots[0].y;
    const ft = footerTop(layout);
    const ink = '#2B2722';
    const paper = mix('#F2ECDF', p.bg, 0.28);
    const accent = p.id === 'sage' ? '#8C9E86' : p.id === 'putih' ? '#BFAE8C' : '#C39A6D';
    const sub = '#6C6256';
    const butter = '#E9D4A4';
    const blush = '#D9ABA4';

    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 600, D);
    // faint ruled paper lines
    for (let yy = 16; yy < D; yy += 26) hline(ctx, 0, 600, yy, withAlpha(ink, 0.05), 1);
    halftone(ctx, 0, 0, 600, D, withAlpha(blush, 0.42), 8, 2.6, 'bl');
    halftone(ctx, 0, 0, 600, D, withAlpha(accent, 0.3), 8.5, 2.2, 'tr');

    // torn paper scraps tucked into the margins
    layout.slots.forEach((s, i) => {
      const len = Math.min(s.h - 30, 108);
      tornPaper(ctx, 3, s.y + 24 + (i % 2) * 16, 32, len, i % 2 === 0 ? butter : blush, `kk-l-${i}`, -0.04);
      tornPaper(ctx, 566, s.y + s.h - len - 24, 30, len, i % 2 === 0 ? '#FBF6EC' : butter, `kk-r-${i}`, 0.045);
    });
    rowGaps(layout.slots).forEach((g, gi) => {
      tornPaper(ctx, 14, g - 5, 572, 10, gi % 2 === 0 ? butter : blush, `kk-g-${gi}`, gi % 2 === 0 ? -0.006 : 0.006, '');
      tape(ctx, 24, g, 40, 11, -0.1, '#F7F0E2', 0.85);
      tape(ctx, 576, g, 40, 11, 0.1, '#F7F0E2', 0.85);
    });

    if (top >= 72) {
      // gingham header panel on the right
      const ph = top - 12;
      fillRect(ctx, 430, 0, 170, ph, '#FBF6EC');
      gingham(ctx, 430, 0, 170, ph, 14, accent, 0.3);
      hline(ctx, 430, 600, ph, withAlpha(ink, 0.22), 1.2);

      if (top >= 114) {
        const isMag = top >= 114 && layout.id === 'magazine3';
        fillTitle(ctx, title, isMag ? 40 : 38, isMag ? 88 : 80, isMag ? 62 : 54, {
          family: 'serif',
          weight: 700,
          maxW: isMag ? 370 : 380,
          stops: [
            [0, ink],
            [1, '#463F37'],
          ],
          shadow: withAlpha('#FFFFFF', 0.8),
          shadowX: 1.8,
          shadowY: 2,
        });
        spaced(ctx, 'POSEA · KOLEKSI KREM', isMag ? 42 : 40, isMag ? 110 : 100, 7.8, withAlpha(sub, 0.95), { spacing: 1.8 });
        // wax-seal style roundel on the gingham
        const sx = isMag ? 506 : 508;
        const sy = isMag ? 58 : 48;
        const sr = isMag ? 27 : 23;
        ctx.fillStyle = '#FBF6EC';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = withAlpha(ink, 0.55);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(sx, sy, sr - 4.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        setFont(ctx, sr * 0.72, 700, 'serif', true);
        ctx.fillStyle = ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('01', sx, sy + 1);
        daisy(ctx, isMag ? 558 : 562, isMag ? 106 : 88, isMag ? 12 : 10, '#FBF6EC', butter, 8, 0.3);
        ctx.textBaseline = 'alphabetic';
        sparkle(ctx, 444, 96, 6, '#FBF6EC');
      } else {
        // 72px strip header
        fillTitle(ctx, title, 36, 46, 35, {
          family: 'serif',
          weight: 700,
          maxW: 320,
          stops: [
            [0, ink],
            [1, '#463F37'],
          ],
          shadow: withAlpha('#FFFFFF', 0.8),
          shadowX: 1.6,
          shadowY: 1.8,
        });
        spaced(ctx, 'POSEA · KOLEKSI KREM', 568, 64, 6.6, withAlpha(sub, 0.95), { align: 'right', spacing: 1.8 });
        ctx.fillStyle = '#FBF6EC';
        ctx.beginPath();
        ctx.arc(536, 32, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(536, 32, 14, 0, Math.PI * 2);
        ctx.stroke();
        setFont(ctx, 10.5, 700, 'serif', true);
        ctx.fillStyle = ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('01', 536, 32.6);
        ctx.textBaseline = 'alphabetic';
        star(ctx, 72, 57, 4.5, accent, 5, 0.44, 0.2);
      }
    } else {
      tape(ctx, 54, 22, 54, 14, 0.55, butter, 0.9);
      tape(ctx, 546, 22, 54, 14, -0.55, '#EFE6D4', 0.9);
      sparkle(ctx, 110, 18, 7, accent);
      sparkle(ctx, 492, 18, 7, accent);
    }

    // cream print mats under each photo
    layout.slots.forEach((s) => {
      fillRect(ctx, s.x - 5, s.y - 2, s.w + 12, s.h + 12, 'rgba(40,32,24,0.15)', 4);
      fillRect(ctx, s.x - 6, s.y - 6, s.w + 12, s.h + 12, '#FCF8EF', 4);
    });

    if (id === 'polaroid1') {
      hline(ctx, 56, 544, ft + 16, withAlpha(ink, 0.25), 1);
      fillTitle(ctx, title, 300, ft + 72, 58, {
        family: 'serif',
        weight: 700,
        align: 'center',
        maxW: 460,
        stops: [
          [0, ink],
          [1, '#463F37'],
        ],
        shadow: withAlpha('#FFFFFF', 0.85),
        shadowX: 2,
        shadowY: 2.2,
      });
      diamond(ctx, 300, ft + 88, 5, accent);
      hline(ctx, 190, 280, ft + 88, withAlpha(ink, 0.3), 1);
      hline(ctx, 320, 410, ft + 88, withAlpha(ink, 0.3), 1);
      setFont(ctx, 14, 500, 'serif', true);
      ctx.fillStyle = sub;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(dateText, 300, ft + 110);
      setFont(ctx, 7.2, 600, 'mono');
      ctx.fillStyle = withAlpha(sub, 0.9);
      spaced(ctx, 'POSEA · KOLEKSI KREM', 300, ft + 130, 1.8, 'center');
      daisy(ctx, 126, ft + 54, 13, '#FBF6EC', butter, 8, 0.2);
      daisy(ctx, 474, ft + 54, 13, '#FBF6EC', butter, 8, 0.5);
    } else {
      const fh = D - ft;
      const y1 = ft + (fh >= 110 ? 48 : fh >= 96 ? 42 : 34);
      const y2 = y1 + 16;
      hline(ctx, 36, 564, ft + 10, withAlpha(ink, 0.22), 1);
      setFont(ctx, 18, 600, 'serif', true);
      ctx.fillStyle = ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(ellipsize(ctx, title, 360), 38, y1);
      setFont(ctx, 8, 600, 'mono');
      ctx.fillStyle = withAlpha(sub, 0.95);
      ctx.textAlign = 'right';
      ctx.fillText(dateShort, 566, y1);
      setFont(ctx, 7.2, 500, 'mono');
      ctx.fillStyle = withAlpha(sub, 0.86);
      ctx.textAlign = 'left';
      spaced(ctx, 'POSEA · KOLEKSI KREM', 38, y2, 7.2, withAlpha(sub, 0.86), { spacing: 1.6 });
      sparkle(ctx, 520, y2 - 4, 5, accent);
      star(ctx, 538, y2 - 4, 4.5, accent, 5, 0.44, 0.2);
      sparkle(ctx, 556, y2 - 4, 5, accent);
    }
  },
  front(a) {
    const { ctx, layout } = a;
    const p = a.palette;
    const ink = '#2B2722';
    const butter = '#E9D4A4';
    const accent = p.id === 'sage' ? '#8C9E86' : p.id === 'putih' ? '#BFAE8C' : '#C39A6D';
    layout.slots.forEach((s, i) => {
      // mat hairline + soft inner print line
      roundLine(ctx, s.x - 6, s.y - 6, s.w + 12, s.h + 12, 4, withAlpha(ink, 0.3), 1.1);
      roundLine(ctx, s.x + 1.2, s.y + 1.2, s.w - 2.4, s.h - 2.4, 0, 'rgba(255,255,255,0.55)', 1);

      const left = i % 2 === 0;
      // masking tape on one top corner
      const tx = left ? s.x + 20 : s.x + s.w - 20;
      tape(ctx, tx, s.y - 2, 46, 12.5, left ? -0.55 : 0.55, left ? butter : '#EFE5CF', 0.88);

      // little gold sparkle on the other corner
      sparkle(ctx, left ? s.x + s.w - 15 : s.x + 15, s.y + 15, 8, '#FBF6EC', 0.1);
      sparkle(ctx, left ? s.x + s.w - 15 : s.x + 15, s.y + 15, 4, accent, 0.3);

      // numeral roundel
      const bx = left ? s.x + 15 : s.x + s.w - 15;
      const by = s.y + s.h - 15;
      ctx.fillStyle = '#FCF8EF';
      ctx.beginPath();
      ctx.arc(bx, by, 9.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = withAlpha(ink, 0.45);
      ctx.lineWidth = 1;
      ctx.stroke();
      setFont(ctx, 9.4, 600, 'serif', true);
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${i + 1}`, bx, by + 0.6);
      ctx.textBaseline = 'alphabetic';
    });
  },
};

function diamond(ctx: Ctx, cx: number, cy: number, r: number, color: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = color;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}

export const ZINE_PACK: FrameDef[] = [zineTempel, jalananHitam, zinePink, kolaseKrem];
