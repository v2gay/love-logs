import { describe, expect, it } from 'vitest';
import { MAX_DURATION_MIN } from '../domain/types';
import { parseDuration, stepDuration } from './duration';

describe('stepDuration', () => {
  it('starts at 15 minutes when adding to "not set"', () => {
    expect(stepDuration(null, 5)).toBe(15);
  });

  it('stays unset when taking from "not set"', () => {
    expect(stepDuration(null, -5)).toBeNull();
  });

  it('moves in steps', () => {
    expect(stepDuration(20, 5)).toBe(25);
    expect(stepDuration(20, -5)).toBe(15);
  });

  it('clears the duration when it would reach zero', () => {
    expect(stepDuration(5, -5)).toBeNull();
    expect(stepDuration(3, -5)).toBeNull();
  });

  it('stops at the maximum', () => {
    expect(stepDuration(MAX_DURATION_MIN - 2, 5)).toBe(MAX_DURATION_MIN);
    expect(stepDuration(MAX_DURATION_MIN, 5)).toBe(MAX_DURATION_MIN);
  });
});

describe('parseDuration', () => {
  it('reads whole minutes', () => {
    expect(parseDuration('45')).toBe(45);
    expect(parseDuration(' 45 ')).toBe(45);
  });

  it('rounds fractions', () => {
    expect(parseDuration('12.6')).toBe(13);
  });

  it('treats empty, zero, negative and unreadable input as "not set"', () => {
    for (const text of ['', '   ', '0', '0.4', '-5', 'abc', 'Infinity', 'NaN']) {
      expect(parseDuration(text), text).toBeNull();
    }
  });

  it('caps at the maximum', () => {
    expect(parseDuration('99999')).toBe(MAX_DURATION_MIN);
  });
});
