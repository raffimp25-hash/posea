/**
 * Face effects drawn with plain canvas vector paths.
 *
 * Everything here is pure geometry on MediaPipe FaceMesh landmarks (468+ points,
 * normalized 0..1 in the unmirrored source video). No image or font assets are
 * used, so the effects work offline once the landmark model has been loaded.
 */
import type { Landmark } from '../vision/mediapipe';

export type FaceEffectId =
  | 'none'
  | 'kumis'
  | 'kacamata'
  | 'topi'
  | 'kucing'
  | 'kelinci'
  | 'mahkota'
  | 'hati'
  | 'merona';

export interface FaceEffectOption {
  id: FaceEffectId;
  name: string;
}

/** Every effect in display order. `none` ("Tanpa") is the first entry and the default. */
export const FACE_EFFECTS: readonly FaceEffectOption[] = [
  { id: 'none', name: 'Tanpa' },
  { id: 'kumis', name: 'Kumis' },
  { id: 'kacamata', name: 'Kacamata' },
  { id: 'topi', name: 'Topi Pesta' },
  { id: 'kucing', name: 'Kucing' },
  { id: 'kelinci', name: 'Kelinci' },
  { id: 'mahkota', name: 'Mahkota' },
  { id: 'hati', name: 'Mata Hati' },
  { id: 'merona', name: 'Merona' },
];

/** FaceMesh landmark indices used below. */
const L = {
  noseTip: 1,
  noseTipTop: 4,
  noseBase: 2,
  upperLip: 13,
  chin: 152,
  forehead: 10,
  foreheadMid: 151,
  leftEyeOuter: 33,
  leftEyeInner: 133,
  leftEyeTop: 159,
  leftEyeBottom: 145,
  rightEyeInner: 362,
  rightEyeOuter: 263,
  rightEyeTop: 386,
  rightEyeBottom: 374,
  leftCheek: 50,
  rightCheek: 280,
  leftEdge: 234,
  rightEdge: 454,
} as const;

const MIN_LANDMARKS = 455;
const TAU = Math.PI * 2;

type Ctx = CanvasRenderingContext2D;

interface Point {
  x: number;
  y: number;
}

function isUsable(landmarks: Landmark[] | null | undefined): landmarks is Landmark[] {
  if (!landmarks || landmarks.length < MIN_LANDMARKS) return false;
  const keys = [L.leftEyeOuter, L.rightEyeOuter, L.leftEyeInner, L.rightEyeInner, L.leftCheek, L.rightCheek, L.leftEdge, L.rightEdge, L.noseTip, L.forehead];
  return keys.every((i) => {
    const p = landmarks[i];
    return p && Number.isFinite(p.x) && Number.isFinite(p.y);
  });
}

/** Returns a landmark as canvas pixel coordinates for the given canvas size. */
function toPx(landmarks: Landmark[], index: number, width: number, height: number): Point {
  const p = landmarks[index];
  return { x: p.x * width, y: p.y * height };
}

function mix(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

interface FaceFrame {
  /** Face centre (midpoint between outer eye corners / cheeks), px. */
  cx: number;
  cy: number;
  /** Face width in px (cheek-to-cheek), the main scale unit. */
  u: number;
  /** Head roll in radians (direction of the eye line). */
  roll: number;
  leftEye: Point;
  rightEye: Point;
  eyeDist: number;
  nose: Point;
  noseBase: Point;
  mouthTop: Point;
  forehead: Point;
  foreheadMid: Point;
  leftCheek: Point;
  rightCheek: Point;
  landmarks: Landmark[];
  width: number;
  height: number;
}

function readFace(landmarks: Landmark[], width: number, height: number): FaceFrame {
  const px = (i: number) => toPx(landmarks, i, width, height);
  const eL = px(L.leftEyeOuter);
  const eR = px(L.rightEyeOuter);
  const eyeDist = Math.hypot(eR.x - eL.x, eR.y - eL.y) || 1;
  const roll = Math.atan2(eR.y - eL.y, eR.x - eL.x);
  const cheekL = px(L.leftCheek);
  const cheekR = px(L.rightCheek);
  const edgeL = px(L.leftEdge);
  const edgeR = px(L.rightEdge);
  // Full cheek-to-cheek face width drives every effect's scale, so effects keep
  // their proportions whether the face is close to the lens or far away.
  const u = Math.max(Math.hypot(edgeR.x - edgeL.x, edgeR.y - edgeL.y), eyeDist * 1.7, width * 0.06);
  const leftEye = mix(mix(px(L.leftEyeOuter), px(L.leftEyeInner), 0.5), mix(px(L.leftEyeTop), px(L.leftEyeBottom), 0.5), 0.45);
  const rightEye = mix(mix(px(L.rightEyeInner), px(L.rightEyeOuter), 0.5), mix(px(L.rightEyeTop), px(L.rightEyeBottom), 0.5), 0.45);
  return {
    cx: (cheekL.x + cheekR.x) / 2,
    cy: (cheekL.y + cheekR.y) / 2,
    u,
    roll,
    leftEye,
    rightEye,
    eyeDist,
    nose: mix(px(L.noseTipTop), px(L.noseTip), 0.45),
    noseBase: px(L.noseBase),
    mouthTop: px(L.upperLip),
    forehead: px(L.forehead),
    foreheadMid: px(L.foreheadMid),
    leftCheek: cheekL,
    rightCheek: cheekR,
    landmarks,
    width,
    height,
  };
}

/** Unit "down" vector (perpendicular to the eye line) so features follow head tilt. */
function downVector(roll: number): Point {
  return { x: -Math.sin(roll), y: Math.cos(roll) };
}

function offset(p: Point, roll: number, alongEye: number, down: number): Point {
  const dx = Math.cos(roll) * alongEye - Math.sin(roll) * down;
  const dy = Math.sin(roll) * alongEye + Math.cos(roll) * down;
  return { x: p.x + dx, y: p.y + dy };
}

/** Runs `draw` in a coordinate system centred on (x, y) and rotated by the head roll. */
function inFaceSpace(ctx: Ctx, x: number, y: number, roll: number, draw: () => void): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(roll);
  draw();
  ctx.restore();
}

function roundRectPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

/* ------------------------------------------------------------------ */
/* Kumis — a curled handlebar moustache under the nose                 */
/* ------------------------------------------------------------------ */

function drawKumis(ctx: Ctx, f: FaceFrame): void {
  const u = f.u;
  const down = downVector(f.roll);
  const base = mix(f.noseBase, f.mouthTop, 0.28);
  const cx = base.x + down.x * u * 0.015;
  const cy = base.y + down.y * u * 0.015;

  inFaceSpace(ctx, cx, cy, f.roll, () => {
    ctx.fillStyle = '#3a2a23';
    ctx.strokeStyle = '#3a2a23';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const s of [-1, 1]) {
      // Main lobe: thick at the centre, dipping slightly and tapering outward.
      ctx.beginPath();
      ctx.moveTo(0, -0.032 * u);
      ctx.bezierCurveTo(0.056 * u * s, -0.082 * u, 0.15 * u * s, -0.086 * u, 0.212 * u * s, -0.038 * u);
      ctx.bezierCurveTo(0.248 * u * s, -0.009 * u, 0.268 * u * s, 0.027 * u, 0.248 * u * s, 0.056 * u);
      ctx.bezierCurveTo(0.196 * u * s, 0.079 * u, 0.086 * u * s, 0.07 * u, 0, 0.03 * u);
      ctx.closePath();
      ctx.fill();

      // Curled tip sweeping outward and up.
      ctx.lineWidth = 0.036 * u;
      ctx.beginPath();
      ctx.moveTo(0.218 * u * s, 0.04 * u);
      ctx.bezierCurveTo(0.282 * u * s, 0.045 * u, 0.322 * u * s, -0.01 * u, 0.29 * u * s, -0.074 * u);
      ctx.stroke();

      // Tiny inner curl so the tip reads as a twirl rather than a hook.
      ctx.lineWidth = 0.024 * u;
      ctx.beginPath();
      ctx.moveTo(0.29 * u * s, -0.074 * u);
      ctx.quadraticCurveTo(0.264 * u * s, -0.094 * u, 0.248 * u * s, -0.064 * u);
      ctx.stroke();
    }

    // Soft highlight along the top of the left lobe.
    ctx.strokeStyle = 'rgba(255, 235, 215, 0.22)';
    ctx.lineWidth = 0.014 * u;
    ctx.beginPath();
    ctx.moveTo(-0.045 * u, -0.042 * u);
    ctx.quadraticCurveTo(-0.105 * u, -0.064 * u, -0.165 * u, -0.045 * u);
    ctx.stroke();
  });
}

/* ------------------------------------------------------------------ */
/* Kacamata — round wire glasses around both eyes with a bridge        */
/* ------------------------------------------------------------------ */

function drawKacamata(ctx: Ctx, f: FaceFrame): void {
  const u = f.u;
  const mid = mix(f.leftEye, f.rightEye, 0.5);
  const r = Math.min(0.2 * u, Math.max(0.085 * u, f.eyeDist * 0.37));
  const cos = Math.cos(f.roll);
  const sin = Math.sin(f.roll);
  const local = (p: Point): Point => {
    const dx = p.x - mid.x;
    const dy = p.y - mid.y;
    return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos };
  };
  const le = local(f.leftEye);
  const re = local(f.rightEye);

  inFaceSpace(ctx, mid.x, mid.y, f.roll, () => {
    const frame = '#2a2c31';

    // Temples reaching toward the sides of the head.
    ctx.strokeStyle = frame;
    ctx.lineWidth = Math.max(1.5, 0.026 * u);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(le.x - r, le.y - 0.012 * u);
    ctx.lineTo(le.x - r - 0.085 * u, le.y - 0.035 * u);
    ctx.moveTo(re.x + r, re.y - 0.012 * u);
    ctx.lineTo(re.x + r + 0.085 * u, re.y - 0.035 * u);
    ctx.stroke();

    // Lenses: faint glass tint, then the frame ring on top.
    for (const eye of [le, re]) {
      ctx.beginPath();
      ctx.arc(eye.x, eye.y, r, 0, TAU);
      ctx.fillStyle = 'rgba(226, 238, 244, 0.22)';
      ctx.fill();
    }
    ctx.strokeStyle = frame;
    ctx.lineWidth = Math.max(2, 0.03 * u);
    for (const eye of [le, re]) {
      ctx.beginPath();
      ctx.arc(eye.x, eye.y, r, 0, TAU);
      ctx.stroke();
    }

    // Arched bridge.
    ctx.lineWidth = Math.max(2, 0.028 * u);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(le.x + r, le.y - 0.006 * u);
    ctx.quadraticCurveTo((le.x + re.x) / 2, Math.min(le.y, re.y) - 0.055 * u, re.x - r, re.y - 0.006 * u);
    ctx.stroke();

    // Glints on the upper-left of each lens.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.lineWidth = Math.max(1.4, 0.02 * u);
    for (const eye of [le, re]) {
      ctx.beginPath();
      ctx.arc(eye.x, eye.y, r * 0.7, Math.PI * 1.08, Math.PI * 1.34);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(eye.x, eye.y, r * 0.52, Math.PI * 1.1, Math.PI * 1.24);
      ctx.stroke();
    }
  });
}

/* ------------------------------------------------------------------ */
/* Topi Pesta — striped cone party hat perched on the forehead         */
/* ------------------------------------------------------------------ */

const PARTY_STRIPES = ['#d98b8b', '#8fa8a0', '#e0b46a', '#7e9cb3'];

function drawTopi(ctx: Ctx, f: FaceFrame): void {
  const u = f.u;
  const down = downVector(f.roll);
  const baseCenter = { x: f.forehead.x + down.x * u * 0.02, y: f.forehead.y + down.y * u * 0.02 };
  const half = 0.34 * u;
  const apex = { x: 0.055 * u, y: -0.6 * u };

  inFaceSpace(ctx, baseCenter.x, baseCenter.y, f.roll, () => {
    // Cone silhouette.
    const cone = () => {
      ctx.beginPath();
      ctx.moveTo(-half, 0.012 * u);
      ctx.quadraticCurveTo(-half * 0.4, 0.034 * u, 0, 0.04 * u);
      ctx.quadraticCurveTo(half * 0.4, 0.034 * u, half, 0.012 * u);
      ctx.lineTo(apex.x, apex.y);
      ctx.closePath();
    };

    cone();
    ctx.fillStyle = '#f8f3e8';
    ctx.fill();

    // Diagonal stripes clipped to the cone.
    ctx.save();
    cone();
    ctx.clip();
    ctx.lineWidth = 0.1 * u;
    const stride = 0.17 * u;
    for (let i = -9; i < 9; i++) {
      ctx.strokeStyle = PARTY_STRIPES[((i % PARTY_STRIPES.length) + PARTY_STRIPES.length) % PARTY_STRIPES.length];
      const x = i * stride;
      ctx.beginPath();
      ctx.moveTo(x - 0.34 * u, 0.06 * u);
      ctx.lineTo(x + 0.3 * u + 0.12 * u, apex.y - 0.05 * u);
      ctx.stroke();
    }
    // Gentle shading toward the right edge so the cone reads as round.
    const shade = ctx.createLinearGradient(apex.x, 0, half, 0);
    shade.addColorStop(0, 'rgba(31, 36, 41, 0)');
    shade.addColorStop(1, 'rgba(31, 36, 41, 0.22)');
    ctx.fillStyle = shade;
    ctx.fillRect(-half - 4, apex.y - 4, half * 2 + 8, u - apex.y + 8);
    ctx.restore();

    // Outline.
    cone();
    ctx.strokeStyle = 'rgba(31, 36, 41, 0.5)';
    ctx.lineWidth = Math.max(1.5, 0.02 * u);
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Rolled brim along the forehead.
    roundRectPath(ctx, -half - 0.025 * u, -0.012 * u, (half + 0.025 * u) * 2, 0.07 * u, 0.035 * u);
    ctx.fillStyle = '#f3ead8';
    ctx.fill();
    ctx.strokeStyle = 'rgba(31, 36, 41, 0.45)';
    ctx.lineWidth = Math.max(1.2, 0.016 * u);
    ctx.stroke();

    // Pom-pom on the tip.
    ctx.beginPath();
    ctx.arc(apex.x, apex.y - 0.025 * u, 0.075 * u, 0, TAU);
    ctx.fillStyle = '#f7f1e4';
    ctx.fill();
    ctx.strokeStyle = 'rgba(31, 36, 41, 0.4)';
    ctx.lineWidth = Math.max(1.2, 0.016 * u);
    ctx.stroke();
    for (const [ox, oy, rr] of [
      [-0.03, -0.025, 0.028],
      [0.03, -0.03, 0.026],
      [0.0, -0.075, 0.026],
    ] as const) {
      ctx.beginPath();
      ctx.arc(apex.x + ox * u, apex.y - 0.025 * u + oy * u, rr * u, 0, TAU);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fill();
    }
  });
}

/* ------------------------------------------------------------------ */
/* Kucing — cat ears, a pink nose and whiskers                         */
/* ------------------------------------------------------------------ */

function triangularEar(
  ctx: Ctx,
  outer: [number, number],
  inner: [number, number],
  tip: [number, number],
  u: number,
): void {
  ctx.beginPath();
  ctx.moveTo(outer[0] * u, outer[1] * u);
  ctx.lineTo(tip[0] * u, tip[1] * u);
  ctx.lineTo(inner[0] * u, inner[1] * u);
  ctx.closePath();
}

function drawKucing(ctx: Ctx, f: FaceFrame): void {
  const u = f.u;
  const down = downVector(f.roll);

  // Ears sit along the top of the head, in head-roll space anchored on the forehead.
  const top = { x: f.forehead.x + down.x * u * 0.045, y: f.forehead.y + down.y * u * 0.045 };
  inFaceSpace(ctx, top.x, top.y, f.roll, () => {
    const earFill = '#453630';
    const innerFill = '#f0b4bb';
    ctx.lineJoin = 'round';
    for (const s of [-1, 1]) {
      const outer: [number, number] = [0.43 * s, 0.09];
      const inner: [number, number] = [0.135 * s, -0.02];
      const tip: [number, number] = [0.39 * s, -0.31];
      triangularEar(ctx, outer, inner, tip, u);
      ctx.fillStyle = earFill;
      ctx.fill();
      ctx.strokeStyle = 'rgba(31, 26, 24, 0.55)';
      ctx.lineWidth = Math.max(1.4, 0.02 * u);
      ctx.stroke();

      triangularEar(ctx, [0.355 * s, 0.055], [0.205 * s, 0.0], [0.35 * s, -0.2], u);
      ctx.fillStyle = innerFill;
      ctx.fill();
    }
  });

  // Pink nose on the nose tip.
  inFaceSpace(ctx, f.nose.x, f.nose.y, f.roll, () => {
    ctx.beginPath();
    ctx.moveTo(0, 0.042 * u);
    ctx.bezierCurveTo(-0.03 * u, 0.02 * u, -0.062 * u, 0.006 * u, -0.058 * u, -0.018 * u);
    ctx.bezierCurveTo(-0.054 * u, -0.04 * u, -0.02 * u, -0.036 * u, 0, -0.012 * u);
    ctx.bezierCurveTo(0.02 * u, -0.036 * u, 0.054 * u, -0.04 * u, 0.058 * u, -0.018 * u);
    ctx.bezierCurveTo(0.062 * u, 0.006 * u, 0.03 * u, 0.02 * u, 0, 0.042 * u);
    ctx.closePath();
    ctx.fillStyle = '#e78795';
    ctx.fill();
    ctx.strokeStyle = 'rgba(150, 70, 84, 0.65)';
    ctx.lineWidth = Math.max(1.2, 0.014 * u);
    ctx.stroke();

    // Little highlight.
    ctx.beginPath();
    ctx.ellipse(-0.016 * u, -0.014 * u, 0.017 * u, 0.009 * u, -0.4, 0, TAU);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fill();

    // Philtrum down toward the lip.
    ctx.strokeStyle = 'rgba(58, 42, 35, 0.7)';
    ctx.lineWidth = Math.max(1.4, 0.018 * u);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0.046 * u);
    ctx.lineTo(0, 0.082 * u);
    ctx.stroke();
  });

  // Whiskers fanning out from beside the nose, over the cheeks.
  const whiskerBase = { x: f.nose.x + down.x * u * 0.055, y: f.nose.y + down.y * u * 0.055 };
  inFaceSpace(ctx, whiskerBase.x, whiskerBase.y, f.roll, () => {
    const tips: Array<[number, number]> = [
      [0.46, -0.075],
      [0.49, 0.005],
      [0.45, 0.085],
    ];
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      for (const [tx, ty] of tips) {
        ctx.beginPath();
        ctx.moveTo(0.075 * u * s, 0.005 * u + ty * 0.12 * u);
        ctx.quadraticCurveTo(0.24 * u * s, ty * 0.42 * u, tx * u * s, ty * u);
        ctx.strokeStyle = 'rgba(31, 36, 41, 0.42)';
        ctx.lineWidth = Math.max(2.2, 0.026 * u);
        ctx.stroke();
        ctx.strokeStyle = '#fbf6ee';
        ctx.lineWidth = Math.max(1.2, 0.013 * u);
        ctx.stroke();
      }
    }
  });
}

/* ------------------------------------------------------------------ */
/* Kelinci — tall bunny ears with pink inner ears                      */
/* ------------------------------------------------------------------ */

function drawKelinci(ctx: Ctx, f: FaceFrame): void {
  const u = f.u;
  const down = downVector(f.roll);
  const top = { x: f.forehead.x + down.x * u * 0.055, y: f.forehead.y + down.y * u * 0.055 };

  inFaceSpace(ctx, top.x, top.y, f.roll, () => {
    for (const s of [-1, 1]) {
      const tilt = 0.16 * s;
      const cx = 0.17 * u * s;
      const cyBase = -0.26 * u;

      ctx.save();
      ctx.translate(cx, cyBase);
      ctx.rotate(tilt);

      // Outer ear.
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.088 * u, 0.34 * u, 0, 0, TAU);
      ctx.fillStyle = '#f7f3ec';
      ctx.fill();
      ctx.strokeStyle = 'rgba(31, 36, 41, 0.42)';
      ctx.lineWidth = Math.max(1.5, 0.02 * u);
      ctx.stroke();

      // Slightly darker base so the ear feels attached to the head.
      const baseShade = ctx.createLinearGradient(0, 0.26 * u, 0, 0.02 * u);
      baseShade.addColorStop(0, 'rgba(212, 195, 163, 0.42)');
      baseShade.addColorStop(1, 'rgba(212, 195, 163, 0)');
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.088 * u, 0.34 * u, 0, 0, TAU);
      ctx.fillStyle = baseShade;
      ctx.fill();

      // Inner ear.
      ctx.beginPath();
      ctx.ellipse(0, 0.05 * u, 0.045 * u, 0.235 * u, 0, 0, TAU);
      ctx.fillStyle = '#f0b3bb';
      ctx.fill();
      ctx.strokeStyle = 'rgba(190, 110, 124, 0.45)';
      ctx.lineWidth = Math.max(1.1, 0.014 * u);
      ctx.stroke();

      ctx.restore();
    }
  });
}

/* ------------------------------------------------------------------ */
/* Mahkota — a small gold crown with gems                              */
/* ------------------------------------------------------------------ */

function gem(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(91, 62, 14, 0.7)';
  ctx.lineWidth = Math.max(1, r * 0.32);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - r * 0.32, y - r * 0.32, r * 0.3, 0, TAU);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.fill();
}

function drawMahkota(ctx: Ctx, f: FaceFrame): void {
  const u = f.u;
  const down = downVector(f.roll);
  const top = { x: f.forehead.x + down.x * u * 0.035, y: f.forehead.y + down.y * u * 0.035 };

  inFaceSpace(ctx, top.x, top.y, f.roll, () => {
    const body = () => {
      ctx.beginPath();
      ctx.moveTo(-0.255 * u, -0.07 * u);
      ctx.lineTo(-0.295 * u, -0.3 * u);
      ctx.quadraticCurveTo(-0.205 * u, -0.235 * u, -0.145 * u, -0.155 * u);
      ctx.lineTo(0, -0.385 * u);
      ctx.lineTo(0.145 * u, -0.155 * u);
      ctx.quadraticCurveTo(0.205 * u, -0.235 * u, 0.295 * u, -0.3 * u);
      ctx.lineTo(0.255 * u, -0.07 * u);
      ctx.quadraticCurveTo(0, -0.04 * u, -0.255 * u, -0.07 * u);
      ctx.closePath();
    };

    body();
    ctx.fillStyle = '#e7b94d';
    ctx.fill();
    ctx.strokeStyle = '#a87c27';
    ctx.lineWidth = Math.max(1.6, 0.022 * u);
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Lighter inner facet for a metallic feel.
    ctx.beginPath();
    ctx.moveTo(-0.19 * u, -0.085 * u);
    ctx.lineTo(-0.225 * u, -0.235 * u);
    ctx.lineTo(-0.13 * u, -0.145 * u);
    ctx.lineTo(0, -0.32 * u);
    ctx.lineTo(0.03 * u, -0.075 * u);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 236, 176, 0.5)';
    ctx.fill();

    // Band along the base.
    roundRectPath(ctx, -0.275 * u, -0.105 * u, 0.55 * u, 0.085 * u, 0.03 * u);
    ctx.fillStyle = '#d7a33a';
    ctx.fill();
    ctx.strokeStyle = '#a87c27';
    ctx.lineWidth = Math.max(1.4, 0.018 * u);
    ctx.stroke();

    // Gems: one on each peak, a larger one in the centre, pearls on the band.
    gem(ctx, -0.292 * u, -0.287 * u, 0.036 * u, '#e1798b');
    gem(ctx, 0.292 * u, -0.287 * u, 0.036 * u, '#e1798b');
    gem(ctx, 0, -0.368 * u, 0.046 * u, '#7fb1b6');
    for (const gx of [-0.17, 0, 0.17]) {
      ctx.beginPath();
      ctx.arc(gx * u, -0.062 * u, 0.018 * u, 0, TAU);
      ctx.fillStyle = '#fbeecb';
      ctx.fill();
    }
  });
}

/* ------------------------------------------------------------------ */
/* Hati — heart-shaped eyes                                            */
/* ------------------------------------------------------------------ */

function heartPath(ctx: Ctx, s: number): void {
  ctx.beginPath();
  ctx.moveTo(0, 0.98 * s);
  ctx.bezierCurveTo(-1.38 * s, 0.06 * s, -1.18 * s, -1.08 * s, -0.52 * s, -0.9 * s);
  ctx.bezierCurveTo(-0.18 * s, -0.82 * s, 0, -0.55 * s, 0, -0.4 * s);
  ctx.bezierCurveTo(0, -0.55 * s, 0.18 * s, -0.82 * s, 0.52 * s, -0.9 * s);
  ctx.bezierCurveTo(1.18 * s, -1.08 * s, 1.38 * s, 0.06 * s, 0, 0.98 * s);
  ctx.closePath();
}

function drawHati(ctx: Ctx, f: FaceFrame): void {
  const s = Math.min(0.135 * f.u, f.eyeDist * 0.3);
  for (const eye of [f.leftEye, f.rightEye]) {
    inFaceSpace(ctx, eye.x, eye.y + s * 0.08, f.roll, () => {
      heartPath(ctx, s);
      ctx.fillStyle = '#e2576c';
      ctx.fill();
      ctx.strokeStyle = '#ab384d';
      ctx.lineWidth = Math.max(1.6, 0.018 * f.u);
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Glossy highlight on the upper-left lobe.
      ctx.beginPath();
      ctx.ellipse(-0.46 * s, -0.46 * s, 0.24 * s, 0.14 * s, -0.55, 0, TAU);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.fill();
    });
  }
}

/* ------------------------------------------------------------------ */
/* Merona — soft rosy cheeks with tiny blush strokes                   */
/* ------------------------------------------------------------------ */

function blush(ctx: Ctx, x: number, y: number, rx: number, ry: number, roll: number, alpha: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(roll);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(232, 112, 128, ${alpha})`);
  g.addColorStop(0.55, `rgba(236, 130, 142, ${alpha * 0.62})`);
  g.addColorStop(1, 'rgba(240, 150, 160, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawMerona(ctx: Ctx, f: FaceFrame): void {
  const u = f.u;
  const pull = (p: Point, t: number): Point => ({ x: p.x + (f.cx - p.x) * t, y: p.y + (f.cy - p.y) * t });

  // Blush sits slightly inward from the cheekbone landmarks so it frames the smile.
  const left = pull(f.leftCheek, 0.12);
  const right = pull(f.rightCheek, 0.12);
  const rx = 0.145 * u;
  const ry = 0.095 * u;

  for (const c of [left, right]) {
    blush(ctx, c.x, c.y, rx, ry, f.roll, 0.62);

    // Three tiny diagonal blush strokes.
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(f.roll);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.lineWidth = Math.max(1.4, 0.02 * u);
    ctx.lineCap = 'round';
    for (const ox of [-0.06, 0, 0.06]) {
      const bx = ox * u;
      ctx.beginPath();
      ctx.moveTo(bx - 0.024 * u, 0.032 * u);
      ctx.lineTo(bx + 0.024 * u, -0.032 * u);
      ctx.stroke();
    }
    ctx.restore();
  }

  // A whisper of warmth on the nose tip.
  const nose = offset(f.nose, f.roll, 0, 0.01 * u);
  blush(ctx, nose.x, nose.y, 0.075 * u, 0.055 * u, f.roll, 0.34);
}

const DRAWERS: Record<Exclude<FaceEffectId, 'none'>, (ctx: Ctx, f: FaceFrame) => void> = {
  kumis: drawKumis,
  kacamata: drawKacamata,
  topi: drawTopi,
  kucing: drawKucing,
  kelinci: drawKelinci,
  mahkota: drawMahkota,
  hati: drawHati,
  merona: drawMerona,
};

/**
 * Draws one face effect on a canvas of any size. `landmarks` are MediaPipe
 * FaceMesh landmarks normalized 0..1 over the full canvas (the unmirrored video
 * frame). Does nothing for `none` or when the landmarks are incomplete.
 */
export function drawFaceEffect(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  landmarks: Landmark[] | null | undefined,
  effectId: FaceEffectId,
): void {
  if (effectId === 'none' || width <= 0 || height <= 0) return;
  if (!isUsable(landmarks)) return;
  const draw = DRAWERS[effectId];
  if (!draw) return;
  ctx.save();
  try {
    const face = readFace(landmarks, width, height);
    draw(ctx, face);
  } finally {
    ctx.restore();
  }
}

/**
 * Captures the current video frame as a JPEG data URL (optionally mirrored, like
 * the preview) and burns the active face effect into the saved pixels. Falls back
 * to a plain frame when no usable landmarks are available, so capture never fails
 * because of the effect.
 */
export function captureWithFaceEffect(
  video: HTMLVideoElement,
  mirror: boolean,
  maxDim: number,
  effectId: FaceEffectId,
  landmarks: Landmark[] | null | undefined,
  quality = 0.9,
): string {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) throw new Error('Kamera belum siap. Tunggu sebentar lalu coba lagi.');
  const scale = Math.min(1, maxDim / Math.max(vw, vh));
  const w = Math.max(1, Math.round(vw * scale));
  const h = Math.max(1, Math.round(vh * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Kanvas tidak didukung peramban ini.');

  // The same mirror transform applies to the frame and the effect, so landmarks
  // stay in unmirrored normalized coordinates and land on the mirrored face.
  if (mirror) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, 0, 0, w, h);
  if (effectId !== 'none' && isUsable(landmarks)) {
    try {
      drawFaceEffect(ctx, w, h, landmarks, effectId);
    } catch {
      // A drawing hiccup must never cost the user their photo.
    }
  }
  return c.toDataURL('image/jpeg', quality);
}
