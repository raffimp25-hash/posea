import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CameraOff,
  Check,
  Clapperboard,
  Download,
  FlipHorizontal2,
  Hand,
  Info,
  Pause,
  Play,
  RectangleHorizontal,
  RectangleVertical,
  RefreshCw,
  RotateCcw,
  Share2,
  Square,
  TriangleAlert,
  Video,
} from 'lucide-react';
import { usePageTitle } from '../components/Logo';
import { EASE_OUT, springSnappy } from '../components/Motion';
import { celebrate } from '../lib/celebrate';
import {
  EXPORT_IMAGE_MIME,
  EXPORT_IMAGE_QUALITY,
  canvasToBlob,
  canShareFiles,
  requestSaveTarget,
  safeFilename,
  saveWithTarget,
  shareFile,
} from '../features/export/exporters';
import { createHandTracker, type HandTracker } from '../features/vision/mediapipe';
import { isWebAudioAvailable, LO_FI_CREDIT, LO_FI_TITLE, startLoFi, type LoFiHandle } from '../features/blur/audio';
import { detectPeace, GESTURE_INTERVAL_MS } from '../features/blur/gesture';
import {
  BLUR_FILTER,
  CAPTURE_SIZE,
  composeNewspaper,
  drawVideoCover,
  fileDateStamp,
  headlineFor,
  poseWord,
  PREVIEW_SIZE,
  SHARP_FILTER,
  supportsCanvasFilter,
  type BlurOrientation,
  type PoseTag,
} from '../features/blur/compose';
import '../styles/blur.css';

type Mode = 'photo' | 'video';
type CameraState = 'idle' | 'starting' | 'live' | 'error';
type Busy = 'idle' | 'counting' | 'composing';
type NoteTone = 'info' | 'ok' | 'error';

interface Note {
  tone: NoteTone;
  text: string;
}

interface Pose {
  dataUrl: string;
  tag: PoseTag;
}

interface PhotoResult {
  kind: 'photo';
  url: string;
  blob: Blob;
  width: number;
  height: number;
  orientation: BlurOrientation;
  tags: [PoseTag, PoseTag];
  createdAt: number;
}

interface VideoResult {
  kind: 'video';
  url: string;
  blob: Blob;
  ext: 'webm' | 'mp4';
  mime: string;
}

type Result = PhotoResult | VideoResult;

const RECORD_SECONDS = 5;
const RECORD_MS = RECORD_SECONDS * 1000;
const COUNT_STEP_MS = 720;
const RECORD_MIMES = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];

function pickRecorderMime(): string | null {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return null;
  for (const mime of RECORD_MIMES) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // Keep looking at the next candidate.
    }
  }
  return null;
}

function describeCameraError(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError' || err.name === 'SecurityError') {
      return 'Izin kamera ditolak. Izinkan akses kamera untuk situs ini lewat ikon gembok di bilah alamat, lalu tekan “Coba lagi”.';
    }
    if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError' || err.name === 'OverconstrainedError') {
      return 'Kamera tidak ditemukan di perangkat ini. Pastikan kamera terpasang atau tidak dinonaktifkan, lalu coba lagi.';
    }
    if (err.name === 'NotReadableError' || err.name === 'TrackStartError' || err.name === 'AbortError') {
      return 'Kamera sedang tidak bisa dibaca. Mungkin sedang dipakai aplikasi lain; tutup aplikasi itu lalu tekan “Coba lagi”.';
    }
    if (err.name === 'NotSupportedError') {
      return 'Peramban ini tidak menyediakan akses kamera. Coba buka lewat Chrome, Edge, atau Safari versi terbaru.';
    }
  }
  if (err instanceof TypeError) {
    return 'Kamera hanya bisa dipakai lewat koneksi aman (HTTPS) atau localhost. Buka Posea lewat alamat tersebut lalu coba lagi.';
  }
  return 'Kamera gagal dinyalakan. Periksa izin kamera di peramban lalu coba lagi.';
}

function StatusLine({ note }: { note: Note | null }) {
  if (!note) return null;
  const isError = note.tone === 'error';
  return (
    <p
      className={`status-note blur-note${note.tone === 'ok' ? ' is-ok' : isError ? ' is-error' : ''}`}
      role={isError ? 'alert' : 'status'}
    >
      {note.tone === 'ok' ? (
        <Check aria-hidden="true" />
      ) : isError ? (
        <TriangleAlert aria-hidden="true" />
      ) : (
        <Info aria-hidden="true" />
      )}
      <span>{note.text}</span>
    </p>
  );
}

export default function Blur() {
  usePageTitle('Foto Kita Blur');

  /* ---------------- state ---------------- */
  const [cameraState, setCameraState] = useState<CameraState>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('photo');
  const [orientation, setOrientation] = useState<BlurOrientation>('portrait');
  const [mirror, setMirror] = useState(true);
  const [blurred, setBlurred] = useState(false);
  const [holdActive, setHoldActive] = useState(false);
  const [gestureOn, setGestureOn] = useState(false);
  const [gestureLoading, setGestureLoading] = useState(false);
  const [gestureNote, setGestureNote] = useState<Note | null>(null);
  const [busy, setBusy] = useState<Busy>('idle');
  const [countdown, setCountdown] = useState<number | null>(null);
  const [countPose, setCountPose] = useState(0);
  const [flash, setFlash] = useState(false);
  const [poses, setPoses] = useState<Pose[]>([]);
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [captureNote, setCaptureNote] = useState<Note | null>(null);
  const [resultNote, setResultNote] = useState<Note | null>(null);
  const [shareNote, setShareNote] = useState<Note | null>(null);
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [fileName, setFileName] = useState('');
  const [musicOn, setMusicOn] = useState(false);
  const [webAudioOk] = useState(() => isWebAudioAvailable());
  const [musicNote, setMusicNote] = useState<Note | null>(() =>
    isWebAudioAvailable()
      ? null
      : {
          tone: 'info',
          text: 'Web Audio tidak tersedia di peramban ini, jadi musik tidak bisa diputar. Booth tetap bisa dipakai tanpa musik.',
        },
  );
  const [recorderMime] = useState<string | null>(() => pickRecorderMime());
  const [canvasFilterOk] = useState(() => supportsCanvasFilter());

  /* ---------------- refs ---------------- */
  const mountedRef = useRef(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraStartingRef = useRef(false);
  const runIdRef = useRef(0);
  const timersRef = useRef<Set<{ id: number; resolve: () => void }>>(new Set());
  const flashTimerRef = useRef<number | null>(null);
  const holdRef = useRef(false);
  const gestureBlurRef = useRef(false);
  const blurRef = useRef(false);
  const mirrorRef = useRef(true);
  const gestureOnRef = useRef(false);
  const gestureLoadingRef = useRef(false);
  const gestureTokenRef = useRef(0);
  const trackerRef = useRef<HandTracker | null>(null);
  const musicTokenRef = useRef(0);
  const loFiRef = useRef<LoFiHandle | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recStreamRef = useRef<MediaStream | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recMimeRef = useRef('');
  const recTimerRef = useRef<number | null>(null);
  const recTickRef = useRef<number | null>(null);
  const discardRecRef = useRef(false);
  const resultUrlRef = useRef<string | null>(null);

  const live = cameraState === 'live';
  const controlsLocked = busy !== 'idle' || recording;

  /* ---------------- small helpers ---------------- */
  const applyBlur = useCallback(() => {
    const next = holdRef.current || gestureBlurRef.current;
    if (blurRef.current !== next) {
      blurRef.current = next;
      setBlurred(next);
    }
  }, []);

  const sleep = useCallback(
    (ms: number) =>
      new Promise<void>((resolve) => {
        const entry = { id: 0, resolve };
        entry.id = window.setTimeout(() => {
          timersRef.current.delete(entry);
          resolve();
        }, ms);
        timersRef.current.add(entry);
      }),
    [],
  );

  const clearTimers = useCallback(() => {
    const entries = Array.from(timersRef.current);
    timersRef.current.clear();
    for (const entry of entries) {
      window.clearTimeout(entry.id);
      entry.resolve();
    }
  }, []);

  const stopStream = useCallback(() => {
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Already stopped.
        }
      }
    }
    const video = videoRef.current;
    if (video) {
      try {
        video.pause();
      } catch {
        // Ignore a video that never started.
      }
      try {
        video.srcObject = null;
      } catch {
        // Ignore.
      }
    }
  }, []);

  /* ---------------- unmount cleanup ---------------- */
  const cleanupAll = useCallback(() => {
    runIdRef.current += 1;
    cameraStartingRef.current = false;
    clearTimers();
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }

    // Recorder: stop timers, detach handlers, stop the canvas stream.
    discardRecRef.current = true;
    if (recTimerRef.current !== null) {
      window.clearTimeout(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (recTickRef.current !== null) {
      window.clearInterval(recTickRef.current);
      recTickRef.current = null;
    }
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.onerror = null;
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        // Already stopped.
      }
    }
    const recStream = recStreamRef.current;
    recStreamRef.current = null;
    recStream?.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // Already stopped.
      }
    });
    recChunksRef.current = [];

    // Camera tracks + rAF (the rAF effect cleans itself up too).
    stopStream();

    // Music: stop the scheduler, disconnect nodes, close the AudioContext.
    musicTokenRef.current += 1;
    loFiRef.current?.stop();
    loFiRef.current = null;

    // Gesture model: close the hand tracker.
    gestureTokenRef.current += 1;
    gestureLoadingRef.current = false;
    gestureOnRef.current = false;
    trackerRef.current?.close();
    trackerRef.current = null;

    // Result media URL.
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
  }, [clearTimers, stopStream]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanupAll();
    };
  }, [cleanupAll]);

  useEffect(() => {
    mirrorRef.current = mirror;
  }, [mirror]);

  /* ---------------- preview draw loop ---------------- */
  const drawPreview = useCallback(() => {
    const video = videoRef.current;
    const canvas = previewCanvasRef.current;
    if (!video || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const isBlur = blurRef.current;
    drawVideoCover(ctx, video, canvas.width, canvas.height, {
      mirror: mirrorRef.current,
      // Without Canvas 2D filter support the blur comes from the CSS class on the canvas.
      filter: canvasFilterOk ? (isBlur ? BLUR_FILTER : SHARP_FILTER) : null,
    });
  }, [canvasFilterOk]);

  useEffect(() => {
    if (cameraState !== 'live') return;
    let raf = 0;
    let cancelled = false;
    const tick = () => {
      if (cancelled) return;
      drawPreview();
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
    };
  }, [cameraState, drawPreview]);

  /* ---------------- camera ---------------- */
  const onCameraEnded = useCallback(() => {
    if (!mountedRef.current) return;
    runIdRef.current += 1;
    clearTimers();
    setBusy('idle');
    setCountdown(null);
    setFlash(false);
    holdRef.current = false;
    setHoldActive(false);
    gestureBlurRef.current = false;
    applyBlur();
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // Ignore; recorder state may already be inactive.
      }
    }
    stopStream();
    setCameraState('error');
    setCameraError('Kamera terputus tiba-tiba. Tutup aplikasi lain yang memakai kamera, lalu tekan “Coba lagi”.');
  }, [applyBlur, clearTimers, stopStream]);

  const startCamera = useCallback(async () => {
    if (cameraStartingRef.current || cameraState === 'live') return;
    cameraStartingRef.current = true;
    setCameraError(null);
    setCaptureNote(null);
    setCameraState('starting');
    try {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        throw new DOMException('getUserMedia tidak tersedia', 'NotSupportedError');
      }
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'user' }, width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
      } catch (firstErr) {
        if (
          firstErr instanceof DOMException &&
          (firstErr.name === 'OverconstrainedError' || firstErr.name === 'NotFoundError')
        ) {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } else {
          throw firstErr;
        }
      }
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((track) => track.stop());
        setCameraState('idle');
        return;
      }
      streamRef.current = stream;
      video.srcObject = stream;
      try {
        await video.play();
      } catch {
        // Muted inline video normally autoplays; if a browser hesitates the first rAF frames simply wait.
      }
      if (!mountedRef.current) return; // cleanupAll() in the unmount effect stops the tracks.
      stream.getVideoTracks()[0]?.addEventListener('ended', onCameraEnded);
      setCameraState('live');
    } catch (err) {
      if (!mountedRef.current) return;
      stopStream();
      setCameraState('error');
      setCameraError(describeCameraError(err));
    } finally {
      cameraStartingRef.current = false;
    }
  }, [cameraState, onCameraEnded, stopStream]);

  /* ---------------- hold-to-blur ---------------- */
  const setHold = useCallback(
    (next: boolean) => {
      if (holdRef.current === next) return;
      holdRef.current = next;
      setHoldActive(next);
      applyBlur();
    },
    [applyBlur],
  );

  const onHoldPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Pointer capture is a nice-to-have; hold still works inside the button.
    }
    setHold(true);
  };

  const onHoldPointerEnd = (e: ReactPointerEvent<HTMLButtonElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore.
    }
    setHold(false);
  };

  const onHoldKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) setHold(true);
    }
  };

  const onHoldKeyUp = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter') {
      e.preventDefault();
      setHold(false);
    }
  };

  /* ---------------- two-finger gesture ---------------- */
  const disableGesture = useCallback(
    (note: Note | null) => {
      gestureTokenRef.current += 1;
      gestureLoadingRef.current = false;
      gestureOnRef.current = false;
      gestureBlurRef.current = false;
      if (mountedRef.current) {
        setGestureOn(false);
        setGestureLoading(false);
        setGestureNote(note);
      }
      applyBlur();
    },
    [applyBlur],
  );

  const toggleGesture = async () => {
    if (gestureLoadingRef.current) return;
    if (gestureOnRef.current) {
      disableGesture(null);
      return;
    }
    gestureOnRef.current = true;
    setGestureOn(true);
    setGestureNote(null);
    // A model loaded by an earlier toggle stays warm and is reused.
    if (trackerRef.current) return;

    gestureLoadingRef.current = true;
    setGestureLoading(true);
    const token = ++gestureTokenRef.current;
    try {
      const tracker = await createHandTracker();
      gestureLoadingRef.current = false;
      if (!mountedRef.current || token !== gestureTokenRef.current || !gestureOnRef.current) {
        // Turned off or navigated away while the model was downloading.
        tracker.close();
        if (mountedRef.current) setGestureLoading(false);
        return;
      }
      trackerRef.current = tracker;
      setGestureLoading(false);
      setGestureNote({
        tone: 'info',
        text: 'Gestur siap. Angkat dua jari di depan kamera untuk membuat gambar melembut, turunkan tangan untuk tajam lagi.',
      });
    } catch {
      gestureLoadingRef.current = false;
      if (!mountedRef.current || token !== gestureTokenRef.current) return;
      disableGesture({
        tone: 'error',
        text: 'Deteksi gestur butuh internet sekali untuk memuat model. Tombol “Tahan = blur” tetap bisa dipakai.',
      });
    }
  };

  useEffect(() => {
    if (!gestureOn || cameraState !== 'live') {
      if (gestureBlurRef.current) {
        gestureBlurRef.current = false;
        applyBlur();
      }
      return;
    }
    let cancelled = false;
    let timer = 0;
    const tick = () => {
      if (cancelled) return;
      const tracker = trackerRef.current;
      const video = videoRef.current;
      if (tracker && video && !document.hidden) {
        const peace = detectPeace(video, tracker, performance.now());
        if (peace !== gestureBlurRef.current) {
          gestureBlurRef.current = peace;
          applyBlur();
        }
      }
      timer = window.setTimeout(tick, GESTURE_INTERVAL_MS);
    };
    timer = window.setTimeout(tick, 40);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [gestureOn, cameraState, applyBlur]);

  /* ---------------- music ---------------- */
  const stopMusic = useCallback(() => {
    musicTokenRef.current += 1;
    const handle = loFiRef.current;
    loFiRef.current = null;
    handle?.stop();
    if (mountedRef.current) setMusicOn(false);
  }, []);

  const toggleMusic = async () => {
    if (musicOn) {
      stopMusic();
      return;
    }
    if (!webAudioOk) {
      setMusicNote({
        tone: 'info',
        text: 'Web Audio tidak tersedia di peramban ini, jadi musik tidak bisa diputar. Booth tetap bisa dipakai tanpa musik.',
      });
      return;
    }
    const token = ++musicTokenRef.current;
    setMusicNote(null);
    try {
      const handle = await startLoFi();
      if (!mountedRef.current || token !== musicTokenRef.current) {
        handle.stop();
        return;
      }
      loFiRef.current?.stop();
      loFiRef.current = handle;
      setMusicOn(true);
    } catch {
      if (!mountedRef.current) return;
      setMusicNote({
        tone: 'info',
        text: 'Musik tidak bisa diputar di peramban ini. Booth tetap bisa dipakai tanpa musik.',
      });
    }
  };

  /* ---------------- photo capture ---------------- */
  const captureFrame = useCallback(
    (tag: PoseTag): Promise<Pose> => {
      return new Promise((resolve, reject) => {
        const video = videoRef.current;
        if (!video || !video.videoWidth || !video.videoHeight) {
          reject(new Error('Frame kamera belum siap.'));
          return;
        }
        const size = CAPTURE_SIZE[orientation];
        const canvas = document.createElement('canvas');
        canvas.width = size.width;
        canvas.height = size.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Kanvas tidak didukung peramban ini.'));
          return;
        }
        // Same mirror + filter recipe as the live preview, at export resolution.
        const filter = canvasFilterOk ? (tag === 'blur' ? BLUR_FILTER : SHARP_FILTER) : SHARP_FILTER;
        const ok = drawVideoCover(ctx, video, size.width, size.height, {
          mirror: mirrorRef.current,
          filter,
        });
        if (!ok) {
          reject(new Error('Frame kamera belum siap.'));
          return;
        }
        try {
          resolve({ dataUrl: canvas.toDataURL('image/jpeg', 0.92), tag });
        } catch {
          reject(new Error('Pose gagal disimpan di memori.'));
        }
      });
    },
    [orientation, canvasFilterOk],
  );

  const dropResultUrl = useCallback(() => {
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
  }, []);

  const resetResult = useCallback(() => {
    runIdRef.current += 1;
    clearTimers();
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
    setFlash(false);
    setCountdown(null);
    setBusy('idle');
    dropResultUrl();
    setResult(null);
    setResultNote(null);
    setShareNote(null);
    setCaptureNote(null);
  }, [clearTimers, dropResultUrl]);

  const runPhotoSequence = async () => {
    if (cameraState !== 'live' || busy !== 'idle' || recording) return;
    const runId = ++runIdRef.current;
    clearTimers();
    setCaptureNote(null);
    setResultNote(null);
    setShareNote(null);
    setPoses([]);
    dropResultUrl();
    setResult(null);
    setBusy('counting');
    const alive = () => mountedRef.current && runIdRef.current === runId;

    try {
      const shots: Pose[] = [];
      for (let i = 0; i < 2; i++) {
        for (let n = 3; n >= 1; n--) {
          if (!alive()) return;
          setCountPose(i);
          setCountdown(n);
          await sleep(COUNT_STEP_MS);
          if (!alive()) return;
        }
        setCountdown(null);
        // Blur state is sampled at the exact moment of capture.
        const tag: PoseTag = blurRef.current ? 'blur' : 'sharp';
        const pose = await captureFrame(tag);
        if (!alive()) return;
        shots.push(pose);
        setPoses([...shots]);
        setFlash(true);
        if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
        flashTimerRef.current = window.setTimeout(() => {
          flashTimerRef.current = null;
          if (mountedRef.current) setFlash(false);
        }, 180);
        await sleep(330);
        if (!alive()) return;
      }
      setFlash(false);
      setBusy('composing');
      const tags: [PoseTag, PoseTag] = [shots[0].tag, shots[1].tag];
      const createdAt = Date.now();
      const canvas = await composeNewspaper({
        photos: [shots[0].dataUrl, shots[1].dataUrl],
        tags,
        orientation,
        date: new Date(createdAt),
      });
      if (!alive()) return;
      const blob = await canvasToBlob(canvas, EXPORT_IMAGE_MIME, EXPORT_IMAGE_QUALITY);
      if (!alive()) return;
      const url = URL.createObjectURL(blob);
      dropResultUrl();
      resultUrlRef.current = url;
      setResult({
        kind: 'photo',
        url,
        blob,
        width: canvas.width,
        height: canvas.height,
        orientation,
        tags,
        createdAt,
      });
      setBusy('idle');
    } catch (err) {
      if (!alive()) return;
      setFlash(false);
      setCountdown(null);
      setBusy('idle');
      setCaptureNote({
        tone: 'error',
        text:
          err instanceof Error && err.message
            ? `Edisi blur gagal disusun: ${err.message}`
            : 'Edisi blur gagal disusun. Coba lagi.',
      });
    }
  };

  /* ---------------- video recording ---------------- */
  const finalizeRecording = useCallback(() => {
    if (recTimerRef.current !== null) {
      window.clearTimeout(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (recTickRef.current !== null) {
      window.clearInterval(recTickRef.current);
      recTickRef.current = null;
    }
    const recStream = recStreamRef.current;
    recStreamRef.current = null;
    recStream?.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // Already stopped.
      }
    });
    const chunks = recChunksRef.current;
    recChunksRef.current = [];
    const mime = recMimeRef.current || 'video/webm';
    recorderRef.current = null;
    if (!mountedRef.current || discardRecRef.current) return;
    setRecording(false);
    setRecSeconds(0);
    if (chunks.length === 0) {
      setCaptureNote({ tone: 'error', text: 'Rekaman kosong. Coba rekam lagi setelah pratinjau kamera tampil.' });
      return;
    }
    const type = mime.split(';')[0]?.trim() || 'video/webm';
    const blob = new Blob(chunks, { type });
    if (blob.size === 0) {
      setCaptureNote({ tone: 'error', text: 'Rekaman kosong. Coba rekam lagi.' });
      return;
    }
    const ext: 'webm' | 'mp4' = type === 'video/mp4' ? 'mp4' : 'webm';
    const url = URL.createObjectURL(blob);
    dropResultUrl();
    resultUrlRef.current = url;
    setCaptureNote(null);
    setResultNote(null);
    setShareNote(null);
    setResult({ kind: 'video', url, blob, ext, mime: type });
  }, [dropResultUrl]);

  const startRecording = () => {
    if (recording || busy !== 'idle' || cameraState !== 'live' || !recorderMime) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    if (typeof MediaRecorder === 'undefined') {
      setCaptureNote({ tone: 'error', text: 'Peramban ini belum mendukung rekaman video.' });
      return;
    }
    setCaptureNote(null);
    setResultNote(null);
    setShareNote(null);
    try {
      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType: recorderMime, videoBitsPerSecond: 2_500_000 });
      recStreamRef.current = stream;
      recChunksRef.current = [];
      recMimeRef.current = recorderMime;
      discardRecRef.current = false;
      recorderRef.current = recorder;
      const startedAt = performance.now();

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) recChunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        if (recorderRef.current !== recorder) return;
        discardRecRef.current = true;
        recorderRef.current = null;
        if (recTimerRef.current !== null) {
          window.clearTimeout(recTimerRef.current);
          recTimerRef.current = null;
        }
        if (recTickRef.current !== null) {
          window.clearInterval(recTickRef.current);
          recTickRef.current = null;
        }
        const s = recStreamRef.current;
        recStreamRef.current = null;
        recChunksRef.current = [];
        s?.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {
            // Already stopped.
          }
        });
        if (mountedRef.current) {
          setRecording(false);
          setRecSeconds(0);
          setCaptureNote({ tone: 'error', text: 'Rekaman gagal di tengah jalan. Coba mulai lagi.' });
        }
      };
      recorder.onstop = () => finalizeRecording();

      recorder.start(200);
      setRecording(true);
      setRecSeconds(0);
      recTimerRef.current = window.setTimeout(() => {
        recTimerRef.current = null;
        const current = recorderRef.current;
        if (current && current.state !== 'inactive') {
          try {
            current.stop();
          } catch {
            // onstop/finalize handles the rest.
          }
        }
      }, RECORD_MS);
      recTickRef.current = window.setInterval(() => {
        if (!mountedRef.current) return;
        const elapsed = Math.floor((performance.now() - startedAt) / 1000);
        setRecSeconds(Math.min(RECORD_SECONDS, Math.max(0, elapsed)));
      }, 200);
    } catch {
      const s = recStreamRef.current;
      recStreamRef.current = null;
      s?.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Already stopped.
        }
      });
      recorderRef.current = null;
      recChunksRef.current = [];
      if (mountedRef.current) {
        setRecording(false);
        setRecSeconds(0);
        setCaptureNote({
          tone: 'error',
          text: 'Rekaman tidak bisa dimulai di peramban ini. Coba muat ulang halaman lalu rekam lagi.',
        });
      }
    }
  };

  const stopRecording = () => {
    if (recTimerRef.current !== null) {
      window.clearTimeout(recTimerRef.current);
      recTimerRef.current = null;
    }
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // onstop/finalize handles the rest.
      }
    }
  };

  /* ---------------- mode / orientation / reset ---------------- */
  const shootAgain = () => {
    resetResult();
    setPoses([]);
    setFileName('');
  };

  const changeMode = (next: Mode) => {
    if (controlsLocked || next === mode) return;
    if (result) {
      shootAgain();
    } else {
      setCaptureNote(null);
      setResultNote(null);
      setShareNote(null);
      setPoses([]);
    }
    setMode(next);
  };

  const changeOrientation = (next: BlurOrientation) => {
    if (controlsLocked || next === orientation) return;
    if (result) {
      shootAgain();
    } else {
      setCaptureNote(null);
      setResultNote(null);
      setShareNote(null);
      setPoses([]);
    }
    setOrientation(next);
  };

  /* ---------------- saving & sharing ---------------- */
  const photoName = useMemo(() => {
    if (!result || result.kind !== 'photo') return '';
    const stamp = fileDateStamp(new Date(result.createdAt));
    const shape = result.orientation === 'portrait' ? 'potret' : 'landscape';
    return `${safeFilename(fileName, 'posea-foto-kita-blur')}-${shape}-${stamp}.webp`;
  }, [result, fileName]);

  const videoName = useMemo(() => {
    if (!result || result.kind !== 'video') return '';
    return `posea-foto-kita-blur-${fileDateStamp(new Date())}.${result.ext}`;
  }, [result]);

  const sharePayload = useMemo(() => {
    if (!result) return null;
    try {
      if (result.kind === 'photo') {
        if (!photoName) return null;
        return new File([result.blob], photoName, { type: EXPORT_IMAGE_MIME });
      }
      if (!videoName) return null;
      return new File([result.blob], videoName, { type: result.mime || 'video/webm' });
    } catch {
      return null;
    }
  }, [result, photoName, videoName]);

  const shareSupported = useMemo(() => (sharePayload ? canShareFiles(sharePayload) : false), [sharePayload]);

  const downloadPhoto = async () => {
    if (!result || result.kind !== 'photo' || saving || !photoName) return;
    setResultNote(null);
    setShareNote(null);
    setSaving(true);
    try {
      const target = await requestSaveTarget(photoName, 'Gambar WebP HD', EXPORT_IMAGE_MIME, '.webp');
      if (target.kind === 'cancelled') {
        if (mountedRef.current) setResultNote({ tone: 'info', text: 'Penyimpanan dibatalkan.' });
        return;
      }
      await saveWithTarget(result.blob, photoName, target);
      if (mountedRef.current) {
        setResultNote({ tone: 'ok', text: `WebP disimpan sebagai ${photoName}.` });
        toast.success('Edisi blur tersimpan', { description: photoName });
        celebrate({ origin: { x: 0.3, y: 0.55 } });
      }
    } catch {
      if (mountedRef.current) setResultNote({ tone: 'error', text: 'WebP gagal disimpan. Coba lagi.' });
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  };

  const downloadVideo = async () => {
    if (!result || result.kind !== 'video' || saving || !videoName) return;
    setResultNote(null);
    setShareNote(null);
    setSaving(true);
    try {
      const target = await requestSaveTarget(
        videoName,
        result.ext === 'mp4' ? 'Video MP4' : 'Video WebM',
        result.mime || 'video/webm',
        `.${result.ext}`,
      );
      if (target.kind === 'cancelled') {
        if (mountedRef.current) setResultNote({ tone: 'info', text: 'Penyimpanan dibatalkan.' });
        return;
      }
      await saveWithTarget(result.blob, videoName, target);
      if (mountedRef.current) {
        setResultNote({ tone: 'ok', text: `Video disimpan sebagai ${videoName}.` });
        toast.success('Rekaman tersimpan', { description: videoName });
        celebrate({ origin: { x: 0.3, y: 0.55 } });
      }
    } catch {
      if (mountedRef.current) setResultNote({ tone: 'error', text: 'Video gagal disimpan. Coba lagi.' });
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  };

  const shareResult = async () => {
    if (!sharePayload || sharing) return;
    setShareNote(null);
    setResultNote(null);
    setSharing(true);
    try {
      const outcome = await shareFile(sharePayload, 'Foto Kita Blur — Posea', 'Hasil dari booth Foto Kita Blur di Posea.');
      if (!mountedRef.current) return;
      setShareNote(
        outcome === 'shared'
          ? { tone: 'ok', text: 'Hasil sudah diteruskan ke menu bagikan perangkat.' }
          : { tone: 'info', text: 'Berbagi dibatalkan.' },
      );
    } catch {
      if (mountedRef.current) {
        setShareNote({
          tone: 'error',
          text: 'Menu bagikan tidak bisa dibuka. Coba unduh berkasnya lalu bagikan dari galeri.',
        });
      }
    } finally {
      if (mountedRef.current) setSharing(false);
    }
  };

  /* ---------------- render ---------------- */
  const preview = PREVIEW_SIZE[orientation];
  const recLabel = `REC 0:${String(recSeconds).padStart(2, '0')}`;

  return (
    <div className="blur-page">
      <motion.header
        className="page-head blur-head"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: EASE_OUT }}
      >
        <Link to="/" className="link-quiet blur-back">
          <ArrowLeft aria-hidden="true" /> Kembali ke beranda
        </Link>
        <h1>
          Foto Kita <em>Blur.</em>
        </h1>
        <p>
          Angkat dua jari di depan kamera, fotomu langsung melembut. Turunkan tangan, gambarnya tajam lagi. Musik lo-fi
          orisinal Posea ikut menemani, dan semua diproses di perangkatmu.
        </p>
      </motion.header>

      <div className="blur-grid">
        <motion.section
          className="clay blur-stage-card"
          aria-label="Panggung kamera dan hasil"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.05 }}
        >
          <video ref={videoRef} className="blur-video-source" playsInline muted autoPlay aria-hidden="true" />

          {result ? (
            <motion.div
              className="blur-result-view"
              key={result.kind}
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 240, damping: 24 }}
            >
              <div className="blur-result-frame">
                {result.kind === 'photo' ? (
                  <img
                    className="blur-result-media"
                    src={result.url}
                    alt={`Koran edisi blur: ${headlineFor(result.tags)}`}
                  />
                ) : (
                  <video
                    className="blur-result-media"
                    src={result.url}
                    controls
                    loop
                    playsInline
                    autoPlay
                    muted
                    preload="metadata"
                    aria-label="Hasil rekaman Foto Kita Blur"
                  />
                )}
              </div>
              <p className="blur-result-meta mono">
                {result.kind === 'photo'
                  ? `${result.width}×${result.height} px · ${
                      result.orientation === 'portrait' ? 'Potret' : 'Landscape'
                    } · pose 1 ${poseWord(result.tags[0])}, pose 2 ${poseWord(result.tags[1])}`
                  : `Rekaman ${RECORD_SECONDS} detik · ${result.ext.toUpperCase()} · tanpa suara`}
              </p>
            </motion.div>
          ) : (
            <>
              <div className="blur-stage" data-orientation={orientation} data-blurred={blurred ? 'true' : 'false'}>
                <canvas
                  ref={previewCanvasRef}
                  id="blur-preview"
                  className={`blur-preview${blurred && !canvasFilterOk ? ' is-css-blur' : ''}`}
                  width={preview.width}
                  height={preview.height}
                  aria-label={`Pratinjau kamera, status ${blurred ? 'blur' : 'tajam'}`}
                />

                <div className="blur-stage-top">
                  <span className={`blur-status-chip${blurred ? ' is-blur' : ''}`} role="status" aria-live="polite">
                    {blurred ? 'Blur' : 'Tajam'}
                  </span>
                  {recording && (
                    <span className="blur-rec">
                      <span className="blur-rec-dot" aria-hidden="true" /> {recLabel}
                    </span>
                  )}
                </div>

                {cameraState === 'starting' && (
                  <div className="blur-stage-overlay">
                    <div className="blur-overlay-card">
                      <span className="spinner" aria-hidden="true" />
                      <strong>Menyiapkan kamera…</strong>
                      <p>Kalau peramban bertanya, izinkan Posea memakai kamera.</p>
                    </div>
                  </div>
                )}

                {cameraState === 'error' && (
                  <div className="blur-stage-overlay">
                    <div className="blur-overlay-card" role="alert">
                      <span className="blur-overlay-icon" aria-hidden="true">
                        <CameraOff />
                      </span>
                      <strong>Kamera belum bisa dipakai</strong>
                      <p>{cameraError ?? 'Kamera gagal dinyalakan.'}</p>
                      <button type="button" className="btn btn-primary" onClick={() => void startCamera()}>
                        <RefreshCw aria-hidden="true" /> Coba lagi
                      </button>
                      <p className="blur-overlay-hint">
                        Booth ini hanya memakai kamera langsung dan tidak membuka galeri. Booth lain di studio bisa
                        memakai fotomu dari galeri.
                      </p>
                      <Link to="/setup" className="link-quiet blur-overlay-link">
                        Buka studio <ArrowRight aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                )}

                {cameraState === 'idle' && (
                  <div className="blur-stage-overlay">
                    <div className="blur-overlay-card">
                      <span className="blur-overlay-icon" aria-hidden="true">
                        <Camera />
                      </span>
                      <strong>Kamera belum menyala</strong>
                      <p>Tekan tombol di bawah untuk mulai. Videomu tidak pernah diunggah ke mana pun.</p>
                      <button type="button" className="btn btn-primary btn-lg" onClick={() => void startCamera()}>
                        <Camera aria-hidden="true" /> Nyalakan kamera
                      </button>
                    </div>
                  </div>
                )}

                <AnimatePresence>
                  {busy === 'counting' && countdown !== null && (
                    <motion.div
                      className="blur-countdown"
                      role="status"
                      aria-live="assertive"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2, ease: EASE_OUT }}
                    >
                      <motion.span
                        className="blur-countdown-num"
                        key={countdown}
                        initial={{ scale: 1.4, opacity: 0, y: 8 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                      >
                        {countdown}
                      </motion.span>
                      <span className="blur-countdown-label">Pose {countPose + 1} dari 2</span>
                      <span className="blur-countdown-hint">Tahan blur atau angkat dua jari sebelum lampu kilat.</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {busy === 'composing' && (
                  <div className="blur-stage-overlay">
                    <div className="blur-overlay-card" role="status">
                      <span className="spinner" aria-hidden="true" />
                      <strong>Menyusun edisi blur…</strong>
                      <p>Koran minimu sedang dicetak di perangkat ini.</p>
                    </div>
                  </div>
                )}

                <span className={`blur-flash${flash ? ' is-on' : ''}`} aria-hidden="true" />
              </div>

              <div className="blur-stage-actions">
                <button
                  type="button"
                  className={`btn btn-secondary blur-hold-btn${holdActive ? ' is-held' : ''}`}
                  aria-pressed={holdActive}
                  onPointerDown={onHoldPointerDown}
                  onPointerUp={onHoldPointerEnd}
                  onPointerCancel={onHoldPointerEnd}
                  onPointerLeave={() => setHold(false)}
                  onLostPointerCapture={() => setHold(false)}
                  onKeyDown={onHoldKeyDown}
                  onKeyUp={onHoldKeyUp}
                  onBlur={() => setHold(false)}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  <Hand aria-hidden="true" /> Tahan = blur
                </button>

                {mode === 'photo' ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-lg blur-start-btn"
                    onClick={() => void runPhotoSequence()}
                    disabled={!live || busy !== 'idle' || recording}
                  >
                    {busy === 'counting' ? (
                      <span className="spinner" aria-hidden="true" />
                    ) : (
                      <Camera aria-hidden="true" />
                    )}
                    Mulai 2 jepretan
                  </button>
                ) : recording ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-lg blur-start-btn is-recording"
                    onClick={stopRecording}
                  >
                    <Square aria-hidden="true" /> Stop rekaman
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary btn-lg blur-start-btn"
                    onClick={startRecording}
                    disabled={!live || busy !== 'idle' || !recorderMime}
                  >
                    <Video aria-hidden="true" /> Mulai rekam
                  </button>
                )}
              </div>

              <StatusLine note={captureNote} />

              {mode === 'video' && !recorderMime && (
                <p className="status-note blur-note" role="status">
                  <Info aria-hidden="true" />
                  <span>Peramban ini belum mendukung rekaman video.</span>
                </p>
              )}

              {mode === 'video' && recorderMime && recording && (
                <p className="field-hint blur-stage-hint">
                  Sedang merekam… tahan “Tahan = blur” atau angkat dua jari kalau ingin adegannya melembut. Rekaman
                  berhenti otomatis di detik ke-{RECORD_SECONDS}.
                </p>
              )}

              {mode === 'video' && recorderMime && !recording && (
                <p className="field-hint blur-stage-hint">
                  Rekaman berlangsung {RECORD_SECONDS} detik tanpa suara, dengan blur atau tajamnya sesuai saat kamu
                  merekam.
                </p>
              )}

              {mode === 'photo' && (
                <>
                  <ul className="blur-thumbs" aria-label={`Pose yang sudah diambil, ${poses.length} dari 2`}>
                    {([0, 1] as const).map((i) => {
                      const pose = poses[i];
                      return (
                        <li key={i} className={`blur-thumb${pose ? ' is-filled' : ''}`} data-orientation={orientation}>
                          <div className="blur-thumb-media">
                            {pose ? (
                              <motion.img
                                key={pose.dataUrl.length + i}
                                src={pose.dataUrl}
                                alt={`Pose ${i + 1} — ${poseWord(pose.tag)}`}
                                initial={{ opacity: 0, scale: 0.82 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={springSnappy}
                              />
                            ) : (
                              <span className="blur-thumb-empty">Pose {i + 1}</span>
                            )}
                          </div>
                          <span className="blur-thumb-label">
                            <span>Pose {i + 1}</span>
                            <span className={`blur-thumb-tag${pose?.tag === 'blur' ? ' is-blur' : ''}`}>
                              {pose ? (pose.tag === 'blur' ? 'Blur' : 'Tajam') : 'Belum diambil'}
                            </span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="field-hint blur-stage-hint">
                    Dua pose berurutan dengan hitungan 3-2-1. Tahan blur atau angkat dua jari tepat sebelum lampu kilat.
                  </p>
                </>
              )}
            </>
          )}
        </motion.section>

        <motion.aside
          className="blur-side"
          aria-label="Musik, hasil, dan pengaturan booth"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.12 }}
        >
          <section className="clay blur-music" aria-labelledby="blur-music-title">
            <div className="blur-music-top">
              <div className="blur-music-copy">
                <span className="blur-music-state mono">{musicOn ? 'Sedang diputar' : 'Musik dijeda'}</span>
                <h2 id="blur-music-title">{LO_FI_TITLE}</h2>
                <p>{LO_FI_CREDIT}</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm blur-music-btn"
                aria-pressed={musicOn}
                onClick={() => void toggleMusic()}
              >
                {musicOn ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
                {musicOn ? 'Jeda musik' : 'Putar musik'}
              </button>
            </div>
            <div className="blur-eq" data-playing={musicOn ? 'true' : 'false'} aria-hidden="true">
              {Array.from({ length: 7 }, (_, i) => (
                <span key={i} />
              ))}
            </div>
            <StatusLine note={musicNote} />
          </section>

          {result && (
            <section className="clay blur-result-card" aria-labelledby="blur-result-title">
              <div className="blur-card-head">
                <h2 id="blur-result-title">{result.kind === 'photo' ? 'Edisi blur siap' : 'Rekaman siap'}</h2>
                <p>
                  {result.kind === 'photo'
                    ? 'Koran mini ini tersusun di perangkatmu. Pilih nama berkas, lalu simpan atau bagikan.'
                    : 'Klip pendek ini tersimpan di memori peramban sampai kamu mengunduh atau membagikannya.'}
                </p>
              </div>

              {result.kind === 'photo' && (
                <div className="field">
                  <label className="field-label" htmlFor="blur-filename">
                    Nama berkas (opsional)
                  </label>
                  <input
                    id="blur-filename"
                    className="input"
                    type="text"
                    value={fileName}
                    maxLength={48}
                    placeholder="mis. foto kita blur"
                    autoComplete="off"
                    onChange={(e) => setFileName(e.target.value)}
                  />
                  <p className="field-hint">
                    Akan disimpan sebagai <span className="mono blur-filename-preview">{photoName}</span>
                  </p>
                </div>
              )}

              <div className="blur-result-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void (result.kind === 'photo' ? downloadPhoto() : downloadVideo())}
                  disabled={saving}
                >
                  {saving ? <span className="spinner" aria-hidden="true" /> : <Download aria-hidden="true" />}
                  {result.kind === 'photo' ? 'Unduh WebP' : 'Unduh video'}
                </button>
                {shareSupported && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void shareResult()}
                    disabled={sharing}
                  >
                    {sharing ? <span className="spinner" aria-hidden="true" /> : <Share2 aria-hidden="true" />}
                    Bagikan
                  </button>
                )}
                <button type="button" className="btn btn-secondary" onClick={shootAgain}>
                  <RotateCcw aria-hidden="true" /> {result.kind === 'photo' ? 'Foto lagi' : 'Rekam lagi'}
                </button>
              </div>

              <StatusLine note={resultNote} />
              <StatusLine note={shareNote} />
            </section>
          )}

          <section className="clay blur-controls" aria-labelledby="blur-controls-title">
            <div className="blur-card-head">
              <h2 id="blur-controls-title">Atur booth</h2>
              <p>Pilih mode dan orientasi, lalu tentukan apakah gestur dua jari ikut mengatur blur.</p>
            </div>

            <div className="blur-control-group">
              <span className="blur-control-label" id="blur-mode-label">
                Mode
              </span>
              <div className="segmented blur-segmented" role="group" aria-labelledby="blur-mode-label">
                <button
                  type="button"
                  aria-pressed={mode === 'photo'}
                  onClick={() => changeMode('photo')}
                  disabled={controlsLocked}
                >
                  <Camera aria-hidden="true" /> Foto
                </button>
                <button
                  type="button"
                  aria-pressed={mode === 'video'}
                  onClick={() => changeMode('video')}
                  disabled={controlsLocked}
                >
                  <Clapperboard aria-hidden="true" /> Video
                </button>
              </div>
            </div>

            <div className="blur-control-group">
              <span className="blur-control-label" id="blur-orient-label">
                Orientasi
              </span>
              <div className="segmented blur-segmented" role="group" aria-labelledby="blur-orient-label">
                <button
                  type="button"
                  aria-pressed={orientation === 'portrait'}
                  onClick={() => changeOrientation('portrait')}
                  disabled={controlsLocked}
                >
                  <RectangleVertical aria-hidden="true" /> Potret
                </button>
                <button
                  type="button"
                  aria-pressed={orientation === 'landscape'}
                  onClick={() => changeOrientation('landscape')}
                  disabled={controlsLocked}
                >
                  <RectangleHorizontal aria-hidden="true" /> Landscape
                </button>
              </div>
            </div>

            <div className="blur-control-group">
              <span className="blur-control-label">Blur &amp; cermin</span>
              <div className="blur-chips">
                <button
                  type="button"
                  className="chip blur-chip"
                  aria-pressed={gestureOn}
                  onClick={() => void toggleGesture()}
                  disabled={gestureLoading}
                >
                  {gestureLoading ? <span className="spinner" aria-hidden="true" /> : <Hand aria-hidden="true" />}
                  Gestur dua jari
                </button>
                <button
                  type="button"
                  className="chip blur-chip"
                  aria-pressed={mirror}
                  onClick={() => setMirror((v) => !v)}
                  disabled={controlsLocked}
                >
                  <FlipHorizontal2 aria-hidden="true" /> Cermin
                </button>
              </div>
              <p className="field-hint">
                Saat kamera menyala, angkat telunjuk dan jari tengah seperti tanda damai untuk blur, lalu turunkan
                tangan untuk tajam lagi.
              </p>
              <StatusLine note={gestureNote} />
            </div>
          </section>
        </motion.aside>
      </div>
    </div>
  );
}
