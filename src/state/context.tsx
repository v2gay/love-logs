import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { AppData, Entry, Settings } from '../domain/types';
import type { Store } from './store';

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ store, children }: { store: Store; children: ReactNode }) {
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside <StoreProvider>');
  return store;
}

export function useAppData(): AppData {
  const store = useStore();
  return useSyncExternalStore(store.subscribe, store.getState);
}

/** Every entry, newest first. */
export function useEntries(): readonly Entry[] {
  return useAppData().entries;
}

export function useSettings(): Settings {
  return useAppData().settings;
}
