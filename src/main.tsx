import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { initInstallPrompt } from './features/pwa/install';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/landing.css';
import './styles/app.css';
import './styles/motion.css';
import './styles/liquid-glass.css';

initInstallPrompt();

// Auto-updating service worker; enabled only in production builds (devOptions.enabled is false).
registerSW({ immediate: true });

const host = document.getElementById('root');
if (!host) throw new Error('Elemen #root tidak ditemukan.');

createRoot(host).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
