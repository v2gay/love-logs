import type { ReactNode } from 'react';
import { Glyph, type GlyphName } from './Glyph';
import styles from './Controls.module.css';

interface BaseProps {
  icon: GlyphName;
  /** Accessible name. Glyph-only controls always need one. */
  label: string;
}

type ActionProps =
  | { onClick: () => void; href?: undefined; disabled?: boolean }
  | { href: string; onClick?: () => void; disabled?: undefined };

/**
 * A 38pt white circle (or, with `tone="iris"`, the screen's one iris circle).
 * Use it for back, search, more, lock, edit and confirm.
 */
export function ControlCircle({
  icon,
  label,
  tone = 'white',
  glyphSize = 16,
  ...action
}: BaseProps & ActionProps & { tone?: 'white' | 'iris'; glyphSize?: number }) {
  const className = `${styles.circle} ${tone === 'iris' ? styles.iris : ''}`;
  const glyph = <Glyph name={icon} size={glyphSize} weight="bold" />;
  if (action.href !== undefined) {
    return (
      <a className={className} href={action.href} aria-label={label} onClick={action.onClick}>
        {glyph}
      </a>
    );
  }
  return (
    <button type="button" className={className} aria-label={label} onClick={action.onClick} disabled={action.disabled}>
      {glyph}
    </button>
  );
}

/** A small grey circle behind a plus, minus or ellipsis: the per-section action. */
export function ChipCircle({
  icon,
  label,
  onClick,
  disabled,
  size = 'md',
}: BaseProps & { onClick: () => void; disabled?: boolean; size?: 'sm' | 'md' }) {
  return (
    <button
      type="button"
      className={`${styles.chipCircle} ${size === 'sm' ? styles.chipCircleSmall : ''}`}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
    >
      <Glyph name={icon} size={size === 'sm' ? 11 : 13} weight="bold" />
    </button>
  );
}

interface ChipProps {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}

export function Chip({ selected, onClick, children }: ChipProps) {
  return (
    <button
      type="button"
      className={`${styles.chip} ${selected ? styles.chipSelected : ''}`}
      aria-pressed={selected}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** A row of chips. `inCard` swaps the selected fill to chip grey; `scroll` lets it overflow sideways. */
export function Chips({
  children,
  inCard = false,
  scroll = false,
  label,
}: {
  children: ReactNode;
  inCard?: boolean;
  scroll?: boolean;
  label?: string;
}) {
  const className = [styles.chips, inCard ? styles.inCard : '', scroll ? `${styles.chipsScroll} no-scrollbar` : '']
    .filter(Boolean)
    .join(' ');
  return (
    <div className={className} role="group" aria-label={label}>
      {children}
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={styles.switch}
      onClick={() => onChange(!checked)}
    />
  );
}
