import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

const ClockContext = createContext<() => Date>(() => new Date());

/** Lets tests and screenshots pin "now". The default reads the real clock. */
export function ClockProvider({ now, children }: { now: () => Date; children: ReactNode }) {
  return <ClockContext.Provider value={now}>{children}</ClockContext.Provider>;
}

/**
 * The current moment, refreshed every minute and whenever the app returns to the
 * foreground, so "today" and "days since" stay right in a long-lived tab.
 */
export function useNow(): Date {
  const read = useContext(ClockContext);
  const [now, setNow] = useState(read);

  useEffect(() => {
    const refresh = () => setNow(read());
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [read]);

  return now;
}
