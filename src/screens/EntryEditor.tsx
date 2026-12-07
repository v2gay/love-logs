import { useId, useState } from 'react';
import { useNow } from '../app/clock';
import { floorToMinute, fromLocalInputValue, toLocalInputValue } from '../domain/dates';
import {
  MAX_DURATION_MIN,
  MAX_NOTE_LENGTH,
  MAX_PARTNER_LENGTH,
  MAX_PLACE_LENGTH,
  MOODS,
  PROTECTIONS,
  type Entry,
  type EntryDraft,
  type Mood,
  type Protection,
  type Rating,
} from '../domain/types';
import { useI18n } from '../i18n';
import { goBack, paths } from '../router';
import { useEntries, useStore } from '../state/context';
import { RatingPicker } from '../ui/Charts';
import { Chip, ChipCircle, Chips, ControlCircle } from '../ui/Controls';
import {
  DateTimeField,
  FormBlock,
  FormCard,
  FormHint,
  FormInput,
  FormRow,
  FormSuggest,
  FormTextarea,
} from '../ui/Form';
import { stepDuration, parseDuration } from '../ui/duration';
import { Screen, ScreenTitle, SectionLabel, Stack, TopBar, rise } from '../ui/Layout';
import { useSheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import styles from './EntryEditor.module.css';

interface FormState {
  when: string;
  duration: number | null;
  rating: Rating | null;
  mood: Mood;
  protection: Protection | null;
  place: string;
  partner: string;
  note: string;
}

export interface EditorPreset {
  mood?: Mood;
  at?: string;
}

function initialState(entry: Entry | undefined, preset: EditorPreset, now: Date): FormState {
  if (entry) {
    return {
      when: toLocalInputValue(new Date(entry.at)),
      duration: entry.durationMin,
      rating: entry.rating,
      mood: entry.mood,
      protection: entry.protection,
      place: entry.place,
      partner: entry.partner,
      note: entry.note,
    };
  }
  return {
    when: toLocalInputValue(floorToMinute(preset.at ? new Date(preset.at) : now)),
    duration: null,
    rating: null,
    mood: preset.mood ?? 'tender',
    protection: null,
    place: '',
    partner: '',
    note: '',
  };
}

/** The most recent distinct non-empty values, newest first, for one-tap reuse. */
function recentValues(entries: readonly Entry[], pick: (entry: Entry) => string, limit = 4): string[] {
  const seen = new Set<string>();
  const values: string[] = [];
  for (const entry of entries) {
    const value = pick(entry);
    const key = value.toLowerCase();
    if (!value || seen.has(key)) continue;
    seen.add(key);
    values.push(value);
    if (values.length === limit) break;
  }
  return values;
}

/** Creates a new entry, or edits `entry`. Mount it with a `key` so a new route starts fresh. */
export function EntryEditor({ entry, preset = {} }: { entry?: Entry; preset?: EditorPreset }) {
  const i18n = useI18n();
  const { t } = i18n;
  const store = useStore();
  const entries = useEntries();
  const toast = useToast();
  const sheet = useSheet();
  const now = useNow();
  const ids = { when: useId(), place: useId(), partner: useId(), duration: useId() };

  const [initial] = useState(() => initialState(entry, preset, now));
  const [form, setForm] = useState<FormState>(initial);
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));

  const date = fromLocalInputValue(form.when);
  const isDirty = JSON.stringify(form) !== JSON.stringify(initial);
  const isFuture = date !== null && date.getTime() > now.getTime() + 60_000;

  const places = recentValues(entries, (e) => e.place).filter((p) => p.toLowerCase() !== form.place.trim().toLowerCase());
  const partners = recentValues(entries, (e) => e.partner).filter(
    (p) => p.toLowerCase() !== form.partner.trim().toLowerCase(),
  );

  const leave = () => goBack(entry ? paths.detail(entry.id) : paths.home);

  const cancel = () => {
    if (!isDirty) {
      leave();
      return;
    }
    sheet.open({
      title: t('editor.discard.title'),
      cancelLabel: t('editor.discard.keep'),
      actions: [{ label: t('editor.discard.confirm'), destructive: true, onSelect: leave }],
    });
  };

  const save = () => {
    if (!date) return;
    const draft: EntryDraft = {
      at: date.toISOString(),
      mood: form.mood,
      durationMin: form.duration,
      rating: form.rating,
      protection: form.protection,
      place: form.place,
      partner: form.partner,
      note: form.note,
    };
    if (entry) store.updateEntry(entry.id, draft);
    else store.addEntry(draft);
    toast.show(t('editor.saved'));
    leave();
  };

  return (
    <Screen plain>
      <TopBar
        leading={<ControlCircle icon="close" label={t('common.cancel')} onClick={cancel} />}
        trailing={<ControlCircle tone="iris" icon="check" label={t('editor.save')} onClick={save} disabled={!date} />}
      />
      <ScreenTitle title={t(entry ? 'editor.edit' : 'editor.new')} subtitle={t('editor.status')} />

      <Stack>
        <FormCard {...rise(0)}>
          <FormRow label={t('editor.when')} htmlFor={ids.when}>
            <DateTimeField
              id={ids.when}
              value={form.when}
              display={date ? i18n.dateTime(date) : '—'}
              onChange={(value) => set('when', value)}
            />
          </FormRow>
          {isFuture ? <FormHint>{t('editor.when.future')}</FormHint> : null}
          <FormRow label={t('editor.duration')} htmlFor={ids.duration}>
            <div className={styles.stepper}>
              <ChipCircle
                icon="minus"
                label={t('editor.duration.less')}
                disabled={form.duration === null}
                onClick={() => set('duration', stepDuration(form.duration, -5))}
              />
              <input
                id={ids.duration}
                className={styles.stepInput}
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_DURATION_MIN}
                placeholder="–"
                value={form.duration ?? ''}
                onChange={(event) => set('duration', parseDuration(event.target.value))}
              />
              <ChipCircle
                icon="plus"
                label={t('editor.duration.more')}
                disabled={form.duration !== null && form.duration >= MAX_DURATION_MIN}
                onClick={() => set('duration', stepDuration(form.duration, 5))}
              />
              <span className={styles.stepUnit}>{t('editor.duration.unit')}</span>
            </div>
          </FormRow>
          <FormRow label={t('editor.rating')}>
            <RatingPicker
              label={t('editor.rating')}
              value={form.rating}
              onChange={(rating) => set('rating', rating)}
              optionLabel={(rating) => t('editor.rating.option', { n: rating })}
            />
          </FormRow>
        </FormCard>

        <div {...rise(1)}>
          <SectionLabel>{t('editor.mood')}</SectionLabel>
        </div>
        <FormCard {...rise(2)}>
          <FormBlock>
            <Chips inCard label={t('editor.mood')}>
              {MOODS.map((mood) => (
                <Chip key={mood} selected={form.mood === mood} onClick={() => set('mood', mood)}>
                  {t(`mood.${mood}`)}
                </Chip>
              ))}
            </Chips>
          </FormBlock>
        </FormCard>

        <div {...rise(3)}>
          <SectionLabel>{t('editor.protection')}</SectionLabel>
        </div>
        <FormCard {...rise(4)}>
          <FormBlock>
            <Chips inCard label={t('editor.protection')}>
              {PROTECTIONS.map((value) => (
                <Chip
                  key={value}
                  selected={form.protection === value}
                  onClick={() => set('protection', form.protection === value ? null : value)}
                >
                  {t(`protection.${value}`)}
                </Chip>
              ))}
            </Chips>
          </FormBlock>
        </FormCard>

        <FormCard {...rise(5)}>
          <FormRow label={t('editor.place')} htmlFor={ids.place}>
            <FormInput
              id={ids.place}
              value={form.place}
              maxLength={MAX_PLACE_LENGTH}
              placeholder={t('editor.optional')}
              autoComplete="off"
              enterKeyHint="next"
              onChange={(event) => set('place', event.target.value)}
            />
          </FormRow>
          {places.length > 0 ? (
            <FormSuggest>
              <Chips inCard scroll label={t('editor.recent')}>
                {places.map((place) => (
                  <Chip key={place} selected={false} onClick={() => set('place', place)}>
                    {place}
                  </Chip>
                ))}
              </Chips>
            </FormSuggest>
          ) : null}
          <FormRow label={t('editor.partner')} htmlFor={ids.partner}>
            <FormInput
              id={ids.partner}
              value={form.partner}
              maxLength={MAX_PARTNER_LENGTH}
              placeholder={t('editor.optional')}
              autoComplete="off"
              enterKeyHint="done"
              onChange={(event) => set('partner', event.target.value)}
            />
          </FormRow>
          {partners.length > 0 ? (
            <FormSuggest>
              <Chips inCard scroll label={t('editor.recent')}>
                {partners.map((partner) => (
                  <Chip key={partner} selected={false} onClick={() => set('partner', partner)}>
                    {partner}
                  </Chip>
                ))}
              </Chips>
            </FormSuggest>
          ) : null}
        </FormCard>

        <div {...rise(6)}>
          <SectionLabel>{t('editor.notes')}</SectionLabel>
        </div>
        <FormCard {...rise(7)}>
          <FormTextarea
            aria-label={t('editor.notes')}
            value={form.note}
            maxLength={MAX_NOTE_LENGTH}
            placeholder={t('editor.notes.placeholder')}
            counter={form.note.length > 0 ? t('editor.notes.count', { n: form.note.length, max: MAX_NOTE_LENGTH }) : undefined}
            onChange={(event) => set('note', event.target.value)}
          />
        </FormCard>
      </Stack>
    </Screen>
  );
}
