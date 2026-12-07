import { createContext, useCallback, useContext, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Hue } from '../design/names';
import { hueColor } from '../design/names';
import { useI18n } from '../i18n';
import { ChipCircle } from './Controls';
import { Glyph, type GlyphName } from './Glyph';
import { useFocusTrap, useInertBackground } from './overlay';
import styles from './Sheet.module.css';

export interface SheetAction {
  label: string;
  onSelect: () => void;
  destructive?: boolean;
  /** Marks the current choice in a picker. */
  selected?: boolean;
  glyph?: GlyphName;
  hue?: Hue;
}

export interface SheetConfig {
  title: string;
  message?: string;
  actions: SheetAction[];
  /** Adds an explicit Cancel row; confirmations use it. */
  cancelLabel?: string;
}

interface SheetApi {
  open(config: SheetConfig): void;
  close(): void;
}

const SheetContext = createContext<SheetApi | null>(null);

/**
 * Hosts the one bottom sheet the app shows at a time. Screens call
 * `useSheet().open({...})`; choosing an action closes the sheet first, so an
 * action may open a follow-up sheet.
 */
export function SheetProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<SheetConfig | null>(null);
  const close = useCallback(() => setConfig(null), []);
  const api = useMemo<SheetApi>(() => ({ open: setConfig, close }), [close]);

  return (
    <SheetContext.Provider value={api}>
      {children}
      {config ? createPortal(<SheetView config={config} onClose={close} />, document.body) : null}
    </SheetContext.Provider>
  );
}

function SheetView({ config, onClose }: { config: SheetConfig; onClose: () => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  const messageId = useId();
  useInertBackground(true);
  useFocusTrap(ref, true, onClose);

  const choose = (action: SheetAction) => {
    onClose();
    action.onSelect();
  };

  return (
    <div className={styles.layer}>
      <button type="button" className={`${styles.scrim} anim-fade-fast`} tabIndex={-1} aria-hidden="true" onClick={onClose} />
      <section
        ref={ref}
        className={`${styles.sheet} anim-slide-up`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={config.message ? messageId : undefined}
        tabIndex={-1}
      >
        <header className={styles.head}>
          <h2 className={styles.title} id={titleId}>
            {config.title}
          </h2>
          <ChipCircle icon="close" label={t('common.close')} onClick={onClose} />
        </header>
        {config.message ? (
          <p className={styles.message} id={messageId}>
            {config.message}
          </p>
        ) : null}
        <ul className={styles.actions}>
          {config.actions.map((action) => (
            <li className={styles.item} key={action.label}>
              <button
                type="button"
                className={[
                  styles.action,
                  action.selected ? styles.selected : '',
                  action.destructive ? styles.destructive : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-pressed={action.selected === undefined ? undefined : action.selected}
                data-autofocus={action.selected ? '' : undefined}
                onClick={() => choose(action)}
              >
                {action.glyph ? (
                  <span className={styles.slot} style={action.hue ? { color: hueColor(action.hue) } : undefined}>
                    <Glyph name={action.glyph} size={19} />
                  </span>
                ) : null}
                <span className={styles.label}>{action.label}</span>
                {action.selected ? <Glyph name="check" size={16} weight="bold" className={styles.check} /> : null}
              </button>
            </li>
          ))}
          {config.cancelLabel ? (
            <li className={styles.item}>
              <button type="button" className={`${styles.action} ${styles.cancel}`} onClick={onClose}>
                {config.cancelLabel}
              </button>
            </li>
          ) : null}
        </ul>
      </section>
    </div>
  );
}

export function useSheet(): SheetApi {
  const sheet = useContext(SheetContext);
  if (!sheet) throw new Error('useSheet must be used inside <SheetProvider>');
  return sheet;
}
