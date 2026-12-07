import type { CSSProperties } from 'react';
import { isPastel, swatchGradient, type Swatch } from '../design/names';
import { Glyph, type GlyphName } from './Glyph';
import styles from './Disc.module.css';

interface DiscProps {
  swatch: Swatch;
  /** Diameter, or the height of a rectangle, in px. */
  size: number;
  /** Width of a rectangle in px; defaults to `size`. */
  width?: number;
  shape?: 'circle' | 'square';
  /** Corner radius for squares, as a CSS length or token reference. */
  radius?: string;
  glyph?: GlyphName;
}

/** A gradient disc, square or small rectangle that stands for a kind of thing. */
export function Disc({ swatch, size, width, shape = 'circle', radius, glyph }: DiscProps) {
  const style = {
    '--size': `${size}px`,
    ...(width ? { '--width': `${width}px` } : {}),
    ...(radius ? { '--radius': radius } : {}),
    background: swatchGradient(swatch),
  } as CSSProperties;
  const className = [styles.disc, shape === 'square' ? styles.square : '', isPastel(swatch) ? styles.pastel : '']
    .filter(Boolean)
    .join(' ');
  return (
    <span className={className} style={style} aria-hidden="true">
      {glyph ? <Glyph name={glyph} size={Math.round(size * 0.55)} weight="fill" /> : null}
    </span>
  );
}
