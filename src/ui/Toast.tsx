import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Glyph } from './Glyph';
import styles from './Toast.module.css';

const VISIBLE_MS = 3200;

interface ToastApi {
  show(message: string): void;
}

const ToastContext = createContext<ToastApi | null>(null);

/**
 * One transient message at a time: a white capsule above the tab bar, announced
 * politely to screen readers. A newer message replaces the one on screen.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const counter = useRef(0);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const show = useCallback((message: string) => {
    counter.current += 1;
    setToast({ id: counter.current, message });
  }, []);
  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className={styles.region} role="status" aria-live="polite">
        {toast ? (
          <div className={`${styles.toast} rise`} key={toast.id}>
            <Glyph name="sparkle" size={13} className={styles.mark} />
            <span>{toast.message}</span>
          </div>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const toast = useContext(ToastContext);
  if (!toast) throw new Error('useToast must be used inside <ToastProvider>');
  return toast;
}
