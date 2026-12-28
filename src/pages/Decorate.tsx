import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ImagePlus,
  NotebookPen,
  Palette,
  Redo2,
  Stamp,
  Sticker,
  Trash,
  Type,
  Undo2,
  Upload,
} from 'lucide-react';
import { CompositionCanvas, type CompositionBase } from '../components/CompositionCanvas';
import { FilterPicker } from '../components/FilterPicker';
import { FlowEmpty } from '../components/FlowEmpty';
import { usePageTitle } from '../components/Logo';
import { EASE_OUT, springSnappy } from '../components/Motion';
import { STICKERS } from '../features/frames/engine';
import { FRAME_MAP } from '../features/frames/frames';
import { PALETTES, PALETTE_LIST } from '../features/frames/palettes';
import type { DrawLayer, PaletteId } from '../features/frames/types';
import { imageFileToDataUrl } from '../features/media/files';
import { resolveFrameId, resolveLayout, selectStampState, useSession } from '../store/session';
import '../styles/decorate-extra.css';

const BASE = import.meta.env.BASE_URL;

type PanelTab = 'tempel' | 'catatan' | 'tampilan';

const TAB_ORDER: PanelTab[] = ['tempel', 'catatan', 'tampilan'];

const CAPTION_MAX = 46;
const CAPTION_COLOR = '#1F2429';

/** Short caption starters (≤ 44 characters) for the Keterangan field. */
const CAPTION_IDEAS = [
  'pelukan di hari Minggu',
  'tawa yang tidak direncanakan',
  'sore itu tidak pulang',
  'kita, versi paling bahagia',
  'simpan baik-baik ya',
];

/** Original fictional song requests for the Lagu Pilihan frame. */
const SONG_IDEAS: { title: string; artist: string }[] = [
  { title: 'Senja di Jendela', artist: 'Posea Studio' },
  { title: 'Ruang Tunggu', artist: 'Biru Sore' },
  { title: 'Pulang', artist: 'Nadin Aksara' },
  { title: 'Lampu Kota', artist: 'Rimbun' },
];

const TEXT_COLORS = [
  { name: 'Tinta', value: '#1F2429' },
  { name: 'Putih', value: '#FFFFFF' },
  { name: 'Rose', value: '#F0DEDE' },
  { name: 'Champagne', value: '#D9C7A6' },
  { name: 'Sage', value: '#D8E0D8' },
];

const TEXT_FONTS: { id: 'serif' | 'sans' | 'strong'; name: string; sample: string }[] = [
  { id: 'serif', name: 'Elegan', sample: 'Aa' },
  { id: 'sans', name: 'Rapi', sample: 'Aa' },
  { id: 'strong', name: 'Tebal', sample: 'Aa' },
];

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

type PointerPoint = { x: number; y: number };

type Gesture =
  | {
      mode: 'drag';
      pointerId: number;
      layerId: string;
      startX: number;
      startY: number;
      originX: number;
      originY: number;
      moved: boolean;
      pastPushed: boolean;
    }
  | {
      mode: 'pinch';
      ids: [number, number];
      layerId: string;
      startDist: number;
      startAngle: number;
      midX: number;
      midY: number;
      originSize: number;
      originRotation: number;
      originX: number;
      originY: number;
    }
  | null;

/** Size slider/pinch bounds per layer kind: stickers, text, and the date/logo plate. */
function sizeRangeFor(layer: DrawLayer): { min: number; max: number } {
  if (layer.kind === 'sticker') return { min: 0.06, max: 0.72 };
  if (layer.kind === 'stamp') return { min: 0.24, max: 0.8 };
  return { min: 0.03, max: 0.24 };
}

function layerHalfBox(layer: DrawLayer, designH: number): { halfW: number; halfH: number } {
  if (layer.kind === 'sticker') {
    return { halfW: layer.size / 2 + 0.012, halfH: (layer.size * 300) / designH + 0.012 };
  }
  if (layer.kind === 'stamp') {
    return { halfW: layer.size / 2 + 0.012, halfH: (layer.size * 600 * 0.26) / (2 * designH) + 0.02 };
  }
  const textW = Math.min(0.9, Math.max(0.06, layer.text.length * layer.size * 0.56));
  const textH = (layer.size * 600 * 1.25) / designH;
  return { halfW: textW / 2 + 0.02, halfH: textH / 2 + 0.022 };
}

export default function Decorate() {
  usePageTitle('Hias hasil');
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
  const layers = useSession((s) => s.layers);
  const selectedLayerId = useSession((s) => s.selectedLayerId);
  const past = useSession((s) => s.past);
  const future = useSession((s) => s.future);

  const setPalette = useSession((s) => s.setPalette);
  const setTitle = useSession((s) => s.setTitle);
  const setFilter = useSession((s) => s.setFilter);
  const setSong = useSession((s) => s.setSong);
  const setSongCover = useSession((s) => s.setSongCover);
  const swapPhotos = useSession((s) => s.swapPhotos);
  const toggleStamp = useSession((s) => s.toggleStamp);
  const addSticker = useSession((s) => s.addSticker);
  const addText = useSession((s) => s.addText);
  const selectLayer = useSession((s) => s.selectLayer);
  const checkpoint = useSession((s) => s.checkpoint);
  const updateLayer = useSession((s) => s.updateLayer);
  const removeLayer = useSession((s) => s.removeLayer);
  const duplicateLayer = useSession((s) => s.duplicateLayer);
  const moveLayer = useSession((s) => s.moveLayer);
  const undo = useSession((s) => s.undo);
  const redo = useSession((s) => s.redo);

  const layout = useMemo(() => resolveLayout({ layoutId: layoutChoice, customFrame }), [layoutChoice, customFrame]);
  const resolvedFrame = resolveFrameId({ layoutId: layoutChoice, frameId });
  const frame = FRAME_MAP[frameId] ?? FRAME_MAP['pita-klasik'];
  const designH = (layout.height / layout.width) * 600;
  const poses = layout.poses;
  const slotPhotos = useMemo(
    () => Array.from({ length: poses }, (_, i) => photos[i] ?? ''),
    [photos, poses],
  );
  const paletteOptions = layout.id === 'custom' ? PALETTE_LIST : frame.palettes.map((id) => PALETTES[id]);
  const activePalette = PALETTES[paletteId] ?? PALETTES.putih;

  const [tab, setTab] = useState<PanelTab>('tempel');
  const [textValue, setTextValue] = useState('');
  const [textColor, setTextColor] = useState('#1F2429');
  const [textFont, setTextFont] = useState<'serif' | 'sans' | 'strong'>('serif');
  const [captionValue, setCaptionValue] = useState('');
  const [captionNote, setCaptionNote] = useState('');
  const [orderPick, setOrderPick] = useState<number | null>(null);
  const [orderNote, setOrderNote] = useState('');
  const [coverBusy, setCoverBusy] = useState(false);
  const [coverError, setCoverError] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const pointersRef = useRef<Map<number, PointerPoint>>(new Map());
  const gestureRef = useRef<Gesture>(null);
  const armedRef = useRef(false);
  const textInputRef = useRef<HTMLInputElement>(null);
  const captionInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => layers.find((l) => l.id === selectedLayerId) ?? null,
    [layers, selectedLayerId],
  );
  const stampState = useMemo(() => selectStampState(layers), [layers]);
  const pickedPose = orderPick !== null && orderPick < poses && slotPhotos[orderPick] ? orderPick : null;

  useEffect(() => {
    armedRef.current = false;
  }, [selectedLayerId]);

  // A pose picked for swapping only makes sense inside the current layout.
  useEffect(() => {
    setOrderPick(null);
    setOrderNote('');
  }, [layout.id, poses]);

  // Esc deselects; Ctrl/Cmd+Z undoes or redoes when not typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        !!target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      if (e.key === 'Escape' && !typing) {
        selectLayer(null);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && !typing) {
        const key = e.key.toLowerCase();
        if (key === 'z' && !e.shiftKey) {
          e.preventDefault();
          armedRef.current = false;
          undo();
        } else if ((key === 'z' && e.shiftKey) || key === 'y') {
          e.preventDefault();
          armedRef.current = false;
          redo();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [redo, selectLayer, undo]);

  const preview = useMemo<CompositionBase>(
    () => ({
      layout,
      frameId: resolvedFrame,
      paletteId,
      title,
      filterId,
      song: { title: songTitle, artist: songArtist },
      songCover,
      photos: slotPhotos,
      layers,
      customFrame: layout.id === 'custom' ? customFrame : null,
      selectedLayerId,
    }),
    [
      customFrame,
      filterId,
      layout,
      layers,
      paletteId,
      resolvedFrame,
      selectedLayerId,
      slotPhotos,
      songArtist,
      songCover,
      songTitle,
      title,
    ],
  );

  if (photos.length === 0) {
    return (
      <FlowEmpty
        title="Belum ada yang bisa dihias"
        body="Ambil atau pilih foto dulu, lalu kembali ke sini untuk menambah stiker dan teks."
      >
        <Link to="/shoot" className="btn btn-primary btn-lg">
          Mulai jepret
        </Link>
        <Link to="/shoot?mode=galeri" className="btn btn-secondary btn-lg">
          <ImagePlus aria-hidden="true" /> Pakai foto galeri
        </Link>
      </FlowEmpty>
    );
  }

  const getPoint = (clientX: number, clientY: number): PointerPoint => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0.5, y: 0.5 };
    return {
      x: clamp((clientX - rect.left) / rect.width, 0, 1),
      y: clamp((clientY - rect.top) / rect.height, 0, 1),
    };
  };

  const hitTest = (p: PointerPoint): string | null => {
    const current = useSession.getState().layers;
    for (let i = current.length - 1; i >= 0; i--) {
      const l = current[i];
      const box = layerHalfBox(l, designH);
      if (Math.abs(p.x - l.x) <= box.halfW && Math.abs(p.y - l.y) <= box.halfH) return l.id;
    }
    return null;
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const p = getPoint(e.clientX, e.clientY);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Pointer capture is a progressive enhancement; dragging still works inside the stage.
    }
    pointersRef.current.set(e.pointerId, p);

    if (pointersRef.current.size === 2) {
      const entries = [...pointersRef.current.entries()];
      const ids: [number, number] = [entries[0][0], entries[1][0]];
      const active = gestureRef.current;
      const layerId =
        (active && 'layerId' in active ? active.layerId : null) ?? useSession.getState().selectedLayerId ?? hitTest(p);
      const layer = layerId ? useSession.getState().layers.find((l) => l.id === layerId) : null;
      if (!layer) {
        gestureRef.current = null;
        return;
      }
      const a = pointersRef.current.get(ids[0]);
      const b = pointersRef.current.get(ids[1]);
      if (!a || !b) return;
      checkpoint();
      selectLayer(layer.id);
      gestureRef.current = {
        mode: 'pinch',
        ids,
        layerId: layer.id,
        startDist: Math.max(0.0001, Math.hypot(b.x - a.x, b.y - a.y)),
        startAngle: Math.atan2(b.y - a.y, b.x - a.x),
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
        originSize: layer.size,
        originRotation: layer.rotation,
        originX: layer.x,
        originY: layer.y,
      };
      return;
    }

    if (pointersRef.current.size > 2) return;

    const hit = hitTest(p);
    if (!hit) {
      gestureRef.current = null;
      selectLayer(null);
      return;
    }
    const layer = useSession.getState().layers.find((l) => l.id === hit);
    if (!layer) return;
    selectLayer(hit);
    gestureRef.current = {
      mode: 'drag',
      pointerId: e.pointerId,
      layerId: hit,
      startX: p.x,
      startY: p.y,
      originX: layer.x,
      originY: layer.y,
      moved: false,
      pastPushed: false,
    };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g) return;
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, getPoint(e.clientX, e.clientY));

    if (g.mode === 'drag') {
      if (e.pointerId !== g.pointerId) return;
      const p = pointersRef.current.get(e.pointerId);
      if (!p) return;
      const dx = p.x - g.startX;
      const dy = p.y - g.startY;
      if (!g.moved && Math.hypot(dx, dy) < 0.004) return;
      g.moved = true;
      if (!g.pastPushed) {
        checkpoint();
        g.pastPushed = true;
      }
      updateLayer(g.layerId, {
        x: clamp(g.originX + dx, 0.02, 0.98),
        y: clamp(g.originY + dy, 0.02, 0.98),
      });
      return;
    }

    const a = pointersRef.current.get(g.ids[0]);
    const b = pointersRef.current.get(g.ids[1]);
    if (!a || !b) return;
    const layer = useSession.getState().layers.find((l) => l.id === g.layerId);
    if (!layer) return;
    const dist = Math.max(0.0001, Math.hypot(b.x - a.x, b.y - a.y));
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    const factor = dist / g.startDist;
    const range = sizeRangeFor(layer);
    updateLayer(g.layerId, {
      size: clamp(g.originSize * factor, range.min, range.max),
      rotation: clamp(g.originRotation + ((angle - g.startAngle) * 180) / Math.PI, -180, 180),
      x: clamp(g.originX + (midX - g.midX), 0.03, 0.97),
      y: clamp(g.originY + (midY - g.midY), 0.03, 0.97),
    });
  };

  const endPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    const g = gestureRef.current;
    if (g) {
      if (g.mode === 'drag' && g.pointerId === e.pointerId) gestureRef.current = null;
      if (g.mode === 'pinch' && (g.ids[0] === e.pointerId || g.ids[1] === e.pointerId)) gestureRef.current = null;
    }
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release errors on cancelled pointers.
    }
  };

  const onStageKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!selected) return;
    if (e.key === 'Escape') {
      selectLayer(null);
      return;
    }
    const step = e.shiftKey ? 0.02 : 0.005;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else return;
    e.preventDefault();
    checkpoint();
    armedRef.current = false;
    updateLayer(selected.id, {
      x: clamp(selected.x + dx, 0.02, 0.98),
      y: clamp(selected.y + dy, 0.02, 0.98),
    });
  };

  /* ---------- layer controls ---------- */
  const arm = () => {
    if (!armedRef.current) {
      checkpoint();
      armedRef.current = true;
    }
  };
  const patchSelected = (patch: Partial<DrawLayer>) => {
    if (!selected) return;
    arm();
    updateLayer(selected.id, patch);
  };
  const releaseArm = () => {
    armedRef.current = false;
  };

  const submitText = () => {
    const value = textValue.trim();
    if (!value) {
      textInputRef.current?.focus();
      return;
    }
    addText(value, textColor, textFont);
    setTextValue('');
  };

  /* ---------- Catatan tab: caption, stamp plate, photo order, song request ---------- */
  const submitCaption = () => {
    const value = captionValue.trim();
    if (!value) {
      captionInputRef.current?.focus();
      return;
    }
    addText(value, CAPTION_COLOR, 'serif');
    setCaptionValue('');
    setCaptionNote('Keterangan ditambahkan sebagai teks. Geser di kanvas atau ubah di tab Tempel & teks.');
  };

  const pickCaptionIdea = (idea: string) => {
    setCaptionValue(idea);
    setCaptionNote('');
    captionInputRef.current?.focus();
  };

  const pickSong = (idea: { title: string; artist: string }) => {
    setTitle(idea.title);
    setSong(idea.title, idea.artist);
  };

  const onSongTitleChange = (value: string) => {
    setTitle(value);
    setSong(value, songArtist);
  };

  const onSongArtistChange = (value: string) => {
    setSong(title, value);
  };

  const onCoverChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    e.target.value = '';
    if (!file) return;
    setCoverError(null);
    setCoverBusy(true);
    try {
      const dataUrl = await imageFileToDataUrl(file, 640, 0.86);
      setSongCover(dataUrl);
    } catch (err) {
      setCoverError(err instanceof Error ? err.message : 'Sampul tidak bisa dibaca. Coba gambar lain.');
    } finally {
      setCoverBusy(false);
    }
  };

  const removeCover = () => {
    setSongCover(null);
    setCoverError(null);
  };

  const handlePosePick = (index: number) => {
    if (!slotPhotos[index]) return;
    const first = pickedPose;
    if (first === null) {
      setOrderPick(index);
      setOrderNote(`Pose ${index + 1} dipilih. Ketuk pose lain untuk menukar.`);
      return;
    }
    if (first === index) {
      setOrderPick(null);
      setOrderNote(`Pose ${index + 1} batal dipilih.`);
      return;
    }
    swapPhotos(first, index);
    setOrderPick(null);
    const lo = Math.min(first, index);
    const hi = Math.max(first, index);
    setOrderNote(`Pose ${lo + 1} dan ${hi + 1} ditukar.`);
  };

  const layerKindLabel = (l: DrawLayer): string => {
    if (l.kind === 'sticker') return 'Stiker';
    if (l.kind === 'text') return 'Teks';
    return 'Pelat tanggal & logo';
  };

  const layerLabel = (l: DrawLayer): string => {
    if (l.kind === 'sticker') return STICKERS.find((s) => s.id === l.stickerId)?.name ?? 'Stiker';
    if (l.kind === 'stamp') {
      if (l.showDate && l.showLogo) return 'Tanggal & logo';
      if (l.showDate) return 'Tanggal';
      if (l.showLogo) return 'Logo Posea';
      return 'Pelat kosong';
    }
    const t = l.text.trim();
    return t.length > 22 ? `${t.slice(0, 21)}…` : t || 'Teks';
  };

  const switchTabByKey = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const current = Math.max(0, TAB_ORDER.indexOf(tab));
    let nextIndex = current;
    if (e.key === 'ArrowLeft') nextIndex = (current - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (e.key === 'ArrowRight') nextIndex = (current + 1) % TAB_ORDER.length;
    else if (e.key === 'Home') nextIndex = 0;
    else nextIndex = TAB_ORDER.length - 1;
    const next = TAB_ORDER[nextIndex];
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <div className="decorate-page">
      <header className="page-head page-head-row">
        <div>
          <h1>
            Hias sesuai <em>selera.</em>
          </h1>
          <p>Tambahkan stiker dan teks, lalu atur posisinya langsung di kanvas. Semua perubahan bisa diurungkan.</p>
        </div>
        <div className="decorate-history" role="group" aria-label="Riwayat perubahan">
          <button
            type="button"
            className="icon-btn"
            aria-label="Urungkan perubahan"
            title="Urungkan (Ctrl+Z)"
            disabled={past.length === 0}
            onClick={() => {
              armedRef.current = false;
              undo();
            }}
          >
            <Undo2 />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Ulangi perubahan"
            title="Ulangi (Ctrl+Shift+Z)"
            disabled={future.length === 0}
            onClick={() => {
              armedRef.current = false;
              redo();
            }}
          >
            <Redo2 />
          </button>
        </div>
      </header>

      <div className="decorate-grid">
        <section className="decorate-stage-col" aria-label="Kanvas hiasan">
          <div className="decorate-stage-sticky">
            <div className="clay stage-mat">
              <div
                ref={stageRef}
                className="stage-surface"
                tabIndex={0}
                role="group"
                aria-label="Kanvas hiasan. Seret lapisan untuk memindahkan, gunakan dua jari untuk memutar dan mengubah ukuran, atau tombol panah untuk menggeser. Tekan Escape untuk melepas pilihan."
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endPointer}
                onPointerCancel={endPointer}
                onKeyDown={onStageKeyDown}
              >
                <CompositionCanvas
                  options={preview}
                  width={720}
                  className="stage-canvas"
                  lazy={false}
                  label={`Pratinjau editor ${layout.name} dengan ${layers.length} lapisan hiasan`}
                />
              </div>
            </div>

            <div className="stage-meta">
              <p className="stage-hint">
                <span className="stage-hint-desktop">Seret lapisan untuk memindahkan · cubit dua jari untuk memutar dan mengubah ukuran · tombol panah untuk geser halus.</span>
                <span className="stage-hint-touch">Sentuh dan seret lapisan untuk memindahkan · cubit dua jari untuk memutar dan mengubah ukuran.</span>
              </p>
              {selected ? (
                <p className="stage-selected" role="status">
                  Terpilih: <strong>{layerLabel(selected)}</strong>. Tekan Esc untuk melepas.
                </p>
              ) : (
                <p className="stage-selected stage-selected-empty">Belum ada lapisan yang dipilih. Ketuk stiker atau teks di kanvas.</p>
              )}
            </div>

            <div className="decorate-actions">
              <button type="button" className="btn btn-primary btn-lg" onClick={() => navigate('/result')}>
                Lihat hasil <ArrowRight aria-hidden="true" />
              </button>
              <Link to="/review" className="btn btn-secondary btn-lg">
                <ArrowLeft aria-hidden="true" /> Kembali periksa
              </Link>
            </div>
          </div>
        </section>

        <section className="decorate-panel clay" aria-label="Panel hiasan">
          <div className="decorate-tabs" role="tablist" aria-label="Jenis pengaturan">
            <button
              id="tab-tempel"
              type="button"
              role="tab"
              aria-selected={tab === 'tempel'}
              aria-controls="panel-tempel"
              tabIndex={tab === 'tempel' ? 0 : -1}
              onClick={() => setTab('tempel')}
              onKeyDown={switchTabByKey}
            >
              {tab === 'tempel' && (
                <motion.span layoutId="deco-tab-pill" className="deco-tab-pill" transition={springSnappy} aria-hidden="true" />
              )}
              <Sticker aria-hidden="true" /> Tempel &amp; teks
            </button>
            <button
              id="tab-catatan"
              type="button"
              role="tab"
              aria-selected={tab === 'catatan'}
              aria-controls="panel-catatan"
              tabIndex={tab === 'catatan' ? 0 : -1}
              onClick={() => setTab('catatan')}
              onKeyDown={switchTabByKey}
            >
              {tab === 'catatan' && (
                <motion.span layoutId="deco-tab-pill" className="deco-tab-pill" transition={springSnappy} aria-hidden="true" />
              )}
              <NotebookPen aria-hidden="true" /> Catatan
            </button>
            <button
              id="tab-tampilan"
              type="button"
              role="tab"
              aria-selected={tab === 'tampilan'}
              aria-controls="panel-tampilan"
              tabIndex={tab === 'tampilan' ? 0 : -1}
              onClick={() => setTab('tampilan')}
              onKeyDown={switchTabByKey}
            >
              {tab === 'tampilan' && (
                <motion.span layoutId="deco-tab-pill" className="deco-tab-pill" transition={springSnappy} aria-hidden="true" />
              )}
              <Palette aria-hidden="true" /> Tampilan
            </button>
          </div>

          <AnimatePresence mode="wait" initial={false}>
          {tab === 'tempel' && (
            <motion.div
              key="tempel"
              id="panel-tempel"
              role="tabpanel"
              aria-labelledby="tab-tempel"
              className="decorate-tabpanel"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
            >
              <div className="deco-block">
                <div className="deco-head">
                  <h2>Stiker</h2>
                  <p>Ketuk untuk menambah. Stiker baru muncul di tengah kanvas dan langsung terpilih.</p>
                </div>
                <div className="sticker-picker" role="group" aria-label="Pilih stiker">
                  {STICKERS.map((s) => (
                    <motion.button
                      key={s.id}
                      type="button"
                      className="sticker-btn"
                      onClick={() => addSticker(s.id)}
                      aria-label={`Tambah stiker ${s.name}`}
                      whileHover={{ y: -3 }}
                      whileTap={{ scale: 0.93, y: 0 }}
                      transition={springSnappy}
                    >
                      <span className="sticker-btn-art">
                        <img src={`${BASE}stickers/${s.id}.svg`} alt="" width={52} height={52} loading="lazy" />
                      </span>
                      <span>{s.name}</span>
                    </motion.button>
                  ))}
                </div>
              </div>

              <div className="deco-block">
                <div className="deco-head">
                  <h2>Teks</h2>
                  <p>Tulis ucapan singkat, nama, atau tanggal. Teks panjang otomatis mengecil agar tetap di dalam frame.</p>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="deco-text">
                    Isi teks
                  </label>
                  <input
                    ref={textInputRef}
                    id="deco-text"
                    className="input"
                    value={textValue}
                    maxLength={46}
                    placeholder="Contoh: seru banget hari ini!"
                    autoComplete="off"
                    onChange={(e) => setTextValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        submitText();
                      }
                    }}
                  />
                  <div className="input-meta">
                    <span>Maksimal 46 karakter</span>
                    <span className="mono">{textValue.length}/46</span>
                  </div>
                </div>
                <div className="text-style-row">
                  <div className="field">
                    <span className="field-label" id="text-font-label">
                      Gaya huruf
                    </span>
                    <div className="segmented text-font-seg" role="group" aria-labelledby="text-font-label">
                      {TEXT_FONTS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          aria-pressed={textFont === f.id}
                          onClick={() => setTextFont(f.id)}
                          className={`text-font-${f.id}`}
                        >
                          <span aria-hidden="true" className={`font-sample font-sample-${f.id}`}>
                            {f.sample}
                          </span>
                          {f.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="field">
                    <span className="field-label" id="text-color-label">
                      Warna teks
                    </span>
                    <div className="swatch-row" role="group" aria-labelledby="text-color-label">
                      {TEXT_COLORS.map((c) => (
                        <button
                          key={c.value}
                          type="button"
                          className="swatch-btn"
                          style={{ background: c.value }}
                          aria-label={`Warna ${c.name}`}
                          aria-pressed={textColor === c.value}
                          onClick={() => setTextColor(c.value)}
                        />
                      ))}
                    </div>
                  </div>
                </div>
                <button type="button" className="btn btn-secondary" onClick={submitText} disabled={!textValue.trim()}>
                  <Type aria-hidden="true" /> Tambahkan teks
                </button>
              </div>

              {selected && (
                <div className="deco-block layer-controls clay-inset" onPointerUp={releaseArm} onKeyUp={releaseArm} onBlur={releaseArm}>
                  <div className="deco-head">
                    <h2>Atur lapisan terpilih</h2>
                    <p className="layer-controls-kind">
                      {selected.kind === 'sticker' ? 'Stiker' : selected.kind === 'stamp' ? 'Pelat' : 'Teks'} ·{' '}
                      {layerLabel(selected)}
                    </p>
                  </div>
                  {selected.kind === 'stamp' && (
                    <p className="field-hint">
                      Isi pelat diatur dari tab Catatan. Geser, putar, atau ubah ukurannya seperti stiker.
                    </p>
                  )}
                  {selected.kind === 'text' && (
                    <div className="field">
                      <label className="field-label" htmlFor="edit-layer-text">
                        Ubah teks
                      </label>
                      <input
                        id="edit-layer-text"
                        className="input"
                        value={selected.text}
                        maxLength={46}
                        onChange={(e) => patchSelected({ text: e.target.value })}
                        onKeyDown={arm}
                        autoComplete="off"
                      />
                    </div>
                  )}
                  {selected.kind === 'text' && (
                    <div className="layer-style-row">
                      <div className="swatch-row" role="group" aria-label="Warna lapisan teks">
                        {TEXT_COLORS.map((c) => (
                          <button
                            key={c.value}
                            type="button"
                            className="swatch-btn"
                            style={{ background: c.value }}
                            aria-label={`Warna ${c.name}`}
                            aria-pressed={selected.color === c.value}
                            onPointerDown={arm}
                            onClick={() => patchSelected({ color: c.value })}
                          />
                        ))}
                      </div>
                      <div className="segmented layer-font-seg" role="group" aria-label="Gaya huruf lapisan teks">
                        {TEXT_FONTS.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            aria-pressed={selected.font === f.id}
                            onPointerDown={arm}
                            onClick={() => patchSelected({ font: f.id })}
                          >
                            <span aria-hidden="true" className={`font-sample font-sample-${f.id}`}>
                              {f.sample}
                            </span>
                            {f.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="slider-field">
                    <label htmlFor="layer-size">
                      <span>Ukuran</span>
                      <span className="mono">{Math.round(selected.size * 100)}%</span>
                    </label>
                    <input
                      id="layer-size"
                      type="range"
                      min={sizeRangeFor(selected).min}
                      max={sizeRangeFor(selected).max}
                      step={0.002}
                      value={selected.size}
                      onPointerDown={arm}
                      onKeyDown={arm}
                      onChange={(e) => patchSelected({ size: Number(e.target.value) })}
                    />
                  </div>
                  <div className="slider-field">
                    <label htmlFor="layer-rotation">
                      <span>Rotasi</span>
                      <span className="mono">{Math.round(selected.rotation)}°</span>
                    </label>
                    <input
                      id="layer-rotation"
                      type="range"
                      min={-180}
                      max={180}
                      step={1}
                      value={selected.rotation}
                      onPointerDown={arm}
                      onKeyDown={arm}
                      onChange={(e) => patchSelected({ rotation: Number(e.target.value) })}
                    />
                  </div>
                  <div className="slider-field">
                    <label htmlFor="layer-opacity">
                      <span>Kepekatan</span>
                      <span className="mono">{Math.round(selected.opacity * 100)}%</span>
                    </label>
                    <input
                      id="layer-opacity"
                      type="range"
                      min={0.2}
                      max={1}
                      step={0.02}
                      value={selected.opacity}
                      onPointerDown={arm}
                      onKeyDown={arm}
                      onChange={(e) => patchSelected({ opacity: Number(e.target.value) })}
                    />
                  </div>
                </div>
              )}

              <div className="deco-block">
                <div className="deco-head deco-head-row">
                  <div>
                    <h2>Lapisan</h2>
                    <p>Urutan dari atas ke bawah. Lapisan paling atas menutupi yang lain.</p>
                  </div>
                  <span className="mono layer-count">{layers.length} lapisan</span>
                </div>
                {layers.length === 0 ? (
                  <p className="layer-empty clay-inset">Belum ada stiker atau teks. Tambahkan dari panel di atas.</p>
                ) : (
                  <ul className="layer-list">
                    <AnimatePresence initial={false}>
                    {[...layers].reverse().map((l) => {
                      const index = layers.findIndex((x) => x.id === l.id);
                      const label = layerLabel(l);
                      const isSel = l.id === selectedLayerId;
                      return (
                        <motion.li
                          key={l.id}
                          layout
                          className={`layer-row${isSel ? ' is-selected' : ''}`}
                          initial={{ opacity: 0, y: 8, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, x: 14, scale: 0.96 }}
                          transition={springSnappy}
                        >
                          <button
                            type="button"
                            className="layer-select"
                            aria-pressed={isSel}
                            onClick={() => selectLayer(isSel ? null : l.id)}
                          >
                            <span className="layer-thumb" aria-hidden="true">
                              {l.kind === 'sticker' ? (
                                <img src={`${BASE}stickers/${l.stickerId}.svg`} alt="" width={30} height={30} />
                              ) : l.kind === 'stamp' ? (
                                <CalendarDays />
                              ) : (
                                <Type />
                              )}
                            </span>
                            <span className="layer-copy">
                              <strong>{label}</strong>
                              <span>{layerKindLabel(l)}</span>
                            </span>
                          </button>
                          <div className="layer-row-actions">
                            <button
                              type="button"
                              className="icon-btn icon-btn-sm"
                              aria-label={`Naikkan lapisan ${label}`}
                              title="Naikkan satu tingkat"
                              disabled={index === layers.length - 1}
                              onClick={() => moveLayer(l.id, 1)}
                            >
                              <ChevronUp />
                            </button>
                            <button
                              type="button"
                              className="icon-btn icon-btn-sm"
                              aria-label={`Turunkan lapisan ${label}`}
                              title="Turunkan satu tingkat"
                              disabled={index === 0}
                              onClick={() => moveLayer(l.id, -1)}
                            >
                              <ChevronDown />
                            </button>
                            <button
                              type="button"
                              className="icon-btn icon-btn-sm"
                              aria-label={`Duplikat lapisan ${label}`}
                              title="Duplikat"
                              onClick={() => duplicateLayer(l.id)}
                            >
                              <Copy />
                            </button>
                            <button
                              type="button"
                              className="icon-btn icon-btn-sm icon-btn-danger"
                              aria-label={`Hapus lapisan ${label}`}
                              title="Hapus"
                              onClick={() => removeLayer(l.id)}
                            >
                              <Trash />
                            </button>
                          </div>
                        </motion.li>
                      );
                    })}
                    </AnimatePresence>
                  </ul>
                )}
              </div>
            </motion.div>
          )}

          {tab === 'catatan' && (
            <motion.div
              key="catatan"
              id="panel-catatan"
              role="tabpanel"
              aria-labelledby="tab-catatan"
              className="decorate-tabpanel deco-catatan"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
            >
              <div className="deco-block">
                <div className="deco-head">
                  <h2>Keterangan</h2>
                  <p>Tulis satu kalimat untuk ditempel di foto. Keterangan jadi teks yang bisa digeser, diputar, dan diubah gayanya.</p>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="deco-caption">
                    Isi keterangan
                  </label>
                  <input
                    ref={captionInputRef}
                    id="deco-caption"
                    className="input"
                    value={captionValue}
                    maxLength={CAPTION_MAX}
                    placeholder="mis. pelukan di hari Minggu"
                    autoComplete="off"
                    onChange={(e) => setCaptionValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        submitCaption();
                      }
                    }}
                  />
                  <div className="input-meta">
                    <span>Maksimal {CAPTION_MAX} karakter</span>
                    <span className="mono">
                      {captionValue.length}/{CAPTION_MAX}
                    </span>
                  </div>
                </div>
                <div className="deco-ideas" role="group" aria-label="Contoh keterangan">
                  {CAPTION_IDEAS.map((idea) => (
                    <button key={idea} type="button" className="chip deco-idea" onClick={() => pickCaptionIdea(idea)}>
                      {idea}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-secondary deco-add-caption"
                  onClick={submitCaption}
                  disabled={!captionValue.trim()}
                >
                  <Type aria-hidden="true" /> Tambahkan keterangan
                </button>
                {captionNote && (
                  <p className="status-note deco-note" role="status">
                    <Check aria-hidden="true" /> {captionNote}
                  </p>
                )}
              </div>

              <div className="deco-block">
                <div className="deco-head">
                  <h2>Tanggal &amp; logo</h2>
                  <p>Muncul sebagai pelat kecil yang bisa digeser di kanvas. Matikan keduanya untuk menghapus pelat.</p>
                </div>
                <div className="deco-stamp-toggles" role="group" aria-label="Isi pelat tanggal dan logo">
                  <button
                    type="button"
                    className="chip deco-stamp-toggle"
                    aria-pressed={stampState.showDate}
                    onClick={() => toggleStamp('date')}
                  >
                    <CalendarDays aria-hidden="true" /> Tanggal
                  </button>
                  <button
                    type="button"
                    className="chip deco-stamp-toggle"
                    aria-pressed={stampState.showLogo}
                    onClick={() => toggleStamp('logo')}
                  >
                    <Stamp aria-hidden="true" /> Logo Posea
                  </button>
                </div>
                <p className="field-hint">
                  {stampState.hasStamp
                    ? 'Pelat aktif. Geser di kanvas, atau pilih di daftar Lapisan untuk mengatur ukuran, rotasi, dan kepekatan.'
                    : 'Belum ada pelat. Nyalakan Tanggal atau Logo Posea untuk menambahkannya di dekat tepi bawah.'}
                </p>
              </div>

              <div className="deco-block">
                <div className="deco-head">
                  <h2>Urutan foto</h2>
                  <p>Ketuk dua pose untuk menukar posisinya di bingkai.</p>
                </div>
                {poses === 1 ? (
                  <p className="field-hint">Tata letak ini hanya punya satu pose.</p>
                ) : (
                  <>
                    <div
                      className="deco-order-grid"
                      style={{ gridTemplateColumns: `repeat(${Math.min(poses, 4)}, minmax(0, 1fr))` }}
                      role="group"
                      aria-label="Urutan foto"
                    >
                      {slotPhotos.map((src, i) => {
                        const picked = pickedPose === i;
                        const has = !!src;
                        return (
                          <button
                            key={i}
                            type="button"
                            className="deco-order-btn"
                            aria-pressed={picked}
                            aria-label={has ? `Pose ${i + 1}${picked ? ', dipilih' : ''}` : `Pose ${i + 1}, belum ada foto`}
                            disabled={!has}
                            onClick={() => handlePosePick(i)}
                          >
                            <span className="deco-order-thumb">
                              {has ? <img src={src} alt="" /> : <ImagePlus aria-hidden="true" />}
                            </span>
                            <span className="deco-order-label">Pose {i + 1}</span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="status-note deco-note deco-order-status" role="status">
                      {orderNote || 'Belum ada pose yang dipilih. Ketuk satu pose untuk mulai menukar.'}
                    </p>
                  </>
                )}
              </div>

              <div className="deco-block">
                <div className="deco-head">
                  <h2>Permintaan lagu</h2>
                  <p>Judul dan artis tampil di frame Lagu Pilihan. Sampul lagu ikut tercetak di sana.</p>
                </div>
                <div className="deco-song-fields">
                  <div className="field">
                    <label className="field-label" htmlFor="deco-song-title">
                      Judul lagu
                    </label>
                    <input
                      id="deco-song-title"
                      className="input"
                      value={title}
                      maxLength={28}
                      placeholder="Senja di Jendela"
                      autoComplete="off"
                      onChange={(e) => onSongTitleChange(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="deco-song-artist">
                      Artis
                    </label>
                    <input
                      id="deco-song-artist"
                      className="input"
                      value={songArtist}
                      maxLength={32}
                      placeholder="Posea Studio"
                      autoComplete="off"
                      onChange={(e) => onSongArtistChange(e.target.value)}
                    />
                  </div>
                </div>
                <p className="field-hint">
                  Kosongkan untuk memakai contoh bawaan frame. Judul yang sama juga mengisi kolom judul frame di tab Tampilan.
                </p>
                <div className="deco-ideas deco-song-ideas" role="group" aria-label="Contoh lagu">
                  {SONG_IDEAS.map((idea) => {
                    const active = title === idea.title && songArtist === idea.artist;
                    return (
                      <button
                        key={idea.title}
                        type="button"
                        className="chip deco-song-idea"
                        aria-pressed={active}
                        aria-label={`Pakai contoh lagu ${idea.title} oleh ${idea.artist}`}
                        onClick={() => pickSong(idea)}
                      >
                        <span className="deco-song-idea-title">{idea.title}</span>
                        <span className="deco-song-idea-artist">{idea.artist}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="field deco-cover-field">
                  <label className="field-label" htmlFor="deco-song-cover">
                    Sampul lagu (opsional)
                  </label>
                  <input
                    ref={coverInputRef}
                    id="deco-song-cover"
                    className="sr-only"
                    type="file"
                    accept="image/*"
                    tabIndex={-1}
                    onChange={onCoverChange}
                  />
                  <div className="deco-cover-row">
                    {songCover && (
                      <img className="deco-cover-thumb" src={songCover} alt="Pratinjau sampul lagu" width={72} height={72} />
                    )}
                    <div className="deco-cover-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={coverBusy}
                        onClick={() => coverInputRef.current?.click()}
                      >
                        <Upload aria-hidden="true" /> {coverBusy ? 'Memproses…' : songCover ? 'Ganti sampul' : 'Pilih sampul'}
                      </button>
                      {songCover && (
                        <button
                          type="button"
                          className="btn btn-quiet btn-sm deco-cover-remove"
                          disabled={coverBusy}
                          onClick={removeCover}
                        >
                          Hapus sampul
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="field-hint">
                    Dipotong persegi saat tampil di frame Lagu Pilihan. Tanpa sampul pun frame tetap jadi.
                  </p>
                  {coverError && (
                    <p className="status-note is-error deco-note" role="alert">
                      {coverError}
                    </p>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {tab === 'tampilan' && (
            <motion.div
              key="tampilan"
              id="panel-tampilan"
              role="tabpanel"
              aria-labelledby="tab-tampilan"
              className="decorate-tabpanel"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
            >
              <div className="deco-block">
                <div className="deco-head">
                  <h2>Warna kertas</h2>
                  <p>Mengubah latar dan tinta frame. Stiker dan teks tidak terpengaruh.</p>
                </div>
                <div className="palette-row" role="group" aria-label="Warna kertas">
                  {paletteOptions.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="palette-btn"
                      aria-pressed={activePalette.id === p.id}
                      onClick={() => setPalette(p.id as PaletteId)}
                    >
                      <span className="palette-dots" aria-hidden="true">
                        {p.swatch.map((c, i) => (
                          <span key={i} style={{ background: c }} />
                        ))}
                      </span>
                      <span className="palette-name">{p.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="deco-block">
                <div className="deco-head">
                  <h2>{layout.id !== 'custom' && resolvedFrame === 'lagu-pilihan' ? 'Judul lagu' : 'Judul frame'}</h2>
                  <p>Kosongkan untuk memakai judul contoh dari frame.</p>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="deco-title">
                    {layout.id !== 'custom' && resolvedFrame === 'lagu-pilihan' ? 'Judul lagu (opsional)' : 'Judul (opsional)'}
                  </label>
                  <input
                    id="deco-title"
                    className="input"
                    value={title}
                    maxLength={28}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={layout.id === 'custom' ? 'Posea' : frame.sampleTitle}
                    autoComplete="off"
                  />
                  <div className="input-meta">
                    <span>Maksimal 28 karakter</span>
                    <span className="mono">{title.length}/28</span>
                  </div>
                </div>
              </div>

              <div className="deco-block">
                <div className="deco-head">
                  <h2>Filter foto</h2>
                  <p>Filter diterapkan ke seluruh foto di dalam frame, termasuk saat diekspor.</p>
                </div>
                <FilterPicker value={filterId} onChange={setFilter} />
              </div>

              <div className="deco-block">
                <div className="deco-head">
                  <h2>Bingkai</h2>
                  <p>
                    Sekarang memakai <strong>{layout.id === 'custom' ? customFrame?.name ?? 'Frame sendiri' : frame.name}</strong>{' '}
                    dengan bentuk {layout.name}. Bentuk, frame, dan lagu diatur di studio.
                  </p>
                </div>
                <Link to="/setup" className="btn btn-secondary">
                  <Palette aria-hidden="true" /> Ganti bingkai di studio
                </Link>
              </div>
            </motion.div>
          )}
          </AnimatePresence>
        </section>
      </div>
    </div>
  );
}
