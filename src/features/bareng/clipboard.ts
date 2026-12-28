/** Clipboard + URL sharing helpers for Foto Bareng (no file sharing here). */

/** Copies text with the async Clipboard API and falls back to selecting the textarea. */
export async function copyTextWithFallback(text: string, textarea: HTMLTextAreaElement | null): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Permission denied or insecure context: fall through to the selection fallback.
  }
  if (!textarea) return false;
  let ok = false;
  try {
    textarea.focus({ preventScroll: true });
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  return ok;
}

/** Web Share for plain URLs (invites and replies), never files. */
export function canShareLink(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export async function shareLink(title: string, text: string, url: string): Promise<'shared' | 'cancelled' | 'failed'> {
  if (!canShareLink()) return 'failed';
  try {
    await navigator.share({ title, text, url });
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
    return 'failed';
  }
}
