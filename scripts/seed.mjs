/**
 * Demo data for screenshots: a few months of gentle, believable entries around
 * a fixed "today" (Monday 7 December 2026), so every image is reproducible.
 * Times are UTC because the screenshot browser runs in UTC.
 */
import { createHash } from 'node:crypto';

/** The moment the app believes it is while screenshots are taken. */
export const PINNED_NOW = new Date(Date.UTC(2026, 11, 7, 21, 30, 0));

// [month (1-12), day, hour, minute, mood, minutes, rating, protection, place, partner, note]
const ROWS = [
  [12, 6, 9, 40, 'cozy', 48, 5, 'used', 'Home', 'Alex', 'Slow Sunday, no alarms, coffee in bed.'],
  [12, 5, 23, 5, 'tender', 62, 5, 'used', 'Home', 'Alex', 'Candles, the old playlist, and nowhere to be.'],
  [12, 3, 22, 30, 'playful', 25, 4, 'used', 'Home', 'Alex', 'A pillow fight that turned into something else.'],
  [12, 1, 7, 15, 'relaxed', 20, 3, 'none', 'Home', 'Alex', ''],
  [11, 29, 10, 20, 'tender', 55, 5, 'used', 'Cabin', 'Alex', 'Snow outside, fire inside.'],
  [11, 28, 22, 45, 'passionate', 40, 5, 'used', 'Cabin', 'Alex', 'The best night of the trip.'],
  [11, 27, 21, 10, 'adventurous', 35, 4, 'used', 'Cabin', 'Alex', 'Tried something new. Laughed a lot.'],
  [11, 22, 11, 0, 'relaxed', 30, 4, 'used', 'Home', 'Alex', ''],
  [11, 21, 23, 40, 'passionate', 50, 5, 'used', 'Home', 'Alex', 'After the concert.'],
  [11, 15, 8, 50, 'cozy', 45, 4, 'na', 'Home', 'Alex', ''],
  [11, 14, 22, 15, 'tender', 70, 5, 'used', 'Hotel', 'Alex', 'Anniversary dinner, then slow dancing in the room.'],
  [11, 8, 10, 30, 'playful', 28, 4, 'used', 'Home', 'Alex', ''],
  [11, 7, 23, 20, 'relaxed', 33, 3, 'used', 'Home', 'Alex', ''],
  [11, 1, 9, 15, 'cozy', 40, 4, 'used', 'Home', 'Alex', ''],
  [10, 31, 23, 50, 'playful', 38, 5, 'used', 'Home', 'Alex', 'The costumes were a bad idea. Great night.'],
  [10, 25, 10, 5, 'tender', 52, 5, 'used', 'Home', 'Alex', ''],
  [10, 24, 22, 55, 'passionate', 44, 4, 'used', 'Home', 'Alex', ''],
  [10, 18, 9, 30, 'relaxed', 27, 4, 'none', 'Home', 'Alex', ''],
  [10, 17, 21, 50, 'adventurous', 36, 4, 'used', 'Lisbon', 'Alex', 'Rooftop view, new city, new ideas.'],
  [10, 16, 23, 10, 'tender', 58, 5, 'used', 'Lisbon', 'Alex', 'First night in Lisbon.'],
  [10, 10, 22, 40, 'cozy', 42, 4, 'used', 'Home', 'Alex', ''],
  [10, 4, 10, 10, 'playful', 24, 3, 'used', 'Home', 'Alex', ''],
  [10, 3, 23, 25, 'passionate', 47, 5, 'used', 'Home', 'Alex', ''],
  [9, 27, 9, 45, 'tender', 50, 5, 'used', 'Home', 'Alex', ''],
  [9, 26, 22, 20, 'relaxed', 35, 4, 'used', 'Home', 'Alex', ''],
  [9, 19, 23, 0, 'cozy', 41, 4, 'used', 'Home', 'Alex', ''],
  [9, 13, 10, 25, 'playful', 26, 4, 'used', 'Home', 'Alex', ''],
  [9, 12, 22, 35, 'passionate', 46, 5, 'used', 'Home', 'Alex', ''],
  [9, 5, 21, 55, 'adventurous', 33, 4, 'used', 'Home', 'Alex', ''],
  [8, 30, 9, 20, 'tender', 54, 5, 'used', 'Home', 'Alex', ''],
  [8, 29, 23, 15, 'relaxed', 31, 4, 'used', 'Home', 'Alex', ''],
];

export function seedEntries() {
  return ROWS.map(([month, day, hour, minute, mood, durationMin, rating, protection, place, partner, note], index) => {
    const at = new Date(Date.UTC(2026, month - 1, day, hour, minute)).toISOString();
    return {
      id: `seed-${String(index + 1).padStart(3, '0')}`,
      at,
      mood,
      durationMin,
      rating,
      protection,
      place,
      partner,
      note,
      createdAt: at,
      updatedAt: at,
    };
  });
}

/** A passcode record for `pin`, in the app's own format (salted SHA-256 of "salt:pin"). */
export function lockRecord(pin, salt = '5eed5eed5eed5eed5eed5eed5eed5eed') {
  return { salt, hash: createHash('sha256').update(`${salt}:${pin}`).digest('hex') };
}

/** The JSON the app keeps in localStorage. */
export function storedData({ entries = seedEntries(), settings = {} } = {}) {
  return JSON.stringify({
    version: 1,
    entries,
    settings: { theme: 'light', language: 'en', hideNotes: false, lock: null, autoLockSec: 0, ...settings },
  });
}
