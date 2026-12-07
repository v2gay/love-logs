import { addDays, calendarDaysBetween, dayKey, daysInMonth, startOfDay } from './dates';
import { MOODS, type Entry, type Mood } from './types';

/** Newest first. Entries with an unreadable date sink to the end. */
export function sortEntries(entries: readonly Entry[]): Entry[] {
  const time = (e: Entry) => {
    const t = Date.parse(e.at);
    return Number.isNaN(t) ? Number.NEGATIVE_INFINITY : t;
  };
  return [...entries].sort((a, b) => time(b) - time(a));
}

export interface HomeSummary {
  total: number;
  thisMonth: number;
  /** Whole calendar days since the most recent entry; null when there is none. */
  daysSinceLast: number | null;
  last: Entry | null;
}

export function summarize(entries: readonly Entry[], now: Date): HomeSummary {
  const sorted = sortEntries(entries);
  const last = sorted[0] ?? null;
  const thisMonth = entries.filter((e) => {
    const d = new Date(e.at);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }).length;
  const daysSinceLast = last ? Math.max(0, calendarDaysBetween(new Date(last.at), now)) : null;
  return { total: entries.length, thisMonth, daysSinceLast, last };
}

export interface DayCount {
  date: Date;
  key: string;
  count: number;
  isToday: boolean;
}

/** The last `days` calendar days, oldest first, ending today. */
export function lastDays(entries: readonly Entry[], now: Date, days = 7): DayCount[] {
  const counts = countByDay(entries);
  const today = startOfDay(now);
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i - (days - 1));
    const key = dayKey(date);
    return { date, key, count: counts.get(key) ?? 0, isToday: i === days - 1 };
  });
}

export interface MonthCount {
  year: number;
  /** 0-based month. */
  month: number;
  count: number;
  isCurrent: boolean;
}

/** The last `months` calendar months, oldest first, ending with the current month. */
export function monthlyCounts(entries: readonly Entry[], now: Date, months = 6): MonthCount[] {
  const buckets = Array.from({ length: months }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1);
    return { year: d.getFullYear(), month: d.getMonth(), count: 0, isCurrent: i === months - 1 };
  });
  for (const entry of entries) {
    const d = new Date(entry.at);
    const bucket = buckets.find((b) => b.year === d.getFullYear() && b.month === d.getMonth());
    if (bucket) bucket.count += 1;
  }
  return buckets;
}

/** Entries per local hour of day, index 0–23. */
export function hourHistogram(entries: readonly Entry[]): number[] {
  const bins = new Array<number>(24).fill(0);
  for (const entry of entries) {
    const hour = new Date(entry.at).getHours();
    if (Number.isInteger(hour)) bins[hour] = (bins[hour] ?? 0) + 1;
  }
  return bins;
}

/** Entries per weekday, index 0–6 with Sunday = 0 (matches `Date#getDay`). */
export function weekdayHistogram(entries: readonly Entry[]): number[] {
  const bins = new Array<number>(7).fill(0);
  for (const entry of entries) {
    const day = new Date(entry.at).getDay();
    if (Number.isInteger(day)) bins[day] = (bins[day] ?? 0) + 1;
  }
  return bins;
}

/** Index of the tallest bin (the earliest one on a tie), or null when everything is zero. */
export function peakIndex(bins: readonly number[]): number | null {
  let best = -1;
  let bestValue = 0;
  bins.forEach((value, index) => {
    if (value > bestValue) {
      best = index;
      bestValue = value;
    }
  });
  return best === -1 ? null : best;
}

export function moodCounts(entries: readonly Entry[]): Record<Mood, number> {
  const counts = Object.fromEntries(MOODS.map((m) => [m, 0])) as Record<Mood, number>;
  for (const entry of entries) counts[entry.mood] += 1;
  return counts;
}

export interface MoodExtremes {
  most: { mood: Mood; count: number } | null;
  least: { mood: Mood; count: number } | null;
}

/** The most and least common mood among those that have been used at least once. */
export function moodExtremes(entries: readonly Entry[]): MoodExtremes {
  const counts = moodCounts(entries);
  const used = MOODS.map((mood) => ({ mood, count: counts[mood] })).filter((m) => m.count > 0);
  if (used.length === 0) return { most: null, least: null };
  const most = used.reduce((a, b) => (b.count > a.count ? b : a));
  const least = used.reduce((a, b) => (b.count < a.count ? b : a));
  // When every mood in use is equally common there is no "rarest"; show only the most common.
  return { most, least: least.count < most.count ? least : null };
}

export function averageRating(entries: readonly Entry[]): number | null {
  const rated = entries.flatMap((e) => (e.rating === null ? [] : [e.rating]));
  if (rated.length === 0) return null;
  return rated.reduce((sum, r) => sum + r, 0) / rated.length;
}

export function averageDuration(entries: readonly Entry[]): number | null {
  const timed = entries.flatMap((e) => (e.durationMin === null ? [] : [e.durationMin]));
  if (timed.length === 0) return null;
  return timed.reduce((sum, m) => sum + m, 0) / timed.length;
}

export function averagePerMonth(counts: readonly MonthCount[]): number {
  if (counts.length === 0) return 0;
  return counts.reduce((sum, c) => sum + c.count, 0) / counts.length;
}

/** Earliest entry date, used for "since March". */
export function firstEntryDate(entries: readonly Entry[]): Date | null {
  const sorted = sortEntries(entries);
  const first = sorted[sorted.length - 1];
  return first ? new Date(first.at) : null;
}

// ── Calendar ────────────────────────────────────────────────────────────────

export type CalendarCellState = 'blank' | 'recorded' | 'missed' | 'pending' | 'future';

export interface CalendarCell {
  state: CalendarCellState;
  /** Day of month, 1-based; 0 for a leading blank. */
  day: number;
  key: string;
  isToday: boolean;
  count: number;
  /** Mood of the latest entry that day, used to colour the disc. */
  mood: Mood | null;
}

export interface CalendarMonth {
  year: number;
  month: number;
  cells: CalendarCell[];
  daysInMonth: number;
  /** Days with at least one entry. */
  recordedDays: number;
  /** Days of the month that have started (the whole month for past months). */
  daysElapsed: number;
}

/**
 * A month as a flat list of cells, padded with leading blanks so the first day
 * lands in the right weekday column. `weekStart` is 0 for Sunday, 1 for Monday.
 *
 * - recorded: at least one entry that day
 * - missed:   a past day with nothing recorded
 * - pending:  today, with nothing recorded yet
 * - future:   a day that has not started
 */
export function calendarMonth(
  entries: readonly Entry[],
  year: number,
  month: number,
  now: Date,
  weekStart: 0 | 1,
): CalendarMonth {
  const total = daysInMonth(year, month);
  const todayKey = dayKey(now);
  const latestByDay = new Map<string, Entry>();
  const counts = countByDay(entries);
  for (const entry of entries) {
    const key = dayKey(new Date(entry.at));
    const current = latestByDay.get(key);
    if (!current || Date.parse(entry.at) > Date.parse(current.at)) latestByDay.set(key, entry);
  }

  const lead = (new Date(year, month, 1).getDay() - weekStart + 7) % 7;
  const cells: CalendarCell[] = Array.from({ length: lead }, () => ({
    state: 'blank',
    day: 0,
    key: '',
    isToday: false,
    count: 0,
    mood: null,
  }));

  let recordedDays = 0;
  let daysElapsed = 0;
  for (let day = 1; day <= total; day += 1) {
    const key = dayKey(new Date(year, month, day));
    const count = counts.get(key) ?? 0;
    const isToday = key === todayKey;
    const isFuture = key > todayKey;
    if (!isFuture) daysElapsed += 1;
    let state: CalendarCellState;
    if (count > 0) {
      state = 'recorded';
      recordedDays += 1;
    } else if (isToday) {
      state = 'pending';
    } else {
      state = isFuture ? 'future' : 'missed';
    }
    cells.push({ state, day, key, isToday, count, mood: latestByDay.get(key)?.mood ?? null });
  }

  return { year, month, cells, daysInMonth: total, recordedDays, daysElapsed };
}

// ── Suggestion ──────────────────────────────────────────────────────────────

export type Period = 'morning' | 'afternoon' | 'evening' | 'night';

/** Morning is before noon, afternoon starts at 12:00: "Good Afternoon" never greets 11:30. */
export function periodOfHour(hour: number): Period {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

export type Insight =
  | { kind: 'needMore'; have: number; need: number }
  | { kind: 'topSlot'; weekday: number; period: Period; count: number; total: number }
  | { kind: 'topPeriod'; period: Period; count: number; total: number };

export const MIN_ENTRIES_FOR_INSIGHT = 5;

/** A single sentence-worth of pattern, or a nudge to log a few more moments. */
export function pickInsight(entries: readonly Entry[]): Insight {
  const total = entries.length;
  if (total < MIN_ENTRIES_FOR_INSIGHT) {
    return { kind: 'needMore', have: total, need: MIN_ENTRIES_FOR_INSIGHT };
  }

  const slots = new Map<string, { weekday: number; period: Period; count: number }>();
  const periods = new Map<Period, number>();
  for (const entry of entries) {
    const date = new Date(entry.at);
    const period = periodOfHour(date.getHours());
    const weekday = date.getDay();
    const slotKey = `${weekday}:${period}`;
    const slot = slots.get(slotKey) ?? { weekday, period, count: 0 };
    slot.count += 1;
    slots.set(slotKey, slot);
    periods.set(period, (periods.get(period) ?? 0) + 1);
  }

  // Deterministic on ties: lowest weekday, then the earlier part of the day.
  const order: Period[] = ['morning', 'afternoon', 'evening', 'night'];
  const bestSlot = [...slots.values()].sort(
    (a, b) => b.count - a.count || a.weekday - b.weekday || order.indexOf(a.period) - order.indexOf(b.period),
  )[0];
  if (bestSlot && bestSlot.count >= 2) {
    return { kind: 'topSlot', weekday: bestSlot.weekday, period: bestSlot.period, count: bestSlot.count, total };
  }

  const bestPeriod = [...periods.entries()].sort(
    (a, b) => b[1] - a[1] || order.indexOf(a[0]) - order.indexOf(b[0]),
  )[0];
  // `total >= MIN_ENTRIES_FOR_INSIGHT`, so there is always at least one period.
  const [period, count] = bestPeriod ?? ['night', 0];
  return { kind: 'topPeriod', period, count, total };
}

// ── internals ───────────────────────────────────────────────────────────────

function countByDay(entries: readonly Entry[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    const key = dayKey(new Date(entry.at));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}
