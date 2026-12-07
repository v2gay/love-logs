import { describe, expect, it } from 'vitest';
import { local } from '../test/factories';
import { normalizeDraft, sanitizeEntry, sanitizeSettings } from './sanitize';
import { DEFAULT_SETTINGS, MAX_NOTE_LENGTH, MAX_PLACE_LENGTH, type EntryDraft } from './types';

const draft = (overrides: Partial<EntryDraft> = {}): EntryDraft => ({
  at: local(2026, 12, 5, 22).toISOString(),
  mood: 'tender',
  durationMin: null,
  rating: null,
  protection: null,
  place: '',
  partner: '',
  note: '',
  ...overrides,
});

describe('normalizeDraft', () => {
  it('trims text and clamps lengths', () => {
    const result = normalizeDraft(
      draft({ place: `  ${'x'.repeat(MAX_PLACE_LENGTH + 20)}  `, note: ` ${'n'.repeat(MAX_NOTE_LENGTH + 5)} ` }),
    );
    expect(result.place).toHaveLength(MAX_PLACE_LENGTH);
    expect(result.note).toHaveLength(MAX_NOTE_LENGTH);
  });

  it('rounds durations and drops impossible ones', () => {
    expect(normalizeDraft(draft({ durationMin: 29.6 })).durationMin).toBe(30);
    expect(normalizeDraft(draft({ durationMin: 0 })).durationMin).toBeNull();
    expect(normalizeDraft(draft({ durationMin: -5 })).durationMin).toBeNull();
    expect(normalizeDraft(draft({ durationMin: 601 })).durationMin).toBeNull();
    expect(normalizeDraft(draft({ durationMin: Number.NaN })).durationMin).toBeNull();
    expect(normalizeDraft(draft({ durationMin: 600 })).durationMin).toBe(600);
  });

  it('canonicalises the timestamp and falls back to now when unreadable', () => {
    expect(normalizeDraft(draft({ at: '2026-12-05T22:00:00+08:00' })).at).toBe('2026-12-05T14:00:00.000Z');
    const before = Date.now();
    const fallback = Date.parse(normalizeDraft(draft({ at: 'garbage' })).at);
    expect(fallback).toBeGreaterThanOrEqual(before);
  });
});

describe('sanitizeEntry', () => {
  it('requires an id and a readable date', () => {
    expect(sanitizeEntry(null)).toBeNull();
    expect(sanitizeEntry([])).toBeNull();
    expect(sanitizeEntry({ at: local(2026, 12, 5).toISOString() })).toBeNull();
    expect(sanitizeEntry({ id: '  ', at: local(2026, 12, 5).toISOString() })).toBeNull();
    expect(sanitizeEntry({ id: 'a', at: 'never' })).toBeNull();
    expect(sanitizeEntry({ id: 'a', at: 12345 })).toBeNull();
  });

  it('defaults timestamps to the moment itself', () => {
    const at = local(2026, 12, 5).toISOString();
    expect(sanitizeEntry({ id: 'a', at })).toMatchObject({ createdAt: at, updatedAt: at, mood: 'tender' });
  });

  it('uses createdAt as the fallback for updatedAt', () => {
    const at = local(2026, 12, 5).toISOString();
    const createdAt = local(2026, 12, 6).toISOString();
    expect(sanitizeEntry({ id: 'a', at, createdAt })?.updatedAt).toBe(createdAt);
  });
});

describe('sanitizeSettings', () => {
  it('falls back to defaults for anything that is not an object', () => {
    expect(sanitizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings('x')).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings([])).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid values and repairs invalid ones', () => {
    expect(
      sanitizeSettings({
        theme: 'dark',
        language: 'zh-CN',
        hideNotes: true,
        autoLockSec: 60,
        lock: { salt: 's', hash: 'h' },
      }),
    ).toEqual({ theme: 'dark', language: 'zh-CN', hideNotes: true, autoLockSec: 60, lock: { salt: 's', hash: 'h' } });

    expect(
      sanitizeSettings({ theme: 'neon', language: 'fr', hideNotes: 'yes', autoLockSec: 7, lock: { salt: 1 } }),
    ).toEqual(DEFAULT_SETTINGS);
  });
});
