import { useId, useMemo, useState, type PointerEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Search, X } from 'lucide-react';
import { CompositionCanvas } from './CompositionCanvas';
import { springGlass, springSnappy } from './Motion';
import { CATEGORIES, FRAMES, layoutForFrame } from '../features/frames/frames';
import { PALETTES } from '../features/frames/palettes';
import type { FrameCategory, LayoutId, PaletteId, SongInfo } from '../features/frames/types';

const SAMPLE_SONG: SongInfo = { title: 'Senja di Jendela', artist: 'Posea Studio' };

interface FrameBrowserProps {
  selectedFrameId: string;
  currentLayoutId?: LayoutId;
  paletteId: PaletteId;
  filterId: string;
  onSelectFrame: (frameId: string, preferredLayout?: LayoutId) => void;
  compact?: boolean;
}

export type FrameShapeFilter = 'all' | 'strip3' | 'strip4' | 'grid4' | 'grid6';

const SHAPE_NAMES: Record<Exclude<FrameShapeFilter, 'all'>, string> = {
  strip3: 'Strip 3',
  strip4: 'Strip 4',
  grid4: 'Kotak 2×2',
  grid6: 'Kotak 6',
};

export function FrameBrowser({
  selectedFrameId,
  paletteId,
  filterId,
  onSelectFrame,
  compact = false,
}: FrameBrowserProps) {
  const uid = useId();
  const [shapeFilter, setShapeFilter] = useState<FrameShapeFilter>('all');
  const [category, setCategory] = useState<FrameCategory | 'semua'>('semua');
  const [query, setQuery] = useState('');

  const shapeCounts = useMemo(
    () => ({
      strip3: FRAMES.filter((f) => f.primaryLayout === 'strip3').length,
      strip4: FRAMES.filter((f) => f.primaryLayout === 'strip4').length,
      grid4: FRAMES.filter((f) => f.primaryLayout === 'grid4').length,
      grid6: FRAMES.filter((f) => f.primaryLayout === 'grid6').length,
    }),
    [],
  );

  const scopedFrames = useMemo(
    () => (shapeFilter === 'all' ? FRAMES : FRAMES.filter((f) => f.primaryLayout === shapeFilter)),
    [shapeFilter],
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { semua: scopedFrames.length };
    for (const f of scopedFrames) {
      counts[f.category] = (counts[f.category] ?? 0) + 1;
    }
    return counts;
  }, [scopedFrames]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedFrames.filter((f) => {
      if (category !== 'semua' && f.category !== category) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.categoryLabel.toLowerCase().includes(q) ||
        f.blurb.toLowerCase().includes(q)
      );
    });
  }, [category, query, scopedFrames]);

  const resetFilters = () => {
    setQuery('');
    setCategory('semua');
    setShapeFilter('all');
  };

  const trackSpecular = (e: PointerEvent<HTMLButtonElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    el.style.setProperty('--gx', `${(((e.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`);
    el.style.setProperty('--gy', `${(((e.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`);
  };

  const shapeOptions: { id: FrameShapeFilter; label: string }[] = [
    { id: 'all', label: `Semua (${FRAMES.length})` },
    { id: 'strip3', label: `Strip 3 (${shapeCounts.strip3})` },
    { id: 'strip4', label: `Strip 4 (${shapeCounts.strip4})` },
    { id: 'grid4', label: `Kotak 2×2 (${shapeCounts.grid4})` },
    { id: 'grid6', label: `Kotak 6 (${shapeCounts.grid6})` },
  ];

  return (
    <div className="fb-wrap">
      <div className="fb-toolbar">
        <div className="fb-search-row">
          <div className="fb-search-box">
            <Search className="fb-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="fb-search-input"
              placeholder="Cari frame (mis. denim, y2k, korea, cute…)"
              aria-label="Cari frame berdasarkan nama atau gaya"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoComplete="off"
            />
            {query && (
              <button
                type="button"
                className="fb-search-clear"
                onClick={() => setQuery('')}
                aria-label="Hapus pencarian frame"
              >
                <X aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="fb-layout-row" role="group" aria-label="Saring frame menurut bentuk dan jumlah pose">
          {shapeOptions.map((opt) => {
            const active = shapeFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                className="fb-layout-pill"
                aria-pressed={active}
                onClick={() => setShapeFilter(opt.id)}
              >
                {active && (
                  <motion.span
                    layoutId={`fb-layout-${uid}`}
                    className="fb-layout-pill-bg"
                    transition={springSnappy}
                    aria-hidden="true"
                  />
                )}
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="fb-cats" role="group" aria-label="Kategori frame">
          {CATEGORIES.map((c) => {
            const count = categoryCounts[c.id] ?? 0;
            const active = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                className="fb-cat-btn"
                aria-pressed={active}
                onClick={() => setCategory(c.id)}
              >
                {active && (
                  <motion.span
                    layoutId={`fb-cat-${uid}`}
                    className="fb-cat-pill"
                    transition={springSnappy}
                    aria-hidden="true"
                  />
                )}
                <span>{c.label}</span>
                <span className="fb-cat-count">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="fb-status-line">
          <span>
            Menampilkan {filtered.length} dari {scopedFrames.length} frame
            {shapeFilter !== 'all' ? ` · ${SHAPE_NAMES[shapeFilter]}` : ''}
          </span>
          {(query || category !== 'semua' || shapeFilter !== 'all') && (
            <button type="button" className="btn btn-quiet btn-sm" onClick={resetFilters}>
              Reset saringan
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="fb-empty clay-inset">
          <p>Tidak ada frame yang cocok dengan kombinasi saringanmu.</p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
            Tampilkan semua frame
          </button>
        </div>
      ) : (
        <div
          className="fb-grid"
          style={compact ? { maxHeight: '44vh', gridTemplateColumns: 'repeat(auto-fill, minmax(134px, 1fr))' } : undefined}
          role="group"
          aria-label="Galeri pilihan frame"
        >
          {filtered.map((frame, index) => {
            const selected = frame.id === selectedFrameId;
            const frameLayout = layoutForFrame(frame);
            const previewPaletteId: PaletteId = frame.palettes.includes(paletteId) ? paletteId : frame.palettes[0];
            const shapeBadge =
              frame.primaryLayout === 'grid4'
                ? 'Kotak 2×2'
                : frame.primaryLayout === 'grid6'
                  ? 'Kotak 6'
                  : `${frame.poses} pose`;

            return (
              <motion.button
                key={frame.id}
                type="button"
                className={`fb-card lg-interactive-card${selected ? ' is-selected' : ''}`}
                aria-pressed={selected}
                onPointerMove={trackSpecular}
                onClick={() => onSelectFrame(frame.id, frame.primaryLayout)}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.975 }}
                transition={springGlass}
                title={frame.blurb}
              >
                <span className="fb-card-art">
                  <CompositionCanvas
                    options={{
                      layout: frameLayout,
                      frameId: frame.id,
                      paletteId: previewPaletteId,
                      title: frame.sampleTitle,
                      filterId,
                      song: SAMPLE_SONG,
                      photos: null,
                      layers: [],
                      customFrame: null,
                      demoOffset: index,
                    }}
                    width={220}
                    lazy
                    label={`Pratinjau frame ${frame.name}`}
                  />
                  <AnimatePresence>
                    {selected && (
                      <motion.span
                        className="fb-card-check"
                        initial={{ scale: 0.4, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.4, opacity: 0 }}
                        transition={springSnappy}
                        aria-hidden="true"
                      >
                        <Check />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>

                <span className="fb-card-body">
                  <span className="fb-card-title">{frame.name}</span>
                  <span className="fb-card-meta">
                    {frame.categoryLabel} · {shapeBadge}
                  </span>
                  <span className="fb-card-swatches" aria-hidden="true">
                    {frame.palettes.map((pid) => (
                      <span key={pid} style={{ background: PALETTES[pid].swatch[0] }} />
                    ))}
                  </span>
                </span>
              </motion.button>
            );
          })}
        </div>
      )}
    </div>
  );
}
