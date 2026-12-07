import type { CSSProperties, ReactNode } from 'react';
import { Glyph, type GlyphName } from './Glyph';
import styles from './WashCard.module.css';

export interface SideStat {
  glyph: GlyphName;
  figure: string;
  label: string;
}

export type StripState = 'recorded' | 'today' | 'today-recorded' | 'empty';

export interface StripDay {
  letter: string;
  state: StripState;
}

interface WashCardProps {
  /** White label, top-left. May carry one qualifier: "Budget · ¥4,000". */
  label: string;
  /** The one number that sums up the screen (58pt). */
  figure: string;
  /** Two short lines beside the figure. */
  unit?: [string, string?];
  /** Up to two supporting figures on the right; one when there is a strip, which keeps the card near 160pt. */
  sides?: SideStat[];
  /** Seven recent days under the figure. */
  strip?: StripDay[];
  /** A 6pt progress line under the figure, 0–1. */
  progress?: number;
  className?: string;
  style?: CSSProperties;
  'aria-label'?: string;
}

/**
 * The summary wash: a periwinkle-to-mauve card carrying one oversized white
 * number. The only coloured surface on a screen; use it at most once.
 */
export function WashCard({
  label,
  figure,
  unit,
  sides,
  strip,
  progress,
  className,
  style,
  ...aria
}: WashCardProps) {
  return (
    <section
      className={[styles.wash, strip ? styles.withStrip : '', className].filter(Boolean).join(' ')}
      style={style}
      {...aria}
    >
      <h2 className={styles.label}>{label}</h2>

      <div className={styles.main}>
        <div className={styles.figureRow}>
          <span className={styles.figure}>{figure}</span>
          {unit ? (
            <span className={styles.unit}>
              <span>{unit[0]}</span>
              {unit[1] ? <span className={styles.unitSoft}>{unit[1]}</span> : null}
            </span>
          ) : null}
        </div>
        {sides && sides.length > 0 ? (
          <div className={styles.sides}>
            {sides.map((side) => (
              <div className={styles.side} key={side.label}>
                <span className={styles.sideFigure}>
                  <Glyph name={side.glyph} size={14} weight="fill" />
                  {side.figure}
                </span>
                <span className={styles.sideLabel}>{side.label}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {strip ? <Strip days={strip} /> : null}
      {progress !== undefined ? <ProgressOnWash value={progress} /> : null}
    </section>
  );
}

const STATE_CLASS: Record<StripState, string> = {
  recorded: styles.discDone as string,
  'today-recorded': styles.discToday as string,
  today: styles.discPending as string,
  empty: '',
};

function Strip({ days }: { days: StripDay[] }): ReactNode {
  return (
    <div className={styles.strip}>
      {days.map((day, index) => {
        const isCurrent = day.state === 'today' || day.state === 'today-recorded';
        const checked = day.state === 'recorded' || day.state === 'today-recorded';
        return (
          <div className={`${styles.day} ${isCurrent ? styles.dayCurrent : ''}`} key={index}>
            <span className={`${styles.disc} ${STATE_CLASS[day.state]}`}>
              {checked ? <Glyph name="check" size={13} weight="bold" /> : null}
            </span>
            <span>{day.letter}</span>
          </div>
        );
      })}
    </div>
  );
}

function ProgressOnWash({ value }: { value: number }) {
  const percent = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className={styles.progress} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
      <div className={styles.progressFill} style={{ width: `${percent}%` }} />
    </div>
  );
}
