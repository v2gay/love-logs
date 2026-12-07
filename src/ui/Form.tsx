import { useRef, type CSSProperties, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { Card } from './Cards';
import styles from './Form.module.css';
import { Glyph } from './Glyph';

/** A white card of form rows. Direct children get an inset hairline between them. */
export function FormCard({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <Card padded={false} className={[styles.form, className].filter(Boolean).join(' ')} style={style}>
      {children}
    </Card>
  );
}

/** A label on the left and a control on the right. */
export function FormRow({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className={styles.row}>
      <label className={styles.label} htmlFor={htmlFor}>
        {label}
      </label>
      <div className={styles.control}>{children}</div>
    </div>
  );
}

/** Free-form content with the card's padding, e.g. a group of chips. */
export function FormBlock({ children }: { children: ReactNode }) {
  return <div className={styles.block}>{children}</div>;
}

/** Quick picks tucked under a row. */
export function FormSuggest({ children }: { children: ReactNode }) {
  return <div className={styles.suggest}>{children}</div>;
}

/** A quiet grey line inside a card. */
export function FormHint({ children }: { children: ReactNode }) {
  return <p className={styles.hint}>{children}</p>;
}

/** A single-line field that fills its row and reads right-aligned. */
export function FormInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={styles.input} {...props} />;
}

/**
 * A date-and-time field. The browser draws a bare `datetime-local` control in
 * the browser's language (an English browser shows "12/08/2026, 12:05 AM" even
 * when the app is in Chinese), so the control lies invisibly over a line of text
 * in the app's language. The label is its accessible name; a tap or click
 * opens the browser's own picker.
 */
export function DateTimeField({
  id,
  value,
  display,
  onChange,
}: {
  id: string;
  /** `YYYY-MM-DDTHH:mm`, as `datetime-local` reads and writes it. */
  value: string;
  /** The same moment written in the app's language. */
  display: string;
  onChange: (value: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const openPicker = () => {
    try {
      input.current?.showPicker();
    } catch {
      // Unsupported here, or already open: the segments can still be typed into.
    }
  };

  return (
    <span className={styles.dateField}>
      <span className={styles.dateText} aria-hidden="true">
        {display}
      </span>
      <Glyph name="calendar" size={18} className={styles.dateGlyph} />
      <input
        ref={input}
        id={id}
        className={styles.dateInput}
        type="datetime-local"
        value={value}
        required
        onClick={openPicker}
        onChange={(event) => onChange(event.target.value)}
      />
    </span>
  );
}

/** A multi-line field with a quiet length counter beneath it. */
export function FormTextarea({
  counter,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { counter?: string }) {
  return (
    <div className={styles.field}>
      <textarea className={styles.textarea} {...props} />
      {counter ? <div className={styles.counter}>{counter}</div> : null}
    </div>
  );
}
