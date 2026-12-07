import { useEffect, useSyncExternalStore } from 'react';
import type { ThemePreference } from '../domain/types';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function subscribeToSystemTheme(listener: () => void): () => void {
  const query = window.matchMedia(DARK_QUERY);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

function systemPrefersDark(): boolean {
  return window.matchMedia(DARK_QUERY).matches;
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean): 'light' | 'dark' {
  if (preference === 'system') return systemDark ? 'dark' : 'light';
  return preference;
}

/**
 * Applies the chosen theme to the document. Tokens swap under
 * `:root[data-theme='dark']`, and the browser chrome colour follows the page
 * ground so the status bar blends in.
 */
export function useTheme(preference: ThemePreference): 'light' | 'dark' {
  const systemDark = useSyncExternalStore(subscribeToSystemTheme, systemPrefersDark, () => false);
  const theme = resolveTheme(preference, systemDark);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    const ground = getComputedStyle(root).getPropertyValue('--ground').trim();
    if (ground) {
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', ground);
    }
  }, [theme]);

  return theme;
}
