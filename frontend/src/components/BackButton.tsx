import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { App as NativeApp } from '@capacitor/app';
import { isNative } from '../utils/files';

/**
 * Android back button:
 * 1. an open sheet or file preview closes first;
 * 2. on any other screen, go to Home;
 * 3. on Home, send the app to the background (it stays open, like pressing Home).
 */
export function BackButton() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const path = useRef(pathname);
  path.current = pathname;

  useEffect(() => {
    if (!isNative()) return;
    const handle = NativeApp.addListener('backButton', () => {
      if (document.querySelector('.sheet-backdrop, [aria-label^="Preview "]')) {
        // Sheets and the preview already close on Escape.
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        return;
      }
      if (path.current !== '/dashboard') navigate('/dashboard', { replace: true });
      else void NativeApp.minimizeApp();
    });
    return () => { void handle.then(h => h.remove()); };
  }, [navigate]);

  return null;
}
