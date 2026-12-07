import { describe, expect, it } from 'vitest';
import { local, makeEntry } from '../test/factories';
import { csvField, entriesToCsv } from './csv';

describe('csvField', () => {
  it('leaves plain values alone', () => {
    expect(csvField('hello')).toBe('hello');
    expect(csvField(42)).toBe('42');
    expect(csvField(null)).toBe('');
  });

  it('quotes commas, quotes and line breaks, doubling inner quotes', () => {
    expect(csvField('a,b')).toBe('"a,b"');
    expect(csvField('say "hi"')).toBe('"say ""hi"""');
    expect(csvField('line one\nline two')).toBe('"line one\nline two"');
    expect(csvField('cr\rlf')).toBe('"cr\rlf"');
  });

  it.each(['=SUM(A1:A9)', '+1', '-1', '@cmd', '\tindent'])('neutralises the formula trigger in text %j', (value) => {
    expect(csvField(value, true).replace(/^"/, '').startsWith("'")).toBe(true);
  });

  it('does not touch numbers or non-text columns that start with a dash', () => {
    expect(csvField('-')).toBe('-');
    expect(csvField(-5)).toBe('-5');
  });
});

describe('entriesToCsv', () => {
  it('starts with a BOM, a header and uses CRLF line endings', () => {
    const csv = entriesToCsv([]);
    expect(csv.startsWith('\uFEFFdate,time,duration_min,rating,mood,protection,place,partner,note\r\n')).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  it('writes one row per entry, newest first, in local time', () => {
    const csv = entriesToCsv([
      makeEntry(local(2026, 12, 1, 9, 5), { mood: 'playful' }),
      makeEntry(local(2026, 12, 5, 22, 30), {
        mood: 'cozy',
        durationMin: 40,
        rating: 4,
        protection: 'used',
        place: 'Home, sweet home',
        partner: 'Alex',
        note: 'Line one\nLine "two"',
      }),
    ]);
    const lines = csv.replace('\uFEFF', '').split('\r\n');
    expect(lines[1]).toBe('2026-12-05,22:30,40,4,cozy,used,"Home, sweet home",Alex,"Line one\nLine ""two"""');
    // The note's embedded newline splits the physical line, so check the next row by content.
    expect(csv).toContain('2026-12-01,09:05,,,playful,,,,');
  });

  it('guards free text against formula injection', () => {
    const csv = entriesToCsv([makeEntry(local(2026, 12, 5), { note: '=HYPERLINK("http://x")' })]);
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`);
  });
});
