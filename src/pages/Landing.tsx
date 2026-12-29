import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Blend,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  Film,
  HeartHandshake,
  Link as LinkIcon,
  Lock,
  Menu,
  MessagesSquare,
  Mic,
  Monitor,
  Plus,
  Printer,
  RefreshCw,
  ScanFace,
  ShieldCheck,
  Smartphone,
  Tablet,
  Undo2,
  Video,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import { BRAND } from '../config/brand';
import { CompositionCanvas, useInView, useRenderedCanvas, type CompositionBase } from '../components/CompositionCanvas';
import DriftWall from '../components/DriftWall';
import { LiquidGlassLensOverlay } from '../components/LiquidGlassWebGL';
import { Logo, usePageTitle } from '../components/Logo';
import {
  EASE_OUT,
  Reveal,
  VIEWPORT,
  fadeUp,
  fadeUpSmall,
  scaleIn,
  springGlass,
  springSnappy,
  springSoft,
  staggerParent,
} from '../components/Motion';
import { formatFrameShape, useFrameWallItems } from '../features/frames/framePreviewCache';
import { CATEGORIES, DEFAULT_FRAME_ID, FRAMES, FRAME_MAP, layoutForFrame } from '../features/frames/frames';
import { LAYOUTS } from '../features/frames/layouts';
import { PALETTES } from '../features/frames/palettes';
import type { FrameCategory, PaletteId, SongInfo } from '../features/frames/types';
import { FILTERS } from '../features/frames/filters';
import { createTemplatePng } from '../features/frames/custom';
import { useSession } from '../store/session';
import { detectPlatform, isStandalone, promptInstall, useCanInstall } from '../features/pwa/install';
import { STICKERS, renderComposition } from '../features/frames/engine';
import { composeSheet } from '../features/export/exporters';

const SONG_DEMO: SongInfo = { title: 'Senja di Jendela', artist: 'Posea Studio' };
const BASE = import.meta.env.BASE_URL;

const ANGKA = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
/** Indonesian number words for the counts shown in headings (0–99). */
function terbilang(n: number): string {
  if (n < 12) return ANGKA[n] ?? String(n);
  if (n < 20) return `${ANGKA[n - 10]} belas`;
  const puluh = Math.floor(n / 10);
  const sisa = n % 10;
  return `${ANGKA[puluh]} puluh${sisa ? ` ${ANGKA[sisa]}` : ''}`;
}
function kapital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
const FRAME_COUNT_WORDS = terbilang(FRAMES.length);
const FRAME_COUNT_WORDS_CAP = kapital(FRAME_COUNT_WORDS);

const DEMO_FRAME_FOR = (
  frameId: string,
  paletteId: CompositionBase['paletteId'],
  extra: Partial<CompositionBase> = {},
): CompositionBase => {
  const frame = FRAME_MAP[frameId] ?? FRAME_MAP[DEFAULT_FRAME_ID] ?? FRAMES[0];
  return {
    layout: layoutForFrame(frame),
    frameId: frame.id,
    paletteId,
    title: frame.sampleTitle ?? 'Posea',
    filterId: 'original',
    song: SONG_DEMO,
    photos: null,
    layers: [],
    customFrame: null,
    ...extra,
  };
};

function scrollToSection(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */
const NAV_SECTIONS: { id: string; label: string }[] = [
  { id: 'cara-main', label: 'Cara main' },
  { id: 'frame', label: 'Frame' },
  { id: 'bilik', label: 'Bilik' },
  { id: 'fitur', label: 'Fitur' },
  { id: 'aplikasi', label: 'Aplikasi' },
  { id: 'faq', label: 'FAQ' },
];

function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const { scrollYProgress } = useScroll();
  const scrollProgress = useSpring(scrollYProgress, { stiffness: 160, damping: 30, restDelta: 0.001 });
  const location = useLocation();
  const navigate = useNavigate();
  const closeRef = useRef<HTMLButtonElement>(null);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const menuWasOpenRef = useRef(false);
  const onHome = location.pathname === '/';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Hand keyboard focus back to the menu button whenever the sheet closes.
  useEffect(() => {
    if (open) {
      menuWasOpenRef.current = true;
      return;
    }
    if (menuWasOpenRef.current) {
      menuWasOpenRef.current = false;
      burgerRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    document.body.classList.add('is-locked');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    return () => {
      document.body.classList.remove('is-locked');
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const goSection = (id: string) => {
    setOpen(false);
    if (onHome) {
      window.setTimeout(() => scrollToSection(id), open ? 60 : 0);
    } else {
      navigate('/', { state: { scrollTo: id } });
    }
  };

  return (
    <>
      <header className={`site-nav${scrolled ? ' is-scrolled' : ''}`}>
        <div className="wrap nav-inner">
          <Logo />
          <nav
            className="nav-links"
            aria-label="Navigasi utama"
            onMouseLeave={() => setHoveredNav(null)}
          >
            {NAV_SECTIONS.map((s) => (
              <div
                key={s.id}
                className="nav-link-wrap"
                onMouseEnter={() => setHoveredNav(s.id)}
              >
                {hoveredNav === s.id && (
                  <motion.span
                    layoutId="nav-hover-pill"
                    className="nav-hover-pill"
                    transition={springSnappy}
                    aria-hidden="true"
                  />
                )}
                <button type="button" className="nav-link" onClick={() => goSection(s.id)}>
                  {s.label}
                </button>
              </div>
            ))}
          </nav>
          <div className="nav-actions">
            <Link to="/apps" className="nav-link nav-link-quiet">
              Aplikasi &amp; riwayat
            </Link>
            <Link to="/setup" className="btn btn-primary btn-sm">
              <Camera aria-hidden="true" /> Mulai foto
            </Link>
            <button
              ref={burgerRef}
              type="button"
              className="icon-btn nav-burger"
              aria-expanded={open}
              aria-controls="menu-ponsel"
              aria-label="Buka menu"
              onClick={() => setOpen(true)}
            >
              <Menu />
            </button>
          </div>
        </div>
        <motion.span className="site-scroll-progress" style={{ scaleX: scrollProgress }} aria-hidden="true" />
      </header>

      <AnimatePresence>
        {open && (
        <motion.div
          id="menu-ponsel"
          className="mobile-sheet"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi"
          initial={{ opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.28, ease: EASE_OUT }}
        >
          <div className="mobile-sheet-top wrap">
            <Logo />
            <button ref={closeRef} type="button" className="icon-btn" aria-label="Tutup menu" onClick={() => setOpen(false)}>
              <X />
            </button>
          </div>
          <nav className="mobile-sheet-nav wrap" aria-label="Navigasi ponsel">
            {NAV_SECTIONS.map((s, i) => (
              <button key={s.id} type="button" className="mobile-sheet-link" onClick={() => goSection(s.id)}>
                <span className="mobile-sheet-index">0{i + 1}</span>
                <span>{s.label}</span>
                <ArrowUpRight aria-hidden="true" />
              </button>
            ))}
            <Link to="/apps" className="mobile-sheet-link" onClick={() => setOpen(false)}>
              <span className="mobile-sheet-index">0{NAV_SECTIONS.length + 1}</span>
              <span>Aplikasi &amp; riwayat</span>
              <ArrowUpRight aria-hidden="true" />
            </Link>
            <Link to="/masukan" className="mobile-sheet-link" onClick={() => setOpen(false)}>
              <span className="mobile-sheet-index">0{NAV_SECTIONS.length + 2}</span>
              <span>Kirim masukan</span>
              <ArrowUpRight aria-hidden="true" />
            </Link>
          </nav>
          <div className="mobile-sheet-foot wrap">
            <Link to="/setup" className="btn btn-primary btn-lg" onClick={() => setOpen(false)}>
              <Camera aria-hidden="true" /> Mulai foto
            </Link>
            <Link to="/shoot?mode=galeri" className="btn btn-secondary btn-lg" onClick={() => setOpen(false)}>
              Pakai foto galeri
            </Link>
          </div>
        </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */
function Hero() {
  const [fanOpen, setFanOpen] = useState(false);
  const leftStrip = useMemo(
    () => DEMO_FRAME_FOR('denim-hearts', 'rose', { filterId: 'lembut', demoOffset: 2 }),
    [],
  );
  const centerStrip = useMemo(
    () => DEMO_FRAME_FOR('nct-chrome', 'putih', { filterId: 'hangat', demoOffset: 0 }),
    [],
  );
  const rightStrip = useMemo(
    () => DEMO_FRAME_FOR('floral-sixteen', 'champagne', { filterId: 'hangat', demoOffset: 4 }),
    [],
  );
  const fanTransition = { type: 'spring' as const, stiffness: 300, damping: 24, mass: 0.85 };
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="wrap hero-grid">
        <motion.div
          className="hero-copy"
          variants={staggerParent(0.09, 0.05)}
          initial="hidden"
          animate="show"
        >
          <motion.h1 id="hero-title" className="hero-title" variants={fadeUp}>
            Photobooth online, <em>hasilnya siap dicetak.</em>
          </motion.h1>
          <motion.p className="hero-lead" variants={fadeUp}>
            Pilih dari {FRAME_COUNT_WORDS} frame photostrip asli dengan jendela transparan, jepret berurutan, lalu simpan
            WebP HD, lembar 4×6, atau video MP4. Semua diproses langsung di perambanmu.
          </motion.p>
          <motion.div className="hero-actions" variants={fadeUp}>
            <Link to="/setup" className="btn btn-primary btn-lg">
              <Camera aria-hidden="true" /> Mulai foto
            </Link>
            <Link to="/shoot?mode=galeri" className="btn btn-secondary btn-lg">
              Pakai foto galeri
            </Link>
          </motion.div>
          <motion.ul className="hero-assurances" aria-label="Keunggulan singkat" variants={fadeUp}>
            <li>
              <Lock aria-hidden="true" /> Tanpa akun
            </li>
            <li>
              <WifiOff aria-hidden="true" /> Bisa offline
            </li>
            <li>
              <Printer aria-hidden="true" /> Tanpa watermark
            </li>
          </motion.ul>
        </motion.div>

        <motion.div
          className="hero-art"
          initial={{ opacity: 0, y: 26, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.12 }}
        >
          <div
            className={`hero-stage${fanOpen ? ' is-fanned' : ''}`}
            onPointerEnter={() => setFanOpen(true)}
            onPointerLeave={() => setFanOpen(false)}
          >
            <motion.div
              className="hero-strip hero-strip--left clay"
              style={{ transformOrigin: '50% 96%' }}
              animate={fanOpen ? { x: -42, y: 2, rotate: -25, scale: 1.01 } : { x: -16, y: -2, rotate: -14, scale: 0.985 }}
              transition={fanTransition}
            >
              <CompositionCanvas
                options={leftStrip}
                width={320}
                lazy={false}
                label="Contoh hasil: strip Denim Hearts dengan tiga foto demo"
              />
            </motion.div>
            <motion.div
              className="hero-strip hero-strip--center clay"
              style={{ transformOrigin: '50% 96%' }}
              animate={fanOpen ? { x: 0, y: -30, rotate: 0, scale: 1.04 } : { x: 0, y: 0, rotate: 0, scale: 1 }}
              transition={fanTransition}
            >
              <LiquidGlassLensOverlay />
              <CompositionCanvas
                options={centerStrip}
                width={360}
                lazy={false}
                label="Contoh hasil: strip NCT Chrome dengan empat foto demo"
              />
            </motion.div>
            <motion.div
              className="hero-strip hero-strip--right clay"
              style={{ transformOrigin: '50% 96%' }}
              animate={fanOpen ? { x: 42, y: 2, rotate: 25, scale: 1.01 } : { x: 16, y: -2, rotate: 14, scale: 0.985 }}
              transition={fanTransition}
            >
              <CompositionCanvas
                options={rightStrip}
                width={320}
                lazy={false}
                label="Contoh hasil: strip Floral Sixteen dengan empat foto demo"
              />
            </motion.div>
            <motion.div
              className="hero-tag clay-sm"
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.7, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 18, delay: 0.55 }}
            >
              <span className="hero-tag-num">{FRAMES.length}</span>
              <span className="hero-tag-text">
                frame asli,
                <br />
                siap jadi
              </span>
            </motion.div>
          </div>
        </motion.div>
      </div>

      <div className="wrap">
        <motion.ul
          className="proof-strip"
          aria-label="Posea dalam angka"
          variants={staggerParent(0.07)}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT}
        >
          <motion.li variants={fadeUp}>
            <strong>{FRAMES.length}</strong>
            <span>frame asli</span>
          </motion.li>
          <motion.li variants={fadeUp}>
            <strong>3, 4 &amp; 6</strong>
            <span>pose strip &amp; kotak</span>
          </motion.li>
          <motion.li variants={fadeUp}>
            <strong>{FILTERS.length}</strong>
            <span>filter foto</span>
          </motion.li>
          <motion.li variants={fadeUp}>
            <strong>0</strong>
            <span>foto diunggah</span>
          </motion.li>
        </motion.ul>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Cara main                                                           */
/* ------------------------------------------------------------------ */
function StepsSection() {
  const stepFrame = useMemo(() => DEMO_FRAME_FOR('denim-arch', 'champagne', { demoOffset: 1 }), []);
  return (
    <section id="cara-main" className="section steps-section" aria-labelledby="steps-title">
      <div className="wrap steps-grid">
        <Reveal className="steps-intro">
          <h2 id="steps-title" className="section-title">
            Tiga langkah, satu <em>lembar kenangan.</em>
          </h2>
          <p className="section-lead">
            Dari memilih bingkai sampai berkas siap dibagikan, semuanya selesai di satu tab. Tidak perlu memasang
            aplikasi lain atau membuat akun.
          </p>
          <Link to="/setup" className="link-quiet">
            Mulai dari bingkai <ArrowRight aria-hidden="true" />
          </Link>
        </Reveal>

        <motion.ol
          className="steps-list"
          variants={staggerParent(0.1)}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT}
        >
          <motion.li className="step-row" variants={fadeUp}>
            <span className="step-num" aria-hidden="true">
              01
            </span>
            <div className="step-copy">
              <h3>Pilih bingkai dan suasana.</h3>
              <p>{FRAME_COUNT_WORDS_CAP} frame strip &amp; kotak (3, 4 &amp; 6 pose), lima warna latar, dan {FILTERS.length} filter. Pratinjau berubah seketika.</p>
            </div>
            <div className="step-visual clay-sm" aria-hidden="true">
              <CompositionCanvas options={stepFrame} width={240} label="Contoh frame Denim Arch" />
            </div>
          </motion.li>
          <motion.li className="step-row" variants={fadeUp}>
            <span className="step-num" aria-hidden="true">
              02
            </span>
            <div className="step-copy">
              <h3>Jepret berurutan atau ambil dari galeri.</h3>
              <p>Hitung mundur, kilatan lampu, lalu pose berikutnya. Ada mode manual, cermin, suara, kamera cadangan, dan efek wajah.</p>
            </div>
            <div className="step-visual step-shots" aria-hidden="true">
              <img src={`${BASE}demo/portrait-1.jpg`} alt="" width={120} height={150} loading="lazy" decoding="async" />
              <img src={`${BASE}demo/portrait-2.jpg`} alt="" width={120} height={150} loading="lazy" decoding="async" />
              <img src={`${BASE}demo/portrait-3.jpg`} alt="" width={120} height={150} loading="lazy" decoding="async" />
            </div>
          </motion.li>
          <motion.li className="step-row" variants={fadeUp}>
            <span className="step-num" aria-hidden="true">
              03
            </span>
            <div className="step-copy">
              <h3>Hias, lalu simpan sesuai kebutuhan.</h3>
              <p>Tempel stiker dan teks, lalu unduh WebP resolusi tinggi yang tetap ringan, lembar cetak 4×6, atau video MP4.</p>
            </div>
            <div className="step-visual step-files clay-sm" aria-hidden="true">
              <span className="file-pill">
                <Download /> WebP · 1800 px
              </span>
              <span className="file-pill">
                <Printer /> 4×6 · 1200×1800
              </span>
              <span className="file-pill">
                <Film /> MP4 · 30 fps
              </span>
            </div>
          </motion.li>
        </motion.ol>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Koleksi frame                                                       */
/* ------------------------------------------------------------------ */
type LandingShapeFilter = 'all' | 'strip3' | 'strip4' | 'grid4' | 'grid6';

const LANDING_SHAPES: { id: LandingShapeFilter; label: string }[] = [
  { id: 'all', label: 'Semua bentuk' },
  { id: 'strip3', label: 'Strip 3' },
  { id: 'strip4', label: 'Strip 4' },
  { id: 'grid4', label: 'Kotak 2×2' },
  { id: 'grid6', label: 'Kotak 6' },
];

function GallerySection() {
  const [category, setCategory] = useState<FrameCategory | 'semua'>('semua');
  const [shapeFilter, setShapeFilter] = useState<LandingShapeFilter>('all');
  const [wallCols, setWallCols] = useState<number>(() => {
    if (typeof window === 'undefined') return 5;
    if (window.innerWidth < 640) return 3;
    if (window.innerWidth < 1040) return 4;
    return 5;
  });
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [inspectedPalette, setInspectedPalette] = useState<PaletteId>('putih');
  const [demoOffset, setDemoOffset] = useState(0);

  const setFrame = useSession((s) => s.setFrame);
  const setPalette = useSession((s) => s.setPalette);
  const navigate = useNavigate();

  useEffect(() => {
    const updateCols = () => {
      if (window.innerWidth < 640) setWallCols(3);
      else if (window.innerWidth < 1040) setWallCols(4);
      else setWallCols(5);
    };
    window.addEventListener('resize', updateCols, { passive: true });
    return () => window.removeEventListener('resize', updateCols);
  }, []);

  useEffect(() => {
    if (!inspectedId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInspectedId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspectedId]);

  const scopedFrames = useMemo(
    () => (shapeFilter === 'all' ? FRAMES : FRAMES.filter((f) => f.primaryLayout === shapeFilter)),
    [shapeFilter],
  );

  const list = useMemo(
    () => (category === 'semua' ? scopedFrames : scopedFrames.filter((f) => f.category === category)),
    [category, scopedFrames],
  );

  const wallItems = useFrameWallItems(list, 'putih', 'original');
  const inspectedFrame = useMemo(() => (inspectedId ? FRAME_MAP[inspectedId] ?? null : null), [inspectedId]);

  const openInspector = (id: string) => {
    const f = FRAME_MAP[id];
    if (!f) return;
    setInspectedPalette(f.palettes[0] ?? 'putih');
    setDemoOffset(Math.max(0, FRAMES.indexOf(f)));
    setInspectedId(id);
  };

  const useFrame = (id: string, pal?: PaletteId) => {
    setFrame(id);
    if (pal) setPalette(pal);
    setInspectedId(null);
    navigate('/setup');
  };

  return (
    <section id="frame" className="section frames-section" aria-labelledby="frames-title">
      <div className="wrap">
        <div className="frames-head">
          <div className="section-head">
            <h2 id="frames-title" className="section-title">
              {FRAME_COUNT_WORDS_CAP} frame, <em>bukan templat biasa.</em>
            </h2>
            <p className="section-lead">
              Setiap bingkai memakai karya asli dengan jendela foto berlubang transparan — mulai dari krom Y2K, denim Korea,
              kolase pop, sampai langit malam. Arahkan kursor untuk mengangkat frame, lalu klik untuk melihat pratinjau penuh.
            </p>
          </div>
          <div className="frames-toolbar">
            <div className="frames-cat-tabs" role="group" aria-label="Saring frame menurut kategori">
              {CATEGORIES.map((c) => {
                const active = category === c.id;
                const count =
                  c.id === 'semua' ? scopedFrames.length : scopedFrames.filter((f) => f.category === c.id).length;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className="frames-tab"
                    aria-pressed={active}
                    onClick={() => setCategory(c.id)}
                  >
                    <span>{c.label}</span>
                    <span className="frames-tab-count">{count}</span>
                    {active && (
                      <motion.span
                        layoutId="landing-cat-line"
                        className="frames-tab-line"
                        transition={springSnappy}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="frames-shape-tabs" role="group" aria-label="Saring frame menurut bentuk">
              {LANDING_SHAPES.map((s) => {
                const active = shapeFilter === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    className="frames-shape-tab"
                    aria-pressed={active}
                    onClick={() => setShapeFilter(s.id)}
                  >
                    {active && (
                      <motion.span
                        layoutId="landing-shape-pill"
                        className="frames-shape-active"
                        transition={springSnappy}
                        aria-hidden="true"
                      />
                    )}
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="drift-wall-stage">
        {list.length > 0 ? (
          <DriftWall
            items={wallItems}
            columns={wallCols}
            tileWidth={wallCols <= 3 ? 136 : 172}
            tileHeight={wallCols <= 3 ? 232 : 290}
            gap={20}
            radius={18}
            tilt={13}
            turn={-11}
            perspective={1250}
            depth={90}
            speed={36}
            direction="up"
            variance={0.44}
            parallax={0.55}
            lift={68}
            fade={0.45}
            dim={0.92}
            overlayColor="transparent"
            overlayOpacity={0}
            theme="light"
            imageFit="contain"
            showCaptionOnHover
            ariaLabel="Dinding 3D koleksi frame Posea"
            onSelect={(item) => {
              if (item.id) openInspector(item.id);
            }}
          />
        ) : (
          <div className="drift-wall-empty">
            <p>Belum ada frame untuk kombinasi bentuk dan kategori ini.</p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setShapeFilter('all');
                setCategory('semua');
              }}
            >
              Tampilkan semua {FRAMES.length} frame
            </button>
          </div>
        )}
      </div>

      <div className="wrap">
        <div className="frames-foot">
          <p>
            Menampilkan {list.length} frame · Arahkan kursor untuk mengangkat, klik untuk pratinjau penuh. Punya PNG
            sendiri? Unggah di studio.
          </p>
          <Link to="/setup" className="link-quiet">
            Buka studio <ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </div>

      <AnimatePresence>
        {inspectedFrame && (
          <motion.div
            className="frame-modal-backdrop"
            role="presentation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setInspectedId(null)}
          >
            <motion.div
              className="frame-modal clay"
              role="dialog"
              aria-modal="true"
              aria-labelledby="frame-modal-title"
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={springGlass}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="icon-btn frame-modal-close"
                aria-label="Tutup pratinjau frame"
                onClick={() => setInspectedId(null)}
              >
                <X aria-hidden="true" />
              </button>
              <div className="frame-modal-art clay-inset">
                <CompositionCanvas
                  options={DEMO_FRAME_FOR(inspectedFrame.id, inspectedPalette, { demoOffset })}
                  width={440}
                  lazy={false}
                  label={`Pratinjau lengkap frame ${inspectedFrame.name}`}
                />
              </div>
              <div className="frame-modal-body">
                <p className="frame-modal-meta">
                  {inspectedFrame.categoryLabel} · {formatFrameShape(inspectedFrame)} · {inspectedFrame.poses} pose
                </p>
                <h3 id="frame-modal-title">{inspectedFrame.name}</h3>
                <p className="frame-modal-blurb">{inspectedFrame.blurb}</p>
                <div className="frame-modal-palettes">
                  <span className="frame-modal-label">Warna kertas</span>
                  <div className="frame-modal-swatches" role="group" aria-label="Pilih warna kertas pratinjau">
                    {inspectedFrame.palettes.map((pid) => {
                      const pal = PALETTES[pid];
                      const active = inspectedPalette === pid;
                      return (
                        <button
                          key={pid}
                          type="button"
                          className={`frame-modal-swatch${active ? ' is-active' : ''}`}
                          aria-pressed={active}
                          aria-label={pal.name}
                          onClick={() => setInspectedPalette(pid)}
                          title={pal.name}
                          style={{ background: pal.swatch[0] }}
                        >
                          {active && <Check aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="frame-modal-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-lg"
                    onClick={() => useFrame(inspectedFrame.id, inspectedPalette)}
                  >
                    Pakai frame ini <ArrowRight aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setDemoOffset((d) => (d + 1) % 6)}
                  >
                    <RefreshCw aria-hidden="true" /> Model demo
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Fitur (bento)                                                       */
/* ------------------------------------------------------------------ */
function SheetPreview() {
  const [inViewRef, inView] = useInView<HTMLCanvasElement>();
  const opts = useMemo(
    () => DEMO_FRAME_FOR('nct-chrome', 'putih', { filterId: 'hangat', demoOffset: 0 }),
    [],
  );
  const { canvasRef } = useRenderedCanvas(
    async () => {
      const src = await renderComposition({ ...opts, width: 700 });
      const sheet = composeSheet(src);
      const out = document.createElement('canvas');
      out.width = 360;
      out.height = 540;
      const c = out.getContext('2d');
      if (c) c.drawImage(sheet, 0, 0, 360, 540);
      return out;
    },
    [opts],
    inView,
  );
  return (
    <div className="bento-sheet-visual">
      <canvas
        ref={(node) => {
          canvasRef.current = node;
          inViewRef(node);
        }}
        className="sheet-preview"
        role="img"
        aria-label="Contoh lembar cetak 4×6 berisi dua salinan foto dengan garis potong di tengah"
      />
    </div>
  );
}

function FeatureBento() {
  const template = useMemo(() => createTemplatePng(LAYOUTS.strip4), []);
  const cutoutOpts = useMemo(
    () => DEMO_FRAME_FOR('denim-hearts', 'rose', { demoOffset: 3 }),
    [],
  );
  const stickers = useMemo(() => STICKERS.slice(0, 4), []);

  return (
    <section id="fitur" className="section features-section" aria-labelledby="features-title">
      <div className="wrap">
        <Reveal className="section-head">
          <h2 id="features-title" className="section-title">
            Bilik foto pribadi, <em>tanpa antre.</em>
          </h2>
          <p className="section-lead">
            Kamera, bingkai, editor, dan berkas ekspor semuanya berjalan di perangkatmu. Tidak ada unggahan, tidak ada
            antrean, tidak ada akun.
          </p>
        </Reveal>

        <motion.div
          className="bento"
          variants={staggerParent(0.07)}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT}
        >
          <motion.article
            className="bento-card bento-privacy dark-surface on-dark"
            variants={fadeUp}
            whileHover={{ y: -3 }}
            transition={springSoft}
          >
            <div className="bento-privacy-copy">
              <Lock aria-hidden="true" className="bento-icon" />
              <h3>Fotomu tidak pernah meninggalkan perangkat.</h3>
              <p>
                Tidak ada server foto, tidak ada pelacak, tidak ada akun. Riwayat tersimpan di penyimpanan lokal
                peramban dan bisa kamu hapus kapan saja.
              </p>
            </div>
            <div className="flow" role="img" aria-label="Alur foto: kamera ke kanvas ke berkas, tanpa server">
              <span className="flow-node">
                <span className="flow-dot" /> Kamera
              </span>
              <ChevronRight aria-hidden="true" className="flow-arrow" />
              <span className="flow-node">
                <span className="flow-dot" /> Kanvas
              </span>
              <ChevronRight aria-hidden="true" className="flow-arrow" />
              <span className="flow-node">
                <span className="flow-dot" /> Berkas
              </span>
              <span className="flow-sep" aria-hidden="true" />
              <span className="flow-node flow-node-off">
                <span className="flow-dot" /> Server
              </span>
            </div>
          </motion.article>

          <motion.article
            className="bento-card bento-offline clay tint-champagne"
            variants={fadeUp}
            whileHover={{ y: -3 }}
            transition={springSoft}
          >
            <span className="bento-badge" aria-hidden="true">
              <WifiOff />
            </span>
            <h3>Tetap jalan tanpa sinyal.</h3>
            <p>
              Setelah dibuka sekali, seluruh aplikasi, font, dan frame tersimpan di perangkat. Pasang ke layar utama
              lewat menu peramban.
            </p>
            <span className="bento-foot mono">PWA · bisa dipasang</span>
          </motion.article>

          <motion.article
            className="bento-card bento-png clay tint-sage"
            variants={fadeUp}
            whileHover={{ y: -3 }}
            transition={springSoft}
          >
            <h3>Pakai PNG frame sendiri.</h3>
            <p>Unggah PNG berlubang transparan. Pose mengikuti jumlah lubang yang terdeteksi.</p>
            <div className="bento-visual bento-template">
              <img src={template} alt="Contoh templat PNG: bingkai krem dengan empat lubang foto transparan" loading="lazy" />
            </div>
          </motion.article>

          <motion.article
            className="bento-card bento-sheet clay"
            variants={fadeUp}
            whileHover={{ y: -3 }}
            transition={springSoft}
          >
            <h3>Lembar 4×6 siap potong.</h3>
            <p>Dua salinan dalam satu lembar 1200×1800 px, lengkap dengan garis potong di tengah.</p>
            <SheetPreview />
          </motion.article>

          <motion.article
            className="bento-card bento-video clay tint-rose"
            variants={fadeUp}
            whileHover={{ y: -3 }}
            transition={springSoft}
          >
            <h3>Video MP4 yang bergerak pelan.</h3>
            <p>Tiap pose ditahan sekitar satu detik dengan transisi lembut di 30 fps. Lebar maksimal 540 px.</p>
            <div className="clip-stack bento-visual" aria-hidden="true">
              <img src={`${BASE}demo/portrait-4.jpg`} alt="" loading="lazy" className="clip-a" />
              <img src={`${BASE}demo/portrait-5.jpg`} alt="" loading="lazy" className="clip-b" />
              <img src={`${BASE}demo/portrait-6.jpg`} alt="" loading="lazy" className="clip-c" />
              <span className="clip-badge mono">MP4 · 30 fps</span>
            </div>
          </motion.article>

          <motion.article
            className="bento-card bento-song clay"
            variants={fadeUp}
            whileHover={{ y: -3 }}
            transition={springSoft}
          >
            <div className="bento-song-copy">
              <h3>Potongan jendela asli.</h3>
              <p>Bukan sekadar kotak polos: hati denim, jendela lengkung, hingga bingkai berlian Y2K pas membingkai wajahmu.</p>
            </div>
            <div className="bento-song-art" aria-hidden="true">
              <CompositionCanvas options={cutoutOpts} width={300} label="Contoh frame Denim Hearts" />
            </div>
          </motion.article>

          <motion.article
            className="bento-card bento-editor clay tint-sage"
            variants={fadeUp}
            whileHover={{ y: -3 }}
            transition={springSoft}
          >
            <div className="bento-editor-copy">
              <h3>Tempel, tulis, urungkan.</h3>
              <p>
                {kapital(terbilang(STICKERS.length))} stiker gambar tangan, teks tiga gaya huruf, pelat tanggal &amp;
                logo, rotasi dua jari, dan riwayat urungkan.
              </p>
              <span className="bento-inline">
                <Undo2 aria-hidden="true" /> Urungkan &amp; ulangi kapan saja
              </span>
            </div>
            <ul className="sticker-row bento-visual" aria-hidden="true">
              {stickers.map((s, i) => (
                <li key={s.id} className={`sticker-chip sticker-rot-${i}`}>
                  <img src={`${BASE}stickers/${s.id}.svg`} alt="" loading="lazy" />
                </li>
              ))}
            </ul>
          </motion.article>
        </motion.div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Bilik lain: LDR, bareng virtual, foto blur                          */
/* ------------------------------------------------------------------ */
function BilikSection() {
  return (
    <section id="bilik" className="section bilik-section" aria-labelledby="bilik-title">
      <div className="wrap">
        <Reveal className="section-head">
          <h2 id="bilik-title" className="section-title">
            Bilik lain di dalam <em>Posea.</em>
          </h2>
          <p className="section-lead">
            Di luar studio biasa, ada tiga cara bermain lagi: bilik live berdua jarak jauh, undangan foto bareng lewat
            tautan, dan kamar blur yang ikut menari mengikuti gerak tanganmu.
          </p>
        </Reveal>

        <motion.div
          className="bilik-grid"
          variants={staggerParent(0.1)}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT}
        >
          <motion.article
            className="bilik-ldr dark-surface on-dark"
            variants={fadeUp}
            whileHover={{ y: -4 }}
            transition={springSoft}
          >
            <div className="bilik-ldr-copy">
              <h3>Bilik Foto LDR</h3>
              <p>
                Pilih frame lebih dulu, lalu buat bilik video berdua untuk kamu dan temanmu yang berjauhan. Ngobrol,
                minta pose, lalu jepret bersamaan sesuai jumlah slot frame dan bawa pulang hasil yang sama.
              </p>
              <ul className="bilik-points">
                <li>
                  <Video aria-hidden="true" /> Video &amp; suara peer-to-peer
                </li>
                <li>
                  <MessagesSquare aria-hidden="true" /> Obrolan teks dan ide pose
                </li>
                <li>
                  <Mic aria-hidden="true" /> Hitung mundur serentak, hasil mengikuti frame pilihanmu
                </li>
                <li>
                  <Volume2 aria-hidden="true" /> Mikrofon, kamera, cermin, dan suara bisa diatur
                </li>
              </ul>
              <div className="bilik-actions">
                <Link to="/ldr" className="btn btn-on-dark btn-lg">
                  Buka bilik LDR <ArrowRight aria-hidden="true" />
                </Link>
              </div>
              <p className="bilik-note">
                Butuh internet untuk menyambungkan dua perangkat. Video dan foto berjalan langsung antarkalian, bukan
                lewat server Posea.
              </p>
            </div>

            <div className="bilik-ldr-art" aria-hidden="true">
              <div className="ldr-mock">
                <div className="ldr-mock-tile">
                  <img src={`${BASE}demo/portrait-6.jpg`} alt="" loading="lazy" decoding="async" />
                  <span className="ldr-mock-name">Kamu</span>
                </div>
                <div className="ldr-mock-tile">
                  <img src={`${BASE}demo/portrait-2.jpg`} alt="" loading="lazy" decoding="async" />
                  <span className="ldr-mock-name">Raka</span>
                  <span className="ldr-mock-live mono">LIVE</span>
                </div>
              </div>
              <div className="ldr-mock-chat">
                <span className="ldr-mock-pose">
                  <Mic aria-hidden="true" /> Pose dari Raka
                </span>
                <p>Tangan di pipi, senyum paling manis.</p>
              </div>
              <div className="ldr-mock-strip" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
              </div>
            </div>
          </motion.article>

          <motion.article
            className="bilik-bareng clay"
            variants={fadeUp}
            whileHover={{ y: -4 }}
            transition={springSoft}
          >
            <div className="bilik-copy">
              <h3>Foto Bareng Virtual</h3>
              <p>
                Pilih frame dulu, lalu buat undangan berisi fotomu dan pesan singkat. Temanmu memotret di perangkatnya
                dan kalian langsung punya satu kartu foto bareng dalam frame yang sama.
              </p>
              <p className="bilik-note">
                <LinkIcon aria-hidden="true" /> Tanpa server: pilihan frame, foto terkompresi, dan pesan ikut di dalam
                tautan, lalu bisa dibalas dengan tautan hasil.
              </p>
              <div className="bilik-actions">
                <Link to="/bareng" className="btn btn-primary btn-lg">
                  <HeartHandshake aria-hidden="true" /> Buat undangan bareng
                </Link>
              </div>
            </div>
            <div className="bareng-mock" aria-hidden="true">
              <div className="bareng-mock-card bareng-mock-a">
                <img src={`${BASE}demo/portrait-4.jpg`} alt="" loading="lazy" decoding="async" />
                <span>Rani</span>
              </div>
              <div className="bareng-mock-link">
                <LinkIcon aria-hidden="true" />
                <span className="mono">#/bareng?u=…</span>
              </div>
              <div className="bareng-mock-card bareng-mock-b">
                <img src={`${BASE}demo/portrait-5.jpg`} alt="" loading="lazy" decoding="async" />
                <span>Dimas</span>
              </div>
            </div>
          </motion.article>

          <motion.article
            className="bilik-blur clay tint-rose"
            variants={fadeUp}
            whileHover={{ y: -4 }}
            transition={springSoft}
          >
            <div className="bilik-copy">
              <h3>Foto Kita Blur</h3>
              <p>
                Angkat dua jari di depan kamera dan gambar langsung melembut. Turunkan tangan, tajam lagi. Musik lo-fi
                orisinal Posea ikut menemani, lalu hasilnya dicetak jadi halaman koran kecil.
              </p>
              <ul className="bilik-inline-points">
                <li>
                  <ScanFace aria-hidden="true" /> Gestur dua jari
                </li>
                <li>
                  <Blend aria-hidden="true" /> Tahan untuk blur
                </li>
                <li>
                  <Plus aria-hidden="true" /> Foto atau video 5 detik
                </li>
              </ul>
              <div className="bilik-actions">
                <Link to="/blur" className="btn btn-primary btn-lg">
                  Mainkan foto blur <ArrowRight aria-hidden="true" />
                </Link>
              </div>
              <p className="bilik-note">
                Deteksi gestur memuat model sekali saat internet tersedia; tombol “Tahan = blur” tetap bisa dipakai
                kapan saja.
              </p>
            </div>
            <div className="blur-mock" aria-hidden="true">
              <div className="blur-mock-pair">
                <figure className="blur-mock-half is-sharp">
                  <img src={`${BASE}demo/portrait-3.jpg`} alt="" loading="lazy" decoding="async" />
                  <figcaption className="mono">Tajam</figcaption>
                </figure>
                <figure className="blur-mock-half is-blurred">
                  <img src={`${BASE}demo/portrait-3.jpg`} alt="" loading="lazy" decoding="async" />
                  <figcaption className="mono">Blur</figcaption>
                </figure>
              </div>
              <span className="blur-mock-pill">Tahan = blur</span>
            </div>
          </motion.article>
        </motion.div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* FAQ                                                                 */
/* ------------------------------------------------------------------ */
const FAQ_ITEMS: { q: string; a: string }[] = [
  {
    q: 'Apakah fotoku diunggah ke server?',
    a: 'Tidak. Posea tidak punya server foto. Kamera, bingkai, editor, dan berkas ekspor digambar di perambanmu, sedangkan riwayat tersimpan di penyimpanan lokal perangkat dan bisa kamu hapus kapan saja.',
  },
  {
    q: 'Apakah Posea bisa dipakai tanpa internet?',
    a: 'Bisa, setelah halaman dibuka sekali. Aplikasi, font, dan frame tersimpan untuk mode luring lewat service worker. Beberapa fitur memang memerlukan internet: Bilik Foto LDR, pemuatan model efek wajah atau gestur dua jari, dan pemasangan sebagai aplikasi.',
  },
  {
    q: 'Bagaimana Bilik Foto LDR bekerja?',
    a: 'Pembuat bilik memilih frame lebih dulu — jumlah pose mengikuti slot frame itu, bisa tiga, empat, atau enam — lalu membuka kamar dan membagikan kode enam huruf atau tautan. Dua perangkat terhubung langsung lewat WebRTC dengan bantuan server sinyal PeerJS; video, obrolan, dan foto tidak melewati server Posea. Karena butuh koneksi, bila offline Bilik LDR menampilkan pemberitahuan dan fitur lain tetap jalan.',
  },
  {
    q: 'Apa itu Foto Bareng Virtual?',
    a: 'Kamu memilih frame, mengunggah fotomu, menulis nama dan pesan, lalu Posea membuat tautan undangan berisi foto terkompresi dan frame pilihanmu. Temanmu membuka tautan itu, memilih fotonya, dan langsung mendapat kartu foto bareng dalam frame yang sama untuk diunduh. Ia juga bisa mengirim tautan balasan agar kamu mendapat hasil yang sama.',
  },
  {
    q: 'Bagaimana cara bermain Foto Kita Blur?',
    a: 'Nyalakan kamera, lalu angkat dua jari (gestur peace) di depan kamera untuk membuat gambar melembut; turunkan tangan untuk menajamkannya lagi. Kamu juga bisa menekan dan menahan tombol “Tahan = blur”. Ambil dua jepretan untuk mendapat halaman koran kecil, atau rekam klip lima detik. Musik lo-fi yang menemani adalah loop orisinal Posea yang dibuat langsung di perangkatmu.',
  },
  {
    q: 'Bisakah memakai frame PNG sendiri?',
    a: 'Bisa. Di Studio, unggah PNG frame dengan lubang transparan. Posea mendeteksi lubangnya secara otomatis dan menyesuaikan jumlah pose dengan lubang yang ditemukan.',
  },
  {
    q: 'Apakah hasilnya siap dicetak?',
    a: 'Siap. Lembar 4×6 berukuran tepat 1200×1800 piksel berisi dua salinan dengan garis potong di tengah, cocok dicetak pada kertas foto 10×15 cm tanpa skala tambahan. Unduhan utama WebP HD berukuran 1800 piksel (1500 piksel untuk strip tinggi) yang tajam sekaligus ringan, dan video MP4 30 fps dibuat langsung di peramban.',
  },
];

function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  return (
    <section id="faq" className="section faq-section" aria-labelledby="faq-title">
      <div className="wrap faq-grid">
        <Reveal className="faq-intro">
          <h2 id="faq-title" className="section-title">
            Pertanyaan yang <em>sering mampir.</em>
          </h2>
          <p className="section-lead">
            Belum ketemu jawabannya? Kirim masukan lewat halaman khusus; pesanmu tersimpan di perangkat ini dan bisa
            kamu salin untuk dikirim ke {BRAND.contactEmail}.
          </p>
          <Link to="/masukan" className="link-quiet">
            Kirim masukan <ArrowRight aria-hidden="true" />
          </Link>
        </Reveal>
        <motion.div
          className="faq-list"
          variants={staggerParent(0.055)}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT}
        >
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <motion.div key={item.q} className="faq-item" variants={fadeUpSmall}>
                <button
                  type="button"
                  className="faq-item-btn"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                >
                  <span>{item.q}</span>
                  <motion.span
                    className="faq-chevron-wrap"
                    aria-hidden="true"
                    animate={{ rotate: isOpen ? 180 : 0 }}
                    transition={springSnappy}
                  >
                    <ChevronDown className="faq-chevron" />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      className="faq-item-body"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.26, ease: EASE_OUT }}
                    >
                      <p>{item.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Aplikasi                                                            */
/* ------------------------------------------------------------------ */
const INSTALL_STEPS: Record<'android' | 'ios' | 'desktop', string[]> = {
  android: [
    'Buka Posea di Chrome untuk Android.',
    'Ketuk “Pasang aplikasi” di bawah, atau menu ⋮ lalu “Tambahkan ke layar utama”.',
    'Konfirmasi. Ikon Posea muncul di layar utama dan bisa dibuka tanpa sinyal.',
  ],
  ios: [
    'Buka Posea di Safari.',
    'Ketuk tombol Bagikan, lalu pilih “Tambahkan ke Layar Utama”.',
    'Ketuk “Tambah”. Posea tampil seperti aplikasi biasa di layar utama.',
  ],
  desktop: [
    'Buka Posea di Chrome atau Edge.',
    'Klik ikon pasang di bilah alamat, atau menu ⋮ lalu “Pasang Posea”.',
    'Setujui. Posea terbuka di jendela sendiri dan tetap bekerja saat offline.',
  ],
};

function AppsSection() {
  const [platform, setPlatform] = useState<'android' | 'ios' | 'desktop'>(() => detectPlatform());
  const [standalone, setStandalone] = useState(false);
  const [installMsg, setInstallMsg] = useState<string | null>(null);
  const canInstall = useCanInstall();
  const phoneOpts = useMemo(
    () => DEMO_FRAME_FOR('ineco-y2k', 'sage', { demoOffset: 4, filterId: 'film' }),
    [],
  );

  useEffect(() => {
    setStandalone(isStandalone());
  }, []);

  const install = async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') setInstallMsg('Posea sedang dipasang di perangkatmu.');
    else if (outcome === 'dismissed') setInstallMsg('Pemasangan dibatalkan. Kamu bisa memasangnya kapan saja lewat menu peramban.');
    else setInstallMsg('Peramban ini belum menawarkan pemasangan langsung. Ikuti langkah di samping.');
  };

  return (
    <section id="aplikasi" className="section apps-section" aria-labelledby="apps-title">
      <div className="wrap apps-grid">
        <Reveal className="apps-copy">
          <h2 id="apps-title" className="section-title">
            Pasang sekali, <em>buka kapan saja.</em>
          </h2>
          <p className="section-lead">
            Posea adalah aplikasi web progresif: bisa dipasang ke layar utama, menyimpan font dan frame untuk mode
            luring, dan tetap tanpa unggahan.
          </p>

          <div className="segmented apps-tabs" role="group" aria-label="Pilih perangkat untuk petunjuk pemasangan">
            <motion.button
              type="button"
              aria-pressed={platform === 'android'}
              onClick={() => setPlatform('android')}
              whileTap={{ scale: 0.96 }}
              transition={springSnappy}
            >
              {platform === 'android' && (
                <motion.span
                  layoutId="apps-platform-pill"
                  className="lg-seg-thumb"
                  transition={springSnappy}
                  aria-hidden="true"
                />
              )}
              <Smartphone aria-hidden="true" /> Android
            </motion.button>
            <motion.button
              type="button"
              aria-pressed={platform === 'ios'}
              onClick={() => setPlatform('ios')}
              whileTap={{ scale: 0.96 }}
              transition={springSnappy}
            >
              {platform === 'ios' && (
                <motion.span
                  layoutId="apps-platform-pill"
                  className="lg-seg-thumb"
                  transition={springSnappy}
                  aria-hidden="true"
                />
              )}
              <Tablet aria-hidden="true" /> iPhone &amp; iPad
            </motion.button>
            <motion.button
              type="button"
              aria-pressed={platform === 'desktop'}
              onClick={() => setPlatform('desktop')}
              whileTap={{ scale: 0.96 }}
              transition={springSnappy}
            >
              {platform === 'desktop' && (
                <motion.span
                  layoutId="apps-platform-pill"
                  className="lg-seg-thumb"
                  transition={springSnappy}
                  aria-hidden="true"
                />
              )}
              <Monitor aria-hidden="true" /> Komputer
            </motion.button>
          </div>

          <motion.ol
            key={platform}
            className="install-steps"
            variants={staggerParent(0.08)}
            initial="hidden"
            animate="show"
          >
            {INSTALL_STEPS[platform].map((step, i) => (
              <motion.li key={step} variants={fadeUpSmall}>
                <span className="install-num" aria-hidden="true">
                  {i + 1}
                </span>
                <span>{step}</span>
              </motion.li>
            ))}
          </motion.ol>

          <div className="apps-actions">
            {standalone ? (
              <span className="status-note is-ok">
                <Check aria-hidden="true" /> Posea sudah berjalan sebagai aplikasi terpasang.
              </span>
            ) : canInstall ? (
              <button type="button" className="btn btn-primary" onClick={install}>
                <Download aria-hidden="true" /> Pasang aplikasi
              </button>
            ) : (
              <span className="status-note">
                <ShieldCheck aria-hidden="true" />
                Tombol pasang muncul di Chrome atau Edge. Di iPhone, gunakan menu Bagikan di Safari.
              </span>
            )}
            <Link to="/apps" className="link-quiet">
              Buka halaman aplikasi &amp; riwayat <ArrowRight aria-hidden="true" />
            </Link>
            <Link to="/poster" className="link-quiet">
              Lihat &amp; unduh poster resmi <ArrowRight aria-hidden="true" />
            </Link>
          </div>
          {installMsg && (
            <p className="status-note" role="status">
              {installMsg}
            </p>
          )}
        </Reveal>

        <motion.div
          className="apps-art"
          aria-hidden="true"
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.62, ease: EASE_OUT, delay: 0.08 }}
        >
          <div className="phone">
            <div className="phone-screen">
              <div className="phone-top">
                <span className="phone-brand">Posea</span>
                <span className="phone-menu" />
              </div>
              <div className="phone-canvas">
                <CompositionCanvas options={phoneOpts} width={340} label="Pratinjau tiket di ponsel" />
              </div>
              <div className="phone-bottom">
                <span className="phone-pill">Mulai foto</span>
                <span className="phone-pill phone-pill-ghost">Galeri</span>
              </div>
            </div>
          </div>
          <div className="apps-art-note clay-sm">
            <WifiOff aria-hidden="true" />
            <span>
              <strong>Sekali dimuat,</strong> tersedia offline
            </span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Closing CTA + Footer                                                */
/* ------------------------------------------------------------------ */
function ClosingCta() {
  const a = useMemo(() => DEMO_FRAME_FOR('good-vibes-denim', 'sage', { demoOffset: 1 }), []);
  const b = useMemo(() => DEMO_FRAME_FOR('y2k-rhinestone', 'putih', { demoOffset: 5, filterId: 'lembut' }), []);
  return (
    <section className="section cta-section" aria-labelledby="cta-title">
      <div className="wrap">
        <motion.div
          className="cta-band dark-surface on-dark"
          variants={scaleIn}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT}
        >
          <div className="cta-copy">
            <h2 id="cta-title" className="cta-title">
              Siap punya <em>lembar sendiri?</em>
            </h2>
            <p>
              Pilih bingkai, jepret tiga atau empat pose, lalu bawa pulang berkasnya. Tidak perlu daftar, tidak perlu
              menunggu cetak.
            </p>
            <div className="cta-actions">
              <Link to="/setup" className="btn btn-on-dark btn-lg">
                <Camera aria-hidden="true" /> Mulai foto
              </Link>
              <Link to="/shoot?mode=galeri" className="btn btn-ghost-light btn-lg">
                Pakai foto galeri
              </Link>
              <Link to="/poster" className="btn btn-ghost-light btn-lg">
                Lihat poster resmi
              </Link>
            </div>
          </div>
          <div className="cta-art" aria-hidden="true">
            <div className="cta-art-a">
              <CompositionCanvas options={a} width={300} label="Contoh photostrip sage" />
            </div>
            <div className="cta-art-b">
              <CompositionCanvas options={b} width={300} label="Contoh polaroid" />
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

function SiteFooter() {
  const location = useLocation();
  const navigate = useNavigate();
  const onHome = location.pathname === '/';
  const goSection = (id: string) => {
    if (onHome) scrollToSection(id);
    else navigate('/', { state: { scrollTo: id } });
  };
  return (
    <footer className="site-footer">
      <div className="wrap footer-top">
        <div className="footer-brand">
          <Logo />
          <p>Photobooth online yang bekerja di perangkatmu. Frame editorial, hasil siap cetak, tanpa unggahan.</p>
        </div>
        <nav className="footer-cols" aria-label="Tautan footer">
          <div>
            <h3 className="footer-heading">Jelajahi</h3>
            <ul>
              {NAV_SECTIONS.map((s) => (
                <li key={s.id}>
                  <button type="button" className="footer-link" onClick={() => goSection(s.id)}>
                    {s.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="footer-heading">Mulai</h3>
            <ul>
              <li>
                <Link className="footer-link" to="/setup">
                  Buka studio
                </Link>
              </li>
              <li>
                <Link className="footer-link" to="/shoot?mode=galeri">
                  Pakai foto galeri
                </Link>
              </li>
              <li>
                <Link className="footer-link" to="/apps">
                  Aplikasi &amp; riwayat
                </Link>
              </li>
              <li>
                <Link className="footer-link" to="/poster">
                  Poster promosi
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="footer-heading">Info</h3>
            <ul>
              <li>
                <Link className="footer-link" to="/masukan">
                  Kirim masukan
                </Link>
              </li>
              <li>
                <Link className="footer-link" to="/privasi">
                  Privasi
                </Link>
              </li>
              <li>
                <Link className="footer-link" to="/syarat">
                  Syarat pemakaian
                </Link>
              </li>
            </ul>
          </div>
        </nav>
      </div>
      <div className="wrap footer-bottom">
        <p>
          © {new Date().getFullYear()} {BRAND.name}. Dibuat untuk dijalankan di perangkatmu.
        </p>
        <p className="footer-credit footer-creator">
          Dibuat oleh <strong>{BRAND.creator}</strong> ·{' '}
          <a href={BRAND.creatorInstagramUrl} target="_blank" rel="noopener noreferrer">
            Instagram @{BRAND.creatorInstagram}
          </a>
        </p>
        <p className="footer-credit">
          {BRAND.demoCredit} · Ikon: Lucide · Huruf: Fraunces, Plus Jakarta Sans, IBM Plex Mono
        </p>
      </div>
    </footer>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function Landing() {
  usePageTitle();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const state = location.state as { scrollTo?: string } | null;
    if (state?.scrollTo) {
      const id = state.scrollTo;
      const t = window.setTimeout(() => scrollToSection(id), 80);
      navigate(location.pathname, { replace: true, state: null });
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [location.state, location.pathname, navigate]);

  return (
    <>
      <SiteHeader />
      <main id="konten" tabIndex={-1}>
        <Hero />
        <StepsSection />
        <GallerySection />
        <BilikSection />
        <FeatureBento />
        <AppsSection />
        <FaqSection />
        <ClosingCta />
      </main>
      <SiteFooter />
    </>
  );
}
