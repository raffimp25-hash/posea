import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  Check,
  CloudDownload,
  Download,
  FolderClock,
  Images,
  Info,
  Lock,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tablet,
  Trash,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { usePageTitle } from '../components/Logo';
import { downloadDataUrl, safeFilename } from '../features/export/exporters';
import { clearHistory, deleteHistory, listHistory, type HistoryItem } from '../features/history/db';
import { detectPlatform, isStandalone, promptInstall, useCanInstall } from '../features/pwa/install';
import { INSTALL_STEPS, type InstallPlatform } from '../features/pwa/installSteps';

type SwState = 'checking' | 'active' | 'none' | 'unsupported';

function formatWhen(ts: number): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ts));
}

export default function Apps() {
  usePageTitle('Aplikasi & riwayat');

  const canInstall = useCanInstall();
  const [platform, setPlatform] = useState<InstallPlatform>(() => detectPlatform());
  const [standalone, setStandalone] = useState(false);
  const [installMsg, setInstallMsg] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const [swState, setSwState] = useState<SwState>('checking');

  const [items, setItems] = useState<HistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);
  const [historyMsg, setHistoryMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    setStandalone(isStandalone());
    setOnline(typeof navigator === 'undefined' ? true : navigator.onLine);
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) {
      setSwState('unsupported');
      return;
    }
    let alive = true;
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        if (alive && !reg) setSwState('none');
      })
      .catch(() => {
        if (alive) setSwState('none');
      });
    navigator.serviceWorker.ready
      .then(() => {
        if (alive) setSwState('active');
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      setItems(await listHistory());
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const install = async () => {
    setInstallMsg(null);
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      setInstallMsg('Posea sedang dipasang di perangkatmu. Ikonnya akan muncul di layar utama atau daftar aplikasi.');
      setStandalone(true);
    } else if (outcome === 'dismissed') {
      setInstallMsg('Pemasangan dibatalkan. Kamu bisa memasangnya kapan saja lewat menu peramban.');
    } else {
      setInstallMsg('Peramban ini belum menawarkan pemasangan langsung. Ikuti langkah pemasangan di samping.');
    }
  };

  const downloadItem = (item: HistoryItem) => {
    downloadDataUrl(item.dataUrl, `${safeFilename(item.name, 'posea')}-pratinjau.jpg`);
    setHistoryMsg(`Pratinjau “${item.name}” diunduh sebagai JPEG.`);
  };

  const removeItem = async (item: HistoryItem) => {
    setBusyId(item.id);
    setHistoryMsg(null);
    try {
      await deleteHistory(item.id);
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      setHistoryMsg(`Riwayat “${item.name}” dihapus dari perangkat ini.`);
    } catch {
      setHistoryMsg('Riwayat gagal dihapus. Coba muat ulang halaman lalu hapus lagi.');
      await loadHistory();
    } finally {
      setBusyId(null);
    }
  };

  const removeAll = async () => {
    setHistoryMsg(null);
    try {
      await clearHistory();
      setItems([]);
      setConfirmClear(false);
      setHistoryMsg('Semua riwayat sudah dihapus dari perangkat ini.');
    } catch {
      setHistoryMsg('Riwayat gagal dihapus. Coba muat ulang halaman lalu coba lagi.');
    }
  };

  const swLabel: Record<SwState, string> = {
    checking: 'Memeriksa kesiapan mode luring…',
    active: 'Mode luring siap. Font, frame, dan aplikasi tersimpan di perangkat.',
    none: 'Mode luring aktif setelah halaman ini dimuat ulang sekali di hasil build (bukan mode pengembangan).',
    unsupported: 'Peramban ini belum mendukung service worker, jadi mode luring tidak tersedia.',
  };

  return (
    <div className="apps-page">
      <header className="page-head">
        <h1>
          Aplikasi &amp; <em>riwayat lokal.</em>
        </h1>
        <p>Pasang Posea ke layar utama, lihat status mode luring, dan kelola hasil yang tersimpan di peramban ini.</p>
      </header>

      <div className="apps-top">
        <section className="clay apps-install" aria-labelledby="apps-install-title">
          <div className="apps-install-head">
            <h2 id="apps-install-title">Pasang di perangkatmu</h2>
            <p>
              Setelah dipasang, Posea terbuka di jendela sendiri seperti aplikasi biasa. Semua fitur tetap berjalan di
              perangkat tanpa akun.
            </p>
          </div>

          <div className="segmented apps-tabs" role="group" aria-label="Pilih perangkat untuk petunjuk pemasangan">
            <button type="button" aria-pressed={platform === 'android'} onClick={() => setPlatform('android')}>
              <Smartphone aria-hidden="true" /> Android
            </button>
            <button type="button" aria-pressed={platform === 'ios'} onClick={() => setPlatform('ios')}>
              <Tablet aria-hidden="true" /> iPhone &amp; iPad
            </button>
            <button type="button" aria-pressed={platform === 'desktop'} onClick={() => setPlatform('desktop')}>
              <Monitor aria-hidden="true" /> Komputer
            </button>
          </div>

          <ol className="install-steps apps-page-steps">
            {INSTALL_STEPS[platform].map((step, i) => (
              <li key={step}>
                <span className="install-num" aria-hidden="true">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          <div className="apps-install-actions">
            {standalone ? (
              <span className="status-note is-ok">
                <Check aria-hidden="true" /> Posea sudah berjalan sebagai aplikasi terpasang.
              </span>
            ) : canInstall ? (
              <button type="button" className="btn btn-primary" onClick={install}>
                <CloudDownload aria-hidden="true" /> Pasang aplikasi
              </button>
            ) : (
              <span className="status-note">
                <ShieldCheck aria-hidden="true" />
                Tombol pasang muncul di Chrome atau Edge saat syarat pemasangan terpenuhi. Di iPhone, gunakan menu
                Bagikan di Safari.
              </span>
            )}
          </div>
          {installMsg && (
            <p className="status-note" role="status">
              <Info aria-hidden="true" /> {installMsg}
            </p>
          )}
        </section>

        <aside className="clay apps-facts" aria-label="Status aplikasi dan penyimpanan">
          <h2>Status di perangkat ini</h2>
          <ul className="apps-fact-list">
            <li>
              <span className={`fact-icon${online ? '' : ' is-offline'}`} aria-hidden="true">
                {online ? <Wifi /> : <WifiOff />}
              </span>
              <div>
                <strong>{online ? 'Terhubung ke internet' : 'Sedang offline'}</strong>
                <span>
                  {online
                    ? 'Koneksi tersedia. Posea tidak mengunggah foto meski online.'
                    : 'Tidak ada koneksi. Setelah halaman pernah dimuat, Posea tetap bisa dipakai.'}
                </span>
              </div>
            </li>
            <li>
              <span className="fact-icon" aria-hidden="true">
                <CloudDownload />
              </span>
              <div>
                <strong>Mode luring</strong>
                <span>{swLabel[swState]}</span>
              </div>
            </li>
            <li>
              <span className="fact-icon" aria-hidden="true">
                <Lock />
              </span>
              <div>
                <strong>Penyimpanan lokal</strong>
                <span>Riwayat dan draf masukan disimpan di IndexedDB peramban ini saja, tidak pernah dikirim ke server.</span>
              </div>
            </li>
          </ul>
        </aside>
      </div>

      <section className="history-section" aria-labelledby="history-title">
        <div className="history-head">
          <div>
            <h2 id="history-title">Riwayat di perangkat ini</h2>
            <p>
              Pratinjau JPEG (lebar maksimal 640 px) dari hasil yang pernah kamu buka di halaman Hasil. Maksimal 30
              entri; entri terlama terhapus otomatis saat batas tercapai. Unduhan resolusi penuh tetap dibuat dari
              halaman Hasil.
            </p>
          </div>
          <div className="history-head-actions">
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => void loadHistory()} disabled={historyLoading}>
              {historyLoading ? <span className="spinner" aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
              Muat ulang daftar
            </button>
            {items.length > 0 && !confirmClear && (
              <button type="button" className="btn btn-quiet btn-sm history-clear-btn" onClick={() => setConfirmClear(true)}>
                <Trash aria-hidden="true" /> Hapus semua
              </button>
            )}
          </div>
        </div>

        {confirmClear && (
          <div className="history-confirm clay-inset" role="alertdialog" aria-labelledby="clear-confirm-title" aria-describedby="clear-confirm-desc">
            <div>
              <strong id="clear-confirm-title">Hapus semua {items.length} riwayat?</strong>
              <p id="clear-confirm-desc">Tindakan ini tidak bisa diurungkan. Berkas yang sudah kamu unduh ke perangkat tidak ikut terhapus.</p>
            </div>
            <div className="history-confirm-actions">
              <button type="button" className="btn btn-danger-soft btn-sm" onClick={removeAll}>
                <Trash aria-hidden="true" /> Ya, hapus semua
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmClear(false)}>
                Batal
              </button>
            </div>
          </div>
        )}

        {historyMsg && (
          <p className="status-note" role="status">
            <Info aria-hidden="true" /> {historyMsg}
          </p>
        )}

        {historyLoading && items.length === 0 ? (
          <div className="history-loading" role="status">
            <span className="spinner" aria-hidden="true" /> Membaca riwayat dari perangkat…
          </div>
        ) : items.length === 0 ? (
          <div className="history-empty clay">
            <span className="history-empty-mark" aria-hidden="true">
              <Images />
            </span>
            <h3>Belum ada riwayat</h3>
            <p>Setiap kali kamu membuka halaman Hasil, pratinjau kecilnya tersimpan otomatis di sini.</p>
            <Link to="/setup" className="btn btn-secondary">
              <Camera aria-hidden="true" /> Mulai foto
            </Link>
          </div>
        ) : (
          <ul className="history-grid">
            {items.map((item) => (
              <li key={item.id} className="history-card clay-sm">
                <div className="history-thumb clay-inset">
                  <img src={item.dataUrl} alt={`Pratinjau ${item.name}`} loading="lazy" decoding="async" />
                </div>
                <div className="history-copy">
                  <strong className="history-name">{item.name}</strong>
                  <span className="history-meta">
                    {item.frameName} · {item.layoutName} · {item.poses} pose
                  </span>
                  <span className="history-meta mono">
                    {formatWhen(item.createdAt)} · {item.width}×{item.height} px
                  </span>
                </div>
                <div className="history-actions">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadItem(item)}>
                    <Download aria-hidden="true" /> Unduh pratinjau
                  </button>
                  <button
                    type="button"
                    className="btn btn-quiet btn-sm history-delete"
                    onClick={() => void removeItem(item)}
                    disabled={busyId === item.id}
                  >
                    {busyId === item.id ? <span className="spinner" aria-hidden="true" /> : <Trash aria-hidden="true" />}
                    Hapus
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <p className="history-foot">
          <FolderClock aria-hidden="true" /> Riwayat hanya ada di peramban ini. Menghapus data situs atau memakai peramban
          lain akan menghilangkannya.
        </p>
      </section>
    </div>
  );
}
