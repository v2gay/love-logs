import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { isMood, type Mood } from './domain/types';

/**
 * A tiny hash router. Hash URLs need no server configuration, so the built app
 * can be hosted anywhere, including a sub-path or a plain file server.
 */

export type Route =
  | { name: 'home' }
  | { name: 'timeline' }
  | { name: 'insights' }
  | { name: 'settings' }
  | { name: 'new'; mood?: Mood; at?: string }
  | { name: 'detail'; id: string }
  | { name: 'edit'; id: string }
  | { name: 'not-found' };

export const paths = {
  home: '#/',
  timeline: '#/timeline',
  insights: '#/insights',
  settings: '#/settings',
  newEntry(preset: { mood?: Mood; at?: string } = {}): string {
    const query = new URLSearchParams();
    if (preset.mood) query.set('mood', preset.mood);
    if (preset.at) query.set('at', preset.at);
    const text = query.toString();
    return `#/entry/new${text ? `?${text}` : ''}`;
  },
  detail: (id: string) => `#/entry/${encodeURIComponent(id)}`,
  edit: (id: string) => `#/entry/${encodeURIComponent(id)}/edit`,
};

export function parseHash(hash: string): Route {
  const [rawPath = '', rawQuery = ''] = hash.replace(/^#/, '').split('?');
  const segments = rawPath.split('/').filter(Boolean);
  const [first, second, third] = segments;

  if (segments.length === 0) return { name: 'home' };
  if (segments.length === 1) {
    if (first === 'timeline') return { name: 'timeline' };
    if (first === 'insights') return { name: 'insights' };
    if (first === 'settings') return { name: 'settings' };
  }
  if (first === 'entry' && second) {
    if (second === 'new' && segments.length === 2) {
      const query = new URLSearchParams(rawQuery);
      const mood = query.get('mood');
      const at = query.get('at');
      return {
        name: 'new',
        ...(isMood(mood) ? { mood } : {}),
        ...(at && !Number.isNaN(Date.parse(at)) ? { at } : {}),
      };
    }
    const id = safeDecode(second);
    if (segments.length === 2) return { name: 'detail', id };
    if (segments.length === 3 && third === 'edit') return { name: 'edit', id };
  }
  return { name: 'not-found' };
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

// ── navigation state ────────────────────────────────────────────────────────

type NavigationKind = 'push' | 'replace' | 'pop';

const listeners = new Set<() => void>();
let lastNavigation: NavigationKind = 'push';

/** How many entries of this app sit behind the current one in the session history. */
function historyIndex(): number {
  const state = window.history.state as { idx?: unknown } | null;
  return typeof state?.idx === 'number' ? state.idx : 0;
}

function notify(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onPop = () => {
    lastNavigation = 'pop';
    listener();
  };
  window.addEventListener('popstate', onPop);
  window.addEventListener('hashchange', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', onPop);
    window.removeEventListener('hashchange', listener);
  };
}

export function navigate(hash: string, options: { replace?: boolean } = {}): void {
  if (hash === window.location.hash || (hash === '#/' && window.location.hash === '')) return;
  if (options.replace) {
    lastNavigation = 'replace';
    window.history.replaceState({ idx: historyIndex() }, '', hash);
  } else {
    lastNavigation = 'push';
    window.history.pushState({ idx: historyIndex() + 1 }, '', hash);
  }
  notify();
}

/** Goes back when this app has history to go back to; otherwise replaces with `fallback`. */
export function goBack(fallback: string): void {
  if (historyIndex() > 0) {
    window.history.back();
  } else {
    navigate(fallback, { replace: true });
  }
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => '',
  );
  return useMemo(() => parseHash(hash), [hash]);
}

// ── scroll and links ────────────────────────────────────────────────────────

const scrollPositions = new Map<string, number>();

/**
 * A new screen starts at the top; going back returns to where you were. Call it
 * once from the app shell.
 */
export function useScrollRestoration(): void {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => '',
  );
  useEffect(() => {
    const restore = lastNavigation === 'pop' ? scrollPositions.get(hash) : undefined;
    window.scrollTo(0, restore ?? 0);
    const onScroll = () => scrollPositions.set(hash, window.scrollY);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [hash]);
}

/**
 * Plain `<a href="#/…">` links are routed through `navigate`, so every move is
 * recorded in the in-app history index. Modified clicks keep their native meaning.
 */
export function useLinkInterception(): void {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.('a[href]');
      if (!anchor || anchor.getAttribute('target') === '_blank' || anchor.hasAttribute('download')) return;
      const href = anchor.getAttribute('href');
      if (!href?.startsWith('#/')) return;
      event.preventDefault();
      navigate(href);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
}
