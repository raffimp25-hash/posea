import type { Palette } from '../types';
import { fitSize, mix, roundRectPath, seeded, setFont, withAlpha } from '../draw-utils';

export type Ctx = CanvasRenderingContext2D;
export type Stop = [number, string];
export type Align = 'left' | 'center' | 'right';

/* ------------------------------------------------------------------ */
/* Gradients & fills                                                   */
/* ------------------------------------------------------------------ */

export function lin(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, stops: Stop[]): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

export function vGrad(ctx: Ctx, y0: number, y1: number, stops: Stop[]): CanvasGradient {
  return lin(ctx, 0, y0, 0, y1, stops);
}

export function rad(ctx: Ctx, cx: number, cy: number, r0: number, r1: number, stops: Stop[]): CanvasGradient {
  const g = ctx.createRadialGradient(cx, cy, r0, cx, cy, r1);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

/** Fill a rounded rectangle with either a flat colour or a gradient. */
export function paint(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string | CanvasGradient, r = 0): void {
  ctx.save();
  ctx.fillStyle = fill;
  if (r > 0) {
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fill();
  } else {
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

/** Soft contact shadow plate behind a card-like block. */
export function lift(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, color = 'rgba(20,24,30,0.18)', dy = 4): void {
  paint(ctx, x, y + dy, w, h, color, r);
}

/* ------------------------------------------------------------------ */
/* Shapes                                                              */
/* ------------------------------------------------------------------ */

export function starPath(ctx: Ctx, cx: number, cy: number, R: number, r: number, points: number, rot = -Math.PI / 2): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? R : r;
    const a = rot + (i * Math.PI) / points;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function star(ctx: Ctx, cx: number, cy: number, R: number, color: string, points = 5, inner = 0.44, rot = -Math.PI / 2): void {
  ctx.save();
  ctx.fillStyle = color;
  starPath(ctx, cx, cy, R, R * inner, points, rot);
  ctx.fill();
  ctx.restore();
}

export function starOutline(
  ctx: Ctx,
  cx: number,
  cy: number,
  R: number,
  color: string,
  lw = 2,
  points = 5,
  inner = 0.44,
  rot = -Math.PI / 2,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  starPath(ctx, cx, cy, R, R * inner, points, rot);
  ctx.stroke();
  ctx.restore();
}

/** Concave four-point sparkle. */
export function sparkle(ctx: Ctx, cx: number, cy: number, r: number, color: string, rot = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  for (let k = 1; k <= 4; k++) {
    const a = (k * Math.PI) / 2;
    const nx = Math.cos(a) * r;
    const ny = Math.sin(a) * r;
    const mid = a - Math.PI / 4;
    const c = r * 0.14;
    ctx.quadraticCurveTo(Math.cos(mid) * c, Math.sin(mid) * c, nx, ny);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function heartPath(ctx: Ctx, cx: number, cy: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.95);
  ctx.bezierCurveTo(cx - s * 1.5, cy + s * 0.02, cx - s * 0.98, cy - s * 0.98, cx - s * 0.3, cy - s * 0.58);
  ctx.bezierCurveTo(cx - s * 0.1, cy - s * 0.46, cx, cy - s * 0.26, cx, cy - s * 0.14);
  ctx.bezierCurveTo(cx, cy - s * 0.26, cx + s * 0.1, cy - s * 0.46, cx + s * 0.3, cy - s * 0.58);
  ctx.bezierCurveTo(cx + s * 0.98, cy - s * 0.98, cx + s * 1.5, cy + s * 0.02, cx, cy + s * 0.95);
  ctx.closePath();
}

export function heart(ctx: Ctx, cx: number, cy: number, s: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  heartPath(ctx, cx, cy, s);
  ctx.fill();
  ctx.restore();
}

export function heartOutline(ctx: Ctx, cx: number, cy: number, s: number, color: string, lw = 2): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  heartPath(ctx, cx, cy, s);
  ctx.stroke();
  ctx.restore();
}

/** Torn washi tape strip with faint fibres. */
export function tape(ctx: Ctx, cx: number, cy: number, len: number, h: number, rot: number, color: string, opacity = 1): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.globalAlpha *= opacity;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-len / 2, -h / 2);
  ctx.lineTo(len / 2, -h / 2);
  const teeth = 4;
  const step = h / teeth;
  for (let i = 0; i < teeth; i++) ctx.lineTo(len / 2 + (i % 2 === 0 ? 2.6 : 0.3), -h / 2 + step * (i + 0.5));
  ctx.lineTo(len / 2, h / 2);
  ctx.lineTo(-len / 2, h / 2);
  for (let i = teeth - 1; i >= 0; i--) ctx.lineTo(-len / 2 - (i % 2 === 0 ? 2.6 : 0.3), -h / 2 + step * (i + 0.5));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(-len / 2 + 4, -h / 2 + 2.2, len - 8, 1.6);
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-len / 2, -h / 2 + 0.6);
  ctx.lineTo(len / 2, -h / 2 + 0.6);
  ctx.moveTo(-len / 2, h / 2 - 0.6);
  ctx.lineTo(len / 2, h / 2 - 0.6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 1;
  for (let x = -len / 2 + 12; x < len / 2 - 8; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, -h / 2 + 1);
    ctx.lineTo(x + 7, h / 2 - 1);
    ctx.stroke();
  }
  ctx.restore();
}

export function checker(ctx: Ctx, x: number, y: number, w: number, h: number, cell: number, c1: string, c2?: string): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  if (c2) {
    ctx.fillStyle = c2;
    ctx.fillRect(x, y, w, h);
  }
  ctx.fillStyle = c1;
  let row = 0;
  for (let yy = y; yy < y + h; yy += cell, row++) {
    const start = Math.floor((x - x) / cell) + (row % 2);
    for (let cx = x - cell * start; cx < x + w; cx += cell * 2) {
      ctx.fillRect(cx, yy, Math.min(cell, x + w - cx), Math.min(cell, y + h - yy));
    }
  }
  ctx.restore();
}

/** Gingham: translucent cross bands drawn over the current background. */
export function gingham(ctx: Ctx, x: number, y: number, w: number, h: number, cell: number, color: string, band = 0.42): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = withAlpha(color, band);
  for (let cx = x + cell * 0.5; cx < x + w; cx += cell * 2) ctx.fillRect(cx, y, cell, h);
  for (let cy = y + cell * 0.5; cy < y + h; cy += cell * 2) ctx.fillRect(x, cy, w, cell);
  ctx.fillStyle = withAlpha(color, band * 0.62);
  for (let cx = x + cell * 0.5; cx < x + w; cx += cell * 2) {
    for (let cy = y + cell * 0.5; cy < y + h; cy += cell * 2) ctx.fillRect(cx, cy, cell, cell);
  }
  ctx.restore();
}

/** Sage / butter / sky gingham on a warm paper tone, tuned by palette accent. */
export function ginghamColor(p: Palette, base: string): string {
  if (p.id === 'graphite') return mix(base, '#D8D3C8', 0.18);
  return mix(base, p.accent, p.id === 'putih' ? 0.16 : 0.34);
}

/* ------------------------------------------------------------------ */
/* Halftone, rays, trims                                               */
/* ------------------------------------------------------------------ */

export type Fade = 'l' | 'r' | 'u' | 'd' | 'tl' | 'tr' | 'bl' | 'br';

export function halftone(ctx: Ctx, x: number, y: number, w: number, h: number, color: string, pitch: number, rMax: number, fade: Fade = 'r'): void {
  ctx.save();
  ctx.fillStyle = color;
  const cols = Math.ceil(w / pitch) + 1;
  const rows = Math.ceil(h / pitch) + 1;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const px = x + i * pitch;
      const py = y + j * pitch;
      if (px < x || px > x + w || py < y || py > y + h) continue;
      const tx = (px - x) / w;
      const ty = (py - y) / h;
      let t = 0;
      if (fade === 'l') t = 1 - tx;
      else if (fade === 'r') t = tx;
      else if (fade === 'u') t = 1 - ty;
      else if (fade === 'd') t = ty;
      else if (fade === 'tl') t = (1 - tx) * 0.5 + (1 - ty) * 0.5;
      else if (fade === 'tr') t = tx * 0.5 + (1 - ty) * 0.5;
      else if (fade === 'bl') t = (1 - tx) * 0.5 + ty * 0.5;
      else t = tx * 0.5 + ty * 0.5;
      const r = rMax * Math.max(0, Math.min(1, t));
      if (r < 0.28) continue;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Sunburst wedges from a centre point. */
export function rays(ctx: Ctx, cx: number, cy: number, radius: number, count: number, color: string, rot = 0, fillRatio = 0.5): void {
  ctx.save();
  ctx.fillStyle = color;
  const step = (Math.PI * 2) / count;
  for (let i = 0; i < count; i++) {
    const a0 = rot + i * step;
    const a1 = a0 + step * fillRatio;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a0) * radius, cy + Math.sin(a0) * radius);
    ctx.lineTo(cx + Math.cos(a1) * radius, cy + Math.sin(a1) * radius);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Row of filled circles hanging from a baseline (lace / bunting trim). */
export function scallops(ctx: Ctx, x1: number, x2: number, y: number, r: number, color: string, dir: 1 | -1 = 1): void {
  if (x2 <= x1) return;
  ctx.save();
  ctx.fillStyle = color;
  const span = x2 - x1;
  const n = Math.max(1, Math.round(span / (r * 2)));
  const step = span / n;
  for (let i = 0; i < n; i++) {
    ctx.beginPath();
    ctx.arc(x1 + step * (i + 0.5), y, step / 2 + 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = color;
  ctx.fillRect(x1, dir > 0 ? y - r - 2 : y, span, r + 2);
  ctx.restore();
}

/** Dotted / dashed rounded outline used as stitching. */
export function stitchRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, color: string, lw = 2, dash: [number, number] = [9, 7]): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.setLineDash(dash);
  roundRectPath(ctx, x, y, w, h, r);
  ctx.stroke();
  ctx.restore();
}

export function roundLine(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, color: string, lw = 2): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.stroke();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Cute motifs                                                         */
/* ------------------------------------------------------------------ */

export function bow(ctx: Ctx, cx: number, cy: number, s: number, color: string, dark: string, light: string, rot = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  // tails
  ctx.fillStyle = dark;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.08, s * 0.1);
    ctx.lineTo(dir * s * 0.52, s * 1.08);
    ctx.lineTo(dir * s * 0.26, s * 0.96);
    ctx.lineTo(dir * s * 0.12, s * 1.22);
    ctx.lineTo(dir * s * 0.04, s * 0.18);
    ctx.closePath();
    ctx.fill();
  }
  // loops
  for (const dir of [-1, 1]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.06, 0);
    ctx.bezierCurveTo(dir * s * 0.3, -s * 0.66, dir * s * 1.06, -s * 0.6, dir * s * 1.0, -s * 0.04);
    ctx.bezierCurveTo(dir * s * 0.98, s * 0.48, dir * s * 0.32, s * 0.54, dir * s * 0.06, s * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = withAlpha(dark, 0.5);
    ctx.lineWidth = Math.max(1, s * 0.045);
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.2, s * 0.02);
    ctx.quadraticCurveTo(dir * s * 0.48, -s * 0.14, dir * s * 0.72, -s * 0.06);
    ctx.stroke();
    ctx.fillStyle = withAlpha(light, 0.65);
    ctx.beginPath();
    ctx.ellipse(dir * s * 0.56, -s * 0.3, s * 0.22, s * 0.07, dir * -0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  // knot
  ctx.fillStyle = dark;
  roundRectPath(ctx, -s * 0.17, -s * 0.22, s * 0.34, s * 0.44, s * 0.14);
  ctx.fill();
  ctx.fillStyle = color;
  roundRectPath(ctx, -s * 0.13, -s * 0.17, s * 0.26, s * 0.34, s * 0.1);
  ctx.fill();
  ctx.restore();
}

export function cherry(ctx: Ctx, cx: number, cy: number, s: number, fruit: string, leaf: string, rot = 0, light = '#FFFFFF'): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.lineCap = 'round';
  ctx.strokeStyle = leaf;
  ctx.lineWidth = Math.max(1.6, s * 0.13);
  ctx.beginPath();
  ctx.moveTo(-s * 0.42, s * 0.32);
  ctx.quadraticCurveTo(-s * 0.3, -s * 0.5, s * 0.05, -s * 0.86);
  ctx.moveTo(s * 0.4, s * 0.42);
  ctx.quadraticCurveTo(s * 0.34, -s * 0.34, s * 0.05, -s * 0.86);
  ctx.stroke();
  // leaf
  ctx.fillStyle = leaf;
  ctx.beginPath();
  ctx.ellipse(s * 0.36, -s * 0.72, s * 0.34, s * 0.15, -0.45, 0, Math.PI * 2);
  ctx.fill();
  // fruits
  for (const [fx, fy, fr] of [
    [-s * 0.44, s * 0.44, s * 0.42],
    [s * 0.42, s * 0.58, s * 0.4],
  ] as const) {
    ctx.fillStyle = fruit;
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = withAlpha(light, 0.72);
    ctx.beginPath();
    ctx.ellipse(fx - fr * 0.32, fy - fr * 0.34, fr * 0.28, fr * 0.17, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function daisy(
  ctx: Ctx,
  cx: number,
  cy: number,
  r: number,
  petals: string,
  center: string,
  count = 10,
  rot = 0,
  face = false,
  ink = '#3A3F45',
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = petals;
  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / count);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.66, r * 0.24, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = center;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  if (face) {
    ctx.fillStyle = ink;
    for (const dx of [-0.1, 0.1]) {
      ctx.beginPath();
      ctx.arc(dx * r, -0.05 * r, Math.max(0.7, r * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(0.8, r * 0.035);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0.02 * r, r * 0.1, 0.25, Math.PI - 0.25);
    ctx.stroke();
    ctx.fillStyle = 'rgba(240,140,140,0.5)';
    for (const dx of [-0.19, 0.19]) {
      ctx.beginPath();
      ctx.arc(dx * r, 0.05 * r, r * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function cloud(ctx: Ctx, cx: number, cy: number, w: number, color: string, shade?: string): void {
  const h = w * 0.52;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx - w * 0.26, cy + h * 0.06, h * 0.34, 0, Math.PI * 2);
  ctx.arc(cx, cy - h * 0.1, h * 0.46, 0, Math.PI * 2);
  ctx.arc(cx + w * 0.27, cy + h * 0.08, h * 0.32, 0, Math.PI * 2);
  ctx.rect(cx - w * 0.42, cy, w * 0.84, h * 0.36);
  ctx.fill();
  if (shade) {
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.ellipse(cx, cy + h * 0.36, w * 0.36, h * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function rainbow(ctx: Ctx, cx: number, cy: number, r: number, colors: string[], lw: number): void {
  ctx.save();
  ctx.lineCap = 'butt';
  colors.forEach((c, i) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx, cy, r - i * lw, Math.PI, Math.PI * 2);
    ctx.stroke();
  });
  ctx.restore();
}

export function bolt(ctx: Ctx, cx: number, cy: number, s: number, color: string, rot = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(s * 0.22, -s);
  ctx.lineTo(-s * 0.56, s * 0.12);
  ctx.lineTo(-s * 0.06, s * 0.12);
  ctx.lineTo(-s * 0.26, s);
  ctx.lineTo(s * 0.56, -s * 0.16);
  ctx.lineTo(s * 0.06, -s * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function note(ctx: Ctx, cx: number, cy: number, s: number, color: string, rot = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.6, s * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(-s * 0.16, s * 0.56, s * 0.32, s * 0.23, -0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(s * 0.13, s * 0.48);
  ctx.lineTo(s * 0.13, -s * 0.72);
  ctx.quadraticCurveTo(s * 0.62, -s * 0.56, s * 0.56, -s * 0.16);
  ctx.stroke();
  ctx.restore();
}

export function notePair(ctx: Ctx, cx: number, cy: number, s: number, color: string, rot = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.7, s * 0.15);
  ctx.lineCap = 'round';
  for (const dx of [-0.44, 0.36]) {
    ctx.beginPath();
    ctx.ellipse(dx * s, s * 0.56, s * 0.3, s * 0.22, -0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(dx * s + s * 0.25, s * 0.48);
    ctx.lineTo(dx * s + s * 0.25, -s * 0.62);
    ctx.stroke();
  }
  ctx.lineWidth = Math.max(2.4, s * 0.26);
  ctx.beginPath();
  ctx.moveTo(-0.19 * s, -s * 0.6);
  ctx.lineTo(0.61 * s, -s * 0.8);
  ctx.stroke();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Type helpers                                                        */
/* ------------------------------------------------------------------ */

export function spaced(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  opts: { align?: Align; family?: 'sans' | 'mono' | 'serif'; weight?: number; spacing?: number; italic?: boolean } = {},
): number {
  const { align = 'left', family = 'mono', weight = 600, spacing: sp = 1.2, italic = false } = opts;
  ctx.save();
  setFont(ctx, size, weight, family, italic);
  ctx.fillStyle = color;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const chars = [...text];
  let width = 0;
  for (const c of chars) width += ctx.measureText(c).width + sp;
  width -= sp;
  width = Math.max(0, width);
  let cx = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
  for (const c of chars) {
    ctx.fillText(c, cx, y);
    cx += ctx.measureText(c).width + sp;
  }
  ctx.restore();
  return width;
}

type MetalOpts = {
  weight?: number;
  family?: 'sans' | 'serif' | 'mono';
  align?: Align;
  maxW?: number;
  italic?: boolean;
  stops: Stop[];
  stroke?: string;
  strokeW?: number;
  shadow?: string;
  shadowX?: number;
  shadowY?: number;
  spacing?: number;
};

/** Gradient-filled display lettering with optional outline and offset shadow. */
export function fillTitle(ctx: Ctx, text: string, x: number, y: number, size: number, o: MetalOpts): number {
  const family = o.family ?? 'sans';
  const weight = o.weight ?? 800;
  const align = o.align ?? 'left';
  const maxW = o.maxW ?? 520;
  ctx.save();
  const sp = o.spacing ?? 0;
  if (sp) {
    // Letter spacing is a baseline canvas feature; set it before measuring.
    try {
      (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${sp}px`;
    } catch {
      /* ignore */
    }
  }
  const avail = maxW + (sp ? sp * Math.max(0, [...text].length - 1) : 0);
  const fs = fitSize(ctx, text, avail, size, weight, family, !!o.italic, 8);
  setFont(ctx, fs, weight, family, !!o.italic);
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  if (o.shadow) {
    ctx.fillStyle = o.shadow;
    ctx.fillText(text, x + (o.shadowX ?? 2.4), y + (o.shadowY ?? 3.2));
  }
  if (o.stroke && (o.strokeW ?? 0) > 0) {
    ctx.strokeStyle = o.stroke;
    ctx.lineWidth = o.strokeW ?? 3;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = lin(ctx, 0, y - fs * 0.86, 0, y + fs * 0.16, o.stops);
  ctx.fillText(text, x, y);
  if (sp) {
    try {
      (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
    } catch {
      /* ignore */
    }
  }
  ctx.restore();
  return fs;
}

/* ------------------------------------------------------------------ */
/* Plates, frames and paper scraps                                     */
/* ------------------------------------------------------------------ */

/** Rounded plate with outward scalloped bumps along its edges. */
export function scallopPlate(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
  bump = 6,
  pitch = 17,
): void {
  ctx.save();
  ctx.fillStyle = color;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fill();
  const rr = Math.min(r, w / 2, h / 2);
  const run = (from: number, to: number, fn: (t: number) => void) => {
    const span = to - from;
    if (span <= 0) return;
    const n = Math.max(1, Math.round(span / pitch));
    for (let i = 0; i <= n; i++) fn(from + (span * i) / n);
  };
  run(x + rr, x + w - rr, (cx) => {
    for (const cy of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(cx, cy, bump, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  run(y + rr, y + h - rr, (cy) => {
    for (const cx of [x, x + w]) {
      ctx.beginPath();
      ctx.arc(cx, cy, bump, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  for (const [cx, cy, a0] of [
    [x + rr, y + rr, Math.PI],
    [x + w - rr, y + rr, -Math.PI / 2],
    [x + w - rr, y + h - rr, 0],
    [x + rr, y + h - rr, Math.PI / 2],
  ] as const) {
    const arcLen = (Math.PI / 2) * rr;
    const n = Math.max(1, Math.round(arcLen / pitch));
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((Math.PI / 2) * i) / n;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, bump, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Rectangular stamp: fills the ring between an outer rounded rect and an inner hole. */
export function ringPlate(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  ring: string,
  inner: string,
  lw = 9,
): void {
  ctx.save();
  ctx.fillStyle = ring;
  roundRectPath(ctx, x - lw, y - lw, w + lw * 2, h + lw * 2, r + lw);
  ctx.fill();
  ctx.fillStyle = inner;
  roundRectPath(ctx, x - 1, y - 1, w + 2, h + 2, Math.max(0, r - 1));
  ctx.fill();
  ctx.restore();
}

/** Patch of paper with a torn, irregular edge. Deterministic per seed. */
export function tornPaper(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string | CanvasGradient,
  seed: string,
  rot = 0,
  shadow = 'rgba(24,26,30,0.16)',
): void {
  const rand = seeded(seed);
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(rot);
  const hw = w / 2;
  const hh = h / 2;
  const pts: [number, number][] = [];
  const stepX = Math.max(10, w / 9);
  const stepY = Math.max(8, h / 6);
  for (let px = -hw; px <= hw; px += stepX) pts.push([px, -hh + (rand() - 0.5) * 5]);
  for (let py = -hh; py <= hh; py += stepY) pts.push([hw + (rand() - 0.5) * 5, py]);
  for (let px = hw; px >= -hw; px -= stepX) pts.push([px, hh + (rand() - 0.5) * 5]);
  for (let py = hh; py >= -hh; py -= stepY) pts.push([-hw + (rand() - 0.5) * 5, py]);
  const trace = () => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
  };
  if (shadow) {
    ctx.save();
    ctx.translate(1.5, 3);
    ctx.fillStyle = shadow;
    trace();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = fill;
  trace();
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Marker sketches                                                     */
/* ------------------------------------------------------------------ */

/** Slightly wonky hand-drawn star outline. */
export function handStar(ctx: Ctx, cx: number, cy: number, R: number, color: string, lw = 2.4, rot = -Math.PI / 2): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 11; i++) {
    const rr = i % 2 === 0 ? R : R * 0.46;
    const a = rot + (i * Math.PI) / 5 + Math.sin(i * 2.3) * 0.05;
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

/** Loose hand-drawn spiral. */
export function spiral(ctx: Ctx, cx: number, cy: number, R: number, color: string, lw = 2, turns = 2.4): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const steps = 56;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * Math.PI * 2 * turns + 0.4;
    const rr = R * (0.12 + 0.88 * t);
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

/** Rolling wave / squiggle line used as marker underline or doodle border. */
export function squiggle(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  amp: number,
  waves: number,
  color: string,
  lw = 2,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const steps = Math.max(16, Math.round(waves * 14));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x + w * t;
    const py = y + Math.sin(t * waves * Math.PI * 2) * amp;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

/** Small round doodle face: dots for eyes, curved smile, blushing cheeks. */
export function doodleFace(ctx: Ctx, cx: number, cy: number, r: number, ink: string, blush = 'rgba(240,130,150,0.55)', ring?: string): void {
  ctx.save();
  if (ring) {
    ctx.fillStyle = ring;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = ink;
  for (const dx of [-0.34, 0.34]) {
    ctx.beginPath();
    ctx.arc(cx + dx * r, cy - r * 0.1, Math.max(0.8, r * 0.1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(0.9, r * 0.1);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.04, r * 0.3, 0.25, Math.PI - 0.25);
  ctx.stroke();
  ctx.fillStyle = blush;
  for (const dx of [-0.52, 0.52]) {
    ctx.beginPath();
    ctx.ellipse(cx + dx * r, cy + r * 0.22, r * 0.16, r * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Vinyl record with grooves and a coloured centre label. */
export function vinyl(ctx: Ctx, cx: number, cy: number, r: number, ink: string, label: string, hole: string, shine = 'rgba(255,255,255,0.22)'): void {
  ctx.save();
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = shine;
  ctx.lineWidth = Math.max(0.8, r * 0.02);
  for (const k of [0.92, 0.84, 0.76, 0.68, 0.6, 0.52]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * k, 0, Math.PI * 2);
    ctx.stroke();
  }
  // specular wedges
  for (const base of [-2.3, 0.84]) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = shine;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r * 0.98, base - 0.24, base + 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = label;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = withAlpha(hole, 0.35);
  ctx.lineWidth = Math.max(0.8, r * 0.025);
  for (const k of [0.28, 0.22]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * k, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = hole;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Pointed leaf shape. */
export function leaf(ctx: Ctx, cx: number, cy: number, len: number, wid: number, color: string, rot = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-len / 2, 0);
  ctx.quadraticCurveTo(0, -wid, len / 2, 0);
  ctx.quadraticCurveTo(0, wid, -len / 2, 0);
  ctx.fill();
  ctx.restore();
}

/** Crisp starburst (many short points) for comic badges. */
export function burst(ctx: Ctx, cx: number, cy: number, R: number, color: string, points = 14, inner = 0.78, rot = 0, stroke?: string, lw = 2): void {
  ctx.save();
  starPath(ctx, cx, cy, R, R * inner, points, rot);
  ctx.fillStyle = color;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  ctx.restore();
}
