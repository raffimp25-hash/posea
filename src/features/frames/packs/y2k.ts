import type { FrameDef, Rect } from '../types';
import {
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
  withAlpha,
} from '../draw-utils';

/* ================================================================== */
/* Shared helpers                                                      */
/* ================================================================== */

function vGrad(
  ctx: CanvasRenderingContext2D,
  y0: number,
  y1: number,
  stops: [number, string][],
): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

function heartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.46);
  ctx.bezierCurveTo(cx - s * 1.04, cy - s * 0.06, cx - s * 0.64, cy - s * 0.78, cx, cy - s * 0.28);
  ctx.bezierCurveTo(cx + s * 0.64, cy - s * 0.78, cx + s * 1.04, cy - s * 0.06, cx, cy + s * 0.46);
  ctx.closePath();
}

function polyStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  points: number,
  inner: number,
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (Math.PI / points) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * inner;
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function blobPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  phase: number,
): void {
  const n = 6;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (0.86 + 0.15 * Math.sin(i * 2.3 + phase));
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      const pa = ((i - 0.5) / n) * Math.PI * 2;
      const pr = r * 1.1 * (0.86 + 0.12 * Math.cos(i * 1.7 + phase));
      ctx.quadraticCurveTo(cx + Math.cos(pa) * pr, cy + Math.sin(pa) * pr, x, y);
    }
  }
  ctx.closePath();
}

function chromeGrad(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.22, '#CCD4E1');
  g.addColorStop(0.42, '#6C7587');
  g.addColorStop(0.54, '#EFF3F9');
  g.addColorStop(0.72, '#A2ABBC');
  g.addColorStop(0.9, '#F8FAFD');
  g.addColorStop(1, '#7B8496');
  return g;
}

function chromeHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  rot = 0,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  heartPath(ctx, 0, 0, s);
  ctx.fillStyle = chromeGrad(ctx, -s * 0.9, -s, s * 0.9, s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(38,43,54,0.6)';
  ctx.lineWidth = Math.max(1, s * 0.075);
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.78)';
  ctx.lineWidth = Math.max(0.8, s * 0.05);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-s * 0.3, -s * 0.2, s * 0.3, Math.PI * 0.95, Math.PI * 1.55);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.ellipse(-s * 0.46, -s * 0.4, s * 0.13, s * 0.07, -0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function chromeStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  rot = 0,
  points = 4,
  inner = 0.26,
  overlay = false,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  polyStar(ctx, 0, 0, r, points, inner);
  ctx.fillStyle = overlay
    ? vGrad(ctx, -r, r, [
        [0, '#FFFFFF'],
        [0.45, '#E9EEF6'],
        [0.55, '#AEBBCC'],
        [0.8, '#F6F9FC'],
        [1, '#C3CCDA'],
      ])
    : chromeGrad(ctx, -r, -r, r, r);
  ctx.fill();
  ctx.strokeStyle = overlay ? 'rgba(30,35,45,0.5)' : 'rgba(38,43,54,0.5)';
  ctx.lineWidth = overlay ? Math.max(1, r * 0.09) : Math.max(0.8, r * 0.06);
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.08, -r * 0.16, r * 0.08, r * 0.2, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function chromeBlob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  phase: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(phase);
  blobPath(ctx, 0, 0, r, phase);
  ctx.translate(-cx, -cy);
  ctx.fillStyle = chromeGrad(ctx, cx - r, cy - r, cx + r, cy + r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(38,43,54,0.45)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.34, cy - r * 0.38, r * 0.26, r * 0.11, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Glossy gel "bubble" lettering with a dark keyline and a chrome gradient fill. */
function chromeText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  weight: number | string,
  family: 'serif' | 'sans' | 'mono',
  align: CanvasTextAlign = 'center',
  maxW = 0,
  italic = false,
): void {
  ctx.save();
  const s = maxW > 0 ? fitSize(ctx, text, maxW, size, weight, family, italic, 16) : size;
  setFont(ctx, s, weight, family, italic);
  const t = maxW > 0 ? ellipsize(ctx, text, maxW) : text;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#242935';
  ctx.lineWidth = Math.max(4, s * 0.17);
  ctx.strokeText(t, x, y);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1.4, s * 0.055);
  ctx.strokeText(t, x, y);
  ctx.fillStyle = vGrad(ctx, y - s * 0.86, y + s * 0.16, [
    [0, '#F7F9FC'],
    [0.3, '#B5BFD0'],
    [0.5, '#5A6475'],
    [0.58, '#D8DFEA'],
    [0.8, '#FFFFFF'],
    [1, '#8C96A8'],
  ]);
  ctx.fillText(t, x, y);
  ctx.fillStyle = vGrad(ctx, y - s * 0.84, y - s * 0.28, [
    [0, 'rgba(255,255,255,0.94)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  ctx.fillText(t, x, y);
  ctx.restore();
}

/** Soft neon tube lettering: wide halo, crisp coloured tube, hot white core. */
function neonText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  weight: number | string,
  family: 'serif' | 'sans' | 'mono',
  italic: boolean,
  color: string,
  align: CanvasTextAlign,
  maxW = 0,
  glow = 1,
  spacing = 0,
): number {
  const s = maxW > 0 ? fitSize(ctx, text, maxW, size, weight, family, italic, 12) : size;
  setFont(ctx, s, weight, family, italic);
  const t = maxW > 0 ? ellipsize(ctx, text, maxW) : text;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  const halo = () => {
    if (spacing > 0) spacedText(ctx, t, x, y, spacing, align as 'left' | 'center' | 'right');
    else {
      ctx.textAlign = align;
      ctx.fillText(t, x, y);
    }
  };
  ctx.shadowColor = color;
  ctx.shadowBlur = s * 0.5 * glow;
  ctx.fillStyle = color;
  halo();
  ctx.shadowBlur = s * 0.22 * glow;
  halo();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  halo();
  if (spacing === 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.82)';
    ctx.lineWidth = Math.max(0.7, s * 0.032);
    ctx.textAlign = align;
    ctx.strokeText(t, x, y);
  }
  ctx.restore();
  return s;
}

/* ================================================================== */
/* 1. Krom Y2K                                                         */
/* ================================================================== */

const y2kChrome: FrameDef = {
  id: 'y2k-chrome',
  name: 'Krom Y2K',
  category: 'y2k',
  categoryLabel: 'Y2K',
  blurb: 'Kilau krom cair, hati metalik, dan huruf gelembung mengilap khas milenium.',
  layouts: ['strip4', 'grid4', 'polaroid1'],
  primaryLayout: 'strip4',
  palettes: ['putih', 'rose', 'graphite'],
  slotRadius: 10,
  sampleTitle: 'Krom Y2K',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort } = a;
    const id = layout.id;
    const top = layout.slots[0].y;
    const ft = footerTop(layout);
    const g = ctx.createLinearGradient(0, 0, 600, D);
    g.addColorStop(0, '#FCFDFE');
    g.addColorStop(0.35, mix('#EEF1F6', p.accent, 0.16));
    g.addColorStop(0.7, '#D2D8E3');
    g.addColorStop(1, '#E9EDF4');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 600, D);

    // faint diagonal sheen bands
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const x = 130 + i * 190;
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 44, 0);
      ctx.lineTo(x - 150, D);
      ctx.lineTo(x - 194, D);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // liquid chrome blobs peeking out of the margins
    const spots: [number, number, number, number][] =
      id === 'polaroid1'
        ? [
            [18, 300, 26, 0.4],
            [584, 470, 22, 1.6],
            [12, 690, 24, 2.2],
            [588, 708, 22, 0.9],
          ]
        : [
            [14, top + 96, 27, 0.3],
            [586, top + 250, 23, 1.4],
            [14, ft - 240, 25, 2.1],
            [586, ft - 90, 27, 0.8],
          ];
    for (const [x, y, r, ph] of spots) chromeBlob(ctx, x, y, r, ph);

    if (id === 'strip4') {
      chromeStar(ctx, 44, 36, 21, 0.1);
      chromeStar(ctx, 556, 36, 21, -0.15);
      chromeHeart(ctx, 20, 58, 11, -0.3);
      chromeHeart(ctx, 580, 58, 11, 0.3);
      chromeText(ctx, title.toUpperCase(), 300, 52, 46, 800, 'sans', 'center', 420, true);
      setFont(ctx, 7.2, 600, 'mono');
      ctx.fillStyle = 'rgba(36,41,53,0.72)';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, 'Y2K EDITION · POSEA STUDIO', 300, 66, 2, 'center');
    } else if (id === 'grid4') {
      chromeStar(ctx, 32, 21, 10.5, 0.15);
      chromeText(ctx, title.toUpperCase(), 30, 78, 58, 800, 'sans', 'left', 396, true);
      setFont(ctx, 7.6, 600, 'mono');
      ctx.fillStyle = 'rgba(36,41,53,0.82)';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, 'SERI KROM · 001', 572, 34, 1.6, 'right');
      spacedText(ctx, dateShort, 572, 48, 1.2, 'right');
      chromeHeart(ctx, 514, 82, 15, -0.22);
      chromeStar(ctx, 556, 80, 18, 0.2, 4, 0.26);
      const rl = ctx.createLinearGradient(30, 0, 570, 0);
      rl.addColorStop(0, 'rgba(36,41,53,0)');
      rl.addColorStop(0.18, 'rgba(36,41,53,0.55)');
      rl.addColorStop(0.82, 'rgba(36,41,53,0.55)');
      rl.addColorStop(1, 'rgba(36,41,53,0)');
      ctx.fillStyle = rl;
      ctx.fillRect(30, 103, 540, 1.6);
    } else {
      setFont(ctx, 7.4, 600, 'mono');
      ctx.fillStyle = 'rgba(36,41,53,0.82)';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, 'POSEA · Y2K EDITION', 300, 25, 2.4, 'center');
      chromeStar(ctx, 212, 22, 7, 0);
      chromeStar(ctx, 388, 22, 7, 0);
    }
  },
  front(a) {
    const { ctx, layout, title, dateText } = a;
    const id = layout.id;
    const ft = footerTop(layout);
    const rr = a.frame.slotRadius;

    layout.slots.forEach((s, i) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(36,41,53,0.62)';
      ctx.lineWidth = 2.6;
      roundRectPath(ctx, s.x - 1.2, s.y - 1.2, s.w + 2.4, s.h + 2.4, rr + 1.2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.86)';
      ctx.lineWidth = 1.2;
      roundRectPath(ctx, s.x + 1.4, s.y + 1.4, s.w - 2.8, s.h - 2.8, Math.max(0, rr - 1.4));
      ctx.stroke();
      ctx.restore();
      if (id !== 'polaroid1') {
        const cx = s.x + 15;
        const cy = s.y + s.h - 15;
        const g = vGrad(ctx, cy - 9, cy + 9, [
          [0, '#FFFFFF'],
          [0.5, '#C2CAD8'],
          [1, '#8791A3'],
        ]);
        roundRectPath(ctx, cx, cy - 9, 34, 18, 9);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(36,41,53,0.55)';
        ctx.lineWidth = 1;
        ctx.stroke();
        setFont(ctx, 8, 700, 'mono');
        ctx.fillStyle = '#242935';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`0${i + 1}`, cx + 17, cy + 0.6);
      }
    });

    const s0 = layout.slots[0];
    const last = layout.slots[layout.slots.length - 1];
    chromeStar(ctx, s0.x + s0.w - 2, s0.y + 3, 18, 0.2, 4, 0.25, true);
    if (id === 'polaroid1') {
      chromeHeart(ctx, last.x + last.w - 2, last.y + last.h - 2, 28, 0.2);
      chromeStar(ctx, last.x + 2, last.y + 4, 15, -0.1, 4, 0.25, true);
      chromeStar(ctx, 56, ft + 56, 17, 0.1);
      chromeHeart(ctx, 538, ft + 54, 18, 0.3);
      chromeText(ctx, title, 300, ft + 76, 56, 800, 'sans', 'center', 392, true);
      ctx.fillStyle = vGrad(ctx, ft + 88, ft + 94, [
        [0, 'rgba(36,41,53,0.55)'],
        [0.5, 'rgba(255,255,255,0.9)'],
        [1, 'rgba(36,41,53,0.45)'],
      ]);
      ctx.fillRect(70, ft + 89, 460, 1.8);
      setFont(ctx, 8.4, 600, 'mono');
      ctx.fillStyle = 'rgba(36,41,53,0.85)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, `${dateText.toUpperCase()} · POSEA STUDIO`, 300, ft + 110, 1.5, 'center');
      chromeHeart(ctx, 266, ft + 140, 9, -0.2);
      chromeHeart(ctx, 300, ft + 138, 13, 0);
      chromeHeart(ctx, 334, ft + 140, 9, 0.2);
      chromeStar(ctx, 364, ft + 136, 8, 0.2);
      chromeStar(ctx, 236, ft + 136, 8, 0);
      return;
    }

    ctx.fillStyle = vGrad(ctx, ft + 11, ft + 14, [
      [0, 'rgba(36,41,53,0.55)'],
      [0.5, 'rgba(255,255,255,0.9)'],
      [1, 'rgba(36,41,53,0.45)'],
    ]);
    ctx.fillRect(30, ft + 14, 540, 1.8);
    setFont(ctx, 9, 600, 'mono');
    ctx.fillStyle = 'rgba(36,41,53,0.9)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(ellipsize(ctx, `GLAM · ${title.toUpperCase()}`, 300), 30, ft + 44);
    setFont(ctx, 7.6, 500, 'mono');
    ctx.fillStyle = 'rgba(36,41,53,0.68)';
    ctx.fillText(ellipsize(ctx, `${dateText.toUpperCase()} · POSEA STUDIO`, 320), 30, ft + 61);
    const hy = ft + 50;
    chromeHeart(ctx, 474, hy, 11, -0.25);
    chromeHeart(ctx, 504, hy - 2, 16, 0.05);
    chromeHeart(ctx, 536, hy + 1, 11, 0.3);
    chromeStar(ctx, 560, hy - 14, 10, 0.15);
  },
};

/* ================================================================== */
/* 2. CD Senja                                                         */
/* ================================================================== */

const CD_TRACKS: [string, string, string][] = [
  ['01', 'Senja', '3:42'],
  ['02', 'Pulang', '4:05'],
  ['03', 'Lampu Kuning', '2:58'],
  ['04', 'Radio Sore', '3:21'],
  ['05', 'Hujan di Kaca', '4:16'],
  ['06', 'Sampai Jumpa', '3:50'],
];

function drawDisc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  holeFill: string,
  shadow = true,
): void {
  ctx.save();
  if (shadow) {
    ctx.shadowColor = 'rgba(40,20,50,0.34)';
    ctx.shadowBlur = r * 0.36;
    ctx.shadowOffsetY = r * 0.12;
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#D8D3DD';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const hues = ['#FFD0C0', '#FFE4A6', '#CFEFD8', '#BEE2FF', '#D4C7FF', '#F6C2EC'];
  const sectors = 24;
  for (let i = 0; i < sectors; i++) {
    const a0 = (i / sectors) * Math.PI * 2 + 0.2;
    const a1 = ((i + 0.86) / sectors) * Math.PI * 2 + 0.2;
    ctx.fillStyle = hues[i % hues.length];
    ctx.globalAlpha = 0.62 + 0.28 * Math.sin(i * 1.7);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, a0, a1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const base of [-2.35, 0.78]) {
    const wg = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    wg.addColorStop(0, 'rgba(255,255,255,0)');
    wg.addColorStop(0.5, 'rgba(255,255,255,0.74)');
    wg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, base - 0.26, base + 0.26);
    ctx.closePath();
    ctx.fill();
  }
  const rg = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.25, r * 0.08, cx, cy, r);
  rg.addColorStop(0, 'rgba(255,255,255,0.6)');
  rg.addColorStop(0.55, 'rgba(255,255,255,0.06)');
  rg.addColorStop(0.86, 'rgba(60,45,70,0.16)');
  rg.addColorStop(1, 'rgba(40,30,50,0.36)');
  ctx.fillStyle = rg;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();

  for (const k of [0.94, 0.86, 0.7, 0.62]) {
    ctx.strokeStyle = 'rgba(60,45,70,0.14)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(cx, cy, r * k, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.78)';
  ctx.lineWidth = Math.max(1, r * 0.035);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.985, Math.PI * 0.95, Math.PI * 1.75);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.36, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,45,70,0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.15, 0, Math.PI * 2);
  ctx.fillStyle = holeFill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,45,70,0.42)';
  ctx.lineWidth = Math.max(1, r * 0.03);
  ctx.stroke();
  ctx.restore();
}

function trackRow(
  ctx: CanvasRenderingContext2D,
  no: string,
  name: string,
  dur: string,
  x: number,
  y: number,
  w: number,
  ink: string,
  sub: string,
  accent: string,
  size: number,
): void {
  ctx.save();
  setFont(ctx, size * 0.6, 600, 'mono');
  ctx.fillStyle = accent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(no, x, y - 1);
  setFont(ctx, size, 500, 'serif', true);
  const nm = ellipsize(ctx, name, w - size * 4.8);
  ctx.fillStyle = ink;
  ctx.fillText(nm, x + size * 1.55, y);
  const sx = x + size * 1.55 + ctx.measureText(nm).width + size * 0.5;
  const ex = x + w - size * 2.3;
  if (ex > sx + 6) {
    ctx.strokeStyle = withAlpha(sub, 0.62);
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    ctx.setLineDash([0.4, size * 0.3]);
    ctx.beginPath();
    ctx.moveTo(sx, y - size * 0.22);
    ctx.lineTo(ex, y - size * 0.22);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  setFont(ctx, size * 0.55, 500, 'mono');
  ctx.fillStyle = sub;
  ctx.textAlign = 'right';
  ctx.fillText(dur, x + w, y - 1);
  ctx.restore();
}

function cdPalette(p: { id: string; bg: string; ink: string; sub: string }, accent: string) {
  const dark = p.id === 'graphite';
  return {
    dark,
    ink: dark ? '#F5EEE9' : mix(p.ink, '#3A2433', 0.25),
    sub: dark ? '#C9BAD6' : mix(p.sub, '#7A4B63', 0.3),
    top: dark ? '#261C32' : mix(p.bg, '#FFE6CF', 0.6),
    bot: dark ? '#14111E' : mix(p.bg, '#E6C4E3', 0.54),
    accent: dark ? '#FFB48F' : mix(accent, '#E0603F', 0.72),
    hole: dark ? '#241B2F' : mix(p.bg, '#F6DCD2', 0.62),
  };
}

const cdSenja: FrameDef = {
  id: 'cd-senja',
  name: 'CD Senja',
  category: 'y2k',
  categoryLabel: 'Y2K',
  blurb: 'Pelangi disc bergradasi senja dengan daftar lagu tulisan tangan dan cap BURNED 2004.',
  layouts: ['magazine3', 'grid4'],
  primaryLayout: 'magazine3',
  palettes: ['champagne', 'rose', 'putih', 'graphite'],
  slotRadius: 8,
  sampleTitle: 'CD Senja',
  back(a) {
    const { ctx, D, layout, palette: p, title } = a;
    const c = cdPalette(p, p.accent);
    const id = layout.id;
    const ft = footerTop(layout);
    const rand = seeded(`cd-senja-${title}`);

    ctx.fillStyle = vGrad(ctx, 0, D, [
      [0, c.top],
      [0.55, mix(c.top, c.bot, 0.55)],
      [1, c.bot],
    ]);
    ctx.fillRect(0, 0, 600, D);
    // paper grain + soft sunset glow
    const gl = ctx.createRadialGradient(110, 40, 10, 110, 40, 280);
    gl.addColorStop(0, c.dark ? 'rgba(255,150,110,0.16)' : 'rgba(255,190,130,0.4)');
    gl.addColorStop(1, 'rgba(255,190,130,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(0, 0, 600, D);
    paperDots(ctx, D, rand, withAlpha(c.ink, 0.07));

    if (id === 'magazine3') {
      drawDisc(ctx, 530, 62, 56, c.hole);
      setFont(ctx, 8.2, 600, 'mono');
      ctx.fillStyle = c.accent;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, 'MIXTAPE SENJA · VOL. 04', 26, 30, 1.6, 'left');
      fitText(ctx, title, 26, 82, 414, 46, 600, 'serif', { italic: true, color: c.ink, min: 20 });
      setFont(ctx, 15, 500, 'serif', true);
      ctx.fillStyle = c.sub;
      ctx.textAlign = 'left';
      ctx.fillText(ellipsize(ctx, 'teman pulang sebelum gelap', 300), 27, 106);
      dashedLine(ctx, 26, 574, 120, withAlpha(c.ink, 0.38), 1, [4, 5]);
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.arc(28, 120, 2.6, 0, Math.PI * 2);
      ctx.fill();

      // footer block
      ctx.fillStyle = c.accent;
      ctx.fillRect(26, ft + 14, 26, 2.4);
      ctx.fillStyle = withAlpha(c.ink, 0.35);
      ctx.fillRect(58, ft + 15, 516, 1);
      setFont(ctx, 7.8, 600, 'mono');
      ctx.fillStyle = c.accent;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, 'DAFTAR LAGU — SISI A', 26, ft + 34, 1.4, 'left');
      ctx.fillStyle = c.sub;
      spacedText(ctx, 'BURNED 2004 · POSEA STUDIO', 574, ft + 34, 1.4, 'right');
      for (let i = 0; i < 3; i++) {
        const y = ft + 60 + i * 23;
        const a1 = CD_TRACKS[i];
        const a2 = CD_TRACKS[i + 3];
        trackRow(ctx, a1[0], a1[1], a1[2], 26, y, 262, c.ink, c.sub, c.accent, 14.5);
        trackRow(ctx, a2[0], a2[1], a2[2], 312, y, 262, c.ink, c.sub, c.accent, 14.5);
      }
    } else {
      drawDisc(ctx, 536, 56, 46, c.hole);
      setFont(ctx, 8, 600, 'mono');
      ctx.fillStyle = c.accent;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, 'MIXTAPE SENJA · VOL. 04', 24, 25, 1.5, 'left');
      fitText(ctx, title, 24, 72, 414, 46, 600, 'serif', { italic: true, color: c.ink, min: 20 });
      setFont(ctx, 14, 500, 'serif', true);
      ctx.fillStyle = c.sub;
      ctx.textAlign = 'left';
      ctx.fillText(ellipsize(ctx, 'teman pulang sebelum gelap', 290), 25, 94);
      dashedLine(ctx, 24, 480, 105, withAlpha(c.ink, 0.34), 1, [4, 5]);

      // footer block
      ctx.fillStyle = c.accent;
      ctx.fillRect(26, ft + 12, 24, 2.2);
      ctx.fillStyle = withAlpha(c.ink, 0.35);
      ctx.fillRect(56, ft + 13, 490, 1);
      for (let i = 0; i < 3; i++) {
        const y = ft + 40 + i * 19;
        const a1 = CD_TRACKS[i];
        const a2 = CD_TRACKS[i + 3];
        trackRow(ctx, a1[0], a1[1], a1[2], 26, y, 244, c.ink, c.sub, c.accent, 13);
        trackRow(ctx, a2[0], a2[1], a2[2], 288, y, 238, c.ink, c.sub, c.accent, 13);
      }
      ctx.save();
      ctx.translate(556, ft + 46);
      ctx.rotate(-Math.PI / 2);
      setFont(ctx, 7.6, 600, 'mono');
      ctx.fillStyle = c.accent;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      spacedText(ctx, 'BURNED 2004', 0, 0, 1.8, 'center');
      ctx.restore();
    }
  },
  front(a) {
    const { ctx, layout, palette: p } = a;
    const c = cdPalette(p, p.accent);
    layout.slots.forEach((s) => {
      ctx.save();
      ctx.strokeStyle = withAlpha(c.ink, 0.36);
      ctx.lineWidth = 1.2;
      roundRectPath(ctx, s.x, s.y, s.w, s.h, a.frame.slotRadius);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      roundRectPath(ctx, s.x + 2.4, s.y + 2.4, s.w - 4.8, s.h - 4.8, Math.max(0, a.frame.slotRadius - 2));
      ctx.stroke();
      ctx.restore();
    });
    const s0 = layout.slots[0];
    drawDisc(ctx, s0.x + s0.w - 4, s0.y + 5, 19, c.hole);
    if (layout.id === 'magazine3') {
      const labels = ['02', '03'];
      [layout.slots[1], layout.slots[2]].forEach((s, i) => {
        const label = labels[i] ?? '04';
        ctx.save();
        ctx.translate(s.x + s.w - 12, s.y + s.h - 12);
        ctx.rotate(-Math.PI / 2);
        setFont(ctx, 7.4, 600, 'mono');
        ctx.fillStyle = 'rgba(255,255,255,0.86)';
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 4;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`TRACK ${label}`, 0, 0);
        ctx.restore();
      });
    }
  },
};

function paperDots(ctx: CanvasRenderingContext2D, D: number, rand: () => number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < 90; i++) {
    const x = rand() * 600;
    const y = rand() * D;
    const r = 0.6 + rand() * 1.1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ================================================================== */
/* 3. Kupu Malam                                                       */
/* ================================================================== */

function drawButterfly(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  rot: number,
  color: string,
  glow = 1,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.shadowColor = color;
  ctx.shadowBlur = s * 0.9 * glow;
  ctx.fillStyle = color;
  for (const side of [-1, 1]) {
    // upper wing
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.08);
    ctx.bezierCurveTo(side * s * 0.42, -s * 0.98, side * s * 1.18, -s * 0.86, side * s * 1.0, -s * 0.28);
    ctx.bezierCurveTo(side * s * 0.94, -s * 0.04, side * s * 0.5, s * 0.06, 0, s * 0.05);
    ctx.closePath();
    ctx.fill();
    // lower wing
    ctx.beginPath();
    ctx.moveTo(0, s * 0.05);
    ctx.bezierCurveTo(side * s * 0.5, 0, side * s * 0.88, s * 0.22, side * s * 0.7, s * 0.56);
    ctx.bezierCurveTo(side * s * 0.56, s * 0.86, side * s * 0.2, s * 0.72, 0, s * 0.32);
    ctx.closePath();
    ctx.fill();
  }
  // wing cut-outs so the silhouette reads as neon glass, not a blob
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(15,11,28,0.62)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * s * 0.66, -s * 0.5, s * 0.2, s * 0.1, side * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(side * s * 0.46, s * 0.4, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  // body + antennae
  ctx.fillStyle = color;
  ctx.shadowBlur = s * 0.3 * glow;
  ctx.beginPath();
  ctx.ellipse(0, s * 0.08, s * 0.065, s * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.8, s * 0.05);
  ctx.lineCap = 'round';
  ctx.shadowBlur = s * 0.2 * glow;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.26);
    ctx.quadraticCurveTo(side * s * 0.18, -s * 0.54, side * s * 0.36, -s * 0.56);
    ctx.stroke();
  }
  ctx.restore();
}

function gothicTitle(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  align: CanvasTextAlign,
  maxW: number,
  pink: string,
  blue: string,
): void {
  ctx.save();
  const s = maxW > 0 ? fitSize(ctx, text, maxW, size, 700, 'serif', true, 18) : size;
  setFont(ctx, s, 700, 'serif', true);
  const t = maxW > 0 ? ellipsize(ctx, text, maxW) : text;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.shadowColor = pink;
  ctx.shadowBlur = s * 0.42;
  ctx.fillStyle = pink;
  ctx.fillText(t, x + s * 0.03, y + s * 0.03);
  ctx.shadowColor = blue;
  ctx.shadowBlur = s * 0.24;
  ctx.fillStyle = blue;
  ctx.fillText(t, x - s * 0.025, y - s * 0.025);
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = vGrad(ctx, y - s, y + s * 0.16, [
    [0, '#FFFFFF'],
    [0.55, '#F7EBFF'],
    [1, '#FFC6EE'],
  ]);
  ctx.fillText(t, x, y);
  ctx.restore();
}

function kupuGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number,
): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, withAlpha(color, alpha));
  g.addColorStop(1, withAlpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

interface NightHue {
  pink: string;
  blue: string;
  violet: string;
}

function nightHue(id: string): NightHue {
  if (id === 'rose') return { pink: '#FF5C9E', blue: '#5FB8FF', violet: '#B07BFF' };
  if (id === 'champagne') return { pink: '#FF7AAE', blue: '#7CD3FF', violet: '#C29BFF' };
  return { pink: '#FF4FD8', blue: '#4FD1FF', violet: '#9B7BFF' };
}

function nightStars(ctx: CanvasRenderingContext2D, D: number, seed: string, violet: string): void {
  const rand = seeded(seed);
  ctx.save();
  for (let i = 0; i < 54; i++) {
    const x = rand() * 600;
    const y = rand() * D;
    const r = 0.5 + rand() * 1.2;
    ctx.fillStyle = withAlpha(i % 5 === 0 ? violet : '#EADFFF', 0.2 + rand() * 0.55);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // small four-point glints
  const glints: [number, number, number][] = [
    [86, 30, 6],
    [512, 148, 5],
    [22, 330, 5],
    [580, 560, 6],
    [18, 760, 5],
    [584, 1010, 5],
    [304, 90, 4],
  ];
  for (const [x, y, r] of glints) {
    if (y > D - 20) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    polyStar(ctx, x, y, r, 4, 0.22);
    ctx.fill();
  }
  ctx.restore();
}

const kupuMalam: FrameDef = {
  id: 'kupu-malam',
  name: 'Kupu Malam',
  category: 'y2k',
  categoryLabel: 'Y2K',
  blurb: 'Kertas malam plum dengan kupu neon biru-pink dan judul serif gotik ala majalah edisi malam.',
  layouts: ['strip3', 'polaroid1', 'strip4'],
  primaryLayout: 'strip3',
  palettes: ['graphite', 'rose', 'champagne'],
  slotRadius: 6,
  sampleTitle: 'Kupu Malam',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort } = a;
    const id = layout.id;
    const h = nightHue(p.id);

    ctx.fillStyle = vGrad(ctx, 0, D, [
      [0, '#1A1230'],
      [0.42, '#110D1E'],
      [0.8, '#170F28'],
      [1, '#211333'],
    ]);
    ctx.fillRect(0, 0, 600, D);
    kupuGlow(ctx, 566, 30, 250, h.pink, 0.3);
    kupuGlow(ctx, 24, D - 30, 260, h.blue, 0.24);
    kupuGlow(ctx, 30, 250, 190, h.violet, 0.16);
    kupuGlow(ctx, 580, D * 0.58, 220, h.violet, 0.14);
    nightStars(ctx, D, `kupu-${title}`, h.violet);

    if (id === 'polaroid1') {
      setFont(ctx, 7.2, 600, 'mono');
      ctx.fillStyle = withAlpha('#D9C8F2', 0.86);
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, 'EDISI MALAM', 24, 23, 1.6, 'left');
      spacedText(ctx, dateShort, 576, 23, 1.2, 'right');
      drawButterfly(ctx, 300, 19, 9, 0, h.pink, 0.8);
    } else {
      drawButterfly(ctx, 36, 47, 12, -0.34, h.pink, 0.9);
      drawButterfly(ctx, 564, 47, 12, 0.34, h.blue, 0.9);
      setFont(ctx, 7, 600, 'mono');
      ctx.fillStyle = withAlpha('#D9C8F2', 0.84);
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, 'EDISI MALAM', 24, 23, 1.5, 'left');
      spacedText(ctx, dateShort, 576, 23, 1.2, 'right');
      gothicTitle(ctx, title, 300, 52, 44, 'center', 372, h.pink, h.blue);
      fillRect(ctx, 150, 63, 300, 1, withAlpha(h.blue, 0.3));

      // side-margin butterflies + footer cluster
      const midYs = layout.slots.map((s) => s.y + s.h / 2);
      midYs.forEach((y, i) => {
        drawButterfly(ctx, 16, y, 10, -0.3 + i * 0.2, i % 2 === 0 ? h.pink : h.blue, 0.75);
        drawButterfly(ctx, 584, y, 10, 0.3 - i * 0.2, i % 2 === 0 ? h.blue : h.violet, 0.75);
      });
    }
  },
  front(a) {
    const { ctx, layout, palette: p, title, dateText } = a;
    const id = layout.id;
    const h = nightHue(p.id);
    const ft = footerTop(layout);

    layout.slots.forEach((s, i) => {
      const col = i % 2 === 0 ? h.pink : h.blue;
      const col2 = i % 2 === 0 ? h.blue : h.pink;
      ctx.save();
      ctx.strokeStyle = withAlpha('#D5C2F2', 0.24);
      ctx.lineWidth = 1.1;
      roundRectPath(ctx, s.x, s.y, s.w, s.h, a.frame.slotRadius);
      ctx.stroke();
      ctx.shadowColor = col;
      ctx.shadowBlur = 9;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      const L = 18;
      const r = a.frame.slotRadius + 2;
      ctx.beginPath();
      ctx.moveTo(s.x - 1, s.y + L);
      ctx.lineTo(s.x - 1, s.y + r);
      ctx.arcTo(s.x - 1, s.y - 1, s.x + r, s.y - 1, r);
      ctx.lineTo(s.x + r + L, s.y - 1);
      ctx.moveTo(s.x + s.w + 1 - r - L, s.y + s.h + 1);
      ctx.lineTo(s.x + s.w + 1 - r, s.y + s.h + 1);
      ctx.arcTo(s.x + s.w + 1, s.y + s.h + 1, s.x + s.w + 1, s.y + s.h + 1 - r, r);
      ctx.lineTo(s.x + s.w + 1, s.y + s.h + 1 - r - L);
      ctx.stroke();
      ctx.shadowColor = col2;
      ctx.strokeStyle = col2;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(s.x + s.w + 1 - r - L, s.y - 1);
      ctx.lineTo(s.x + s.w + 1 - r, s.y - 1);
      ctx.arcTo(s.x + s.w + 1, s.y - 1, s.x + s.w + 1, s.y + r - 1, r);
      ctx.lineTo(s.x + s.w + 1, s.y + r + L - 2);
      ctx.moveTo(s.x + 1 + r, s.y + s.h + 1);
      ctx.lineTo(s.x + 1 + r - L + 2, s.y + s.h + 1);
      ctx.moveTo(s.x - 1, s.y + s.h + 1 - r - L + 2);
      ctx.lineTo(s.x - 1, s.y + s.h + 1 - r);
      ctx.arcTo(s.x - 1, s.y + s.h + 1, s.x + r - 1, s.y + s.h + 1, r);
      ctx.stroke();
      ctx.restore();
    });

    const s0 = layout.slots[0];
    if (id === 'polaroid1') {
      drawButterfly(ctx, s0.x + s0.w - 8, s0.y + s0.h - 10, 30, 0.22, h.pink, 1.1);
      drawButterfly(ctx, s0.x + 14, s0.y + 14, 13, -0.32, h.blue, 0.9);
      // footer title block
      drawButterfly(ctx, 62, ft + 58, 30, -0.32, h.pink, 1);
      drawButterfly(ctx, 538, ft + 58, 30, 0.32, h.blue, 1);
      gothicTitle(ctx, title, 300, ft + 74, 54, 'center', 396, h.pink, h.blue);
      const rg = ctx.createLinearGradient(70, 0, 530, 0);
      rg.addColorStop(0, withAlpha(h.pink, 0));
      rg.addColorStop(0.25, h.pink);
      rg.addColorStop(0.75, h.blue);
      rg.addColorStop(1, withAlpha(h.blue, 0));
      ctx.save();
      ctx.shadowColor = h.pink;
      ctx.shadowBlur = 10;
      ctx.fillStyle = rg;
      ctx.fillRect(70, ft + 90, 460, 1.8);
      ctx.restore();
      setFont(ctx, 7.6, 600, 'mono');
      ctx.fillStyle = withAlpha('#E4D6FA', 0.88);
      ctx.textBaseline = 'alphabetic';
      spacedText(ctx, 'EDISI MALAM · POSEA STUDIO', 300, ft + 112, 2, 'center');
      ctx.fillStyle = withAlpha('#E4D6FA', 0.66);
      spacedText(ctx, dateText.toUpperCase(), 300, ft + 130, 1.4, 'center');
      for (const [x, r, c] of [
        [270, 6, h.pink],
        [300, 9, '#FFFFFF'],
        [330, 6, h.blue],
      ] as [number, number, string][]) {
        ctx.save();
        ctx.shadowColor = c;
        ctx.shadowBlur = 8;
        ctx.fillStyle = c;
        polyStar(ctx, x, ft + 150, r, 4, 0.22);
        ctx.fill();
        ctx.restore();
      }
      return;
    }

    drawButterfly(ctx, s0.x + s0.w - 4, s0.y + 4, 18, 0.24, h.pink, 1.05);
    drawButterfly(ctx, s0.x + 4, s0.y + s0.h - 4, 12, -0.2, h.blue, 0.9);

    // neon footer rule + cluster
    const rg = ctx.createLinearGradient(24, 0, 576, 0);
    rg.addColorStop(0, h.pink);
    rg.addColorStop(0.5, h.violet);
    rg.addColorStop(1, h.blue);
    ctx.save();
    ctx.shadowColor = h.pink;
    ctx.shadowBlur = 10;
    ctx.fillStyle = rg;
    ctx.fillRect(24, ft + 13, 552, 1.8);
    ctx.restore();
    drawButterfly(ctx, 496, ft + 48, 19, -0.2, h.pink, 1);
    drawButterfly(ctx, 536, ft + 44, 12, 0.3, h.blue, 0.95);
    drawButterfly(ctx, 562, ft + 60, 8, -0.4, h.violet, 0.9);
    setFont(ctx, 7.6, 600, 'mono');
    ctx.fillStyle = withAlpha('#F2D9F6', 0.95);
    ctx.textBaseline = 'alphabetic';
    spacedText(ctx, `KUPU MALAM · ${ellipsize(ctx, title.toUpperCase(), 240)}`, 24, ft + 40, 1.4, 'left');
    setFont(ctx, 7.2, 500, 'mono');
    ctx.fillStyle = withAlpha('#D6C6EE', 0.72);
    ctx.fillText(ellipsize(ctx, `${dateText.toUpperCase()} · POSEA STUDIO`, 360), 24, ft + 57);
    ctx.fillStyle = withAlpha(h.blue, 0.85);
    ctx.fillRect(24, ft + 67, 34, 1.4);
  },
};

/* ================================================================== */
/* 4. Piksel 8-bit                                                     */
/* ================================================================== */

const PIX_HEART = [
  '011000110',
  '122101221',
  '121111111',
  '111111111',
  '011111110',
  '001111100',
  '000111000',
  '000010000',
];
const PIX_STAR = [
  '000010000',
  '000020000',
  '000121000',
  '111111111',
  '011121110',
  '001111100',
  '001101100',
  '011000110',
];
const PIX_LIFE = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];

const ARC = {
  ink: '#F6F2E7',
  cyan: '#4DE8F4',
  pink: '#FF5CA8',
  yellow: '#FFD84D',
  dim: 'rgba(246,242,231,0.64)',
};

function drawPixelArt(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  x: number,
  y: number,
  px: number,
  color: string,
  hl?: string,
  shadow?: { dx: number; dy: number; color: string },
): void {
  if (shadow) {
    ctx.fillStyle = shadow.color;
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        if (rows[r][c] !== '0') ctx.fillRect(x + c * px + shadow.dx, y + r * px + shadow.dy, px + 0.4, px + 0.4);
      }
    }
  }
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < rows[r].length; c++) {
      const ch = rows[r][c];
      if (ch === '0') continue;
      ctx.fillStyle = ch === '2' && hl ? hl : color;
      ctx.fillRect(x + c * px, y + r * px, px + 0.4, px + 0.4);
    }
  }
}

const piksel8bit: FrameDef = {
  id: 'piksel-8bit',
  name: 'Piksel 8-bit',
  category: 'y2k',
  categoryLabel: 'Y2K',
  blurb: 'Layar arcade dengan hati piksel, bingkai bertingkat, dan mode PLAYER 1.',
  layouts: ['grid4', 'grid6'],
  primaryLayout: 'grid4',
  palettes: ['graphite', 'putih', 'sage', 'champagne'],
  slotRadius: 2,
  sampleTitle: 'Piksel 8-bit',
  back(a) {
    const { ctx, D, palette: p, title } = a;
    const ft = footerTop(a.layout);
    const top = mix('#1B1D48', p.bg, p.id === 'graphite' ? 0.04 : 0.1);
    const bot = mix('#0A0B1E', p.bg, p.id === 'graphite' ? 0.02 : 0.06);
    ctx.fillStyle = vGrad(ctx, 0, D, [
      [0, top],
      [0.6, mix(top, bot, 0.6)],
      [1, bot],
    ]);
    ctx.fillRect(0, 0, 600, D);

    // pixel graph paper + CRT scanlines
    ctx.save();
    ctx.fillStyle = withAlpha(p.bg, 0.045);
    for (let x = 12; x < 600; x += 24) ctx.fillRect(x, 0, 1, D);
    for (let y = 12; y < D; y += 24) ctx.fillRect(0, y, 600, 1);
    ctx.fillStyle = withAlpha(p.bg, 0.035);
    for (let y = 0; y < D; y += 6) ctx.fillRect(0, y, 600, 2);
    ctx.restore();

    // top status bar
    fillRect(ctx, 0, 0, 600, 30, '#06071A');
    const bar = ctx.createLinearGradient(0, 0, 600, 0);
    bar.addColorStop(0, ARC.pink);
    bar.addColorStop(0.5, ARC.yellow);
    bar.addColorStop(1, ARC.cyan);
    ctx.fillStyle = bar;
    ctx.fillRect(0, 30, 600, 2);
    setFont(ctx, 9.4, 700, 'mono');
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillStyle = ARC.yellow;
    ctx.fillText('PLAYER 1', 22, 20);
    ctx.textAlign = 'center';
    ctx.fillStyle = ARC.pink;
    ctx.fillText('PRESS START', 300, 20);
    ctx.textAlign = 'right';
    ctx.fillStyle = ARC.cyan;
    ctx.fillText('HIGH SCORE 042700', 578, 20);
    // marquee chevrons
    drawPixelArt(ctx, ['0100', '1110', '0100'], 420, 12, 1.6, ARC.yellow);

    // header: big pixel heart + title + stage marker
    drawPixelArt(ctx, PIX_HEART, 24, 45, 4.2, ARC.pink, '#FFD3E8', { dx: 3.4, dy: 3.4, color: '#7C1F58' });
    setFont(ctx, 10, 700, 'mono');
    ctx.fillStyle = ARC.yellow;
    ctx.textAlign = 'left';
    ctx.fillText('×03', 68, 91);

    const t = title.toUpperCase();
    const s = fitSize(ctx, t, 300, 38, 700, 'mono', false, 16);
    setFont(ctx, s, 700, 'mono');
    const tt = ellipsize(ctx, t, 300);
    ctx.textAlign = 'left';
    ctx.lineJoin = 'round';
    ctx.fillStyle = ARC.pink;
    ctx.fillText(tt, 120, 75);
    ctx.fillStyle = '#06071A';
    ctx.fillText(tt, 116, 72);
    ctx.strokeStyle = '#06071A';
    ctx.lineWidth = 4;
    ctx.strokeText(tt, 116, 72);
    ctx.fillStyle = vGrad(ctx, 72 - s * 0.86, 72, [
      [0, '#FFFBDD'],
      [1, '#FFCB36'],
    ]);
    ctx.fillText(tt, 116, 72);

    setFont(ctx, 8, 600, 'mono');
    ctx.fillStyle = ARC.dim;
    ctx.fillText(ellipsize(ctx, 'MODE: ARCADE · 1 CREDIT', 290), 117, 95);

    drawPixelArt(ctx, PIX_STAR, 520, 36, 3, ARC.yellow, '#FFFFFF', { dx: 2.4, dy: 2.4, color: '#0A0B1E' });
    setFont(ctx, 8.4, 700, 'mono');
    ctx.fillStyle = ARC.cyan;
    ctx.textAlign = 'right';
    ctx.fillText('STAGE 02', 578, 94);
    setFont(ctx, 7.4, 500, 'mono');
    ctx.fillStyle = ARC.dim;
    ctx.fillText('WORLD 8-1', 578, 105);
    ctx.textAlign = 'left';

    // footer: checker marquee, score, lives, start prompt
    for (let i = 0; i < 69; i++) {
      ctx.fillStyle = [ARC.pink, ARC.yellow, ARC.cyan][i % 3];
      ctx.fillRect(24 + i * 8, ft + 10, 8, 6);
    }
    setFont(ctx, 11.4, 700, 'mono');
    ctx.fillStyle = ARC.yellow;
    ctx.textAlign = 'left';
    ctx.fillText('PLAYER 1', 24, ft + 40);
    setFont(ctx, 8.2, 500, 'mono');
    ctx.fillStyle = ARC.dim;
    ctx.fillText('HIGH SCORE 042700 · STAGE 2', 24, ft + 56);
    drawPixelArt(ctx, PIX_LIFE, 236, ft + 29, 2.7, ARC.pink, '#FFD3E8');
    drawPixelArt(ctx, PIX_LIFE, 260, ft + 29, 2.7, ARC.pink, '#FFD3E8');
    drawPixelArt(ctx, PIX_LIFE, 284, ft + 29, 2.7, ARC.pink, '#FFD3E8');
    fillRect(ctx, 420, ft + 26, 156, 26, '#06071A', 2);
    ctx.strokeStyle = ARC.yellow;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(420.8, ft + 26.8, 154.4, 24.4);
    ctx.fillStyle = ARC.cyan;
    [[420, ft + 26], [570, ft + 26], [420, ft + 46], [570, ft + 46]].forEach(([x, y]) =>
      ctx.fillRect(x, y, 6, 6),
    );
    setFont(ctx, 10, 700, 'mono');
    ctx.fillStyle = ARC.yellow;
    ctx.textAlign = 'center';
    ctx.fillText('PRESS START', 498, ft + 43);
    setFont(ctx, 7.2, 500, 'mono');
    ctx.fillStyle = ARC.dim;
    spacedText(ctx, 'POSEA ARCADE · INSERT COIN', 300, D - 11, 1.6, 'center');
  },
  front(a) {
    const { ctx, layout } = a;
    layout.slots.forEach((s, i) => {
      const c1 = i % 2 === 0 ? ARC.yellow : ARC.cyan;
      const c2 = i % 2 === 0 ? ARC.cyan : ARC.pink;
      const B = 6;
      const L = 18;
      const corners: [number, number, number, number][] = [
        [s.x, s.y, -1, -1],
        [s.x + s.w, s.y, 1, -1],
        [s.x, s.y + s.h, -1, 1],
        [s.x + s.w, s.y + s.h, 1, 1],
      ];
      corners.forEach(([cx, cy, sx, sy], ci) => {
        const col = ci % 2 === 0 ? c1 : c2;
        const accent = ci % 2 === 0 ? ARC.pink : ARC.yellow;
        // corner square sits just outside the photo corner
        ctx.fillStyle = col;
        ctx.fillRect(cx + (sx < 0 ? -B : 0), cy + (sy < 0 ? -B : 0), B, B);
        // horizontal + vertical arms hugging the outside of the photo edge
        ctx.fillRect(cx + (sx < 0 ? 0 : -L), cy + (sy < 0 ? -B : 0), L, B);
        ctx.fillRect(cx + (sx < 0 ? -B : 0), cy + (sy < 0 ? 0 : -L), B, L);
        // stepped accent pixel extending each arm
        ctx.fillStyle = accent;
        ctx.fillRect(cx + (sx < 0 ? L : -L - B), cy + (sy < 0 ? -B : 0), B, B);
        ctx.fillRect(cx + (sx < 0 ? -B : 0), cy + (sy < 0 ? L : -L - B), B, B);
      });
    });
    const s0 = layout.slots[0];
    drawPixelArt(ctx, PIX_HEART, s0.x + s0.w - 36, s0.y + 13, 2.5, ARC.pink, '#FFD3E8', {
      dx: 2.2,
      dy: 2.2,
      color: 'rgba(6,7,26,0.75)',
    });
  },
};

/* ================================================================== */
/* 5. Neon Kafe                                                        */
/* ================================================================== */

function kafeHue(id: string): { cyan: string; rose: string; amber: string } {
  if (id === 'rose') return { cyan: '#45E6F5', rose: '#FF4F8E', amber: '#FFC46B' };
  if (id === 'champagne') return { cyan: '#4FE3E0', rose: '#FF6F7D', amber: '#FFD27A' };
  return { cyan: '#3FE7F2', rose: '#FF3D8B', amber: '#FFB65C' };
}

function brickWall(ctx: CanvasRenderingContext2D, D: number, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  let row = 0;
  for (let y = 15; y < D; y += 30, row++) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(600, y);
    ctx.stroke();
    const off = row % 2 === 0 ? 0 : 45;
    for (let x = off + 15; x < 600; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 30);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCupNeon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  cup: string,
  steam: string,
  glow = 1,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // steam wisps
  ctx.strokeStyle = steam;
  ctx.lineWidth = Math.max(1.6, s * 0.075);
  ctx.shadowColor = steam;
  ctx.shadowBlur = s * 0.5 * glow;
  for (const dx of [-0.42, 0, 0.42]) {
    ctx.beginPath();
    ctx.moveTo(dx * s, -s * 0.5);
    ctx.bezierCurveTo(dx * s - s * 0.22, -s * 0.72, dx * s + s * 0.22, -s * 0.92, dx * s, -s * 1.14);
    ctx.stroke();
  }
  // cup body + rim + handle + saucer
  ctx.strokeStyle = cup;
  ctx.shadowColor = cup;
  ctx.shadowBlur = s * 0.55 * glow;
  ctx.lineWidth = Math.max(2, s * 0.1);
  ctx.beginPath();
  ctx.moveTo(-s * 0.62, -s * 0.28);
  ctx.lineTo(-s * 0.52, s * 0.36);
  ctx.quadraticCurveTo(-s * 0.44, s * 0.58, -s * 0.16, s * 0.58);
  ctx.lineTo(s * 0.16, s * 0.58);
  ctx.quadraticCurveTo(s * 0.44, s * 0.58, s * 0.52, s * 0.36);
  ctx.lineTo(s * 0.62, -s * 0.28);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s * 0.62, -s * 0.28);
  ctx.lineTo(s * 0.62, -s * 0.28);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s * 0.58, -s * 0.1);
  ctx.bezierCurveTo(s * 1.02, -s * 0.12, s * 1.02, s * 0.36, s * 0.48, s * 0.34);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s * 0.86, s * 0.78);
  ctx.lineTo(s * 0.86, s * 0.78);
  ctx.stroke();
  // white-hot filament highlight
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(0.7, s * 0.03);
  ctx.beginPath();
  ctx.moveTo(-s * 0.54, -s * 0.15);
  ctx.lineTo(-s * 0.47, s * 0.28);
  ctx.stroke();
  ctx.restore();
}

function neonLine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  glow: number,
  blur: number,
): void {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * glow;
  ctx.fillStyle = color;
  roundRectPath(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  roundRectPath(ctx, x + h * 0.3, y + h * 0.25, w - h * 0.6, Math.max(0.8, h * 0.32), h * 0.2);
  ctx.fill();
  ctx.restore();
}

const neonKafe: FrameDef = {
  id: 'neon-kafe',
  name: 'Neon Kafe',
  category: 'y2k',
  categoryLabel: 'Y2K',
  blurb: 'Papan neon kafe larut malam dengan cangkir menyala, uap melengkung, dan garis tabung sian-pink.',
  layouts: ['polaroid1', 'strip4'],
  primaryLayout: 'polaroid1',
  palettes: ['graphite', 'rose', 'champagne'],
  slotRadius: 18,
  sampleTitle: 'Neon Kafe',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateShort } = a;
    const id = layout.id;
    const h = kafeHue(p.id);
    const ft = footerTop(layout);

    ctx.fillStyle = vGrad(ctx, 0, D, [
      [0, '#0D1626'],
      [0.45, '#0A111D'],
      [1, '#111827'],
    ]);
    ctx.fillRect(0, 0, 600, D);
    brickWall(ctx, D, 'rgba(120,200,235,0.05)');
    const g1 = ctx.createRadialGradient(80, 20, 10, 80, 20, 320);
    g1.addColorStop(0, withAlpha(h.cyan, 0.2));
    g1.addColorStop(1, withAlpha(h.cyan, 0));
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, 420, 340);
    const g2 = ctx.createRadialGradient(560, D - 40, 10, 560, D - 40, 340);
    g2.addColorStop(0, withAlpha(h.rose, 0.22));
    g2.addColorStop(1, withAlpha(h.rose, 0));
    ctx.fillStyle = g2;
    ctx.fillRect(180, D - 360, 420, 360);

    // double neon tube frame around the whole sheet
    ctx.save();
    ctx.lineCap = 'round';
    ctx.shadowColor = h.cyan;
    ctx.shadowBlur = 14;
    ctx.strokeStyle = h.cyan;
    ctx.lineWidth = 2.2;
    roundRectPath(ctx, 13, 13, 574, D - 26, 22);
    ctx.stroke();
    ctx.shadowColor = h.rose;
    ctx.shadowBlur = 7;
    ctx.strokeStyle = withAlpha(h.rose, 0.62);
    ctx.lineWidth = 1.1;
    roundRectPath(ctx, 19, 19, 562, D - 38, 17);
    ctx.stroke();
    ctx.restore();

    if (id === 'strip4') {
      drawCupNeon(ctx, 50, 40, 16, h.cyan, h.amber);
      neonText(ctx, title, 92, 46, 40, 700, 'serif', true, h.rose, 'left', 470, 1);
      setFont(ctx, 7.2, 600, 'mono');
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = h.amber;
      ctx.shadowColor = h.amber;
      ctx.shadowBlur = 6;
      spacedText(ctx, 'KOPI · LAGU · FOTO · BUKA SAMPAI MALAM', 94, 62, 1.5, 'left');
      ctx.shadowBlur = 0;
      ctx.fillStyle = h.cyan;
      ctx.textAlign = 'right';
      ctx.fillText('EST. 2000', 572, 62);
    } else {
      setFont(ctx, 7.4, 600, 'mono');
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = h.cyan;
      ctx.shadowColor = h.cyan;
      ctx.shadowBlur = 7;
      spacedText(ctx, 'KOPI · LAGU · FOTO', 300, 24, 2.4, 'center');
      ctx.shadowBlur = 0;
      for (const [x, c] of [
        [198, h.amber],
        [402, h.rose],
      ] as [number, string][]) {
        ctx.fillStyle = c;
        ctx.shadowColor = c;
        ctx.shadowBlur = 6;
        polyStar(ctx, x, 21, 5.5, 4, 0.24);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }

    if (id === 'strip4') {
      const lg = ctx.createLinearGradient(30, 0, 570, 0);
      lg.addColorStop(0, h.cyan);
      lg.addColorStop(0.5, h.rose);
      lg.addColorStop(1, h.amber);
      ctx.save();
      ctx.shadowColor = h.rose;
      ctx.shadowBlur = 10;
      ctx.fillStyle = lg;
      ctx.fillRect(30, ft + 16, 540, 1.8);
      ctx.restore();
      drawCupNeon(ctx, 46, ft + 52, 15, h.cyan, h.amber, 0.85);
      setFont(ctx, 8, 600, 'mono');
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.fillStyle = h.cyan;
      ctx.shadowColor = h.cyan;
      ctx.shadowBlur = 6;
      spacedText(ctx, 'NEON KAFE · POSEA STUDIO', 80, ft + 46, 1.4, 'left');
      ctx.shadowBlur = 0;
      setFont(ctx, 7.4, 500, 'mono');
      ctx.fillStyle = withAlpha('#FFE9D2', 0.72);
      ctx.fillText(`${a.dateText.toUpperCase()} · ${dateShort}`, 80, ft + 61);
      neonText(ctx, 'OPEN 24 JAM', 570, ft + 54, 11.5, 700, 'mono', false, h.rose, 'right', 0, 0.9, 1.4);
    }
  },
  front(a) {
    const { ctx, layout, palette: p, title, dateText } = a;
    const id = layout.id;
    const h = kafeHue(p.id);
    const ft = footerTop(layout);
    const s0 = layout.slots[0];

    if (id === 'polaroid1') {
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.shadowColor = h.rose;
      ctx.shadowBlur = 15;
      ctx.strokeStyle = h.rose;
      ctx.lineWidth = 2.4;
      roundRectPath(ctx, s0.x - 4, s0.y - 4, s0.w + 8, s0.h + 8, a.frame.slotRadius + 4);
      ctx.stroke();
      ctx.shadowBlur = 5;
      ctx.shadowColor = h.cyan;
      ctx.strokeStyle = withAlpha(h.cyan, 0.6);
      ctx.lineWidth = 1.1;
      roundRectPath(ctx, s0.x + 2.5, s0.y + 2.5, s0.w - 5, s0.h - 5, a.frame.slotRadius - 2);
      ctx.stroke();
      ctx.restore();

      // little OPEN sign inside the photo corner
      const sw = 86;
      const sx = s0.x + s0.w - sw - 16;
      const sy = s0.y + 16;
      ctx.save();
      fillRect(ctx, sx, sy, sw, 22, 'rgba(8,14,26,0.82)', 11);
      ctx.shadowColor = h.cyan;
      ctx.shadowBlur = 8;
      ctx.strokeStyle = h.cyan;
      ctx.lineWidth = 1.4;
      roundRectPath(ctx, sx, sy, sw, 22, 11);
      ctx.stroke();
      ctx.shadowBlur = 4;
      setFont(ctx, 8.2, 700, 'mono');
      ctx.fillStyle = h.cyan;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      spacedText(ctx, 'OPEN 24 JAM', sx + sw / 2, sy + 11.8, 1, 'center');
      ctx.restore();

      // glowing footer sign block
      drawCupNeon(ctx, 114, ft + 70, 38, h.cyan, h.amber);
      neonText(ctx, title, 188, ft + 74, 56, 700, 'serif', true, h.rose, 'left', 376, 1);
      neonLine(ctx, 190, ft + 88, 240, 2.2, h.cyan, 1, 10);
      setFont(ctx, 8.2, 600, 'mono');
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = h.cyan;
      ctx.shadowColor = h.cyan;
      ctx.shadowBlur = 6;
      spacedText(ctx, 'KOPI · LAGU · FOTO', 192, ft + 110, 2, 'left');
      ctx.shadowBlur = 0;
      setFont(ctx, 7.8, 600, 'mono');
      ctx.fillStyle = h.amber;
      ctx.fillText('BUKA 24 JAM · POSEA STUDIO', 192, ft + 127);
      setFont(ctx, 7.4, 500, 'mono');
      ctx.fillStyle = withAlpha('#FFE9D2', 0.68);
      ctx.fillText(dateText.toUpperCase(), 192, ft + 143);
      // tiny stars
      for (const [x, c] of [
        [556, h.amber],
        [540, h.cyan],
      ] as [number, string][]) {
        ctx.fillStyle = c;
        ctx.shadowColor = c;
        ctx.shadowBlur = 6;
        polyStar(ctx, x, ft + 116, 5, 4, 0.24);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      return;
    }

    layout.slots.forEach((s, i) => {
      const col = i % 2 === 0 ? h.cyan : h.rose;
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.shadowColor = col;
      ctx.shadowBlur = 10;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      roundRectPath(ctx, s.x - 2, s.y - 2, s.w + 4, s.h + 4, a.frame.slotRadius + 2);
      ctx.stroke();
      ctx.beginPath();
      for (const [x, y] of [
        [s.x - 2, s.y + a.frame.slotRadius],
        [s.x + s.w + 2, s.y + a.frame.slotRadius],
        [s.x - 2, s.y + s.h - a.frame.slotRadius],
        [s.x + s.w + 2, s.y + s.h - a.frame.slotRadius],
      ]) {
        ctx.moveTo(x + 3.2, y);
        ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      }
      ctx.fillStyle = col;
      ctx.fill();
      ctx.restore();
    });
    const openY = s0.y + s0.h - 34;
    ctx.save();
    ctx.shadowColor = h.cyan;
    ctx.shadowBlur = 8;
    neonText(ctx, 'OPEN 24 JAM', s0.x + s0.w - 16, openY, 9.2, 700, 'mono', false, h.cyan, 'right', 0, 0.8, 1.2);
    ctx.restore();
  },
};

/* ================================================================== */
/* 6. Kamera Saku                                                      */
/* ================================================================== */

const OSD_LIME = '#DBFF5A';

function camBody(p: { id: string; bg: string }) {
  const dark = p.id === 'graphite';
  return {
    dark,
    top: dark ? '#41464F' : mix('#F0F2F5', p.bg, 0.28),
    bot: dark ? '#1F2228' : mix('#C1C6CE', p.bg, 0.16),
    ink: dark ? '#F3F5F8' : '#1D2128',
    sub: dark ? '#A9B0BA' : '#5B626D',
    line: dark ? 'rgba(243,245,248,0.22)' : 'rgba(29,33,40,0.22)',
    lcd: dark ? '#C9F24D' : '#1C7A3E',
    red: '#FF3B30',
  };
}

function drawBattery(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  level = 3,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.1, h * 0.12);
  roundRectPath(ctx, x, y, w, h, h * 0.16);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillRect(x + w + h * 0.08, y + h * 0.26, Math.max(1.6, h * 0.2), h * 0.48);
  const gap = h * 0.14;
  const bw = (w - h * 0.36 - gap * 2) / 3;
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = i < level ? 1 : 0.28;
    ctx.fillRect(x + h * 0.18 + i * (bw + gap), y + h * 0.2, bw, h * 0.6);
  }
  ctx.restore();
}

function drawCamGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  color: string,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.2, s * 0.1);
  ctx.lineJoin = 'round';
  roundRectPath(ctx, cx - s, cy - s * 0.6, s * 2, s * 1.28, s * 0.24);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.42, cy - s * 0.6);
  ctx.lineTo(cx - s * 0.26, cy - s * 0.86);
  ctx.lineTo(cx + s * 0.26, cy - s * 0.86);
  ctx.lineTo(cx + s * 0.42, cy - s * 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy + s * 0.04, s * 0.36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy + s * 0.04, s * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + s * 0.64, cy - s * 0.3, s * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDpad(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  ink: string,
): void {
  ctx.save();
  ctx.fillStyle = withAlpha(ink, 0.08);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = withAlpha(ink, 0.6);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = ink;
  for (let k = 0; k < 4; k++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((k * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.84);
    ctx.lineTo(r * 0.17, -r * 0.54);
    ctx.lineTo(-r * 0.17, -r * 0.54);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function focusBrackets(
  ctx: CanvasRenderingContext2D,
  s: Rect,
  inset: number,
  len: number,
  lw: number,
  color: string,
  radius = 0,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'square';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 4;
  const x0 = s.x + inset;
  const y0 = s.y + inset;
  const x1 = s.x + s.w - inset;
  const y1 = s.y + s.h - inset;
  const r = radius;
  ctx.beginPath();
  ctx.moveTo(x0, y0 + len);
  ctx.lineTo(x0, y0 + r);
  ctx.arcTo(x0, y0, x0 + r, y0, r);
  ctx.lineTo(x0 + r + len, y0);
  ctx.moveTo(x1 - r - len, y0);
  ctx.lineTo(x1 - r, y0);
  ctx.arcTo(x1, y0, x1, y0 + r, r);
  ctx.lineTo(x1, y0 + r + len);
  ctx.moveTo(x1, y1 - r - len);
  ctx.lineTo(x1, y1 - r);
  ctx.arcTo(x1, y1, x1 - r, y1, r);
  ctx.lineTo(x1 - r - len, y1);
  ctx.moveTo(x0 + r + len, y1);
  ctx.lineTo(x0 + r, y1);
  ctx.arcTo(x0, y1, x0, y1 - r, r);
  ctx.lineTo(x0, y1 - r - len);
  ctx.stroke();
  ctx.restore();
}

function osdText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'left',
  weight: number | string = 600,
): void {
  ctx.save();
  setFont(ctx, size, weight, 'mono');
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(0,0,0,0.62)';
  ctx.shadowBlur = 4;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function osdRec(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, label: boolean): void {
  ctx.save();
  ctx.fillStyle = '#FF3B30';
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 3;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (label) osdText(ctx, 'REC', x + r + 5, y + r * 0.95, r * 2.9, '#FFFFFF', 'left', 700);
}

const kameraSaku: FrameDef = {
  id: 'kamera-saku',
  name: 'Kamera Saku',
  category: 'y2k',
  categoryLabel: 'Y2K',
  blurb: 'Tampilan kamera saku digital dengan bingkai fokus, bar baterai, dan stempel waktu LCD.',
  layouts: ['grid4', 'polaroid1', 'strip4'],
  primaryLayout: 'grid4',
  palettes: ['putih', 'sage', 'champagne', 'graphite'],
  slotRadius: 10,
  sampleTitle: 'Kamera Saku',
  back(a) {
    const { ctx, D, layout, palette: p, title, dateText, dateShort } = a;
    const c = camBody(p);
    const id = layout.id;
    const ft = footerTop(layout);
    const rand = seeded('kamera-saku-body');

    ctx.fillStyle = vGrad(ctx, 0, D, [
      [0, c.top],
      [0.5, mix(c.top, c.bot, 0.45)],
      [1, c.bot],
    ]);
    ctx.fillRect(0, 0, 600, D);
    // brushed metal streaks
    for (let i = 0; i < 48; i++) {
      const x = rand() * 600 - 40;
      const w = 40 + rand() * 180;
      const y = rand() * D;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(x, y, w, 1 + rand() * 1.6);
    }
    // soft top sheen
    const sheen = ctx.createLinearGradient(0, 0, 600, 0);
    sheen.addColorStop(0, 'rgba(255,255,255,0.2)');
    sheen.addColorStop(0.35, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.7, 'rgba(255,255,255,0.12)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 600, D);

    if (id === 'strip4') {
      drawCamGlyph(ctx, 36, 36, 12, c.ink);
      setFont(ctx, 8.2, 700, 'mono');
      ctx.fillStyle = c.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('DIGITAL 5.0 MP', 58, 33);
      setFont(ctx, 6.8, 500, 'mono');
      ctx.fillStyle = c.sub;
      ctx.fillText('POSEA CAM · 3× OPTICAL', 58, 44.5);
      fitText(ctx, title, 300, 50, 264, 27, 700, 'sans', {
        align: 'center',
        color: c.ink,
        min: 14,
      });
      drawBattery(ctx, 478, 21, 26, 11, c.ink, 3);
      setFont(ctx, 7, 600, 'mono');
      ctx.fillStyle = c.sub;
      ctx.textAlign = 'right';
      ctx.fillText('AUTO', 576, 31);
      osdRec(ctx, 538, 41.5, 3.2, false);
      setFont(ctx, 7.6, 700, 'mono');
      ctx.fillStyle = c.red;
      ctx.textAlign = 'right';
      ctx.fillText('REC', 576, 45);
      // header rule
      ctx.fillStyle = c.line;
      ctx.fillRect(24, 63, 552, 1);

      // footer
      ctx.fillStyle = c.line;
      ctx.fillRect(24, ft + 13, 552, 1);
      setFont(ctx, 7.4, 600, 'mono');
      ctx.fillStyle = c.lcd;
      ctx.textAlign = 'left';
      ctx.fillText('PLAYBACK · 01/04', 26, ft + 34);
      fitText(ctx, title, 26, ft + 56, 300, 21, 700, 'sans', { color: c.ink, min: 12 });
      setFont(ctx, 7.4, 500, 'mono');
      ctx.fillStyle = c.sub;
      ctx.fillText(ellipsize(ctx, dateText.toUpperCase(), 300), 26, ft + 72);
      drawDpad(ctx, 542, ft + 50, 20, c.ink);
      setFont(ctx, 7.2, 600, 'mono');
      ctx.fillStyle = c.ink;
      ctx.textAlign = 'right';
      ctx.fillText('DSC_0427.JPG', 508, ft + 45);
      setFont(ctx, 6.8, 500, 'mono');
      ctx.fillStyle = c.sub;
      ctx.fillText('2592×1944 · FINE', 508, ft + 58);
      ctx.fillText('JPEG', 508, ft + 70);
      setFont(ctx, 6.8, 500, 'mono');
      ctx.fillStyle = c.sub;
      ctx.textAlign = 'center';
      spacedText(ctx, 'POSEA DIGITAL CAM · 5.0 MP', 300, D - 13, 1.6, 'center');
    } else if (id === 'grid4') {
      drawCamGlyph(ctx, 40, 38, 14, c.ink);
      setFont(ctx, 9, 700, 'mono');
      ctx.fillStyle = c.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('DIGITAL 5.0 MP', 64, 37);
      setFont(ctx, 6.8, 500, 'mono');
      ctx.fillStyle = c.sub;
      ctx.fillText('POSEA CAM · 3× OPTICAL ZOOM', 64, 49);
      fitText(ctx, title, 26, 92, 370, 38, 700, 'sans', { color: c.ink, min: 18 });
      drawBattery(ctx, 486, 28, 28, 12, c.ink, 3);
      osdRec(ctx, 546, 36, 3.4, false);
      setFont(ctx, 8.2, 700, 'mono');
      ctx.fillStyle = c.red;
      ctx.textAlign = 'right';
      ctx.fillText('REC', 576, 39.5);
      setFont(ctx, 7.2, 600, 'mono');
      ctx.fillStyle = c.lcd;
      ctx.fillText('PLAYBACK 01/04', 576, 56);
      setFont(ctx, 6.8, 500, 'mono');
      ctx.fillStyle = c.sub;
      ctx.fillText('F2.8 · 1/60 · ISO 100', 576, 68);
      ctx.fillStyle = c.line;
      ctx.fillRect(24, 103, 552, 1);

      // footer
      ctx.fillStyle = c.line;
      ctx.fillRect(24, ft + 12, 552, 1);
      setFont(ctx, 7.2, 600, 'mono');
      ctx.fillStyle = c.lcd;
      ctx.textAlign = 'left';
      ctx.fillText('PLAYBACK', 26, ft + 32);
      fitText(ctx, title, 26, ft + 53, 260, 19, 700, 'sans', { color: c.ink, min: 12 });
      setFont(ctx, 7, 500, 'mono');
      ctx.fillStyle = c.sub;
      ctx.fillText(ellipsize(ctx, `${dateShort} · POSEA`, 250), 26, ft + 68);
      drawDpad(ctx, 538, ft + 48, 19, c.ink);
      setFont(ctx, 7.2, 600, 'mono');
      ctx.fillStyle = c.ink;
      ctx.textAlign = 'right';
      ctx.fillText('DSC_0427.JPG', 506, ft + 45);
      setFont(ctx, 6.8, 500, 'mono');
      ctx.fillStyle = c.sub;
      ctx.fillText('JPEG FINE · 5.0 MP', 506, ft + 58);
    } else {
      // polaroid1 header strip
      drawCamGlyph(ctx, 28, 19, 8.5, c.ink);
      setFont(ctx, 7.6, 700, 'mono');
      ctx.fillStyle = c.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('DIGITAL 5.0 MP', 46, 22);
      setFont(ctx, 6.6, 500, 'mono');
      ctx.fillStyle = c.sub;
      ctx.fillText('POSEA CAM', 152, 22);
      drawBattery(ctx, 494, 13, 24, 10, c.ink, 3);
      osdRec(ctx, 536, 19, 3.2, false);
      setFont(ctx, 7.6, 700, 'mono');
      ctx.fillStyle = c.red;
      ctx.textAlign = 'right';
      ctx.fillText('REC', 576, 22);
    }
  },
  front(a) {
    const { ctx, layout, palette: p, title, dateText, dateShort } = a;
    const c = camBody(p);
    const id = layout.id;
    const s0 = layout.slots[0];

    if (id === 'polaroid1') {
      const ft = footerTop(layout);
      focusBrackets(ctx, s0, 22, 30, 2.6, OSD_LIME, 8);
      osdRec(ctx, s0.x + 42, s0.y + 40, 4.2, false);
      osdText(ctx, 'REC', s0.x + 51, s0.y + 45.5, 12.5, '#FFFFFF', 'left', 700);
      osdText(ctx, '00:12:07', s0.x + 51, s0.y + 60, 9.2, OSD_LIME);
      drawBattery(ctx, s0.x + s0.w - 66, s0.y + 29, 28, 12, OSD_LIME, 3);
      osdText(ctx, '5.0 MP', s0.x + s0.w - 34, s0.y + 58, 9.2, OSD_LIME, 'right');
      osdText(ctx, 'FINE', s0.x + s0.w - 34, s0.y + 71, 8.2, OSD_LIME, 'right');
      osdText(ctx, 'F2.8', s0.x + 42, s0.y + s0.h - 46, 9.4, OSD_LIME);
      osdText(ctx, 'ISO 100', s0.x + 42, s0.y + s0.h - 34, 8.4, OSD_LIME);
      osdText(ctx, dateShort, s0.x + s0.w - 42, s0.y + s0.h - 40, 12, OSD_LIME, 'right');
      osdText(ctx, 'PLAYBACK 01/01', s0.x + s0.w - 42, s0.y + s0.h - 27, 8.2, OSD_LIME, 'right');

      // footer block
      ctx.fillStyle = c.line;
      ctx.fillRect(26, ft + 14, 548, 1);
      setFont(ctx, 7.6, 600, 'mono');
      ctx.fillStyle = c.lcd;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('PLAYBACK · 01/01', 28, ft + 38);
      fitText(ctx, title, 28, ft + 72, 340, 36, 700, 'sans', { color: c.ink, min: 16 });
      setFont(ctx, 7.2, 600, 'mono');
      ctx.fillStyle = c.lcd;
      ctx.fillText('LCD 2.5" · 5.0 MP · 3× ZOOM', 28, ft + 90);
      drawDpad(ctx, 524, ft + 60, 25, c.ink);
      setFont(ctx, 7.6, 600, 'mono');
      ctx.fillStyle = c.ink;
      ctx.textAlign = 'right';
      ctx.fillText('DSC_0427.JPG', 486, ft + 44);
      setFont(ctx, 6.8, 500, 'mono');
      ctx.fillStyle = c.sub;
      ctx.fillText('JPEG FINE · 2592×1944', 486, ft + 57);
      ctx.fillText(dateShort, 486, ft + 70);
      ctx.fillStyle = c.line;
      ctx.fillRect(28, ft + 112, 544, 1);
      setFont(ctx, 7, 500, 'mono');
      ctx.fillStyle = c.sub;
      ctx.textAlign = 'left';
      ctx.fillText(ellipsize(ctx, dateText.toUpperCase(), 300), 28, ft + 132);
      ctx.textAlign = 'right';
      ctx.fillText('POSEA DIGITAL CAM', 572, ft + 132);
      // mode strip
      const modes = ['AUTO', 'P', 'SCN', 'VIDEO'];
      let mx = 28;
      for (const m of modes) {
        const on = m === 'AUTO';
        setFont(ctx, 7, on ? 700 : 500, 'mono');
        ctx.fillStyle = on ? c.ink : withAlpha(c.ink, 0.45);
        ctx.textAlign = 'left';
        ctx.fillText(m, mx, ft + 150);
        const w = ctx.measureText(m).width;
        if (on) {
          ctx.fillStyle = c.red;
          ctx.fillRect(mx, ft + 153.5, w, 1.6);
        }
        mx += w + 14;
      }
      setFont(ctx, 7, 500, 'mono');
      ctx.fillStyle = c.sub;
      ctx.textAlign = 'right';
      ctx.fillText('BATT 100%', 572, ft + 150);
      return;
    }

    layout.slots.forEach((s, i) => {
      if (id === 'grid4') {
        focusBrackets(ctx, s, 11, 13, 2, OSD_LIME, 3);
        osdText(ctx, dateShort, s.x + s.w - 20, s.y + s.h - 20, 8.6, OSD_LIME, 'right');
        if (i === 0) {
          osdRec(ctx, s.x + 24, s.y + 22.5, 3.2, false);
          osdText(ctx, 'REC', s.x + 32, s.y + 26.5, 8.8, '#FFFFFF', 'left', 700);
          drawBattery(ctx, s.x + s.w - 56, s.y + 17, 20, 9, OSD_LIME, 3);
        }
      } else {
        focusBrackets(ctx, s, 13, 18, 2.2, OSD_LIME, 4);
        osdRec(ctx, s.x + 27, s.y + 26.5, 3.4, false);
        osdText(ctx, 'REC', s.x + 35, s.y + 30.5, 9.4, '#FFFFFF', 'left', 700);
        drawBattery(ctx, s.x + s.w - 55, s.y + 21, 22, 9, OSD_LIME, 3);
        osdText(ctx, 'F2.8', s.x + 27, s.y + s.h - 22, 8.4, OSD_LIME);
        osdText(ctx, dateShort, s.x + s.w - 27, s.y + s.h - 22, 10.4, OSD_LIME, 'right');
      }
    });
  },
};

export const Y2K_PACK: FrameDef[] = [
  y2kChrome,
  cdSenja,
  kupuMalam,
  piksel8bit,
  neonKafe,
  kameraSaku,
];
