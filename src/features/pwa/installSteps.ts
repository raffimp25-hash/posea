export type InstallPlatform = 'android' | 'ios' | 'desktop';

export const INSTALL_STEPS: Record<InstallPlatform, string[]> = {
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
