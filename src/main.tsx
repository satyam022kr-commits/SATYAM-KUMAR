import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { Capacitor } from '@capacitor/core';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// Capture beforeinstallprompt early so Android Chrome never misses the install event
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    (window as unknown as { __ssaDeferredInstallPrompt?: Event }).__ssaDeferredInstallPrompt = e;
    window.dispatchEvent(new CustomEvent('ssa:pwa-installable'));
  });
}

// Mount the React application first so initialization is never blocked by service worker setup
createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

function initializeServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  // Never register a web service worker inside the installed Capacitor Android APK WebView
  if (Capacitor.isNativePlatform()) return;

  // In development preview, remove any stale dev-sw registration left behind by older sessions
  if (import.meta.env.DEV) {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        registrations.forEach((registration) => {
          const scriptUrl =
            registration.active?.scriptURL ||
            registration.installing?.scriptURL ||
            registration.waiting?.scriptURL ||
            '';
          if (scriptUrl.includes('dev-sw') || scriptUrl.includes('@vite-plugin-pwa')) {
            registration.unregister().catch(() => {});
          }
        });
      })
      .catch(() => {});
    return;
  }

  // In production web / Android Chrome, register only after the window and app finish loading
  if (import.meta.env.PROD) {
    const startRegistration = () => {
      try {
        registerSW({
          immediate: true,
          onRegisterError(error) {
            console.warn('Service worker registration failed:', error);
          },
        });
      } catch (err) {
        console.warn('Service worker registration skipped:', err);
      }
    };

    if (document.readyState === 'complete') {
      startRegistration();
    } else {
      window.addEventListener('load', startRegistration, { once: true });
    }
  }
}

initializeServiceWorker();
