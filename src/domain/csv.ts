import { toLocalInputValue } from './dates';
import { sortEntries } from './stats';
import type { Entry, Mood, Protection } from './types';

/** The columns of the export, left to right. */
export const CSV_COLUMNS = [
  'date',
  'time',
  'duration',
  'rating',
  'mood',
  'protection',
  'place',
  'partner',
  'note',
] as const;
export type CsvColumn = (typeof CSV_COLUMNS)[number];

/** How an export words its header row and the two columns that hold a choice. */
export interface CsvLabels {
  column(column: CsvColumn): string;
  mood(mood: Mood): string;
  protection(protection: Protection): string;
}

/** Stable identifiers (`duration_min`, `cozy`, `used`): what other tools can match on. */
export const PLAIN_CSV_LABELS: CsvLabels = {
  column: (column) => (column === 'duration' ? 'duration_min' : column),
  mood: (mood) => mood,
  protection: (protection) => protection,
};

/**
 * Quotes a field when needed (RFC 4180). Text typed by a person is also
 * neutralised against spreadsheet formula injection: a leading `=`, `+`, `-`
 * or `@` would otherwise be evaluated by Excel or Sheets on open.
 */
export function csvField(value: string | number | null, isText = false): string {
  let field = value === null ? '' : String(value);
  if (isText && /^[=+\-@\t\r]/.test(field)) field = `'${field}`;
  return /[",\r\n]/.test(field) ? `"${field.replace(/"/g, '""')}"` : field;
}

/**
 * A spreadsheet-friendly export, newest first. UTF-8 with a BOM so Excel reads
 * Chinese. Pass the app's own wording as `labels` to get a header and choices
 * in the person's language; the default keeps plain identifiers.
 */
export function entriesToCsv(entries: readonly Entry[], labels: CsvLabels = PLAIN_CSV_LABELS): string {
  const header = CSV_COLUMNS.map((column) => csvField(labels.column(column), true));
  const rows = sortEntries(entries).map((entry) => {
    const [date = '', time = ''] = toLocalInputValue(new Date(entry.at)).split('T');
    return [
      csvField(date),
      csvField(time),
      csvField(entry.durationMin),
      csvField(entry.rating),
      csvField(labels.mood(entry.mood), true),
      csvField(entry.protection === null ? null : labels.protection(entry.protection), true),
      csvField(entry.place, true),
      csvField(entry.partner, true),
      csvField(entry.note, true),
    ].join(',');
  });
  return `\uFEFF${[header.join(','), ...rows].join('\r\n')}\r\n`;
}
