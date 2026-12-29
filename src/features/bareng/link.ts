/**
 * Foto Bareng Virtual — link payload helpers.
 *
 * Everything travels inside the URL hash: no server, no upload. An invite link
 * carries the host's compressed photo, name and message; a reply link carries
 * both photos plus both names so the host can open the finished keepsake.
 */

import { DEFAULT_FRAME_ID, FRAME_MAP } from '../frames/frames';

export const BARENG_VERSION = 1 as const;

export const BARENG_NAME_MAX = 20;
export const BARENG_MESSAGE_MAX = 120;

/** Older links have no frameId and fall back to the default frame. */
export function resolveBarengFrameId(raw: unknown): string {
  return typeof raw === 'string' && FRAME_MAP[raw] ? raw : DEFAULT_FRAME_ID;
}

/** Soft ceiling for a generated link before we re-compress photos harder. */
export const BARENG_LINK_SOFT_LIMIT = 120_000;

/**
 * Hard ceiling accepted when decoding a token, to stay polite to the browser.
 * Above the worst case our own encoder can produce (two photos at the photo
 * ceiling), so every link we build is guaranteed to decode again.
 */
const BARENG_TOKEN_MAX = 1_100_000;
/** Hard ceiling for an embedded photo data URL. */
const BARENG_PHOTO_MAX = 360_000;

export const BARENG_PHOTO_MAIN = { maxDim: 520, quality: 0.62 } as const;
export const BARENG_PHOTO_COMPACT = { maxDim: 420, quality: 0.5 } as const;

export interface BarengInvite {
  v: 1;
  role: 'invite';
  name: string;
  message: string;
  photo: string;
  /** Frame chosen by the host before creating the invitation. */
  frameId: string;
  ts: number;
}

export interface BarengReply {
  v: 1;
  role: 'reply';
  from: string;
  to: string;
  message: string;
  hostName: string;
  hostPhoto: string;
  photo: string;
  frameId: string;
  ts: number;
}

export type BarengPayload = BarengInvite | BarengReply;

/* ------------------------------------------------------------------ */
/* Small text guards                                                   */
/* ------------------------------------------------------------------ */

/** Truncates by code point so surrogate pairs (emoji) never get split. */
function clampChars(text: string, max: number): string {
  const chars = Array.from(text);
  return chars.length > max ? chars.slice(0, max).join('') : text;
}

function clampName(value: unknown, max = BARENG_NAME_MAX): string {
  if (typeof value !== 'string') return '';
  return clampChars(value.replace(/\s+/g, ' ').trim(), max);
}

function clampMessage(value: unknown, max = BARENG_MESSAGE_MAX): string {
  if (typeof value !== 'string') return '';
  return clampChars(value.replace(/\r\n/g, '\n').trim(), max);
}

function isPhotoDataUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.startsWith('data:image/') &&
    value.length > 32 &&
    value.length <= BARENG_PHOTO_MAX &&
    /^data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+$/i.test(value)
  );
}

/* ------------------------------------------------------------------ */
/* UTF-8 safe base64url                                                 */
/* ------------------------------------------------------------------ */

export function encodeBarengPayload(payload: BarengPayload): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBase64Url(token: string): string | null {
  if (!token || token.length > BARENG_TOKEN_MAX) return null;
  if (!/^[A-Za-z0-9\-_]+$/.test(token)) return null;
  const std = token.replace(/-/g, '+').replace(/_/g, '/');
  const rem = std.length % 4;
  if (rem === 1) return null;
  const padded = rem === 0 ? std : std + '='.repeat(4 - rem);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

function normalizePayload(raw: unknown): BarengPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  if (data.v !== BARENG_VERSION) return null;
  const ts = typeof data.ts === 'number' && Number.isFinite(data.ts) && data.ts > 0 ? data.ts : Date.now();

  if (data.role === 'invite') {
    const name = clampName(data.name);
    const photo = data.photo;
    if (!name || !isPhotoDataUrl(photo)) return null;
    return {
      v: 1,
      role: 'invite',
      name,
      message: clampMessage(data.message),
      photo,
      frameId: resolveBarengFrameId(data.frameId),
      ts,
    };
  }

  if (data.role === 'reply') {
    const from = clampName(data.from);
    const hostName = clampName(data.hostName);
    const guestPhoto = data.photo;
    const hostPhoto = data.hostPhoto;
    if (!from || !hostName) return null;
    if (!isPhotoDataUrl(guestPhoto) || !isPhotoDataUrl(hostPhoto)) return null;
    const to = clampName(data.to) || hostName;
    return {
      v: 1,
      role: 'reply',
      from,
      to,
      message: clampMessage(data.message),
      hostName,
      hostPhoto,
      photo: guestPhoto,
      frameId: resolveBarengFrameId(data.frameId),
      ts,
    };
  }

  return null;
}

/** Decodes a `u` query token. Never throws: any problem simply yields null. */
export function decodeBarengPayload(token: string | null | undefined): BarengPayload | null {
  if (!token) return null;
  try {
    const json = decodeBase64Url(token.trim());
    if (!json) return null;
    return normalizePayload(JSON.parse(json));
  } catch {
    return null;
  }
}

export function encodeBarengInvite(input: {
  name: string;
  message: string;
  photo: string;
  frameId?: string;
  ts?: number;
}): BarengInvite | null {
  return normalizePayload({
    v: 1,
    role: 'invite',
    name: input.name,
    message: input.message,
    photo: input.photo,
    frameId: input.frameId,
    ts: input.ts ?? Date.now(),
  }) as BarengInvite | null;
}

export function encodeBarengReply(input: {
  from: string;
  to: string;
  message: string;
  hostName: string;
  hostPhoto: string;
  photo: string;
  frameId?: string;
  ts?: number;
}): BarengReply | null {
  return normalizePayload({
    v: 1,
    role: 'reply',
    from: input.from,
    to: input.to,
    message: input.message,
    hostName: input.hostName,
    hostPhoto: input.hostPhoto,
    photo: input.photo,
    frameId: input.frameId,
    ts: input.ts ?? Date.now(),
  }) as BarengReply | null;
}

/**
 * Builds the shareable link on the current origin and base path. Works on
 * localhost, a sub-path deployment, or a static host without configuration.
 */
export function buildBarengUrl(payload: BarengPayload): string {
  const token = encodeBarengPayload(payload);
  const { origin, pathname } = window.location;
  return `${origin}${pathname}#/bareng?u=${token}`;
}

/* ------------------------------------------------------------------ */
/* Photo helpers (all local, canvas-only)                              */
/* ------------------------------------------------------------------ */

/**
 * Re-encodes any image data URL to a smaller JPEG data URL. Used for camera
 * frames and to shrink photos that are about to be embedded in a reply link.
 */
export function compressDataUrl(
  dataUrl: string,
  maxDim: number = BARENG_PHOTO_MAIN.maxDim,
  quality: number = BARENG_PHOTO_MAIN.quality,
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      reject(new Error('Bukan gambar yang valid.'));
      return;
    }
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      try {
        const iw = img.naturalWidth || img.width;
        const ih = img.naturalHeight || img.height;
        if (!iw || !ih) {
          reject(new Error('Gambar tidak punya ukuran yang valid.'));
          return;
        }
        const scale = Math.min(1, maxDim / Math.max(iw, ih));
        const w = Math.max(1, Math.round(iw * scale));
        const h = Math.max(1, Math.round(ih * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Kanvas tidak didukung peramban ini.'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch {
        reject(new Error('Gambar gagal dikompres.'));
      }
    };
    img.onerror = () => reject(new Error('Gambar tidak bisa dibaca.'));
    img.src = dataUrl;
  });
}
