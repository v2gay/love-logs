import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { verifyPin } from '../domain/pin';
import { useSettings, useStore } from '../state/context';

interface LockApi {
  /** True while the lock screen should cover the app. */
  locked: boolean;
  /** Whether a passcode is set at all. */
  enabled: boolean;
  lockNow(): void;
  /** Resolves to whether the passcode was right; unlocks when it was. */
  unlock(pin: string): Promise<boolean>;
}

const LockContext = createContext<LockApi | null>(null);

/**
 * Tracks whether the app is locked. The locked flag lives in memory only, so a
 * reload with a passcode set always starts locked. Going to the background
 * locks after the configured delay (0 = as soon as the app is hidden).
 */
export function LockProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  const { lock, autoLockSec } = useSettings();
  const enabled = lock !== null;
  const [lockedFlag, setLockedFlag] = useState(enabled);
  const hiddenAt = useRef<number | null>(null);

  // With no passcode there is nothing to be locked behind. Dropping the flag
  // here keeps "forgot passcode, erase" from leaving the next passcode created
  // in this session locked the moment it is confirmed.
  if (!enabled && lockedFlag) setLockedFlag(false);

  useEffect(() => {
    if (!enabled) return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt.current = Date.now();
        if (autoLockSec === 0) setLockedFlag(true);
        return;
      }
      const left = hiddenAt.current;
      hiddenAt.current = null;
      if (left !== null && Date.now() - left >= autoLockSec * 1000) setLockedFlag(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [enabled, autoLockSec]);

  const lockNow = useCallback(() => setLockedFlag(true), []);

  const unlock = useCallback(
    async (pin: string) => {
      const record = store.getState().settings.lock;
      if (!record) {
        setLockedFlag(false);
        return true;
      }
      const ok = await verifyPin(pin, record);
      if (ok) setLockedFlag(false);
      return ok;
    },
    [store],
  );

  const value = useMemo<LockApi>(
    () => ({ locked: enabled && lockedFlag, enabled, lockNow, unlock }),
    [enabled, lockedFlag, lockNow, unlock],
  );
  return <LockContext.Provider value={value}>{children}</LockContext.Provider>;
}

export function useLock(): LockApi {
  const lock = useContext(LockContext);
  if (!lock) throw new Error('useLock must be used inside <LockProvider>');
  return lock;
}
