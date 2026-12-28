import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Info, RefreshCw } from 'lucide-react';
import { BRAND } from '../config/brand';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/** Catches render crashes so a blank screen never leaves people guessing. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Posea] Render error', error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="crash-screen">
        <div className="clay crash-card" role="alert">
          <span className="crash-mark" aria-hidden="true">
            <Info />
          </span>
          <h1>
            Ada yang tersangkut di <em>{BRAND.name}.</em>
          </h1>
          <p>
            Halaman ini gagal ditampilkan. Foto dan riwayat yang sudah tersimpan di perangkat tidak terpengaruh. Muat
            ulang halaman untuk mencoba lagi.
          </p>
          <div className="crash-actions">
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              <RefreshCw aria-hidden="true" /> Muat ulang halaman
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                window.location.hash = '#/';
                window.location.reload();
              }}
            >
              Kembali ke beranda
            </button>
          </div>
          <p className="crash-detail mono">{error.message.slice(0, 220)}</p>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
