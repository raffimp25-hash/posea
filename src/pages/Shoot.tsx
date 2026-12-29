import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Camera,
  Check,
  CircleDot,
  FlipHorizontal2,
  FolderOpen,
  Images,
  Info,
  RefreshCw,
  ScanFace,
  Smartphone,
  Sparkles,
  SwitchCamera,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { usePageTitle } from '../components/Logo';
import { EASE_OUT, springSnappy } from '../components/Motion';
import { captureWithFaceEffect, drawFaceEffect, FACE_EFFECTS, type FaceEffectId } from '../features/effects/faceFx';
import { playCaptureBeep, playCountdownTick, playShutterClick, primeSounds } from '../features/effects/sounds';
import { DEMO_PHOTOS } from '../features/frames/engine';
import { imageFileToDataUrl, wait } from '../features/media/files';
import { createFaceTracker, type FaceTracker, type Landmark } from '../features/vision/mediapipe';
import { resolveLayout, useSession } from '../store/session';
import '../styles/shoot-extra.css';

const POSE_PROMPTS = [
  { name: 'Senyum manis', tip: 'Lihat kamera, angkat sedikit dagu.' },
  { name: 'Tatap kamera', tip: 'Bahu rileks, pandangan lurus ke lensa.' },
  { name: 'Angkat tangan', tip: 'Boleh melambai atau membentuk hati.' },
  { name: 'Miringkan kepala', tip: 'Cari sisi favoritmu, tetap santai.' },
  { name: 'Gaya bebas', tip: 'Ekspresi apa pun yang paling kamu suka.' },
  { name: 'Kedip genit', tip: 'Sedikit menyipit, senyum tipis.' },
];

type CameraFacing = 'user' | 'environment';
type ShotMode = 'auto' | 'manual';
type FxStatus = 'idle' | 'loading' | 'ready';

/** How often the face tracker runs while an effect is selected (~13 fps). */
const FX_DETECT_INTERVAL = 1000 / 13;
/** Exponential smoothing factor for landmark positions (reduces jitter without lag). */
const FX_SMOOTHING = 0.55;
/** Longest we wait for a face right before capture; after that we shoot without the effect. */
const FX_FACE_WAIT_MS = 700;
const FX_OFFLINE_NOTE =
  'Efek wajah butuh internet sekali untuk memuat model. Pilihan efek dimatikan; foto tetap bisa diambil.';

function describeCameraError(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError' || err.name === 'SecurityError') {
      return 'Izin kamera ditolak. Peramban memblokir akses kamera untuk situs ini. Kamu tetap bisa memakai kamera bawaan, foto galeri, atau foto demo.';
    }
    if (err.name === 'NotFoundError' || err.name === 'OverconstrainedError') {
      return 'Kamera tidak ditemukan di perangkat ini. Coba sambungkan kamera lain, atau pakai kamera bawaan lewat tombol di bawah.';
    }
    if (err.name === 'NotReadableError' || err.name === 'AbortError') {
      return 'Kamera sedang dipakai aplikasi lain atau belum bisa dibaca. Tutup aplikasi itu, lalu coba nyalakan lagi. Kamu juga bisa memakai kamera bawaan atau foto galeri.';
    }
  }
  return (
    (err instanceof Error ? err.message : null) ??
    'Kamera gagal dinyalakan. Kamu tetap bisa memakai kamera bawaan, foto galeri, atau foto demo.'
  );
}

/** First pose slot without a photo (0-based), or `poses` when every slot is filled. */
function nextEmptySlot(list: string[], poses: number): number {
  for (let i = 0; i < poses; i++) {
    if (!list[i]) return i;
  }
  return poses;
}

/** Pads to `poses` slots and drops trailing empty slots, keeping `photos.length` meaningful. */
function trimTrailingEmpty(list: string[], poses: number): string[] {
  const base = Array.from({ length: poses }, (_, i) => list[i] ?? '');
  let last = poses - 1;
  while (last >= 0 && !base[last]) last -= 1;
  return base.slice(0, last + 1);
}

/** Picks the largest detected face (by cheek-to-cheek span) so the effect lands on the main subject. */
function pickLargestFace(faces: Landmark[][] | null | undefined): Landmark[] | null {
  if (!faces || faces.length === 0) return null;
  let best: Landmark[] | null = null;
  let bestSpan = -1;
  for (const face of faces) {
    if (!face || face.length < 100) continue;
    const a = face[234];
    const b = face[454];
    const span = a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 0;
    if (span > bestSpan) {
      bestSpan = span;
      best = face;
    }
  }
  return best;
}

/** Where the video pixels actually sit inside a box when drawn with object-fit: contain | cover. */
function videoContentBox(vw: number, vh: number, bw: number, bh: number, fit: 'contain' | 'cover') {
  const scale = fit === 'cover' ? Math.max(bw / vw, bh / vh) : Math.min(bw / vw, bh / vh);
  const w = vw * scale;
  const h = vh * scale;
  return { x: (bw - w) / 2, y: (bh - h) / 2, w, h };
}

/**
 * Draws the live face effect on the overlay canvas. The canvas covers the whole
 * camera frame and gets the same CSS mirror transform as the video, so landmarks
 * (normalized to the unmirrored video frame) are mapped into the visible video box.
 */
function drawFxOverlay(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  landmarks: Landmark[] | null,
  effectId: FaceEffectId,
): void {
  const cw = canvas.clientWidth;
  const ch = canvas.clientHeight;
  if (!cw || !ch) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const wantW = Math.max(1, Math.round(cw * dpr));
  const wantH = Math.max(1, Math.round(ch * dpr));
  if (canvas.width !== wantW || canvas.height !== wantH) {
    canvas.width = wantW;
    canvas.height = wantH;
  }
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    ctx = null;
  }
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!landmarks || effectId === 'none' || !video.videoWidth || !video.videoHeight) return;

  let fit: 'contain' | 'cover' = 'contain';
  try {
    if (window.getComputedStyle(video).objectFit === 'cover') fit = 'cover';
  } catch {
    // Fall back to contain.
  }
  const box = videoContentBox(video.videoWidth, video.videoHeight, cw, ch, fit);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  ctx.translate(box.x, box.y);
  try {
    drawFaceEffect(ctx, box.w, box.h, landmarks, effectId);
  } catch {
    // Overlay drawing must never break the camera preview.
  }
  ctx.restore();
}

export default function Shoot() {
  usePageTitle('Jepret');
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const layoutChoice = useSession((s) => s.layoutId);
  const frameId = useSession((s) => s.frameId);
  const customFrame = useSession((s) => s.customFrame);
  const photos = useSession((s) => s.photos);
  const countdown = useSession((s) => s.countdown);
  const livePhotoOn = useSession((s) => s.livePhotoOn);
  const setLivePhotoOn = useSession((s) => s.setLivePhotoOn);
  const replacePhoto = useSession((s) => s.replacePhoto);
  const setPhotos = useSession((s) => s.setPhotos);
  const clearPhotos = useSession((s) => s.clearPhotos);

  const layout = useMemo(
    () => resolveLayout({ layoutId: layoutChoice, frameId, customFrame }),
    [layoutChoice, frameId, customFrame],
  );
  const poses = layout.poses;

  const galleryMode = params.get('mode') === 'galeri';
  const replaceRaw = params.get('replace');
  const fillMode = params.get('fill') === '1' && replaceRaw === null;
  const replaceIndex =
    replaceRaw !== null && /^\d+$/.test(replaceRaw) ? Math.min(poses - 1, Math.max(0, Number(replaceRaw))) : null;
  const singleMode = replaceIndex !== null;
  const editingMode = singleMode || fillMode;

  const [camera, setCamera] = useState<'idle' | 'starting' | 'live' | 'error'>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [running, setRunning] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);
  const [currentShot, setCurrentShot] = useState<number | null>(null);
  const [normalStarted, setNormalStarted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [galleryBusy, setGalleryBusy] = useState(false);
  const [galleryError, setGalleryError] = useState<string | null>(null);

  // Camera toolbar
  const [mirror, setMirror] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [canSwitchCamera, setCanSwitchCamera] = useState(false);
  const [switchingCamera, setSwitchingCamera] = useState(false);

  // Shooting mode
  const [shotMode, setShotMode] = useState<ShotMode>('auto');

  // Face effects
  const [effect, setEffect] = useState<FaceEffectId>('none');
  const [fxStatus, setFxStatus] = useState<FxStatus>('idle');
  const [fxNote, setFxNote] = useState<string | null>(null);

  // Native camera fallback (used when getUserMedia is unavailable or fails)
  const [nativeBusy, setNativeBusy] = useState(false);
  const [nativeError, setNativeError] = useState<string | null>(null);
  const [nativeNotice, setNativeNotice] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const nativeFileRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef(false);
  const mountedRef = useRef(true);
  const startReqRef = useRef(0);

  // Live values read from async loops and event handlers without stale closures.
  const mirrorRef = useRef(mirror);
  const soundRef = useRef(soundOn);
  const liveRef = useRef(livePhotoOn);
  const effectRef = useRef<FaceEffectId>(effect);
  const facingRef = useRef<CameraFacing>('user');
  const trackerRef = useRef<FaceTracker | null>(null);
  const landmarksRef = useRef<Landmark[] | null>(null);
  const smoothRef = useRef<Landmark[] | null>(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    landmarksRef.current = null;
    smoothRef.current = null;
  }, []);

  const clearFxCanvas = useCallback(() => {
    const canvas = fxCanvasRef.current;
    if (!canvas) return;
    try {
      const ctx = canvas.getContext('2d');
      ctx?.setTransform(1, 0, 0, 1, 0, 0);
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    } catch {
      // The canvas may already be gone.
    }
  }, []);

  const resetFaceTracking = useCallback(() => {
    landmarksRef.current = null;
    smoothRef.current = null;
    clearFxCanvas();
  }, [clearFxCanvas]);

  const closeFaceTracker = useCallback(() => {
    try {
      trackerRef.current?.close();
    } catch {
      // Closing an already-closed tracker is harmless.
    }
    trackerRef.current = null;
    landmarksRef.current = null;
    smoothRef.current = null;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current = true;
      startReqRef.current += 1;
      stopCamera();
      closeFaceTracker();
    };
  }, [stopCamera, closeFaceTracker]);

  // Keep the live stream attached to the <video> whenever camera enters 'live'.
  useEffect(() => {
    if (camera !== 'live') return;
    const v = videoRef.current;
    const stream = streamRef.current;
    if (!v || !stream) return;
    if (v.srcObject !== stream) v.srcObject = stream;
    if (v.readyState >= 2 && v.videoWidth > 0) setVideoReady(true);
    if (v.paused) {
      const p = v.play();
      if (p) p.catch(() => undefined);
    }
  }, [camera]);

  useEffect(() => {
    mirrorRef.current = mirror;
  }, [mirror]);
  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);
  useEffect(() => {
    liveRef.current = livePhotoOn;
  }, [livePhotoOn]);
  useEffect(() => {
    effectRef.current = effect;
  }, [effect]);

  const refreshDeviceCount = useCallback(async () => {
    try {
      const md = navigator.mediaDevices;
      if (!md || typeof md.enumerateDevices !== 'function') return;
      const devices = await md.enumerateDevices();
      if (!mountedRef.current) return;
      const videoInputs = devices.filter((d) => d.kind === 'videoinput').length;
      setCanSwitchCamera(videoInputs > 1);
    } catch {
      // Without enumerateDevices we simply hide the switch button.
      if (mountedRef.current) setCanSwitchCamera(false);
    }
  }, []);

  useEffect(() => {
    if (camera !== 'live') return;
    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    if (!md || typeof md.addEventListener !== 'function') return;
    const onChange = () => {
      void refreshDeviceCount();
    };
    try {
      md.addEventListener('devicechange', onChange);
    } catch {
      return;
    }
    return () => {
      try {
        md.removeEventListener('devicechange', onChange);
      } catch {
        // Ignore teardown failures.
      }
    };
  }, [camera, refreshDeviceCount]);

  // Lazily load the face landmark model the first time an effect is picked.
  useEffect(() => {
    if (effect === 'none') {
      setFxStatus('idle');
      return;
    }
    if (trackerRef.current) {
      setFxStatus('ready');
      return;
    }
    let cancelled = false;
    setFxStatus('loading');
    createFaceTracker()
      .then((tracker) => {
        if (cancelled || !mountedRef.current) {
          try {
            tracker.close();
          } catch {
            // Already closed.
          }
          return;
        }
        trackerRef.current = tracker;
        setFxStatus('ready');
      })
      .catch(() => {
        if (cancelled || !mountedRef.current) return;
        trackerRef.current = null;
        setEffect('none');
        setFxStatus('idle');
        setFxNote(FX_OFFLINE_NOTE);
      });
    return () => {
      cancelled = true;
    };
  }, [effect]);

  // Throttled detection + overlay drawing loop (~13 fps), only while an effect is active.
  useEffect(() => {
    if (camera !== 'live' || effect === 'none' || !videoReady) return;
    let raf = 0;
    let stopped = false;
    let lastDetect = -Infinity;
    const tick = (now: number) => {
      if (stopped) return;
      raf = requestAnimationFrame(tick);
      const video = videoRef.current;
      const canvas = fxCanvasRef.current;
      if (!video || !canvas) return;
      const tracker = trackerRef.current;
      const videoLive = video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0;
      if (tracker && videoLive && now - lastDetect >= FX_DETECT_INTERVAL - 2) {
        lastDetect = now;
        try {
          const raw = pickLargestFace(tracker.detect(video, now));
          if (raw) {
            const prev = smoothRef.current;
            let next: Landmark[];
            if (prev && prev.length === raw.length) {
              next = raw.map((p, i) => ({
                x: prev[i].x + (p.x - prev[i].x) * FX_SMOOTHING,
                y: prev[i].y + (p.y - prev[i].y) * FX_SMOOTHING,
              }));
            } else {
              next = raw.map((p) => ({ x: p.x, y: p.y }));
            }
            smoothRef.current = next;
            landmarksRef.current = next;
          } else {
            // No face in frame: hide the overlay instead of leaving it frozen.
            smoothRef.current = null;
            landmarksRef.current = null;
          }
        } catch {
          smoothRef.current = null;
          landmarksRef.current = null;
        }
      }
      drawFxOverlay(video, canvas, landmarksRef.current, effect);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      smoothRef.current = null;
      landmarksRef.current = null;
      clearFxCanvas();
    };
  }, [camera, effect, videoReady, clearFxCanvas]);

  const startCamera = async (facingOverride?: CameraFacing) => {
    const nextFacing: CameraFacing = facingOverride ?? facingRef.current;
    facingRef.current = nextFacing;
    const req = startReqRef.current + 1;
    startReqRef.current = req;
    setCameraError(null);
    setNotice(null);
    setNativeError(null);
    setNativeNotice(null);
    setVideoReady(false);
    resetFaceTracking();
    stopCamera();
    setCamera('starting');
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          'Peramban ini tidak menyediakan akses kamera. Coba buka lewat Chrome, Edge, atau Safari versi terbaru, atau pakai kamera bawaan lewat tombol di bawah.',
        );
      }
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: nextFacing }, width: { ideal: 1280 }, height: { ideal: 960 } },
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
      if (!mountedRef.current || req !== startReqRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      setCamera('live');
      void refreshDeviceCount();
    } catch (err) {
      if (!mountedRef.current || req !== startReqRef.current) return;
      stopCamera();
      // Retrying from the error card always tries the front camera first again,
      // so a failed switch to the rear camera never leaves the user stuck on it.
      facingRef.current = 'user';
      setCamera('error');
      setCameraError(describeCameraError(err));
    }
  };

  const switchCamera = async () => {
    if (running || switchingCamera || camera !== 'live') return;
    const next: CameraFacing = facingRef.current === 'user' ? 'environment' : 'user';
    setSwitchingCamera(true);
    try {
      await startCamera(next);
    } finally {
      if (mountedRef.current) setSwitchingCamera(false);
    }
  };

  /** Sleeps in small slices so cancelling mid-countdown responds quickly. */
  const sleepUnlessAborted = async (ms: number): Promise<boolean> => {
    const end = performance.now() + ms;
    while (performance.now() < end) {
      if (abortRef.current) return false;
      await wait(Math.min(60, Math.max(0, end - performance.now())));
    }
    return !abortRef.current;
  };

  const galleryLink = replaceIndex !== null ? `/shoot?mode=galeri&replace=${replaceIndex}` : fillMode ? '/shoot?mode=galeri&fill=1' : '/shoot?mode=galeri';

  const runCameraSession = async () => {
    if (running || camera !== 'live' || !videoReady) return;
    const video = videoRef.current;
    if (!video) return;

    // In manual mode each press fills exactly one pose and stops (single/replace is one shot anyway).
    const manualOne = shotMode === 'manual' && !singleMode;
    const livePhotos = useSession.getState().photos;
    const firstEmpty = nextEmptySlot(livePhotos, poses);

    // Automatic sessions start from an empty roll as before. Manual sessions keep filling the
    // roll they started in this visit, and only start over once it is complete or untouched.
    if (!editingMode) {
      if (!manualOne || !normalStarted || livePhotos.length === 0 || firstEmpty >= poses) {
        clearPhotos();
      }
      setNormalStarted(true);
    }
    const statePhotos = useSession.getState().photos;
    const startAt = singleMode
      ? (replaceIndex as number)
      : fillMode || manualOne
        ? nextEmptySlot(statePhotos, poses)
        : 0;
    if (startAt >= poses) {
      navigate('/review');
      return;
    }

    abortRef.current = false;
    setNotice(null);
    setRunning(true);
    if (soundRef.current) primeSounds();

    const endShot = manualOne ? Math.min(poses, startAt + 1) : poses;
    let finished = false;
    let failure: string | null = null;
    let capturedShot: number | null = null;

    try {
      for (let shot = startAt; shot < endShot; shot++) {
        // Fill mode can have filled slots after an empty one; never overwrite those.
        if (fillMode && useSession.getState().photos[shot]) continue;
        setCurrentShot(shot);
        let cancelled = false;
        const burst: string[] = [];
        let burstTimer: number | null = null;

        const captureBurstFrame = () => {
          if (!liveRef.current || abortRef.current) return;
          if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;
          try {
            const frameUrl = captureWithFaceEffect(
              video,
              mirrorRef.current,
              480,
              effectRef.current,
              landmarksRef.current,
              0.78,
            );
            burst.push(frameUrl);
            if (burst.length > 15) burst.shift();
          } catch {
            // Best-effort Live burst; never interrupt countdown or shutter.
          }
        };

        try {
          for (let c = countdown; c >= 1; c--) {
            if (abortRef.current) {
              cancelled = true;
              break;
            }
            setCount(c);
            if (soundRef.current) playCountdownTick();
            if (liveRef.current && c <= 2 && burstTimer === null) {
              captureBurstFrame();
              burstTimer = window.setInterval(captureBurstFrame, 110);
            }
            const ok = await sleepUnlessAborted(1000);
            if (!ok) {
              cancelled = true;
              break;
            }
          }
        } finally {
          if (burstTimer !== null) {
            window.clearInterval(burstTimer);
            burstTimer = null;
          }
        }
        if (cancelled || abortRef.current) break;

        // Let the user see "1" disappear and the flash fire with the captured frame.
        setCount(null);

        // Wait briefly for a face when an effect is active; never block capture for long.
        const activeEffect = effectRef.current;
        let landmarks: Landmark[] | null = null;
        if (activeEffect !== 'none') {
          const deadline = performance.now() + FX_FACE_WAIT_MS;
          while (!landmarksRef.current && performance.now() < deadline && !abortRef.current) {
            await wait(50);
          }
          if (abortRef.current) break;
          landmarks = landmarksRef.current;
        }

        let dataUrl: string;
        try {
          dataUrl = captureWithFaceEffect(video, mirrorRef.current, 1600, activeEffect, landmarks);
        } catch (err) {
          failure = err instanceof Error ? err.message : 'Gagal mengambil gambar dari kamera.';
          break;
        }

        if (soundRef.current) {
          playCaptureBeep();
          playShutterClick();
        }
        setFlash(true);
        await wait(140);
        if (!mountedRef.current) return;

        let shotClip: string[] = [];
        if (liveRef.current) {
          let finalThumb = dataUrl;
          try {
            finalThumb = captureWithFaceEffect(video, mirrorRef.current, 480, activeEffect, landmarks, 0.82);
          } catch {
            finalThumb = dataUrl;
          }
          shotClip = [...burst.slice(-15), finalThumb];
        }
        if (singleMode && replaceIndex !== null) {
          replacePhoto(replaceIndex, dataUrl, shotClip);
          finished = true;
          capturedShot = replaceIndex;
        } else {
          const state = useSession.getState();
          const base = state.photos.slice(0, poses);
          base[shot] = dataUrl;
          state.setPhotos(trimTrailingEmpty(base, poses));
          state.setLiveClip(shot, shotClip);
          capturedShot = shot;
          // Finished when the last slot is shot or, in fill mode, no empty slot is left.
          if (shot + 1 >= poses || nextEmptySlot(useSession.getState().photos, poses) >= poses) finished = true;
        }
        setFlash(false);
        if (finished || abortRef.current) break;
        if (manualOne) {
          // One pose per press: leave the camera live and wait for the next tap.
          break;
        }
        const keepGoing = await sleepUnlessAborted(750);
        if (!keepGoing) break;
      }
    } finally {
      if (mountedRef.current) {
        setFlash(false);
        setCount(null);
        setCurrentShot(null);
        setRunning(false);
        if (failure) {
          setNotice(failure);
        } else if (!finished && abortRef.current) {
          const after = useSession.getState().photos.length;
          if (after > 0 && !singleMode) setNotice('Hitungan dihentikan. Pose yang sudah terambil tetap tersimpan.');
        } else if (!finished && manualOne && capturedShot !== null) {
          setNotice(`Pose ${capturedShot + 1} sudah terisi. Lanjut ke pose berikutnya saat kamu siap.`);
        }
      }
      if (finished) navigate('/review');
      else if (failure && mountedRef.current) {
        // The camera may have stalled; let the user retry or continue with what was captured.
        setVideoReady(false);
      }
    }
  };

  const cancelRun = () => {
    abortRef.current = true;
  };

  const applyDemoPhotos = () => {
    const source = useSession.getState();
    if (singleMode && replaceIndex !== null) {
      replacePhoto(replaceIndex, DEMO_PHOTOS[replaceIndex % DEMO_PHOTOS.length], []);
      navigate('/review');
      return;
    }
    if (fillMode) {
      const base: string[] = Array.from({ length: poses }, (_, i) => source.photos[i] ?? '');
      const clips: string[][] = Array.from({ length: poses }, (_, i) => source.liveClips[i] ?? []);
      for (let i = 0; i < poses; i++) {
        if (!base[i]) {
          base[i] = DEMO_PHOTOS[i % DEMO_PHOTOS.length];
          clips[i] = [];
        }
      }
      setPhotos(base, clips);
    } else {
      setPhotos(
        Array.from({ length: poses }, (_, i) => DEMO_PHOTOS[i % DEMO_PHOTOS.length]),
        [],
      );
    }
    navigate('/review');
  };

  const onGalleryFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    setGalleryBusy(true);
    setGalleryError(null);
    setNotice(null);
    try {
      const source = useSession.getState();
      const base: string[] = singleMode || fillMode ? [...source.photos] : [];
      const clips: string[][] =
        singleMode || fillMode ? Array.from({ length: poses }, (_, i) => source.liveClips[i] ?? []) : [];
      let position = singleMode && replaceIndex !== null ? replaceIndex : base.length;
      let added = 0;
      let failed = 0;
      for (const file of files) {
        if (singleMode && added >= 1) break;
        if (position >= poses) break;
        try {
          const url = await imageFileToDataUrl(file, 1600, 0.88);
          base[position] = url;
          clips[position] = [];
          position += 1;
          added += 1;
        } catch {
          failed += 1;
        }
      }
      if (added === 0) {
        setGalleryError(
          failed > 0
            ? 'Berkas yang dipilih tidak bisa dibaca sebagai gambar. Coba JPG, PNG, atau WebP.'
            : 'Tidak ada foto yang ditambahkan.',
        );
        return;
      }
      if (singleMode && replaceIndex !== null) {
        replacePhoto(replaceIndex, base[replaceIndex], []);
      } else {
        setPhotos(base.slice(0, poses), clips.slice(0, poses));
      }
      navigate('/review');
    } catch {
      setGalleryError('Foto gagal diproses di peramban ini. Coba berkas lain atau foto demo.');
    } finally {
      if (mountedRef.current) setGalleryBusy(false);
    }
  };

  /** Fallback when the live camera cannot start: a photo from the device's own camera app. */
  const onNativeCaptureFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || nativeBusy) return;
    setNativeBusy(true);
    setNativeError(null);
    setNativeNotice(null);
    try {
      const url = await imageFileToDataUrl(file, 1600, 0.9);
      if (!mountedRef.current) return;
      const source = useSession.getState();
      if (singleMode && replaceIndex !== null) {
        replacePhoto(replaceIndex, url, []);
        navigate('/review');
        return;
      }
      const base: string[] = Array.from({ length: poses }, (_, i) => source.photos[i] ?? '');
      const clips: string[][] = Array.from({ length: poses }, (_, i) => source.liveClips[i] ?? []);
      let slot = base.findIndex((p) => !p);
      if (slot < 0) {
        if (fillMode) {
          navigate('/review');
          return;
        }
        // A finished roll in a fresh session starts over from the first pose.
        base.fill('');
        clips.fill([]);
        slot = 0;
        clearPhotos();
      }
      base[slot] = url;
      clips[slot] = [];
      setNormalStarted(true);
      setPhotos(trimTrailingEmpty(base, poses), clips);
      if (base.every(Boolean)) {
        navigate('/review');
        return;
      }
      setNativeNotice(`Foto dari kamera bawaan masuk ke pose ${slot + 1}. Ambil sisanya atau pakai galeri.`);
    } catch {
      if (mountedRef.current) {
        setNativeError('Berkas tidak bisa dibaca sebagai gambar. Coba JPG, PNG, atau WebP dari kamera bawaan.');
      }
    } finally {
      if (mountedRef.current) setNativeBusy(false);
    }
  };

  const toggleMirror = () => {
    if (running) return;
    const next = !mirrorRef.current;
    mirrorRef.current = next;
    setMirror(next);
  };

  const toggleSound = () => {
    const next = !soundRef.current;
    soundRef.current = next;
    setSoundOn(next);
    if (next) primeSounds();
  };

  const toggleLivePhoto = () => {
    if (running) return;
    const next = !liveRef.current;
    liveRef.current = next;
    setLivePhotoOn(next);
  };

  const changeShotMode = (mode: ShotMode) => {
    if (running) return;
    setShotMode(mode);
  };

  const chooseEffect = (id: FaceEffectId) => {
    if (running) return;
    setFxNote(null);
    if (id === effect) return;
    setEffect(id);
  };

  const shownPhotos = editingMode || normalStarted ? photos : [];
  const shownCount = shownPhotos.filter(Boolean).length;
  const nextIndex = singleMode && replaceIndex !== null ? replaceIndex : nextEmptySlot(shownPhotos, poses);
  const activeSlot = running && currentShot !== null ? currentShot : nextIndex < poses ? nextIndex : -1;
  const prompt = POSE_PROMPTS[(currentShot ?? (singleMode && replaceIndex !== null ? replaceIndex : nextIndex)) % POSE_PROMPTS.length];
  const remaining = poses - shownCount;

  const heading = galleryMode
    ? singleMode && replaceIndex !== null
      ? 'Ganti satu pose dari galeri'
      : fillMode
        ? 'Lengkapi pose dari galeri'
        : 'Ambil foto dari galeri'
    : singleMode && replaceIndex !== null
      ? 'Jepret ulang satu pose'
      : fillMode
        ? 'Lengkapi sisa pose'
        : 'Saatnya bergaya';

  const lead = galleryMode
    ? `Pilih ${singleMode ? 'satu foto pengganti' : `hingga ${poses} foto sekaligus`} dari perangkatmu. Foto langsung dipotong dan diberi filter di peramban, tanpa diunggah.`
    : 'Nyalakan kamera, lalu tekan tombol jepret. Setiap pose dihitung mundur: mode otomatis mengambil semua pose berurutan, mode manual mengambil satu pose setiap kali tombol ditekan.';

  const primaryCameraLabel = (() => {
    if (singleMode && replaceIndex !== null) return `Jepret ulang pose ${replaceIndex + 1}`;
    if (shotMode === 'manual') {
      if (fillMode) return 'Lengkapi pose';
      return `Ambil pose ${Math.min(poses, nextIndex + 1)}`;
    }
    if (fillMode) return `Lengkapi ${Math.max(1, remaining)} pose`;
    return `Mulai jepret ${poses} pose`;
  })();

  return (
    <div className="shoot-page">
      <motion.header
        className="page-head"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: EASE_OUT }}
      >
        <h1>
          {galleryMode ? (
            heading
          ) : singleMode ? (
            <>
              Jepret ulang <em>satu pose.</em>
            </>
          ) : (
            <>
              Saatnya <em>bergaya.</em>
            </>
          )}
        </h1>
        <p>{lead}</p>
      </motion.header>

      <div className="shoot-grid">
        <motion.section
          className="shoot-stage"
          aria-label="Area pengambilan foto"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.05 }}
        >
          {galleryMode ? (
            <div className="gallery-stage clay">
              <span className="gallery-mark" aria-hidden="true">
                <Images />
              </span>
              <h2>{singleMode ? 'Pilih foto pengganti' : 'Pilih foto dari perangkat'}</h2>
              <p>
                {singleMode
                  ? 'Hanya berkas pertama yang dipakai untuk mengganti pose ini.'
                  : `Kamu bisa memilih hingga ${poses} foto. Kurang dari ${poses} juga boleh — sisanya bisa dilengkapi nanti.`}
              </p>
              <input
                ref={fileRef}
                id="gallery-files"
                type="file"
                accept="image/*"
                multiple={!singleMode}
                className="sr-only"
                onChange={onGalleryFiles}
                disabled={galleryBusy}
              />
              <div className="gallery-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={() => fileRef.current?.click()}
                  disabled={galleryBusy}
                >
                  {galleryBusy ? <span className="spinner" aria-hidden="true" /> : <FolderOpen aria-hidden="true" />}
                  {galleryBusy ? 'Memproses foto…' : singleMode ? 'Pilih foto pengganti' : 'Pilih foto dari galeri'}
                </button>
                <button type="button" className="btn btn-secondary btn-lg" onClick={applyDemoPhotos} disabled={galleryBusy}>
                  <Sparkles aria-hidden="true" /> Pakai foto demo
                </button>
              </div>
              <p className="gallery-credit">Foto demo: Pexels. Berkas tidak pernah dikirim ke server.</p>
              <div aria-live="polite">
                {galleryError && (
                  <p className="status-note is-error" role="alert">
                    <Info aria-hidden="true" /> {galleryError}
                  </p>
                )}
              </div>
            </div>
          ) : camera === 'error' ? (
            <div className="camera-error clay" role="alert">
              <span className="gallery-mark" aria-hidden="true">
                <Camera />
              </span>
              <h2>Kamera belum bisa dipakai</h2>
              <p>{cameraError}</p>
              <div className="camera-error-actions">
                <button type="button" className="btn btn-primary" onClick={() => void startCamera()}>
                  <RefreshCw aria-hidden="true" /> Coba nyalakan kamera
                </button>
                <input
                  ref={nativeFileRef}
                  id="native-camera-file"
                  type="file"
                  accept="image/*"
                  capture="user"
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden="true"
                  onChange={onNativeCaptureFile}
                  disabled={nativeBusy}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => nativeFileRef.current?.click()}
                  disabled={nativeBusy}
                >
                  {nativeBusy ? <span className="spinner" aria-hidden="true" /> : <Smartphone aria-hidden="true" />}
                  {nativeBusy ? 'Membaca foto…' : 'Pakai kamera bawaan'}
                </button>
                <Link to={galleryLink} className="btn btn-secondary">
                  <Images aria-hidden="true" /> Pakai foto galeri
                </Link>
                <button type="button" className="btn btn-quiet" onClick={applyDemoPhotos}>
                  <Sparkles aria-hidden="true" /> Pakai foto demo
                </button>
              </div>
              <div className="camera-error-feedback" aria-live="polite">
                {nativeError && (
                  <p className="status-note is-error" role="alert">
                    <Info aria-hidden="true" /> {nativeError}
                  </p>
                )}
                {nativeNotice && (
                  <p className="status-note is-ok" role="status">
                    <Check aria-hidden="true" /> {nativeNotice}
                  </p>
                )}
              </div>
              <p className="camera-error-hint">
                Kamera hanya menyala setelah kamu menekan tombol dan memberi izin. Tidak ada rekaman yang dikirim ke mana pun.
              </p>
            </div>
          ) : (
            <div className={`camera-frame clay${camera === 'live' ? ' is-live' : ''}`}>
              {camera === 'live' && (
                <>
                  <video
                    ref={videoRef}
                    className="camera-video"
                    style={{ transform: mirror ? 'scaleX(-1)' : 'none' }}
                    playsInline
                    muted
                    autoPlay
                    aria-label="Pratinjau kamera"
                    onLoadedData={() => setVideoReady(true)}
                    onCanPlay={() => setVideoReady(true)}
                    onPlaying={() => setVideoReady(true)}
                  />
                  {effect !== 'none' && (
                    <canvas
                      ref={fxCanvasRef}
                      className="camera-fx-canvas"
                      style={{ transform: mirror ? 'scaleX(-1)' : 'none' }}
                      aria-hidden="true"
                    />
                  )}
                </>
              )}
              {camera !== 'live' && (
                <div className="camera-overlay">
                  <span className="camera-mark" aria-hidden="true">
                    <Camera />
                  </span>
                  <p className="camera-overlay-title">
                    {camera === 'starting' ? 'Menyiapkan kamera…' : 'Kamera belum menyala'}
                  </p>
                  <p className="camera-overlay-copy">
                    {camera === 'starting'
                      ? 'Kalau muncul permintaan izin, pilih “Izinkan” supaya pose bisa diambil.'
                      : 'Posea memakai kamera perangkatmu untuk berfoto. Pratinjau bisa dicerminkan lewat tombol Cermin, dan hasil jepretan selalu mengikuti pratinjau.'}
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-lg"
                    onClick={() => void startCamera()}
                    disabled={camera === 'starting'}
                  >
                    {camera === 'starting' ? <span className="spinner" aria-hidden="true" /> : <Camera aria-hidden="true" />}
                    {camera === 'starting' ? 'Menyiapkan kamera…' : 'Nyalakan kamera'}
                  </button>
                </div>
              )}

              {camera === 'live' && (
                <>
                  <div className="camera-live-top">
                    <div className="camera-live-badges">
                      <span className="camera-chip">
                        <span className="camera-dot" aria-hidden="true" /> Kamera aktif
                      </span>
                      {livePhotoOn && (
                        <span className="camera-chip camera-chip-live" title="Foto Live merekam gerak singkat sebelum jepret">
                          <CircleDot aria-hidden="true" /> LIVE
                        </span>
                      )}
                    </div>
                    <span className="camera-chip mono">
                      {Math.min(poses, nextIndex + 1)}/{poses}
                    </span>
                  </div>
                  {!videoReady && (
                    <div className="camera-wait" role="status">
                      <span className="spinner" aria-hidden="true" /> Menunggu gambar kamera…
                    </div>
                  )}
                  <AnimatePresence>
                    {running && count !== null && (
                      <motion.div
                        className="countdown-overlay"
                        role="status"
                        aria-live="assertive"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2, ease: EASE_OUT }}
                      >
                        <span className="countdown-label">
                          Pose {activeSlot + 1} dari {poses} · {prompt.name}
                        </span>
                        <motion.span
                          key={count}
                          className="countdown-num"
                          aria-hidden="true"
                          initial={{ scale: 1.45, opacity: 0, y: 10 }}
                          animate={{ scale: 1, opacity: 1, y: 0 }}
                          transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                        >
                          {count}
                        </motion.span>
                        <span className="countdown-tip">{prompt.tip}</span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  {flash && <div className="flash-overlay" aria-hidden="true" />}
                </>
              )}
            </div>
          )}

          {!galleryMode && camera === 'live' && (
            <>
              <div className="camera-tools-row">
                <div className="camera-tools" role="group" aria-label="Alat kamera">
                  <button
                    type="button"
                    className="chip camera-tool"
                    aria-pressed={mirror}
                    onClick={toggleMirror}
                    disabled={running}
                    title="Cerminkan pratinjau dan hasil foto"
                  >
                    <FlipHorizontal2 aria-hidden="true" /> Cermin
                  </button>
                  <button
                    type="button"
                    className="chip camera-tool"
                    aria-pressed={soundOn}
                    onClick={toggleSound}
                    title="Bunyi hitungan dan jepretan"
                  >
                    {soundOn ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />} Suara
                  </button>
                  <button
                    type="button"
                    className="chip camera-tool"
                    aria-pressed={livePhotoOn}
                    onClick={toggleLivePhoto}
                    disabled={running}
                    title="Rekam gerakan singkat sebelum foto dijepret untuk GIF Foto Live"
                  >
                    <CircleDot aria-hidden="true" /> Foto Live
                  </button>
                  {canSwitchCamera && (
                    <button
                      type="button"
                      className="chip camera-tool"
                      onClick={() => void switchCamera()}
                      disabled={running || switchingCamera}
                      title="Pindah ke kamera depan atau belakang"
                    >
                      <SwitchCamera aria-hidden="true" /> Ganti kamera
                    </button>
                  )}
                </div>
                <p className="camera-tools-note">
                  {mirror ? 'Cermin aktif' : 'Tanpa cermin'} ·{' '}
                  {livePhotoOn ? 'Foto Live merekam gerak sebelum jepret.' : 'Foto Live dimatikan.'}
                </p>
              </div>

              <div className="fx-panel" role="group" aria-labelledby="fx-panel-title" aria-busy={fxStatus === 'loading'}>
                <div className="fx-head">
                  <span className="fx-title" id="fx-panel-title">
                    <ScanFace aria-hidden="true" /> Efek wajah
                  </span>
                  <span className="fx-status" role="status" aria-live="polite">
                    {fxStatus === 'loading' && (
                      <>
                        <span className="spinner" aria-hidden="true" /> Menyiapkan efek…
                      </>
                    )}
                    {fxStatus === 'ready' && effect !== 'none' && 'Efek aktif'}
                  </span>
                </div>
                <div className="fx-row">
                  {FACE_EFFECTS.map((fx) => (
                    <button
                      key={fx.id}
                      type="button"
                      className="chip fx-chip"
                      aria-pressed={effect === fx.id}
                      onClick={() => chooseEffect(fx.id)}
                      disabled={running}
                    >
                      {fx.name}
                    </button>
                  ))}
                </div>
                {fxNote && (
                  <p className="status-note fx-note" role="status">
                    <Info aria-hidden="true" /> {fxNote}
                  </p>
                )}
              </div>
            </>
          )}

          {!galleryMode && camera === 'live' && !singleMode && (
            <div className="shoot-mode">
              <div className="segmented" role="group" aria-label="Mode pengambilan foto">
                <button
                  type="button"
                  aria-pressed={shotMode === 'auto'}
                  onClick={() => changeShotMode('auto')}
                  disabled={running}
                >
                  {shotMode === 'auto' && (
                    <motion.span
                      layoutId="shoot-mode-pill"
                      className="lg-seg-thumb"
                      transition={springSnappy}
                      aria-hidden="true"
                    />
                  )}
                  <Timer aria-hidden="true" /> Otomatis
                </button>
                <button
                  type="button"
                  aria-pressed={shotMode === 'manual'}
                  onClick={() => changeShotMode('manual')}
                  disabled={running}
                >
                  {shotMode === 'manual' && (
                    <motion.span
                      layoutId="shoot-mode-pill"
                      className="lg-seg-thumb"
                      transition={springSnappy}
                      aria-hidden="true"
                    />
                  )}
                  <Camera aria-hidden="true" /> Manual
                </button>
              </div>
              <p className="shoot-mode-hint">
                {shotMode === 'manual'
                  ? fillMode
                    ? 'Satu pose kosong diambil setiap kali tombol ditekan. Kamu bisa berhenti kapan saja.'
                    : 'Satu pose diambil setiap kali tombol ditekan. Kamu yang mengatur ritme.'
                  : fillMode
                    ? `Semua pose kosong (${Math.max(1, remaining)}) diambil berurutan setelah satu kali tekan.`
                    : `Semua ${poses} pose diambil berurutan setelah satu kali tekan.`}
              </p>
            </div>
          )}

          {!galleryMode && camera === 'live' && (
            <div className="shoot-stage-actions">
              <motion.button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={runCameraSession}
                disabled={running || !videoReady}
                whileHover={!running && videoReady ? { y: -2 } : undefined}
                whileTap={!running && videoReady ? { scale: 0.975 } : undefined}
                transition={springSnappy}
              >
                {running ? <span className="spinner" aria-hidden="true" /> : <Camera aria-hidden="true" />}
                {running ? 'Sedang menjepret…' : primaryCameraLabel}
              </motion.button>
              {running ? (
                <button type="button" className="btn btn-secondary btn-lg" onClick={cancelRun}>
                  Batalkan hitungan
                </button>
              ) : (
                editingMode && (
                  <Link to="/review" className="btn btn-secondary btn-lg">
                    Kembali ke pemeriksaan
                  </Link>
                )
              )}
            </div>
          )}
        </motion.section>

        <motion.aside
          className="shoot-side"
          aria-label="Pose dan petunjuk"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.12 }}
        >
          <div className="clay shoot-side-card">
            <div className="shoot-side-head">
              <h2>{singleMode ? 'Pose yang diganti' : 'Pose yang dibutuhkan'}</h2>
              <span className="mono shoot-count">
                {shownCount}/{poses}
              </span>
            </div>
            <ol className="pose-slots">
              {Array.from({ length: poses }, (_, i) => {
                const photo = shownPhotos[i];
                const isActive = i === activeSlot;
                const stateLabel = photo ? 'sudah terisi' : isActive ? 'sedang diambil' : 'belum terisi';
                return (
                  <li
                    key={i}
                    className={`pose-slot${photo ? ' has-photo' : ''}${isActive ? ' is-active' : ''}`}
                    aria-label={`Pose ${i + 1}: ${stateLabel}`}
                  >
                    <span className="pose-slot-num mono">{i + 1}</span>
                    <span className="pose-slot-thumb">
                      {photo ? (
                        <motion.img
                          key={photo.length}
                          src={photo}
                          alt=""
                          initial={{ opacity: 0, scale: 0.78 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={springSnappy}
                        />
                      ) : (
                        <span aria-hidden="true">{isActive ? <Camera /> : null}</span>
                      )}
                    </span>
                    <span className="pose-slot-copy">
                      <strong>{POSE_PROMPTS[i % POSE_PROMPTS.length].name}</strong>
                      <span>{photo ? 'Sudah terisi' : isActive ? 'Bersiap…' : 'Menunggu'}</span>
                    </span>
                    {photo && <Check className="pose-slot-check" aria-hidden="true" />}
                  </li>
                );
              })}
            </ol>
          </div>

          {!galleryMode && (
            <div className="clay shoot-side-card shoot-tips">
              <h2>Supaya hasilnya rapi</h2>
              <ul>
                <li>
                  <span className="tip-icon" aria-hidden="true">
                    <Timer />
                  </span>
                  <span>
                    Hitung mundur {countdown} detik memberi waktu untuk berganti gaya. Tekan “Batalkan hitungan” kalau ingin berhenti.
                  </span>
                </li>
                <li>
                  <span className="tip-icon" aria-hidden="true">
                    <Sparkles />
                  </span>
                  <span>Prompt pose muncul di atas kamera. Tidak harus diikuti persis — pakai sebagai ide saja.</span>
                </li>
                <li>
                  <span className="tip-icon" aria-hidden="true">
                    <Images />
                  </span>
                  <span>Kamera bermasalah? Kamera bawaan, foto galeri, atau foto demo tetap bisa dipakai.</span>
                </li>
              </ul>
              <Link to={editingMode ? '/review' : galleryLink} className="link-quiet shoot-tip-link">
                {editingMode ? 'Kembali ke pemeriksaan' : 'Pakai foto galeri'} <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          )}

          {galleryMode && (
            <div className="clay shoot-side-card shoot-tips">
              <h2>Yang perlu diketahui</h2>
              <ul>
                <li>
                  <span className="tip-icon" aria-hidden="true">
                    <Images />
                  </span>
                  <span>Foto dipotong otomatis mengisi bingkai (crop tengah), jadi wajah sebaiknya berada di bagian tengah foto.</span>
                </li>
                <li>
                  <span className="tip-icon" aria-hidden="true">
                    <Timer />
                  </span>
                  <span>Gambar besar diperkecil ke sisi terpanjang 1600 px agar cepat diproses dan tetap tajam saat dicetak.</span>
                </li>
              </ul>
              <Link to={editingMode ? '/review' : '/shoot'} className="link-quiet shoot-tip-link">
                {editingMode ? 'Kembali ke pemeriksaan' : 'Pakai kamera saja'} <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          )}

          {notice && (
            <p className="status-note" role="status">
              <Info aria-hidden="true" /> {notice}
            </p>
          )}
        </motion.aside>
      </div>
    </div>
  );
}
