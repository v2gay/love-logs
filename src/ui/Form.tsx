import type { CSSProperties, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import { Card } from './Cards';
import styles from './Form.module.css';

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
