/**
 * Peace-sign ("dua jari") gesture helpers for the Foto Kita Blur booth.
 *
 * The hand model comes from `src/features/vision/mediapipe.ts` and is loaded on
 * demand from a CDN (needs internet once). Everything here is pure geometry on
 * MediaPipe's 21 normalised hand landmarks, so it is easy to test without a
 * camera: y grows downward, therefore an extended finger has its tip ABOVE
 * (smaller y than) its PIP joint, and a folded finger has its tip BELOW it.
 */
import type { HandTracker, Landmark } from '../vision/mediapipe';

/** How often the page runs a detection pass while the gesture toggle is on. */
export const GESTURE_INTERVAL_MS = 120;

export const HAND_LANDMARK_COUNT = 21;

// MediaPipe hand landmark indices used for the test (thumb is ignored on purpose).
const INDEX_TIP = 8;
const INDEX_PIP = 6;
const MIDDLE_TIP = 12;
const MIDDLE_PIP = 10;
const RING_TIP = 16;
const RING_PIP = 14;
const PINKY_TIP = 20;
const PINKY_PIP = 18;

function validPoint(p: Landmark | undefined | null): p is Landmark {
  return !!p && typeof p.x === 'number' && typeof p.y === 'number' && Number.isFinite(p.x) && Number.isFinite(p.y);
}

/**
 * Returns true when one hand shows a peace sign: index and middle fingers
 * extended, ring and pinky folded. Thumb position is ignored.
 */
export function isPeaceSign(landmarks: Landmark[] | null | undefined): boolean {
  if (!Array.isArray(landmarks) || landmarks.length < HAND_LANDMARK_COUNT) return false;
  const indexTip = landmarks[INDEX_TIP];
  const indexPip = landmarks[INDEX_PIP];
  const middleTip = landmarks[MIDDLE_TIP];
  const middlePip = landmarks[MIDDLE_PIP];
  const ringTip = landmarks[RING_TIP];
  const ringPip = landmarks[RING_PIP];
  const pinkyTip = landmarks[PINKY_TIP];
  const pinkyPip = landmarks[PINKY_PIP];
  if (
    !validPoint(indexTip) ||
    !validPoint(indexPip) ||
    !validPoint(middleTip) ||
    !validPoint(middlePip) ||
    !validPoint(ringTip) ||
    !validPoint(ringPip) ||
    !validPoint(pinkyTip) ||
    !validPoint(pinkyPip)
  ) {
    return false;
  }
  const twoFingersUp = indexTip.y < indexPip.y && middleTip.y < middlePip.y;
  const twoFingersFolded = ringTip.y > ringPip.y && pinkyTip.y > pinkyPip.y;
  return twoFingersUp && twoFingersFolded;
}

/** True when any detected hand in the frame is showing a peace sign. */
export function hasPeaceSign(hands: Array<Landmark[] | null | undefined> | null | undefined): boolean {
  if (!Array.isArray(hands) || hands.length === 0) return false;
  return hands.some((hand) => isPeaceSign(hand));
}

/**
 * Runs a single detection pass against a video element (a real camera or a
 * canvas fake-camera stream). Never throws: tracker hiccups, an unready video
 * or an empty result all simply mean "no peace sign right now".
 */
export function detectPeace(video: HTMLVideoElement | null, tracker: HandTracker, timestampMs: number): boolean {
  if (!video || !video.videoWidth || !video.videoHeight) return false;
  try {
    const result = tracker.detect(video, timestampMs);
    return hasPeaceSign(result?.landmarks);
  } catch {
    return false;
  }
}
