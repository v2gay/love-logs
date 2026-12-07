import { describe, expect, it } from 'vitest';
import { local } from '../test/factories';
import {
  addDays,
  calendarDaysBetween,
  dayKey,
  daysInMonth,
  floorToMinute,
  fromLocalInputValue,
  isSameDay,
  startOfDay,
  toLocalInputValue,
} from './dates';

describe('dates', () => {
  it('formats a local day key', () => {
    expect(dayKey(local(2026, 1, 5, 23, 59))).toBe('2026-01-05');
    expect(dayKey(local(2026, 12, 31, 0, 0))).toBe('2026-12-31');
  });

  it('adds whole calendar days across month and year ends', () => {
    expect(dayKey(addDays(local(2026, 12, 31), 1))).toBe('2027-01-01');
    expect(dayKey(addDays(local(2026, 3, 1), -1))).toBe('2026-02-28');
    expect(dayKey(addDays(local(2024, 3, 1), -1))).toBe('2024-02-29');
  });

  it('counts calendar days between two moments', () => {
    expect(calendarDaysBetween(local(2026, 12, 6, 23, 59), local(2026, 12, 7, 0, 1))).toBe(1);
    expect(calendarDaysBetween(local(2026, 12, 7, 0, 1), local(2026, 12, 7, 23, 59))).toBe(0);
    expect(calendarDaysBetween(local(2026, 12, 7), local(2026, 12, 1))).toBe(-6);
    expect(calendarDaysBetween(local(2025, 12, 7), local(2026, 12, 7))).toBe(365);
  });

  it('knows month lengths, including leap years', () => {
    expect(daysInMonth(2026, 1)).toBe(28);
    expect(daysInMonth(2028, 1)).toBe(29);
    expect(daysInMonth(2026, 11)).toBe(31);
    expect(daysInMonth(2026, 3)).toBe(30);
  });

  it('compares days and finds the start of a day', () => {
    expect(isSameDay(local(2026, 12, 7, 0, 0), local(2026, 12, 7, 23, 59))).toBe(true);
    expect(isSameDay(local(2026, 12, 7, 23, 59), local(2026, 12, 8, 0, 0))).toBe(false);
    expect(startOfDay(local(2026, 12, 7, 15, 30)).getHours()).toBe(0);
  });

  it('floors to the minute', () => {
    const d = new Date(2026, 11, 7, 10, 30, 45, 500);
    const floored = floorToMinute(d);
    expect([floored.getSeconds(), floored.getMilliseconds()]).toEqual([0, 0]);
    expect(floored.getMinutes()).toBe(30);
  });
});

describe('datetime-local values', () => {
  it('round-trips', () => {
    const d = local(2026, 12, 7, 9, 5);
    expect(toLocalInputValue(d)).toBe('2026-12-07T09:05');
    expect(fromLocalInputValue('2026-12-07T09:05')?.getTime()).toBe(d.getTime());
  });

  it.each(['', 'nonsense', '2026-12-07', '2026-12-07T09:05:30', '2026-13-07T09:05', '2026-12-32T09:05', '2026-12-07T25:00'])(
    'rejects %j',
    (value) => {
      expect(fromLocalInputValue(value)).toBeNull();
    },
  );
});
