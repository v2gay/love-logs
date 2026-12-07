import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { EntryDetail } from '../screens/EntryDetail';
import { EntryEditor } from '../screens/EntryEditor';
import { Home } from '../screens/Home';
import { Insights } from '../screens/Insights';
import { LockScreen } from '../screens/LockScreen';
import { MissingEntry } from '../screens/MissingEntry';
import { Settings } from '../screens/Settings';
import { Timeline } from '../screens/Timeline';
import { I18nProvider, resolveLocale, useI18n } from '../i18n';
import { navigate, paths, useLinkInterception, useRoute, useScrollRestoration } from '../router';
import { StoreProvider, useEntries, useSettings, useStore } from '../state/context';
import type { Store } from '../state/store';
import { TabBar, type TabId } from '../ui/Chrome';
import { SheetProvider } from '../ui/Sheet';
import { ToastProvider, useToast } from '../ui/Toast';
import { ClockProvider } from './clock';
import { LockProvider, useLock } from './lock';
import { useTheme } from './theme';

const realClock = () => new Date();

interface AppProps {
  store: Store;
  /** Pins "now" for tests and screenshots; the real clock by default. */
  now?: () => Date;
}

export function App({ store, now = realClock }: AppProps) {
  return (
    <StoreProvider store={store}>
      <ClockProvider now={now}>
        <Localized>
          <ToastProvider>
            <SheetProvider>
              <LockProvider>
                <Shell />
              </LockProvider>
            </SheetProvider>
          </ToastProvider>
        </Localized>
      </ClockProvider>
    </StoreProvider>
  );
}

/** Applies the language and theme preferences. */
function Localized({ children }: { children: ReactNode }) {
  const { language, theme } = useSettings();
  useTheme(theme);
  const locale = resolveLocale(language, navigator.languages.length > 0 ? navigator.languages : [navigator.language]);
  return <I18nProvider locale={locale}>{children}</I18nProvider>;
}

const TAB_ROUTES: readonly TabId[] = ['home', 'timeline', 'insights', 'settings'];

function isTab(name: string): name is TabId {
  return (TAB_ROUTES as readonly string[]).includes(name);
}

/** The routed screen, the floating bottom chrome, and the lock that covers both. */
function Shell() {
  const { t } = useI18n();
  const store = useStore();
  const toast = useToast();
  const lock = useLock();
  const route = useRoute();
  const entries = useEntries();
  useLinkInterception();
  useScrollRestoration();

  // The browser can refuse a write (private mode, storage full). Say so once.
  const persisted = useSyncExternalStore(store.subscribe, store.isPersisted);
  useEffect(() => {
    if (!persisted) toast.show(t('settings.notPersisted'));
  }, [persisted, toast, t]);

  // An address the app does not know goes home.
  useEffect(() => {
    if (route.name === 'not-found') navigate(paths.home, { replace: true });
  }, [route.name]);

  if (lock.locked) return <LockScreen />;

  const screen = (() => {
    switch (route.name) {
      case 'timeline':
        return <Timeline />;
      case 'insights':
        return <Insights />;
      case 'settings':
        return <Settings />;
      case 'new':
        return <EntryEditor key={`new:${route.mood ?? ''}:${route.at ?? ''}`} preset={{ mood: route.mood, at: route.at }} />;
      case 'edit': {
        const entry = entries.find((candidate) => candidate.id === route.id);
        return entry ? <EntryEditor key={entry.id} entry={entry} /> : <MissingEntry />;
      }
      case 'detail': {
        const entry = entries.find((candidate) => candidate.id === route.id);
        return entry ? <EntryDetail key={entry.id} entry={entry} /> : <MissingEntry />;
      }
      default:
        return <Home />;
    }
  })();

  return (
    <>
      {screen}
      {isTab(route.name) ? (
        <TabBar current={route.name} showNew={route.name === 'home' || route.name === 'timeline'} />
      ) : null}
    </>
  );
}
