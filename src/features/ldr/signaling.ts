/**
 * Bilik Foto LDR — protocol helpers shared by the page and the compose module.
 * Nothing in this file touches PeerJS directly; the page owns connections.
 */

import { DEFAULT_FRAME_ID, FRAME_MAP, layoutForFrame } from '../frames/frames';
import type { FrameDef, LayoutDef } from '../frames/types';

export const LDR_PEER_PREFIX = 'posea-ldr-';
/** 32 unambiguous characters (no I, O, 0, 1) so random bytes map uniformly. */
export const LDR_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const LDR_CODE_LENGTH = 6;
export const LDR_NAME_MAX = 16;
export const LDR_CHAT_MAX = 120;

/** Frames expose 3, 4, or 6 photo slots; the chosen frame decides the pose count. */
export const LDR_MAX_POSES = 6;
export const LDR_DEFAULT_FRAME_ID = DEFAULT_FRAME_ID;
export const LDR_COUNTDOWN = 3;
export const LDR_START_BUFFER_MS = 700;
export const LDR_POSE_GAP_MS = 1600;
export const LDR_FLASH_MS = 260;
export const LDR_POSE_BANNER_MS = 4500;
export const LDR_REMOTE_WAIT_MS = 5000;
export const LDR_CONNECT_TIMEOUT_MS = 12000;
export const LDR_HOST_TIMEOUT_MS = 15000;
export const LDR_CHAT_LIMIT = 60;

export const LDR_PHOTO_WIDTH = 640;
export const LDR_PHOTO_HEIGHT = 480;

export type LdrRole = 'host' | 'guest';

export type LdrMessage =
  | { t: 'hello'; name: string; frameId?: string }
  | { t: 'pose'; text: string; by: string }
  | { t: 'chat'; text: string; ts: number }
  | { t: 'shoot'; by: string; frameId: string; poses: number; countdown: number }
  | { t: 'photo'; index: number; data: string }
  | { t: 'full' };

export const LDR_TEXT = {
  offline: 'Bilik live butuh internet untuk menghubungkan dua perangkat. Periksa koneksimu lalu coba lagi.',
  notFound:
    'Bilik dengan kode itu tidak ditemukan. Pastikan kodenya benar dan pembuat bilik masih membuka halamannya.',
  full: 'Bilik ini sudah berisi dua orang.',
  timeout: 'Koneksi ke bilik terlalu lama. Pastikan kedua perangkat terhubung ke internet, lalu coba lagi.',
  generic: 'Bilik gagal dihubungkan. Periksa koneksimu lalu coba lagi.',
  hostIdTaken: 'Kode bilik terus bentrok. Coba lagi untuk membuat kode baru.',
  callFailed:
    'Koneksi ke bilik terputus sebelum tersambung. Pastikan pembuat bilik masih membuka halamannya, lalu coba lagi.',
  left: 'Temanmu keluar dari bilik.',
  onlineNeeded: 'Bilik live butuh internet. Kamu masih bisa memakai bilik biasa yang berjalan di perangkat ini.',
  roomOffline:
    'Koneksi internet terputus. Panggilan yang sudah tersambung mungkin tetap berjalan, tetapi koneksi baru tidak bisa dibuat sampai kamu online lagi.',
  brokerTrouble: 'Server penghubung sedang bermasalah, tetapi panggilan yang sudah tersambung tetap berjalan langsung antarponsel.',
} as const;

export type LdrTextKey = keyof typeof LDR_TEXT;

/** Falls back to the default frame when a peer sends an unknown frame id. */
export function resolveLdrFrameId(raw: unknown): string {
  return typeof raw === 'string' && FRAME_MAP[raw] ? raw : LDR_DEFAULT_FRAME_ID;
}

export function ldrFrameFor(raw: unknown): FrameDef {
  return FRAME_MAP[resolveLdrFrameId(raw)];
}

export function ldrLayoutFor(raw: unknown): LayoutDef {
  return layoutForFrame(ldrFrameFor(raw));
}

/** Number of poses/slots for a frame id (3, 4, or 6 for the bundled frames). */
export function ldrPosesFor(raw: unknown): number {
  return ldrLayoutFor(raw).slots.length;
}

export function generateRoomCode(): string {
  const bytes = new Uint8Array(LDR_CODE_LENGTH);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = '';
  for (let i = 0; i < LDR_CODE_LENGTH; i++) out += LDR_CODE_ALPHABET[bytes[i] % LDR_CODE_ALPHABET.length];
  return out;
}

/** Uppercases, drops characters outside the alphabet, and caps at six characters. */
export function normalizeRoomCode(raw: string): string {
  let out = '';
  for (const ch of raw.toUpperCase()) {
    if (LDR_CODE_ALPHABET.includes(ch) && out.length < LDR_CODE_LENGTH) out += ch;
  }
  return out;
}

export function isValidRoomCode(code: string): boolean {
  if (code.length !== LDR_CODE_LENGTH) return false;
  for (const ch of code) if (!LDR_CODE_ALPHABET.includes(ch)) return false;
  return true;
}

/** Deterministic PeerJS id for the host of a room. */
export function hostPeerIdFor(code: string): string {
  return `${LDR_PEER_PREFIX}${normalizeRoomCode(code).toLowerCase()}`;
}

export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, LDR_NAME_MAX);
}

export function cleanChatText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, LDR_CHAT_MAX);
}

/** Invite link that works under the HashRouter on any origin/path. */
export function roomLinkFor(code: string, loc?: { origin: string; pathname: string }): string {
  const where = loc ?? (typeof window !== 'undefined' ? window.location : { origin: '', pathname: '' });
  return `${where.origin}${where.pathname}#/ldr?room=${normalizeRoomCode(code)}`;
}

/** Validates an untrusted data-channel payload before it reaches the UI. */
export function parseLdrMessage(raw: unknown): LdrMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  switch (m.t) {
    case 'hello': {
      if (typeof m.name !== 'string') return null;
      const frameId = typeof m.frameId === 'string' && FRAME_MAP[m.frameId] ? m.frameId : undefined;
      return { t: 'hello', name: cleanName(m.name) || 'Teman', ...(frameId ? { frameId } : {}) };
    }
    case 'pose': {
      if (typeof m.text !== 'string' || !m.text.trim()) return null;
      const by = typeof m.by === 'string' ? cleanName(m.by) || 'Teman' : 'Teman';
      return { t: 'pose', text: m.text.trim().slice(0, 160), by };
    }
    case 'chat': {
      if (typeof m.text !== 'string' || !m.text.trim()) return null;
      const ts = typeof m.ts === 'number' && Number.isFinite(m.ts) ? m.ts : Date.now();
      return { t: 'chat', text: m.text.trim().slice(0, LDR_CHAT_MAX), ts };
    }
    case 'shoot': {
      const by = typeof m.by === 'string' ? cleanName(m.by) || 'Teman' : 'Teman';
      const frameId = resolveLdrFrameId(m.frameId);
      // Pose count always follows the chosen frame; never trust a sender's count.
      return { t: 'shoot', by, frameId, poses: ldrPosesFor(frameId), countdown: LDR_COUNTDOWN };
    }
    case 'photo': {
      if (typeof m.index !== 'number' || !Number.isInteger(m.index) || m.index < 0 || m.index >= LDR_MAX_POSES) return null;
      if (typeof m.data !== 'string' || !m.data.startsWith('data:image/') || m.data.length > 4_000_000) return null;
      return { t: 'photo', index: m.index, data: m.data };
    }
    case 'full':
      return { t: 'full' };
    default:
      return null;
  }
}

/** Copies text with the async Clipboard API, falling back to a hidden textarea + execCommand. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Permission denied or insecure context: fall through to the legacy path.
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.left = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
