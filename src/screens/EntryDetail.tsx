import { useState } from 'react';
import { useNow } from '../app/clock';
import type { Entry } from '../domain/types';
import { useI18n } from '../i18n';
import { goBack, paths } from '../router';
import { Card } from '../ui/Cards';
import { Hearts } from '../ui/Charts';
import { ControlCircle } from '../ui/Controls';
import { Disc } from '../ui/Disc';
import { Screen, ScreenTitle, SectionLabel, Stack, StatusLine, TopBar, rise } from '../ui/Layout';
import { FactRow, ListCard } from '../ui/Lists';
import { WashCard } from '../ui/WashCard';
import { entryTitle } from '../ui/entryText';
import { moodVisual } from '../ui/mood';
import { useEntryActions } from './useEntryActions';
import styles from './EntryDetail.module.css';

/** Entries edited within this long of creation still read as "Logged", not "Edited". */
const EDIT_GRACE_MS = 60_000;

export function EntryDetail({ entry }: { entry: Entry }) {
  const i18n = useI18n();
  const { t } = i18n;
  const now = useNow();
  const actions = useEntryActions();
  // Once deleted, render nothing while the screen navigates away.
  const [leaving, setLeaving] = useState(false);
  if (leaving) return null;

  const when = new Date(entry.at);
  const visual = moodVisual(entry.mood);
  const edited = Date.parse(entry.updatedAt) - Date.parse(entry.createdAt) > EDIT_GRACE_MS;
  const stamp = new Date(edited ? entry.updatedAt : entry.createdAt);

  return (
    <Screen plain>
      <TopBar
        leading={<ControlCircle icon="back" label={t('common.back')} onClick={() => goBack(paths.timeline)} />}
        trailing={
          <>
            <ControlCircle
              icon="more"
              label={t('entry.actions')}
              onClick={() =>
                actions.open(entry, {
                  afterDelete: () => {
                    setLeaving(true);
                    goBack(paths.timeline);
                  },
                })
              }
            />
            <ControlCircle tone="iris" icon="pencil" label={t('entry.edit')} href={paths.edit(entry.id)} />
          </>
        }
      />
      <ScreenTitle title={entryTitle(i18n, entry)} subtitle={i18n.when(when, now)} />

      <Stack>
        {entry.durationMin !== null ? (
          <div {...rise(0)}>
            <WashCard
              label={t('detail.duration')}
              figure={String(entry.durationMin)}
              unit={[t('detail.duration.unit.top'), t('detail.duration.unit.bottom')]}
              sides={
                entry.rating !== null
                  ? [{ glyph: 'heart', figure: `${entry.rating}`, label: t('detail.rating') }]
                  : undefined
              }
            />
          </div>
        ) : null}

        <ListCard {...rise(1)}>
          <FactRow
            label={t('detail.mood')}
            value={t(`mood.${entry.mood}`)}
            lead={<Disc swatch={visual.swatch} size={20} glyph={visual.glyph} />}
          />
          {entry.rating !== null ? (
            <FactRow
              label={t('detail.rating')}
              value={t('editor.rating.option', { n: entry.rating })}
              lead={<Hearts value={entry.rating} />}
            />
          ) : null}
          {entry.place ? <FactRow label={t('detail.place')} value={entry.place} /> : null}
          {entry.partner ? <FactRow label={t('detail.partner')} value={entry.partner} /> : null}
          {entry.protection ? (
            <FactRow label={t('detail.protection')} value={t(`protection.${entry.protection}`)} />
          ) : null}
        </ListCard>

        {entry.note ? (
          <>
            <div {...rise(2)}>
              <SectionLabel>{t('detail.notes')}</SectionLabel>
            </div>
            <Card {...rise(3)}>
              <p className={styles.note}>{entry.note}</p>
            </Card>
          </>
        ) : null}

        <div {...rise(4)}>
          <StatusLine>{t(edited ? 'detail.edited' : 'detail.logged', { when: i18n.when(stamp, now) })}</StatusLine>
        </div>
      </Stack>
    </Screen>
  );
}
