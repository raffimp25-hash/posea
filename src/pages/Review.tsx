import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, Camera, Check, ImagePlus, Info, RotateCcw } from 'lucide-react';
import { CompositionCanvas, type CompositionBase } from '../components/CompositionCanvas';
import { FlowEmpty } from '../components/FlowEmpty';
import { usePageTitle } from '../components/Logo';
import { EASE_OUT, fadeUp, springGlass, staggerParent } from '../components/Motion';
import { imageFileToDataUrl } from '../features/media/files';
import { resolveFrameId, resolveLayout, useSession } from '../store/session';

export default function Review() {
  usePageTitle('Periksa jepretan');
  const navigate = useNavigate();

  const layoutChoice = useSession((s) => s.layoutId);
  const frameId = useSession((s) => s.frameId);
  const paletteId = useSession((s) => s.paletteId);
  const title = useSession((s) => s.title);
  const filterId = useSession((s) => s.filterId);
  const songTitle = useSession((s) => s.songTitle);
  const songArtist = useSession((s) => s.songArtist);
  const customFrame = useSession((s) => s.customFrame);
  const photos = useSession((s) => s.photos);
  const layers = useSession((s) => s.layers);
  const replacePhoto = useSession((s) => s.replacePhoto);
  const clearPhotos = useSession((s) => s.clearPhotos);

  const layout = useMemo(
    () => resolveLayout({ layoutId: layoutChoice, frameId, customFrame }),
    [layoutChoice, frameId, customFrame],
  );
  const resolvedFrame = resolveFrameId({ layoutId: layoutChoice, frameId });
  const poses = layout.poses;
  const slotPhotos = useMemo(
    () => Array.from({ length: poses }, (_, i) => photos[i] ?? ''),
    [photos, poses],
  );
  const readyCount = slotPhotos.filter(Boolean).length;
  const missing = poses - readyCount;
  const complete = missing === 0;

  const [busyIndex, setBusyIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pendingRef = useRef<number | null>(null);

  const preview = useMemo<CompositionBase>(
    () => ({
      layout,
      frameId: resolvedFrame,
      paletteId,
      title,
      filterId,
      song: { title: songTitle, artist: songArtist },
      photos: slotPhotos,
      layers,
      customFrame: layout.id === 'custom' ? customFrame : null,
    }),
    [customFrame, filterId, layout, paletteId, resolvedFrame, slotPhotos, songArtist, songTitle, title, layers],
  );

  if (photos.length === 0) {
    return (
      <FlowEmpty
        title="Belum ada jepretan"
        body="Ambil foto lewat kamera atau pilih dari galeri dulu. Setelah itu pose-nya bisa diperiksa dan diganti satu per satu di sini."
      >
        <Link to="/shoot" className="btn btn-primary btn-lg">
          <Camera aria-hidden="true" /> Mulai jepret
        </Link>
        <Link to="/shoot?mode=galeri" className="btn btn-secondary btn-lg">
          <ImagePlus aria-hidden="true" /> Pakai foto galeri
        </Link>
      </FlowEmpty>
    );
  }

  const openPicker = (index: number) => {
    pendingRef.current = index;
    setError(null);
    fileRef.current?.click();
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const index = pendingRef.current;
    e.target.value = '';
    pendingRef.current = null;
    if (!file || index === null) return;
    setBusyIndex(index);
    setError(null);
    try {
      const url = await imageFileToDataUrl(file, 1600, 0.88);
      replacePhoto(index, url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Foto tidak bisa dibaca. Coba berkas JPG atau PNG lain.');
    } finally {
      setBusyIndex(null);
    }
  };

  const retakeAll = () => {
    clearPhotos();
    navigate('/shoot');
  };

  return (
    <div className="review-page">
      <header className="page-head">
        <h1>
          Periksa <em>setiap pose.</em>
        </h1>
        <p>
          Ganti pose yang kurang pas tanpa mengulang semuanya. {readyCount} dari {poses} pose sudah terisi.
        </p>
      </header>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={onFile}
        tabIndex={-1}
        aria-hidden="true"
      />

      <div className="review-grid-wrap">
        <section aria-label="Daftar pose" className="review-main">
          <motion.div
            className="review-grid"
            data-poses={poses}
            variants={staggerParent(0.06)}
            initial="hidden"
            animate="show"
          >
            {slotPhotos.map((photo, i) => {
              const busy = busyIndex === i;
              return (
                <motion.article
                  key={i}
                  className={`review-tile clay${photo ? '' : ' is-empty'}`}
                  variants={fadeUp}
                  whileHover={{ y: -3 }}
                  transition={springGlass}
                >
                  <div className="review-photo">
                    {photo ? (
                      <img src={photo} alt={`Pose ${i + 1} dari ${poses}`} />
                    ) : (
                      <div className="review-empty">
                        <Camera aria-hidden="true" />
                        <span>Pose {i + 1} belum terisi</span>
                      </div>
                    )}
                    <span className="review-badge mono">
                      Pose {String(i + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="review-tile-bar">
                    <span className="review-tile-state">
                      {photo ? (
                        <>
                          <Check aria-hidden="true" /> Siap
                        </>
                      ) : (
                        'Kosong'
                      )}
                    </span>
                    <div className="review-tile-actions">
                      <button
                        type="button"
                        className="btn btn-quiet btn-sm"
                        onClick={() => openPicker(i)}
                        disabled={busy}
                      >
                        {busy ? <span className="spinner" aria-hidden="true" /> : <ImagePlus aria-hidden="true" />}
                        {busy ? 'Memproses…' : 'Ganti dari galeri'}
                      </button>
                      <Link to={`/shoot?replace=${i}`} className="btn btn-quiet btn-sm">
                        <RotateCcw aria-hidden="true" /> {photo ? 'Jepret ulang' : 'Jepret pose ini'}
                      </Link>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </motion.div>

          <div aria-live="polite" className="review-error">
            {error && (
              <p className="status-note is-error" role="alert">
                <Info aria-hidden="true" /> {error}
              </p>
            )}
          </div>
        </section>

        <motion.aside
          className="review-side"
          aria-label="Pratinjau dan langkah berikutnya"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE_OUT, delay: 0.08 }}
        >
          <div className="review-side-sticky">
            <div className="clay review-preview-card">
              <div className="preview-panel-head">
                <div>
                  <strong className="preview-frame-name">Pratinjau langsung</strong>
                  <span className="preview-meta mono">
                    {layout.name} · {poses} pose
                  </span>
                </div>
              </div>
              <div className="preview-tray clay-inset">
                <CompositionCanvas
                  options={preview}
                  width={520}
                  className="review-canvas"
                  label={`Pratinjau ${layout.name} dengan ${readyCount} dari ${poses} pose terisi`}
                />
              </div>
            </div>

            <div className="clay review-actions-card">
              {complete ? (
                <p className="status-note is-ok">
                  <Check aria-hidden="true" /> Semua pose siap. Lanjut ke editor untuk menambah stiker atau teks.
                </p>
              ) : (
                <p className="status-note">
                  <Info aria-hidden="true" />
                  {missing} pose masih kosong. Lengkapi dulu supaya hasil tidak berlubang, atau pilih foto pengganti di
                  kartu pose.
                </p>
              )}
              <div className="review-actions">
                {complete ? (
                  <motion.button
                    type="button"
                    className="btn btn-primary btn-lg"
                    onClick={() => navigate('/decorate')}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.975 }}
                    transition={springGlass}
                  >
                    Lanjut ke editor <ArrowRight aria-hidden="true" />
                  </motion.button>
                ) : (
                  <Link to="/shoot?fill=1" className="btn btn-primary btn-lg">
                    Lengkapi jepretan <ArrowRight aria-hidden="true" />
                  </Link>
                )}
                <button type="button" className="btn btn-secondary" onClick={retakeAll}>
                  <RotateCcw aria-hidden="true" /> Ulangi semua
                </button>
              </div>
              <div className="review-side-links">
                {!complete && (
                  <Link to="/shoot?mode=galeri&fill=1" className="link-quiet">
                    Lengkapi dari galeri
                  </Link>
                )}
                <Link to="/setup" className="link-quiet">
                  Kembali atur bingkai
                </Link>
              </div>
            </div>
          </div>
        </motion.aside>
      </div>
    </div>
  );
}
