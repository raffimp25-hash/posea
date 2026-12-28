import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, Check, Download, Images, Info, ScanLine, Trash, Upload } from 'lucide-react';
import { CompositionCanvas, type CompositionBase } from '../components/CompositionCanvas';
import { FilterPicker } from '../components/FilterPicker';
import { LayoutGlyph } from '../components/LayoutGlyph';
import { usePageTitle } from '../components/Logo';
import { EASE_OUT, springSnappy } from '../components/Motion';
import { analyzeCustomFrame, createTemplatePng, makeCustomLayout } from '../features/frames/custom';
import { FRAME_MAP, framesForLayout } from '../features/frames/frames';
import { LAYOUT_LIST, LAYOUTS } from '../features/frames/layouts';
import { PALETTES, PALETTE_LIST } from '../features/frames/palettes';
import type { AnyLayout, LayoutId, PaletteId } from '../features/frames/types';
import { downloadDataUrl, exportWidthFor } from '../features/export/exporters';
import { useSession } from '../store/session';

export default function Setup() {
  usePageTitle('Studio');
  const navigate = useNavigate();

  const layoutId = useSession((s) => s.layoutId);
  const frameId = useSession((s) => s.frameId);
  const paletteId = useSession((s) => s.paletteId);
  const title = useSession((s) => s.title);
  const filterId = useSession((s) => s.filterId);
  const countdown = useSession((s) => s.countdown);
  const songArtist = useSession((s) => s.songArtist);
  const customFrame = useSession((s) => s.customFrame);

  const setLayout = useSession((s) => s.setLayout);
  const setFrame = useSession((s) => s.setFrame);
  const setPalette = useSession((s) => s.setPalette);
  const setTitle = useSession((s) => s.setTitle);
  const setFilter = useSession((s) => s.setFilter);
  const setCountdown = useSession((s) => s.setCountdown);
  const setSong = useSession((s) => s.setSong);
  const applyCustomFrame = useSession((s) => s.applyCustomFrame);
  const useCustomLayout = useSession((s) => s.useCustomLayout);
  const removeCustomFrame = useSession((s) => s.removeCustomFrame);

  const isCustomActive = layoutId === 'custom' && !!customFrame;
  const activeLayout: AnyLayout = useMemo(
    () => (isCustomActive && customFrame ? makeCustomLayout(customFrame) : LAYOUTS[(layoutId === 'custom' ? 'strip4' : layoutId) as LayoutId]),
    [isCustomActive, customFrame, layoutId],
  );
  const frame = FRAME_MAP[frameId] ?? FRAME_MAP['pita-klasik'];
  const frameOptions = useMemo(
    () => (isCustomActive ? [] : framesForLayout(layoutId === 'custom' ? 'strip4' : layoutId)),
    [isCustomActive, layoutId],
  );
  const paletteOptions = isCustomActive ? PALETTE_LIST : frame.palettes.map((id) => PALETTES[id]);
  const activePalette = PALETTES[paletteId] ?? PALETTES.putih;
  const isSongFrame = !isCustomActive && frame.id === 'lagu-pilihan';
  const exportW = exportWidthFor(activeLayout);
  const exportH = Math.round((exportW * activeLayout.height) / activeLayout.width);

  const [customBusy, setCustomBusy] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);
  const [customNotice, setCustomNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const preview = useMemo<CompositionBase>(
    () => ({
      layout: activeLayout,
      frameId: isCustomActive ? 'custom' : frame.id,
      paletteId: activePalette.id,
      title,
      filterId,
      song: { title, artist: songArtist },
      photos: null,
      layers: [],
      customFrame: isCustomActive ? customFrame : null,
      demoOffset: 0,
    }),
    [activeLayout, activePalette.id, customFrame, filterId, frame.id, isCustomActive, songArtist, title],
  );

  const pickFrame = (id: string) => {
    const targetLayout = isCustomActive ? frame.primaryLayout : (layoutId as LayoutId);
    setFrame(id);
    // setFrame jumps to the frame's primary layout; keep the layout the user already picked when compatible.
    if (frameOptions.some((f) => f.id === id && f.layouts.includes(targetLayout))) {
      setLayout(targetLayout);
    }
  };

  const onTemplate = () => {
    const data = createTemplatePng(LAYOUTS.strip4);
    if (data) downloadDataUrl(data, 'posea-templat-frame-strip4.png');
  };

  const onCustomFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCustomBusy(true);
    setCustomError(null);
    setCustomNotice(null);
    try {
      const custom = await analyzeCustomFrame(file);
      applyCustomFrame(custom);
      setCustomNotice(`Frame “${custom.name}” terbaca dengan ${custom.holes.length} lubang foto.`);
    } catch (err) {
      setCustomError(err instanceof Error ? err.message : 'Frame tidak bisa dibaca.');
    } finally {
      setCustomBusy(false);
    }
  };

  const customLayoutPreview = customFrame ? makeCustomLayout(customFrame) : null;

  return (
    <div className="studio-page">
      <motion.header
        className="page-head"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: EASE_OUT }}
      >
        <h1>
          Pilih bingkai, lalu <em>atur suasana.</em>
        </h1>
        <p>Satu tempat untuk bentuk strip, frame, warna kertas, dan filter. Pratinjau di kiri memakai foto demo.</p>
      </motion.header>

      <div className="studio-grid">
        {/* Preview column */}
        <motion.section
          className="studio-preview"
          aria-label="Pratinjau pilihan frame"
          initial={{ opacity: 0, x: -14 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.55, ease: EASE_OUT, delay: 0.06 }}
        >
          <div className="studio-preview-sticky">
            <motion.div
              className="clay preview-panel"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 220, damping: 24, delay: 0.12 }}
            >
              <div className="preview-panel-head">
                <div>
                  <strong className="preview-frame-name">{isCustomActive ? customFrame?.name : frame.name}</strong>
                  <span className="preview-meta mono">
                    {activeLayout.name} · {activeLayout.poses} foto
                  </span>
                </div>
                <span className="preview-badge mono">
                  {exportW}×{exportH}
                </span>
              </div>
              <div className="preview-tray clay-inset">
                <CompositionCanvas
                  options={preview}
                  width={640}
                  className="preview-canvas"
                  label={`Pratinjau frame ${isCustomActive ? customFrame?.name : frame.name} dengan ${activeLayout.poses} foto demo`}
                />
              </div>
              <p className="preview-caption">
                {isCustomActive
                  ? `Lubang foto mengikuti PNG milikmu (${activeLayout.poses} pose). Warna kertas tetap bisa diganti.`
                  : frame.blurb}
              </p>
            </motion.div>

            <div className="studio-actions">
              <button type="button" className="btn btn-primary btn-lg" onClick={() => navigate('/shoot')}>
                Mulai jepret <ArrowRight aria-hidden="true" />
              </button>
              <Link to="/shoot?mode=galeri" className="btn btn-secondary btn-lg">
                <Images aria-hidden="true" /> Pakai foto galeri
              </Link>
            </div>
          </div>
        </motion.section>

        {/* Controls column */}
        <motion.section
          className="studio-controls"
          aria-label="Pengaturan studio"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: EASE_OUT, delay: 0.1 }}
        >
          <div className="control-block clay">
            <div className="control-head">
              <h2>Bentuk strip</h2>
              <p>Jumlah pose mengikuti bentuk yang dipilih.</p>
            </div>
            <div className="layout-grid" role="group" aria-label="Bentuk strip">
              {LAYOUT_LIST.map((l, i) => (
                <motion.button
                  key={l.id}
                  type="button"
                  className="layout-chip"
                  aria-pressed={!isCustomActive && layoutId === l.id}
                  onClick={() => setLayout(l.id)}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: EASE_OUT, delay: 0.14 + i * 0.035 }}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.96 }}
                >
                  <span className="layout-chip-glyph">
                    <LayoutGlyph layout={l} size={50} />
                  </span>
                  <span className="layout-chip-copy">
                    <strong>{l.name}</strong>
                    <span>{l.poses} foto</span>
                  </span>
                </motion.button>
              ))}
              {customLayoutPreview && customFrame && (
                <button
                  type="button"
                  className="layout-chip layout-chip-custom"
                  aria-pressed={isCustomActive}
                  onClick={() => useCustomLayout()}
                >
                  <span className="layout-chip-glyph">
                    <LayoutGlyph layout={customLayoutPreview} size={50} />
                  </span>
                  <span className="layout-chip-copy">
                    <strong>Frame sendiri</strong>
                    <span>{customLayoutPreview.poses} foto</span>
                  </span>
                </button>
              )}
            </div>

            <div className="custom-frame-box">
              <div className="custom-frame-copy">
                <strong>
                  <ScanLine aria-hidden="true" /> Pakai PNG frame sendiri
                </strong>
                <p>
                  Area transparan di PNG dianggap lubang foto. Urutan pose mengikuti atas ke bawah, kiri ke kanan.
                  Maksimal 8 lubang.
                </p>
              </div>
              <div className="custom-frame-actions">
                <input
                  ref={fileRef}
                  id="custom-frame-file"
                  type="file"
                  accept="image/png"
                  className="sr-only"
                  onChange={onCustomFile}
                  disabled={customBusy}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => fileRef.current?.click()}
                  disabled={customBusy}
                >
                  {customBusy ? <span className="spinner" aria-hidden="true" /> : <Upload aria-hidden="true" />}
                  {customBusy ? 'Membaca PNG…' : 'Unggah PNG frame'}
                </button>
                <button type="button" className="btn btn-quiet btn-sm" onClick={onTemplate}>
                  <Download aria-hidden="true" /> Unduh templat
                </button>
                {customFrame && (
                  <button
                    type="button"
                    className="btn btn-quiet btn-sm custom-remove"
                    onClick={() => {
                      removeCustomFrame();
                      setCustomNotice(null);
                      setCustomError(null);
                    }}
                  >
                    <Trash aria-hidden="true" /> Hapus frame sendiri
                  </button>
                )}
              </div>
              <div aria-live="polite" className="custom-frame-msgs">
                {customError && (
                  <p className="status-note is-error" role="alert">
                    <Info aria-hidden="true" /> {customError}
                  </p>
                )}
                {customNotice && (
                  <p className="status-note is-ok">
                    <Check aria-hidden="true" /> {customNotice}
                  </p>
                )}
              </div>
            </div>
          </div>

          {!isCustomActive && (
            <div className="control-block clay">
              <div className="control-head">
                <h2>Frame</h2>
                <p>Frame yang cocok dengan {activeLayout.name}. Ada {frameOptions.length} pilihan.</p>
              </div>
              <div className="chip-row" role="group" aria-label="Pilih frame">
                {frameOptions.map((f) => (
                  <motion.button
                    key={f.id}
                    type="button"
                    className="chip"
                    aria-pressed={f.id === frame.id}
                    onClick={() => pickFrame(f.id)}
                    whileHover={{ y: -1.5 }}
                    whileTap={{ scale: 0.95 }}
                    transition={springSnappy}
                  >
                    {f.name}
                  </motion.button>
                ))}
              </div>

              {isSongFrame && (
                <div className="song-fields">
                  <div className="field">
                    <label className="field-label" htmlFor="song-title">
                      Judul lagu
                    </label>
                    <input
                      id="song-title"
                      className="input"
                      value={title}
                      maxLength={28}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={frame.sampleTitle}
                      autoComplete="off"
                    />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="song-artist">
                      Artis
                    </label>
                    <input
                      id="song-artist"
                      className="input"
                      value={songArtist}
                      maxLength={32}
                      onChange={(e) => setSong(title, e.target.value)}
                      placeholder="Posea Studio"
                      autoComplete="off"
                    />
                  </div>
                  <p className="field-hint song-hint">
                    Kosongkan untuk memakai contoh “Senja di Jendela — Posea Studio”.
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="control-block clay">
            <div className="control-head">
              <h2>Warna kertas</h2>
              <p>Latar dan tinta frame ikut menyesuaikan.</p>
            </div>
            <div className="palette-row" role="group" aria-label="Warna kertas">
              {paletteOptions.map((p) => (
                <motion.button
                  key={p.id}
                  type="button"
                  className="palette-btn"
                  aria-pressed={activePalette.id === p.id}
                  onClick={() => setPalette(p.id as PaletteId)}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.96 }}
                  transition={springSnappy}
                >
                  <span className="palette-dots" aria-hidden="true">
                    {p.swatch.map((c, i) => (
                      <span key={i} style={{ background: c }} />
                    ))}
                  </span>
                  <span className="palette-name">{p.name}</span>
                </motion.button>
              ))}
            </div>
          </div>

          {!isSongFrame && (
            <div className="control-block clay">
              <div className="control-head">
                <h2>Judul di frame</h2>
                <p>Muncul di masthead atau ruang caption, tergantung frame. Kosongkan untuk judul contoh.</p>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="frame-title">
                  Judul (opsional)
                </label>
                <input
                  id="frame-title"
                  className="input"
                  value={title}
                  maxLength={28}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={isCustomActive ? 'Posea' : frame.sampleTitle}
                  autoComplete="off"
                />
                <div className="input-meta">
                  <span>Maksimal 28 karakter</span>
                  <span className="mono">{title.length}/28</span>
                </div>
              </div>
            </div>
          )}

          <div className="control-block clay">
            <div className="control-head">
              <h2>Filter foto</h2>
              <p>Filter diterapkan ke piksel, jadi pratinjau sama dengan hasil unduhan.</p>
            </div>
            <FilterPicker value={filterId} onChange={setFilter} />
          </div>

          <div className="control-block clay">
            <div className="control-head">
              <h2>Hitung mundur</h2>
              <p>Jeda sebelum tiap pose diambil saat memakai kamera.</p>
            </div>
            <div className="segmented" role="group" aria-label="Durasi hitung mundur">
              {([3, 5, 8] as const).map((v) => (
                <motion.button
                  key={v}
                  type="button"
                  aria-pressed={countdown === v}
                  onClick={() => setCountdown(v)}
                  whileTap={{ scale: 0.95 }}
                  transition={springSnappy}
                >
                  {v} detik
                </motion.button>
              ))}
            </div>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
