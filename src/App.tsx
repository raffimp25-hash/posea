import { useEffect, type ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { Toaster } from 'sonner';
import { AppLayout } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LiquidGlassBackdrop } from './components/LiquidGlassWebGL';
import { BRAND } from './config/brand';
import Apps from './pages/Apps';
import Bareng from './pages/Bareng';
import Blur from './pages/Blur';
import Decorate from './pages/Decorate';
import Feedback from './pages/Feedback';
import Landing from './pages/Landing';
import Ldr from './pages/Ldr';
import { Privacy, Terms } from './pages/Legal';
import NotFound from './pages/NotFound';
import Poster from './pages/Poster';
import Result from './pages/Result';
import Review from './pages/Review';
import Setup from './pages/Setup';
import Shoot from './pages/Shoot';

function RouteChrome({ children }: { children: ReactNode }) {
  const location = useLocation();
  useEffect(() => {
    // Keep screen readers oriented after a route change, mirroring the URL hash.
    const title = document.title || BRAND.name;
    const main = document.getElementById('konten');
    if (main) main.setAttribute('aria-label', title);
    void location.pathname;
  }, [location.pathname]);
  return <>{children}</>;
}

/** A hash-router-safe skip link: plain #id anchors would be parsed as routes. */
function SkipLink() {
  const focusMain = () => {
    const main = document.getElementById('konten');
    if (!main) return;
    main.focus({ preventScroll: false });
    main.scrollIntoView({ block: 'start' });
  };
  return (
    <button type="button" className="skip-link" onClick={focusMain}>
      Langsung ke konten
    </button>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <LiquidGlassBackdrop />
        <HashRouter>
        <SkipLink />
        <RouteChrome>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/setup" element={<AppLayout variant="flow" />}>
              <Route index element={<Setup />} />
            </Route>
            <Route path="/shoot" element={<AppLayout variant="flow" />}>
              <Route index element={<Shoot />} />
            </Route>
            <Route path="/review" element={<AppLayout variant="flow" />}>
              <Route index element={<Review />} />
            </Route>
            <Route path="/decorate" element={<AppLayout variant="flow" />}>
              <Route index element={<Decorate />} />
            </Route>
            <Route path="/result" element={<AppLayout variant="flow" />}>
              <Route index element={<Result />} />
            </Route>
            <Route path="/apps" element={<AppLayout variant="plain" />}>
              <Route index element={<Apps />} />
            </Route>
            <Route path="/blur" element={<AppLayout variant="plain" />}>
              <Route index element={<Blur />} />
            </Route>
            <Route path="/bareng" element={<AppLayout variant="plain" />}>
              <Route index element={<Bareng />} />
            </Route>
            <Route path="/ldr" element={<AppLayout variant="plain" />}>
              <Route index element={<Ldr />} />
            </Route>
            <Route path="/masukan" element={<AppLayout variant="plain" />}>
              <Route index element={<Feedback />} />
            </Route>
            <Route path="/poster" element={<AppLayout variant="plain" />}>
              <Route index element={<Poster />} />
            </Route>
            <Route path="/privasi" element={<AppLayout variant="plain" />}>
              <Route index element={<Privacy />} />
            </Route>
            <Route path="/syarat" element={<AppLayout variant="plain" />}>
              <Route index element={<Terms />} />
            </Route>
            <Route path="/beranda" element={<Navigate to="/" replace />} />
            <Route path="*" element={<AppLayout variant="plain" />}>
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </RouteChrome>
        <Toaster
          position="bottom-center"
          theme="light"
          offset={20}
          gap={10}
          toastOptions={{ className: 'posea-toast', duration: 3200 }}
        />
        </HashRouter>
      </MotionConfig>
    </ErrorBoundary>
  );
}
