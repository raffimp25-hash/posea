import { useEffect, useId, useRef, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { FrameBrowser } from './FrameBrowser';
import type { LayoutId, PaletteId } from '../features/frames/types';

interface FramePickerDialogProps {
  open: boolean;
  title: string;
  description?: string;
  selectedFrameId: string | null;
  paletteId?: PaletteId;
  filterId?: string;
  onSelect: (frameId: string, preferredLayout?: LayoutId) => void;
  onClose: () => void;
}

/**
 * Modal wrapper around FrameBrowser so flows outside Setup (Bilik LDR, Bareng)
 * can ask for a frame before anything else happens.
 */
export function FramePickerDialog({
  open,
  title,
  description,
  selectedFrameId,
  paletteId = 'putih',
  filterId = 'original',
  onSelect,
  onClose,
}: FramePickerDialogProps) {
  const uid = useId();
  const titleId = `${uid}-title`;
  const descId = `${uid}-desc`;
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<Element | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    restoreRef.current = typeof document !== 'undefined' ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 40);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const root = dialogRef.current;
      if (!root) return;
      const focusable = Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
      const previous = restoreRef.current;
      if (previous instanceof HTMLElement && document.contains(previous)) previous.focus();
    };
  }, [open]);

  if (!open) return null;

  const onBackdrop = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onCloseRef.current();
  };

  return createPortal(
    <div className="frame-picker-backdrop" onMouseDown={onBackdrop}>
      <div
        ref={dialogRef}
        className="frame-picker-dialog clay"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
      >
        <div className="frame-picker-head">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description && (
              <p id={descId} className="frame-picker-desc">
                {description}
              </p>
            )}
          </div>
          <button
            ref={closeRef}
            type="button"
            className="icon-btn frame-picker-close"
            onClick={() => onCloseRef.current()}
            aria-label="Tutup pilihan frame"
          >
            <X aria-hidden="true" />
          </button>
        </div>
        <div className="frame-picker-body">
          <FrameBrowser
            selectedFrameId={selectedFrameId ?? ''}
            paletteId={paletteId}
            filterId={filterId}
            onSelectFrame={(frameId, preferredLayout) => {
              onSelect(frameId, preferredLayout);
              onCloseRef.current();
            }}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
