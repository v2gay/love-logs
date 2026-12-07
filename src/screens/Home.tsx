import { useMemo } from 'react';
import { useNow } from '../app/clock';
import { useLock } from '../app/lock';
import { averagePerMonth, monthlyCounts, periodOfHour, summarize } from '../domain/stats';
import type { Mood } from '../domain/types';
import { useI18n } from '../i18n';
import { paths } from '../router';
import { useEntries, useSettings } from '../state/context';
import { HaloCard, QuickRow, QuickTile, StatCard } from '../ui/Cards';
import { CapsuleChart } from '../ui/Charts';
import { ControlCircle } from '../ui/Controls';
import { Disc } from '../ui/Disc';
import { RootTitle, Screen, SectionLabel, SectionLink, Stack, StatusLine, rise } from '../ui/Layout';
import { ListCard, TwoLineRow } from '../ui/Lists';
import { WashCard } from '../ui/WashCard';
import { entrySummary, entryTitle } from '../ui/entryText';
import { moodVisual } from '../ui/mood';

/** The four moods offered as one-tap starting points. */
const QUICK_MOODS: readonly Mood[] = ['tender', 'playful', 'passionate', 'relaxed'];
const RECENT_COUNT = 3;

export function Home() {
  const i18n = useI18n();
  const { t } = i18n;
  const now = useNow();
  const entries = useEntries();
  const { hideNotes } = useSettings();
  const lock = useLock();

  const summary = useMemo(() => summarize(entries, now), [entries, now]);
  const months = useMemo(() => monthlyCounts(entries, now, 6), [entries, now]);
  const recent = entries.slice(0, RECENT_COUNT);
  const greeting = t(`home.greeting.${periodOfHour(now.getHours())}`);
  const isEmpty = entries.length === 0;

  return (
    <Screen>
      <RootTitle
        eyebrow={i18n.dateLine(now)}
        title={greeting}
        action={
          lock.enabled ? (
            <ControlCircle icon="lock" label={t('home.lock')} onClick={lock.lockNow} />
          ) : (
            <ControlCircle icon="unlock" label={t('home.setupLock')} href={paths.settings} />
          )
        }
      />

      <Stack>
        <div {...rise(0)}>
          <WashCard
            label={t('home.thisMonth')}
            figure={String(summary.thisMonth)}
            unit={[t('home.unit.top'), t('home.unit.bottom')]}
            sides={[
              { glyph: 'heart', figure: String(summary.total), label: t('home.side.total') },
              {
                glyph: 'calendar',
                figure: summary.daysSinceLast === null ? '–' : String(summary.daysSinceLast),
                label: t('home.side.since'),
              },
            ]}
          />
        </div>

        {isEmpty ? (
          <HaloCard index={1} caption={t('home.empty.caption')}>
            {t('home.empty.body')}
          </HaloCard>
        ) : (
          <StatCard
            {...rise(1)}
            title={t('home.chart.title')}
            note={t('home.chart.note', { n: i18n.number(averagePerMonth(months)) })}
          >
            <CapsuleChart
              ariaLabel={t('home.chart.aria')}
              bars={months.map((month) => ({
                value: month.count,
                label: i18n.monthShort(new Date(month.year, month.month, 1)),
                current: month.isCurrent,
              }))}
            />
          </StatCard>
        )}

        <div {...rise(2)}>
          <SectionLabel>{t('home.quick')}</SectionLabel>
        </div>
        <div {...rise(3)}>
          <QuickRow count={QUICK_MOODS.length}>
            {QUICK_MOODS.map((mood) => (
              <QuickTile
                key={mood}
                glyph={moodVisual(mood).glyph}
                hue={moodVisual(mood).hue}
                label={t(`mood.${mood}`)}
                href={paths.newEntry({ mood })}
              />
            ))}
          </QuickRow>
        </div>

        {recent.length > 0 ? (
          <>
            <div {...rise(4)}>
              <SectionLabel action={<SectionLink href={paths.timeline}>{t('common.seeAll')}</SectionLink>}>
                {t('home.recent')}
              </SectionLabel>
            </div>
            <ListCard {...rise(5)}>
              {recent.map((entry) => {
                const when = new Date(entry.at);
                const visual = moodVisual(entry.mood);
                return (
                  <TwoLineRow
                    key={entry.id}
                    href={paths.detail(entry.id)}
                    lead={<Disc swatch={visual.swatch} size={40} shape="square" glyph={visual.glyph} />}
                    title={entryTitle(i18n, entry)}
                    meta={entrySummary(i18n, entry, hideNotes).text}
                    value={i18n.day(when, now)}
                    sub={i18n.time(when)}
                  />
                );
              })}
            </ListCard>
          </>
        ) : null}

        {summary.last ? (
          <div {...rise(6)}>
            <StatusLine>{t('home.lastLogged', { when: i18n.when(new Date(summary.last.at), now) })}</StatusLine>
          </div>
        ) : null}
      </Stack>
    </Screen>
  );
}
