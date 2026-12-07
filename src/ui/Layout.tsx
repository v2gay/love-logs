import type { CSSProperties, ReactNode } from 'react';
import { Glyph } from './Glyph';
import styles from './Layout.module.css';

/** The pearl column every screen lives in. `plain` drops the room reserved for the tab bar. */
export function Screen({ children, plain = false }: { children: ReactNode; plain?: boolean }) {
  return <main className={`${styles.screen} ${plain ? styles.plain : ''}`}>{children}</main>;
}

/** Cards stacked with the standard gap; a `feed` of item cards sits 2pt wider apart. */
export function Stack({ children, feed = false }: { children: ReactNode; feed?: boolean }) {
  return <div className={`${styles.stack} ${feed ? styles.feed : ''}`}>{children}</div>;
}

/** Staggers a child's entrance: the first card rises first. */
export function rise(index: number): { className: string; style: CSSProperties } {
  return { className: 'rise', style: { '--i': index } as CSSProperties };
}

/** A row of white controls: back on the left, up to four on the right. */
export function TopBar({ leading, trailing }: { leading?: ReactNode; trailing?: ReactNode }) {
  return (
    <header className={styles.topBar}>
      <div>{leading}</div>
      <div className={styles.trailing}>{trailing}</div>
    </header>
  );
}

interface TitleProps {
  title: string;
  subtitle?: string;
}

/** Title block under a top bar: a 31pt title, optional grey subtitle. */
export function ScreenTitle({ title, subtitle }: TitleProps) {
  return (
    <div className={styles.titleBlock}>
      <h1 className={styles.title}>{title}</h1>
      {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
    </div>
  );
}

/** Title block of a root screen: grey date line, title, and one white circle trailing. */
export function RootTitle({
  eyebrow,
  title,
  subtitle,
  action,
}: TitleProps & { eyebrow?: string; action?: ReactNode }) {
  return (
    <div className={styles.rootBlock}>
      {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
      <div className={styles.titleRow}>
        <div className={styles.titleText}>
          <h1 className={styles.title}>{title}</h1>
          {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
        </div>
        {action ? <div className={styles.titleAction}>{action}</div> : null}
      </div>
    </div>
  );
}

/** A grey label on the ground above a card, with an optional trailing action. */
export function SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className={styles.sectionLabel}>
      <h2 className={styles.sectionLabelText}>{children}</h2>
      {action}
    </div>
  );
}

/** A "See all" style link for a section label. */
export function SectionLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className={styles.sectionAction} href={href}>
      {children}
    </a>
  );
}

/** A bold word that breaks a long feed, such as a month. */
export function GroupHead({ children }: { children: ReactNode }) {
  return <h2 className={styles.groupHead}>{children}</h2>;
}

/** One quiet line on the ground under the last card. */
export function StatusLine({ children }: { children: ReactNode }) {
  return (
    <p className={styles.statusLine}>
      <Glyph name="sparkle" size={11} weight="fill" className={styles.sparkle} />
      <span>{children}</span>
    </p>
  );
}
