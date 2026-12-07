import { MAX_DURATION_MIN } from '../domain/types';

/** Moves a duration by `delta` minutes. From "not set", adding starts at 15; reaching zero clears it. */
export function stepDuration(current: number | null, delta: number): number | null {
  if (current === null) return delta > 0 ? 15 : null;
  const next = current + delta;
  if (next <= 0) return null;
  return Math.min(next, MAX_DURATION_MIN);
}

/** Reads what was typed into a minutes field: empty or non-positive means "not set". */
export function parseDuration(text: string): number | null {
  if (text.trim() === '') return null;
  const value = Number(text);
  if (!Number.isFinite(value) || value < 1) return null;
  return Math.min(Math.round(value), MAX_DURATION_MIN);
}
