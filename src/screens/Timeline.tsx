import { Fragment, useDeferredValue, useMemo, useRef, useState } from 'react';
import { useNow } from '../app/clock';
import { MOODS, type Entry, type Mood } from '../domain/types';
import { useI18n, type Translator } from '../i18n';
import { paths } from '../router';
import { useEntries, useSettings } from '../state/context';
import { ItemCard } from '../ui/Cards';
import { Chip, ChipCircle, Chips, ControlCircle } from '../ui/Controls';
import { Disc } from '../ui/Disc';
import { EmptyCard } from '../ui/EmptyCard';
import { Glyph } from '../ui/Glyph';
import { GroupHead, RootTitle, Screen, Stack, rise } from '../ui/Layout';
import { entrySummary, entryTitle } from '../ui/entryText';
import { moodVisual } from '../ui/mood';
import { useEntryActions } from './useEntryActions';
import styles from './Timeline.module.css';

type MoodFilter = Mood | 'all';

/** Cards that rise on entrance; the rest of a long feed simply appears. */
const STAGGERED = 8;

/** Case-insensitive match on what the person typed, ignoring notes while they are hidden. */
function matches(i18n: Translator, entry: Entry, query: string, searchNotes: boolean): boolean {
  const haystack = [entry.place, entry.partner, i18n.t(`mood.${entry.mood}`), entryTitle(i18n, entry)];
  if (searchNotes) haystack.push(entry.note);
  return haystack.some((field) => field.toLowerCase().includes(query));
}

export function Timeline() {
  const i18n = useI18n();
  const { t, tn } = i18n;
  const now = useNow();
  const entries = useEntries();
  const { hideNotes } = useSettings();
  const actions = useEntryActions();

  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [mood, setMood] = useState<MoodFilter>('all');
  const searchInput = useRef<HTMLInputElement>(null);
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const feed = useMemo(() => {
    const items: Array<{ entry: Entry; heading: string | null }> = [];
    let previousMonth = '';
    for (const entry of entries) {
      if (mood !== 'all' && entry.mood !== mood) continue;
      if (deferredQuery !== '' && !matches(i18n, entry, deferredQuery, !hideNotes)) continue;
      const month = i18n.monthYear(new Date(entry.at));
      items.push({ entry, heading: month === previousMonth ? null : month });
      previousMonth = month;
    }
    return items;
  }, [entries, mood, deferredQuery, hideNotes, i18n]);

  const isFiltered = mood !== 'all' || query.trim() !== '';
  const subtitle = isFiltered
    ? t('timeline.count.filtered', { shown: feed.length, total: entries.length })
    : tn('entries', entries.length);

  const toggleSearch = () => {
    if (searching) setQuery('');
    setSearching(!searching);
  };

  const clearFilters = () => {
    setQuery('');
    setMood('all');
  };

  return (
    <Screen>
      <RootTitle
        title={t('timeline.title')}
        subtitle={subtitle}
        action={
          <ControlCircle
            icon={searching ? 'close' : 'search'}
            label={searching ? t('timeline.search.close') : t('timeline.search')}
            onClick={toggleSearch}
          />
        }
      />

      <Stack feed>
        {searching ? (
          <div className={`${styles.search} anim-fade-fast`} role="search">
            <Glyph name="search" size={16} weight="bold" className={styles.searchGlyph} />
            <input
              ref={searchInput}
              autoFocus
              className={styles.searchInput}
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder={t('timeline.search.placeholder')}
              aria-label={t('timeline.search')}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <span className={styles.clearSlot}>
              {query ? (
                <ChipCircle
                  icon="close"
                  label={t('timeline.search.clear')}
                  onClick={() => {
                    setQuery('');
                    searchInput.current?.focus();
                  }}
                />
              ) : null}
            </span>
          </div>
        ) : null}

        {entries.length > 0 ? (
          <Chips scroll label={t('timeline.filter')}>
            <Chip selected={mood === 'all'} onClick={() => setMood('all')}>
              {t('timeline.filter.all')}
            </Chip>
            {MOODS.map((value) => (
              <Chip key={value} selected={mood === value} onClick={() => setMood(mood === value ? 'all' : value)}>
                {t(`mood.${value}`)}
              </Chip>
            ))}
          </Chips>
        ) : null}

        {entries.length === 0 ? (
          <EmptyCard glyph="heart" {...rise(0)}>
            {t('timeline.empty')}
          </EmptyCard>
        ) : feed.length === 0 ? (
          <EmptyCard
            {...rise(0)}
            action={
              <Chip selected={false} onClick={clearFilters}>
                {t('timeline.noMatches.reset')}
              </Chip>
            }
          >
            {t('timeline.noMatches')}
          </EmptyCard>
        ) : (
          feed.map(({ entry, heading }, index) => {
            const visual = moodVisual(entry.mood);
            const summary = entrySummary(i18n, entry, hideNotes);
            return (
              <Fragment key={entry.id}>
                {heading ? <GroupHead>{heading}</GroupHead> : null}
                <ItemCard
                  {...(index < STAGGERED ? rise(index) : {})}
                  href={paths.detail(entry.id)}
                  title={entryTitle(i18n, entry)}
                  body={summary.text}
                  bodyMuted={summary.muted}
                  thumb={
                    <Disc
                      swatch={visual.swatch}
                      width={74}
                      size={60}
                      shape="square"
                      radius="var(--r-thumb)"
                      glyph={visual.glyph}
                    />
                  }
                  time={i18n.when(new Date(entry.at), now)}
                  moreLabel={t('entry.actions')}
                  onMore={() => actions.open(entry)}
                />
              </Fragment>
            );
          })
        )}
      </Stack>
    </Screen>
  );
}
