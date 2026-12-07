/** The felt quality of a moment. Each one maps to a swatch and a glyph in the UI. */
export const MOODS = ['tender', 'playful', 'passionate', 'relaxed', 'adventurous', 'cozy'] as const;
export type Mood = (typeof MOODS)[number];

export const PROTECTIONS = ['used', 'none', 'na'] as const;
export type Protection = (typeof PROTECTIONS)[number];

export const RATINGS = [1, 2, 3, 4, 5] as const;
export type Rating = (typeof RATINGS)[number];

export interface Entry {
  id: string;
  /** When it happened: an ISO-8601 instant, displayed in the device's local time. */
  at: string;
  mood: Mood;
  durationMin: number | null;
  rating: Rating | null;
  protection: Protection | null;
  place: string;
  partner: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

/** What the editor produces; the store adds identity and timestamps. */
export type EntryDraft = Omit<Entry, 'id' | 'createdAt' | 'updatedAt'>;

export const MAX_DURATION_MIN = 600;
export const MAX_PLACE_LENGTH = 40;
export const MAX_PARTNER_LENGTH = 30;
export const MAX_NOTE_LENGTH = 2000;

export type ThemePreference = 'system' | 'light' | 'dark';
/** The languages the interface is written in, in the order the language picker lists them. */
export const LOCALES = ['zh-CN', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

/** "auto" follows the browser's language list; otherwise one fixed locale. */
export const LANGUAGE_PREFERENCES = ['auto', ...LOCALES] as const;
export type LanguagePreference = (typeof LANGUAGE_PREFERENCES)[number];

export const AUTO_LOCK_OPTIONS = [0, 30, 60, 300] as const;
export type AutoLockSeconds = (typeof AUTO_LOCK_OPTIONS)[number];

/** A salted passcode hash. The passcode itself is never stored. */
export interface LockRecord {
  salt: string;
  hash: string;
}

export interface Settings {
  theme: ThemePreference;
  language: LanguagePreference;
  /** Show "Note hidden" instead of note text in lists. */
  hideNotes: boolean;
  lock: LockRecord | null;
  autoLockSec: AutoLockSeconds;
}

export interface AppData {
  entries: Entry[];
  settings: Settings;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  language: 'auto',
  hideNotes: false,
  lock: null,
  autoLockSec: 0,
};

export function isMood(value: unknown): value is Mood {
  return typeof value === 'string' && (MOODS as readonly string[]).includes(value);
}

export function isProtection(value: unknown): value is Protection {
  return typeof value === 'string' && (PROTECTIONS as readonly string[]).includes(value);
}

export function isRating(value: unknown): value is Rating {
  return typeof value === 'number' && (RATINGS as readonly number[]).includes(value);
}
