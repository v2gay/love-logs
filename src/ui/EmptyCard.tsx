import type { CSSProperties, ReactNode } from 'react';
import { Card } from './Cards';
import { Glyph, type GlyphName } from './Glyph';
import styles from './EmptyCard.module.css';

/** A quiet card for "nothing here": an optional faint glyph, one line, an optional action. */
export function EmptyCard({
  glyph,
  children,
  action,
  className,
  style,
}: {
  glyph?: GlyphName;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <Card padded={false} className={[styles.empty, className].filter(Boolean).join(' ')} style={style}>
      {glyph ? (
        <span className={styles.mark}>
          <Glyph name={glyph} size={28} />
        </span>
      ) : null}
      <p>{children}</p>
      {action}
    </Card>
  );
}
