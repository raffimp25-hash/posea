import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Check,
  CircleDot,
  Download,
  Film,
  ImagePlus,
  Info,
  Lock,
  Printer,
  RefreshCw,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { FlowEmpty } from '../components/FlowEmpty';
import { LiquidGlassLensOverlay } from '../components/LiquidGlassWebGL';
import { usePageTitle } from '../components/Logo';
import { EASE_OUT, springSnappy } from '../components/Motion';
import { celebrate } from '../lib/celebrate';
import {
  EXPORT_IMAGE_MIME,
  EXPORT_IMAGE_QUALITY,
  SHEET_HEIGHT,
  SHEET_WIDTH,
  buildMp4,
  buildSheetBlob,
  canShareFiles,
  canvasToBlob,
  exportWidthFor,
  makeHistoryThumb,
  renderFinal,
  renderLivePreviewFrames,
  requestSaveTarget,
  safeFilename,
  saveWithTarget,
  shareFile,
  type ExportBase,
  type LivePreviewFrame,
  type VideoStyle,
} from '../features/export/exporters';
import { DEFAULT_FRAME_ID, FRAMES, FRAME_MAP } from '../features/frames/frames';
import { saveHistory } from '../features/history/db';
import { resolveFrameId, resolveLayout, useSession } from '../store/session';

const SLIDESHOW_VIDEO_NOTE = 'Video MP4 memuat seluruh pose bergantian dengan transisi lembut. Stiker dan teks tidak disertakan di video.';
const LIVE_CAMERA_VIDEO_NOTE = 'Rekaman gerak kamera sebelum jepret diputar dulu lalu berhenti tajam di pose akhir (stiker & teks ikut tampil).';
const LIVE_MOTION_VIDEO_NOTE = 'Efek gerak Foto Live diputar lembut sebelum berhenti tajam di pose akhir (stiker & teks ikut tampil).';
/** Avoids duplicate history rows when the same result is rendered again (also tames StrictMode). */
let lastSavedSignature = '';

function hashString(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function tanggalBerkas(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

export default function Result() {
  usePageTitle('Hasil');
  const navigate = useNavigate();

  const layoutChoice = useSession((s) => s.layoutId);
  const frameId = useSession((s) => s.frameId);
  const paletteId = useSession((s) => s.paletteId);
  const title = useSession((s) => s.title);
  const filterId = useSession((s) => s.filterId);
  const songTitle = useSession((s) => s.songTitle);
  const songArtist = useSession((s) => s.songArtist);
  const songCover = useSession((s) => s.songCover);
  const customFrame = useSession((s) => s.customFrame);
  const photos = useSession((s) => s.photos);
  const liveClips = useSession((s) => s.liveClips);
  const layers = useSession((s) => s.layers);
  const resultName = useSession((s) => s.resultName);
  const setResultName = useSession((s) => s.setResultName);
  const clearPhotos = useSession((s) => s.clearPhotos);

  const layout = useMemo(
    () => resolveLayout({ layoutId: layoutChoice, frameId, customFrame }),
    [layoutChoice, frameId, customFrame],
  );
  const resolvedFrame = resolveFrameId({ layoutId: layoutChoice, frameId });
  const frame = FRAME_MAP[frameId] ?? FRAME_MAP[DEFAULT_FRAME_ID] ?? FRAMES[0];
  const frameName = layout.id === 'custom' ? customFrame?.name ?? 'Frame sendiri' : frame.name;
  const poses = layout.poses;
  const slotPhotos = useMemo(
    () => Array.from({ length: poses }, (_, i) => photos[i] ?? ''),
    [photos, poses],
  );
  const slotLiveClips = useMemo(
    () => Array.from({ length: poses }, (_, i) => liveClips[i] ?? []),
    [liveClips, poses],
  );
  const hasCameraLive = useMemo(
    () => slotLiveClips.some((clip) => clip.length > 0),
    [slotLiveClips],
  );
  const readyCount = slotPhotos.filter(Boolean).length;
  const canRender = photos.length > 0 && readyCount === poses && slotPhotos.length === poses;

  const defaultName = useMemo(() => `posea-${layout.id === 'custom' ? 'frame-sendiri' : frame.id}-${tanggalBerkas(new Date())}`, [frame.id, layout.id]);
  const fileName = useMemo(() => safeFilename(resultName.trim() || defaultName, 'posea'), [defaultName, resultName]);
  const exportW = useMemo(() => exportWidthFor(layout), [layout]);
  const exportH = useMemo(() => Math.round((exportW * layout.height) / layout.width), [exportW, layout]);

  const base = useMemo<ExportBase>(
    () => ({
      layout,
      frameId: resolvedFrame,
      paletteId,
      title,
      filterId,
      song: { title: songTitle, artist: songArtist },
      songCover,
      photos: slotPhotos,
      liveClips: slotLiveClips,
      layers,
      customFrame: layout.id === 'custom' ? customFrame : null,
    }),
    [
      customFrame,
      filterId,
      layout,
      layers,
      paletteId,
      resolvedFrame,
      slotLiveClips,
      slotPhotos,
      songArtist,
      songCover,
      songTitle,
      title,
    ],
  );

  const [finalCanvas, setFinalCanvas] = useState<HTMLCanvasElement | null>(null);
  const [rendering, setRendering] = useState(true);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);
  const [shareSupported, setShareSupported] = useState(false);
  const [busy, setBusy] = useState<'png' | 'sheet' | 'video' | null>(null);
  const [status, setStatus] = useState<{ tone: 'ok' | 'error' | 'info'; text: string } | null>(null);
  const [videoStyle, setVideoStyle] = useState<VideoStyle>('live');
  const [videoInfo, setVideoInfo] = useState<{
    url: string;
    blob: Blob;
    width: number;
    height: number;
    frames: number;
    durationMs: number;
    holdMs: number;
    style: VideoStyle;
    usedCameraLive: boolean;
  } | null>(null);
  const [videoProgress, setVideoProgress] = useState<{ done: number; total: number } | null>(null);
  const [historyNote, setHistoryNote] = useState<string | null>(null);

  const [stageMode, setStageMode] = useState<'still' | 'live'>(() => (hasCameraLive ? 'live' : 'still'));
  const [liveFrames, setLiveFrames] = useState<LivePreviewFrame[] | null>(null);
  const [liveLoading, setLiveLoading] = useState(false);

  const hostRef = useRef<HTMLDivElement>(null);
  const liveCanvasRef = useRef<HTMLCanvasElement>(null);
  const videoAbortRef = useRef<AbortController | null>(null);
  const videoUrlRef = useRef<string | null>(null);
  const videoPreviewRef = useRef<HTMLVideoElement>(null);

  // Render the full-resolution artwork once per input change.
  useEffect(() => {
    if (!canRender) return;
    let cancelled = false;
    setRendering(true);
    setRenderError(null);
    setFinalCanvas(null);
    setPngBlob(null);
    setShareSupported(false);
    setHistoryNote(null);
    setVideoInfo(null);
    if (videoUrlRef.current) {
      URL.revokeObjectURL(videoUrlRef.current);
      videoUrlRef.current = null;
    }

    (async () => {
      try {
        const canvas = await renderFinal(base);
        if (cancelled) return;
        setFinalCanvas(canvas);
        setRendering(false);

        let blob: Blob | null = null;
        try {
          blob = await canvasToBlob(canvas, EXPORT_IMAGE_MIME, EXPORT_IMAGE_QUALITY);
        } catch {
          blob = null;
        }
        if (cancelled) return;
        if (blob) {
          setPngBlob(blob);
          try {
            setShareSupported(canShareFiles(new File([blob], 'posea.webp', { type: EXPORT_IMAGE_MIME })));
          } catch {
            setShareSupported(false);
          }
        }

        // Save one small preview into on-device history; identical consecutive renders are skipped.
        try {
          const thumb = await makeHistoryThumb(canvas, 640);
          if (cancelled) return;
          const signature = `${hashString(thumb.dataUrl)}|${hashString(JSON.stringify(base.layers))}|${base.title}|${base.frameId}|${base.paletteId}|${base.filterId}`;
          if (signature !== lastSavedSignature) {
            const state = useSession.getState();
            const savedName = (state.resultName.trim() || defaultName).slice(0, 60);
            await saveHistory({
              id: `h-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
              name: savedName,
              createdAt: Date.now(),
              frameName,
              layoutName: layout.name,
              dataUrl: thumb.dataUrl,
              width: thumb.width,
              height: thumb.height,
              poses,
            });
            lastSavedSignature = signature;
            if (!cancelled) setHistoryNote('Pratinjau hasil otomatis tersimpan di riwayat perangkat ini.');
          } else if (!cancelled) {
            setHistoryNote('Hasil ini sudah tersimpan di riwayat perangkat.');
          }
        } catch {
          if (!cancelled) setHistoryNote('Riwayat tidak bisa disimpan di peramban ini (mungkin mode privat). Unduhan tetap bekerja.');
        }
      } catch (err) {
        if (cancelled) return;
        setRendering(false);
        setRenderError(err instanceof Error ? err.message : 'Hasil gagal digambar. Coba kembali ke editor lalu buka lagi.');
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canRender, base, defaultName, frameName, layout.id, poses]);

  // Abort MP4 work and release preview URLs on unmount.
  useEffect(
    () => () => {
      videoAbortRef.current?.abort();
      if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
    },
    [],
  );

  // Start the inline preview even when the tab was in the background at mount.
  useEffect(() => {
    if (!videoInfo) return;
    const el = videoPreviewRef.current;
    if (!el) return;
    const play = () => {
      void el.play().catch(() => {});
    };
    if (el.readyState >= 2) play();
    else el.addEventListener('loadeddata', play, { once: true });
    return () => el.removeEventListener('loadeddata', play);
  }, [videoInfo]);

  // Mount the final canvas (CSS scales it down for display; the pixels stay full resolution).
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    if (!finalCanvas) {
      host.replaceChildren();
      return;
    }
    finalCanvas.className = 'result-canvas';
    finalCanvas.setAttribute('role', 'img');
    finalCanvas.setAttribute(
      'aria-label',
      `Hasil akhir ${frameName} berukuran ${finalCanvas.width} kali ${finalCanvas.height} piksel`,
    );
    host.replaceChildren(finalCanvas);
    return () => {
      if (finalCanvas.parentElement === host) host.removeChild(finalCanvas);
    };
  }, [finalCanvas, frameName]);

  // Clear cached Live stage frames whenever the artwork inputs change.
  useEffect(() => {
    setLiveFrames(null);
  }, [base]);

  // Build lightweight ~11fps Foto Live frames when Live stage mode is selected.
  useEffect(() => {
    if (!canRender || stageMode !== 'live' || liveFrames) return;
    const controller = new AbortController();
    setLiveLoading(true);
    renderLivePreviewFrames(base, 400, controller.signal)
      .then((frames) => {
        if (!controller.signal.aborted) {
          setLiveFrames(frames);
          setLiveLoading(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setLiveLoading(false);
      });
    return () => controller.abort();
  }, [base, canRender, liveFrames, stageMode]);

  // Loop the Foto Live preview sequence smoothly inside the stage canvas.
  useEffect(() => {
    if (stageMode !== 'live' || !liveFrames || liveFrames.length === 0) return;
    const target = liveCanvasRef.current;
    if (!target) return;
    let idx = 0;
    let timer = 0;
    let cancelled = false;

    const paint = () => {
      if (cancelled) return;
      const item = liveFrames[idx];
      const src = item.canvas;
      if (target.width !== src.width) target.width = src.width;
      if (target.height !== src.height) target.height = src.height;
      const ctx = target.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(src, 0, 0);
      }
      idx = (idx + 1) % liveFrames.length;
      timer = window.setTimeout(paint, item.delayMs);
    };
    paint();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [liveFrames, stageMode]);

  if (photos.length === 0) {
    return (
      <FlowEmpty
        title="Belum ada hasil untuk ditampilkan"
        body="Hasil jadi setelah kamu memilih bingkai dan mengisi semua pose. Mulai dari studio atau ambil foto dari galeri."
      >
        <Link to="/setup" className="btn btn-primary btn-lg">
          Mulai dari studio
        </Link>
        <Link to="/shoot?mode=galeri" className="btn btn-secondary btn-lg">
          <ImagePlus aria-hidden="true" /> Pakai foto galeri
        </Link>
      </FlowEmpty>
    );
  }

  if (!canRender) {
    const missing = poses - readyCount;
    return (
      <FlowEmpty
        title="Hasil belum lengkap"
        body={`Masih ada ${missing} pose kosong di bingkai ${layout.name}. Lengkapi dulu supaya tidak ada bagian yang berlubang.`}
      >
        <Link to="/shoot?fill=1" className="btn btn-primary btn-lg">
          Lengkapi jepretan
        </Link>
        <Link to="/shoot?mode=galeri&fill=1" className="btn btn-secondary btn-lg">
          <ImagePlus aria-hidden="true" /> Lengkapi dari galeri
        </Link>
        <Link to="/review" className="btn btn-secondary btn-lg">
          <ArrowLeft aria-hidden="true" /> Kembali periksa
        </Link>
      </FlowEmpty>
    );
  }

  const ensurePngBlob = async (): Promise<Blob> => {
    if (pngBlob) return pngBlob;
    if (!finalCanvas) throw new Error('Hasil belum selesai digambar. Tunggu sebentar lalu coba lagi.');
    const blob = await canvasToBlob(finalCanvas, EXPORT_IMAGE_MIME, EXPORT_IMAGE_QUALITY);
    setPngBlob(blob);
    return blob;
  };

  const savedVerb = (kind: 'picker' | 'anchor') => (kind === 'picker' ? 'disimpan' : 'diunduh');

  const downloadPng = async () => {
    if (busy || !finalCanvas) return;
    const filename = `${fileName}.webp`;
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
      setStatus({
        tone: 'ok',
        text: `WebP HD ${savedVerb(target.kind)} sebagai ${filename} (${finalCanvas.width}×${finalCanvas.height} px · ${Math.round(blob.size / 1024)} KB).`,
      });
      toast.success(target.kind === 'picker' ? 'WebP HD disimpan' : 'WebP HD diunduh', { description: filename });
      celebrate({ origin: { x: 0.28, y: 0.6 } });
    } catch (err) {
      setStatus({ tone: 'error', text: err instanceof Error ? err.message : 'WebP gagal dibuat. Coba lagi.' });
    } finally {
      setBusy(null);
    }
  };

  const downloadSheet = async () => {
    if (busy) return;
    const filename = `${fileName}-4x6.webp`;
    setBusy('sheet');
    setStatus(null);
    try {
      const target = await requestSaveTarget(filename, 'Lembar cetak 4×6 WebP', EXPORT_IMAGE_MIME, '.webp');
      if (target.kind === 'cancelled') {
        setStatus({ tone: 'info', text: 'Penyimpanan dibatalkan. Lembar 4×6 belum disimpan.' });
        return;
      }
      const { blob } = await buildSheetBlob(base);
      await saveWithTarget(blob, filename, target);
      setStatus({
        tone: 'ok',
        text: `Lembar 4×6 ${savedVerb(target.kind)} sebagai ${filename} (${SHEET_WIDTH}×${SHEET_HEIGHT} px, dua salinan dengan garis potong).`,
      });
      toast.success('Lembar 4×6 siap cetak', { description: `${filename} · ${SHEET_WIDTH}×${SHEET_HEIGHT} px` });
      celebrate({ origin: { x: 0.28, y: 0.6 } });
    } catch (err) {
      setStatus({ tone: 'error', text: err instanceof Error ? err.message : 'Lembar 4×6 gagal dibuat. Coba lagi.' });
    } finally {
      setBusy(null);
    }
  };

  const chooseVideoStyle = (next: VideoStyle) => {
    if (busy || next === videoStyle) return;
    setVideoStyle(next);
    setVideoInfo(null);
    if (videoUrlRef.current) {
      URL.revokeObjectURL(videoUrlRef.current);
      videoUrlRef.current = null;
    }
  };

  const createVideo = async () => {
    if (busy) return;
    const filename = `${fileName}.mp4`;
    setBusy('video');
    setStatus(null);
    const controller = new AbortController();
    videoAbortRef.current = controller;
    try {
      const target = await requestSaveTarget(filename, 'Video MP4', 'video/mp4', '.mp4');
      if (target.kind === 'cancelled') {
        setStatus({ tone: 'info', text: 'Penyimpanan dibatalkan. Belum ada MP4 yang dibuat.' });
        return;
      }
      setVideoProgress({ done: 0, total: 0 });
      const result = await buildMp4(base, {
        style: videoStyle,
        signal: controller.signal,
        onProgress: (done, total) => setVideoProgress({ done, total }),
      });
      if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
      const url = URL.createObjectURL(result.blob);
      videoUrlRef.current = url;
      setVideoInfo({
        url,
        blob: result.blob,
        width: result.width,
        height: result.height,
        frames: result.frames,
        durationMs: result.durationMs,
        holdMs: result.holdMs,
        style: videoStyle,
        usedCameraLive: result.usedCameraLive,
      });
      await saveWithTarget(result.blob, filename, target);
      setStatus({
        tone: 'ok',
        text: `MP4 ${videoStyle === 'live' ? 'Foto Live ' : ''}siap dan ${savedVerb(target.kind)} sebagai ${filename} (${result.width}×${result.height} px, ${result.frames} frame, ${Math.round(result.blob.size / 1024)} KB).`,
      });
      toast.success(videoStyle === 'live' ? 'MP4 Foto Live siap' : 'MP4 siap', {
        description: `${result.width}×${result.height} px · ${result.frames} frame · ${Math.round(result.blob.size / 1024)} KB`,
      });
      celebrate({ origin: { x: 0.28, y: 0.6 } });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setStatus({ tone: 'info', text: 'Pembuatan MP4 dibatalkan. Foto dan hiasanmu tetap utuh.' });
      } else {
        setStatus({ tone: 'error', text: err instanceof Error ? err.message : 'MP4 gagal dibuat. Coba lagi.' });
      }
    } finally {
      videoAbortRef.current = null;
      setBusy(null);
      setVideoProgress(null);
    }
  };

  const cancelVideo = () => {
    videoAbortRef.current?.abort();
  };

  const downloadVideoAgain = async () => {
    if (!videoInfo || busy) return;
    const filename = `${fileName}.mp4`;
    setBusy('video');
    setStatus(null);
    try {
      const target = await requestSaveTarget(filename, 'Video MP4', 'video/mp4', '.mp4');
      if (target.kind === 'cancelled') {
        setStatus({ tone: 'info', text: 'Penyimpanan dibatalkan. MP4 tidak jadi disimpan ulang.' });
        return;
      }
      await saveWithTarget(videoInfo.blob, filename, target);
      setStatus({ tone: 'ok', text: `MP4 ${savedVerb(target.kind)} lagi sebagai ${filename}.` });
      toast.success('MP4 tersimpan lagi', { description: filename });
    } catch (err) {
      setStatus({ tone: 'error', text: err instanceof Error ? err.message : 'MP4 gagal disimpan ulang. Coba lagi.' });
    } finally {
      setBusy(null);
    }
  };

  const shareResult = async () => {
    if (busy || !finalCanvas) return;
    setBusy('png');
    setStatus(null);
    try {
      const blob = await ensurePngBlob();
      const file = new File([blob], `${fileName}.webp`, { type: EXPORT_IMAGE_MIME });
      if (!canShareFiles(file)) {
        setStatus({
          tone: 'info',
          text: 'Peramban ini belum mendukung berbagi berkas langsung. Unduh WebP lalu bagikan dari galeri perangkatmu.',
        });
        return;
      }
      const outcome = await shareFile(file, 'Hasil Posea', 'Hasil photobooth dari Posea.');
      setStatus({
        tone: 'ok',
        text: outcome === 'shared' ? 'Menu berbagi selesai dipakai.' : 'Berbagi dibatalkan. Berkas tidak dikirim ke mana pun.',
      });
    } catch (err) {
      setStatus({ tone: 'error', text: err instanceof Error ? err.message : 'Berbagi gagal dimulai.' });
    } finally {
      setBusy(null);
    }
  };

  const startNewSession = () => {
    clearPhotos();
    navigate('/setup');
  };

  const videoPercent =
    videoProgress && videoProgress.total > 0
      ? Math.min(100, Math.round((videoProgress.done / videoProgress.total) * 100))
      : 0;

  return (
    <div className="result-page">
      <header className="page-head">
        <h1>
          Hasilmu <em>sudah siap.</em>
        </h1>
        <p>
          {frameName} · {layout.name} · {exportW}×{exportH} px. Periksa sekali lagi, lalu unduh sesuai kebutuhan.
        </p>
      </header>

      <div className="result-grid">
        <motion.section
          className="result-stage-col"
          aria-label="Pratinjau hasil akhir"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
        >
          <div className="result-stage-sticky">
            <div className="clay result-frame">
              <LiquidGlassLensOverlay />
              <div className="result-tray clay-inset">
                {stageMode === 'live' && (
                  <span className="result-live-chip mono" aria-hidden="true">
                    <CircleDot aria-hidden="true" /> LIVE
                  </span>
                )}
                {((stageMode === 'still' && rendering) || (stageMode === 'live' && liveLoading)) && (
                  <div className="result-loading" role="status">
                    <span className="spinner" aria-hidden="true" />{' '}
                    {stageMode === 'live' ? 'Menyiapkan pratinjau Foto Live…' : 'Menggambar hasil resolusi penuh…'}
                  </div>
                )}
                {renderError && (
                  <div className="result-error" role="alert">
                    <Info aria-hidden="true" />
                    <p>{renderError}</p>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.location.reload()}>
                      <RefreshCw aria-hidden="true" /> Muat ulang halaman
                    </button>
                  </div>
                )}
                <div
                  ref={hostRef}
                  className={`result-canvas-host${finalCanvas && stageMode === 'still' ? ' is-ready' : ''}`}
                  hidden={stageMode === 'live' && !!liveFrames}
                />
                {stageMode === 'live' && liveFrames && (
                  <div className="result-canvas-host is-ready">
                    <canvas
                      ref={liveCanvasRef}
                      className="result-canvas"
                      role="img"
                      aria-label={`Pratinjau Foto Live bergerak untuk ${frameName}`}
                    />
                  </div>
                )}
              </div>
            </div>
            <div className="result-stage-toggle">
              <div className="segmented" role="group" aria-label="Mode pratinjau hasil">
                <button
                  type="button"
                  aria-pressed={stageMode === 'still'}
                  onClick={() => setStageMode('still')}
                >
                  {stageMode === 'still' && (
                    <motion.span
                      layoutId="result-stage-pill"
                      className="lg-seg-thumb"
                      transition={springSnappy}
                      aria-hidden="true"
                    />
                  )}
                  Foto Statis
                </button>
                <button
                  type="button"
                  aria-pressed={stageMode === 'live'}
                  onClick={() => setStageMode('live')}
                >
                  {stageMode === 'live' && (
                    <motion.span
                      layoutId="result-stage-pill"
                      className="lg-seg-thumb"
                      transition={springSnappy}
                      aria-hidden="true"
                    />
                  )}
                  <CircleDot aria-hidden="true" /> Foto Live
                </button>
              </div>
            </div>
            <div className="result-stage-links">
              <Link to="/decorate" className="btn btn-secondary">
                <ArrowLeft aria-hidden="true" /> Kembali edit
              </Link>
              <button type="button" className="btn btn-quiet" onClick={startNewSession}>
                <Sparkles aria-hidden="true" /> Mulai sesi baru
              </button>
            </div>
            <p className="result-print-note">
              <Printer aria-hidden="true" /> Untuk cetak, pakai lembar 4×6 dan cetak pada kertas foto 10×15 cm tanpa skala
              tambahan.
            </p>
          </div>
        </motion.section>

        <motion.section
          className="result-panel clay"
          aria-label="Unduh dan bagikan hasil"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.08 }}
        >
          <div className="result-panel-head">
            <h2>Simpan berkasmu</h2>
            <p>Semua berkas dibuat di perangkat ini. Tidak ada yang diunggah ke server.</p>
          </div>

          <div className="field result-filename">
            <label className="field-label" htmlFor="result-filename">
              Nama berkas
            </label>
            <div className="filename-input">
              <input
                id="result-filename"
                className="input"
                value={resultName}
                maxLength={48}
                onChange={(e) => setResultName(e.target.value)}
                placeholder={defaultName}
                autoComplete="off"
                spellCheck={false}
              />
              <span className="filename-ext mono" aria-hidden="true">
                .webp
              </span>
            </div>
            <p className="field-hint">
              Dipakai untuk semua unduhan: <span className="mono">{fileName}.webp</span>,{' '}
              <span className="mono">{fileName}-4x6.webp</span>, dan <span className="mono">{fileName}.mp4</span>. Spasi
              dan simbol diganti tanda hubung.
            </p>
          </div>

          <div className="result-primary-row">
            <motion.button
              type="button"
              className="btn btn-primary btn-lg result-main-btn"
              onClick={downloadPng}
              disabled={busy !== null || !finalCanvas}
              whileHover={busy === null && finalCanvas ? { y: -2 } : undefined}
              whileTap={busy === null && finalCanvas ? { y: 1, scale: 0.985 } : undefined}
              transition={springSnappy}
            >
              {busy === 'png' ? <span className="spinner" aria-hidden="true" /> : <Download aria-hidden="true" />}
              {busy === 'png' ? 'Menyiapkan WebP…' : 'Unduh WebP HD'}
            </motion.button>
            <span className="result-spec mono">
              WebP HD · {exportW}×{exportH} px
            </span>
          </div>

          <div className="result-video-style">
            <span className="field-label">Gaya video</span>
            <div className="segmented" role="group" aria-label="Gaya animasi video">
              <button
                type="button"
                aria-pressed={videoStyle === 'live'}
                onClick={() => chooseVideoStyle('live')}
                disabled={busy !== null}
              >
                {videoStyle === 'live' && (
                  <motion.span
                    layoutId="video-style-pill"
                    className="lg-seg-thumb"
                    transition={springSnappy}
                    aria-hidden="true"
                  />
                )}
                Foto Live
              </button>
              <button
                type="button"
                aria-pressed={videoStyle === 'slideshow'}
                onClick={() => chooseVideoStyle('slideshow')}
                disabled={busy !== null}
              >
                {videoStyle === 'slideshow' && (
                  <motion.span
                    layoutId="video-style-pill"
                    className="lg-seg-thumb"
                    transition={springSnappy}
                    aria-hidden="true"
                  />
                )}
                Slideshow
              </button>
            </div>
          </div>

          <div className="result-secondary-row">
            <motion.button
              type="button"
              className="btn btn-secondary"
              onClick={downloadSheet}
              disabled={busy !== null || !finalCanvas}
              whileHover={busy === null && finalCanvas ? { y: -1.5 } : undefined}
              whileTap={busy === null && finalCanvas ? { scale: 0.97 } : undefined}
              transition={springSnappy}
            >
              {busy === 'sheet' ? <span className="spinner" aria-hidden="true" /> : <Printer aria-hidden="true" />}
              {busy === 'sheet' ? 'Menyusun lembar…' : 'Unduh 4×6'}
            </motion.button>
            <motion.button
              type="button"
              className="btn btn-secondary"
              onClick={createVideo}
              disabled={busy !== null || !finalCanvas || videoInfo !== null}
              whileHover={busy === null && finalCanvas && videoInfo === null ? { y: -1.5 } : undefined}
              whileTap={busy === null && finalCanvas && videoInfo === null ? { scale: 0.97 } : undefined}
              transition={springSnappy}
            >
              {busy === 'video' ? <span className="spinner" aria-hidden="true" /> : <Film aria-hidden="true" />}
              {busy === 'video'
                ? 'Membuat MP4…'
                : videoInfo
                  ? 'MP4 sudah dibuat'
                  : videoStyle === 'live'
                    ? 'Buat MP4 Live'
                    : 'Buat MP4'}
            </motion.button>
          </div>
          <p className="field-hint result-specs">
            Lembar 4×6 berukuran tepat {SHEET_WIDTH}×{SHEET_HEIGHT} px berisi dua salinan dan garis potong di tengah.{' '}
            {videoStyle === 'live'
              ? hasCameraLive
                ? 'MP4 Foto Live memutar rekaman gerak sebelum jepret lalu berhenti di pose akhir.'
                : 'MP4 Foto Live memutar gerak lembut sebelum berhenti tajam di pose akhir.'
              : 'MP4 Slideshow berputar antar pose dengan transisi lembut.'}
          </p>

          {busy === 'video' && videoProgress && (
            <div className="video-progress" role="group" aria-label="Kemajuan pembuatan video MP4">
              <div className="video-progress-head">
                <span>
                  <strong>Membuat MP4…</strong>{' '}
                  {videoProgress.total > 0
                    ? `${videoPercent}% (${videoProgress.done}/${videoProgress.total} tahap)`
                    : 'menyiapkan…'}
                </span>
                <button type="button" className="btn btn-quiet btn-sm" onClick={cancelVideo}>
                  <X aria-hidden="true" /> Batalkan
                </button>
              </div>
              <div
                className="progress-track"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={videoPercent}
                aria-label="Kemajuan pembuatan video MP4"
              >
                <motion.span
                  className="progress-fill"
                  initial={false}
                  animate={{ width: `${videoPercent}%` }}
                  transition={{ duration: 0.28, ease: 'easeOut' }}
                />
              </div>
              <p className="field-hint">
                Setiap pose digambar di perangkat, lalu dikodekan sebagai H.264/MP4 30 fps. Kamu bisa membatalkan kapan
                saja.
              </p>
            </div>
          )}

          {videoInfo && (
            <motion.div
              className="video-result"
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            >
              <div className="video-result-art clay-inset">
                <video
                  ref={videoPreviewRef}
                  src={videoInfo.url}
                  autoPlay
                  loop
                  muted
                  playsInline
                  aria-label={`Pratinjau video MP4 dari hasil ${frameName}`}
                />
              </div>
              <div className="video-result-copy">
                <strong>{videoInfo.style === 'live' ? 'MP4 Foto Live siap' : 'MP4 siap'}</strong>
                <span className="mono">
                  {videoInfo.width}×{videoInfo.height} px · {videoInfo.frames} frame ·{' '}
                  {(videoInfo.durationMs / 1000).toFixed(1).replace('.', ',')} dtk · {Math.round(videoInfo.blob.size / 1024)} KB
                </span>
                <p>
                  {videoInfo.style === 'live'
                    ? videoInfo.usedCameraLive
                      ? LIVE_CAMERA_VIDEO_NOTE
                      : LIVE_MOTION_VIDEO_NOTE
                    : SLIDESHOW_VIDEO_NOTE}
                </p>
                <button type="button" className="btn btn-secondary btn-sm" onClick={downloadVideoAgain}>
                  <Download aria-hidden="true" /> Unduh MP4 lagi
                </button>
              </div>
            </motion.div>
          )}

          <hr className="hairline" />

          <div className="result-share-row">
            {shareSupported ? (
              <button type="button" className="btn btn-secondary" onClick={shareResult} disabled={busy !== null}>
                <Share2 aria-hidden="true" /> Bagikan hasil
              </button>
            ) : (
              <p className="field-hint result-share-note">
                <Share2 aria-hidden="true" /> Berbagi langsung belum didukung peramban ini. Unduh WebP lalu bagikan dari
                galeri perangkatmu.
              </p>
            )}
            {historyNote && (
              <p className="result-history-note">
                <Lock aria-hidden="true" /> {historyNote}{' '}
                <Link to="/apps" className="link-quiet">
                  Lihat riwayat
                </Link>
              </p>
            )}
          </div>

          <div aria-live="polite" className="result-status">
            <AnimatePresence mode="wait" initial={false}>
              {status && (
                <motion.p
                  key={`${status.tone}-${status.text}`}
                  className={`status-note${status.tone === 'ok' ? ' is-ok' : status.tone === 'error' ? ' is-error' : ''}`}
                  role={status.tone === 'error' ? 'alert' : 'status'}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: EASE_OUT }}
                >
                  {status.tone === 'ok' ? <Check aria-hidden="true" /> : <Info aria-hidden="true" />}
                  {status.text}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
