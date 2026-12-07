import { describe, expect, it } from 'vitest';
import { createTranslator } from '../i18n/translator';
import { local, makeEntry } from '../test/factories';
import { entryFacts, entrySummary, entryTitle } from './entryText';

const english = createTranslator('en');
const chinese = createTranslator('zh-CN');

describe('entryTitle', () => {
  it('names the mood and the part of the day', () => {
    expect(entryTitle(english, makeEntry(local(2026, 12, 5, 23), { mood: 'tender' }))).toBe('Tender night');
    expect(entryTitle(english, makeEntry(local(2026, 12, 6, 9), { mood: 'cozy' }))).toBe('Cozy morning');
    expect(entryTitle(english, makeEntry(local(2026, 12, 6, 14), { mood: 'playful' }))).toBe('Playful afternoon');
    expect(entryTitle(english, makeEntry(local(2026, 12, 6, 19), { mood: 'relaxed' }))).toBe('Relaxed evening');
  });

  it('reads naturally in Chinese', () => {
    expect(entryTitle(chinese, makeEntry(local(2026, 12, 5, 23), { mood: 'tender' }))).toBe('温柔的深夜');
  });
});

describe('entryFacts', () => {
  it('lists place, partner and duration in that order, skipping what is missing', () => {
    const entry = makeEntry(local(2026, 12, 5), { place: 'Cabin', partner: 'Alex', durationMin: 40 });
    expect(entryFacts(english, entry)).toEqual(['Cabin', 'with Alex', '40 min']);
    expect(entryFacts(english, makeEntry(local(2026, 12, 5), { durationMin: 20 }))).toEqual(['20 min']);
    expect(entryFacts(english, makeEntry(local(2026, 12, 5)))).toEqual([]);
  });
});

describe('entrySummary', () => {
  it('shows the note, or a quiet stand-in when notes are hidden', () => {
    const entry = makeEntry(local(2026, 12, 5), { note: 'The best night.' });
    expect(entrySummary(english, entry, false)).toEqual({ text: 'The best night.', muted: false });
    expect(entrySummary(english, entry, true)).toEqual({ text: 'Note hidden', muted: true });
  });

  it('falls back to the particulars, then to a gentle "no details"', () => {
    const facts = makeEntry(local(2026, 12, 5), { place: 'Home', durationMin: 30 });
    expect(entrySummary(english, facts, true)).toEqual({ text: 'Home · 30 min', muted: true });
    expect(entrySummary(english, makeEntry(local(2026, 12, 5)), false)).toEqual({ text: 'No details added', muted: true });
  });

  it('does not let hidden notes hide the particulars', () => {
    const entry = makeEntry(local(2026, 12, 5), { place: 'Home' });
    expect(entrySummary(english, entry, true).text).toBe('Home');
  });
});
