import { sanitizeEntry, sanitizeSettings } from '../domain/sanitize';
import { sortEntries } from '../domain/stats';
import { DEFAULT_SETTINGS, type AppData, type Entry } from '../domain/types';

export const STORAGE_KEY = 'love-logs:v1';
export const STORAGE_VERSION = 1;

/** The slice of `Storage` the app uses, so tests can pass an in-memory stand-in. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createMemoryStorage(initial: Record<string, string> = {}): KeyValueStorage {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

/** `localStorage` when it works (it can throw in locked-down browsers), memory otherwise. */
export function browserStorage(): KeyValueStorage {
  try {
    const storage = window.localStorage;
    const probe = `${STORAGE_KEY}:probe`;
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return createMemoryStorage();
  }
}

export function emptyAppData(): AppData {
  return { entries: [], settings: { ...DEFAULT_SETTINGS } };
}

/**
 * Reads the saved data. It never throws: anything unreadable is dropped, and a
 * blob that cannot be parsed at all is moved aside (not overwritten) so it can
 * still be recovered by hand.
 */
export function loadAppData(storage: KeyValueStorage): AppData {
  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return emptyAppData();
  }
  if (raw === null) return emptyAppData();

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    quarantine(storage, raw);
    return emptyAppData();
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    quarantine(storage, raw);
    return emptyAppData();
  }

  const record = parsed as Record<string, unknown>;
  const seen = new Set<string>();
  const entries: Entry[] = [];
  for (const candidate of Array.isArray(record.entries) ? record.entries : []) {
    const entry = sanitizeEntry(candidate);
    if (entry && !seen.has(entry.id)) {
      seen.add(entry.id);
      entries.push(entry);
    }
  }
  return { entries: sortEntries(entries), settings: sanitizeSettings(record.settings) };
}

/** Returns false when the browser refused the write (quota, private mode). */
export function saveAppData(storage: KeyValueStorage, data: AppData): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, ...data }));
    return true;
  } catch {
    return false;
  }
}

function quarantine(storage: KeyValueStorage, raw: string): void {
  try {
    storage.setItem(`${STORAGE_KEY}:unreadable`, raw);
  } catch {
    /* nothing more we can do */
  }
}
