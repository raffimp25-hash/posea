import { create } from 'zustand';
import { LAYOUTS } from '../features/frames/layouts';
import { DEFAULT_FRAME_ID, FRAMES, FRAME_MAP, framesForLayout, layoutForFrame } from '../features/frames/frames';
import type { AnyLayout, CustomFrame, DrawLayer, LayoutId, PaletteId } from '../features/frames/types';
import { makeCustomLayout } from '../features/frames/custom';

export type LayoutChoice = LayoutId | 'custom';
export type StampPart = 'date' | 'logo';

export interface SessionState {
  layoutId: LayoutChoice;
  frameId: string;
  paletteId: PaletteId;
  title: string;
  filterId: string;
  countdown: 3 | 5 | 8;
  songTitle: string;
  songArtist: string;
  /** Optional uploaded song cover (data URL) for the Lagu Pilihan frame. */
  songCover: string | null;
  customFrame: CustomFrame | null;
  photos: string[];
  /** Pre-shutter Live Photo frames captured right before each pose (per slot index). */
  liveClips: string[][];
  livePhotoOn: boolean;
  layers: DrawLayer[];
  selectedLayerId: string | null;
  past: DrawLayer[][];
  future: DrawLayer[][];
  resultName: string;

  setLayout: (id: LayoutId) => void;
  setFrame: (id: string) => void;
  setPalette: (id: PaletteId) => void;
  setTitle: (v: string) => void;
  setFilter: (id: string) => void;
  setCountdown: (v: 3 | 5 | 8) => void;
  setLivePhotoOn: (v: boolean) => void;
  setSong: (title: string, artist: string) => void;
  setSongCover: (dataUrl: string | null) => void;
  applyCustomFrame: (custom: CustomFrame) => void;
  useCustomLayout: () => void;
  removeCustomFrame: () => void;
  setPhotos: (photos: string[], clips?: string[][]) => void;
  setLiveClip: (index: number, frames: string[]) => void;
  replacePhoto: (index: number, dataUrl: string, clip?: string[]) => void;
  /** Swaps two pose photos in place; ignored when an index is missing or identical. */
  swapPhotos: (a: number, b: number) => void;
  clearPhotos: () => void;
  setResultName: (name: string) => void;

  addSticker: (stickerId: string) => void;
  addText: (text: string, color: string, font: 'serif' | 'sans' | 'strong') => void;
  /** Adds or flips the date / Posea logo on the single stamp plate layer. */
  toggleStamp: (part: StampPart) => void;
  selectLayer: (id: string | null) => void;
  checkpoint: () => void;
  updateLayer: (id: string, patch: Partial<DrawLayer>) => void;
  removeLayer: (id: string) => void;
  duplicateLayer: (id: string) => void;
  moveLayer: (id: string, dir: -1 | 1) => void;
  undo: () => void;
  redo: () => void;
}

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID().slice(0, 8);
  return Math.random().toString(36).slice(2, 10);
}

function pushPast(state: SessionState, layers: DrawLayer[]): Pick<SessionState, 'past' | 'future'> {
  return { past: [...state.past.slice(-29), layers], future: [] };
}

export const useSession = create<SessionState>((set, get) => ({
  layoutId: FRAME_MAP[DEFAULT_FRAME_ID].primaryLayout,
  frameId: DEFAULT_FRAME_ID,
  paletteId: 'putih',
  title: '',
  filterId: 'original',
  countdown: 3,
  songTitle: '',
  songArtist: '',
  songCover: null,
  customFrame: null,
  photos: [],
  liveClips: [],
  livePhotoOn: true,
  layers: [],
  selectedLayerId: null,
  past: [],
  future: [],
  resultName: '',

  setLayout: (id) => {
    const state = get();
    const compatible = framesForLayout(id);
    const keep = compatible.find((f) => f.id === state.frameId) ?? compatible[0];
    const frame = keep ?? FRAME_MAP[DEFAULT_FRAME_ID] ?? FRAMES[0];
    const paletteId = frame.palettes.includes(state.paletteId) ? state.paletteId : frame.palettes[0];
    set({ layoutId: frame.primaryLayout, frameId: frame.id, paletteId });
  },

  setFrame: (id) => {
    const frame = FRAME_MAP[id];
    if (!frame) return;
    const state = get();
    set({
      frameId: id,
      layoutId: frame.primaryLayout,
      paletteId: frame.palettes.includes(state.paletteId) ? state.paletteId : frame.palettes[0],
    });
  },

  setPalette: (id) => set({ paletteId: id }),
  setTitle: (v) => set({ title: v.slice(0, 28) }),
  setFilter: (id) => set({ filterId: id }),
  setCountdown: (v) => set({ countdown: v }),
  setLivePhotoOn: (v) => set({ livePhotoOn: v }),
  setSong: (title, artist) => set({ songTitle: title.slice(0, 44), songArtist: artist.slice(0, 32) }),
  setSongCover: (dataUrl) => set({ songCover: dataUrl ? dataUrl : null }),

  applyCustomFrame: (custom) => set({ customFrame: custom, layoutId: 'custom' }),

  useCustomLayout: () => {
    if (get().customFrame) set({ layoutId: 'custom' });
  },

  removeCustomFrame: () => {
    const state = get();
    const next: Partial<SessionState> = { customFrame: null };
    if (state.layoutId === 'custom') {
      const frame = FRAME_MAP[state.frameId] ?? FRAME_MAP[DEFAULT_FRAME_ID] ?? FRAMES[0];
      next.layoutId = frame.primaryLayout;
      next.frameId = frame.id;
      next.paletteId = frame.palettes.includes(state.paletteId) ? state.paletteId : frame.palettes[0];
    }
    set(next);
  },

  setPhotos: (photos, clips) =>
    set((state) => ({
      photos: photos.slice(0, 8),
      liveClips: clips !== undefined ? clips.slice(0, 8) : state.liveClips.slice(0, 8),
      layers: [],
      selectedLayerId: null,
      past: [],
      future: [],
    })),

  setLiveClip: (index, frames) =>
    set((state) => {
      if (index < 0 || index >= 8) return state;
      const liveClips = [...state.liveClips];
      liveClips[index] = frames.slice(0, 16);
      return { liveClips };
    }),

  replacePhoto: (index, dataUrl, clip) =>
    set((state) => {
      const photos = [...state.photos];
      photos[index] = dataUrl;
      const liveClips = [...state.liveClips];
      liveClips[index] = clip ? clip.slice(0, 16) : [];
      return { photos, liveClips };
    }),

  swapPhotos: (a, b) => {
    if (a === b) return;
    const state = get();
    if (a < 0 || b < 0 || a >= state.photos.length || b >= state.photos.length) return;
    const photos = [...state.photos];
    [photos[a], photos[b]] = [photos[b], photos[a]];
    const liveClips = [...state.liveClips];
    while (liveClips.length < photos.length) liveClips.push([]);
    [liveClips[a], liveClips[b]] = [liveClips[b], liveClips[a]];
    set({ photos, liveClips });
  },

  clearPhotos: () => set({ photos: [], liveClips: [], layers: [], selectedLayerId: null, past: [], future: [], resultName: '' }),

  setResultName: (name) => set({ resultName: name.slice(0, 48) }),

  addSticker: (stickerId) => {
    const state = get();
    const n = state.layers.length;
    const layer: DrawLayer = {
      id: newId(),
      kind: 'sticker',
      stickerId,
      x: 0.5 + ((n % 4) - 1.5) * 0.07,
      y: 0.46 + ((n % 3) - 1) * 0.09,
      size: 0.22,
      rotation: n % 2 === 0 ? -6 : 6,
      opacity: 1,
    };
    set({ ...pushPast(state, state.layers), layers: [...state.layers, layer], selectedLayerId: layer.id });
  },

  addText: (text, color, font) => {
    const trimmed = text.trim().slice(0, 46);
    if (!trimmed) return;
    const state = get();
    const layer: DrawLayer = {
      id: newId(),
      kind: 'text',
      text: trimmed,
      x: 0.5,
      y: 0.44 + ((state.layers.length % 3) - 1) * 0.06,
      size: 0.085,
      rotation: 0,
      opacity: 1,
      color,
      font,
    };
    set({ ...pushPast(state, state.layers), layers: [...state.layers, layer], selectedLayerId: layer.id });
  },

  toggleStamp: (part) => {
    const state = get();
    const index = state.layers.findIndex((l) => l.kind === 'stamp');
    if (index < 0) {
      const layer: DrawLayer = {
        id: newId(),
        kind: 'stamp',
        x: 0.5,
        y: 0.94,
        size: 0.46,
        rotation: 0,
        opacity: 1,
        showDate: part === 'date',
        showLogo: part === 'logo',
      };
      set({ ...pushPast(state, state.layers), layers: [...state.layers, layer], selectedLayerId: layer.id });
      return;
    }
    const current = state.layers[index];
    if (current.kind !== 'stamp') return;
    const showDate = part === 'date' ? !current.showDate : current.showDate;
    const showLogo = part === 'logo' ? !current.showLogo : current.showLogo;
    if (!showDate && !showLogo) {
      // Both parts off: the plate disappears entirely (undo brings it back).
      set({
        ...pushPast(state, state.layers),
        layers: state.layers.filter((_, i) => i !== index),
        selectedLayerId: state.selectedLayerId === current.id ? null : state.selectedLayerId,
      });
      return;
    }
    set({
      ...pushPast(state, state.layers),
      layers: state.layers.map((l, i) => (i === index ? { ...current, showDate, showLogo } : l)),
    });
  },

  selectLayer: (id) => set({ selectedLayerId: id }),

  checkpoint: () => {
    const state = get();
    set(pushPast(state, state.layers));
  },

  updateLayer: (id, patch) =>
    set((state) => ({
      layers: state.layers.map((l) => (l.id === id ? ({ ...l, ...patch } as DrawLayer) : l)),
    })),

  removeLayer: (id) => {
    const state = get();
    if (!state.layers.some((l) => l.id === id)) return;
    set({
      ...pushPast(state, state.layers),
      layers: state.layers.filter((l) => l.id !== id),
      selectedLayerId: state.selectedLayerId === id ? null : state.selectedLayerId,
    });
  },

  duplicateLayer: (id) => {
    const state = get();
    const src = state.layers.find((l) => l.id === id);
    if (!src) return;
    const copy: DrawLayer = {
      ...src,
      id: newId(),
      x: Math.min(0.94, src.x + 0.04),
      y: Math.min(0.94, src.y + 0.04),
    };
    set({ ...pushPast(state, state.layers), layers: [...state.layers, copy], selectedLayerId: copy.id });
  },

  moveLayer: (id, dir) => {
    const state = get();
    const index = state.layers.findIndex((l) => l.id === id);
    const target = index + dir;
    if (index < 0 || target < 0 || target >= state.layers.length) return;
    const layers = [...state.layers];
    [layers[index], layers[target]] = [layers[target], layers[index]];
    set({ ...pushPast(state, state.layers), layers });
  },

  undo: () => {
    const state = get();
    if (state.past.length === 0) return;
    const previous = state.past[state.past.length - 1];
    set({
      past: state.past.slice(0, -1),
      future: [state.layers, ...state.future].slice(0, 30),
      layers: previous,
      selectedLayerId: previous.some((l) => l.id === state.selectedLayerId) ? state.selectedLayerId : null,
    });
  },

  redo: () => {
    const state = get();
    if (state.future.length === 0) return;
    const next = state.future[0];
    set({
      past: [...state.past, state.layers],
      future: state.future.slice(1),
      layers: next,
      selectedLayerId: next.some((l) => l.id === state.selectedLayerId) ? state.selectedLayerId : null,
    });
  },
}));

/** Finds the first date/logo stamp plate layer, if any. */
export function selectStampLayer(layers: DrawLayer[]): Extract<DrawLayer, { kind: 'stamp' }> | null {
  for (const l of layers) {
    if (l.kind === 'stamp') return l;
  }
  return null;
}

/** Reactive summary of the stamp plate for UI toggles. */
export function selectStampState(layers: DrawLayer[]): { hasStamp: boolean; showDate: boolean; showLogo: boolean } {
  const stamp = selectStampLayer(layers);
  return { hasStamp: !!stamp, showDate: stamp?.showDate ?? false, showLogo: stamp?.showLogo ?? false };
}

/** Resolves the active layout, matching exact PNG overlay cutout geometry or custom uploaded PNG. */
export function resolveLayout(
  state: Pick<SessionState, 'layoutId' | 'customFrame'> & { frameId?: string },
): AnyLayout {
  if (state.layoutId === 'custom' && state.customFrame) return makeCustomLayout(state.customFrame);
  const frame = (state.frameId ? FRAME_MAP[state.frameId] : undefined) ?? FRAMES[0];
  if (frame?.overlayAspect && frame.overlaySlots?.length) {
    return layoutForFrame(frame);
  }
  return LAYOUTS[(state.layoutId === 'custom' ? 'strip4' : state.layoutId) as LayoutId];
}

/** Picks the right frame object for rendering (custom PNG or a built-in frame). */
export function resolveFrameId(state: Pick<SessionState, 'layoutId' | 'frameId'>): string {
  return state.layoutId === 'custom' ? 'custom' : state.frameId;
}
