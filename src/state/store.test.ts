import { describe, expect, it, vi } from 'vitest';
import type { EntryDraft } from '../domain/types';
import { local, makeEntry } from '../test/factories';
import { STORAGE_KEY, createMemoryStorage, loadAppData, type KeyValueStorage } from './persistence';
import { createStore } from './store';

const draft = (overrides: Partial<EntryDraft> = {}): EntryDraft => ({
  at: local(2026, 12, 5, 22).toISOString(),
  mood: 'cozy',
  durationMin: 30,
  rating: 4,
  protection: 'used',
  place: 'Home',
  partner: 'Alex',
  note: 'A quiet night.',
  ...overrides,
});

function setup(initial?: Record<string, string>) {
  const storage = createMemoryStorage(initial);
  let tick = 0;
  let id = 0;
  const store = createStore(storage, {
    now: () => new Date(Date.UTC(2026, 11, 7, 12, 0, tick++)),
    makeId: () => `id-${++id}`,
  });
  return { storage, store };
}

describe('store: entries', () => {
  it('adds an entry with identity and timestamps, newest first', () => {
    const { store } = setup();
    const older = store.addEntry(draft({ at: local(2026, 12, 1).toISOString() }));
    const newer = store.addEntry(draft({ at: local(2026, 12, 5).toISOString() }));
    expect(older).toMatchObject({ id: 'id-1', createdAt: '2026-12-07T12:00:00.000Z', updatedAt: '2026-12-07T12:00:00.000Z' });
    expect(store.getState().entries.map((e) => e.id)).toEqual([newer.id, older.id]);
  });

  it('normalises what it is given', () => {
    const { store } = setup();
    const entry = store.addEntry(draft({ place: '  Hotel  ', durationMin: 12.4 }));
    expect(entry).toMatchObject({ place: 'Hotel', durationMin: 12 });
  });

  it('updates in place, keeping id and createdAt but advancing updatedAt', () => {
    const { store } = setup();
    const created = store.addEntry(draft());
    const updated = store.updateEntry(created.id, draft({ note: 'Edited.', at: local(2026, 12, 6).toISOString() }));
    expect(updated).toMatchObject({ id: created.id, createdAt: created.createdAt, note: 'Edited.' });
    expect(updated?.updatedAt).not.toBe(created.updatedAt);
    expect(store.getState().entries).toHaveLength(1);
  });

  it('re-sorts when an update changes the date', () => {
    const { store } = setup();
    const a = store.addEntry(draft({ at: local(2026, 12, 5).toISOString() }));
    const b = store.addEntry(draft({ at: local(2026, 12, 3).toISOString() }));
    store.updateEntry(b.id, draft({ at: local(2026, 12, 6).toISOString() }));
    expect(store.getState().entries.map((e) => e.id)).toEqual([b.id, a.id]);
  });

  it('returns null / false for unknown ids and leaves the state untouched', () => {
    const { store } = setup();
    store.addEntry(draft());
    const before = store.getState();
    expect(store.updateEntry('missing', draft())).toBeNull();
    expect(store.deleteEntry('missing')).toBe(false);
    expect(store.getState()).toBe(before);
  });

  it('deletes', () => {
    const { store } = setup();
    const entry = store.addEntry(draft());
    expect(store.deleteEntry(entry.id)).toBe(true);
    expect(store.getState().entries).toEqual([]);
  });

  it('merges imports and reports the counts', () => {
    const { store } = setup();
    const existing = store.addEntry(draft());
    const fresh = makeEntry(local(2026, 12, 6));
    expect(store.mergeEntries([existing, fresh])).toMatchObject({ added: 1, updated: 0, unchanged: 1 });
    expect(store.getState().entries).toHaveLength(2);
  });

  it('does not notify when a merge changes nothing', () => {
    const { store } = setup();
    const existing = store.addEntry(draft());
    const listener = vi.fn();
    store.subscribe(listener);
    store.mergeEntries([existing]);
    expect(listener).not.toHaveBeenCalled();
  });

  it('erases entries but keeps preferences; resetAll clears both', () => {
    const { store } = setup();
    store.addEntry(draft());
    store.updateSettings({ theme: 'dark', hideNotes: true });
    store.eraseEntries();
    expect(store.getState().entries).toEqual([]);
    expect(store.getState().settings).toMatchObject({ theme: 'dark', hideNotes: true });
    store.resetAll();
    expect(store.getState().settings).toMatchObject({ theme: 'system', hideNotes: false, lock: null });
  });
});

describe('store: subscriptions', () => {
  it('notifies subscribers once per change and stops after unsubscribe', () => {
    const { store } = setup();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.addEntry(draft());
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    store.addEntry(draft());
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('returns a stable snapshot between changes (required by useSyncExternalStore)', () => {
    const { store } = setup();
    expect(store.getState()).toBe(store.getState());
    const before = store.getState();
    store.addEntry(draft());
    expect(store.getState()).not.toBe(before);
  });
});

describe('store: settings', () => {
  it('validates patches', () => {
    const { store } = setup();
    store.updateSettings({ theme: 'sparkly' as never, autoLockSec: 7 as never });
    expect(store.getState().settings).toMatchObject({ theme: 'system', autoLockSec: 0 });
    store.updateSettings({ theme: 'dark', autoLockSec: 60 });
    expect(store.getState().settings).toMatchObject({ theme: 'dark', autoLockSec: 60 });
  });
});

describe('persistence', () => {
  it('survives a reload', () => {
    const { storage, store } = setup();
    const entry = store.addEntry(draft());
    store.updateSettings({ language: 'zh-CN' });
    const reloaded = createStore(storage);
    expect(reloaded.getState().entries).toEqual([entry]);
    expect(reloaded.getState().settings.language).toBe('zh-CN');
  });

  it('starts empty when nothing is saved', () => {
    expect(loadAppData(createMemoryStorage())).toMatchObject({ entries: [], settings: { theme: 'system' } });
  });

  it('drops unreadable entries and duplicates but keeps the good ones', () => {
    const good = makeEntry(local(2026, 12, 5));
    const blob = JSON.stringify({ version: 1, entries: [good, good, { id: 'bad' }, 7], settings: { theme: 'dark' } });
    const data = loadAppData(createMemoryStorage({ [STORAGE_KEY]: blob }));
    expect(data.entries).toEqual([good]);
    expect(data.settings.theme).toBe('dark');
  });

  it('moves a corrupt blob aside instead of overwriting it', () => {
    const storage = createMemoryStorage({ [STORAGE_KEY]: '{not json' });
    const store = createStore(storage);
    expect(store.getState().entries).toEqual([]);
    expect(storage.getItem(`${STORAGE_KEY}:unreadable`)).toBe('{not json');
    store.addEntry(draft());
    expect(storage.getItem(`${STORAGE_KEY}:unreadable`)).toBe('{not json');
  });

  it('also quarantines JSON that is not an object', () => {
    const storage = createMemoryStorage({ [STORAGE_KEY]: '[1,2,3]' });
    expect(loadAppData(storage).entries).toEqual([]);
    expect(storage.getItem(`${STORAGE_KEY}:unreadable`)).toBe('[1,2,3]');
  });

  it('keeps working in memory and reports it when the browser refuses writes', () => {
    const full: KeyValueStorage = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError');
      },
      removeItem: () => undefined,
    };
    const store = createStore(full);
    expect(store.isPersisted()).toBe(true);
    store.addEntry(draft());
    expect(store.isPersisted()).toBe(false);
    expect(store.getState().entries).toHaveLength(1);
  });

  it('survives storage that throws on read', () => {
    const broken: KeyValueStorage = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => undefined,
      removeItem: () => undefined,
    };
    expect(createStore(broken).getState().entries).toEqual([]);
  });
});
