import { act, screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { serializeBackup } from '../domain/backup';
import { createLockRecord, verifyPin } from '../domain/pin';
import type { Entry } from '../domain/types';
import { paths } from '../router';
import { STORAGE_KEY, type KeyValueStorage } from '../state/persistence';
import { setSystemDark } from '../test/setup';
import { local, makeEntry } from '../test/factories';
import { NOW, enterPin, renderApp } from '../test/app';

const entries: Entry[] = [
  makeEntry(local(2026, 12, 6, 9, 40), { mood: 'cozy', note: 'Slow Sunday, no alarms.', place: 'Home' }),
  makeEntry(local(2026, 12, 5, 23, 5), { mood: 'tender', note: 'Candles and the old playlist.' }),
  makeEntry(local(2026, 11, 28, 22, 45), { mood: 'passionate', note: 'The best night of the trip.' }),
];

const row = (name: RegExp | string) => screen.getByRole('button', { name });

/** Opens a picker row and chooses an option from its sheet. */
async function choose(user: UserEvent, rowName: RegExp, title: string, option: string) {
  await user.click(row(rowName));
  const sheet = await screen.findByRole('dialog', { name: title });
  await user.click(within(sheet).getByRole('button', { name: option }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
}

function savedSettings(storage: KeyValueStorage) {
  return (JSON.parse(storage.getItem(STORAGE_KEY) ?? '{}') as { settings: Record<string, unknown> }).settings;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('appearance', () => {
  it('follows the system theme until one is chosen', async () => {
    setSystemDark(true);
    const { user, storage } = renderApp({ hash: paths.settings });
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(row(/^Theme/)).toHaveTextContent('System');

    await choose(user, /^Theme/, 'Theme', 'Light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(row(/^Theme/)).toHaveTextContent('Light');
    expect(savedSettings(storage).theme).toBe('light');

    await choose(user, /^Theme/, 'Theme', 'Dark');
    expect(document.documentElement.dataset.theme).toBe('dark');

    await choose(user, /^Theme/, 'Theme', 'System');
    act(() => setSystemDark(false));
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('marks the current choice in the picker', async () => {
    const { user } = renderApp({ hash: paths.settings, settings: { theme: 'dark' } });
    await user.click(row(/^Theme/));
    const sheet = await screen.findByRole('dialog', { name: 'Theme' });
    expect(within(sheet).getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(sheet).getByRole('button', { name: 'Light' })).toHaveAttribute('aria-pressed', 'false');
    // Closing without choosing changes nothing.
    await user.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('switches the whole interface to Simplified Chinese, and back', async () => {
    const { user, storage } = renderApp({ entries, hash: paths.settings });
    expect(document.documentElement.lang).toBe('en');
    await choose(user, /^Language/, 'Language', '简体中文');

    expect(document.documentElement.lang).toBe('zh-CN');
    expect(document.title).toBe('爱的记录');
    expect(screen.getByRole('heading', { level: 1, name: '设置' })).toBeInTheDocument();
    const nav = screen.getByRole('navigation');
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['首页', '时间线', '洞察', '设置']);
    expect(savedSettings(storage).language).toBe('zh-CN');

    await user.click(within(nav).getByRole('link', { name: '首页' }));
    expect(await screen.findByRole('heading', { level: 1, name: '晚上好' })).toBeInTheDocument();

    await user.click(within(nav).getByRole('link', { name: '设置' }));
    await choose(user, /^语言/, '语言', 'English');
    expect(document.documentElement.lang).toBe('en');
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
  });

  it('reads Traditional Chinese browsers as Simplified when the language is automatic', () => {
    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['zh-TW', 'en']);
    renderApp({ hash: paths.settings });
    expect(document.documentElement.lang).toBe('zh-CN');
    expect(screen.getByRole('heading', { level: 1, name: '设置' })).toBeInTheDocument();
  });

  it('falls back to English for any other browser language', () => {
    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['fr-FR']);
    renderApp({ hash: paths.settings });
    expect(document.documentElement.lang).toBe('en');
  });
});

describe('privacy settings', () => {
  it('hides notes in lists, and the switch says so', async () => {
    const { user, store } = renderApp({ entries, hash: paths.settings });
    const hide = screen.getByRole('switch', { name: 'Hide Notes in Lists' });
    expect(hide).toHaveAttribute('aria-checked', 'false');
    await user.click(hide);
    expect(hide).toHaveAttribute('aria-checked', 'true');
    expect(store.getState().settings.hideNotes).toBe(true);

    await user.click(screen.getByRole('link', { name: 'Timeline' }));
    expect(await screen.findAllByText('Note hidden')).toHaveLength(3);
    expect(screen.queryByText('Slow Sunday, no alarms.')).not.toBeInTheDocument();
  });

  it('has no auto-lock row until a passcode is set', () => {
    renderApp({ hash: paths.settings });
    expect(screen.queryByRole('button', { name: /^Auto-Lock/ })).not.toBeInTheDocument();
    expect(row(/^App Lock/)).toHaveTextContent('Off');
  });
});

describe('app lock', () => {
  it('is set up with a passcode entered twice, and stored only as a salted hash', async () => {
    const { user, store } = renderApp({ hash: paths.settings });
    await user.click(row(/^App Lock/));

    const create = await screen.findByRole('dialog', { name: 'Create a Passcode' });
    expect(within(create).getByText('Choose 4 digits to lock the app.')).toBeInTheDocument();
    await enterPin(user, '2468');
    expect(await screen.findByRole('dialog', { name: 'Confirm Passcode' })).toBeInTheDocument();
    await enterPin(user, '2468');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('status')).toHaveTextContent('App Lock is on');
    expect(row(/^App Lock/)).toHaveTextContent('On');
    expect(row(/^Auto-Lock/)).toHaveTextContent('Immediately');

    const record = store.getState().settings.lock;
    expect(record).not.toBeNull();
    expect(JSON.stringify(store.getState())).not.toContain('2468');
    expect(await verifyPin('2468', record ?? { salt: '', hash: '' })).toBe(true);
    // The app stays open: setting a passcode does not lock you out of the screen you are on.
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
  });

  it('starts over when the two entries differ', async () => {
    const { user, store } = renderApp({ hash: paths.settings });
    await user.click(row(/^App Lock/));
    await screen.findByRole('dialog', { name: 'Create a Passcode' });
    await enterPin(user, '1111');
    await screen.findByRole('dialog', { name: 'Confirm Passcode' });
    await enterPin(user, '2222');

    expect(await screen.findByRole('alert')).toHaveTextContent("Those didn't match. Let's start again.");
    expect(screen.getByRole('dialog', { name: 'Create a Passcode' })).toBeInTheDocument();
    expect(store.getState().settings.lock).toBeNull();
  });

  it('can be abandoned with the close circle, and shows the digits entered so far', async () => {
    const { user, store } = renderApp({ hash: paths.settings });
    await user.click(row(/^App Lock/));
    const dialog = await screen.findByRole('dialog', { name: 'Create a Passcode' });
    expect(within(dialog).getByRole('img', { name: '0 of 4 digits entered' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: '7' }));
    await user.click(within(dialog).getByRole('button', { name: '3' }));
    expect(within(dialog).getByRole('img', { name: '2 of 4 digits entered' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(within(dialog).getByRole('img', { name: '1 of 4 digits entered' })).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(store.getState().settings.lock).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
  });

  it('takes digits from the keyboard too', async () => {
    const { user, store } = renderApp({ hash: paths.settings });
    await user.click(row(/^App Lock/));
    await screen.findByRole('dialog', { name: 'Create a Passcode' });
    await user.keyboard('9021');
    await screen.findByRole('dialog', { name: 'Confirm Passcode' });
    await user.keyboard('9021');
    await waitFor(() => expect(store.getState().settings.lock).not.toBeNull());
  });

  it('changes the passcode after checking the current one', async () => {
    const lock = await createLockRecord('1357');
    const { user, store } = renderApp({ hash: paths.settings, settings: { lock } });
    // A passcode is set, so the app opens locked.
    await enterPin(user, '1357');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(row(/^App Lock/));
    const options = await screen.findByRole('dialog', { name: 'App Lock' });
    expect(within(options).getByText(/doesn't encrypt your entries/)).toBeInTheDocument();
    await user.click(within(options).getByRole('button', { name: 'Change Passcode' }));

    await screen.findByRole('dialog', { name: 'Enter Current Passcode' });
    await enterPin(user, '0000');
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect passcode. Try again.');
    await enterPin(user, '1357');
    await screen.findByRole('dialog', { name: 'Enter New Passcode' });
    await enterPin(user, '8642');
    await screen.findByRole('dialog', { name: 'Confirm Passcode' });
    await enterPin(user, '8642');

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Passcode changed'));
    const record = store.getState().settings.lock;
    expect(await verifyPin('8642', record ?? { salt: '', hash: '' })).toBe(true);
    expect(await verifyPin('1357', record ?? { salt: '', hash: '' })).toBe(false);
  });

  it('is turned off with the current passcode', async () => {
    const lock = await createLockRecord('1357');
    const { user, store } = renderApp({ hash: paths.settings, settings: { lock } });
    await enterPin(user, '1357');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(row(/^App Lock/));
    await user.click(within(await screen.findByRole('dialog', { name: 'App Lock' })).getByRole('button', { name: 'Turn Off App Lock' }));
    await screen.findByRole('dialog', { name: 'Enter Current Passcode' });
    await enterPin(user, '1357');

    await waitFor(() => expect(store.getState().settings.lock).toBeNull());
    expect(await screen.findByText('App Lock is off')).toBeInTheDocument();
    expect(row(/^App Lock/)).toHaveTextContent('Off');
    expect(screen.queryByRole('button', { name: /^Auto-Lock/ })).not.toBeInTheDocument();
  });

  it('keeps the passcode when it is not confirmed with the right one', async () => {
    const lock = await createLockRecord('1357');
    const { user, store } = renderApp({ hash: paths.settings, settings: { lock } });
    await enterPin(user, '1357');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.click(row(/^App Lock/));
    await user.click(within(await screen.findByRole('dialog', { name: 'App Lock' })).getByRole('button', { name: 'Turn Off App Lock' }));
    await screen.findByRole('dialog', { name: 'Enter Current Passcode' });
    await enterPin(user, '9999');
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect passcode');
    expect(store.getState().settings.lock).toEqual(lock);
  });

  it('offers the delay before the app locks itself', async () => {
    const lock = await createLockRecord('1357');
    const { user, store } = renderApp({ hash: paths.settings, settings: { lock } });
    await enterPin(user, '1357');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await choose(user, /^Auto-Lock/, 'Auto-Lock', 'After 1 Minute');
    expect(store.getState().settings.autoLockSec).toBe(60);
    expect(row(/^Auto-Lock/)).toHaveTextContent('After 1 Minute');
  });
});

describe('the lock screen', () => {
  it('covers the app until the right passcode is entered', async () => {
    const lock = await createLockRecord('1357');
    const { user } = renderApp({ entries, settings: { lock } });

    const screenLock = screen.getByRole('dialog', { name: 'Enter your passcode' });
    expect(within(screenLock).getByText('A private journal for tender moments')).toBeInTheDocument();
    // Nothing of the journal is rendered behind it, and there is no way to dismiss it.
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByText(/Cozy morning/)).not.toBeInTheDocument();
    expect(within(screenLock).queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(document.getElementById('root')).toHaveAttribute('inert');

    await enterPin(user, '0000');
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect passcode. Try again.');
    expect(screen.getByRole('img', { name: '0 of 4 digits entered' })).toBeInTheDocument();

    await enterPin(user, '1357');
    expect(await screen.findByRole('heading', { level: 1, name: 'Good Evening' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.getElementById('root')).not.toHaveAttribute('inert');
  });

  it('unlocks from the keyboard', async () => {
    const lock = await createLockRecord('1357');
    const { user } = renderApp({ entries, settings: { lock } });
    await user.keyboard('1357');
    expect(await screen.findByRole('heading', { level: 1, name: 'Good Evening' })).toBeInTheDocument();
  });

  it('locks again on demand from home', async () => {
    const lock = await createLockRecord('1357');
    const { user } = renderApp({ entries, settings: { lock } });
    await enterPin(user, '1357');
    await user.click(await screen.findByRole('button', { name: 'Lock Now' }));
    expect(await screen.findByRole('dialog', { name: 'Enter your passcode' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    await enterPin(user, '1357');
    expect(await screen.findByRole('heading', { level: 1, name: 'Good Evening' })).toBeInTheDocument();
  });

  it('offers to set up the lock from home when there is none', () => {
    renderApp({ entries });
    expect(screen.getByRole('link', { name: 'Set Up App Lock' })).toHaveAttribute('href', paths.settings);
    expect(screen.queryByRole('button', { name: 'Lock Now' })).not.toBeInTheDocument();
  });

  it('locks as soon as the app is hidden when the delay is zero', async () => {
    const lock = await createLockRecord('1357');
    const { user } = renderApp({ entries, settings: { lock, autoLockSec: 0 } });
    await enterPin(user, '1357');
    await screen.findByRole('heading', { level: 1, name: 'Good Evening' });

    hideDocument(true);
    expect(await screen.findByRole('dialog', { name: 'Enter your passcode' })).toBeInTheDocument();
    hideDocument(false);
  });

  it('waits out the delay before locking when it is longer', async () => {
    const lock = await createLockRecord('1357');
    const { user } = renderApp({ entries, settings: { lock, autoLockSec: 60 } });
    await enterPin(user, '1357');
    await screen.findByRole('heading', { level: 1, name: 'Good Evening' });

    let clock = Date.now();
    vi.spyOn(Date, 'now').mockImplementation(() => clock);

    hideDocument(true);
    clock += 30_000;
    hideDocument(false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    hideDocument(true);
    clock += 61_000;
    hideDocument(false);
    expect(await screen.findByRole('dialog', { name: 'Enter your passcode' })).toBeInTheDocument();
  });

  it('erases everything for someone who forgot the passcode, and a new one does not lock at once', async () => {
    const lock = await createLockRecord('1357');
    const { user, store } = renderApp({ entries, settings: { lock, theme: 'dark' } });
    await user.click(screen.getByRole('button', { name: 'Forgot Passcode?' }));

    const confirm = await screen.findByRole('dialog', { name: 'Erase Everything?' });
    expect(within(confirm).getByText(/can't be recovered/)).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    expect(store.getState().entries).toHaveLength(3);
    expect(screen.getByRole('dialog', { name: 'Enter your passcode' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Forgot Passcode?' }));
    await user.click(within(await screen.findByRole('dialog', { name: 'Erase Everything?' })).getByRole('button', { name: 'Erase and Unlock' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Good Evening' })).toBeInTheDocument();
    expect(store.getState().entries).toEqual([]);
    expect(store.getState().settings.lock).toBeNull();
    expect(store.getState().settings.theme).toBe('system');

    // Setting a new passcode in the same session leaves the app open.
    await user.click(screen.getByRole('link', { name: 'Settings' }));
    await user.click(await screen.findByRole('button', { name: /^App Lock/ }));
    await screen.findByRole('dialog', { name: 'Create a Passcode' });
    await enterPin(user, '2468');
    await screen.findByRole('dialog', { name: 'Confirm Passcode' });
    await enterPin(user, '2468');
    await waitFor(() => expect(store.getState().settings.lock).not.toBeNull());
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
  });
});

/** Pretends the tab went to the background (or came back). */
function hideDocument(hidden: boolean) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

describe('data', () => {
  function captureDownloads() {
    const blobs = new Map<string, Blob>();
    const saved: Array<{ name: string; blob: Blob | undefined }> = [];
    let count = 0;
    URL.createObjectURL = vi.fn((blob: Blob) => {
      count += 1;
      const url = `blob:love-logs/${count}`;
      blobs.set(url, blob);
      return url;
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(this: HTMLAnchorElement) {
      saved.push({ name: this.download, blob: blobs.get(this.href) });
    });
    return saved;
  }

  it('exports a backup file with every entry and nothing else', async () => {
    const saved = captureDownloads();
    const { user } = renderApp({ entries, settings: { lock: await createLockRecord('1357'), autoLockSec: 60 }, hash: paths.settings });
    await enterPin(user, '1357');
    await user.click(await screen.findByRole('button', { name: 'Export Backup' }));

    expect(saved).toHaveLength(1);
    expect(saved[0]?.name).toBe('love-logs-2026-12-07.json');
    const text = await saved[0]?.blob?.text();
    expect(text).toBe(serializeBackup(entries, NOW));
    const file = JSON.parse(text ?? '{}') as { entries: Entry[]; settings?: unknown; lock?: unknown };
    expect(file.entries).toHaveLength(3);
    // The passcode and preferences never leave the device in a backup.
    expect(file).not.toHaveProperty('settings');
    expect(text).not.toContain('"salt"');
    expect(screen.getByRole('status')).toHaveTextContent('Backup exported');
  });

  it('exports a CSV that opens cleanly in a spreadsheet', async () => {
    const saved = captureDownloads();
    const { user } = renderApp({ entries, hash: paths.settings });
    await user.click(screen.getByRole('button', { name: 'Export as CSV' }));

    expect(saved[0]?.name).toBe('love-logs-2026-12-07.csv');
    // Excel needs the byte order mark to read UTF-8; `Blob.text()` would strip it, so look at the bytes.
    const bytes = new Uint8Array((await saved[0]?.blob?.arrayBuffer()) ?? new ArrayBuffer(0));
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = (await saved[0]?.blob?.text()) ?? '';
    expect(text.trim().split(/\r?\n/)).toHaveLength(4); // header and three entries
    expect(screen.getByRole('status')).toHaveTextContent('CSV exported');
  });

  it('imports a backup, adding what is new and leaving what is there', async () => {
    const { user, store } = renderApp({ entries: entries.slice(0, 1), hash: paths.settings });
    const input = screen.getByLabelText('Import Backup', { selector: 'input' });
    const backup = new File([serializeBackup(entries, NOW)], 'love-logs.json', { type: 'application/json' });

    await user.upload(input, backup);
    expect(await screen.findByText('2 added, 0 updated')).toBeInTheDocument();
    expect(store.getState().entries).toHaveLength(3);

    // The same file again changes nothing, and can be picked again straight away.
    await user.upload(input, backup);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('0 added, 0 updated'));
    expect(store.getState().entries).toHaveLength(3);
  });

  it('counts the entries it could not read', async () => {
    const { user, store } = renderApp({ hash: paths.settings });
    const input = screen.getByLabelText('Import Backup', { selector: 'input' });
    const [first] = entries;
    const file = new File(
      [JSON.stringify({ app: 'love-logs', version: 1, exportedAt: NOW.toISOString(), entries: [first, { nonsense: true }, 42] })],
      'partial.json',
      { type: 'application/json' },
    );
    await user.upload(input, file);
    expect(await screen.findByText('1 added, 0 updated · 2 skipped')).toBeInTheDocument();
    expect(store.getState().entries).toHaveLength(1);
  });

  it.each([
    ['not json at all', 'That file isn\'t valid JSON.', 'broken.json'],
    [JSON.stringify({ hello: 'world' }), "That file isn't a Love Logs backup.", 'other.json'],
    [JSON.stringify({ app: 'love-logs', version: 99, entries: [] }), 'That backup was made by a newer version of the app.', 'future.json'],
  ])('refuses a file that cannot be restored (%#)', async (content, message, name) => {
    const { user, store } = renderApp({ entries, hash: paths.settings });
    await user.upload(
      screen.getByLabelText('Import Backup', { selector: 'input' }),
      new File([content], name, { type: 'application/json' }),
    );
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(store.getState().entries).toHaveLength(3);
  });

  it('opens the file picker from the row', async () => {
    const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);
    const { user } = renderApp({ hash: paths.settings });
    await user.click(row(/^Import Backup/));
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('erases the entries after a confirmation, and keeps the preferences', async () => {
    const { user, store } = renderApp({ entries, settings: { theme: 'dark', hideNotes: true }, hash: paths.settings });
    await user.click(row(/^Erase All Entries/));

    const confirm = await screen.findByRole('dialog', { name: 'Erase All Entries?' });
    expect(within(confirm).getByText(/permanently deletes 3 entries from this device/)).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    expect(store.getState().entries).toHaveLength(3);

    await user.click(row(/^Erase All Entries/));
    await user.click(within(await screen.findByRole('dialog', { name: 'Erase All Entries?' })).getByRole('button', { name: 'Erase Everything' }));
    expect(store.getState().entries).toEqual([]);
    expect(store.getState().settings).toMatchObject({ theme: 'dark', hideNotes: true });
    expect(screen.getByRole('status')).toHaveTextContent('All entries erased');
  });

  it('names the app version and where the data lives', () => {
    renderApp({ hash: paths.settings });
    const about = within(screen.getAllByRole('list').at(-1) as HTMLElement);
    expect(about.getByText('Version')).toBeInTheDocument();
    expect(about.getByText(__APP_VERSION__)).toBeInTheDocument();
    expect(about.getByText('This Device Only')).toBeInTheDocument();
  });
});

describe('storage', () => {
  it('saves every change to the device straight away', async () => {
    const { user, storage } = renderApp({ hash: paths.settings });
    await user.click(screen.getByRole('switch', { name: 'Hide Notes in Lists' }));
    expect(savedSettings(storage).hideNotes).toBe(true);
  });

  it('says so once when the browser refuses to save', async () => {
    const refusing: KeyValueStorage = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      },
      removeItem: () => undefined,
    };
    const { user, store } = renderApp({ storage: refusing, hash: paths.settings });
    expect(screen.queryByRole('status')).toBeEmptyDOMElement();

    await user.click(screen.getByRole('switch', { name: 'Hide Notes in Lists' }));
    expect(await screen.findByText("Couldn't save to this device. Export a backup soon.")).toBeInTheDocument();
    // The change still took effect in memory.
    expect(store.getState().settings.hideNotes).toBe(true);
  });
});
