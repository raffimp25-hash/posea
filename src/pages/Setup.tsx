import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, ChevronDown, Download, Images, Info, RefreshCw, ScanLine, Trash, Upload } from 'lucide-react';
import { CompositionCanvas, type CompositionBase } from '../components/CompositionCanvas';
import { FilterPicker } from '../components/FilterPicker';
import { FrameBrowser } from '../components/FrameBrowser';
import { LayoutGlyph } from '../components/LayoutGlyph';
import { LiquidGlassLensOverlay } from '../components/LiquidGlassWebGL';
import { usePageTitle } from '../components/Logo';
import { EASE_OUT, springGlass, springSnappy } from '../components/Motion';
import { analyzeCustomFrame, createTemplatePng, makeCustomLayout } from '../features/frames/custom';
import { DEFAULT_FRAME_ID, FRAMES, FRAME_MAP } from '../features/frames/frames';
import { LAYOUTS } from '../features/frames/layouts';
import { PALETTES, PALETTE_LIST } from '../features/frames/palettes';
import type { AnyLayout, LayoutId, PaletteId } from '../features/frames/types';
import { downloadDataUrl, exportWidthFor } from '../features/export/exporters';
import { resolveLayout, useSession } from '../store/session';

const ACTIVE_STRIP_LAYOUTS = [LAYOUTS.strip3, LAYOUTS.strip4, LAYOUTS.grid4, LAYOUTS.grid6];

export default function Setup() {
  usePageTitle('Studio');
  const navigate = useNavigate();

  const layoutId = useSession((s) => s.layoutId);
  const frameId = useSession((s) => s.frameId);
  const paletteId = useSession((s) => s.paletteId);
  const title = useSession((s) => s.title);
  const filterId = useSession((s) => s.filterId);
  const countdown = useSession((s) => s.countdown);
  const customFrame = useSession((s) => s.customFrame);

  const setLayout = useSession((s) => s.setLayout);
  const setFrame = useSession((s) => s.setFrame);
  const setPalette = useSession((s) => s.setPalette);
  const setFilter = useSession((s) => s.setFilter);
  const setCountdown = useSession((s) => s.setCountdown);
  const applyCustomFrame = useSession((s) => s.applyCustomFrame);
  const useCustomLayout = useSession((s) => s.useCustomLayout);
  const removeCustomFrame = useSession((s) => s.removeCustomFrame);

  const isCustomActive = layoutId === 'custom' && !!customFrame;
  const activeLayout: AnyLayout = useMemo(
    () => resolveLayout({ layoutId, frameId, customFrame }),
    [layoutId, frameId, customFrame],
  );
  const frame = FRAME_MAP[frameId] ?? FRAME_MAP[DEFAULT_FRAME_ID] ?? FRAMES[0];
  const paletteOptions = isCustomActive ? PALETTE_LIST : frame.palettes.map((id) => PALETTES[id]);
  const activePalette = PALETTES[paletteId] ?? PALETTES.putih;
  const exportW = exportWidthFor(activeLayout);
  const exportH = Math.round((exportW * activeLayout.height) / activeLayout.width);

  const [demoOffset, setDemoOffset] = useState(0);
  const [showCustomBox, setShowCustomBox] = useState(() => !!customFrame);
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
      song: { title, artist: '' },
      photos: null,
      layers: [],
      customFrame: isCustomActive ? customFrame : null,
      demoOffset,
    }),
    [activeLayout, activePalette.id, customFrame, demoOffset, filterId, frame.id, isCustomActive, title],
  );

  const pickFrame = (id: string, preferredLayout?: LayoutId) => {
    const picked = FRAME_MAP[id];
    setFrame(id);
    if (picked && preferredLayout && picked.layouts.includes(preferredLayout)) {
      setLayout(preferredLayout);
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
              <LiquidGlassLensOverlay />
              <div className="preview-panel-head">
                <div>
                  <strong className="preview-frame-name">{isCustomActive ? customFrame?.name : frame.name}</strong>
                  <span className="preview-meta mono">
                    {activeLayout.name} · {activeLayout.poses} foto
                  </span>
                </div>
                <span className="preview-meta-line">
                  {exportW}×{exportH} px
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
              <div className="preview-stage-bar">
                {!isCustomActive ? (
                  <div className="preview-compat-layouts" role="group" aria-label="Bentuk yang cocok untuk frame ini">
                    {frame.layouts.map((lid) => (
                      <motion.button
                        key={lid}
                        type="button"
                        className="preview-compat-btn"
                        aria-pressed={layoutId === lid}
                        onClick={() => setLayout(lid)}
                        whileTap={{ scale: 0.95 }}
                        transition={springSnappy}
                      >
                        {LAYOUTS[lid].name}
                      </motion.button>
                    ))}
                  </div>
                ) : (
                  <span className="preview-meta mono">Frame PNG kustom</span>
                )}
                <motion.button
                  type="button"
                  className="preview-demo-btn"
                  onClick={() => setDemoOffset((d) => (d + 1) % 6)}
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.95 }}
                  transition={springSnappy}
                  title="Ganti foto model demo pada pratinjau"
                >
                  <RefreshCw aria-hidden="true" /> Model demo
                </motion.button>
              </div>
            </motion.div>

            <div className="studio-actions">
              <motion.button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => navigate('/shoot')}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.975 }}
                transition={springGlass}
              >
                Mulai jepret <ArrowRight aria-hidden="true" />
              </motion.button>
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
          {!isCustomActive && (
            <div className="control-block clay">
              <div className="control-head">
                <h2>Pilih frame</h2>
                <p>Jelajahi {FRAMES.length} frame dengan pratinjau langsung, saringan bentuk &amp; kategori, atau pencarian cepat.</p>
              </div>
              <FrameBrowser
                selectedFrameId={frame.id}
                currentLayoutId={(layoutId === 'custom' ? frame.primaryLayout : layoutId) as LayoutId}
                paletteId={activePalette.id}
                filterId={filterId}
                onSelectFrame={pickFrame}
              />
            </div>
          )}

          <div className="control-block clay">
            <div className="custom-toggle-bar">
              <div className="control-head">
                <h2>Bentuk bingkai</h2>
                <p>Pilih strip 3 atau 4 pose, kotak 2×2, 6 pose, atau unggah PNG frame kustom.</p>
              </div>
              <button
                type="button"
                className="btn btn-quiet btn-sm"
                aria-expanded={showCustomBox}
                onClick={() => setShowCustomBox((v) => !v)}
              >
                <ScanLine aria-hidden="true" /> PNG sendiri
                <ChevronDown
                  aria-hidden="true"
                  style={{
                    transform: showCustomBox ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.22s ease',
                  }}
                />
              </button>
            </div>
            <div className="layout-grid" role="group" aria-label="Bentuk strip">
              {ACTIVE_STRIP_LAYOUTS.map((l, i) => (
                <motion.button
                  key={l.id}
                  type="button"
                  className="layout-chip"
                  aria-pressed={!isCustomActive && frame.primaryLayout === l.id}
                  onClick={() => setLayout(l.id)}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: EASE_OUT, delay: 0.1 + i * 0.03 }}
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

            <AnimatePresence initial={false}>
              {(showCustomBox || !!customFrame) && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25, ease: EASE_OUT }}
                  style={{ overflow: 'hidden' }}
                >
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
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="control-block clay">
            <div className="control-head">
              <h2>Warna latar</h2>
              <p>Mengisi latar di balik lubang foto sebelum jepretan atau jika ada tepi lembut.</p>
            </div>
            <div className="palette-row" role="group" aria-label="Warna latar">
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
              {([3, 5, 8] as const).map((v) => {
                const active = countdown === v;
                return (
                  <motion.button
                    key={v}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCountdown(v)}
                    whileTap={{ scale: 0.95 }}
                    transition={springSnappy}
                  >
                    {active && (
                      <motion.span
                        layoutId="studio-countdown-pill"
                        className="lg-seg-thumb"
                        transition={springSnappy}
                        aria-hidden="true"
                      />
                    )}
                    {v} detik
                  </motion.button>
                );
              })}
            </div>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
