import { useSyncExternalStore } from 'react';

let current: readonly string[] = [];

/** The browser's preferred languages, most preferred first. The same array while nothing changed. */
function snapshot(): readonly string[] {
  const next = navigator.languages.length > 0 ? navigator.languages : navigator.language ? [navigator.language] : [];
  if (next.length !== current.length || next.some((tag, index) => tag !== current[index])) current = [...next];
  return current;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('languagechange', onChange);
  return () => window.removeEventListener('languagechange', onChange);
}

/**
 * The browser's language list, kept current: changing the browser's language
 * while the app is open updates "Automatic" without a reload.
 */
export function useBrowserLanguages(): readonly string[] {
  return useSyncExternalStore(subscribe, snapshot);
}
