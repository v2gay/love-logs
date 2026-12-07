import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import type { Locale } from '../domain/types';
import { createTranslator, type Translator } from './translator';

export type { MessageKey } from './en';
export type { Params, Translator } from './translator';
export { detectLocale, resolveLocale } from './translator';

const I18nContext = createContext<Translator | null>(null);

/**
 * Provides translations and keeps the document language in sync, which drives
 * the `:lang(zh)` typography overrides in the design tokens.
 */
export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const translator = useMemo(() => createTranslator(locale), [locale]);
  const appName = translator.t('app.name');

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = appName;
  }, [locale, appName]);

  return <I18nContext.Provider value={translator}>{children}</I18nContext.Provider>;
}

export function useI18n(): Translator {
  const translator = useContext(I18nContext);
  if (!translator) throw new Error('useI18n must be used inside <I18nProvider>');
  return translator;
}
