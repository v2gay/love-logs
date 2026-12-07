import type { CSSProperties, ReactNode } from 'react';
import { hueColor, type Hue } from '../design/names';
import { Glyph, type GlyphName } from './Glyph';
import styles from './Lists.module.css';

function join(...names: Array<string | false | undefined>): string {
  return names.filter(Boolean).join(' ');
}

/** One white card holding all its rows. About six rows per card. */
export function ListCard({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <ul className={join(styles.list, className)} style={style}>
      {children}
    </ul>
  );
}

type Interaction = { onClick: () => void; href?: undefined } | { href: string; onClick?: undefined } | { onClick?: undefined; href?: undefined };

/** The row's tappable surface. Static rows render a plain div. */
function Inner({
  children,
  label,
  className = '',
  ...action
}: Interaction & { children: ReactNode; label?: string; className?: string }) {
  const classes = join(styles.inner, className);
  if (action.href !== undefined) {
    return (
      <a className={classes} href={action.href} aria-label={label}>
        {children}
      </a>
    );
  }
  if (action.onClick) {
    return (
      <button type="button" className={classes} onClick={action.onClick} aria-label={label}>
        {children}
      </button>
    );
  }
  return <div className={classes}>{children}</div>;
}

const Chevron = () => (
  <span className={styles.chevron}>
    <Glyph name="chevron" size={12} weight="bold" />
  </span>
);

/** A row with a filled glyph in its own content hue, a label, and a trailing value or chevron. */
export function ListRow({
  glyph,
  hue = 'neutral',
  label,
  value,
  chevron = false,
  destructive = false,
  trailing,
  ...action
}: Interaction & {
  glyph: GlyphName;
  hue?: Hue;
  label: string;
  value?: string;
  chevron?: boolean;
  destructive?: boolean;
  /** Replaces the value and chevron, e.g. with a switch. */
  trailing?: ReactNode;
}) {
  return (
    <li className={join(styles.row, destructive && styles.destructive)}>
      <Inner {...action}>
        <span className={styles.slot} style={{ color: hueColor(destructive ? 'rose' : hue) }}>
          <Glyph name={glyph} size={19} weight="fill" />
        </span>
        <span className={styles.label}>{label}</span>
        {trailing ?? (
          <>
            {value !== undefined ? <span className={styles.value}>{value}</span> : null}
            {chevron ? <Chevron /> : null}
          </>
        )}
      </Inner>
    </li>
  );
}

/** A label on the left and a grey value on the right; a swatch disc may precede the value. */
export function FactRow({ label, value, lead }: { label: string; value: string; lead?: ReactNode }) {
  return (
    <li className={join(styles.row, styles.fact)}>
      <Inner>
        <span className={styles.label}>{label}</span>
        <span className={styles.factValue}>
          {lead}
          <span className={styles.factValueText}>{value}</span>
        </span>
      </Inner>
    </li>
  );
}

/** A record: a leading square, a title over grey meta, and a trailing value with an optional line under it. */
export function TwoLineRow({
  lead,
  title,
  meta,
  value,
  sub,
  ...action
}: Interaction & {
  lead: ReactNode;
  title: string;
  meta?: string;
  value?: string;
  sub?: ReactNode;
}) {
  return (
    <li className={join(styles.row, styles.twoLine)}>
      <Inner {...action}>
        {lead}
        <span className={styles.twoText}>
          <span className={styles.rowTitle}>{title}</span>
          {meta ? <span className={styles.rowMeta}>{meta}</span> : null}
        </span>
        {value || sub ? (
          <span className={styles.trailing}>
            {value ? <span className={styles.trailingValue}>{value}</span> : null}
            {sub ? <span className={styles.trailingSub}>{sub}</span> : null}
          </span>
        ) : null}
      </Inner>
    </li>
  );
}
