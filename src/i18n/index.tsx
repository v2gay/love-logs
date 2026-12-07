import { createContext, useContext, useLayoutEffect, useMemo, type ReactNode } from 'react';
import type { Locale } from '../domain/types';
import { DEFAULT_LOCALE, createTranslator, type Translator } from './translator';

export type { MessageKey } from './en';
export type { Params, Translator } from './translator';
export { useBrowserLanguages } from './browserLanguages';
export { detectLocale, resolveLocale } from './translator';

const I18nContext = createContext<Translator | null>(null);

/**
 * The web app manifest to link for a language, so the name under the home-screen
 * icon is in it. The default language keeps the plain `manifest.webmanifest`.
 */
export function manifestFile(locale: Locale): string {
  return locale === DEFAULT_LOCALE ? 'manifest.webmanifest' : `manifest.${locale}.webmanifest`;
}

/**
 * Provides translations and keeps the page itself in the same language: the
 * document language (which drives the `:lang(zh)` typography overrides in the
 * design tokens), the tab title, the description, and the manifest. The static
 * `index.html` is English; this runs before the first paint.
 */
export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const translator = useMemo(() => createTranslator(locale), [locale]);
  const appName = translator.t('app.name');
  const description = translator.t('app.description');

  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    document.title = appName;
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', appName);
    document.querySelector('link[rel="manifest"]')?.setAttribute('href', `./${manifestFile(locale)}`);
  }, [locale, appName, description]);

  return <I18nContext.Provider value={translator}>{children}</I18nContext.Provider>;
}

export function useI18n(): Translator {
  const translator = useContext(I18nContext);
  if (!translator) throw new Error('useI18n must be used inside <I18nProvider>');
  return translator;
}
