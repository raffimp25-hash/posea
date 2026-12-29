import { useId, useState } from 'react';
import { Frame, Info, RefreshCw } from 'lucide-react';
import { CompositionCanvas } from './CompositionCanvas';
import { FramePickerDialog } from './FramePickerDialog';
import { FRAME_MAP, layoutForFrame } from '../features/frames/frames';
import type { LayoutId, SongInfo } from '../features/frames/types';

const SAMPLE_SONG: SongInfo = { title: 'Lo-fi Posea', artist: 'Posea Studio' };
const EMPTY_LAYERS: never[] = [];

interface FramePickFieldProps {
  frameId: string | null;
  onChange: (frameId: string, layoutId?: LayoutId) => void;
  label?: string;
  hint?: string;
  emptyTitle?: string;
  emptyHint?: string;
  dialogTitle: string;
  dialogDescription?: string;
  error?: string | null;
}

/**
 * Required "pilih frame dulu" field used by Bilik LDR and Foto Bareng.
 * Shows the picked frame with a small live preview and opens the shared
 * FrameBrowser inside a modal dialog to browse all frames.
 */
export function FramePickField({
  frameId,
  onChange,
  label = 'Frame',
  hint,
  emptyTitle = 'Pilih frame dulu',
  emptyHint = 'Jumlah pose mengikuti frame yang kamu pilih.',
  dialogTitle,
  dialogDescription,
  error,
}: FramePickFieldProps) {
  const [open, setOpen] = useState(false);
  const errorId = useId();
  const frame = frameId ? FRAME_MAP[frameId] ?? null : null;
  const layout = frame ? layoutForFrame(frame) : null;
  const paletteId = frame ? (frame.palettes.includes('putih') ? 'putih' : frame.palettes[0]) : 'putih';

  return (
    <div className="frame-pick">
      <div className="frame-pick-head">
        <span className="field-label">{label}</span>
        {hint && <span className="field-hint">{hint}</span>}
      </div>

      {frame && layout ? (
        <div className="frame-pick-selected">
          <div className="frame-pick-thumb">
            <CompositionCanvas
              options={{
                layout,
                frameId: frame.id,
                paletteId,
                title: frame.sampleTitle,
                filterId: 'original',
                song: SAMPLE_SONG,
                photos: null,
                layers: EMPTY_LAYERS,
                customFrame: null,
              }}
              width={132}
              label={`Frame terpilih ${frame.name}`}
            />
          </div>
          <div className="frame-pick-meta">
            <strong>{frame.name}</strong>
            <span>
              {frame.categoryLabel} · {layout.slots.length} pose · {layout.name}
            </span>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}>
            <RefreshCw aria-hidden="true" />
            Ganti frame
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="frame-pick-empty"
          onClick={() => setOpen(true)}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? errorId : undefined}
        >
          <Frame aria-hidden="true" />
          <span>
            <strong>{emptyTitle}</strong>
            <small>{emptyHint}</small>
          </span>
        </button>
      )}

      {error && (
        <p className="frame-pick-error" id={errorId} role="alert">
          <Info aria-hidden="true" />
          {error}
        </p>
      )}

      <FramePickerDialog
        open={open}
        title={dialogTitle}
        description={dialogDescription}
        selectedFrameId={frameId}
        paletteId={paletteId}
        onSelect={(nextFrameId, layoutId) => {
          onChange(nextFrameId, layoutId);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}
