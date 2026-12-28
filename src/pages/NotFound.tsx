import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { usePageTitle } from '../components/Logo';

export default function NotFound() {
  usePageTitle('Halaman tidak ditemukan');
  return (
    <div className="notfound-page clay">
      <span className="notfound-mark" aria-hidden="true">
        <Compass />
      </span>
      <h1>
        Alamat ini tidak ada <em>di studio.</em>
      </h1>
      <p>
        Mungkin tautannya salah ketik atau halamannya sudah dipindahkan. Mulai lagi dari beranda atau langsung buka
        studio untuk memilih bingkai.
      </p>
      <div className="notfound-actions">
        <Link to="/setup" className="btn btn-primary btn-lg">
          Buka studio
        </Link>
        <Link to="/" className="btn btn-secondary btn-lg">
          <ArrowLeft aria-hidden="true" /> Kembali ke beranda
        </Link>
      </div>
    </div>
  );
}
