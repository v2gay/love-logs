import { useMemo, useState } from 'react';
import { useNow } from '../app/clock';
import {
  averageDuration,
  averagePerMonth,
  averageRating,
  calendarMonth,
  firstEntryDate,
  hourHistogram,
  lastDays,
  monthlyCounts,
  moodExtremes,
  peakIndex,
  pickInsight,
  weekdayHistogram,
} from '../domain/stats';
import type { Mood } from '../domain/types';
import { useI18n } from '../i18n';
import { useEntries } from '../state/context';
import { HaloCard, SmallTile, StatCard, TileRow } from '../ui/Cards';
import { CapsuleChart, DiscCalendar, ProgressLine } from '../ui/Charts';
import { ChipCircle } from '../ui/Controls';
import { RootTitle, Screen, Stack, rise } from '../ui/Layout';
import { moodVisual } from '../ui/mood';
import { WashCard, type StripDay } from '../ui/WashCard';

const HOUR_LABEL_EVERY = 6;
const PACE_MONTHS = 6;

export function Insights() {
  const i18n = useI18n();
  const { t, tn } = i18n;
  const now = useNow();
  const entries = useEntries();
  const [monthOffset, setMonthOffset] = useState(0);

  const first = useMemo(() => firstEntryDate(entries), [entries]);
  const week = useMemo(() => lastDays(entries, now, 7), [entries, now]);
  const hours = useMemo(() => hourHistogram(entries), [entries]);
  const weekdays = useMemo(() => weekdayHistogram(entries), [entries]);
  const extremes = useMemo(() => moodExtremes(entries), [entries]);
  const insight = useMemo(() => pickInsight(entries), [entries]);

  // The calendar's month as a running count of months, so stepping is plain arithmetic.
  const viewIndex = now.getFullYear() * 12 + now.getMonth() + monthOffset;
  const viewYear = Math.floor(viewIndex / 12);
  const viewMonth = viewIndex % 12;
  const viewed = new Date(viewYear, viewMonth, 1);
  const month = useMemo(
    () => calendarMonth(entries, viewYear, viewMonth, now, i18n.weekStart),
    [entries, viewYear, viewMonth, now, i18n.weekStart],
  );
  const canGoBack = first !== null && viewIndex > first.getFullYear() * 12 + first.getMonth();

  const total = entries.length;
  const weekCount = week.reduce((sum, day) => sum + day.count, 0);
  const strip: StripDay[] = week.map((day) => ({
    letter: i18n.weekdayNarrow(day.date.getDay()),
    state: day.isToday ? (day.count > 0 ? 'today-recorded' : 'today') : day.count > 0 ? 'recorded' : 'empty',
  }));

  const rating = averageRating(entries);
  const minutes = averageDuration(entries);
  const pace = useMemo(() => averagePerMonth(monthlyCounts(entries, now, PACE_MONTHS)), [entries, now]);
  const hourPeak = peakIndex(hours);
  const weekdayPeak = peakIndex(weekdays);
  const weekdayOrder = Array.from({ length: 7 }, (_, index) => (index + i18n.weekStart) % 7);

  const protectionKnown = entries.filter((entry) => entry.protection === 'used' || entry.protection === 'none');
  const protectionUsed = protectionKnown.filter((entry) => entry.protection === 'used').length;

  const suggestion =
    insight.kind === 'needMore'
      ? { text: t('insights.suggestion.needMore', { n: insight.need - insight.have }), caption: undefined }
      : {
          text:
            insight.kind === 'topSlot'
              ? t('insights.suggestion.topSlot', {
                  weekday: i18n.weekday(insight.weekday),
                  period: t(`period.${insight.period}`),
                })
              : t('insights.suggestion.topPeriod', { period: t(`period.${insight.period}`) }),
          caption: t('insights.suggestion.caption', { count: tn('entriesLower', insight.total) }),
        };

  const moodTile = (kind: 'most' | 'least', value: { mood: Mood; count: number }) => {
    const visual = moodVisual(value.mood);
    return (
      <SmallTile
        swatch={visual.swatch}
        glyph={visual.glyph}
        caption={t(kind === 'most' ? 'insights.mood.most' : 'insights.mood.least')}
        name={t(`mood.${value.mood}`)}
        value={tn('insights.mood.caption', value.count)}
      />
    );
  };

  let order = 0;
  return (
    <Screen>
      <RootTitle
        title={t('insights.title')}
        subtitle={
          first
            ? t('insights.subtitle', { count: tn('entriesLower', total), month: i18n.month(first) })
            : t('insights.subtitle.empty')
        }
      />

      <Stack>
        <div {...rise(order++)}>
          <WashCard
            label={t('insights.week')}
            figure={String(weekCount)}
            unit={[t('insights.week.unit.top'), t('insights.week.unit.bottom')]}
            sides={[
              {
                glyph: 'heart',
                figure: rating === null ? '–' : i18n.number(rating, 1),
                label: t('insights.side.rating'),
              },
            ]}
            strip={strip}
          />
        </div>

        <StatCard
          {...rise(order++)}
          title={viewYear === now.getFullYear() ? i18n.month(viewed) : i18n.monthYear(viewed)}
          note={tn('insights.calendar.note', month.daysElapsed, { n: month.recordedDays, total: month.daysElapsed })}
          aside={
            <>
              <ChipCircle
                icon="back"
                label={t('insights.calendar.prev')}
                disabled={!canGoBack}
                onClick={() => setMonthOffset((offset) => offset - 1)}
              />
              <ChipCircle
                icon="chevron"
                label={t('insights.calendar.next')}
                disabled={monthOffset >= 0}
                onClick={() => setMonthOffset((offset) => offset + 1)}
              />
            </>
          }
        >
          <DiscCalendar
            cells={month.cells}
            weekdays={weekdayOrder.map((day) => i18n.weekdayNarrow(day))}
            swatchFor={(cell) => moodVisual(cell.mood ?? 'tender').swatch}
            ariaLabel={t('insights.calendar.aria', { month: i18n.monthYear(viewed) })}
          />
        </StatCard>

        {total > 0 ? (
          <>
            <StatCard
              {...rise(order++)}
              title={t('insights.hours.title')}
              note={hourPeak === null ? t('insights.hours.empty') : t('insights.hours.note', { time: i18n.hour(hourPeak) })}
            >
              <CapsuleChart
                size="tall"
                ariaLabel={t('insights.hours.aria')}
                bars={hours.map((value, hour) => ({
                  value,
                  label: hour % HOUR_LABEL_EVERY === 0 ? i18n.hour(hour) : undefined,
                }))}
              />
            </StatCard>

            <StatCard
              {...rise(order++)}
              title={t('insights.weekdays.title')}
              note={weekdayPeak === null ? undefined : t('insights.weekdays.note', { weekday: i18n.weekday(weekdayPeak) })}
            >
              <CapsuleChart
                ariaLabel={t('insights.weekdays.aria')}
                bars={weekdayOrder.map((day) => ({
                  value: weekdays[day] ?? 0,
                  label: i18n.weekdayNarrow(day),
                  current: day === now.getDay(),
                }))}
              />
            </StatCard>
          </>
        ) : null}

        {total > 0 ? (
          <div {...rise(order++)}>
            <TileRow>
              {minutes === null ? null : (
                <SmallTile
                  swatch="sea"
                  glyph="timer"
                  caption={t('insights.avg.time')}
                  name={t('insights.avg.time.name', { n: i18n.number(minutes, 0) })}
                  value={t('insights.avg.time.value')}
                />
              )}
              <SmallTile
                swatch="dawn"
                glyph="calendar"
                caption={t('insights.avg.pace')}
                name={t('insights.avg.pace.name', { n: i18n.number(pace) })}
                value={t('insights.avg.pace.value', { n: PACE_MONTHS })}
              />
            </TileRow>
          </div>
        ) : null}

        {extremes.most ? (
          <div {...rise(order++)}>
            <TileRow>
              {moodTile('most', extremes.most)}
              {extremes.least ? moodTile('least', extremes.least) : null}
            </TileRow>
          </div>
        ) : null}

        {protectionKnown.length > 0 ? (
          <StatCard
            {...rise(order++)}
            title={t('insights.protection.title')}
            note={t('insights.protection.note', { n: protectionUsed, total: protectionKnown.length })}
          >
            <ProgressLine value={protectionUsed / protectionKnown.length} label={t('insights.protection.title')} />
          </StatCard>
        ) : null}

        <HaloCard index={order} caption={suggestion.caption}>
          {suggestion.text}
        </HaloCard>
      </Stack>
    </Screen>
  );
}
