import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Heart,
  Info,
  Link2,
  Lock,
  RefreshCw,
  Send,
  Share2,
  Sparkles,
  Users,
} from 'lucide-react';
import { usePageTitle } from '../components/Logo';
import { EASE_OUT, springSnappy } from '../components/Motion';
import { CompositionCanvas } from '../components/CompositionCanvas';
import { FramePickField } from '../components/FramePickField';
import { celebrate } from '../lib/celebrate';
import {
  EXPORT_IMAGE_MIME,
  EXPORT_IMAGE_QUALITY,
  canShareFiles,
  canvasToBlob,
  requestSaveTarget,
  safeFilename,
  saveWithTarget,
  shareFile,
} from '../features/export/exporters';
import { imageFileToDataUrl } from '../features/media/files';
import { formatDateLong } from '../features/frames/engine';
import { DEFAULT_FRAME_ID, FRAME_MAP, layoutForFrame } from '../features/frames/frames';
import type { SongInfo } from '../features/frames/types';
import { canShareLink, copyTextWithFallback, shareLink } from '../features/bareng/clipboard';
import { barengFileStamp, barengPairPhotos, composeBareng } from '../features/bareng/compose';
import {
  BARENG_LINK_SOFT_LIMIT,
  BARENG_MESSAGE_MAX,
  BARENG_NAME_MAX,
  BARENG_PHOTO_COMPACT,
  BARENG_PHOTO_MAIN,
  buildBarengUrl,
  compressDataUrl,
  decodeBarengPayload,
  encodeBarengInvite,
  encodeBarengReply,
  resolveBarengFrameId,
  type BarengInvite,
  type BarengReply,
} from '../features/bareng/link';
import { PhotoPicker, type PhotoSource } from '../features/bareng/PhotoPicker';
import '../styles/bareng.css';

const IDEA_CHIPS = ['Ayo foto bareng dari jauh!', 'Kangen, jadi kita pose dulu.', 'Satu bingkai, dua kota.', 'Dari jauh tetap kompak.'];
const PREVIEW_SONG: SongInfo = { title: 'Lo-fi Posea', artist: 'Posea Studio' };

interface Note {
  tone: 'ok' | 'error' | 'info';
  text: string;
}

function StatusNote({ note }: { note: Note | null }) {
  if (!note) return null;
  return (
    <p
      className={`status-note${note.tone === 'ok' ? ' is-ok' : note.tone === 'error' ? ' is-error' : ''}`}
      role={note.tone === 'error' ? 'alert' : 'status'}
    >
      {note.tone === 'ok' ? <Check aria-hidden="true" /> : <Info aria-hidden="true" />}
      {note.text}
    </p>
  );
}

function formatCount(n: number): string {
  return n.toLocaleString('id-ID');
}

function cleanName(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

/* ------------------------------------------------------------------ */
/* Postcard preview (HTML mock of the canvas keepsake)                 */
/* ------------------------------------------------------------------ */

interface PostcardPreviewProps {
  frameId?: string | null;
  hostName: string;
  hostPhoto: string | null;
  guestName: string;
  guestPhoto: string | null;
  message: string;
  date: number | Date;
  emptyQuote: string;
}

const PREVIEW_LAYERS: never[] = [];
const EMPTY_PHOTOS: (string | null)[] = [];

function PostcardPreview({
  frameId,
  hostName,
  hostPhoto,
  guestName,
  guestPhoto,
  message,
  date,
  emptyQuote,
}: PostcardPreviewProps) {
  const when = date instanceof Date ? date : new Date(date);
  const frame = FRAME_MAP[resolveBarengFrameId(frameId)];
  const layout = layoutForFrame(frame);
  const paletteId = frame.palettes.includes('putih') ? 'putih' : frame.palettes[0];
  const [pairPhotos, setPairPhotos] = useState<(string | null)[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!hostPhoto) {
      setPairPhotos(null);
      return;
    }
    void barengPairPhotos(hostPhoto, guestPhoto, frame.id)
      .then((photos) => {
        if (!cancelled) setPairPhotos(photos);
      })
      .catch(() => {
        if (!cancelled) setPairPhotos(null);
      });
    return () => {
      cancelled = true;
    };
  }, [hostPhoto, guestPhoto, frame.id]);

  const options = useMemo(
    () => ({
      layout,
      frameId: frame.id,
      paletteId,
      title: frame.sampleTitle,
      filterId: 'original',
      song: PREVIEW_SONG,
      photos: hostPhoto ? pairPhotos ?? EMPTY_PHOTOS : EMPTY_PHOTOS,
      layers: PREVIEW_LAYERS,
      customFrame: null,
    }),
    [layout, frame.id, frame.sampleTitle, paletteId, hostPhoto, pairPhotos],
  );

  return (
    <div className="bareng-postcard" aria-hidden="true">
      <div className="bareng-postcard-frame">
        <CompositionCanvas options={options} width={600} label={`Pratinjau frame ${frame.name}`} />
      </div>
      <div className="bareng-postcard-meta">
        <div className="bareng-postcard-names">
          <div>
            <strong>{hostName || 'Nama kamu'}</strong>
            <span>tuan rumah</span>
          </div>
          <div>
            <strong>{guestName || 'Temanmu'}</strong>
            <span>tamu</span>
          </div>
        </div>
        {message ? (
          <p className="bareng-postcard-quote">“{message}”</p>
        ) : (
          <p className="bareng-postcard-quote is-empty">{emptyQuote}</p>
        )}
        <div className="bareng-postcard-foot">
          <Heart /> {frame.name} · {layout.slots.length} pose · {formatDateLong(when)}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Host mode — create an invitation link                               */
/* ------------------------------------------------------------------ */

interface InviteResult {
  url: string;
  payload: BarengInvite;
  compacted: boolean;
}

function HostFlow() {
  const [frameId, setFrameId] = useState<string | null>(null);
  const [frameError, setFrameError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [source, setSource] = useState<PhotoSource | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [invite, setInvite] = useState<InviteResult | null>(null);
  const [note, setNote] = useState<Note | null>(null);

  const aliveRef = useRef(true);
  const linkRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const handleFile = async (file: File) => {
    setPhotoError(null);
    setBuildError(null);
    if (!file.type.startsWith('image/')) {
      setPhotoError('Berkas itu bukan gambar. Pilih foto JPG, PNG, atau WEBP dari galeri.');
      return;
    }
    setPhotoBusy(true);
    try {
      const dataUrl = await imageFileToDataUrl(file, BARENG_PHOTO_MAIN.maxDim, BARENG_PHOTO_MAIN.quality);
      if (!aliveRef.current) return;
      setPhoto(dataUrl);
      setSource({ kind: 'file', file });
    } catch (err) {
      if (aliveRef.current) {
        setPhotoError(err instanceof Error ? err.message : 'Foto tidak bisa dibaca. Coba pilih foto lain.');
      }
    } finally {
      if (aliveRef.current) setPhotoBusy(false);
    }
  };

  const handleCapture = (dataUrl: string, nextSource: PhotoSource) => {
    setPhotoError(null);
    setBuildError(null);
    setPhoto(dataUrl);
    setSource(nextSource);
  };

  const handleClear = () => {
    setPhoto(null);
    setSource(null);
    setPhotoError(null);
  };

  const compressHarder = async (src: PhotoSource): Promise<string | null> => {
    try {
      if (src.kind === 'file') {
        return await imageFileToDataUrl(src.file, BARENG_PHOTO_COMPACT.maxDim, BARENG_PHOTO_COMPACT.quality);
      }
      return await compressDataUrl(src.dataUrl, BARENG_PHOTO_COMPACT.maxDim, BARENG_PHOTO_COMPACT.quality);
    } catch {
      return null;
    }
  };

  const buildInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (building || photoBusy) return;
    const nextFrameId = frameId && FRAME_MAP[frameId] ? frameId : null;
    const nextName = cleanName(name);
    const nextMessage = message.replace(/\r\n/g, '\n').trim();
    if (!nextFrameId) {
      setFrameError('Pilih frame dulu sebelum membuat undangan.');
      document.querySelector<HTMLButtonElement>('.frame-pick-empty')?.focus();
      return;
    }
    setFrameError(null);
    if (!nextName) {
      setBuildError('Isi nama kamu dulu, ya.');
      document.getElementById('bareng-name')?.focus();
      return;
    }
    if (!photo || !source) {
      setBuildError('Pilih fotomu dulu — dari galeri atau kamera.');
      return;
    }
    setBuildError(null);
    setNote(null);
    setBuilding(true);
    try {
      let chosen = photo;
      let payload = encodeBarengInvite({
        name: nextName,
        message: nextMessage,
        photo: chosen,
        frameId: nextFrameId,
      });
      if (!payload) throw new Error('Foto belum siap dimasukkan ke tautan. Coba pilih ulang fotomu.');
      let url = buildBarengUrl(payload);
      let compacted = false;

      // Long links get truncated by chat apps, so retry with a smaller photo first.
      if (url.length > BARENG_LINK_SOFT_LIMIT) {
        const harder = await compressHarder(source);
        if (harder) {
          const retry = encodeBarengInvite({
            name: nextName,
            message: nextMessage,
            photo: harder,
            frameId: nextFrameId,
          });
          if (retry) {
            const retryUrl = buildBarengUrl(retry);
            if (retryUrl.length < url.length) {
              chosen = harder;
              payload = retry;
              url = retryUrl;
              compacted = true;
            }
          }
        }
      }

      if (!aliveRef.current) return;
      setPhoto(chosen);
      setInvite({ url, payload, compacted });
    } catch (err) {
      if (aliveRef.current) {
        setBuildError(err instanceof Error ? err.message : 'Tautan undangan gagal dibuat. Coba lagi.');
      }
    } finally {
      if (aliveRef.current) setBuilding(false);
    }
  };

  const editInvite = () => {
    setInvite(null);
    setNote(null);
    window.scrollTo(0, 0);
  };

  const copyInvite = async () => {
    if (!invite) return;
    const ok = await copyTextWithFallback(invite.url, linkRef.current);
    setNote(
      ok
        ? { tone: 'ok', text: 'Tautan undangan disalin.' }
        : { tone: 'error', text: 'Tautan tidak bisa disalin otomatis. Teks sudah dipilih — tekan Ctrl+C atau salin manual.' },
    );
    if (ok) toast.success('Tautan undangan disalin', { description: 'Kirim ke temanmu lewat aplikasi chat.' });
  };

  const shareInvite = async () => {
    if (!invite) return;
    setNote(null);
    const outcome = await shareLink(
      'Undangan foto bareng',
      `${invite.payload.name} mengajakmu foto bareng di Posea.`,
      invite.url,
    );
    if (outcome === 'shared') setNote({ tone: 'ok', text: 'Undangan dibagikan lewat menu berbagi.' });
    else if (outcome === 'cancelled') setNote({ tone: 'info', text: 'Berbagi dibatalkan. Tautan belum dikirim ke mana pun.' });
    else setNote({ tone: 'error', text: 'Menu berbagi tidak bisa dibuka. Salin tautan lalu kirim lewat chat.' });
  };

  const shareEnabled = canShareLink();
  const trimmedName = cleanName(name);
  const trimmedMessage = message.trim();
  const inviteFrame = FRAME_MAP[invite?.payload.frameId ?? resolveBarengFrameId(frameId)];

  return (
    <div className="bareng-grid">
      <div className="bareng-col">
        {invite ? (
          <section className="clay bareng-card" aria-labelledby="bareng-link-title">
            <div className="bareng-card-head">
              <h2 id="bareng-link-title">Undangan siap dikirim</h2>
              <p>
                Tautan di bawah sudah membawa foto, nama, pesan, dan frame {inviteFrame.name} pilihanmu. Siapa pun yang
                membukanya bisa menambahkan fotonya sendiri, lalu mengirim balasan untukmu.
              </p>
            </div>

            <div className="bareng-link-block">
              <label className="field-label" htmlFor="bareng-link">
                Tautan undangan
              </label>
              <textarea
                id="bareng-link"
                ref={linkRef}
                className="bareng-link-output"
                readOnly
                value={invite.url}
                rows={5}
                spellCheck={false}
                onFocus={(e) => e.currentTarget.select()}
                aria-describedby="bareng-link-meta"
              />
              <p className="bareng-link-meta" id="bareng-link-meta">
                Tautan berisi foto, pesan &amp; frame {inviteFrame.name} · ±{formatCount(invite.url.length)} karakter
              </p>
            </div>

            {invite.url.length > BARENG_LINK_SOFT_LIMIT ? (
              <p className="status-note" role="status">
                <Info aria-hidden="true" /> Tautan ini cukup panjang, jadi sebagian aplikasi chat mungkin memotongnya.
                Minta temanmu membuka tautan utuh lewat peramban, atau pilih foto yang lebih kecil lalu buat ulang
                undangan.
              </p>
            ) : (
              invite.compacted && (
                <p className="status-note" role="status">
                  <Info aria-hidden="true" /> Tautan sempat kepanjangan, jadi fotonya dikompres ulang lebih kecil agar
                  lebih mudah dikirim lewat chat.
                </p>
              )
            )}

            <div className="bareng-actions">
              <button type="button" className="btn btn-primary" onClick={() => void copyInvite()}>
                <Copy aria-hidden="true" /> Salin tautan
              </button>
              {shareEnabled && (
                <button type="button" className="btn btn-secondary" onClick={() => void shareInvite()}>
                  <Share2 aria-hidden="true" /> Bagikan undangan
                </button>
              )}
              <button type="button" className="btn btn-quiet" onClick={editInvite}>
                <ArrowLeft aria-hidden="true" /> Ubah undangan
              </button>
            </div>

            <div className="bareng-status" aria-live="polite">
              <StatusNote note={note} />
            </div>

            <p className="bareng-note">
              <Info aria-hidden="true" /> Kirim tautan ini lewat chat. Tautan hanya bekerja di peramban — jika aplikasi
              chat memotong tautan yang panjang, minta temanmu membuka tautan utuh lewat peramban.
            </p>
            <p className="bareng-note">
              <Lock aria-hidden="true" /> Tautan ini memuat foto dan pesanmu. Siapa pun yang memegangnya bisa membukanya,
              jadi kirim hanya ke orang yang kamu percaya.
            </p>
          </section>
        ) : (
          <form
            className="clay bareng-card bareng-form"
            onSubmit={buildInvite}
            noValidate
            aria-label="Formulir undangan foto bareng"
          >
            <div className="bareng-card-head">
              <h2>Buat undanganmu</h2>
              <p>
                Pilih frame dulu, lalu isi nama, satu pesan singkat, dan fotomu. Posea mengubahnya jadi satu tautan yang
                bisa dikirim ke mana saja.
              </p>
            </div>

            <div className="bareng-fields">
              <FramePickField
                frameId={frameId}
                onChange={(nextFrameId) => {
                  setFrameId(nextFrameId);
                  setFrameError(null);
                  setBuildError(null);
                }}
                label="Frame kartu pos"
                hint="Wajib dipilih dulu. Bingkai ini ikut ke tautan undangan dan dipakai temanmu saat membalas."
                emptyTitle="Pilih frame dulu"
                emptyHint="Kartu pos foto bareng mengikuti frame yang kamu pilih."
                dialogTitle="Pilih frame untuk foto bareng"
                dialogDescription="Frame ini tersimpan di tautan undangan. Temanmu memakai bingkai yang sama untuk menyusun kartu pos."
                error={frameError}
              />

              <div className="field">
                <label className="field-label" htmlFor="bareng-name">
                  Nama kamu
                </label>
                <input
                  id="bareng-name"
                  className="input"
                  value={name}
                  maxLength={BARENG_NAME_MAX}
                  onChange={(e) => {
                    setName(e.target.value);
                    setBuildError(null);
                  }}
                  placeholder="mis. Rani"
                  autoComplete="given-name"
                  required
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="bareng-message">
                  Pesan untuk temanmu <span className="field-optional">(opsional)</span>
                </label>
                <textarea
                  id="bareng-message"
                  className="textarea bareng-message-input"
                  value={message}
                  maxLength={BARENG_MESSAGE_MAX}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="mis. ayo foto bareng dari jauh!"
                  rows={3}
                />
                <div className="bareng-ideas" role="group" aria-label="Ide pesan singkat">
                  {IDEA_CHIPS.map((idea) => (
                    <button
                      key={idea}
                      type="button"
                      className="chip bareng-idea"
                      aria-pressed={message === idea}
                      onClick={() => setMessage(idea)}
                    >
                      {idea}
                    </button>
                  ))}
                </div>
                <div className="input-meta">
                  <span>Muncul di bawah foto nanti</span>
                  <span className="mono">
                    {message.length}/{BARENG_MESSAGE_MAX}
                  </span>
                </div>
              </div>

              <PhotoPicker
                photo={photo}
                busy={photoBusy || building}
                onFile={(file) => void handleFile(file)}
                onCapture={handleCapture}
                onClear={handleClear}
              />
            </div>

            <div className="bareng-status" aria-live="polite">
              {photoBusy && (
                <p className="status-note" role="status">
                  <span className="spinner" aria-hidden="true" /> Mengompres foto di perangkat ini…
                </p>
              )}
              {photoError && (
                <p className="status-note is-error" role="alert">
                  <Info aria-hidden="true" /> {photoError}
                </p>
              )}
              {buildError && (
                <p className="status-note is-error" role="alert">
                  <Info aria-hidden="true" /> {buildError}
                </p>
              )}
            </div>

            <div className="bareng-submit">
              <button
                type="submit"
                className="btn btn-primary btn-lg"
                disabled={building || photoBusy || !frameId || !trimmedName || !photo}
              >
                {building ? <span className="spinner" aria-hidden="true" /> : <Link2 aria-hidden="true" />}
                {building ? 'Menyusun tautan…' : 'Buat tautan undangan'}
              </button>
              <p className="field-hint">
                Tombol aktif setelah frame, nama, dan foto terisi. Tautan disusun di peramban ini dan tidak dikirim ke
                mana pun sampai kamu membagikannya.
              </p>
            </div>
          </form>
        )}
      </div>

      <aside className="bareng-aside-sticky" aria-label="Pratinjau undangan dan cara kerjanya">
        <section className="clay bareng-card bareng-preview-card">
          <div className="bareng-card-head">
            <h2>Pratinjau undangan</h2>
            <p>Inilah yang pertama dilihat temanmu saat tautan dibuka.</p>
          </div>
          <PostcardPreview
            frameId={frameId ?? DEFAULT_FRAME_ID}
            hostName={trimmedName}
            hostPhoto={photo}
            guestName=""
            guestPhoto={null}
            message={trimmedMessage}
            date={invite?.payload.ts ?? Date.now()}
            emptyQuote="Pesan singkatmu akan tampil di sini."
          />
        </section>

        <section className="clay bareng-card" aria-labelledby="bareng-how-title">
          <div className="bareng-card-head">
            <h2 id="bareng-how-title">Tiga langkah, tanpa server</h2>
          </div>
          <ol className="bareng-steps">
            <li>
              <span className="bareng-step-num" aria-hidden="true">
                1
              </span>
              <span>
                <strong>Pilih frame, buat undangan.</strong> Frame pilihanmu ikut tersimpan bersama foto dan pesan di
                dalam tautan.
              </span>
            </li>
            <li>
              <span className="bareng-step-num" aria-hidden="true">
                2
              </span>
              <span>
                <strong>Kirim lewat chat.</strong> Temanmu membukanya di peramban, tanpa aplikasi dan tanpa akun.
              </span>
            </li>
            <li>
              <span className="bareng-step-num" aria-hidden="true">
                3
              </span>
              <span>
                <strong>Teman membalas.</strong> Ia menyusun foto bareng dalam frame pilihanmu, mengunduh WebP, lalu
                mengirim tautan balasan untukmu.
              </span>
            </li>
          </ol>
          <p className="bareng-privacy">
            <Lock aria-hidden="true" /> Tidak ada foto yang diunggah ke server. Semua tersimpan di dalam tautan dan
            diproses di perangkat masing-masing.
          </p>
        </section>
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Result view — shared by guest reply and host opening a reply        */
/* ------------------------------------------------------------------ */

interface BarengResultData {
  hostName: string;
  hostPhoto: string;
  guestName: string;
  guestPhoto: string;
  message: string;
  frameId: string;
  date: Date;
}

interface BarengResultProps {
  mode: 'guest' | 'reply';
  data: BarengResultData;
  onOwn: () => void;
}

function BarengResult({ mode, data, onOwn }: BarengResultProps) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [rendering, setRendering] = useState(true);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);
  const [shareSupported, setShareSupported] = useState(false);
  const [busy, setBusy] = useState<'png' | 'share' | null>(null);
  const [status, setStatus] = useState<Note | null>(null);

  const [replyUrl, setReplyUrl] = useState<string | null>(null);
  const [replyBusy, setReplyBusy] = useState(mode === 'guest');
  const [replyError, setReplyError] = useState<string | null>(null);
  const [replyCompacted, setReplyCompacted] = useState(false);
  const [replyNote, setReplyNote] = useState<Note | null>(null);

  const hostRef = useRef<HTMLDivElement>(null);
  const replyRef = useRef<HTMLTextAreaElement>(null);
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const filename = useMemo(
    () => `${safeFilename(`posea-bareng-${barengFileStamp(data.date)}`, 'posea-bareng')}.webp`,
    [data.date],
  );
  const resultFrame = FRAME_MAP[resolveBarengFrameId(data.frameId)];

  // Draw the postcard once per result.
  useEffect(() => {
    let cancelled = false;
    setRendering(true);
    setRenderError(null);
    setCanvas(null);
    setPngBlob(null);
    setShareSupported(false);
    setStatus(null);

    (async () => {
      try {
        const next = await composeBareng({
          hostName: data.hostName,
          hostPhoto: data.hostPhoto,
          guestName: data.guestName,
          guestPhoto: data.guestPhoto,
          message: data.message,
          frameId: data.frameId,
          date: data.date,
        });
        if (cancelled) return;
        setCanvas(next);
        setRendering(false);
        try {
          const blob = await canvasToBlob(next, EXPORT_IMAGE_MIME, EXPORT_IMAGE_QUALITY);
          if (cancelled) return;
          setPngBlob(blob);
          try {
            setShareSupported(canShareFiles(new File([blob], 'posea-bareng.webp', { type: EXPORT_IMAGE_MIME })));
          } catch {
            setShareSupported(false);
          }
        } catch {
          // WebP blob will be created on demand when the person downloads or shares.
        }
      } catch (err) {
        if (cancelled) return;
        setRendering(false);
        setRenderError(err instanceof Error ? err.message : 'Kartu pos gagal digambar. Coba muat ulang halaman ini.');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [data]);

  // Mount the finished canvas into the DOM so CSS can scale it for preview.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    if (!canvas) {
      host.replaceChildren();
      return;
    }
    canvas.className = 'bareng-result-media';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute(
      'aria-label',
      `Kartu pos foto bareng ${data.guestName} dan ${data.hostName} dalam frame ${resultFrame.name}, ${canvas.width} kali ${canvas.height} piksel`,
    );
    host.replaceChildren(canvas);
    return () => {
      if (canvas.parentElement === host) host.removeChild(canvas);
    };
  }, [canvas, data.guestName, data.hostName, resultFrame.name]);

  // Guest mode: prepare the reply link automatically as soon as the result exists.
  useEffect(() => {
    if (mode !== 'guest') return;
    let cancelled = false;
    setReplyBusy(true);
    setReplyError(null);
    setReplyUrl(null);
    setReplyNote(null);
    setReplyCompacted(false);

    (async () => {
      try {
        const [hostPhoto, guestPhoto] = await Promise.all([
          compressDataUrl(data.hostPhoto, BARENG_PHOTO_MAIN.maxDim, BARENG_PHOTO_MAIN.quality),
          compressDataUrl(data.guestPhoto, BARENG_PHOTO_MAIN.maxDim, BARENG_PHOTO_MAIN.quality),
        ]);
        if (cancelled) return;
        const payload = encodeBarengReply({
          from: data.guestName,
          to: data.hostName,
          message: data.message,
          hostName: data.hostName,
          hostPhoto,
          photo: guestPhoto,
          frameId: data.frameId,
        });
        if (!payload) throw new Error('Data balasan tidak lengkap.');
        let url = buildBarengUrl(payload);
        let compacted = false;

        if (url.length > BARENG_LINK_SOFT_LIMIT) {
          try {
            const [smallHost, smallGuest] = await Promise.all([
              compressDataUrl(data.hostPhoto, BARENG_PHOTO_COMPACT.maxDim, BARENG_PHOTO_COMPACT.quality),
              compressDataUrl(data.guestPhoto, BARENG_PHOTO_COMPACT.maxDim, BARENG_PHOTO_COMPACT.quality),
            ]);
            const retry = encodeBarengReply({
              from: data.guestName,
              to: data.hostName,
              message: data.message,
              hostName: data.hostName,
              hostPhoto: smallHost,
              photo: smallGuest,
              frameId: data.frameId,
            });
            if (retry) {
              const retryUrl = buildBarengUrl(retry);
              if (retryUrl.length < url.length) {
                url = retryUrl;
                compacted = true;
              }
            }
          } catch {
            // Keep the first (larger) reply link; it still works in a browser.
          }
        }

        if (cancelled) return;
        setReplyUrl(url);
        setReplyCompacted(compacted);
      } catch {
        if (cancelled) return;
        setReplyError(
          'Tautan balasan gagal disusun di peramban ini. Kartu posnya tetap bisa kamu unduh sebagai WebP dan kirim manual.',
        );
      } finally {
        if (!cancelled) setReplyBusy(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [mode, data]);

  const ensurePngBlob = async (): Promise<Blob> => {
    if (pngBlob) return pngBlob;
    if (!canvas) throw new Error('Kartu pos belum selesai digambar. Tunggu sebentar lalu coba lagi.');
    const blob = await canvasToBlob(canvas, EXPORT_IMAGE_MIME, EXPORT_IMAGE_QUALITY);
    setPngBlob(blob);
    return blob;
  };

  const downloadPng = async () => {
    if (busy || !canvas) return;
    setBusy('png');
    setStatus(null);
    try {
      const target = await requestSaveTarget(filename, 'Gambar WebP HD', EXPORT_IMAGE_MIME, '.webp');
      if (target.kind === 'cancelled') {
        setStatus({ tone: 'info', text: 'Penyimpanan dibatalkan. WebP belum disimpan.' });
        return;
      }
      const blob = await ensurePngBlob();
      await saveWithTarget(blob, filename, target);
      const verb = target.kind === 'picker' ? 'disimpan' : 'diunduh';
      if (!aliveRef.current) return;
      setStatus({
        tone: 'ok',
        text: `WebP ${verb} sebagai ${filename} (${canvas.width}×${canvas.height} px · ${Math.round(blob.size / 1024)} KB).`,
      });
      toast.success('Kartu pos tersimpan', { description: `${filename} · ${canvas.width}×${canvas.height} px` });
      celebrate({ origin: { x: 0.3, y: 0.55 } });
    } catch (err) {
      if (aliveRef.current) {
        setStatus({ tone: 'error', text: err instanceof Error ? err.message : 'WebP gagal dibuat. Coba lagi.' });
      }
    } finally {
      if (aliveRef.current) setBusy(null);
    }
  };

  const shareResult = async () => {
    if (busy || !canvas) return;
    setBusy('share');
    setStatus(null);
    try {
      const blob = await ensurePngBlob();
      const file = new File([blob], filename, { type: EXPORT_IMAGE_MIME });
      if (!canShareFiles(file)) {
        setStatus({
          tone: 'info',
          text: 'Peramban ini belum mendukung berbagi berkas langsung. Unduh WebP lalu bagikan dari galeri perangkatmu.',
        });
        return;
      }
      const outcome = await shareFile(file, 'Foto bareng Posea', `Foto bareng ${data.guestName} dan ${data.hostName} dari Posea.`);
      if (!aliveRef.current) return;
      setStatus(
        outcome === 'shared'
          ? { tone: 'ok', text: 'Menu berbagi selesai dipakai.' }
          : { tone: 'info', text: 'Berbagi dibatalkan. Berkas tidak dikirim ke mana pun.' },
      );
    } catch (err) {
      if (aliveRef.current) {
        setStatus({ tone: 'error', text: err instanceof Error ? err.message : 'Berbagi gagal dimulai.' });
      }
    } finally {
      if (aliveRef.current) setBusy(null);
    }
  };

  const copyReply = async () => {
    if (!replyUrl) return;
    const ok = await copyTextWithFallback(replyUrl, replyRef.current);
    setReplyNote(
      ok
        ? { tone: 'ok', text: 'Tautan balasan disalin.' }
        : { tone: 'error', text: 'Tautan balasan tidak bisa disalin otomatis. Teks sudah dipilih — tekan Ctrl+C atau salin manual.' },
    );
    if (ok) toast.success('Tautan balasan disalin', { description: 'Kirim balik ke temanmu lewat chat.' });
  };

  const shareReply = async () => {
    if (!replyUrl) return;
    setReplyNote(null);
    const outcome = await shareLink(
      'Balasan foto bareng',
      `${data.guestName} mengirim foto bareng untuk ${data.hostName} di Posea.`,
      replyUrl,
    );
    if (outcome === 'shared') setReplyNote({ tone: 'ok', text: 'Tautan balasan dibagikan lewat menu berbagi.' });
    else if (outcome === 'cancelled') setReplyNote({ tone: 'info', text: 'Berbagi dibatalkan. Tautan balasan belum dikirim ke mana pun.' });
    else setReplyNote({ tone: 'error', text: 'Menu berbagi tidak bisa dibuka. Salin tautan balasan lalu kirim lewat chat.' });
  };

  const focusReply = () => {
    const el = replyRef.current;
    if (!el) return;
    el.scrollIntoView({ block: 'center' });
    el.focus({ preventScroll: true });
    el.select();
  };

  const shareLinkEnabled = canShareLink();

  return (
    <div className="bareng-grid">
      <section className="bareng-stage-col" aria-label="Pratinjau kartu pos foto bareng">
        <div className="bareng-stage-sticky">
          <div className="clay bareng-stage">
            <div className="bareng-tray clay-inset">
              {rendering && (
                <div className="bareng-loading" role="status">
                  <span className="spinner" aria-hidden="true" /> Menyusun kartu pos di perangkatmu…
                </div>
              )}
              {renderError && (
                <div className="bareng-result-error" role="alert">
                  <Info aria-hidden="true" />
                  <p>{renderError}</p>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.location.reload()}>
                    <RefreshCw aria-hidden="true" /> Muat ulang halaman
                  </button>
                </div>
              )}
              <div ref={hostRef} className="bareng-canvas-host" />
            </div>
          </div>
          <p className="bareng-stage-note">
            <Heart aria-hidden="true" /> Kartu pos dalam frame {resultFrame.name} ini dibuat di perangkatmu dan tidak
            pernah meninggalkan peramban.
          </p>
        </div>
      </section>

      <section className="clay bareng-panel" aria-label="Simpan dan kirim hasil">
        {mode === 'reply' && (
          <span className="bareng-banner">
            <Send aria-hidden="true" /> Balasan dari {data.guestName}
          </span>
        )}

        <div className="bareng-panel-head">
          <h2>{mode === 'reply' ? 'Foto bareng kalian sudah jadi.' : 'Foto bareng kalian siap.'}</h2>
          <p>
            {mode === 'reply'
              ? `Balasan dari ${data.guestName} sudah tersusun dalam frame ${resultFrame.name} di perangkat ini. Unduh WebP-nya atau bagikan langsung dari sini.`
              : `Kartu pos dari ${data.hostName} dan ${data.guestName} dalam frame ${resultFrame.name} sudah tersusun. Unduh WebP-nya, lalu kirim balasan ke ${data.hostName} supaya ia juga punya hasilnya.`}
          </p>
        </div>

        <div className="bareng-panel-actions">
          <motion.button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={() => void downloadPng()}
            disabled={busy !== null || !canvas}
            whileHover={busy === null && canvas ? { y: -2 } : undefined}
            whileTap={busy === null && canvas ? { y: 1, scale: 0.985 } : undefined}
            transition={springSnappy}
          >
            {busy === 'png' ? <span className="spinner" aria-hidden="true" /> : <Download aria-hidden="true" />}
            {busy === 'png' ? 'Menyiapkan WebP…' : 'Unduh WebP'}
          </motion.button>
          {shareSupported && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void shareResult()}
              disabled={busy !== null || !canvas}
            >
              {busy === 'share' ? <span className="spinner" aria-hidden="true" /> : <Share2 aria-hidden="true" />}
              Bagikan
            </button>
          )}
          <span className="bareng-spec mono">
            WebP · {canvas ? `${canvas.width}×${canvas.height} px` : 'ukuran mengikuti frame'} · {filename}
          </span>
        </div>

        <div className="bareng-status" aria-live="polite">
          <StatusNote note={status} />
        </div>

        {!shareSupported && (
          <p className="bareng-note">
            <Share2 aria-hidden="true" /> Berbagi langsung belum didukung peramban ini. Unduh WebP lalu bagikan dari galeri
            perangkatmu.
          </p>
        )}

        {mode === 'guest' && (
          <>
            <hr className="hairline" />
            <div className="bareng-reply">
              <h3 className="bareng-reply-title">
                <button type="button" className="bareng-reply-trigger" onClick={focusReply}>
                  Kirim balasan ke {data.hostName}
                </button>
              </h3>
              <p className="bareng-lead">
                Kirim tautan ini ke {data.hostName}. Saat dibuka, {data.hostName} langsung melihat hasil lengkapnya dan
                bisa mengunduh WebP. Tautan balasan membawa kedua foto, jadi ukurannya bisa cukup panjang.
              </p>

              {replyBusy && (
                <p className="bareng-note" role="status">
                  <span className="spinner" aria-hidden="true" /> Menyiapkan tautan balasan…
                </p>
              )}

              {replyError && (
                <p className="status-note is-error" role="alert">
                  <Info aria-hidden="true" /> {replyError}
                </p>
              )}

              {replyUrl && (
                <>
                  <div className="bareng-link-block">
                    <label className="field-label" htmlFor="bareng-reply-link">
                      Tautan balasan
                    </label>
                    <textarea
                      id="bareng-reply-link"
                      ref={replyRef}
                      className="bareng-link-output"
                      readOnly
                      value={replyUrl}
                      rows={4}
                      spellCheck={false}
                      onFocus={(e) => e.currentTarget.select()}
                      aria-describedby="bareng-reply-meta"
                    />
                    <p className="bareng-link-meta" id="bareng-reply-meta">
                      Tautan berisi kedua foto &amp; pesan · ±{formatCount(replyUrl.length)} karakter
                    </p>
                  </div>

                  {replyUrl.length > BARENG_LINK_SOFT_LIMIT ? (
                    <p className="status-note" role="status">
                      <Info aria-hidden="true" /> Tautan balasan ini cukup panjang (±{formatCount(replyUrl.length)}{' '}
                      karakter), jadi sebagian aplikasi chat mungkin memotongnya. Minta {data.hostName} membuka tautan
                      utuh lewat peramban — atau cukup kirim WebP-nya kalau lebih praktis.
                    </p>
                  ) : (
                    replyCompacted && (
                      <p className="status-note" role="status">
                        <Info aria-hidden="true" /> Kedua foto dikompres lebih kecil supaya tautan balasan tidak terlalu
                        panjang.
                      </p>
                    )
                  )}

                  <div className="bareng-actions">
                    <button type="button" className="btn btn-primary" onClick={() => void copyReply()}>
                      <Copy aria-hidden="true" /> Salin tautan balasan
                    </button>
                    {shareLinkEnabled && (
                      <button type="button" className="btn btn-secondary" onClick={() => void shareReply()}>
                        <Share2 aria-hidden="true" /> Bagikan balasan
                      </button>
                    )}
                  </div>

                  <div className="bareng-status" aria-live="polite">
                    <StatusNote note={replyNote} />
                  </div>

                  <p className="bareng-note">
                    <Info aria-hidden="true" /> Jika tautan terpotong di aplikasi chat, minta {data.hostName} membukanya
                    utuh lewat peramban.
                  </p>
                </>
              )}
            </div>
          </>
        )}

        <hr className="hairline" />

        <div className="bareng-submit">
          <button type="button" className="btn btn-secondary bareng-own-btn" onClick={onOwn}>
            {mode === 'reply' ? <Link2 aria-hidden="true" /> : <Sparkles aria-hidden="true" />}{' '}
            {mode === 'reply' ? 'Buat undangan baru' : 'Buat undangan sendiri'}
          </button>
          <p className="field-hint">
            {mode === 'reply'
              ? 'Buat undangan baru untuk teman lain. Data di halaman ini akan diganti.'
              : 'Mulai undangan sendiri untuk teman lain. Data di halaman ini akan diganti.'}
          </p>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Guest mode — open an invitation and compose the keepsake            */
/* ------------------------------------------------------------------ */

function GuestFlow({ invite, onOwn }: { invite: BarengInvite; onOwn: () => void }) {
  const [name, setName] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [composed, setComposed] = useState<BarengResultData | null>(null);

  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const handleFile = async (file: File) => {
    setPhotoError(null);
    setBuildError(null);
    if (!file.type.startsWith('image/')) {
      setPhotoError('Berkas itu bukan gambar. Pilih foto JPG, PNG, atau WEBP dari galeri.');
      return;
    }
    setPhotoBusy(true);
    try {
      const dataUrl = await imageFileToDataUrl(file, BARENG_PHOTO_MAIN.maxDim, BARENG_PHOTO_MAIN.quality);
      if (!aliveRef.current) return;
      setPhoto(dataUrl);
    } catch (err) {
      if (aliveRef.current) {
        setPhotoError(err instanceof Error ? err.message : 'Foto tidak bisa dibaca. Coba pilih foto lain.');
      }
    } finally {
      if (aliveRef.current) setPhotoBusy(false);
    }
  };

  const handleCapture = (dataUrl: string) => {
    setPhotoError(null);
    setBuildError(null);
    setPhoto(dataUrl);
  };

  const compose = (e: FormEvent) => {
    e.preventDefault();
    if (photoBusy) return;
    const nextName = cleanName(name);
    if (!nextName) {
      setBuildError('Isi nama kamu dulu, ya.');
      document.getElementById('bareng-name')?.focus();
      return;
    }
    if (!photo) {
      setBuildError('Pilih fotomu dulu — dari galeri atau kamera.');
      return;
    }
    setBuildError(null);
    setComposed({
      hostName: invite.name,
      hostPhoto: invite.photo,
      guestName: nextName,
      guestPhoto: photo,
      message: invite.message,
      frameId: resolveBarengFrameId(invite.frameId),
      date: new Date(),
    });
    window.scrollTo(0, 0);
  };

  if (composed) {
    return <BarengResult mode="guest" data={composed} onOwn={onOwn} />;
  }

  const trimmedName = cleanName(name);
  const inviteFrame = FRAME_MAP[resolveBarengFrameId(invite.frameId)];
  const inviteLayout = layoutForFrame(inviteFrame);

  return (
    <div className="bareng-grid">
      <div className="bareng-col">
        <section className="clay bareng-card" aria-labelledby="bareng-invite-title">
          <div className="bareng-invite">
            <div className="bareng-invite-photo">
              <img src={invite.photo} alt={`Foto ${invite.name}`} />
            </div>
            <div className="bareng-invite-copy">
              <h2 id="bareng-invite-title">{invite.name} mengajakmu foto bareng.</h2>
              {invite.message && <blockquote>{invite.message}</blockquote>}
              <span className="bareng-invite-date">Dikirim {formatDateLong(new Date(invite.ts))}</span>
              <span className="bareng-invite-frame">
                Frame {inviteFrame.name} · {inviteLayout.slots.length} pose
              </span>
            </div>
          </div>
        </section>

        <form
          className="clay bareng-card bareng-form"
          onSubmit={compose}
          noValidate
          aria-label="Formulir balasan foto bareng"
        >
          <div className="bareng-card-head">
            <h2>Giliranmu berpose</h2>
            <p>
              Tambahkan nama dan fotomu. Foto {invite.name} dan frame {inviteFrame.name} sudah ada di undangan ini, jadi
              kamu tidak perlu memilihnya lagi.
            </p>
          </div>

          <div className="bareng-fields">
            <div className="field">
              <label className="field-label" htmlFor="bareng-name">
                Nama kamu
              </label>
              <input
                id="bareng-name"
                className="input"
                value={name}
                maxLength={BARENG_NAME_MAX}
                onChange={(e) => {
                  setName(e.target.value);
                  setBuildError(null);
                }}
                placeholder="mis. Dimas"
                autoComplete="given-name"
                required
              />
            </div>

            <PhotoPicker
              photo={photo}
              busy={photoBusy}
              onFile={(file) => void handleFile(file)}
              onCapture={handleCapture}
              onClear={() => {
                setPhoto(null);
                setPhotoError(null);
              }}
            />
          </div>

          <div className="bareng-status" aria-live="polite">
            {photoBusy && (
              <p className="status-note" role="status">
                <span className="spinner" aria-hidden="true" /> Mengompres foto di perangkat ini…
              </p>
            )}
            {photoError && (
              <p className="status-note is-error" role="alert">
                <Info aria-hidden="true" /> {photoError}
              </p>
            )}
            {buildError && (
              <p className="status-note is-error" role="alert">
                <Info aria-hidden="true" /> {buildError}
              </p>
            )}
          </div>

          <div className="bareng-submit">
            <button type="submit" className="btn btn-primary btn-lg" disabled={photoBusy || !trimmedName || !photo}>
              <Users aria-hidden="true" /> Susun foto bareng
            </button>
            <p className="field-hint">
              Hasilnya kartu pos dalam frame {inviteFrame.name} yang bisa kamu unduh, bagikan, dan kirim balik ke{' '}
              {invite.name}.
            </p>
          </div>
        </form>
      </div>

      <aside className="bareng-aside-sticky" aria-label="Pratinjau kartu pos">
        <section className="clay bareng-card bareng-preview-card">
          <div className="bareng-card-head">
            <h2>Pratinjau kartu pos</h2>
            <p>Fotomu akan berdampingan dengan foto {invite.name}, lengkap dengan pesannya.</p>
          </div>
          <PostcardPreview
            frameId={inviteFrame.id}
            hostName={invite.name}
            hostPhoto={invite.photo}
            guestName={trimmedName}
            guestPhoto={photo}
            message={invite.message}
            date={invite.ts}
            emptyQuote="Belum ada pesan dari tuan rumah."
          />
          <p className="bareng-privacy">
            <Lock aria-hidden="true" /> Semua diproses di perangkatmu. Tidak ada foto yang dikirim ke server.
          </p>
        </section>
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Host reply mode — receive a finished keepsake                       */
/* ------------------------------------------------------------------ */

function HostReplyFlow({ reply, onOwn }: { reply: BarengReply; onOwn: () => void }) {
  const data = useMemo<BarengResultData>(
    () => ({
      hostName: reply.hostName,
      hostPhoto: reply.hostPhoto,
      guestName: reply.from,
      guestPhoto: reply.photo,
      message: reply.message,
      frameId: resolveBarengFrameId(reply.frameId),
      date: new Date(reply.ts || Date.now()),
    }),
    [reply],
  );
  return <BarengResult mode="reply" data={data} onOwn={onOwn} />;
}

/* ------------------------------------------------------------------ */
/* Invalid / corrupt link                                              */
/* ------------------------------------------------------------------ */

function InvalidLink({ onReset }: { onReset: () => void }) {
  return (
    <div className="clay bareng-alert-card">
      <span className="bareng-alert-mark" aria-hidden="true">
        <Info />
      </span>
      <div className="bareng-card-head">
        <h2>Tautan tidak bisa dibuka</h2>
        <p>Tidak ada yang rusak di perangkatmu — tautan yang sampai di sini saja yang tidak lengkap.</p>
      </div>
      <p className="status-note is-error" role="alert">
        <Info aria-hidden="true" /> Tautan undangan tidak bisa dibaca. Mungkin terpotong saat dikirim. Minta tautan baru,
        atau buat undangan sendiri.
      </p>
      <div className="bareng-actions">
        <button type="button" className="btn btn-primary" onClick={onReset}>
          <Link2 aria-hidden="true" /> Buat undangan baru
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Bareng() {
  usePageTitle('Foto bareng');
  const [searchParams, setSearchParams] = useSearchParams();
  const token = searchParams.get('u');
  const payload = useMemo(() => (token ? decodeBarengPayload(token) : null), [token]);
  const invalid = Boolean(token) && payload === null;

  const resetToHost = useCallback(() => {
    setSearchParams({}, { replace: true });
    window.scrollTo(0, 0);
  }, [setSearchParams]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [token]);

  return (
    <div className="bareng-page">
      <motion.header
        className="page-head"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: EASE_OUT }}
      >
        <Link to="/" className="link-quiet bareng-back">
          <ArrowLeft aria-hidden="true" /> Kembali ke beranda
        </Link>
        {invalid ? (
          <>
            <h1>
              Tautan ini <em>tidak terbaca.</em>
            </h1>
            <p>
              Mungkin tautan terpotong saat dikirim lewat chat, atau alamatnya tidak disalin sampai habis. Kamu tetap
              bisa membuat undangan sendiri dari awal.
            </p>
          </>
        ) : payload?.role === 'invite' ? (
          <>
            <h1>
              Ayo <em>foto bareng.</em>
            </h1>
            <p>
              Undangan dari temanmu sudah ada di perangkat ini. Tambahkan fotomu, lalu susun kartu posnya — tanpa unggah
              dan tanpa akun.
            </p>
          </>
        ) : payload?.role === 'reply' ? (
          <>
            <h1>
              Ada <em>balasan untukmu.</em>
            </h1>
            <p>
              Temanmu sudah menyusun foto barengnya. Lihat hasilnya di bawah, lalu unduh atau bagikan WebP-nya. Semua
              masih di perangkatmu.
            </p>
          </>
        ) : (
          <>
            <h1>
              Foto bareng, <em>walau berjauhan.</em>
            </h1>
            <p>
              Buat undangan, kirim tautannya, lalu temanmu memotret di perangkatnya. Tidak ada server yang menyimpan
              fotomu — foto ikut di dalam tautan.
            </p>
          </>
        )}
      </motion.header>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={invalid ? 'invalid' : payload?.role === 'invite' ? 'invite' : payload?.role === 'reply' ? 'reply' : 'host'}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.28, ease: EASE_OUT }}
        >
          {invalid ? (
            <InvalidLink onReset={resetToHost} />
          ) : payload?.role === 'invite' ? (
            <GuestFlow key={token ?? 'invite'} invite={payload} onOwn={resetToHost} />
          ) : payload?.role === 'reply' ? (
            <HostReplyFlow key={token ?? 'reply'} reply={payload} onOwn={resetToHost} />
          ) : (
            <HostFlow key="host" />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
