import { mergeEntries, type MergeResult } from '../domain/backup';
import { newId } from '../domain/random';
import { normalizeDraft, sanitizeSettings } from '../domain/sanitize';
import { sortEntries } from '../domain/stats';
import type { AppData, Entry, EntryDraft, Settings } from '../domain/types';
import { emptyAppData, loadAppData, saveAppData, type KeyValueStorage } from './persistence';

export interface Store {
  getState(): AppData;
  subscribe(listener: () => void): () => void;
  /** False after a write the browser refused; the data then lives in memory only. */
  isPersisted(): boolean;
  addEntry(draft: EntryDraft): Entry;
  updateEntry(id: string, draft: EntryDraft): Entry | null;
  deleteEntry(id: string): boolean;
  mergeEntries(incoming: readonly Entry[]): MergeResult;
  /** Removes every entry and keeps the preferences. */
  eraseEntries(): void;
  updateSettings(patch: Partial<Settings>): void;
  /** Removes entries and preferences, including the passcode. */
  resetAll(): void;
}

export interface StoreOptions {
  now?: () => Date;
  makeId?: () => string;
}

export function createStore(storage: KeyValueStorage, options: StoreOptions = {}): Store {
  const now = options.now ?? (() => new Date());
  const makeId = options.makeId ?? newId;
  const listeners = new Set<() => void>();
  let state: AppData = loadAppData(storage);
  let persisted = true;

  function commit(next: AppData): void {
    state = next;
    persisted = saveAppData(storage, state);
    listeners.forEach((listener) => listener());
  }

  return {
    getState: () => state,

    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },

    isPersisted: () => persisted,

    addEntry(draft) {
      const stamp = now().toISOString();
      const entry: Entry = { id: makeId(), ...normalizeDraft(draft), createdAt: stamp, updatedAt: stamp };
      commit({ ...state, entries: sortEntries([entry, ...state.entries]) });
      return entry;
    },

    updateEntry(id, draft) {
      const current = state.entries.find((entry) => entry.id === id);
      if (!current) return null;
      const entry: Entry = { ...current, ...normalizeDraft(draft), updatedAt: now().toISOString() };
      commit({ ...state, entries: sortEntries(state.entries.map((e) => (e.id === id ? entry : e))) });
      return entry;
    },

    deleteEntry(id) {
      if (!state.entries.some((entry) => entry.id === id)) return false;
      commit({ ...state, entries: state.entries.filter((entry) => entry.id !== id) });
      return true;
    },

    mergeEntries(incoming) {
      const result = mergeEntries(state.entries, incoming);
      if (result.added > 0 || result.updated > 0) commit({ ...state, entries: result.entries });
      return result;
    },

    eraseEntries() {
      commit({ ...state, entries: [] });
    },

    updateSettings(patch) {
      commit({ ...state, settings: sanitizeSettings({ ...state.settings, ...patch }) });
    },

    resetAll() {
      commit(emptyAppData());
    },
  };
}
