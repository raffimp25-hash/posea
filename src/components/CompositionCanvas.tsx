import { useEffect, useRef, useState, type DependencyList } from 'react';
import { renderComposition, type RenderOptions } from '../features/frames/engine';

/**
 * Runs an async render function whenever deps change. Only the newest render is
 * painted, and while one render is in flight further changes are coalesced.
 */
export function useRenderedCanvas(render: () => Promise<HTMLCanvasElement>, deps: DependencyList, enabled = true) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const renderRef = useRef(render);
  renderRef.current = render;
  const versionRef = useRef(0);
  const startedRef = useRef(-1);
  const busyRef = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    versionRef.current += 1;

    const tick = async () => {
      if (busyRef.current) return;
      busyRef.current = true;
      try {
        while (startedRef.current !== versionRef.current) {
          const target = versionRef.current;
          startedRef.current = target;
          try {
            const out = await renderRef.current();
            if (target === versionRef.current && canvasRef.current) {
              const c = canvasRef.current;
              if (c.width !== out.width) c.width = out.width;
              if (c.height !== out.height) c.height = out.height;
              const ctx = c.getContext('2d');
              if (ctx) {
                ctx.clearRect(0, 0, c.width, c.height);
                ctx.drawImage(out, 0, 0);
              }
              setError(null);
              setLoading(false);
            }
          } catch (err) {
            if (target === versionRef.current) {
              setError(err instanceof Error ? err.message : 'Gagal menggambar pratinjau.');
              setLoading(false);
            }
          }
        }
      } finally {
        busyRef.current = false;
      }
    };
    void tick();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled]);

  return { canvasRef, loading: enabled && loading, error };
}

/** Returns a callback ref and whether the node has come near the viewport. */
export function useInView<T extends Element>(): [(node: T | null) => void, boolean] {
  const [node, setNode] = useState<T | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (!node || inView) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin: '320px 0px' },
    );
    io.observe(node);
    return () => io.disconnect();
  }, [node, inView]);

  return [setNode, inView];
}

export type CompositionBase = Omit<RenderOptions, 'width'>;

interface Props {
  options: CompositionBase;
  width: number;
  label: string;
  className?: string;
  /** Wait until the canvas approaches the viewport before rendering. */
  lazy?: boolean;
  debounceMs?: number;
}

export function CompositionCanvas({ options, width, label, className, lazy = true, debounceMs = 0 }: Props) {
  const [inViewRef, inView] = useInView<HTMLCanvasElement>();
  const enabled = !lazy || inView;

  const { canvasRef, error } = useRenderedCanvas(
    async () => {
      if (debounceMs > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, debounceMs));
      }
      return renderComposition({ ...options, width });
    },
    [
      options.frameId,
      options.paletteId,
      options.title,
      options.filterId,
      options.layout.id,
      options.layout.height,
      options.layout.width,
      options.layout.slots.length,
      options.photos,
      options.customFrame,
      options.layers,
      options.selectedLayerId,
      options.song.title,
      options.song.artist,
      options.songCover,
      options.demoOffset,
      width,
      debounceMs,
    ],
    enabled,
  );

  return (
    <canvas
      ref={(node) => {
        canvasRef.current = node;
        inViewRef(node);
      }}
      className={className ?? 'canvas-frame'}
      style={{ aspectRatio: `${options.layout.width} / ${options.layout.height}` }}
      role="img"
      aria-label={error ? `Pratinjau gagal dimuat: ${error}` : label}
    />
  );
}
