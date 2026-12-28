import type { Rect } from './types';

export const SERIF = '"Fraunces Variable", Georgia, "Times New Roman", serif';
export const SANS = '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, sans-serif';
export const MONO = '"IBM Plex Mono", ui-monospace, "Courier New", monospace';

export function setFont(
  ctx: CanvasRenderingContext2D,
  size: number,
  weight: number | string,
  family: 'serif' | 'sans' | 'mono',
  italic = false,
): void {
  const face = family === 'serif' ? SERIF : family === 'mono' ? MONO : SANS;
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${face}`;
}

/** Shrinks the font size until the text fits maxWidth. Returns the final size. */
export function fitSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  size: number,
  weight: number | string,
  family: 'serif' | 'sans' | 'mono',
  italic = false,
  min = 9,
): number {
  let s = size;
  setFont(ctx, s, weight, family, italic);
  while (ctx.measureText(text).width > maxWidth && s > min) {
    s -= 1;
    setFont(ctx, s, weight, family, italic);
  }
  return s;
}

/** Fits text with an ellipsis at the current font. */
export function ellipsize(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

export function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  weight: number | string,
  family: 'serif' | 'sans' | 'mono',
  opts: { italic?: boolean; min?: number; color?: string; align?: CanvasTextAlign } = {},
): number {
  const s = fitSize(ctx, text, maxWidth, size, weight, family, opts.italic, opts.min ?? 9);
  if (opts.color) ctx.fillStyle = opts.color;
  ctx.textAlign = opts.align ?? 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(ellipsize(ctx, text, maxWidth), x, y);
  return s;
}

/** Text with manual letter spacing (canvas letterSpacing is not reliable everywhere). */
export function spacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  spacing: number,
  align: 'left' | 'center' | 'right' = 'left',
): number {
  const chars = [...text];
  let width = 0;
  for (const c of chars) width += ctx.measureText(c).width + spacing;
  width -= spacing;
  let cx = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  for (const c of chars) {
    ctx.fillText(c, cx, y);
    cx += ctx.measureText(c).width + spacing;
  }
  ctx.textAlign = prevAlign;
  return width;
}

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function hline(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number,
  color: string,
  width = 1,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

export function dashedLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number,
  color: string,
  width = 1,
  dash: number[] = [5, 5],
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

export function fillRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  r = 0,
): void {
  ctx.fillStyle = color;
  if (r > 0) {
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fill();
  } else {
    ctx.fillRect(x, y, w, h);
  }
}

export function strokeSlot(
  ctx: CanvasRenderingContext2D,
  slot: Rect,
  color: string,
  width = 1,
  radius = 0,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  roundRectPath(ctx, slot.x, slot.y, slot.w, slot.h, radius);
  ctx.stroke();
  ctx.restore();
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function mix(hexA: string, hexB: string, t: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** Deterministic pseudo-random helper so every export of a frame looks identical. */
export function seeded(seedText: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lines that read as newsprint body copy at a glance, without fake words. */
export function drawCopyLines(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  rows: number,
  color: string,
  rand: () => number,
  lineH = 8,
  barH = 2.4,
): void {
  for (let i = 0; i < rows; i++) {
    const w = i === rows - 1 ? width * (0.48 + rand() * 0.22) : width * (0.8 + rand() * 0.2);
    fillRect(ctx, x, y + i * lineH, w, barH, color, barH / 2);
  }
}

export function barcode(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  seedText: string,
): void {
  const rand = seeded(seedText);
  let cx = x;
  while (cx < x + w - 2) {
    const bw = 1 + Math.floor(rand() * 3) * 0.9;
    const gap = 1.2 + rand() * 2.2;
    if (cx + bw > x + w) break;
    ctx.fillStyle = color;
    ctx.fillRect(cx, y, bw, h);
    cx += bw + gap;
  }
}

export function footerTop(layout: { slots: Rect[] }): number {
  return Math.max(...layout.slots.map((s) => s.y + s.h));
}

export function compact(layout: { slots: Rect[] }): boolean {
  return layout.slots[0].y <= 80;
}

/** Italic seal used by Warung Manis. */
export function drawStamp(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  bg: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.16);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.4, r * 0.055);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = Math.max(0.7, r * 0.025);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.83, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  setFont(ctx, r * 0.2, 600, 'sans');
  ctx.fillText('SEKALI LAGI', 0, -r * 0.48);
  setFont(ctx, r * 0.48, 700, 'serif');
  ctx.fillText('Manis', 0, r * 0.02);
  setFont(ctx, r * 0.175, 500, 'mono');
  ctx.fillText('POSEA STUDIO', 0, r * 0.5);
  ctx.restore();
}

export function drawFlower(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  petal: string,
  center: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = petal;
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 5 - Math.PI / 2);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.62, r * 0.34, r * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = center;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Small loop + stem mark: the Posea studio monogram. */
export function drawMark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.8, r * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.18, r * 0.56, Math.PI * 0.18, Math.PI * 1.82);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.36, cy + r * 0.42);
  ctx.lineTo(cx + r * 0.36, cy + r * 0.42);
  ctx.stroke();
  ctx.restore();
}
