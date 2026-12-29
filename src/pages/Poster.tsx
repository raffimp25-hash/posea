import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import QRCode from 'qrcode';
import { Camera, Check, Copy, Download, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { usePageTitle } from '../components/Logo';
import { BRAND } from '../config/brand';

type PosterTheme = 'porcelain' | 'obsidian';

const PUBLIC_TRY_URL = 'https://ais-pre-5audu6rniujsf5bwuvv2z7-1051656987069.asia-east1.run.app';
const DISPLAY_HOST = 'posea.app · Buka langsung di peramban';
const SHEET_W = 900;
const SHEET_H = 1200;

interface PosterSheetProps {
  theme: PosterTheme;
  qrUrl: string;
}

export function PosterSheet({ theme, qrUrl }: PosterSheetProps) {
  const base = import.meta.env.BASE_URL;
  return (
    <article
      className={`poster-sheet poster-sheet--${theme}`}
      aria-label={`Poster promosi ${BRAND.name} edisi ${theme === 'porcelain' ? 'Porcelain Terang' : 'Obsidian Malam'}`}
    >
      <div className="poster-sheen" aria-hidden="true" />
      <div className="poster-grain" aria-hidden="true" />

      <header className="poster-head">
        <div className="poster-brand">
          <img
            src={`${base}logo-posea.png`}
            width={48}
            height={48}
            alt="Logo Posea"
            className="poster-logo"
          />
          <div>
            <div className="poster-wordmark">{BRAND.name}</div>
            <div className="poster-subbrand">Studio Photobooth Daring</div>
          </div>
        </div>

        <div className="poster-meta-right">
          <div className="poster-kicker">EDISI PUBLIK · GRATIS</div>
          <div className="poster-meta-line">Tanpa akun · Tanpa watermark</div>
        </div>
      </header>

      <section className="poster-hero-copy">
        <h2 className="poster-headline">
          Abadikan momen,
          <br />
          <em>cetak langsung seketika.</em>
        </h2>
        <p className="poster-lead">
          Pilih dari 32 bingkai photostrip asli berlubang transparan, jepret pose berurutan di kamera, rekam Foto
          Live sebelum jepret, lalu simpan WebP HD, lembar 4×6, atau video MP4.
        </p>
      </section>

      <section className="poster-stage-shots" aria-label="Cuplikan resmi aplikasi Posea">
        <figure className="poster-win poster-win--primary">
          <div className="poster-win-bar" aria-hidden="true">
            <span className="poster-win-dots">
              <i />
              <i />
              <i />
            </span>
            <span className="poster-win-title">Posea · Beranda &amp; Koleksi Strip</span>
          </div>
          <img
            src={`${base}assets/poster-shots/hero.png`}
            alt="Tampilan resmi halaman utama Posea dengan tiga photostrip yang menyatu di pangkal bawah"
            className="poster-shot-img"
          />
        </figure>

        <figure className="poster-win poster-win--secondary">
          <div className="poster-win-bar" aria-hidden="true">
            <span className="poster-win-dots">
              <i />
              <i />
              <i />
            </span>
            <span className="poster-win-title">Studio Bingkai · 32 Frame Asli</span>
          </div>
          <img
            src={`${base}assets/poster-shots/setup.png`}
            alt="Tampilan resmi Studio Bingkai Posea untuk memilih bingkai, tata letak, dan filter"
            className="poster-shot-img"
          />
        </figure>
      </section>

      <section className="poster-specs" aria-label="Fitur utama">
        <div className="poster-spec">
          <div className="poster-spec-num">01 · Bingkai Asli</div>
          <p>32 frame Korea, Y2K, Cute &amp; Aesthetic dalam format Strip 3, Strip 4, Kotak 2×2, dan Kotak 6.</p>
        </div>
        <div className="poster-spec">
          <div className="poster-spec-num">02 · Foto Live &amp; Filter</div>
          <p>Rekam gerak singkat sebelum diam jadi video MP4 mulus, lengkap dengan 14 filter &amp; stiker hias.</p>
        </div>
        <div className="poster-spec">
          <div className="poster-spec-num">03 · Privat di Perangkat</div>
          <p>Semua diproses langsung di peramban. Tanpa antre, tanpa unggah server, dan siap cetak 4×6.</p>
        </div>
      </section>

      <footer className="poster-cta-band">
        <div className="poster-cta-copy">
          <div className="poster-cta-kicker">COBA GRATIS SEKARANG</div>
          <h3 className="poster-cta-title">Buka bilik foto langsung dari HP atau laptop.</h3>
          <div className="poster-cta-url">{DISPLAY_HOST}</div>
        </div>
        <div className="poster-qr-box">
          {qrUrl ? (
            <img src={qrUrl} width={96} height={96} alt="Kode QR untuk membuka Posea" className="poster-qr-img" />
          ) : (
            <div className="poster-qr-placeholder" aria-hidden="true" />
          )}
          <span className="poster-qr-caption">Pindai QR</span>
        </div>
      </footer>
    </article>
  );
}

export default function Poster() {
  usePageTitle('Poster Promosi');
  const [searchParams] = useSearchParams();
  const sheetOnly = searchParams.get('sheet') === '1';
  const paramTheme: PosterTheme = searchParams.get('theme') === 'obsidian' ? 'obsidian' : 'porcelain';

  const [theme, setTheme] = useState<PosterTheme>(paramTheme);
  const [qrUrl, setQrUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    setTheme(paramTheme);
  }, [paramTheme]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(PUBLIC_TRY_URL, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#181C21',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (sheetOnly) {
      document.body.classList.add('poster-capture-mode');
      return () => document.body.classList.remove('poster-capture-mode');
    }
    return undefined;
  }, [sheetOnly]);

  useEffect(() => {
    if (sheetOnly) return undefined;
    const node = frameRef.current;
    if (!node) return undefined;
    const update = () => {
      const w = node.clientWidth;
      if (w > 0) setScale(w / SHEET_W);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(node);
    return () => ro.disconnect();
  }, [sheetOnly]);

  if (sheetOnly) {
    return (
      <div className="poster-capture-root">
        <PosterSheet theme={theme} qrUrl={qrUrl} />
      </div>
    );
  }

  const downloadFile =
    theme === 'porcelain'
      ? `${import.meta.env.BASE_URL}assets/poster-posea.png`
      : `${import.meta.env.BASE_URL}assets/poster-posea-obsidian.png`;
  const downloadName = theme === 'porcelain' ? 'poster-posea.png' : 'poster-posea-obsidian.png';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(PUBLIC_TRY_URL);
      setCopied(true);
      toast.success('Tautan Posea tersalin ke papan klip.');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      toast.error('Tidak bisa menyalin tautan secara otomatis.');
    }
  };

  return (
    <section className="poster-page" aria-labelledby="poster-page-title">
      <div className="poster-page-head">
        <div>
          <h1 id="poster-page-title" className="poster-page-title">
            Poster <em>resmi Posea.</em>
          </h1>
          <p className="poster-page-lead">
            Dibuat memakai tangkapan layar asli aplikasi dan logo resmi Posea. Siap dibagikan ke media sosial atau
            dicetak ukuran A4.
          </p>
        </div>

        <div className="poster-toolbar">
          <div className="segmented" role="group" aria-label="Pilih warna kertas poster">
            <button
              type="button"
              aria-pressed={theme === 'porcelain'}
              onClick={() => setTheme('porcelain')}
            >
              {theme === 'porcelain' && (
                <motion.span
                  layoutId="poster-theme-thumb"
                  className="lg-seg-thumb"
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  aria-hidden="true"
                />
              )}
              Porcelain Terang
            </button>
            <button
              type="button"
              aria-pressed={theme === 'obsidian'}
              onClick={() => setTheme('obsidian')}
            >
              {theme === 'obsidian' && (
                <motion.span
                  layoutId="poster-theme-thumb"
                  className="lg-seg-thumb"
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  aria-hidden="true"
                />
              )}
              Obsidian Malam
            </button>
          </div>

          <div className="poster-actions">
            <a href={downloadFile} download={downloadName} className="btn btn-primary btn-md">
              <Download aria-hidden="true" /> Unduh PNG (HD)
            </a>
            <button type="button" className="btn btn-secondary btn-md" onClick={() => window.print()}>
              <Printer aria-hidden="true" /> Cetak A4
            </button>
            <button type="button" className="btn btn-ghost btn-md" onClick={handleCopy}>
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              {copied ? 'Tersalin' : 'Salin tautan'}
            </button>
            <Link to="/setup" className="btn btn-secondary btn-md">
              <Camera aria-hidden="true" /> Coba sekarang
            </Link>
          </div>
        </div>
      </div>

      <div className="poster-preview-wrap">
        <div
          ref={frameRef}
          className="poster-scale-frame"
          style={{ height: `${Math.round(SHEET_H * scale)}px` }}
        >
          <div
            className="poster-scale-inner"
            style={{
              width: `${SHEET_W}px`,
              height: `${SHEET_H}px`,
              transform: `scale(${scale})`,
            }}
          >
            <PosterSheet theme={theme} qrUrl={qrUrl} />
          </div>
        </div>
      </div>
    </section>
  );
}
