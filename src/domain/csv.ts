import { toLocalInputValue } from './dates';
import { sortEntries } from './stats';
import type { Entry } from './types';

const HEADER = ['date', 'time', 'duration_min', 'rating', 'mood', 'protection', 'place', 'partner', 'note'] as const;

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

/** A spreadsheet-friendly export, newest first. UTF-8 with a BOM so Excel reads Chinese. */
export function entriesToCsv(entries: readonly Entry[]): string {
  const rows = sortEntries(entries).map((entry) => {
    const [date = '', time = ''] = toLocalInputValue(new Date(entry.at)).split('T');
    return [
      csvField(date),
      csvField(time),
      csvField(entry.durationMin),
      csvField(entry.rating),
      csvField(entry.mood),
      csvField(entry.protection),
      csvField(entry.place, true),
      csvField(entry.partner, true),
      csvField(entry.note, true),
    ].join(',');
  });
  return `\uFEFF${[HEADER.join(','), ...rows].join('\r\n')}\r\n`;
}
