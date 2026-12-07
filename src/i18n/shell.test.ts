import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOCALES } from '../domain/types';
import { manifestFile } from './index';
import { DEFAULT_LOCALE, createTranslator } from './translator';

const publicDir = join(process.cwd(), 'public');
const readManifest = (file: string) => JSON.parse(readFileSync(join(publicDir, file), 'utf8')) as Record<string, unknown>;

describe('index.html', () => {
  const page = new DOMParser().parseFromString(readFileSync(join(process.cwd(), 'index.html'), 'utf8'), 'text/html');
  const { t } = createTranslator(DEFAULT_LOCALE);

  // The app swaps these for the chosen language before the first paint. The ones
  // left in the file are what a crawler or a link preview sees, so they say the same as the app does.
  it('is written in the default language, so the app has nothing to correct by default', () => {
    expect(page.documentElement.lang).toBe(DEFAULT_LOCALE);
    expect(page.title).toBe(t('app.name'));
    expect(page.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(t('app.description'));
    expect(page.querySelector('meta[name="apple-mobile-web-app-title"]')?.getAttribute('content')).toBe(t('app.name'));
    expect(page.querySelector('link[rel="manifest"]')?.getAttribute('href')).toBe(`./${manifestFile(DEFAULT_LOCALE)}`);
  });
});

describe('web manifests', () => {
  it('come one per language, and only those', () => {
    const files = readdirSync(publicDir).filter((file) => file.endsWith('.webmanifest'));
    expect(files.sort()).toEqual(LOCALES.map(manifestFile).sort());
  });

  describe.each(LOCALES)('for %s', (locale) => {
    const { t } = createTranslator(locale);
    const manifest = readManifest(manifestFile(locale));

    it('names the app and describes it in that language', () => {
      expect(manifest.lang).toBe(locale);
      expect(manifest.name).toBe(t('app.name'));
      expect(manifest.short_name).toBe(t('app.name'));
      expect(manifest.description).toBe(t('app.description'));
    });

    it('is the same app as the default one: only the wording differs', () => {
      const wording = ['lang', 'name', 'short_name', 'description'];
      const rest = (value: Record<string, unknown>) =>
        Object.fromEntries(Object.entries(value).filter(([key]) => !wording.includes(key)));
      expect(rest(manifest)).toEqual(rest(readManifest(manifestFile(DEFAULT_LOCALE))));
    });
  });
});
