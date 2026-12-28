import { useEffect, useId, useState } from 'react';
import { motion } from 'motion/react';
import { springGlass, springSnappy } from './Motion';
import { FILTERS } from '../features/frames/filters';
import { renderFilterPreview } from '../features/frames/engine';

const cache = new Map<string, string>();
const pending = new Map<string, Promise<string>>();

function loadPreview(id: string): Promise<string> {
  const hit = cache.get(id);
  if (hit) return Promise.resolve(hit);
  let p = pending.get(id);
  if (!p) {
    p = renderFilterPreview(id, 92)
      .then((url) => {
        cache.set(id, url);
        pending.delete(id);
        return url;
      })
      .catch(() => {
        pending.delete(id);
        return '';
      });
    pending.set(id, p);
  }
  return p;
}

interface Props {
  value: string;
  onChange: (id: string) => void;
  label?: string;
}

/** Filter tiles with real pixel-pipeline thumbnails, so the picker matches exports. */
export function FilterPicker({ value, onChange, label = 'Filter foto' }: Props) {
  const uid = useId();
  const [previews, setPreviews] = useState<Record<string, string>>(() => Object.fromEntries(cache));

  useEffect(() => {
    let alive = true;
    // Load a few at a time so opening the picker never blocks the page.
    (async () => {
      for (const f of FILTERS) {
        if (cache.has(f.id)) continue;
        const url = await loadPreview(f.id);
        if (!alive) return;
        if (url) setPreviews((prev) => ({ ...prev, [f.id]: url }));
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="filter-grid" role="group" aria-label={label}>
      {FILTERS.map((f) => {
        const active = value === f.id;
        return (
          <motion.button
            key={f.id}
            type="button"
            className="filter-tile"
            aria-pressed={active}
            onClick={() => onChange(f.id)}
            title={f.name}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.95 }}
            transition={springGlass}
          >
            <span className="filter-tile-art">
              {previews[f.id] ? (
                <img src={previews[f.id]} alt="" width={92} height={98} loading="lazy" decoding="async" />
              ) : (
                <span className="filter-tile-skeleton" aria-hidden="true" />
              )}
              {active && (
                <motion.span
                  layoutId={`filter-active-ring-${uid}`}
                  className="filter-active-ring"
                  transition={springSnappy}
                  aria-hidden="true"
                />
              )}
            </span>
            <span className="filter-tile-name">{f.name}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
