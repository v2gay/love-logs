import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { paths } from '../router';
import { local, makeEntry } from '../test/factories';
import { NOW, renderApp } from '../test/app';

const cozy = makeEntry(local(2026, 12, 6, 9, 40), {
  mood: 'cozy',
  note: 'Slow Sunday, no alarms.',
  place: 'Home',
  partner: 'Alex',
  durationMin: 35,
  rating: 5,
  protection: 'used',
});
const tender = makeEntry(local(2026, 12, 5, 23, 5), { mood: 'tender', note: 'Candles and the old playlist.', rating: 4 });
const passionate = makeEntry(local(2026, 11, 28, 22, 45), {
  mood: 'passionate',
  place: 'Cabin',
  partner: 'Alex',
  durationMin: 40,
  note: 'The best night of the trip.',
});
const entries = [cozy, tender, passionate];

describe('home', () => {
  it('greets, dates the page and summarises the month', () => {
    renderApp({ entries });
    expect(screen.getByRole('heading', { level: 1, name: 'Good Evening' })).toBeInTheDocument();
    expect(screen.getByText('Monday, December 7')).toBeInTheDocument();

    const wash = screen.getByRole('heading', { name: 'This Month' }).closest('section') as HTMLElement;
    expect(within(wash).getByText('2')).toBeInTheDocument(); // entries this month
    expect(within(wash).getByText('3')).toBeInTheDocument(); // in total
    expect(within(wash).getByText('1')).toBeInTheDocument(); // days since the last one
    expect(screen.getByText(/Last logged · Yesterday at 9:40/)).toBeInTheDocument();
  });

  it('lists the most recent entries and links each to its page', () => {
    renderApp({ entries });
    expect(screen.getByRole('link', { name: /Cozy morning/ })).toHaveAttribute('href', paths.detail(cozy.id));
    expect(screen.getByRole('link', { name: /Tender night/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See All' })).toHaveAttribute('href', paths.timeline);
  });

  it('draws the six-month chart from the entries', () => {
    renderApp({ entries });
    expect(screen.getByRole('img', { name: 'Entries per month over the last six months' })).toBeInTheDocument();
    expect(screen.getByText('Avg 0.5 a month')).toBeInTheDocument();
  });

  it('offers a gentle first step when nothing is logged yet', () => {
    renderApp();
    expect(screen.getByText(/Tap \+ whenever you want to keep a moment/)).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Entries per month/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'See All' })).not.toBeInTheDocument();
    for (const mood of ['tender', 'playful', 'passionate', 'relaxed'] as const) {
      const label = mood.charAt(0).toUpperCase() + mood.slice(1);
      expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', paths.newEntry({ mood }));
    }
  });

  it('floats the tab bar with one iris circle that starts an entry', () => {
    renderApp({ entries });
    const nav = screen.getByRole('navigation', { name: 'Main Navigation' });
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Home', 'Timeline', 'Insights', 'Settings']);
    expect(within(nav).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'New Entry' })).toHaveAttribute('href', paths.newEntry());
  });
});

describe('navigation', () => {
  it('moves between the tabs and marks the current one', async () => {
    const { user } = renderApp({ entries });
    const nav = screen.getByRole('navigation', { name: 'Main Navigation' });
    await user.click(within(nav).getByRole('link', { name: 'Timeline' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Timeline' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Timeline' })).toHaveAttribute('aria-current', 'page');
    await user.click(within(nav).getByRole('link', { name: 'Insights' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Insights' })).toBeInTheDocument();
    await user.click(within(nav).getByRole('link', { name: 'Settings' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
  });

  it('keeps the new-entry circle to the screens that list entries', async () => {
    const { user } = renderApp({ entries, hash: paths.insights });
    expect(screen.queryByRole('link', { name: 'New Entry' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Timeline' }));
    expect(await screen.findByRole('link', { name: 'New Entry' })).toBeInTheDocument();
  });

  it('shows a way back for an entry that no longer exists', async () => {
    const { user } = renderApp({ entries, hash: paths.detail('gone') });
    expect(screen.getByRole('heading', { level: 1, name: 'Not Found' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to Timeline' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Timeline' })).toBeInTheDocument();
  });

  it('sends an unknown address home', async () => {
    renderApp({ entries, hash: '#/nowhere/at/all' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Good Evening' })).toBeInTheDocument();
    expect(window.location.hash).toBe(paths.home);
  });
});

describe('logging an entry', () => {
  it('goes from a quick tile to the home list', async () => {
    const { user, store } = renderApp();
    await user.click(screen.getByRole('link', { name: 'Passionate' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'New Entry' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Passionate' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('radio', { name: '4 of 5' }));
    await user.click(screen.getByRole('button', { name: 'Used' }));
    await user.click(screen.getByRole('button', { name: 'Longer by 5 minutes' }));
    await user.type(screen.getByLabelText('Place'), 'Cabin');
    await user.type(screen.getByLabelText('Partner'), 'Alex');
    await user.type(screen.getByRole('textbox', { name: 'Notes' }), 'A lovely evening.');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(store.getState().entries).toHaveLength(1);
    expect(store.getState().entries[0]).toMatchObject({
      id: 'new-1',
      mood: 'passionate',
      rating: 4,
      protection: 'used',
      durationMin: 15,
      place: 'Cabin',
      partner: 'Alex',
      note: 'A lovely evening.',
      at: NOW.toISOString(),
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Entry saved');
    // It is evening at the pinned time, and the new entry heads the recent list.
    expect(await screen.findByRole('link', { name: /Passionate evening/ })).toBeInTheDocument();
  });

  it('starts at the current minute with Tender chosen, and saves as it stands', async () => {
    const { user, store } = renderApp({ hash: paths.newEntry() });
    expect(screen.getByRole('button', { name: 'Tender' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('When')).toHaveValue('2026-12-07T21:30');
    expect(screen.getByRole('button', { name: 'Shorter by 5 minutes' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(store.getState().entries).toHaveLength(1);
    expect(store.getState().entries[0]).toMatchObject({ mood: 'tender', durationMin: null, rating: null, protection: null });
    // The editor was opened directly, so there is nothing behind it: it falls back to home.
    expect(await screen.findByRole('heading', { level: 1, name: 'Good Evening' })).toBeInTheDocument();
  });

  it('steps the duration in fives and clears it again', async () => {
    const { user } = renderApp({ hash: paths.newEntry() });
    const minutes = screen.getByLabelText('Duration');
    await user.click(screen.getByRole('button', { name: 'Longer by 5 minutes' }));
    expect(minutes).toHaveValue(15);
    await user.click(screen.getByRole('button', { name: 'Longer by 5 minutes' }));
    expect(minutes).toHaveValue(20);
    for (let step = 0; step < 4; step += 1) await user.click(screen.getByRole('button', { name: 'Shorter by 5 minutes' }));
    expect(minutes).toHaveValue(null);
  });

  it('clears a rating when the same heart is tapped again', async () => {
    const { user } = renderApp({ hash: paths.newEntry() });
    await user.click(screen.getByRole('radio', { name: '3 of 5' }));
    expect(screen.getByRole('radio', { name: '3 of 5' })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: '3 of 5' }));
    expect(screen.getByRole('radio', { name: '3 of 5' })).not.toBeChecked();
  });

  it('offers recent places and partners for one-tap reuse', async () => {
    const { user } = renderApp({ entries, hash: paths.newEntry() });
    await user.click(screen.getByRole('button', { name: 'Cabin' }));
    expect(screen.getByLabelText('Place')).toHaveValue('Cabin');
    // A value already in the field is not offered again.
    expect(screen.queryByRole('button', { name: 'Cabin' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Alex' }));
    expect(screen.getByLabelText('Partner')).toHaveValue('Alex');
  });

  it('counts the note as it grows', async () => {
    const { user } = renderApp({ hash: paths.newEntry() });
    await user.type(screen.getByRole('textbox', { name: 'Notes' }), 'Hello');
    expect(screen.getByText('5 / 2000')).toBeInTheDocument();
  });

  it('says so when the time is still ahead', () => {
    renderApp({ hash: paths.newEntry() });
    expect(screen.queryByText('This time is still ahead.')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('When'), { target: { value: '2027-01-01T10:00' } });
    expect(screen.getByText('This time is still ahead.')).toBeInTheDocument();
  });

  it('leaves quietly when nothing changed, and asks before throwing changes away', async () => {
    const { user, store } = renderApp({ hash: paths.newEntry() });
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Good Evening' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'New Entry' }));
    await user.type(await screen.findByRole('textbox', { name: 'Notes' }), 'Half a thought');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    const sheet = await screen.findByRole('dialog', { name: 'Discard Your Changes?' });
    await user.click(within(sheet).getByRole('button', { name: 'Keep Editing' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveValue('Half a thought');

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Discard Changes' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Good Evening' })).toBeInTheDocument();
    expect(store.getState().entries).toHaveLength(0);
  });
});

describe('an entry', () => {
  it('shows what was recorded', () => {
    renderApp({ entries, hash: paths.detail(cozy.id) });
    expect(screen.getByRole('heading', { level: 1, name: 'Cozy morning' })).toBeInTheDocument();
    expect(screen.getByText(/^Yesterday at 9:40/)).toBeInTheDocument();

    const wash = screen.getByRole('heading', { name: 'Duration' }).closest('section') as HTMLElement;
    expect(within(wash).getByText('35')).toBeInTheDocument();
    expect(within(wash).getByText('Minutes')).toBeInTheDocument();

    const facts = within(screen.getByRole('list'));
    for (const [label, value] of [
      ['Mood', 'Cozy'],
      ['Rating', '5 of 5'],
      ['Place', 'Home'],
      ['Partner', 'Alex'],
      ['Protection', 'Used'],
    ] as const) {
      const row = facts.getByText(label).closest('li') as HTMLElement;
      expect(within(row).getByText(value)).toBeInTheDocument();
    }
    expect(screen.getByText('Slow Sunday, no alarms.')).toBeInTheDocument();
    expect(screen.getByText(/^Logged · /)).toBeInTheDocument();
  });

  it('leaves out what was not recorded', () => {
    renderApp({ entries, hash: paths.detail(tender.id) });
    const facts = within(screen.getByRole('list'));
    expect(screen.queryByRole('heading', { name: 'Duration' })).not.toBeInTheDocument();
    expect(facts.getByText('Rating')).toBeInTheDocument();
    for (const label of ['Place', 'Partner', 'Protection']) expect(facts.queryByText(label)).not.toBeInTheDocument();
  });

  it('can be edited', async () => {
    const { user, store } = renderApp({ entries, hash: paths.detail(cozy.id) });
    await user.click(screen.getByRole('link', { name: 'Edit Entry' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Edit Entry' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cozy' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Place')).toHaveValue('Home');
    expect(screen.getByLabelText('Duration')).toHaveValue(35);

    await user.click(screen.getByRole('button', { name: 'Relaxed' }));
    await user.clear(screen.getByLabelText('Place'));
    await user.type(screen.getByLabelText('Place'), 'Lisbon');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Relaxed morning' })).toBeInTheDocument();
    expect(store.getState().entries.find((entry) => entry.id === cozy.id)).toMatchObject({
      mood: 'relaxed',
      place: 'Lisbon',
      updatedAt: NOW.toISOString(),
    });
    expect(within(screen.getByRole('list')).getByText('Lisbon')).toBeInTheDocument();
  });

  it('can be deleted after a confirmation', async () => {
    const { user, store } = renderApp({ entries, hash: paths.detail(passionate.id) });
    await user.click(screen.getByRole('button', { name: 'Entry Actions' }));
    await user.click(within(await screen.findByRole('dialog', { name: 'Entry Actions' })).getByRole('button', { name: 'Delete Entry' }));

    const confirm = await screen.findByRole('dialog', { name: 'Delete This Entry?' });
    expect(within(confirm).getByText("This can't be undone.")).toBeInTheDocument();
    expect(store.getState().entries).toHaveLength(3);
    await user.click(within(confirm).getByRole('button', { name: 'Delete Entry' }));

    expect(store.getState().entries.map((entry) => entry.id)).not.toContain(passionate.id);
    expect(await screen.findByRole('heading', { level: 1, name: 'Timeline' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Entry deleted');
    expect(screen.getByText('2 Entries')).toBeInTheDocument();
  });

  it('is kept when the confirmation is cancelled', async () => {
    const { user, store } = renderApp({ entries, hash: paths.detail(passionate.id) });
    await user.click(screen.getByRole('button', { name: 'Entry Actions' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete Entry' }));
    await user.click(within(await screen.findByRole('dialog', { name: 'Delete This Entry?' })).getByRole('button', { name: 'Cancel' }));
    expect(store.getState().entries).toHaveLength(3);
    expect(screen.getByRole('heading', { level: 1, name: 'Passionate night' })).toBeInTheDocument();
  });
});

describe('timeline', () => {
  const titles = () => screen.getAllByRole('article').map((card) => within(card).getByRole('heading', { level: 3 }).textContent);

  it('groups entries by month, newest first, with a count', () => {
    renderApp({ entries, hash: paths.timeline });
    expect(screen.getByText('3 Entries')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['December 2026', 'November 2026']);
    expect(titles()).toEqual(['Cozy morning', 'Tender night', 'Passionate night']);
  });

  it('filters by mood, and tapping the chosen mood again clears the filter', async () => {
    const { user } = renderApp({ entries, hash: paths.timeline });
    const filter = screen.getByRole('group', { name: 'Filter by Mood' });
    await user.click(within(filter).getByRole('button', { name: 'Tender' }));
    expect(titles()).toEqual(['Tender night']);
    expect(screen.getByText('1 of 3 Entries')).toBeInTheDocument();
    await user.click(within(filter).getByRole('button', { name: 'Tender' }));
    expect(titles()).toHaveLength(3);
    expect(within(filter).getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('searches places, people, moods and notes', async () => {
    const { user } = renderApp({ entries, hash: paths.timeline });
    await user.click(screen.getByRole('button', { name: 'Search' }));
    const box = screen.getByRole('searchbox', { name: 'Search' });
    expect(box).toHaveFocus();

    await user.type(box, 'cabin');
    expect(await screen.findByText('1 of 3 Entries')).toBeInTheDocument();
    expect(titles()).toEqual(['Passionate night']);

    await user.clear(box);
    await user.type(box, 'playlist');
    expect(await screen.findByText('1 of 3 Entries')).toBeInTheDocument();
    expect(titles()).toEqual(['Tender night']);

    await user.clear(box);
    await user.type(box, 'alex');
    expect(await screen.findByText('2 of 3 Entries')).toBeInTheDocument();
    expect(titles()).toEqual(['Cozy morning', 'Passionate night']);

    await user.clear(box);
    await user.type(box, 'COZY');
    expect(await screen.findByText('1 of 3 Entries')).toBeInTheDocument();
  });

  it('keeps notes out of search while they are hidden', async () => {
    const { user } = renderApp({ entries, settings: { hideNotes: true }, hash: paths.timeline });
    expect(screen.getAllByText('Note hidden')).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Search' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'playlist');
    expect(await screen.findByText('No entries match your search.')).toBeInTheDocument();
  });

  it('says when nothing matches, and offers to clear', async () => {
    const { user } = renderApp({ entries, hash: paths.timeline });
    await user.click(screen.getByRole('button', { name: 'Search' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'zzz');
    expect(await screen.findByText('No entries match your search.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear Filters' }));
    expect(await screen.findByText('3 Entries')).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search' })).toHaveValue('');
  });

  it('clears the field in place, and closing the search drops the query', async () => {
    const { user } = renderApp({ entries, hash: paths.timeline });
    await user.click(screen.getByRole('button', { name: 'Search' }));
    const box = screen.getByRole('searchbox', { name: 'Search' });
    expect(screen.queryByRole('button', { name: 'Clear Search' })).not.toBeInTheDocument();

    await user.type(box, 'cabin');
    await user.click(screen.getByRole('button', { name: 'Clear Search' }));
    expect(box).toHaveValue('');
    expect(box).toHaveFocus();

    await user.type(box, 'cabin');
    await user.click(screen.getByRole('button', { name: 'Close Search' }));
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(await screen.findByText('3 Entries')).toBeInTheDocument();
  });

  it('has a line for an empty journal', () => {
    renderApp({ hash: paths.timeline });
    expect(screen.getByText('No entries yet. Tap + to log your first moment.')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Filter by Mood' })).not.toBeInTheDocument();
  });

  it('opens the actions for one entry, and deletes it from there', async () => {
    const { user, store } = renderApp({ entries, hash: paths.timeline });
    const card = screen.getAllByRole('article')[1] as HTMLElement;
    await user.click(within(card).getByRole('button', { name: 'Entry Actions' }));
    const sheet = await screen.findByRole('dialog', { name: 'Entry Actions' });
    expect(within(sheet).getByRole('button', { name: 'Edit Entry' })).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Delete Entry' }));
    await user.click(within(await screen.findByRole('dialog', { name: 'Delete This Entry?' })).getByRole('button', { name: 'Delete Entry' }));
    expect(store.getState().entries.map((entry) => entry.id)).toEqual([cozy.id, passionate.id]);
    expect(await screen.findByText('2 Entries')).toBeInTheDocument();
  });
});

describe('insights', () => {
  it('summarises the week, and pages through the months back to the first entry', async () => {
    const { user } = renderApp({ entries, hash: paths.insights });
    expect(screen.getByText('3 entries since November')).toBeInTheDocument();

    const wash = screen.getByRole('heading', { name: 'This Week' }).closest('section') as HTMLElement;
    expect(within(wash).getByText('2')).toBeInTheDocument();
    expect(within(wash).getByText('4.5')).toBeInTheDocument(); // average rating of 5 and 4

    expect(screen.getByRole('heading', { name: 'December' })).toBeInTheDocument();
    expect(screen.getByText('2 of 7 days')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next Month' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Previous Month' }));
    expect(screen.getByRole('heading', { name: 'November' })).toBeInTheDocument();
    expect(screen.getByText('1 of 30 days')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous Month' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Next Month' }));
    expect(screen.getByRole('heading', { name: 'December' })).toBeInTheDocument();
  });

  it('shows when it happens and the averages', () => {
    renderApp({ entries, hash: paths.insights });
    expect(screen.getByRole('img', { name: 'Entries by hour of the day' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Entries by day of the week' })).toBeInTheDocument();
    expect(screen.getByText('Average Time')).toBeInTheDocument();
    expect(screen.getByText('38 min')).toBeInTheDocument(); // (35 + 40) / 2, rounded
    expect(screen.getByText('Average Pace')).toBeInTheDocument();
    expect(screen.getByText('0.5 a month')).toBeInTheDocument();
  });

  it('names the most and least common moods only when they differ', () => {
    renderApp({ entries, hash: paths.insights });
    // One of each: nothing is rarer than anything else.
    expect(screen.getByText('Most Common')).toBeInTheDocument();
    expect(screen.queryByText('Least Common')).not.toBeInTheDocument();
  });

  it('shows both when one mood leads', () => {
    const more = [...entries, makeEntry(local(2026, 12, 2, 20, 0), { mood: 'cozy' })];
    renderApp({ entries: more, hash: paths.insights });
    const most = screen.getByText('Most Common').closest('div') as HTMLElement;
    expect(within(most).getByText('Cozy')).toBeInTheDocument();
    expect(within(most).getByText('2 times')).toBeInTheDocument();
    const least = screen.getByText('Least Common').closest('div') as HTMLElement;
    expect(within(least).getByText('1 time')).toBeInTheDocument();
  });

  it('reports protection use when it was recorded', () => {
    renderApp({ entries, hash: paths.insights });
    expect(screen.getByRole('progressbar', { name: 'Protection' })).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByText('Used in 1 of 1')).toBeInTheDocument();
  });

  it('has something kind to say before there is enough to show', () => {
    renderApp({ hash: paths.insights });
    expect(screen.getByText('Nothing to show yet')).toBeInTheDocument();
    expect(screen.getByText(/Log \d+ more moments/)).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Entries by hour of the day' })).not.toBeInTheDocument();
    expect(screen.queryByText('Average Pace')).not.toBeInTheDocument();
  });
});
