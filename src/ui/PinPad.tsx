import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { PIN_LENGTH } from '../domain/pin';
import { useI18n } from '../i18n';
import { ControlCircle } from './Controls';
import { Disc } from './Disc';
import { Glyph } from './Glyph';
import { useFocusTrap, useInertBackground } from './overlay';
import styles from './PinPad.module.css';

const DIGIT_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
] as const;

interface PinScreenProps {
  title: string;
  hint?: string;
  error?: string | null;
  /** Called with the full passcode. Resolve `false` to shake and clear the dots. */
  onSubmit: (pin: string) => Promise<boolean> | boolean;
  /** A close circle in the top-left; omit it where leaving is not allowed. */
  onClose?: () => void;
  /** Below the keys, e.g. "Forgot Passcode?". */
  footer?: ReactNode;
}

/**
 * A full-screen passcode entry over the pearl ground. It covers the whole app
 * (portalled to the body, the app underneath is inert) and takes digits from
 * the on-screen keys or the keyboard.
 */
export function PinScreen({ title, hint, error, onSubmit, onClose, footer }: PinScreenProps) {
  const { t } = useI18n();
  const layer = useRef<HTMLDivElement>(null);
  useInertBackground(true);
  useFocusTrap(layer, true, onClose);

  const [digits, setDigitsState] = useState('');
  const [shake, setShake] = useState(0);
  const digitsRef = useRef('');
  const busyRef = useRef(false);
  const submitRef = useRef(onSubmit);

  useEffect(() => {
    submitRef.current = onSubmit;
  }, [onSubmit]);

  const setDigits = useCallback((next: string) => {
    digitsRef.current = next;
    setDigitsState(next);
  }, []);

  const press = useCallback(
    (digit: string) => {
      if (busyRef.current || digitsRef.current.length >= PIN_LENGTH) return;
      const next = digitsRef.current + digit;
      setDigits(next);
      navigator.vibrate?.(6);
      if (next.length < PIN_LENGTH) return;
      busyRef.current = true;
      void Promise.resolve(submitRef.current(next)).then((accepted) => {
        busyRef.current = false;
        setDigits('');
        if (!accepted) setShake((count) => count + 1);
      });
    },
    [setDigits],
  );

  const erase = useCallback(() => {
    if (busyRef.current) return;
    setDigits(digitsRef.current.slice(0, -1));
  }, [setDigits]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (/^\d$/.test(event.key)) press(event.key);
      else if (event.key === 'Backspace') erase();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [press, erase]);

  return createPortal(
    <div className={styles.layer} ref={layer} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
      <div className={styles.bar}>
        {onClose ? <ControlCircle icon="close" label={t('common.cancel')} onClick={onClose} /> : null}
      </div>

      <div className={styles.body}>
        <div className={`${styles.heading} anim-fade`}>
          <div className={styles.mark}>
            <Disc swatch="dusk" size={64} glyph="lock" />
          </div>
          <h1 className={styles.title}>{title}</h1>
          {hint ? <p className={styles.hint}>{hint}</p> : null}
        </div>

        <div key={shake} className={shake > 0 ? 'anim-shake' : undefined}>
          <div className={styles.dots} role="img" aria-label={t('pin.progress', { n: digits.length })}>
            {Array.from({ length: PIN_LENGTH }, (_, index) => (
              <span key={index} className={`${styles.dot} ${index < digits.length ? styles.dotFilled : ''}`} />
            ))}
          </div>
        </div>

        <p className={styles.error} role="alert">
          {error ?? ''}
        </p>

        <div className={styles.keys} role="group" aria-label={t('pin.group')}>
          {DIGIT_ROWS.flat().map((digit) => (
            <button key={digit} type="button" className={styles.key} onClick={() => press(digit)}>
              {digit}
            </button>
          ))}
          <span aria-hidden="true" />
          <button type="button" className={styles.key} onClick={() => press('0')}>
            0
          </button>
          <button
            type="button"
            className={`${styles.key} ${styles.keyGhost}`}
            aria-label={t('pin.delete')}
            onClick={erase}
          >
            <Glyph name="backspace" size={24} weight="bold" />
          </button>
        </div>

        <div className={styles.footer}>{footer}</div>
      </div>
    </div>,
    document.body,
  );
}
