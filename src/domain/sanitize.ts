import {
  AUTO_LOCK_OPTIONS,
  DEFAULT_SETTINGS,
  MAX_DURATION_MIN,
  MAX_NOTE_LENGTH,
  MAX_PARTNER_LENGTH,
  MAX_PLACE_LENGTH,
  isMood,
  isProtection,
  isRating,
  type AutoLockSeconds,
  type Entry,
  type EntryDraft,
  type LanguagePreference,
  type Settings,
  type ThemePreference,
} from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function validIso(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

function duration(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const minutes = Math.round(value);
  return minutes >= 1 && minutes <= MAX_DURATION_MIN ? minutes : null;
}

/** Trims text, clamps lengths and drops values the app cannot represent. */
export function normalizeDraft(draft: EntryDraft): EntryDraft {
  return {
    at: validIso(draft.at) ?? new Date().toISOString(),
    mood: isMood(draft.mood) ? draft.mood : 'tender',
    durationMin: duration(draft.durationMin),
    rating: isRating(draft.rating) ? draft.rating : null,
    protection: isProtection(draft.protection) ? draft.protection : null,
    place: text(draft.place, MAX_PLACE_LENGTH),
    partner: text(draft.partner, MAX_PARTNER_LENGTH),
    note: typeof draft.note === 'string' ? draft.note.trim().slice(0, MAX_NOTE_LENGTH) : '',
  };
}

/**
 * Turns an untrusted value (storage, an imported file) into an entry, or null
 * when it cannot be one. Only `id` and a readable `at` are required; every other
 * field falls back to a safe default.
 */
export function sanitizeEntry(raw: unknown): Entry | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  const at = validIso(raw.at);
  if (!id || !at) return null;
  const draft = normalizeDraft({
    at,
    mood: raw.mood as Entry['mood'],
    durationMin: raw.durationMin as number | null,
    rating: raw.rating as Entry['rating'],
    protection: raw.protection as Entry['protection'],
    place: raw.place as string,
    partner: raw.partner as string,
    note: raw.note as string,
  });
  return {
    id,
    ...draft,
    createdAt: validIso(raw.createdAt) ?? at,
    updatedAt: validIso(raw.updatedAt) ?? validIso(raw.createdAt) ?? at,
  };
}

const THEMES: readonly ThemePreference[] = ['system', 'light', 'dark'];
const LANGUAGES: readonly LanguagePreference[] = ['auto', 'zh-CN', 'en'];

export function sanitizeSettings(raw: unknown): Settings {
  if (!isRecord(raw)) return { ...DEFAULT_SETTINGS };
  const lock =
    isRecord(raw.lock) && typeof raw.lock.salt === 'string' && typeof raw.lock.hash === 'string'
      ? { salt: raw.lock.salt, hash: raw.lock.hash }
      : null;
  return {
    theme: THEMES.includes(raw.theme as ThemePreference) ? (raw.theme as ThemePreference) : DEFAULT_SETTINGS.theme,
    language: LANGUAGES.includes(raw.language as LanguagePreference)
      ? (raw.language as LanguagePreference)
      : DEFAULT_SETTINGS.language,
    hideNotes: typeof raw.hideNotes === 'boolean' ? raw.hideNotes : DEFAULT_SETTINGS.hideNotes,
    lock,
    autoLockSec: (AUTO_LOCK_OPTIONS as readonly number[]).includes(raw.autoLockSec as number)
      ? (raw.autoLockSec as AutoLockSeconds)
      : DEFAULT_SETTINGS.autoLockSec,
  };
}
