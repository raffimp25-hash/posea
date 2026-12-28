import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Camera, Info, Trash, X } from 'lucide-react';
import { captureVideoFrame } from '../media/files';
import { BARENG_PHOTO_MAIN, compressDataUrl } from './link';

/** Original material kept in memory so a too-long link can be re-compressed harder. */
export type PhotoSource = { kind: 'file'; file: File } | { kind: 'data'; dataUrl: string };

interface PhotoPickerProps {
  photo: string | null;
  busy: boolean;
  /** Receives the chosen file; the parent compresses it and keeps the raw source. */
  onFile: (file: File) => void;
  /** Receives a compressed camera frame plus the raw frame for harder re-compression. */
  onCapture: (photo: string, source: PhotoSource) => void;
  onClear: () => void;
}

export function describeCameraError(err: unknown): string {
  const name = err instanceof DOMException || err instanceof Error ? err.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Izin kamera tidak diberikan. Tidak masalah — kamu tetap bisa memilih foto dari galeri.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'Kamera tidak ditemukan di perangkat ini. Pilih foto dari galeri, ya.';
  }
  if (name === 'NotReadableError' || name === 'AbortError') {
    return 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu, atau pilih foto dari galeri.';
  }
  return 'Kamera belum bisa dibuka di peramban ini. Pilih foto dari galeri, ya.';
}

const FILE_INPUT_ID = 'bareng-file';
const CAM_START_ID = 'bareng-cam-start';

/**
 * Photo field shared by host and guest: a visible native file input plus an
 * optional inline camera. Labels and ids stay identical in both modes so the
 * page is easy to drive in tests.
 */
export function PhotoPicker({ photo, busy, onFile, onCapture, onClear }: PhotoPickerProps) {
  const [camOpen, setCamOpen] = useState(false);
  const [camStarting, setCamStarting] = useState(false);
  const [camLive, setCamLive] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [snapping, setSnapping] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const aliveRef = useRef(true);

  const releaseStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const stopCamera = useCallback(() => {
    releaseStream();
    setCamLive(false);
    setVideoReady(false);
  }, [releaseStream]);

  // Always release the camera when the picker unmounts (compose, reset, route change).
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      releaseStream();
    };
  }, [releaseStream]);

  // Attach the stream once the live <video> is on screen.
  useEffect(() => {
    if (!camLive) return;
    const v = videoRef.current;
    const stream = streamRef.current;
    if (!v || !stream) return;
    v.srcObject = stream;
    const markReady = () => {
      if (aliveRef.current) setVideoReady(true);
    };
    v.addEventListener('loadeddata', markReady);
    const p = v.play();
    if (p) p.catch(() => undefined);
    if (v.readyState >= 2) markReady();
    return () => {
      v.removeEventListener('loadeddata', markReady);
    };
  }, [camLive]);

  const startCamera = async () => {
    if (camStarting || camLive || busy) return;
    setCamError(null);
    setVideoReady(false);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError('Peramban ini belum menyediakan akses kamera. Pilih foto dari galeri, ya.');
      return;
    }
    setCamOpen(true);
    setCamStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      if (!aliveRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      setCamStarting(false);
      setCamLive(true);
    } catch (err) {
      releaseStream();
      if (!aliveRef.current) return;
      setCamStarting(false);
      setCamLive(false);
      setCamOpen(false);
      setCamError(describeCameraError(err));
    }
  };

  const closeCamera = () => {
    if (snapping) return;
    stopCamera();
    setCamError(null);
    setCamOpen(false);
  };

  const snap = async () => {
    const v = videoRef.current;
    if (!v || snapping || !camLive) return;
    setSnapping(true);
    setCamError(null);
    try {
      // captureVideoFrame mirrors the frame to match the mirrored preview.
      const raw = captureVideoFrame(v, true, 640);
      const compressed = await compressDataUrl(raw, BARENG_PHOTO_MAIN.maxDim, BARENG_PHOTO_MAIN.quality);
      if (!aliveRef.current) return;
      onCapture(compressed, { kind: 'data', dataUrl: raw });
      stopCamera();
      setCamOpen(false);
    } catch (err) {
      if (aliveRef.current) {
        setCamError(
          err instanceof Error && err.message
            ? `${err.message} Coba jepret lagi atau pilih foto dari galeri.`
            : 'Jepretan gagal diambil. Coba sekali lagi atau pilih foto dari galeri.',
        );
      }
    } finally {
      if (aliveRef.current) setSnapping(false);
    }
  };

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset right away so picking the same file again still fires a change event.
    e.target.value = '';
    if (!file) return;
    if (camOpen) closeCamera();
    onFile(file);
  };

  const approxKb = photo ? Math.max(1, Math.round((photo.length * 0.75) / 1024)) : 0;

  return (
    <div className="bareng-photo-field">
      <div className="field">
        <label className="field-label" htmlFor={FILE_INPUT_ID}>
          Pilih fotomu
        </label>
        <div className="bareng-file-row">
          <input
            id={FILE_INPUT_ID}
            className="bareng-file"
            type="file"
            accept="image/*"
            onChange={handleFile}
            disabled={busy}
            aria-describedby="bareng-photo-hint"
          />
          <button
            type="button"
            id={CAM_START_ID}
            className="btn btn-secondary bareng-cam-btn"
            onClick={() => void startCamera()}
            disabled={busy || camStarting || camOpen}
          >
            {camStarting ? <span className="spinner" aria-hidden="true" /> : <Camera aria-hidden="true" />}
            {camStarting ? 'Membuka kamera…' : 'Ambil dari kamera'}
          </button>
        </div>
        <p className="field-hint" id="bareng-photo-hint">
          Dari galeri atau kamera. Foto dikompres di perangkatmu sebelum masuk ke tautan.
        </p>
      </div>

      {photo && !camOpen && (
        <div className="bareng-photo-preview">
          <img src={photo} alt="Pratinjau fotomu" className="bareng-thumb" />
          <div className="bareng-photo-preview-copy">
            <strong>Foto siap dipakai</strong>
            <span>JPEG kecil ±{approxKb} KB. Tetap di perangkat ini sampai kamu membagikan tautannya.</span>
          </div>
          <button type="button" className="btn btn-quiet btn-sm" onClick={onClear} disabled={busy}>
            <Trash aria-hidden="true" /> Hapus
          </button>
        </div>
      )}

      {camError && !camOpen && (
        <p className="status-note" role="status">
          <Info aria-hidden="true" /> {camError}
        </p>
      )}

      {camOpen && (
        <div className="bareng-camera">
          <div className="bareng-camera-view">
            <video ref={videoRef} playsInline muted autoPlay aria-label="Pratinjau kamera" />
            {!camLive && (
              <div className="bareng-camera-wait" role="status">
                <span className="spinner" aria-hidden="true" /> Membuka kamera…
              </div>
            )}
          </div>
          {camError && (
            <p className="status-note is-error" role="alert">
              <Info aria-hidden="true" /> {camError}
            </p>
          )}
          <div className="bareng-camera-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void snap()}
              disabled={!camLive || !videoReady || snapping}
            >
              <Camera aria-hidden="true" /> {snapping ? 'Memproses jepretan…' : 'Jepret'}
            </button>
            <button type="button" className="btn btn-ghost-light" onClick={closeCamera} disabled={snapping}>
              <X aria-hidden="true" /> Tutup kamera
            </button>
          </div>
          <p className="bareng-camera-hint">Pratinjau dicerminkan seperti selfie. Kamera hanya terbuka di perangkat ini.</p>
        </div>
      )}
    </div>
  );
}
