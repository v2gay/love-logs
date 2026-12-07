import type { CSSProperties } from 'react';
import type { Swatch } from '../design/names';
import type { CalendarCell } from '../domain/stats';
import { RATINGS, type Rating } from '../domain/types';
import { Disc } from './Disc';
import { Glyph } from './Glyph';
import styles from './Charts.module.css';

const SPECTRUM_STOPS = 7;

/**
 * A flat colour for slot `index` of `count`, taken along the chart spectrum
 * (tokens `--chart-1` … `--chart-7`). Up to seven slots each take one stop as
 * is, which keeps the pastels clean; more slots blend between neighbouring stops
 * in OKLCH (so pink to blue passes through lilac, not grey). No colour value
 * lives in code.
 */
export function spectrumColor(index: number, count: number): string {
  if (count <= SPECTRUM_STOPS) return `var(--chart-${index + 1})`;
  const position = (index / (count - 1)) * (SPECTRUM_STOPS - 1);
  const segment = Math.min(Math.floor(position), SPECTRUM_STOPS - 2);
  const mix = Math.round((position - segment) * 100);
  return `color-mix(in oklch, var(--chart-${segment + 2}) ${mix}%, var(--chart-${segment + 1}))`;
}

export interface ChartBar {
  value: number;
  /** Shown under the bar (few slots) or on the axis (many slots). */
  label?: string;
  current?: boolean;
}

interface CapsuleChartProps {
  bars: ChartBar[];
  /** `tall` is for charts with many slots. */
  size?: 'small' | 'tall';
  ariaLabel: string;
}

/**
 * Pastel capsule bars with faint labels and no gridlines. With 7 slots or fewer
 * every bar is labelled and centred; with more, bars thin out and only a few
 * axis labels are shown, left-aligned to their slot.
 */
export function CapsuleChart({ bars, size = 'small', ariaLabel }: CapsuleChartProps) {
  const dense = bars.length > 12;
  const max = Math.max(1, ...bars.map((bar) => bar.value));
  const className = [styles.chart, size === 'tall' ? styles.chartTall : '', dense ? styles.chartDense : '']
    .filter(Boolean)
    .join(' ');
  return (
    <div className={className} style={{ '--n': bars.length } as CSSProperties} role="img" aria-label={ariaLabel}>
      <div className={styles.plot}>
        {bars.map((bar, index) => (
          <div className={styles.slot} key={index}>
            <span
              className={`${styles.bar} ${bar.value === 0 ? styles.barZero : ''} anim-grow`}
              style={{ '--v': bar.value / max, '--c': spectrumColor(index, bars.length), '--i': index } as CSSProperties}
            />
          </div>
        ))}
      </div>
      <div className={styles.labels} aria-hidden="true">
        {bars.map((bar, index) =>
          bar.label ? (
            <span
              key={index}
              className={[styles.label, bar.current ? styles.labelCurrent : '', dense ? styles.labelAxis : '']
                .filter(Boolean)
                .join(' ')}
              style={dense ? { gridColumn: index + 1 } : undefined}
            >
              {bar.label}
            </span>
          ) : (
            <span key={index} />
          ),
        )}
      </div>
    </div>
  );
}

interface DiscCalendarProps {
  cells: CalendarCell[];
  /** Seven narrow weekday names in column order. */
  weekdays: string[];
  swatchFor: (cell: CalendarCell) => Swatch;
  ariaLabel: string;
}

/**
 * A month as a grid: a recorded day is a gradient disc coloured by its kind, a
 * missed day a small dot, a day yet to come an empty outline, and today wears an iris ring.
 */
export function DiscCalendar({ cells, weekdays, swatchFor, ariaLabel }: DiscCalendarProps) {
  return (
    <div className={styles.calendar} role="img" aria-label={ariaLabel}>
      {weekdays.map((letter, index) => (
        <span className={styles.weekday} key={index} aria-hidden="true">
          {letter}
        </span>
      ))}
      {cells.map((cell, index) => (
        <div className={styles.cell} key={index} aria-hidden="true">
          {cell.state === 'blank' ? null : (
            <span className={`${styles.mark} ${cell.isToday ? styles.markToday : ''}`}>
              {cell.state === 'recorded' ? (
                <Disc swatch={swatchFor(cell)} size={20} />
              ) : cell.state === 'missed' ? (
                <span className={styles.dot} />
              ) : (
                <span className={styles.outline} />
              )}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

/** A 6pt capsule line on a white card; the fill is pale iris. */
export function ProgressLine({ value, label }: { value: number; label: string }) {
  const percent = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className={styles.progress} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
      <div className={styles.progressFill} style={{ width: `${percent}%` }} />
    </div>
  );
}

/** Five small hearts showing a rating; the filled ones are rose, the rest an outline. */
export function Hearts({ value }: { value: number }) {
  return (
    <span className={styles.heartsStatic} aria-hidden="true">
      {RATINGS.map((rating) => (
        <span key={rating} className={rating <= value ? styles.heartOn : styles.heartOff}>
          <Glyph name="heart" size={14} weight={rating <= value ? 'fill' : 'bold'} />
        </span>
      ))}
    </span>
  );
}

/** Five hearts to pick a rating. Tapping the current value again clears it. */
export function RatingPicker({
  value,
  onChange,
  label,
  optionLabel,
}: {
  value: Rating | null;
  onChange: (next: Rating | null) => void;
  label: string;
  optionLabel: (rating: Rating) => string;
}) {
  return (
    <div className={styles.hearts} role="radiogroup" aria-label={label}>
      {RATINGS.map((rating) => {
        const on = value !== null && rating <= value;
        return (
          <button
            key={rating}
            type="button"
            role="radio"
            aria-checked={value === rating}
            aria-label={optionLabel(rating)}
            className={`${styles.heart} ${on ? styles.heartOn : ''}`}
            onClick={() => onChange(value === rating ? null : rating)}
          >
            <Glyph name="heart" size={24} weight={on ? 'fill' : 'bold'} />
          </button>
        );
      })}
    </div>
  );
}
