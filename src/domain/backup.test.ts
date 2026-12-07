import { describe, expect, it } from 'vitest';
import { local, makeEntry } from '../test/factories';
import { BACKUP_VERSION, exportFileName, mergeEntries, parseBackup, serializeBackup } from './backup';

const NOW = local(2026, 12, 7, 12);

describe('backup round trip', () => {
  it('serialises entries only and reads them back unchanged', () => {
    const entries = [
      makeEntry(local(2026, 12, 5, 22), {
        mood: 'passionate',
        durationMin: 45,
        rating: 5,
        protection: 'used',
        place: 'Home',
        partner: 'Alex',
        note: 'Rain on the window.',
      }),
      makeEntry(local(2026, 12, 1, 9)),
    ];
    const text = serializeBackup(entries, NOW);
    const file = JSON.parse(text) as Record<string, unknown>;
    expect(Object.keys(file).sort()).toEqual(['app', 'entries', 'exportedAt', 'version']);
    expect(file.app).toBe('love-logs');
    expect(file.version).toBe(BACKUP_VERSION);

    const parsed = parseBackup(text);
    expect(parsed).toEqual({ ok: true, entries, skipped: 0 });
  });

  it('never includes settings or a passcode', () => {
    const text = serializeBackup([makeEntry(NOW)], NOW);
    expect(text).not.toMatch(/lock|salt|hash|settings/i);
  });
});

describe('parseBackup', () => {
  it('rejects text that is not JSON', () => {
    expect(parseBackup('{oops')).toEqual({ ok: false, reason: 'invalid-json' });
  });

  it.each([['null'], ['[]'], ['"text"'], ['{}'], ['{"app":"other","entries":[]}'], ['{"app":"love-logs"}']])(
    'rejects %s as not a backup',
    (source) => {
      expect(parseBackup(source)).toEqual({ ok: false, reason: 'not-a-backup' });
    },
  );

  it('refuses a file written by a newer version', () => {
    expect(parseBackup(JSON.stringify({ app: 'love-logs', version: BACKUP_VERSION + 1, entries: [] }))).toEqual({
      ok: false,
      reason: 'newer-version',
    });
  });

  it('skips unreadable and duplicate entries and counts them', () => {
    const good = makeEntry(local(2026, 12, 5));
    const source = JSON.stringify({
      app: 'love-logs',
      version: 1,
      entries: [good, good, { id: 'x' }, 'junk', null, { id: 'y', at: 'nope' }],
    });
    const result = parseBackup(source);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.entries).toEqual([good]);
      expect(result.skipped).toBe(5);
    }
  });

  it('repairs out-of-range fields instead of trusting them', () => {
    const at = local(2026, 12, 5).toISOString();
    const result = parseBackup(
      JSON.stringify({
        app: 'love-logs',
        version: 1,
        entries: [{ id: 'a', at, mood: 'nonsense', durationMin: 99999, rating: 9, protection: 'maybe', note: 42 }],
      }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.entries[0]).toMatchObject({
        mood: 'tender',
        durationMin: null,
        rating: null,
        protection: null,
        note: '',
        createdAt: at,
        updatedAt: at,
      });
    }
  });
});

describe('mergeEntries', () => {
  const base = makeEntry(local(2026, 12, 1), { note: 'original', updatedAt: local(2026, 12, 1).toISOString() });

  it('adds unknown ids', () => {
    const fresh = makeEntry(local(2026, 12, 3));
    const result = mergeEntries([base], [fresh]);
    expect(result).toMatchObject({ added: 1, updated: 0, unchanged: 0 });
    expect(result.entries.map((e) => e.id)).toEqual([fresh.id, base.id]);
  });

  it('replaces a known id only when the incoming copy is newer', () => {
    const newer = { ...base, note: 'edited later', updatedAt: local(2026, 12, 6).toISOString() };
    const older = { ...base, note: 'stale', updatedAt: local(2026, 11, 1).toISOString() };

    const replaced = mergeEntries([base], [newer]);
    expect(replaced).toMatchObject({ added: 0, updated: 1, unchanged: 0 });
    expect(replaced.entries[0]?.note).toBe('edited later');

    const kept = mergeEntries([base], [older]);
    expect(kept).toMatchObject({ added: 0, updated: 0, unchanged: 1 });
    expect(kept.entries[0]?.note).toBe('original');
  });

  it('is idempotent', () => {
    const incoming = [makeEntry(local(2026, 12, 3)), makeEntry(local(2026, 12, 4))];
    const once = mergeEntries([base], incoming);
    const twice = mergeEntries(once.entries, incoming);
    expect(twice.entries).toEqual(once.entries);
    expect(twice).toMatchObject({ added: 0, updated: 0, unchanged: 2 });
  });
});

describe('exportFileName', () => {
  it('uses the local date', () => {
    expect(exportFileName(local(2026, 1, 9, 23, 59), 'json')).toBe('love-logs-2026-01-09.json');
    expect(exportFileName(local(2026, 12, 31, 0, 1), 'csv')).toBe('love-logs-2026-12-31.csv');
  });
});
