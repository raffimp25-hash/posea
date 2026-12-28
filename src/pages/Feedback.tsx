import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Info, Lock, Mail, Send } from 'lucide-react';
import { usePageTitle } from '../components/Logo';
import { BRAND } from '../config/brand';
import { saveOutbox } from '../features/history/db';

const TYPES = ['Saran fitur', 'Laporan masalah', 'Pujian', 'Lainnya'] as const;
type FeedbackType = (typeof TYPES)[number];

interface Draft {
  subject: string;
  body: string;
  mailto: string;
  saved: boolean;
}

interface FieldErrors {
  name?: string;
  contact?: string;
  message?: string;
}

export default function Feedback() {
  usePageTitle('Kirim masukan');

  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [type, setType] = useState<FeedbackType>('Saran fitur');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [draft, setDraft] = useState<Draft | null>(null);
  const [copyMsg, setCopyMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const copyRef = useRef<HTMLTextAreaElement>(null);

  const clearError = (key: keyof FieldErrors) => {
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const nextErrors: FieldErrors = {};
    if (name.trim().length < 2) nextErrors.name = 'Tulis nama atau panggilanmu, minimal 2 huruf.';
    if (contact.trim().length > 0 && contact.trim().length < 3) {
      nextErrors.contact = 'Kontak terlalu pendek. Isi email atau akun yang bisa dihubungi, atau kosongkan saja.';
    }
    if (message.trim().length < 10) nextErrors.message = 'Tulis pesan minimal 10 karakter supaya maksudmu jelas.';
    setErrors(nextErrors);
    if (nextErrors.name) {
      document.getElementById('fb-name')?.focus();
      return;
    }
    if (nextErrors.contact) {
      document.getElementById('fb-contact')?.focus();
      return;
    }
    if (nextErrors.message) {
      document.getElementById('fb-message')?.focus();
      return;
    }

    setBusy(true);
    setCopyMsg(null);
    const cleanName = name.trim();
    const cleanContact = contact.trim();
    const cleanMessage = message.trim();
    const subject = `[${BRAND.name}] ${type} dari ${cleanName}`;
    const body = [
      `Halo tim ${BRAND.name},`,
      '',
      `Jenis masukan: ${type}`,
      `Nama: ${cleanName}`,
      `Kontak: ${cleanContact || '(tidak dicantumkan)'}`,
      '',
      'Pesan:',
      cleanMessage,
      '',
      `Dikirim dari halaman Masukan ${BRAND.name}.`,
    ].join('\n');
    const mailto = `mailto:${BRAND.contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    let saved = false;
    try {
      const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `o-${Date.now()}`;
      await saveOutbox({
        id,
        createdAt: Date.now(),
        name: cleanName,
        contact: cleanContact,
        message: body,
        status: 'draft-email',
      });
      saved = true;
    } catch {
      saved = false;
    }

    setDraft({ subject, body, mailto, saved });
    setBusy(false);

    // Hand the draft to the device's mail app. Nothing is sent from this page.
    try {
      const a = document.createElement('a');
      a.href = mailto;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      // If the browser blocks the hand-off, the draft card below still offers the link and copy button.
    }
  };

  const copyDraft = async () => {
    if (!draft) return;
    const text = `Kepada: ${BRAND.contactEmail}\nSubjek: ${draft.subject}\n\n${draft.body}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopyMsg('Alamat, subjek, dan isi pesan disalin. Tempel di aplikasi surel atau aplikasi pesan.');
      return;
    } catch {
      // Clipboard API can be blocked by permissions; fall back to selecting the textarea.
    }
    const ta = copyRef.current;
    if (!ta) {
      setCopyMsg('Teks tidak bisa disalin otomatis. Pilih teks di kotak pesan lalu salin manual.');
      return;
    }
    ta.focus();
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    setCopyMsg(
      ok
        ? 'Alamat, subjek, dan isi pesan disalin. Tempel di aplikasi surel atau aplikasi pesan.'
        : 'Peramban memblokir penyalinan otomatis. Teks sudah dipilih — tekan Ctrl+C atau salin manual.',
    );
  };

  const sentAny = draft !== null;

  return (
    <div className="feedback-page">
      <header className="page-head">
        <h1>
          Ceritakan <em>yang kurang atau yang seru.</em>
        </h1>
        <p>
          Posea belum punya server formulir. Masukanmu disiapkan sebagai draf surel di perangkat, lalu diteruskan lewat
          aplikasi surel yang kamu pakai.
        </p>
      </header>

      <div className="feedback-grid">
        <form className="clay feedback-form" onSubmit={submit} noValidate aria-label="Formulir masukan">
          <div className="feedback-fields">
            <div className="field">
              <label className="field-label" htmlFor="fb-name">
                Nama atau panggilan
              </label>
              <input
                id="fb-name"
                className="input"
                value={name}
                maxLength={60}
                onChange={(e) => {
                  setName(e.target.value);
                  clearError('name');
                }}
                placeholder="Misalnya: Rani"
                autoComplete="given-name"
                aria-invalid={errors.name ? 'true' : undefined}
                aria-describedby={errors.name ? 'fb-name-error' : undefined}
                required
              />
              {errors.name && (
                <p className="field-error" id="fb-name-error" role="alert">
                  {errors.name}
                </p>
              )}
            </div>

            <div className="field">
              <label className="field-label" htmlFor="fb-contact">
                Kontak untuk dibalas <span className="field-optional">(opsional)</span>
              </label>
              <input
                id="fb-contact"
                className="input"
                value={contact}
                maxLength={120}
                onChange={(e) => {
                  setContact(e.target.value);
                  clearError('contact');
                }}
                placeholder="Email atau akun media sosial"
                autoComplete="email"
                aria-invalid={errors.contact ? 'true' : undefined}
                aria-describedby={errors.contact ? 'fb-contact-error' : 'fb-contact-hint'}
              />
              {errors.contact ? (
                <p className="field-error" id="fb-contact-error" role="alert">
                  {errors.contact}
                </p>
              ) : (
                <p className="field-hint" id="fb-contact-hint">
                  Isi kalau kamu ingin dibalas. Kontak tidak dikirim ke mana pun oleh halaman ini.
                </p>
              )}
            </div>

            <div className="field">
              <label className="field-label" htmlFor="fb-type">
                Jenis masukan
              </label>
              <select
                id="fb-type"
                className="select"
                value={type}
                onChange={(e) => setType(e.target.value as FeedbackType)}
              >
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="fb-message">
                Pesan
              </label>
              <textarea
                id="fb-message"
                className="textarea"
                value={message}
                maxLength={1500}
                onChange={(e) => {
                  setMessage(e.target.value);
                  clearError('message');
                }}
                placeholder="Ceritakan fitur yang kamu harapkan, masalah yang muncul, atau bagian yang paling kamu suka."
                aria-invalid={errors.message ? 'true' : undefined}
                aria-describedby={errors.message ? 'fb-message-error' : 'fb-message-hint'}
                required
              />
              {errors.message ? (
                <p className="field-error" id="fb-message-error" role="alert">
                  {errors.message}
                </p>
              ) : (
                <p className="field-hint" id="fb-message-hint">
                  Jangan sertakan data pribadi yang sensitif. Masalah teknis sebaiknya disertai nama peramban dan
                  perangkat.
                </p>
              )}
              <div className="input-meta">
                <span>Minimal 10 karakter</span>
                <span className="mono">{message.length}/1500</span>
              </div>
            </div>
          </div>

          <div className="feedback-submit">
            <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
              {busy ? <span className="spinner" aria-hidden="true" /> : <Send aria-hidden="true" />}
              {busy ? 'Menyiapkan draf…' : sentAny ? 'Siapkan draf lagi' : 'Siapkan draf surel'}
            </button>
            <p className="field-hint">
              Tombol ini tidak mengirim pesan dari halaman. Aplikasi surelmu akan terbuka dengan alamat{' '}
              <span className="mono">{BRAND.contactEmail}</span>.
            </p>
          </div>

          <div aria-live="polite">
            {draft && (
              <div className="feedback-draft clay-inset">
                <div className="feedback-draft-head">
                  <span className={`draft-icon${draft.saved ? ' is-ok' : ''}`} aria-hidden="true">
                    {draft.saved ? <Check /> : <Info />}
                  </span>
                  <div>
                    <h2>{draft.saved ? 'Draf tersimpan di perangkat ini' : 'Draf tidak bisa disimpan di perangkat'}</h2>
                    <p>
                      {draft.saved
                        ? 'Catatan draf disimpan lokal sebagai cadangan. Pesan tetap belum terkirim sampai kamu mengirimnya lewat aplikasi surel.'
                        : 'Penyimpanan lokal peramban tidak tersedia (mungkin mode privat). Kamu tetap bisa menyalin pesan di bawah lalu mengirimnya manual.'}
                    </p>
                  </div>
                </div>

                <div className="draft-address">
                  <span className="mono">Kepada</span>
                  <strong>{BRAND.contactEmail}</strong>
                </div>
                <div className="draft-address">
                  <span className="mono">Subjek</span>
                  <strong>{draft.subject}</strong>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="fb-draft-body">
                    Isi pesan
                  </label>
                  <textarea
                    ref={copyRef}
                    id="fb-draft-body"
                    className="textarea draft-body"
                    value={draft.body}
                    readOnly
                    rows={9}
                    onFocus={(e) => e.currentTarget.select()}
                  />
                </div>

                <div className="feedback-draft-actions">
                  <button type="button" className="btn btn-secondary" onClick={copyDraft}>
                    <Copy aria-hidden="true" /> Salin pesan
                  </button>
                  <a href={draft.mailto} className="btn btn-secondary">
                    <Mail aria-hidden="true" /> Buka lagi di aplikasi surel
                  </a>
                </div>

                {copyMsg && (
                  <p className="status-note is-ok" role="status">
                    <Check aria-hidden="true" /> {copyMsg}
                  </p>
                )}

                <p className="feedback-draft-note">
                  <Info aria-hidden="true" /> Kalau aplikasi surel tidak terbuka otomatis, salin pesan di atas lalu kirim
                  manual ke <span className="mono">{BRAND.contactEmail}</span>. Posea tidak bisa memastikan surel terkirim
                  karena pengiriman terjadi di luar halaman ini.
                </p>
              </div>
            )}
          </div>
        </form>

        <aside className="feedback-aside" aria-label="Cara kerja formulir">
          <div className="clay feedback-info">
            <h2>Bagaimana masukan ini bekerja</h2>
            <ol className="feedback-steps">
              <li>
                <span className="install-num" aria-hidden="true">
                  1
                </span>
                <span>Isi formulir. Tidak ada data yang dikirim ke server saat kamu menekan tombol.</span>
              </li>
              <li>
                <span className="install-num" aria-hidden="true">
                  2
                </span>
                <span>Posea menyimpan draf lokal, lalu membuka aplikasi surel dengan alamat tujuan dan isi pesan terisi.</span>
              </li>
              <li>
                <span className="install-num" aria-hidden="true">
                  3
                </span>
                <span>Kamu masih bisa memeriksa dan mengubah pesan di aplikasi surel sebelum menekan kirim.</span>
              </li>
            </ol>
            <div className="feedback-mail-box">
              <Mail aria-hidden="true" />
              <div>
                <span className="mono">Alamat tujuan</span>
                <strong>{BRAND.contactEmail}</strong>
              </div>
            </div>
            <p className="field-hint">
              Alamat ini masih berupa placeholder di <span className="mono">src/config/brand.ts</span>. Ganti dengan
              alamatmu sebelum dipakai publik.
            </p>
          </div>

          <div className="clay feedback-info feedback-privacy">
            <h2>
              <Lock aria-hidden="true" /> Soal privasi
            </h2>
            <p>
              Draf masukan disimpan di IndexedDB perangkat ini (maksimal 20 draf) supaya tidak hilang kalau aplikasi surel
              gagal terbuka. Kamu bisa membaca detailnya di{' '}
              <Link to="/privasi" className="link-quiet">
                halaman Privasi
              </Link>
              .
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
