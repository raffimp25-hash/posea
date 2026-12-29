import { useEffect, useMemo, useState } from 'react';
import type { DriftWallItem } from '../../components/DriftWall';
import { renderComposition } from './engine';
import { FRAMES, layoutForFrame } from './frames';
import type { FrameDef, PaletteId } from './types';

const PREVIEW_CACHE = new Map<string, string>();
const INFLIGHT = new Map<string, Promise<string>>();

function cacheKey(frameId: string, paletteId: PaletteId, filterId: string): string {
  return `${frameId}|${paletteId}|${filterId}`;
}

export function formatFrameShape(frame: FrameDef): string {
  if (frame.primaryLayout === 'grid4') return 'Kotak 2×2';
  if (frame.primaryLayout === 'grid6') return 'Kotak 6';
  return `${frame.poses} pose`;
}

export function getCachedFramePreview(frameId: string, paletteId: PaletteId, filterId = 'original'): string | undefined {
  return PREVIEW_CACHE.get(cacheKey(frameId, paletteId, filterId));
}

export function loadFramePreview(
  frame: FrameDef,
  paletteId: PaletteId,
  filterId = 'original',
): Promise<string> {
  const effectivePalette: PaletteId = frame.palettes.includes(paletteId) ? paletteId : frame.palettes[0];
  const key = cacheKey(frame.id, effectivePalette, filterId);
  const hit = PREVIEW_CACHE.get(key);
  if (hit) return Promise.resolve(hit);

  const pending = INFLIGHT.get(key);
  if (pending) return pending;

  const task = renderComposition({
    layout: layoutForFrame(frame),
    frameId: frame.id,
    paletteId: effectivePalette,
    title: frame.sampleTitle ?? frame.name,
    filterId,
    song: { title: 'Senja di Jendela', artist: 'Posea Studio' },
    photos: null,
    layers: [],
    customFrame: null,
    demoOffset: Math.max(0, FRAMES.indexOf(frame)),
    width: 240,
  })
    .then((canvas) => {
      let url = '';
      try {
        url = canvas.toDataURL('image/webp', 0.86);
      } catch {
        url = canvas.toDataURL('image/png');
      }
      if (!url || !url.startsWith('data:image/')) {
        url = canvas.toDataURL('image/png');
      }
      PREVIEW_CACHE.set(key, url);
      return url;
    })
    .finally(() => {
      INFLIGHT.delete(key);
    });

  INFLIGHT.set(key, task);
  return task;
}

/**
 * Produces DriftWall tiles for a list of Posea frames: renders transparent PNG
 * overlays immediately on mount and streams in demo-portrait-filled composite
 * thumbnails cached in memory.
 */
export function useFrameWallItems(
  frames: FrameDef[],
  paletteId: PaletteId = 'putih',
  filterId = 'original',
): DriftWallItem[] {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const missing = frames.filter((f) => {
      const effectivePalette: PaletteId = f.palettes.includes(paletteId) ? paletteId : f.palettes[0];
      return !PREVIEW_CACHE.has(cacheKey(f.id, effectivePalette, filterId));
    });
    if (missing.length === 0) return;

    const run = async () => {
      const CONCURRENCY = 3;
      for (let i = 0; i < missing.length; i += CONCURRENCY) {
        if (cancelled) return;
        const batch = missing.slice(i, i + CONCURRENCY);
        await Promise.all(
          batch.map((f) => loadFramePreview(f, paletteId, filterId).catch(() => '')),
        );
        if (!cancelled) setTick((t) => t + 1);
      }
    };
    void run();

    return () => {
      cancelled = true;
    };
  }, [frames, paletteId, filterId]);

  return useMemo(
    () =>
      frames.map((frame) => {
        const effectivePalette: PaletteId = frame.palettes.includes(paletteId) ? paletteId : frame.palettes[0];
        const preview = PREVIEW_CACHE.get(cacheKey(frame.id, effectivePalette, filterId));
        return {
          id: frame.id,
          image: preview ?? frame.overlaySrc ?? '',
          title: frame.name,
          subtitle: `${frame.categoryLabel} · ${formatFrameShape(frame)}`,
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [frames, paletteId, filterId, tick],
  );
}
