import { periodOfHour } from '../domain/stats';
import type { Entry } from '../domain/types';
import type { Translator } from '../i18n';

/** "Tender night", "温柔的深夜": the mood and the part of the day. */
export function entryTitle(i18n: Translator, entry: Entry): string {
  const period = periodOfHour(new Date(entry.at).getHours());
  return i18n.t('entry.title', { mood: i18n.t(`mood.${entry.mood}`), period: i18n.t(`period.${period}`) });
}

/** The optional particulars of an entry as short phrases: place, partner, duration. */
export function entryFacts(i18n: Translator, entry: Entry): string[] {
  const facts: string[] = [];
  if (entry.place) facts.push(entry.place);
  if (entry.partner) facts.push(i18n.t('entry.withPartner', { name: entry.partner }));
  if (entry.durationMin !== null) facts.push(i18n.t('entry.minutes', { n: entry.durationMin }));
  return facts;
}

/**
 * The line shown in lists: the note when there is one (or a quiet stand-in when
 * notes are hidden), otherwise the particulars, otherwise a gentle "no details".
 */
export function entrySummary(
  i18n: Translator,
  entry: Entry,
  hideNotes: boolean,
): { text: string; muted: boolean } {
  if (entry.note) {
    return hideNotes ? { text: i18n.t('entry.noteHidden'), muted: true } : { text: entry.note, muted: false };
  }
  const facts = entryFacts(i18n, entry);
  return facts.length > 0
    ? { text: facts.join(' · '), muted: true }
    : { text: i18n.t('entry.noDetails'), muted: true };
}
