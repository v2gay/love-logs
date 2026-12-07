import type { CSSProperties, ReactNode } from 'react';
import { hueColor, type Hue, type Swatch } from '../design/names';
import { Disc } from './Disc';
import { Glyph, type GlyphName } from './Glyph';
import styles from './Cards.module.css';

/** A small stat tile's thumbnail, in px (the disc needs a number to size its glyph). */
const TILE_THUMB = 46;

interface Styleable {
  className?: string;
  style?: CSSProperties;
}

function join(...names: Array<string | false | undefined>): string {
  return names.filter(Boolean).join(' ');
}

/** The default container: white, 20pt continuous corners, no border, a wide violet shadow. */
export function Card({
  children,
  padded = true,
  as: Tag = 'section',
  className,
  style,
  ...aria
}: Styleable & { children: ReactNode; padded?: boolean; as?: 'section' | 'div' | 'article'; 'aria-label'?: string }) {
  return (
    <Tag className={join(styles.card, padded && styles.padded, className)} style={style} {...aria}>
      {children}
    </Tag>
  );
}

/** A card with a title, one grey note, and one visual. One chart per card. */
export function StatCard({
  title,
  note,
  aside,
  children,
  className,
  style,
}: Styleable & { title: string; note?: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <Card className={className} style={style}>
      <div className={styles.statHeader}>
        <h3 className={styles.statTitle}>{title}</h3>
        <div className={styles.statAside}>
          {note ? <span className={styles.statNote}>{note}</span> : null}
          {aside}
        </div>
      </div>
      {children}
    </Card>
  );
}

/** A call-out ("most", "average"): a gradient thumbnail with a glyph, and three lines. */
export function SmallTile({
  swatch,
  glyph,
  caption,
  name,
  value,
}: {
  swatch: Swatch;
  glyph: GlyphName;
  caption: string;
  name: string;
  value: string;
}) {
  return (
    <div className={styles.tile}>
      <Disc swatch={swatch} size={TILE_THUMB} shape="square" radius="var(--r-thumb)" glyph={glyph} />
      <div className={styles.tileText}>
        <span className={styles.tileCaption}>{caption}</span>
        <span className={styles.tileName}>{name}</span>
        <span className={styles.tileValue}>{value}</span>
      </div>
    </div>
  );
}

export function TileRow({ children }: { children: ReactNode }) {
  return <div className={styles.tiles}>{children}</div>;
}

export function QuickRow({ children, count }: { children: ReactNode; count: number }) {
  return (
    <div className={styles.quickRow} style={{ '--count': count } as CSSProperties}>
      {children}
    </div>
  );
}

export function QuickTile({ glyph, hue, label, href }: { glyph: GlyphName; hue: Hue; label: string; href: string }) {
  return (
    <a className={styles.quick} href={href}>
      <span style={{ color: hueColor(hue), display: 'grid' }}>
        <Glyph name={glyph} size={22} weight="fill" />
      </span>
      <span>{label}</span>
    </a>
  );
}

/** One dated thing the person made: title, body, then a hairline and a foot row. */
export function ItemCard({
  href,
  title,
  body,
  bodyMuted = false,
  thumb,
  time,
  onMore,
  moreLabel,
  className,
  style,
}: Styleable & {
  href: string;
  title: string;
  body?: string;
  bodyMuted?: boolean;
  thumb?: ReactNode;
  time: string;
  onMore: () => void;
  moreLabel: string;
}) {
  return (
    <article className={join(styles.item, className)} style={style}>
      <a className={styles.itemMain} href={href}>
        <h3 className={styles.itemTitle}>{title}</h3>
        {body || thumb ? (
          <div className={styles.itemBody}>
            {thumb ? <div className={styles.itemThumb}>{thumb}</div> : null}
            {body ? <p className={join(styles.itemText, bodyMuted && styles.itemMuted)}>{body}</p> : null}
          </div>
        ) : null}
      </a>
      <div className={styles.itemFoot}>
        <Glyph name="sparkle" size={11} weight="fill" className={styles.itemSparkle} />
        <span className={styles.itemTime}>{time}</span>
        <button type="button" className={styles.itemMore} aria-label={moreLabel} onClick={onMore}>
          <Glyph name="more" size={14} weight="bold" />
        </button>
      </div>
    </article>
  );
}

/**
 * A suggestion the app itself offers: a prompt, a tip, an insight. Use it at most
 * once per screen.
 *
 * The blooms must layer beneath neighbouring cards, so they sit outside the card and
 * the wrapper creates no stacking context of its own. That is why the entrance
 * animation (which would create one) is applied to the inner card only.
 */
export function HaloCard({
  children,
  caption,
  index = 0,
}: {
  children: ReactNode;
  caption?: string;
  /** Position in the screen's entrance stagger. */
  index?: number;
}) {
  return (
    <div className={styles.halo}>
      <span className={join(styles.bloom, styles.bloomPink, 'anim-fade')} aria-hidden="true" />
      <span className={join(styles.bloom, styles.bloomLilac, 'anim-fade')} aria-hidden="true" />
      <span className={join(styles.bloom, styles.bloomIce, 'anim-fade')} aria-hidden="true" />
      <div className={join(styles.suggestion, 'rise')} style={{ '--i': index } as CSSProperties}>
        <p className={styles.suggestionText}>{children}</p>
        {caption ? (
          <p className={styles.suggestionCaption}>
            <Glyph name="sparkle" size={11} weight="fill" className={styles.suggestionSparkle} />
            <span>{caption}</span>
          </p>
        ) : null}
      </div>
    </div>
  );
}
