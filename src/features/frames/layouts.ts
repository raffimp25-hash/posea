import type { LayoutDef, LayoutId } from './types';

/**
 * All geometry is expressed in a 600px-wide design space.
 * The renderer scales the canvas so previews and exports share proportions.
 */
export const LAYOUTS: Record<LayoutId, LayoutDef> = {
  strip4: {
    id: 'strip4',
    name: 'Strip 4',
    poses: 4,
    width: 600,
    height: 1740,
    aspect: 600 / 1740,
    slots: [
      { x: 36, y: 72, w: 528, h: 380 },
      { x: 36, y: 468, w: 528, h: 380 },
      { x: 36, y: 864, w: 528, h: 380 },
      { x: 36, y: 1260, w: 528, h: 380 },
    ],
  },
  strip3: {
    id: 'strip3',
    name: 'Strip 3',
    poses: 3,
    width: 600,
    height: 1424,
    aspect: 600 / 1424,
    slots: [
      { x: 36, y: 72, w: 528, h: 408 },
      { x: 36, y: 496, w: 528, h: 408 },
      { x: 36, y: 920, w: 528, h: 408 },
    ],
  },
  grid4: {
    id: 'grid4',
    name: 'Kotak 4',
    poses: 4,
    width: 600,
    height: 820,
    aspect: 600 / 820,
    slots: [
      { x: 36, y: 114, w: 256, h: 300 },
      { x: 308, y: 114, w: 256, h: 300 },
      { x: 36, y: 430, w: 256, h: 300 },
      { x: 308, y: 430, w: 256, h: 300 },
    ],
  },
  grid6: {
    id: 'grid6',
    name: 'Kotak 6',
    poses: 6,
    width: 600,
    height: 880,
    aspect: 600 / 880,
    slots: [
      { x: 36, y: 114, w: 256, h: 218 },
      { x: 308, y: 114, w: 256, h: 218 },
      { x: 36, y: 346, w: 256, h: 218 },
      { x: 308, y: 346, w: 256, h: 218 },
      { x: 36, y: 578, w: 256, h: 218 },
      { x: 308, y: 578, w: 256, h: 218 },
    ],
  },
  magazine3: {
    id: 'magazine3',
    name: 'Majalah 3',
    poses: 3,
    width: 600,
    height: 822,
    aspect: 600 / 822,
    slots: [
      { x: 36, y: 132, w: 528, h: 384 },
      { x: 36, y: 530, w: 256, h: 174 },
      { x: 308, y: 530, w: 256, h: 174 },
    ],
  },
  polaroid1: {
    id: 'polaroid1',
    name: 'Polaroid 1',
    poses: 1,
    width: 600,
    height: 736,
    aspect: 600 / 736,
    slots: [{ x: 36, y: 36, w: 528, h: 528 }],
  },
};

export const LAYOUT_LIST: LayoutDef[] = Object.values(LAYOUTS);

export const LAYOUT_IDS = Object.keys(LAYOUTS) as LayoutId[];
