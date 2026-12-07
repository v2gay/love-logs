import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLockRecord } from '../domain/pin';
import type { Entry, Locale } from '../domain/types';
import { createTranslator } from '../i18n/translator';
import { paths } from '../router';
import { renderApp } from '../test/app';
import { captureDownloads } from '../test/downloads';
import { local, makeEntry } from '../test/factories';

// ── the page the app is served in ───────────────────────────────────────────

/** Puts the real `index.html` head elements the app rewrites into the test document. */
function installPageShell(): () => void {
  const page = new DOMParser().parseFromString(readFileSync(join(process.cwd(), 'index.html'), 'utf8'), 'text/html');
  const nodes = [...page.head.querySelectorAll('meta[name], link[rel="manifest"]')].map((node) =>
    document.head.appendChild(document.importNode(node, true)),
  );
  return () => nodes.forEach((node) => node.remove());
}

const metaContent = (name: string) => document.querySelector(`meta[name="${name}"]`)?.getAttribute('content');
const manifestHref = () => document.querySelector('link[rel="manifest"]')?.getAttribute('href');

let removePageShell = () => {};
beforeEach(() => {
  removePageShell = installPageShell();
});
afterEach(() => {
  removePageShell();
  vi.restoreAllMocks();
});

describe('the page around the app', () => {
  it('is in English until told otherwise', () => {
    renderApp({ hash: paths.settings });
    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toBe('Love Logs');
    expect(metaContent('description')).toBe('A private journal for intimate moments. Everything stays on this device.');
    expect(metaContent('apple-mobile-web-app-title')).toBe('Love Logs');
    expect(manifestHref()).toBe('./manifest.webmanifest');
  });

  it('takes the language of the interface: tab title, description, home-screen name and manifest', () => {
    const { store } = renderApp({ hash: paths.settings });
    act(() => store.updateSettings({ language: 'zh-CN' }));
    expect(document.documentElement.lang).toBe('zh-CN');
    expect(document.title).toBe('爱的记录');
    expect(metaContent('description')).toBe('记录亲密时刻的私密日记，所有内容只保存在这台设备上。');
    expect(metaContent('apple-mobile-web-app-title')).toBe('爱的记录');
    expect(manifestHref()).toBe('./manifest.zh-CN.webmanifest');

    act(() => store.updateSettings({ language: 'en' }));
    expect(document.title).toBe('Love Logs');
    expect(manifestHref()).toBe('./manifest.webmanifest');
  });

  it('is already in Chinese on the first render when the browser asks for it', () => {
    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['zh-CN', 'en']);
    renderApp({ hash: paths.settings });
    expect(document.documentElement.lang).toBe('zh-CN');
    expect(document.title).toBe('爱的记录');
  });
});

describe('the browser changing its language', () => {
  const changeLanguageTo = (languages: string[]) => {
    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(languages);
    act(() => {
      window.dispatchEvent(new Event('languagechange'));
    });
  };

  it('is followed while the language is automatic', () => {
    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['en-US']);
    renderApp({ hash: paths.settings });
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();

    changeLanguageTo(['zh-CN', 'en']);
    expect(document.documentElement.lang).toBe('zh-CN');
    expect(screen.getByRole('heading', { level: 1, name: '设置' })).toBeInTheDocument();

    changeLanguageTo(['fr-FR']);
    expect(document.documentElement.lang).toBe('en');
  });

  it('is ignored once a language has been chosen', () => {
    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['en-US']);
    renderApp({ hash: paths.settings, settings: { language: 'zh-CN' } });
    changeLanguageTo(['fr-FR']);
    expect(document.documentElement.lang).toBe('zh-CN');
    expect(screen.getByRole('heading', { level: 1, name: '设置' })).toBeInTheDocument();
  });
});

// ── nothing is left in the wrong language ───────────────────────────────────

/** What a person can read or hear: text on screen, plus the labels only a screen reader gets. */
function readableCopy(): string[] {
  const copy: string[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent?.trim();
    if (text) copy.push(text);
  }
  document.body.querySelectorAll('[aria-label], [placeholder], [title], [alt]').forEach((element) => {
    for (const name of ['aria-label', 'placeholder', 'title', 'alt']) {
      const value = element.getAttribute(name)?.trim();
      if (value) copy.push(value);
    }
  });
  return copy;
}

/** Names that stay in Latin letters in a Chinese interface: a file format and a language's own name. */
const LATIN_IN_CHINESE = new Set(['CSV', 'English']);

/** What does not belong in `locale`: English words in Chinese, or Chinese characters in English. */
function strays(locale: Locale): string[] {
  const copy = readableCopy();
  if (locale === 'zh-CN') {
    return copy.flatMap((text) => text.match(/[A-Za-z]{2,}/g) ?? []).filter((word) => !LATIN_IN_CHINESE.has(word));
  }
  // "简体中文" is how the language picker names Chinese, whatever language the app is in.
  return copy.filter((text) => /[\u3400-\u9fff]/.test(text) && text !== '简体中文');
}

/** The same eight entries, with the words a person types in the app's own language. */
function seedEntries(words: { place: string; partner: string; note: string }): Entry[] {
  const { place, partner, note } = words;
  return [
    makeEntry(local(2026, 12, 6, 9, 40), { mood: 'cozy', durationMin: 35, rating: 5, protection: 'used', place, partner, note }),
    makeEntry(local(2026, 12, 5, 23, 5), { mood: 'tender', durationMin: 20, rating: 4, protection: 'none', note }),
    makeEntry(local(2026, 12, 2, 7, 15), { mood: 'relaxed', rating: 3, protection: 'na' }),
    makeEntry(local(2026, 11, 28, 22, 45), { mood: 'passionate', durationMin: 40, place, partner, note }),
    makeEntry(local(2026, 11, 21, 14, 10), { mood: 'adventurous', durationMin: 55, rating: 5 }),
    makeEntry(local(2026, 11, 14, 22, 30), { mood: 'playful' }),
    makeEntry(local(2026, 10, 31, 21, 0), { mood: 'cozy', place }),
    makeEntry(local(2026, 10, 3, 16, 20), { mood: 'tender', partner }),
  ];
}

const SETS: Array<{ locale: Locale; entries: Entry[] }> = [
  { locale: 'en', entries: seedEntries({ place: 'Home', partner: 'Alex', note: 'Slow Sunday, no alarms.' }) },
  { locale: 'zh-CN', entries: seedEntries({ place: '家', partner: '小明', note: '慢慢的周日，没有闹钟。' }) },
];

describe.each(SETS)('a whole interface in $locale', ({ locale, entries }) => {
  const { t } = createTranslator(locale);
  const settings = { language: locale } as const;
  const anEntry = entries[0] as Entry;

  it.each([
    ['home', paths.home],
    ['the timeline', paths.timeline],
    ['the insights', paths.insights],
    ['the settings', paths.settings],
    ['the new entry form', paths.newEntry()],
    ['an entry', paths.detail(anEntry.id)],
    ['an entry being edited', paths.edit(anEntry.id)],
  ])('has no stray words on %s', (_name, hash) => {
    renderApp({ entries, settings, hash });
    expect(readableCopy().length).toBeGreaterThan(8);
    expect(strays(locale)).toEqual([]);
  });

  it('has no stray words on a screen with nothing logged yet', () => {
    renderApp({ settings });
    expect(strays(locale)).toEqual([]);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(t('home.greeting.evening'));
  });

  it('has no stray words on the lock screen', async () => {
    renderApp({ settings: { ...settings, lock: await createLockRecord('1357') }, entries });
    expect(screen.getByRole('heading', { level: 1, name: t('lock.prompt') })).toBeInTheDocument();
    expect(strays(locale)).toEqual([]);
  });

  describe('in the sheets and flows of the settings', () => {
    const openRow = async (user: UserEvent, label: string) =>
      user.click(screen.getByRole('button', { name: new RegExp(`^${label}`) }));

    it('has no stray words in the pickers and the confirmation', async () => {
      const { user } = renderApp({ entries, settings, hash: paths.settings });

      // A picker closes with "Close"; a confirmation offers "Cancel".
      for (const [row, title, dismiss] of [
        [t('settings.theme'), t('settings.theme'), t('common.close')],
        [t('settings.language'), t('settings.language'), t('common.close')],
        [t('settings.erase'), t('settings.erase.title'), t('common.cancel')],
      ] as const) {
        await openRow(user, row);
        const sheet = await screen.findByRole('dialog', { name: title });
        expect(strays(locale), title).toEqual([]);
        await user.click(within(sheet).getByRole('button', { name: dismiss }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      }
    });

    it('has no stray words while setting up the app lock', async () => {
      const { user } = renderApp({ entries, settings, hash: paths.settings });
      await openRow(user, t('settings.lock'));
      const screenOfDigits = await screen.findByRole('dialog', { name: t('pin.create') });
      expect(strays(locale)).toEqual([]);
      await user.click(within(screenOfDigits).getByRole('button', { name: t('common.cancel') }));
    });
  });
});

// ── what leaves the device ──────────────────────────────────────────────────

describe('the CSV export', () => {
  const logged = [makeEntry(local(2026, 12, 6, 9, 40), { mood: 'cozy', protection: 'used', place: '家', durationMin: 35 })];

  it('is written in Chinese for a Chinese interface, so the spreadsheet reads naturally', async () => {
    const saved = captureDownloads();
    const { user } = renderApp({ entries: logged, settings: { language: 'zh-CN' }, hash: paths.settings });
    await user.click(screen.getByRole('button', { name: '导出为 CSV' }));

    expect(saved[0]?.name).toBe('love-logs-2026-12-07.csv');
    const text = (await saved[0]?.blob?.text()) ?? '';
    expect(text.split('\r\n')).toEqual([
      '日期,时间,时长（分钟）,评分,心情,安全措施,地点,伴侣,备注',
      '2026-12-06,09:40,35,,温馨,已使用,家,,',
      '',
    ]);
  });

  it('is written in English for an English interface', async () => {
    const saved = captureDownloads();
    const { user } = renderApp({ entries: logged, settings: { language: 'en' }, hash: paths.settings });
    await user.click(screen.getByRole('button', { name: 'Export as CSV' }));

    const text = (await saved[0]?.blob?.text()) ?? '';
    expect(text.split('\r\n')).toEqual([
      'Date,Time,Duration (min),Rating,Mood,Protection,Place,Partner,Note',
      '2026-12-06,09:40,35,,Cozy,Used,家,,',
      '',
    ]);
  });
});

// ── the date and time of an entry ───────────────────────────────────────────

describe('the date and time field of the entry form', () => {
  /** Intl puts a narrow no-break space before AM/PM; compare with a plain one. */
  const written = (text: string) => (content: string) => content.replace(/[\u202f\u00a0]/g, ' ') === text;

  it('writes the moment in the interface language, not the browser control’s', () => {
    renderApp({ settings: { language: 'zh-CN' }, hash: paths.newEntry() });
    expect(screen.getByText('2026年12月7日周一 21:30')).toBeInTheDocument();
    expect(screen.getByLabelText('时间')).toHaveValue('2026-12-07T21:30');
  });

  it('does the same in English', () => {
    renderApp({ settings: { language: 'en' }, hash: paths.newEntry() });
    expect(screen.getByText(written('Mon, Dec 7, 2026, 9:30 PM'))).toBeInTheDocument();
    expect(screen.getByLabelText('When')).toHaveValue('2026-12-07T21:30');
  });

  it('keeps the written moment in step with the control, and blocks saving when there is none', () => {
    renderApp({ settings: { language: 'zh-CN' }, hash: paths.newEntry() });
    const field = screen.getByLabelText('时间');
    const save = screen.getByRole('button', { name: '保存' });

    fireEvent.change(field, { target: { value: '2026-12-05T08:05' } });
    expect(screen.getByText('2026年12月5日周六 8:05')).toBeInTheDocument();
    expect(save).toBeEnabled();

    fireEvent.change(field, { target: { value: '' } });
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(save).toBeDisabled();
  });

  it('saves the moment that was written', async () => {
    const { user, store } = renderApp({ settings: { language: 'zh-CN' }, hash: paths.newEntry() });
    fireEvent.change(screen.getByLabelText('时间'), { target: { value: '2026-12-05T08:05' } });
    await user.click(screen.getByRole('button', { name: '保存' }));
    expect(new Date(store.getState().entries[0]?.at ?? '').getTime()).toBe(local(2026, 12, 5, 8, 5).getTime());
  });

  it('is announced as a labelled date-and-time control, with the written copy left to sighted users', () => {
    renderApp({ settings: { language: 'en' }, hash: paths.newEntry() });
    const field = screen.getByLabelText('When');
    expect(field).toHaveAttribute('type', 'datetime-local');
    expect(screen.getByText(written('Mon, Dec 7, 2026, 9:30 PM'))).toHaveAttribute('aria-hidden', 'true');
  });

  it('opens the browser’s picker on a tap, and copes when the browser will not', async () => {
    const { user } = renderApp({ settings: { language: 'en' }, hash: paths.newEntry() });
    const field = screen.getByLabelText('When') as HTMLInputElement;

    const showPicker = vi.fn();
    Object.assign(field, { showPicker });
    await user.click(field);
    expect(showPicker).toHaveBeenCalledTimes(1);

    Object.assign(field, {
      showPicker: vi.fn(() => {
        throw new DOMException('The picker is already open.', 'InvalidStateError');
      }),
    });
    await user.click(field);
    expect(field).toHaveValue('2026-12-07T21:30');
  });
});

describe('the greeting', () => {
  it.each([
    ['en', 11, 'Good Morning'],
    ['en', 12, 'Good Afternoon'],
    ['en', 17, 'Good Evening'],
    ['en', 22, 'Good Night'],
    ['zh-CN', 11, '早上好'],
    ['zh-CN', 12, '下午好'],
    ['zh-CN', 17, '晚上好'],
    ['zh-CN', 22, '晚安'],
  ] as const)('in %s at %i:30 says %s', (language, hour, greeting) => {
    renderApp({ settings: { language }, now: local(2026, 12, 7, hour, 30) });
    expect(screen.getByRole('heading', { level: 1, name: greeting })).toBeInTheDocument();
  });
});
