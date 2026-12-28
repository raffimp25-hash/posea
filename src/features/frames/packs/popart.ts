import type { FrameDef } from '../types';
import { ellipsize, fillRect, footerTop, mix, setFont, withAlpha } from '../draw-utils';
import {
  burst,
  fillTitle,
  gingham,
  halftone,
  notePair,
  paint,
  roundLine,
  scallopPlate,
  scallops,
  spaced,
  sparkle,
  star,
  starOutline,
  vGrad,
  vinyl,
  type Ctx,
} from './kit';

/* ================================================================== */
/* 1. Scallop Oranye — orange awning with cream scallops               */
/* ================================================================== */

const ORANGE_L = '#F7B44E';
const ORANGE = '#EE962A';
const ORANGE_D = '#B4550C';
const CREAM_O = '#FFF3DE';
const INK_O = '#3A2412';
const YELLOW_O = '#FFD25E';

const scallopOranye: FrameDef = {
  id: 'scallop-oranye',
  name: 'Scallop Oranye',
  category: 'musik',
  categoryLabel: 'Musik',
  blurb: 'Jingga hangat dengan tepi gerigi krem, stiker bintang kuning, dan roda kemasan pop art.',
  layouts: ['strip3', 'grid4', 'polaroid1'],
  primaryLayout: 'strip3',
  palettes: ['champagne', 'putih', 'rose'],
  slotRadius: 22,
  sampleTitle: 'Scallop Oranye',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort, dateText } = a;
    const id = layout.id;
    const top = layout.slots[0].y;
    const ft = footerTop(layout);
    const orange = mix(ORANGE, p.accent, 0.08);

    ctx.fillStyle = vGrad(ctx, 0, D, [
      [0, ORANGE_L],
      [0.45, orange],
      [1, '#E07C16'],
    ]);
    ctx.fillRect(0, 0, 600, D);

    // polka dots + soft rays
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    for (let yy = 30; yy < D; yy += 30) {
      const off = (Math.round(yy / 30) % 2) * 15;
      for (let xx = 15 + off; xx < 600; xx += 30) {
        ctx.beginPath();
        ctx.arc(xx, yy, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    halftone(ctx, 0, 0, 600, D, 'rgba(180,85,12,0.34)', 9, 3.2, 'br');

    // cream scalloped canopies on the top & bottom edges
    scallops(ctx, 0, 600, 10, 8, CREAM_O, 1);
    scallops(ctx, 0, 600, D - 10, 8, CREAM_O, -1);

    // cream scalloped mats under each photo
    layout.slots.forEach((s) => {
      scallopPlate(ctx, s.x - 7, s.y - 7, s.w + 14, s.h + 14, a.frame.slotRadius + 7, CREAM_O, 6.5, 17);
    });

    if (top >= 72) {
      if (top >= 114) {
        fillTitle(ctx, title, 36, 76, 58, {
          weight: 800,
          maxW: 392,
          stops: [
            [0, '#FFFBF2'],
            [1, '#FFE8C2'],
          ],
          shadow: '#9C4708',
          shadowX: 2.6,
          shadowY: 3.4,
        });
        spaced(ctx, 'POSEA STUDIO · EDISI POP ART', 39, 99, 7.8, withAlpha(CREAM_O, 0.95), { spacing: 1.7 });
        burst(ctx, 518, 58, 37, YELLOW_O, 14, 0.8, 0.12, ORANGE_D, 2.6);
        ctx.save();
        ctx.translate(518, 62);
        ctx.rotate(-0.12);
        setFont(ctx, 18, 800, 'sans');
        ctx.fillStyle = INK_O;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Pop!', 0, 0);
        ctx.restore();
        star(ctx, 452, 36, 9, CREAM_O, 5, 0.44, 0.3);
        star(ctx, 562, 98, 8, YELLOW_O, 5, 0.44, -0.2);
        sparkle(ctx, 448, 92, 7, CREAM_O);
      } else {
        fillTitle(ctx, title, 300, 50, 40, {
          weight: 800,
          align: 'center',
          maxW: 410,
          stops: [
            [0, '#FFFBF2'],
            [1, '#FFE8C2'],
          ],
          shadow: '#9C4708',
          shadowX: 2.4,
          shadowY: 3.2,
        });
        spaced(ctx, 'POSEA · EDISI POP ART', 300, 65, 7, withAlpha(CREAM_O, 0.95), { align: 'center', spacing: 1.8 });
        star(ctx, 50, 40, 11, YELLOW_O, 5, 0.45, 0.2);
        starOutline(ctx, 50, 40, 11, ORANGE_D, 1.7, 5, 0.45, 0.2);
        star(ctx, 550, 40, 11, YELLOW_O, 5, 0.45, -0.2);
        starOutline(ctx, 550, 40, 11, ORANGE_D, 1.7, 5, 0.45, -0.2);
        sparkle(ctx, 84, 48, 6, CREAM_O);
        sparkle(ctx, 516, 48, 6, CREAM_O);
      }
    } else {
      star(ctx, 26, 30, 9, YELLOW_O, 5, 0.45, 0.2);
      starOutline(ctx, 26, 30, 9, ORANGE_D, 1.6, 5, 0.45, 0.2);
      star(ctx, 574, 30, 9, YELLOW_O, 5, 0.45, -0.2);
      starOutline(ctx, 574, 30, 9, ORANGE_D, 1.6, 5, 0.45, -0.2);
    }

    if (id === 'polaroid1') {
      fillTitle(ctx, title, 300, ft + 64, 62, {
        weight: 800,
        align: 'center',
        maxW: 470,
        stops: [
          [0, '#FFFBF2'],
          [1, '#FFE8C2'],
        ],
        shadow: '#9C4708',
        shadowX: 2.8,
        shadowY: 3.6,
      });
      setFont(ctx, 8.4, 600, 'mono');
      ctx.fillStyle = withAlpha(CREAM_O, 0.96);
      ctx.textBaseline = 'alphabetic';
      spaced(ctx, `${dateText.toUpperCase()} · POSEA STUDIO`, 300, ft + 90, 1.7, 'center');
      star(ctx, 260, ft + 118, 9, YELLOW_O, 5, 0.45, 0.2);
      starOutline(ctx, 260, ft + 118, 9, ORANGE_D, 1.6, 5, 0.45, 0.2);
      star(ctx, 300, ft + 116, 14, YELLOW_O, 5, 0.45, 0);
      starOutline(ctx, 300, ft + 116, 14, ORANGE_D, 1.8, 5, 0.45, 0);
      star(ctx, 340, ft + 118, 9, YELLOW_O, 5, 0.45, -0.2);
      starOutline(ctx, 340, ft + 118, 9, ORANGE_D, 1.6, 5, 0.45, -0.2);
      sparkle(ctx, 372, ft + 116, 7, CREAM_O);
      sparkle(ctx, 228, ft + 116, 7, CREAM_O);
    } else {
      const fh = D - 18 - ft;
      const y1 = ft + (fh >= 74 ? 34 : 28);
      const y2 = y1 + 15;
      setFont(ctx, 17.5, 800, 'sans');
      ctx.fillStyle = CREAM_O;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(ellipsize(ctx, title, 320), 36, y1);
      setFont(ctx, 8.4, 700, 'mono');
      ctx.fillStyle = withAlpha(CREAM_O, 0.96);
      ctx.textAlign = 'right';
      ctx.fillText(dateShort, 564, y1);
      spaced(ctx, 'POSEA STUDIO · SCALLOP ORANYE', 36, y2, 7.2, withAlpha(CREAM_O, 0.86), { spacing: 1.4 });
      star(ctx, 526, y2 - 3.5, 5.5, YELLOW_O, 5, 0.45, 0.2);
      star(ctx, 542, y2 - 3.5, 7, YELLOW_O, 5, 0.45, 0);
      star(ctx, 558, y2 - 3.5, 5.5, YELLOW_O, 5, 0.45, -0.2);
    }
  },
  front(a) {
    const { ctx, layout } = a;
    const rr = a.frame.slotRadius;
    layout.slots.forEach((s, i) => {
      const even = i % 2 === 0;
      roundLine(ctx, s.x + 1.2, s.y + 1.2, s.w - 2.4, s.h - 2.4, Math.max(0, rr - 1.2), '#EE962A', 2.4);
      roundLine(ctx, s.x + 4.6, s.y + 4.6, s.w - 9.2, s.h - 9.2, Math.max(0, rr - 4.6), withAlpha('#FFFFFF', 0.55), 1.1);

      // star sticker on one corner, sparkles on the other
      const sx = even ? s.x + s.w - 6 : s.x + 6;
      const sy = even ? s.y + 8 : s.y + s.h - 8;
      star(ctx, sx, sy, 14, YELLOW_O, 5, 0.45, even ? 0.2 : -0.2);
      starOutline(ctx, sx, sy, 14, ORANGE_D, 1.9, 5, 0.45, even ? 0.2 : -0.2);
      sparkle(ctx, even ? s.x + 22 : s.x + s.w - 22, even ? s.y + s.h - 22 : s.y + 22, 8, CREAM_O, 0.2);

      // numeral pill
      const px = even ? s.x + 10 : s.x + s.w - 42;
      const py = even ? s.y + 10 : s.y + s.h - 28;
      fillRect(ctx, px, py, 32, 18, CREAM_O, 9);
      setFont(ctx, 8.6, 700, 'mono');
      ctx.fillStyle = ORANGE_D;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`0${i + 1}`, px + 16, py + 9.4);
      ctx.textBaseline = 'alphabetic';
    });
  },
};

/* ================================================================== */
/* 2. Piringan Biru — cobalt record plate on butter gingham            */
/* ================================================================== */

const BLUE = '#2E5AA6';
const BLUE_D = '#1B3A74';
const CREAM_B = '#FFF4DC';
const INK_B = '#16233B';
const GOLD_B = '#F2C14B';
const RED_B = '#D14B3A';
const VINYL_INK = '#1E2430';

const piringanBiru: FrameDef = {
  id: 'piringan-biru',
  name: 'Piringan Biru',
  category: 'musik',
  categoryLabel: 'Musik',
  blurb: 'Piringan hitam di atas kain gingham kuning dan piringan biru tua yang dipaku seperti tiket konser.',
  layouts: ['polaroid1', 'magazine3'],
  primaryLayout: 'polaroid1',
  palettes: ['champagne', 'sage', 'putih'],
  slotRadius: 24,
  sampleTitle: 'Piringan Biru',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort, dateText } = a;
    const id = layout.id;
    const ft = footerTop(layout);
    const blue = mix(BLUE, p.accent, 0.1);

    ctx.fillStyle = '#FBF1CB';
    ctx.fillRect(0, 0, 600, D);
    gingham(ctx, 0, 0, 600, D, 26, '#EACB6C', 0.4);

    // cobalt plates for the photos
    const plate = (s: { x: number; y: number; w: number; h: number }, grow: number) => {
      const g = contextLin(ctx, s, grow, blue);
      paint(ctx, s.x - grow, s.y - grow, s.w + grow * 2, s.h + grow * 2, g, a.frame.slotRadius + grow);
      roundLine(
        ctx,
        s.x - grow + 4.6,
        s.y - grow + 4.6,
        s.w + grow * 2 - 9.2,
        s.h + grow * 2 - 9.2,
        a.frame.slotRadius + grow - 4.6,
        'rgba(255,255,255,0.26)',
        1.5,
      );
    };
    layout.slots.forEach((s, i) => {
      if (id === 'magazine3') plate(s, i === 0 ? 10 : 6);
      else plate(s, 12);
    });

    if (id === 'magazine3') {
      fillTitle(ctx, title, 36, 80, 60, {
        weight: 800,
        maxW: 392,
        stops: [
          [0, '#3C6FC2'],
          [1, BLUE_D],
        ],
        shadow: 'rgba(255,244,220,0.95)',
        shadowX: 2,
        shadowY: 2.6,
      });
      spaced(ctx, 'POSEA STUDIO · EDISI PIRINGAN', 39, 103, 7.8, withAlpha(BLUE_D, 0.92), { spacing: 1.7 });

      // gold record medallion
      ctx.fillStyle = GOLD_B;
      ctx.beginPath();
      ctx.arc(520, 64, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK_B;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([3.2, 3.2]);
      ctx.strokeStyle = withAlpha(INK_B, 0.5);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(520, 64, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      notePair(ctx, 520, 64, 13, INK_B, -0.08);
      star(ctx, 562, 100, 9, CREAM_B, 5, 0.45, 0.2);
      starOutline(ctx, 562, 100, 9, BLUE_D, 1.6, 5, 0.45, 0.2);
      sparkle(ctx, 452, 46, 7, BLUE_D);
      star(ctx, 472, 104, 7, RED_B, 5, 0.45, -0.2);
    } else {
      // polaroid: little stars + notes floating in the top margin
      star(ctx, 286, 12, 6, GOLD_B, 5, 0.45, 0.2);
      starOutline(ctx, 286, 12, 6, BLUE_D, 1.4, 5, 0.45, 0.2);
      star(ctx, 314, 12, 6, GOLD_B, 5, 0.45, -0.2);
      starOutline(ctx, 314, 12, 6, BLUE_D, 1.4, 5, 0.45, -0.42);
      sparkle(ctx, 300, 11, 4.5, BLUE_D);
    }

    if (id === 'polaroid1') {
      // vinyl record peeking on the footer left
      vinyl(ctx, 78, ft + 70, 58, VINYL_INK, GOLD_B, CREAM_B, 'rgba(255,255,255,0.2)');
      ctx.fillStyle = RED_B;
      ctx.beginPath();
      ctx.arc(78, ft + 70, 23, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = CREAM_B;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(78, ft + 70, 23, 0, Math.PI * 2);
      ctx.stroke();

      fillTitle(ctx, title, 350, ft + 64, 58, {
        weight: 800,
        align: 'center',
        maxW: 372,
        stops: [
          [0, '#3C6FC2'],
          [1, BLUE_D],
        ],
        shadow: 'rgba(255,244,220,0.95)',
        shadowX: 2.2,
        shadowY: 2.8,
      });
      setFont(ctx, 8.2, 600, 'mono');
      ctx.fillStyle = withAlpha(BLUE_D, 0.92);
      ctx.textBaseline = 'alphabetic';
      spaced(ctx, `${dateText.toUpperCase()} · POSEA STUDIO`, 350, ft + 92, 1.6, 'center');
      star(ctx, 310, ft + 118, 9, GOLD_B, 5, 0.45, 0.2);
      starOutline(ctx, 310, ft + 118, 9, BLUE_D, 1.6, 5, 0.45, 0.2);
      star(ctx, 350, ft + 116, 14, RED_B, 5, 0.45, 0);
      starOutline(ctx, 350, ft + 116, 14, INK_B, 1.7, 5, 0.45, 0);
      star(ctx, 390, ft + 118, 9, GOLD_B, 5, 0.45, -0.2);
      starOutline(ctx, 390, ft + 118, 9, BLUE_D, 1.6, 5, 0.45, -0.2);
    } else {
      // magazine3 footer
      ctx.fillStyle = 'rgba(22,35,59,0.24)';
      ctx.fillRect(36, ft + 10, 528, 1.2);
      vinyl(ctx, 58, ft + 56, 35, VINYL_INK, GOLD_B, CREAM_B, 'rgba(255,255,255,0.2)');
      setFont(ctx, 25, 800, 'sans');
      ctx.fillStyle = BLUE_D;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(ellipsize(ctx, title, 330), 106, ft + 48);
      spaced(ctx, 'POSEA STUDIO · PIRINGAN BIRU', 108, ft + 66, 7.4, withAlpha(BLUE_D, 0.88), { spacing: 1.5 });
      setFont(ctx, 8.4, 700, 'mono');
      ctx.fillStyle = BLUE_D;
      ctx.textAlign = 'right';
      ctx.fillText(dateShort, 564, ft + 48);
      star(ctx, 526, ft + 66, 6, RED_B, 5, 0.45, 0.2);
      star(ctx, 542, ft + 64, 8, GOLD_B, 5, 0.45, 0);
      starOutline(ctx, 542, ft + 64, 8, BLUE_D, 1.5, 5, 0.45, 0);
      star(ctx, 558, ft + 66, 6, RED_B, 5, 0.45, -0.2);
    }
  },
  front(a) {
    const { ctx, layout } = a;
    const rr = a.frame.slotRadius;
    layout.slots.forEach((s, i) => {
      const even = i % 2 === 0;
      roundLine(ctx, s.x + 1.7, s.y + 1.7, s.w - 3.4, s.h - 3.4, Math.max(0, rr - 1.7), CREAM_B, 3);
      roundLine(ctx, s.x + 5.4, s.y + 5.4, s.w - 10.8, s.h - 10.8, Math.max(0, rr - 5.4), withAlpha(BLUE_D, 0.4), 1.2);

      const sx = even ? s.x + s.w - 8 : s.x + 8;
      const sy = even ? s.y + 10 : s.y + s.h - 10;
      star(ctx, sx, sy, 13, GOLD_B, 5, 0.45, even ? 0.2 : -0.2);
      starOutline(ctx, sx, sy, 13, INK_B, 1.7, 5, 0.45, even ? 0.2 : -0.2);
      sparkle(ctx, even ? s.x + 22 : s.x + s.w - 22, even ? s.y + s.h - 22 : s.y + 22, 8, CREAM_B, 0.2);

      // roundel with slot number
      const cx = even ? s.x + s.w - 20 : s.x + 20;
      const cy = even ? s.y + s.h - 20 : s.y + s.h - 20;
      ctx.fillStyle = CREAM_B;
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK_B;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      setFont(ctx, 8.6, 700, 'mono');
      ctx.fillStyle = BLUE_D;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`0${i + 1}`, cx, cy + 0.4);
      ctx.textBaseline = 'alphabetic';
    });
    if (layout.id === 'polaroid1') {
      // small note glyphs riding the footer corner
      notePair(ctx, 566, 706, 10, BLUE_D, 0.1);
    }
  },
};

function contextLin(ctx: Ctx, s: { x: number; y: number; w: number; h: number }, grow: number, blue: string): CanvasGradient {
  const g = ctx.createLinearGradient(s.x - grow, s.y - grow, s.x + s.w + grow, s.y + s.h + grow);
  g.addColorStop(0, mix(blue, '#FFFFFF', 0.24));
  g.addColorStop(0.5, blue);
  g.addColorStop(1, BLUE_D);
  return g;
}

/* ================================================================== */
/* 3. Teriak Pop — comic panel bursts                                  */
/* ================================================================== */

const RED_P = '#D9432F';
const YELLOW_P = '#F7C948';
const BLUE_P = '#2B58A6';
const CREAM_P = '#FFF3DE';
const INK_P = '#16161A';

const teriakPop: FrameDef = {
  id: 'teriak-pop',
  name: 'Teriak Pop',
  category: 'musik',
  categoryLabel: 'Musik',
  blurb: 'Panel komik merah-kuning-biru dengan balon ledakan, titik halftone, dan bingkai tinta tebal.',
  layouts: ['magazine3', 'grid4', 'strip3'],
  primaryLayout: 'magazine3',
  palettes: ['putih', 'champagne', 'rose'],
  slotRadius: 3,
  sampleTitle: 'Teriak Pop',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort, dateText } = a;
    const id = layout.id;
    const ft = footerTop(layout);
    const cream = mix(CREAM_P, p.bg, 0.2);

    ctx.fillStyle = cream;
    ctx.fillRect(0, 0, 600, D);

    const band = (y0: number, y1: number, fill: string, dot?: string, fade: 'bl' | 'tr' | 'br' | 'tl' = 'br') => {
      ctx.fillStyle = fill;
      ctx.fillRect(0, y0, 600, y1 - y0);
      if (dot) halftone(ctx, 0, y0, 600, y1 - y0, dot, 9, 3.4, fade);
    };
    const vline = (x: number, y0: number, y1: number, w = 4) => {
      ctx.fillStyle = INK_P;
      ctx.fillRect(x - w / 2, y0, w, y1 - y0);
    };
    const hlineInk = (y: number, h = 4) => {
      ctx.fillStyle = INK_P;
      ctx.fillRect(0, y - h / 2, 600, h);
    };

    if (id === 'magazine3') {
      band(0, 132, RED_P, 'rgba(22,22,26,0.28)', 'tr');
      ctx.fillStyle = YELLOW_P;
      ctx.fillRect(430, 0, 170, 132);
      halftone(ctx, 430, 0, 170, 132, 'rgba(22,22,26,0.2)', 8, 2.8, 'tr');
      vline(430, 0, 132);
      hlineInk(132);
      band(132, 524, BLUE_P, 'rgba(255,255,255,0.14)', 'tl');
      hlineInk(525);
      band(525, D, cream, 'rgba(22,22,26,0.14)', 'br');
      vline(300, 525, D);
    } else if (id === 'grid4') {
      band(0, 114, RED_P, 'rgba(22,22,26,0.28)', 'tr');
      ctx.fillStyle = YELLOW_P;
      ctx.fillRect(410, 0, 190, 114);
      halftone(ctx, 410, 0, 190, 114, 'rgba(22,22,26,0.2)', 8, 2.8, 'tr');
      vline(410, 0, 114);
      hlineInk(112);
      band(112, 422, BLUE_P, 'rgba(255,255,255,0.14)', 'tl');
      hlineInk(422);
      band(422, D, cream, 'rgba(22,22,26,0.14)', 'br');
      vline(300, 422, D);
    } else {
      // strip3
      band(0, 72, RED_P, 'rgba(22,22,26,0.28)', 'tr');
      ctx.fillStyle = YELLOW_P;
      ctx.fillRect(360, 0, 240, 72);
      halftone(ctx, 360, 0, 240, 72, 'rgba(22,22,26,0.2)', 7, 2.4, 'tr');
      vline(360, 0, 72);
      hlineInk(72);
      band(72, 488, BLUE_P, 'rgba(255,255,255,0.14)', 'tl');
      hlineInk(488);
      band(488, 912, cream, 'rgba(22,22,26,0.14)', 'br');
      hlineInk(912);
      band(912, D, RED_P, 'rgba(22,22,26,0.26)', 'bl');
    }

    // white comic gutters behind the photos
    layout.slots.forEach((s) => {
      fillRect(ctx, s.x - 5, s.y - 5, s.w + 10, s.h + 10, cream, 4);
    });

    if (id === 'magazine3') {
      fillTitle(ctx, title, 32, 82, 62, {
        weight: 800,
        maxW: 372,
        stops: [
          [0, '#FFE27A'],
          [1, YELLOW_P],
        ],
        stroke: INK_P,
        strokeW: 5.5,
        shadow: '#7C1D12',
        shadowX: 4,
        shadowY: 4.6,
      });
      spaced(ctx, 'POSEA · KOMIK POP ART', 36, 106, 7.8, withAlpha(cream, 0.95), { spacing: 1.7 });
      popBadge(ctx, 514, 62, 44, 20, 0.14);
      plusBurst(ctx, 458, 104, 7, CREAM_P);
      plusBurst(ctx, 564, 22, 6, INK_P);
    } else if (id === 'grid4') {
      fillTitle(ctx, title, 30, 76, 56, {
        weight: 800,
        maxW: 366,
        stops: [
          [0, '#FFE27A'],
          [1, YELLOW_P],
        ],
        stroke: INK_P,
        strokeW: 5,
        shadow: '#7C1D12',
        shadowX: 3.6,
        shadowY: 4.2,
      });
      spaced(ctx, 'POSEA · KOMIK POP ART', 34, 98, 7.4, withAlpha(cream, 0.95), { spacing: 1.6 });
      popBadge(ctx, 512, 56, 37, 17, -0.12);
      plusBurst(ctx, 458, 90, 6, CREAM_P);
      plusBurst(ctx, 562, 98, 5.5, INK_P);
    } else {
      fillTitle(ctx, title, 24, 48, 37, {
        weight: 800,
        maxW: 318,
        stops: [
          [0, '#FFE27A'],
          [1, YELLOW_P],
        ],
        stroke: INK_P,
        strokeW: 4.4,
        shadow: '#7C1D12',
        shadowX: 3,
        shadowY: 3.4,
      });
      popBadge(ctx, 492, 36, 27, 12.5, 0.12);
      plusBurst(ctx, 548, 24, 6, INK_P);
      plusBurst(ctx, 436, 56, 5, CREAM_P);
    }

    if (id === 'strip3') {
      // footer sits on the red panel
      const y1 = ft + 38;
      const y2 = y1 + 16;
      setFont(ctx, 17.5, 800, 'sans');
      ctx.fillStyle = YELLOW_P;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(ellipsize(ctx, title.toUpperCase(), 320), 36, y1);
      setFont(ctx, 8.4, 700, 'mono');
      ctx.fillStyle = cream;
      ctx.textAlign = 'right';
      ctx.fillText(dateShort, 564, y1);
      spaced(ctx, 'POSEA STUDIO · KOMIK POP ART', 36, y2, 7.2, withAlpha(cream, 0.9), { spacing: 1.4 });
      star(ctx, 532, y2 - 4, 5.5, YELLOW_P, 5, 0.45, 0.2);
      star(ctx, 548, y2 - 4, 7, CREAM_P, 5, 0.45, 0);
      star(ctx, 564, y2 - 4, 5.5, YELLOW_P, 5, 0.45, -0.2);
    } else {
      // footer on cream panel, ink text
      const y1 = ft + (id === 'magazine3' ? 46 : 36);
      const y2 = y1 + 16;
      setFont(ctx, 17.5, 800, 'sans');
      ctx.fillStyle = INK_P;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(ellipsize(ctx, dateText, 300).toUpperCase(), 36, y1);
      setFont(ctx, 8.4, 700, 'mono');
      ctx.fillStyle = INK_P;
      ctx.textAlign = 'right';
      ctx.fillText(dateShort, 564, y1);
      spaced(ctx, 'POSEA STUDIO · KOMIK POP ART', 36, y2, 7.2, withAlpha(INK_P, 0.82), { spacing: 1.4 });
      // three comic dots
      ctx.fillStyle = RED_P;
      ctx.beginPath();
      ctx.arc(532, y2 - 4, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = YELLOW_P;
      ctx.beginPath();
      ctx.arc(546, y2 - 4, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK_P;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = BLUE_P;
      ctx.beginPath();
      ctx.arc(560, y2 - 4, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  front(a) {
    const { ctx, layout } = a;
    const rr = a.frame.slotRadius;
    layout.slots.forEach((s, i) => {
      const even = i % 2 === 0;
      roundLine(ctx, s.x - 2.2, s.y - 2.2, s.w + 4.4, s.h + 4.4, rr + 2.2, INK_P, 3.6);
      roundLine(ctx, s.x + 2.2, s.y + 2.2, s.w - 4.4, s.h - 4.4, Math.max(0, rr), 'rgba(255,243,222,0.88)', 2);

      // halftone corner patch
      const hx = even ? s.x + 12 : s.x + s.w - 30;
      const hy = even ? s.y + 12 : s.y + s.h - 30;
      ctx.save();
      ctx.fillStyle = 'rgba(22,22,26,0.6)';
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3 - r; c++) {
          ctx.beginPath();
          ctx.arc(hx + c * 7 + (even ? 0 : 22), hy + r * 7 + (even ? 0 : 22), 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // badge with slot number
      const bx = even ? s.x + s.w - 12 : s.x + 12;
      const by = even ? s.y + s.h - 12 : s.y + s.h - 12;
      ctx.fillStyle = YELLOW_P;
      ctx.beginPath();
      ctx.arc(bx, by, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK_P;
      ctx.lineWidth = 2;
      ctx.stroke();
      setFont(ctx, 9.4, 700, 'mono');
      ctx.fillStyle = INK_P;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${i + 1}`, bx, by + 0.4);

      // speech dashes near the badge
      ctx.save();
      ctx.strokeStyle = INK_P;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      const dx = even ? -1 : 1;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(bx + dx * 17, by - 7 + k * 7);
        ctx.lineTo(bx + dx * 24, by - 10 + k * 8);
        ctx.stroke();
      }
      ctx.restore();
      ctx.textBaseline = 'alphabetic';

      if (i === 0) {
        // first photo gets a tiny shout sticker
        ctx.save();
        ctx.translate(s.x + s.w - 8, s.y + 8);
        ctx.rotate(0.14);
        burst(ctx, 0, 0, 22, RED_P, 12, 0.8, 0, INK_P, 2.2);
        setFont(ctx, 9.4, 800, 'sans');
        ctx.fillStyle = CREAM_P;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Hai!', 0, 0.6);
        ctx.restore();
        ctx.textBaseline = 'alphabetic';
      }
    });
  },
};

function popBadge(ctx: Ctx, cx: number, cy: number, R: number, size: number, rot: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  burst(ctx, 0, 0, R, RED_P, 14, 0.8, 0, INK_P, 2.6);
  ctx.save();
  ctx.rotate(-rot * 0.4);
  setFont(ctx, size, 800, 'sans', true);
  ctx.fillStyle = CREAM_P;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Pop!', 0, 1);
  ctx.restore();
  ctx.restore();
}

function plusBurst(ctx: Ctx, cx: number, cy: number, size: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.translate(cx, cy);
  ctx.rotate(0.2);
  ctx.fillRect(-size, -size * 0.3, size * 2, size * 0.6);
  ctx.fillRect(-size * 0.3, -size, size * 0.6, size * 2);
  ctx.restore();
}

/* ================================================================== */
/* 4. Retro Jingga — warm 70s ticket strip                             */
/* ================================================================== */

const R_CREAM = '#F6E8CE';
const R_ORANGE = '#D8602C';
const R_MUSTARD = '#E9B03C';
const R_BROWN = '#4C2B1B';

const retroJingga: FrameDef = {
  id: 'retro-jingga',
  name: 'Retro Jingga',
  category: 'klasik',
  categoryLabel: 'Klasik',
  blurb: 'Cokelat tua, jingga bakar, dan mustard dengan tepi gerigi serta piringan hitam ala tiket konser 70-an.',
  layouts: ['strip4', 'polaroid1'],
  primaryLayout: 'strip4',
  palettes: ['champagne', 'putih', 'sage'],
  slotRadius: 14,
  sampleTitle: 'Retro Jingga',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort, dateText } = a;
    const id = layout.id;
    const ft = footerTop(layout);
    const mustard = mix(R_MUSTARD, p.accent, 0.12);

    ctx.fillStyle = R_CREAM;
    ctx.fillRect(0, 0, 600, D);
    // faint 70s stripes
    for (let yy = 14; yy < D; yy += 26) {
      ctx.fillStyle = withAlpha(R_ORANGE, 0.07);
      ctx.fillRect(0, yy, 600, 3);
    }

    // scalloped orange mats
    layout.slots.forEach((s) => {
      paint(ctx, s.x - 8, s.y - 8, s.w + 16, s.h + 16, 'rgba(76,43,27,0.16)', a.frame.slotRadius + 10);
      scallopPlate(ctx, s.x - 8, s.y - 8, s.w + 16, s.h + 16, a.frame.slotRadius + 8, R_ORANGE, 6.5, 18);
      paint(ctx, s.x - 3.4, s.y - 3.4, s.w + 6.8, s.h + 6.8, R_CREAM, a.frame.slotRadius + 3.4);
    });

    if (id === 'strip4') {
      // brown header band
      ctx.fillStyle = R_BROWN;
      ctx.fillRect(0, 0, 600, 72);
      ctx.fillStyle = R_MUSTARD;
      ctx.fillRect(0, 9, 600, 2);
      ctx.fillStyle = R_ORANGE;
      ctx.fillRect(0, 61, 600, 5);
      scallops(ctx, 0, 600, 72, 6, R_CREAM, -1);

      fillTitle(ctx, title, 300, 43, 34, {
        family: 'serif',
        weight: 700,
        align: 'center',
        maxW: 400,
        stops: [
          [0, '#FFF5E0'],
          [1, '#F4DDB6'],
        ],
        shadow: '#1F0F08',
        shadowX: 2,
        shadowY: 2.4,
      });
      vinyl(ctx, 46, 35, 17, '#221A17', R_MUSTARD, R_CREAM, 'rgba(255,255,255,0.2)');
      star(ctx, 554, 35, 9, mustard, 5, 0.45, 0.2);
      starOutline(ctx, 554, 35, 9, R_BROWN, 1.6, 5, 0.45, 0.2);
    } else {
      // polaroid top corners
      star(ctx, 24, 20, 8, mustard, 5, 0.45, 0.2);
      starOutline(ctx, 24, 20, 8, R_BROWN, 1.5, 5, 0.45, 0.2);
      star(ctx, 576, 20, 8, mustard, 5, 0.45, -0.2);
      starOutline(ctx, 576, 20, 8, R_BROWN, 1.5, 5, 0.45, -0.2);
    }

    if (id === 'strip4') {
      // brown footer band with mustard scalloped trim
      ctx.fillStyle = R_BROWN;
      ctx.fillRect(0, D - 64, 600, 64);
      scallops(ctx, 0, 600, D - 64, 7, mustard, -1);
      setFont(ctx, 18, 700, 'serif');
      ctx.fillStyle = R_CREAM;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(ellipsize(ctx, title, 300), 36, D - 34);
      setFont(ctx, 8.4, 700, 'mono');
      ctx.fillStyle = mustard;
      ctx.textAlign = 'right';
      ctx.fillText(dateShort, 564, D - 34);
      spaced(ctx, 'POSEA STUDIO · RETRO EDISI', 36, D - 17, 7.2, withAlpha(R_CREAM, 0.85), { spacing: 1.5 });
      star(ctx, 526, D - 20, 5.5, mustard, 5, 0.45, 0.2);
      star(ctx, 542, D - 20, 7, mustard, 5, 0.45, 0);
      star(ctx, 558, D - 20, 5.5, mustard, 5, 0.45, -0.2);
    } else {
      // polaroid footer with vinyl + stripes
      vinyl(ctx, 76, ft + 70, 56, '#221A17', R_MUSTARD, R_CREAM, 'rgba(255,255,255,0.2)');
      ctx.fillStyle = R_ORANGE;
      ctx.beginPath();
      ctx.arc(76, ft + 70, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = R_CREAM;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(76, ft + 70, 21, 0, Math.PI * 2);
      ctx.stroke();

      fillTitle(ctx, title, 350, ft + 64, 58, {
        family: 'serif',
        weight: 700,
        align: 'center',
        maxW: 372,
        stops: [
          [0, R_BROWN],
          [1, '#3A1F12'],
        ],
        shadow: withAlpha(R_MUSTARD, 0.9),
        shadowX: 2.2,
        shadowY: 2.8,
      });
      setFont(ctx, 8.2, 600, 'mono');
      ctx.fillStyle = withAlpha(R_BROWN, 0.9);
      ctx.textBaseline = 'alphabetic';
      spaced(ctx, `${dateText.toUpperCase()} · POSEA STUDIO`, 350, ft + 90, 1.6, 'center');
      star(ctx, 310, ft + 114, 9, R_ORANGE, 5, 0.45, 0.2);
      starOutline(ctx, 310, ft + 114, 9, R_BROWN, 1.6, 5, 0.45, 0.2);
      star(ctx, 350, ft + 112, 14, mustard, 5, 0.45, 0);
      starOutline(ctx, 350, ft + 112, 14, R_BROWN, 1.7, 5, 0.45, 0);
      star(ctx, 390, ft + 114, 9, R_ORANGE, 5, 0.45, -0.2);
      starOutline(ctx, 390, ft + 114, 9, R_BROWN, 1.6, 5, 0.45, -0.2);

      // retro stripe trim at the bottom
      ctx.fillStyle = R_ORANGE;
      ctx.fillRect(0, D - 22, 600, 6);
      ctx.fillStyle = mustard;
      ctx.fillRect(0, D - 16, 600, 6);
      ctx.fillStyle = R_BROWN;
      ctx.fillRect(0, D - 10, 600, 10);
    }
  },
  front(a) {
    const { ctx, layout } = a;
    const rr = a.frame.slotRadius;
    layout.slots.forEach((s, i) => {
      const even = i % 2 === 0;
      roundLine(ctx, s.x + 1.4, s.y + 1.4, s.w - 2.8, s.h - 2.8, Math.max(0, rr - 1.4), R_ORANGE, 2.2);
      roundLine(ctx, s.x + 4.6, s.y + 4.6, s.w - 9.2, s.h - 9.2, Math.max(0, rr - 4.6), withAlpha('#FFF8EA', 0.5), 1.1);

      const sx = even ? s.x + s.w - 7 : s.x + 7;
      const sy = even ? s.y + 9 : s.y + s.h - 9;
      star(ctx, sx, sy, 13, R_MUSTARD, 5, 0.45, even ? 0.2 : -0.2);
      starOutline(ctx, sx, sy, 13, R_BROWN, 1.7, 5, 0.45, even ? 0.2 : -0.2);
      sparkle(ctx, even ? s.x + 22 : s.x + s.w - 22, even ? s.y + s.h - 22 : s.y + 22, 8, R_MUSTARD, 0.2);

      // brown roundel number
      const cx = even ? s.x + 20 : s.x + s.w - 20;
      const cy = s.y + s.h - 20;
      ctx.fillStyle = R_BROWN;
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.fill();
      setFont(ctx, 8.6, 700, 'mono');
      ctx.fillStyle = R_CREAM;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`0${i + 1}`, cx, cy + 0.4);
      ctx.textBaseline = 'alphabetic';
    });
  },
};

export const POPART_PACK: FrameDef[] = [scallopOranye, piringanBiru, teriakPop, retroJingga];
