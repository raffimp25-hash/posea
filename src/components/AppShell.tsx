import { useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { Lock, Smartphone } from 'lucide-react';
import { Logo } from './Logo';
import { BRAND } from '../config/brand';

export const FLOW_STEPS = [
  { path: '/setup', label: 'Bingkai' },
  { path: '/shoot', label: 'Jepret' },
  { path: '/review', label: 'Periksa' },
  { path: '/decorate', label: 'Hias' },
  { path: '/result', label: 'Hasil' },
] as const;

function FlowSteps({ pathname }: { pathname: string }) {
  const current = Math.max(
    0,
    FLOW_STEPS.findIndex((s) => pathname.startsWith(s.path)),
  );
  return (
    <nav className="app-steps" aria-label="Langkah pengerjaan">
      <span className="app-step-mobile" aria-live="polite">
        <span className="mono">
          Langkah {current + 1}/{FLOW_STEPS.length}
        </span>
        <strong>{FLOW_STEPS[current].label}</strong>
      </span>
      <ol>
        {FLOW_STEPS.map((step, i) => {
          const state = i < current ? 'done' : i === current ? 'current' : 'todo';
          return (
            <li key={step.path} className={`app-step is-${state}`}>
              {state === 'done' ? (
                <Link to={step.path} className="app-step-btn">
                  <span className="app-step-dot">{i + 1}</span>
                  {step.label}
                </Link>
              ) : (
                <span className="app-step-btn" aria-current={state === 'current' ? 'step' : undefined}>
                  {state === 'current' && (
                    <motion.span
                      layoutId="app-step-pill"
                      className="app-step-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="app-step-dot">{i + 1}</span>
                  {step.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <motion.span
        className="app-progress"
        initial={false}
        animate={{ width: `${((current + 1) / FLOW_STEPS.length) * 100}%` }}
        transition={{ type: 'spring', stiffness: 190, damping: 26 }}
        aria-hidden="true"
      />
    </nav>
  );
}

export function AppLayout({ variant }: { variant: 'flow' | 'plain' }) {
  const location = useLocation();
  const isFlow = variant === 'flow';

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <header className={`app-header${isFlow ? ' is-flow' : ''}`}>
        <div className="wrap app-header-inner">
          <Logo />
          {isFlow ? (
            <FlowSteps pathname={location.pathname} />
          ) : (
            <nav className="app-plain-nav" aria-label="Navigasi halaman">
              <Link to="/" className="nav-link">
                Beranda
              </Link>
              <Link to="/apps" className="nav-link">
                Aplikasi
              </Link>
              <Link to="/poster" className="nav-link">
                Poster
              </Link>
              {location.pathname !== '/masukan' && (
                <Link to="/masukan" className="nav-link nav-link-quiet">
                  Masukan
                </Link>
              )}
            </nav>
          )}
          <div className="app-header-actions">
            {isFlow ? (
              <>
                <Link to="/apps" className="nav-link app-header-link">
                  Aplikasi &amp; riwayat
                </Link>
                <Link to="/apps" className="icon-btn app-header-icon" aria-label="Aplikasi dan riwayat">
                  <Smartphone />
                </Link>
              </>
            ) : (
              <Link to="/setup" className="btn btn-secondary btn-sm">
                Buka studio
              </Link>
            )}
          </div>
        </div>
      </header>

      <main id="konten" className="app-main" tabIndex={-1}>
        <div className="wrap">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: [0.22, 0.61, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </div>
      </main>

      <footer className="app-footer">
        <div className="wrap app-footer-inner">
          <span>
            © {new Date().getFullYear()} {BRAND.name}
          </span>
          <span className="app-footer-credit">
            Dibuat oleh <strong>{BRAND.creator}</strong> ·{' '}
            <a href={BRAND.creatorInstagramUrl} target="_blank" rel="noopener noreferrer">
              @{BRAND.creatorInstagram}
            </a>
          </span>
          <span className="app-footer-local">
            <Lock aria-hidden="true" /> Diproses di perangkatmu
          </span>
          <span className="app-footer-links">
            <Link to="/poster">Poster</Link>
            <Link to="/privasi">Privasi</Link>
            <Link to="/syarat">Syarat</Link>
            <Link to="/masukan">Masukan</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}

export default AppLayout;
