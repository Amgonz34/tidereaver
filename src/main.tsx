import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Self-hosted pixel fonts (bundled by Vite → work offline / in Electron).
import '@fontsource/press-start-2p'; // 8-bit display face for the logo + headers
import '@fontsource/pixelify-sans/400.css'; // readable pixel UI font
import '@fontsource/pixelify-sans/700.css';
import { App } from './ui/App';
import './ui/styles.css';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Root element #root not found');

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
