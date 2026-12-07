import type { Entry } from '../domain/types';

let counter = 0;

/** A fully-formed entry at a local date/time. Pass overrides for anything else. */
export function makeEntry(when: Date, overrides: Partial<Entry> = {}): Entry {
  counter += 1;
  const at = when.toISOString();
  return {
    id: `entry-${counter}`,
    at,
    mood: 'tender',
    durationMin: null,
    rating: null,
    protection: null,
    place: '',
    partner: '',
    note: '',
    createdAt: at,
    updatedAt: at,
    ...overrides,
  };
}

/** Local `new Date(y, m, d, h, min)` with a 1-based month, which reads better in tests. */
export function local(year: number, month: number, day: number, hour = 20, minute = 0): Date {
  return new Date(year, month - 1, day, hour, minute);
}
