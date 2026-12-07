import { calendarDaysBetween } from '../domain/dates';
import { LOCALES, type LanguagePreference, type Locale } from '../domain/types';
import { en, type MessageKey } from './en';
import { zhCN } from './zh-CN';

export type Params = Record<string, string | number>;

/** `entries` for the paired `entries.one` / `entries.other` messages. */
export type PluralBase = MessageKey extends infer K ? (K extends `${infer B}.other` ? B : never) : never;

interface LocaleConfig {
  /** Every message; the type system insists on every key. */
  messages: Record<MessageKey, string>;
  /** The first day of the week in calendars: 0 = Sunday, 1 = Monday. */
  weekStart: 0 | 1;
  /** How a weekday reads in running text: "Monday" (long) or "周一" (short). */
  weekdayStyle: 'long' | 'short';
  /** How a month stands alone: "December" (long) or "12月" (short; the long form is "十二月"). */
  monthStyle: 'long' | 'short';
  /** Whether a browser language tag (lower-cased, e.g. `zh-hant-tw`) should show this locale. */
  matches(tag: string): boolean;
}

/**
 * Everything that differs from one language to the next, in one table. Adding
 * a language starts here: the compiler lists what is still missing, and the
 * README's "Languages" section walks through the rest.
 */
const LOCALE_CONFIG: Record<Locale, LocaleConfig> = {
  'zh-CN': {
    messages: zhCN,
    weekStart: 1,
    weekdayStyle: 'short',
    monthStyle: 'short',
    // Traditional Chinese (zh-TW, zh-HK, zh-Hant) reads Simplified until it has its own dictionary.
    matches: (tag) => tag.startsWith('zh'),
  },
  en: {
    messages: en,
    weekStart: 0,
    weekdayStyle: 'long',
    monthStyle: 'long',
    matches: (tag) => tag.startsWith('en'),
  },
};

/** Shown when none of the browser's languages is supported. */
export const DEFAULT_LOCALE: Locale = 'en';

/** Picks a supported locale from the browser's language list, first match wins. */
export function detectLocale(languages: readonly string[]): Locale {
  for (const language of languages) {
    const tag = language.toLowerCase();
    const locale = LOCALES.find((candidate) => LOCALE_CONFIG[candidate].matches(tag));
    if (locale) return locale;
  }
  return DEFAULT_LOCALE;
}

export function resolveLocale(preference: LanguagePreference, languages: readonly string[]): Locale {
  return preference === 'auto' ? detectLocale(languages) : preference;
}

export function interpolate(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : placeholder,
  );
}

export interface Translator {
  locale: Locale;
  /** The first day of the week in calendars: 0 = Sunday, 1 = Monday. */
  weekStart: 0 | 1;
  t(key: MessageKey, params?: Params): string;
  /** A plural message: `tn('entries', 3)` → "3 Entries". */
  tn(base: PluralBase, count: number, params?: Params): string;
  number(value: number, maximumFractionDigits?: number): string;
  time(date: Date): string;
  /** "Mar 8", or "Mar 8, 2025" outside the current year. */
  date(date: Date, now: Date): string;
  /** "Mon, Dec 7, 2026, 9:30 PM" / "2026年12月7日周一 21:30": a complete moment, for the entry form. */
  dateTime(date: Date): string;
  /** "Monday, December 7" / "12月7日星期一": the line above a root screen's title. */
  dateLine(date: Date): string;
  /** "Today", "Yesterday", or a short date. */
  day(date: Date, now: Date): string;
  /** "March 2026" / "2026年3月". */
  monthYear(date: Date): string;
  /** A month by itself: "December" / "12月". */
  month(date: Date): string;
  /** A month on a chart axis: "Jul" / "7月". */
  monthShort(date: Date): string;
  /** A weekday name in running text, `day` 0 = Sunday. */
  weekday(day: number): string;
  /** A single-letter (English) or single-character (Chinese) weekday for chart headers. */
  weekdayNarrow(day: number): string;
  /** An hour on a chart axis: "6 AM" / "6时". */
  hour(hour: number): string;
  /** "Today at 8:30 PM", "Saturday at 8:30 PM", "Mar 8 at 8:30 PM". */
  when(date: Date, now: Date): string;
}

const cache = new Map<Locale, Translator>();

export function createTranslator(locale: Locale): Translator {
  const cached = cache.get(locale);
  if (cached) return cached;

  const config = LOCALE_CONFIG[locale];
  const dictionary = config.messages;
  const plurals = new Intl.PluralRules(locale);
  const numberFormats = new Map<number, Intl.NumberFormat>();
  const timeFormat = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });
  const shortDate = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' });
  const longDate = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' });
  const dateTimeFormat = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  const dateLineFormat = new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric' });
  const monthYearFormat = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });
  const monthFormat = new Intl.DateTimeFormat(locale, { month: config.monthStyle });
  const monthShortFormat = new Intl.DateTimeFormat(locale, { month: 'short' });
  const hourFormat = new Intl.DateTimeFormat(locale, { hour: 'numeric' });
  const weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: config.weekdayStyle });
  const weekdayNarrowFormat = new Intl.DateTimeFormat(locale, { weekday: 'narrow' });

  // 1 January 2023 was a Sunday, so `new Date(2023, 0, 1 + day)` is weekday `day`.
  const referenceDay = (day: number) => new Date(2023, 0, 1 + day);

  const translator: Translator = {
    locale,
    weekStart: config.weekStart,
    t: (key, params) => interpolate(dictionary[key], params),
    tn: (base, count, params) => {
      const one = `${base}.one` as MessageKey;
      const key = plurals.select(count) === 'one' && one in dictionary ? one : (`${base}.other` as MessageKey);
      return interpolate(dictionary[key], { n: count, ...params });
    },
    number: (value, maximumFractionDigits = 1) => {
      let format = numberFormats.get(maximumFractionDigits);
      if (!format) {
        format = new Intl.NumberFormat(locale, { maximumFractionDigits });
        numberFormats.set(maximumFractionDigits, format);
      }
      return format.format(value);
    },
    time: (date) => timeFormat.format(date),
    date: (date, now) => (date.getFullYear() === now.getFullYear() ? shortDate : longDate).format(date),
    dateTime: (date) => dateTimeFormat.format(date),
    dateLine: (date) => dateLineFormat.format(date),
    day: (date, now) => {
      const days = calendarDaysBetween(date, now);
      if (days === 0) return dictionary['common.today'];
      if (days === 1) return dictionary['common.yesterday'];
      return translator.date(date, now);
    },
    monthYear: (date) => monthYearFormat.format(date),
    month: (date) => monthFormat.format(date),
    monthShort: (date) => monthShortFormat.format(date),
    weekday: (day) => weekdayFormat.format(referenceDay(day)),
    weekdayNarrow: (day) => weekdayNarrowFormat.format(referenceDay(day)),
    hour: (hour) => hourFormat.format(new Date(2023, 0, 1, hour)),
    when: (date, now) => {
      const time = timeFormat.format(date);
      const days = calendarDaysBetween(date, now);
      if (days === 0) return interpolate(dictionary['when.today'], { time });
      if (days === 1) return interpolate(dictionary['when.yesterday'], { time });
      if (days > 1 && days < 7) {
        return interpolate(dictionary['when.weekday'], { weekday: weekdayFormat.format(date), time });
      }
      return interpolate(dictionary['when.date'], { date: translator.date(date, now), time });
    },
  };
  cache.set(locale, translator);
  return translator;
}
