// ============================================================================
// ENTRY POINT - WMS E-commerce Frontend
// ============================================================================

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import '@styles/index.css';

// Registro de Service Worker para PWA (opcional)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // SW opcional - ignorar errores
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);