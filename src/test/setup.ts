import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';

/**
 * jsdom has no `matchMedia`. This stand-in reports "light" unless a test calls
 * `setSystemDark(true)`, and notifies listeners like a real media query list.
 */
type Listener = (event: { matches: boolean; media: string }) => void;
const mediaListeners = new Set<{ query: string; listener: Listener }>();
let systemDark = false;

function matches(query: string): boolean {
  if (query.includes('prefers-color-scheme: dark')) return systemDark;
  return false;
}

export function setSystemDark(value: boolean): void {
  systemDark = value;
  mediaListeners.forEach(({ query, listener }) => listener({ matches: matches(query), media: query }));
}

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  configurable: true,
  value: (query: string) => ({
    get matches() {
      return matches(query);
    },
    media: query,
    onchange: null,
    addEventListener: (_: string, listener: Listener) => mediaListeners.add({ query, listener }),
    removeEventListener: (_: string, listener: Listener) => {
      mediaListeners.forEach((item) => {
        if (item.listener === listener) mediaListeners.delete(item);
      });
    },
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

window.scrollTo = () => undefined;

beforeEach(() => {
  systemDark = false;
  window.localStorage.clear();
  window.location.hash = '';
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.lang = 'en';
});

afterEach(() => {
  cleanup();
});
