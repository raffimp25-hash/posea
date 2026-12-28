import { Link } from 'react-router-dom';
import { ArrowRight, Info } from 'lucide-react';
import { usePageTitle } from '../components/Logo';
import { BRAND } from '../config/brand';

function LegalShell({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  return (
    <div className="legal-page">
      <header className="page-head">
        <h1>{title}</h1>
        <p>{lead}</p>
      </header>
      <div className="legal-layout">
        <article className="clay legal-card">{children}</article>
        <aside className="legal-aside" aria-label="Informasi dokumen">
          <div className="clay-sm legal-meta">
            <span className="mono">Terakhir diperbarui</span>
            <strong>{BRAND.updatedLabel}</strong>
            <p>
              Ditulis dengan bahasa sehari-hari. Kalau ada yang belum jelas, kirim pertanyaan lewat halaman Masukan atau
              surel ke <span className="mono">{BRAND.contactEmail}</span>.
            </p>
          </div>
          <nav className="legal-links" aria-label="Dokumen lain">
            <Link to="/privasi" className="link-quiet">
              Kebijakan privasi <ArrowRight aria-hidden="true" />
            </Link>
            <Link to="/syarat" className="link-quiet">
              Syarat pemakaian <ArrowRight aria-hidden="true" />
            </Link>
            <Link to="/masukan" className="link-quiet">
              Kirim masukan <ArrowRight aria-hidden="true" />
            </Link>
          </nav>
        </aside>
      </div>
    </div>
  );
}

export function Privacy() {
  usePageTitle('Kebijakan privasi');
  return (
    <LegalShell
      title="Kebijakan privasi"
      lead="Ringkasnya: Posea bekerja di perangkatmu. Foto, hiasan, dan pesan masukan tidak dikirim ke server kami karena memang tidak ada server yang menerimanya."
    >
      <section>
        <h2>1. Data apa yang diproses</h2>
        <p>Saat kamu memakai Posea, peramban memproses data berikut di perangkatmu sendiri:</p>
        <ul>
          <li>Gambar dari kamera atau berkas yang kamu pilih dari galeri.</li>
          <li>Frame PNG yang kamu unggah sebagai frame sendiri.</li>
          <li>Pilihan bingkai, warna kertas, filter, judul, lagu, stiker, teks, dan nama berkas.</li>
        </ul>
        <p>
          Semua pengolahan itu berjalan di kanvas dan Web Worker peramban. Tidak ada foto atau hiasan yang dikirim ke
          server Posea, layanan analitik, atau pihak ketiga lainnya.
        </p>
      </section>

      <section>
        <h2>2. Izin kamera</h2>
        <p>
          Kamera hanya diminta setelah kamu menekan tombol “Nyalakan kamera” dan memberi izin di peramban. Pratinjau
          kamera tampil di layar untuk kamu jepret; Posea tidak merekam video dan tidak mengirim gambar apa pun. Kamu bisa
          mencabut izin kamera kapan saja lewat pengaturan situs di peramban.
        </p>
      </section>

      <section>
        <h2>3. Yang disimpan di perangkat</h2>
        <ul>
          <li>
            <strong>Riwayat (IndexedDB, basis data lokal “posea-local”).</strong> Setiap kali halaman Hasil selesai
            digambar, Posea menyimpan pratinjau JPEG berlebar maksimal 640 px beserta nama berkas, nama frame, bentuk,
            jumlah pose, dan waktu pembuatan. Maksimal 30 entri; entri terlama dihapus otomatis.
          </li>
          <li>
            <strong>Draf masukan (IndexedDB).</strong> Saat kamu mengirim formulir Masukan, draf surel disimpan lokal
            sebagai cadangan (maksimal 20 draf) sebelum aplikasi surel dibuka.
          </li>
          <li>
            <strong>Cache mode luring (Cache Storage).</strong> Service worker menyimpan berkas aplikasi, font, ikon,
            frame, stiker, dan foto demo supaya Posea bisa dibuka tanpa koneksi.
          </li>
          <li>
            <strong>Sesi aktif (memori tab).</strong> Pilihan studio dan foto yang sedang dikerjakan hanya hidup selama
            tab terbuka. Memuat ulang halaman atau menutup tab akan menghapus sesi aktif, kecuali riwayat yang sudah
            tersimpan.
          </li>
        </ul>
      </section>

      <section>
        <h2>4. Yang tidak dilakukan</h2>
        <ul>
          <li>Tidak ada unggahan foto ke server.</li>
          <li>Tidak ada akun, profil pengguna, atau login.</li>
          <li>Tidak ada cookie iklan, pelacak pihak ketiga, atau analitik.</li>
          <li>Tidak ada penjualan atau pembagian data ke pihak lain.</li>
        </ul>
      </section>

      <section>
        <h2>5. Berbagi dan aplikasi surel</h2>
        <p>
          Tombol “Bagikan hasil” memakai fitur berbagi sistem operasi lewat peramban. Berkas diserahkan ke aplikasi yang
          kamu pilih di menu berbagi; Posea tidak mengetahui ke mana berkas itu dikirim. Formulir Masukan membuka aplikasi
          surel dengan alamat tujuan dan isi pesan yang sudah terisi. Pengiriman surel sepenuhnya terjadi di penyedia surel
          yang kamu pakai, di luar kendali Posea.
        </p>
      </section>

      <section>
        <h2>6. Aset pihak ketiga</h2>
        <p>
          Semua aset dibundel ke dalam aplikasi, jadi tidak ada permintaan langsung ke layanan pihak ketiga saat Posea
          berjalan. Kreditnya: foto demo dari Pexels, ikon dari Lucide, dan huruf Fraunces, Plus Jakarta Sans, serta IBM
          Plex Mono lewat paket Fontsource. Lisensi masing-masing aset tetap milik pembuatnya.
        </p>
      </section>

      <section>
        <h2>7. Cara menghapus data</h2>
        <ul>
          <li>Buka halaman Aplikasi &amp; riwayat, lalu hapus satu per satu atau pilih “Hapus semua”.</li>
          <li>Hapus data situs untuk alamat Posea di pengaturan peramban untuk membersihkan IndexedDB dan Cache Storage sekaligus.</li>
          <li>Memakai mode privat/penyamaran membuat data lokal hilang saat jendela ditutup, meski fitur tertentu bisa terbatas.</li>
        </ul>
      </section>

      <section>
        <h2>8. Perubahan dan kontak</h2>
        <p>
          Kalau cara kerja Posea berubah, halaman ini akan diperbarui dan tanggal di samping ikut berubah. Pertanyaan
          tentang privasi bisa dikirim ke <span className="mono">{BRAND.contactEmail}</span> atau lewat halaman Masukan.
          Alamat surel tersebut saat ini masih berupa placeholder yang bisa diganti pemilik proyek di berkas konfigurasi
          merek.
        </p>
      </section>
    </LegalShell>
  );
}

export function Terms() {
  usePageTitle('Syarat pemakaian');
  return (
    <LegalShell
      title="Syarat pemakaian"
      lead="Aturan sederhana memakai Posea: pakai dengan wajar, hanya foto milikmu atau yang boleh kamu pakai, dan ingat bahwa hasil tersimpan di perangkatmu sendiri."
    >
      <section>
        <h2>1. Menerima syarat</h2>
        <p>
          Dengan membuka dan memakai Posea, kamu dianggap setuju dengan syarat di halaman ini. Kalau tidak setuju, jangan
          gunakan aplikasinya. Posea adalah aplikasi web photobooth gratis tanpa akun.
        </p>
      </section>

      <section>
        <h2>2. Foto dan hasil karyamu</h2>
        <ul>
          <li>Kamu tetap memegang hak atas foto yang kamu jepret atau unggah, dan atas hasil akhir yang kamu buat.</li>
          <li>
            Kamu bertanggung jawab memastikan bahwa kamu berhak memakai foto tersebut, termasuk foto orang lain yang
            muncul di dalamnya.
          </li>
          <li>
            Frame, stiker, templat, dan kode Posea adalah karya pembuat Posea. Kamu boleh memakainya untuk keperluan
            pribadi dan hasil fotomu, tetapi tidak boleh menjual ulang atau mengklaimnya sebagai karyamu sendiri.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Penggunaan yang tidak diperbolehkan</h2>
        <p>Kamu tidak boleh memakai Posea untuk membuat atau menyebarkan konten yang:</p>
        <ul>
          <li>melanggar hukum yang berlaku di Indonesia atau di wilayahmu;</li>
          <li>melecehkan, mengancam, menipu, atau merugikan orang lain;</li>
          <li>melanggar hak kekayaan intelektual, privasi, atau hak lain milik orang lain;</li>
          <li>menyamar sebagai orang lain atau lembaga lain dengan maksud menyesatkan.</li>
        </ul>
      </section>

      <section>
        <h2>4. Ketersediaan dan batasan</h2>
        <ul>
          <li>Aplikasi disediakan “apa adanya” dan “sebagaimana tersedia”, tanpa jaminan bebas galat atau cocok untuk tujuan tertentu.</li>
          <li>
            Berbagai fitur bergantung pada peramban dan perangkatmu, misalnya izin kamera, berbagi berkas, pemasangan PWA,
            dan mode luring. Kamu bisa memeriksa dukungannya di halaman Aplikasi &amp; riwayat.
          </li>
          <li>
            Hasil cetak bergantung pada printer, kertas, dan pengaturan skala. Kami menyarankan mencetak lembar 4×6 pada
            kertas 10×15 cm tanpa skala tambahan, tetapi tidak menjamin hasil fisik tertentu.
          </li>
        </ul>
      </section>

      <section>
        <h2>5. Data lokal dan kehilangan hasil</h2>
        <p>
          Karena tidak ada server penyimpanan, riwayat dan sesi aktif hanya ada di perangkatmu. Menghapus data situs,
          memakai peramban lain, atau membersihkan penyimpanan bisa menghilangkan riwayat dan foto yang belum diunduh.
          Simpan berkas yang penting ke perangkatmu.
        </p>
      </section>

      <section>
        <h2>6. Batasan tanggung jawab</h2>
        <p>
          Sejauh diizinkan oleh hukum yang berlaku, pembuat Posea tidak bertanggung jawab atas kerugian langsung maupun
          tidak langsung yang timbul dari pemakaian atau ketidakmampuan memakai aplikasi, termasuk kehilangan data lokal,
          hasil cetak yang tidak sesuai, atau penyalahgunaan aplikasi oleh pengguna lain.
        </p>
      </section>

      <section>
        <h2>7. Aset pihak ketiga dan afiliasi</h2>
        <p>
          Posea memakai foto demo dari Pexels, ikon dari Lucide, dan huruf dari Fontsource. Posea bukan produk resmi
          Pexels, Lucide, atau Fontsource, dan tidak berafiliasi dengan merek photobooth lain yang mungkin memiliki
          kemiripan gaya. Nama “Posea” saat ini adalah nama kerja yang bisa diganti oleh pemilik proyek.
        </p>
      </section>

      <section>
        <h2>8. Perubahan dan hukum yang berlaku</h2>
        <p>
          Syarat ini dapat diperbarui sewaktu-waktu; tanggal pembaruan tercantum di samping. Syarat ini diatur oleh hukum
          Republik Indonesia. Kalau ada sengketa, para pihak diharapkan menyelesaikannya dengan musyawarah terlebih
          dahulu. Pertanyaan bisa dikirim ke <span className="mono">{BRAND.contactEmail}</span>.
        </p>
      </section>

      <p className="legal-footnote">
        <Info aria-hidden="true" /> Halaman ini ditulis sederhana dan bukan merupakan nasihat hukum. Sesuaikan isinya
        dengan kondisi dan domisili pemilik proyek sebelum dipublikasikan secara luas.
      </p>
    </LegalShell>
  );
}
