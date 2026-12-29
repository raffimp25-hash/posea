export type LayoutId = 'strip4' | 'strip3' | 'grid4' | 'grid6' | 'magazine3' | 'polaroid1';

export type FrameCategory = 'korea' | 'y2k' | 'cute' | 'aesthetic';

export type PaletteId = 'putih' | 'sage' | 'rose' | 'champagne' | 'graphite';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LayoutDef {
  id: LayoutId;
  name: string;
  poses: number;
  width: number;
  /** Design height at 600px design width. */
  height: number;
  aspect: number;
  slots: Rect[];
}

export interface Palette {
  id: PaletteId;
  name: string;
  bg: string;
  ink: string;
  sub: string;
  accent: string;
  /** Swatch colors for UI chips. */
  swatch: [string, string, string];
}

export interface FilterParams {
  grayscale?: number;
  sepia?: number;
  saturation?: number;
  contrast?: number;
  brightness?: number;
  tint?: [number, number, number, number];
  fade?: number;
}

export interface FilterDef extends FilterParams {
  id: string;
  name: string;
}

export type DrawLayer =
  | {
      id: string;
      kind: 'sticker';
      stickerId: string;
      /** Center position, normalized to canvas width and height (0..1). */
      x: number;
      y: number;
      /** Fraction of the 600px design width. */
      size: number;
      rotation: number;
      opacity: number;
    }
  | {
      id: string;
      kind: 'text';
      text: string;
      x: number;
      y: number;
      size: number;
      rotation: number;
      opacity: number;
      color: string;
      font: 'serif' | 'sans' | 'strong';
    }
  | {
      /** Optional date and/or Posea wordmark plate that can be moved like any other layer. */
      id: string;
      kind: 'stamp';
      x: number;
      y: number;
      /** Plate width as a fraction of the 600px design width. */
      size: number;
      rotation: number;
      opacity: number;
      showDate: boolean;
      showLogo: boolean;
    };

export interface SongInfo {
  title: string;
  artist: string;
}

export interface CustomFrame {
  name: string;
  dataUrl: string;
  aspect: number;
  holes: { x: number; y: number; w: number; h: number }[];
}

export interface CustomLayout extends Omit<LayoutDef, 'id'> {
  id: 'custom';
  custom: true;
}

export type AnyLayout = LayoutDef | CustomLayout;

export interface FrameDrawArgs {
  ctx: CanvasRenderingContext2D;
  W: number;
  H: number;
  D: number;
  layout: AnyLayout;
  palette: Palette;
  title: string;
  dateText: string;
  dateShort: string;
  song: SongInfo;
  frame: FrameDef;
  u: number;
  cover?: HTMLImageElement | null;
}

export interface FrameDef {
  id: string;
  name: string;
  category: FrameCategory;
  categoryLabel: string;
  blurb: string;
  poses: 3 | 4 | 6;
  layouts: LayoutId[];
  primaryLayout: LayoutId;
  palettes: PaletteId[];
  slotRadius: number;
  /** Small default title used on the sample when the user has not typed one. */
  sampleTitle: string;
  /** Path to the transparent-window WebP artwork overlay (under /public/frames/). */
  overlaySrc?: string;
  /** Intrinsic width / height aspect ratio of the WebP overlay. */
  overlayAspect?: number;
  /** Normalized (0..1) cutout slot boxes matching the transparent windows of overlaySrc. */
  overlaySlots?: Rect[];
  back: (a: FrameDrawArgs) => void;
  front?: (a: FrameDrawArgs) => void;
}
