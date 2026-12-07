import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LANGUAGE_PREFERENCES, LOCALES } from '../domain/types';
import { en, type MessageKey } from './en';
import { createTranslator, detectLocale, interpolate, resolveLocale } from './translator';
import { zhCN } from './zh-CN';

const keys = Object.keys(en) as MessageKey[];
/** Intl puts a narrow no-break space before AM/PM; tests compare with a plain one. */
const plain = (text: string) => text.replace(/[\u202f\u00a0]/g, ' ');
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

describe('dictionaries', () => {
  it('give Chinese exactly the keys English has', () => {
    expect(Object.keys(zhCN).sort()).toEqual([...keys].sort());
  });

  it('never leave a message empty', () => {
    for (const key of keys) {
      expect(en[key].trim(), `en ${key}`).not.toBe('');
      expect(zhCN[key].trim(), `zh-CN ${key}`).not.toBe('');
    }
  });

  it('take the same placeholders in both languages', () => {
    for (const key of keys) expect(placeholders(zhCN[key]), key).toEqual(placeholders(en[key]));
  });

  it('pair every .one with an .other', () => {
    for (const key of keys.filter((name) => name.endsWith('.one'))) {
      expect(keys, `${key} needs its .other`).toContain(key.replace(/\.one$/, '.other'));
    }
    for (const key of keys.filter((name) => name.endsWith('.other'))) {
      expect(keys, `${key} needs its .one`).toContain(key.replace(/\.other$/, '.one'));
    }
  });

  it('sets no ALL CAPS words, acronyms aside (§3)', () => {
    for (const key of keys) {
      const text = en[key].replace(/\b(?:JSON|CSV)\b/g, '');
      expect(/\b[A-Z]{3,}\b/.test(text), `${key}: "${en[key]}"`).toBe(false);
    }
  });
});

// ── no dead messages ────────────────────────────────────────────────────────

function sourceFiles(dir: string, found: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) sourceFiles(path, found);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\./.test(name) && !['en.ts', 'zh-CN.ts'].includes(name)) found.push(path);
  }
  return found;
}

describe('message usage', () => {
  const source = sourceFiles(join(process.cwd(), 'src'))
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n');
  // `t(`mood.${mood}`)` and friends read a whole family of keys.
  const families = [...source.matchAll(/`([\w.-]+)\$\{/g)].map((match) => match[1] ?? '');

  it('uses every key somewhere', () => {
    const unused = keys.filter((key) => {
      const base = key.replace(/\.(one|other)$/, '');
      const literal = (name: string) => ['\'', '"', '`'].some((quote) => source.includes(`${quote}${name}${quote}`));
      return !literal(key) && !literal(base) && !families.some((family) => key.startsWith(family));
    });
    expect(unused).toEqual([]);
  });

  it('only asks for keys that exist', () => {
    const asked = [...source.matchAll(/\b(?:t|tn)\(\s*'([\w.-]+)'/g)].map((match) => match[1] ?? '');
    const missing = asked.filter((name) => !keys.includes(name as MessageKey) && !keys.includes(`${name}.other` as MessageKey));
    expect(missing).toEqual([]);
  });
});

// ── interpolation and locale choice ─────────────────────────────────────────

describe('interpolate', () => {
  it('fills placeholders and leaves unknown ones visible', () => {
    expect(interpolate('{a} and {b}', { a: 1, b: 'two' })).toBe('1 and two');
    expect(interpolate('{a} and {b}', { a: 1 })).toBe('1 and {b}');
    expect(interpolate('plain')).toBe('plain');
  });

  it('does not read inherited properties', () => {
    expect(interpolate('{toString}', {})).toBe('{toString}');
  });
});

describe('locale choice', () => {
  it('follows the browser list, with Traditional Chinese reading as Simplified', () => {
    expect(detectLocale(['fr-FR', 'en-GB'])).toBe('en');
    expect(detectLocale(['zh-TW', 'en'])).toBe('zh-CN');
    expect(detectLocale(['zh-Hant-HK'])).toBe('zh-CN');
    expect(detectLocale([])).toBe('en');
    expect(detectLocale(['ja-JP'])).toBe('en');
  });

  it('honours an explicit preference over the browser', () => {
    expect(resolveLocale('en', ['zh-CN'])).toBe('en');
    expect(resolveLocale('zh-CN', ['en-US'])).toBe('zh-CN');
    expect(resolveLocale('auto', ['zh-CN'])).toBe('zh-CN');
  });
});

describe('supported languages', () => {
  it.each(LOCALES)('%s is reachable from the browser list, the preference and the picker', (locale) => {
    expect(createTranslator(locale).locale).toBe(locale);
    expect(detectLocale([locale])).toBe(locale);
    expect(resolveLocale(locale, ['fr-FR'])).toBe(locale);
    expect(keys).toContain(`settings.language.${locale}`);
  });

  it('names every choice the picker offers', () => {
    for (const preference of LANGUAGE_PREFERENCES) expect(keys).toContain(`settings.language.${preference}`);
  });

  it('calls each language by its own name, whichever language the app is in', () => {
    // Someone who landed in the wrong language must still be able to find theirs.
    for (const locale of LOCALES) {
      expect(zhCN[`settings.language.${locale}`], locale).toBe(en[`settings.language.${locale}`]);
    }
  });
});

describe('translator', () => {
  const english = createTranslator('en');
  const chinese = createTranslator('zh-CN');
  const noon = new Date(2026, 11, 7, 12, 0); // Monday 7 December 2026

  it('chooses plural forms', () => {
    expect(english.tn('entries', 1)).toBe('1 Entry');
    expect(english.tn('entries', 0)).toBe('0 Entries');
    expect(english.tn('entries', 12)).toBe('12 Entries');
    expect(english.tn('entriesLower', 1)).toBe('1 entry');
    expect(chinese.tn('entries', 1)).toContain('1');
  });

  it('starts calendars on Sunday in English and Monday in Chinese', () => {
    expect(english.weekStart).toBe(0);
    expect(chinese.weekStart).toBe(1);
  });

  it('names weekdays for the day number, Sunday first', () => {
    expect([0, 1, 6].map((day) => english.weekday(day))).toEqual(['Sunday', 'Monday', 'Saturday']);
    expect([0, 1, 6].map((day) => english.weekdayNarrow(day))).toEqual(['S', 'M', 'S']);
    expect(chinese.weekdayNarrow(1)).toBe('一');
    expect(chinese.weekdayNarrow(0)).toBe('日');
  });

  it('writes a complete moment for the entry form', () => {
    const evening = new Date(2026, 11, 7, 21, 30);
    expect(plain(english.dateTime(evening))).toBe('Mon, Dec 7, 2026, 9:30 PM');
    expect(chinese.dateTime(evening)).toBe('2026年12月7日周一 21:30');
  });

  it('writes the line above a root title', () => {
    expect(english.dateLine(noon)).toBe('Monday, December 7');
    expect(chinese.dateLine(noon)).toBe('12月7日星期一');
  });

  it('says today, yesterday, a weekday, or a date', () => {
    const at = (day: number) => new Date(2026, 11, day, 20, 30);
    expect(plain(english.when(at(7), noon))).toBe('Today at 8:30 PM');
    expect(plain(english.when(at(6), noon))).toBe('Yesterday at 8:30 PM');
    expect(plain(english.when(at(3), noon))).toBe('Thursday at 8:30 PM');
    expect(plain(english.when(at(1), noon))).toBe('Tuesday at 8:30 PM'); // six days ago
    expect(plain(english.when(new Date(2026, 10, 30, 20, 30), noon))).toBe('Nov 30 at 8:30 PM'); // a week ago
    expect(plain(english.when(new Date(2025, 2, 8, 20, 30), noon))).toBe('Mar 8, 2025 at 8:30 PM');
    expect(english.day(at(7), noon)).toBe('Today');
    expect(english.day(at(6), noon)).toBe('Yesterday');
    expect(chinese.day(at(6), noon)).toBe('昨天');
  });

  it('names a month on its own in each language\'s usual way', () => {
    const december = new Date(2026, 11, 7);
    expect(english.month(december)).toBe('December');
    expect(chinese.month(december)).toBe('12月');
    expect(english.monthYear(december)).toBe('December 2026');
    expect(chinese.monthYear(december)).toBe('2026年12月');
  });

  it('formats chart axis labels', () => {
    expect(plain(english.hour(6))).toBe('6 AM');
    expect(plain(english.hour(0))).toBe('12 AM');
    expect(plain(english.hour(18))).toBe('6 PM');
    expect(chinese.hour(18)).toBe('18时');
    expect(english.monthShort(new Date(2026, 6, 1))).toBe('Jul');
    expect(chinese.monthShort(new Date(2026, 6, 1))).toBe('7月');
  });

  it('formats numbers by locale and precision', () => {
    expect(english.number(5.25)).toBe('5.3');
    expect(english.number(5.25, 0)).toBe('5');
    expect(english.number(1234.5, 1)).toBe('1,234.5');
  });
});
