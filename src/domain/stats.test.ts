import { describe, expect, it } from 'vitest';
import { local, makeEntry } from '../test/factories';
import {
  averageDuration,
  averagePerMonth,
  averageRating,
  calendarMonth,
  firstEntryDate,
  hourHistogram,
  lastDays,
  monthlyCounts,
  moodCounts,
  moodExtremes,
  peakIndex,
  periodOfHour,
  pickInsight,
  sortEntries,
  summarize,
  weekdayHistogram,
} from './stats';

const NOW = local(2026, 12, 7, 21, 15); // Monday evening

describe('sortEntries', () => {
  it('orders newest first and sinks unreadable dates', () => {
    const a = makeEntry(local(2026, 12, 1));
    const b = makeEntry(local(2026, 12, 5));
    const broken = makeEntry(local(2026, 12, 3), { at: 'not a date' });
    expect(sortEntries([a, broken, b]).map((e) => e.id)).toEqual([b.id, a.id, broken.id]);
  });

  it('does not mutate its input', () => {
    const list = [makeEntry(local(2026, 12, 1)), makeEntry(local(2026, 12, 5))];
    const before = list.map((e) => e.id);
    sortEntries(list);
    expect(list.map((e) => e.id)).toEqual(before);
  });
});

describe('summarize', () => {
  it('handles an empty log', () => {
    expect(summarize([], NOW)).toEqual({ total: 0, thisMonth: 0, daysSinceLast: null, last: null });
  });

  it('counts this month only and finds the latest entry', () => {
    const entries = [
      makeEntry(local(2026, 12, 5, 22)),
      makeEntry(local(2026, 12, 1, 9)),
      makeEntry(local(2026, 11, 30, 23)),
      makeEntry(local(2025, 12, 7, 12)), // same month, different year
    ];
    const result = summarize(entries, NOW);
    expect(result.total).toBe(4);
    expect(result.thisMonth).toBe(2);
    expect(result.last?.id).toBe(entries[0]?.id);
    expect(result.daysSinceLast).toBe(2);
  });

  it('counts calendar days, not 24-hour blocks', () => {
    const lateLastNight = makeEntry(local(2026, 12, 6, 23, 50));
    expect(summarize([lateLastNight], local(2026, 12, 7, 0, 10)).daysSinceLast).toBe(1);
    const earlierToday = makeEntry(local(2026, 12, 7, 0, 5));
    expect(summarize([earlierToday], local(2026, 12, 7, 23, 59)).daysSinceLast).toBe(0);
  });
});

describe('lastDays', () => {
  it('returns seven days ending today, oldest first', () => {
    const days = lastDays([makeEntry(local(2026, 12, 7, 8)), makeEntry(local(2026, 12, 7, 9))], NOW);
    expect(days).toHaveLength(7);
    expect(days.map((d) => d.key)).toEqual([
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
    ]);
    expect(days.at(-1)).toMatchObject({ isToday: true, count: 2 });
    expect(days.slice(0, -1).every((d) => !d.isToday && d.count === 0)).toBe(true);
  });

  it('crosses a month boundary', () => {
    const days = lastDays([makeEntry(local(2026, 11, 29))], local(2026, 12, 2));
    expect(days.map((d) => d.key)[0]).toBe('2026-11-26');
    expect(days.find((d) => d.key === '2026-11-29')?.count).toBe(1);
  });
});

describe('monthlyCounts', () => {
  it('buckets the last six months across a year boundary', () => {
    const now = local(2026, 2, 10);
    const entries = [
      makeEntry(local(2026, 2, 1)),
      makeEntry(local(2026, 1, 20)),
      makeEntry(local(2026, 1, 21)),
      makeEntry(local(2025, 9, 5)),
      makeEntry(local(2025, 8, 31)), // just outside the window
    ];
    const result = monthlyCounts(entries, now, 6);
    expect(result.map((m) => `${m.year}-${m.month + 1}:${m.count}`)).toEqual([
      '2025-9:1',
      '2025-10:0',
      '2025-11:0',
      '2025-12:0',
      '2026-1:2',
      '2026-2:1',
    ]);
    expect(result.at(-1)?.isCurrent).toBe(true);
    expect(result.filter((m) => m.isCurrent)).toHaveLength(1);
  });

  it('averages over the window', () => {
    expect(averagePerMonth(monthlyCounts([makeEntry(NOW), makeEntry(NOW), makeEntry(NOW)], NOW, 6))).toBe(0.5);
    expect(averagePerMonth([])).toBe(0);
  });
});

describe('histograms', () => {
  const entries = [
    makeEntry(local(2026, 12, 5, 22, 10)), // Saturday
    makeEntry(local(2026, 12, 5, 22, 50)),
    makeEntry(local(2026, 12, 6, 9, 0)), // Sunday
  ];

  it('bins by local hour', () => {
    const bins = hourHistogram(entries);
    expect(bins).toHaveLength(24);
    expect(bins[22]).toBe(2);
    expect(bins[9]).toBe(1);
    expect(bins.reduce((a, b) => a + b, 0)).toBe(3);
  });

  it('bins by weekday with Sunday as zero', () => {
    const bins = weekdayHistogram(entries);
    expect(bins).toHaveLength(7);
    expect(bins[6]).toBe(2);
    expect(bins[0]).toBe(1);
  });

  it('finds the peak, preferring the earliest on a tie', () => {
    expect(peakIndex([0, 3, 1, 3])).toBe(1);
    expect(peakIndex([0, 0, 0])).toBeNull();
    expect(peakIndex([])).toBeNull();
  });
});

describe('mood statistics', () => {
  it('counts every mood, including unused ones', () => {
    const counts = moodCounts([makeEntry(NOW, { mood: 'playful' }), makeEntry(NOW, { mood: 'playful' })]);
    expect(counts.playful).toBe(2);
    expect(counts.tender).toBe(0);
    expect(Object.keys(counts)).toHaveLength(6);
  });

  it('reports the most and least common among used moods', () => {
    const entries = [
      makeEntry(NOW, { mood: 'cozy' }),
      makeEntry(NOW, { mood: 'cozy' }),
      makeEntry(NOW, { mood: 'cozy' }),
      makeEntry(NOW, { mood: 'tender' }),
      makeEntry(NOW, { mood: 'tender' }),
      makeEntry(NOW, { mood: 'adventurous' }),
    ];
    expect(moodExtremes(entries)).toEqual({
      most: { mood: 'cozy', count: 3 },
      least: { mood: 'adventurous', count: 1 },
    });
  });

  it('has no "least common" when every mood in use is equally common', () => {
    const entries = [makeEntry(NOW, { mood: 'cozy' }), makeEntry(NOW, { mood: 'tender' })];
    expect(moodExtremes(entries).least).toBeNull();
    expect(moodExtremes(entries).most?.count).toBe(1);
  });

  it('has no "least common" when only one mood is in use, and nothing when empty', () => {
    expect(moodExtremes([makeEntry(NOW, { mood: 'cozy' })])).toEqual({
      most: { mood: 'cozy', count: 1 },
      least: null,
    });
    expect(moodExtremes([])).toEqual({ most: null, least: null });
  });
});

describe('averages', () => {
  it('ignores entries without a value', () => {
    const entries = [
      makeEntry(NOW, { rating: 5, durationMin: 30 }),
      makeEntry(NOW, { rating: 3 }),
      makeEntry(NOW, { durationMin: 60 }),
      makeEntry(NOW),
    ];
    expect(averageRating(entries)).toBe(4);
    expect(averageDuration(entries)).toBe(45);
  });

  it('returns null when nothing has been rated or timed', () => {
    expect(averageRating([makeEntry(NOW)])).toBeNull();
    expect(averageDuration([])).toBeNull();
  });
});

describe('firstEntryDate', () => {
  it('returns the earliest entry', () => {
    const first = makeEntry(local(2026, 3, 2));
    expect(firstEntryDate([makeEntry(local(2026, 8, 1)), first])?.getTime()).toBe(new Date(first.at).getTime());
    expect(firstEntryDate([])).toBeNull();
  });
});

describe('calendarMonth', () => {
  // December 2026 starts on a Tuesday and has 31 days. NOW is Monday the 7th.
  const entries = [
    makeEntry(local(2026, 12, 2, 21), { mood: 'tender' }),
    makeEntry(local(2026, 12, 2, 23), { mood: 'passionate' }), // later the same day wins the colour
    makeEntry(local(2026, 12, 5, 10), { mood: 'relaxed' }),
  ];

  it('pads leading blanks for a Sunday week start', () => {
    const month = calendarMonth(entries, 2026, 11, NOW, 0);
    expect(month.cells.filter((c) => c.state === 'blank')).toHaveLength(2);
    expect(month.cells).toHaveLength(2 + 31);
  });

  it('pads leading blanks for a Monday week start', () => {
    const month = calendarMonth(entries, 2026, 11, NOW, 1);
    expect(month.cells.filter((c) => c.state === 'blank')).toHaveLength(1);
  });

  it('classifies days as recorded, missed, pending and future', () => {
    const month = calendarMonth(entries, 2026, 11, NOW, 0);
    const day = (n: number) => month.cells.find((c) => c.day === n);
    expect(day(2)).toMatchObject({ state: 'recorded', count: 2, mood: 'passionate' });
    expect(day(5)).toMatchObject({ state: 'recorded', mood: 'relaxed' });
    expect(day(1)).toMatchObject({ state: 'missed', mood: null });
    expect(day(7)).toMatchObject({ state: 'pending', isToday: true });
    expect(day(8)).toMatchObject({ state: 'future' });
    expect(month.recordedDays).toBe(2);
    expect(month.daysElapsed).toBe(7);
    expect(month.daysInMonth).toBe(31);
  });

  it('marks today as recorded (and current) once something is logged today', () => {
    const month = calendarMonth([makeEntry(local(2026, 12, 7, 9))], 2026, 11, NOW, 0);
    expect(month.cells.find((c) => c.day === 7)).toMatchObject({ state: 'recorded', isToday: true });
  });

  it('treats a past month as fully elapsed and a future month as all future', () => {
    const past = calendarMonth(entries, 2026, 10, NOW, 0);
    expect(past.daysElapsed).toBe(30);
    expect(past.cells.some((c) => c.state === 'future' || c.state === 'pending')).toBe(false);

    const future = calendarMonth([], 2027, 0, NOW, 0);
    expect(future.daysElapsed).toBe(0);
    expect(future.cells.filter((c) => c.state !== 'blank').every((c) => c.state === 'future')).toBe(true);
  });
});

describe('periodOfHour', () => {
  it.each([
    [4, 'night'],
    [5, 'morning'],
    [11, 'morning'],
    [12, 'afternoon'],
    [16, 'afternoon'],
    [17, 'evening'],
    [21, 'evening'],
    [22, 'night'],
    [0, 'night'],
  ] as const)('hour %i is %s', (hour, period) => {
    expect(periodOfHour(hour)).toBe(period);
  });
});

describe('pickInsight', () => {
  it('asks for more entries until there are enough', () => {
    expect(pickInsight([makeEntry(NOW)])).toEqual({ kind: 'needMore', have: 1, need: 5 });
  });

  it('finds the busiest weekday and part of day', () => {
    const entries = [
      makeEntry(local(2026, 12, 5, 22)), // Saturday night
      makeEntry(local(2026, 11, 28, 23)), // Saturday night
      makeEntry(local(2026, 11, 21, 22, 30)), // Saturday night
      makeEntry(local(2026, 12, 2, 8)),
      makeEntry(local(2026, 12, 3, 13)),
    ];
    expect(pickInsight(entries)).toMatchObject({ kind: 'topSlot', weekday: 6, period: 'night', count: 3, total: 5 });
  });

  it('falls back to the busiest part of day when no weekday repeats', () => {
    const entries = [
      makeEntry(local(2026, 12, 1, 20)), // Tue evening
      makeEntry(local(2026, 12, 2, 19)), // Wed evening
      makeEntry(local(2026, 12, 3, 18)), // Thu evening
      makeEntry(local(2026, 12, 4, 8)), // Fri morning
      makeEntry(local(2026, 12, 5, 14)), // Sat afternoon
    ];
    expect(pickInsight(entries)).toMatchObject({ kind: 'topPeriod', period: 'evening', count: 3, total: 5 });
  });
});
