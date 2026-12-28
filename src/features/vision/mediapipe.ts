/**
 * On-demand MediaPipe vision helpers (face landmarks and hand landmarks).
 *
 * The WASM bundle and model files are fetched from the public CDN only when
 * someone picks a face effect or the peace-gesture blur, so they never bloat
 * the offline precache. Every helper rejects with a normal Error when the
 * network is unavailable — callers show a friendly note and keep working.
 */

export interface Landmark {
  x: number;
  y: number;
  z?: number;
}

const TASKS_VERSION = '1.1.1';
const BUNDLE_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VERSION}`;
const WASM_URL = `${BUNDLE_URL}/wasm`;
const FACE_MODEL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const HAND_MODEL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

interface RawLandmarker {
  detectForVideo(video: HTMLVideoElement, timestamp: number): Record<string, unknown>;
  close?(): void;
}

interface VisionModule {
  FilesetResolver: { forVisionTasks(path: string): Promise<unknown> };
  FaceLandmarker: { createFromOptions(fileset: unknown, options: Record<string, unknown>): Promise<RawLandmarker> };
  HandLandmarker: { createFromOptions(fileset: unknown, options: Record<string, unknown>): Promise<RawLandmarker> };
}

export interface FaceTracker {
  /** Returns landmark arrays (one per detected face), normalized 0..1 in the source video. */
  detect(video: HTMLVideoElement, timestampMs: number): Landmark[][];
  close(): void;
}

export interface HandTracker {
  /** Returns normalized landmarks for every detected hand. */
  detect(video: HTMLVideoElement, timestampMs: number): { landmarks: Landmark[][]; handedness: string[][] };
  close(): void;
}

let visionPromise: Promise<VisionModule> | null = null;

function loadVision(): Promise<VisionModule> {
  if (!visionPromise) {
    const url = `${BUNDLE_URL}/vision_bundle.mjs`;
    visionPromise = (import(/* @vite-ignore */ url) as Promise<VisionModule>).catch((err: unknown) => {
      visionPromise = null;
      throw err instanceof Error ? err : new Error('Pustaka visi gagal dimuat.');
    });
  }
  return visionPromise;
}

async function createRawLandmarker(kind: 'face' | 'hand'): Promise<RawLandmarker> {
  const vision = await loadVision();
  const fileset = await vision.FilesetResolver.forVisionTasks(WASM_URL);
  const base = kind === 'face'
    ? {
        baseOptions: { modelAssetPath: FACE_MODEL, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numFaces: 2,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false,
      }
    : {
        baseOptions: { modelAssetPath: HAND_MODEL, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numHands: 2,
      };
  const Ctor = kind === 'face' ? vision.FaceLandmarker : vision.HandLandmarker;
  try {
    return await Ctor.createFromOptions(fileset, base);
  } catch {
    // Devices without WebGL fall back to the CPU delegate.
    const cpu = {
      ...base,
      baseOptions: { ...base.baseOptions, delegate: 'CPU' },
    };
    return Ctor.createFromOptions(fileset, cpu);
  }
}

/** Lazily loads the face landmark model (≈3.7 MB, needs internet once). */
export async function createFaceTracker(): Promise<FaceTracker> {
  const raw = await createRawLandmarker('face');
  let lastTs = 0;
  return {
    detect(video, timestampMs) {
      if (!video.videoWidth || !video.videoHeight) return [];
      const ts = Math.max(Math.round(timestampMs), lastTs + 1);
      lastTs = ts;
      const result = raw.detectForVideo(video, ts);
      return Array.isArray(result.faceLandmarks) ? (result.faceLandmarks as Landmark[][]) : [];
    },
    close() {
      try {
        raw.close?.();
      } catch {
        // Closing an already-closed landmarker is harmless.
      }
    },
  };
}

/** Lazily loads the hand landmark model (≈7.8 MB, needs internet once). */
export async function createHandTracker(): Promise<HandTracker> {
  const raw = await createRawLandmarker('hand');
  let lastTs = 0;
  return {
    detect(video, timestampMs) {
      if (!video.videoWidth || !video.videoHeight) return { landmarks: [], handedness: [] };
      const ts = Math.max(Math.round(timestampMs), lastTs + 1);
      lastTs = ts;
      const result = raw.detectForVideo(video, ts);
      const landmarks = Array.isArray(result.landmarks) ? (result.landmarks as Landmark[][]) : [];
      const rawHands = (result.handednesses ?? result.handedness ?? []) as Array<Array<{ categoryName?: string }> | string>;
      const handedness = rawHands.map((entry) => {
        if (typeof entry === 'string') return [entry];
        if (Array.isArray(entry)) return entry.map((c) => c?.categoryName ?? '');
        return [];
      });
      return { landmarks, handedness };
    },
    close() {
      try {
        raw.close?.();
      } catch {
        // Closing an already-closed landmarker is harmless.
      }
    },
  };
}
