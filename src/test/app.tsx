import { render, screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { App } from '../app/App';
import { DEFAULT_SETTINGS, type Entry, type Settings } from '../domain/types';
import { STORAGE_KEY, createMemoryStorage, type KeyValueStorage } from '../state/persistence';
import { createStore, type Store } from '../state/store';

/** Monday 7 December 2026, 21:30 local time: the "now" every app test runs at. */
export const NOW = new Date(2026, 11, 7, 21, 30);

interface RenderAppOptions {
  entries?: Entry[];
  settings?: Partial<Settings>;
  /** Where the app opens, e.g. `#/timeline`. */
  hash?: string;
  storage?: KeyValueStorage;
  /** What time it is; `NOW` unless a test cares about the hour. */
  now?: Date;
}

export interface RenderedApp {
  store: Store;
  storage: KeyValueStorage;
  user: UserEvent;
}

/**
 * Mounts the whole app on an in-memory store at a pinned time, inside a `#root`
 * element like the real page has (modal layers make it inert).
 */
export function renderApp({
  entries = [],
  settings = {},
  hash = '#/',
  storage,
  now = NOW,
}: RenderAppOptions = {}): RenderedApp {
  const backing =
    storage ??
    createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ version: 1, entries, settings: { ...DEFAULT_SETTINGS, ...settings } }),
    });
  let nextId = 0;
  const store = createStore(backing, { now: () => now, makeId: () => `new-${++nextId}` });

  window.history.replaceState({ idx: 0 }, '', hash);
  const root = document.createElement('div');
  root.id = 'root';
  document.body.append(root);

  const user = userEvent.setup();
  render(<App store={store} now={() => now} />, { container: root });
  return { store, storage: backing, user };
}

/** Taps a passcode on the on-screen keypad. */
export async function enterPin(user: UserEvent, pin: string): Promise<void> {
  for (const digit of pin) await user.click(screen.getByRole('button', { name: digit }));
}
