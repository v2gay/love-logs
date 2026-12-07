import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { CalendarCell } from '../domain/stats';
import { CapsuleChart, DiscCalendar, ProgressLine, RatingPicker, spectrumColor } from './Charts';

describe('spectrumColor', () => {
  it('gives up to seven slots a stop each, so the pastels stay clean', () => {
    expect([0, 1, 2, 3, 4, 5].map((index) => spectrumColor(index, 6))).toEqual([
      'var(--chart-1)',
      'var(--chart-2)',
      'var(--chart-3)',
      'var(--chart-4)',
      'var(--chart-5)',
      'var(--chart-6)',
    ]);
    expect(spectrumColor(6, 7)).toBe('var(--chart-7)');
  });

  it('blends along the spectrum when there are more slots, from the first stop to the last', () => {
    expect(spectrumColor(0, 24)).toBe('color-mix(in oklch, var(--chart-2) 0%, var(--chart-1))');
    expect(spectrumColor(23, 24)).toBe('color-mix(in oklch, var(--chart-7) 100%, var(--chart-6))');
  });

  it('never reaches for a stop that does not exist', () => {
    for (const count of [8, 12, 24, 31]) {
      for (let index = 0; index < count; index += 1) {
        const stops = [...spectrumColor(index, count).matchAll(/--chart-(\d+)/g)].map((match) => Number(match[1]));
        expect(Math.min(...stops)).toBeGreaterThanOrEqual(1);
        expect(Math.max(...stops)).toBeLessThanOrEqual(7);
      }
    }
  });
});

describe('CapsuleChart', () => {
  const bars = [{ value: 2, label: 'Jul' }, { value: 4, label: 'Aug' }, { value: 0, label: 'Sep', current: true }];

  it('describes itself once, and hides the per-bar labels from assistive tech', () => {
    render(<CapsuleChart bars={bars} ariaLabel="Entries per month" />);
    expect(screen.getByRole('img', { name: 'Entries per month' })).toBeInTheDocument();
    expect(screen.getByText('Jul').parentElement).toHaveAttribute('aria-hidden', 'true');
  });

  it('scales bars to the tallest and draws zero as a stub', () => {
    const { container } = render(<CapsuleChart bars={bars} ariaLabel="Entries" />);
    const drawn = [...container.querySelectorAll<HTMLElement>('.bar')];
    expect(drawn.map((bar) => bar.style.getPropertyValue('--v'))).toEqual(['0.5', '1', '0']);
    expect(drawn[2]).toHaveClass('barZero');
    expect(drawn[0]?.style.getPropertyValue('--c')).toBe('var(--chart-1)');
  });

  it('keeps an empty chart flat rather than dividing by zero', () => {
    const { container } = render(<CapsuleChart bars={[{ value: 0 }, { value: 0 }]} ariaLabel="Entries" />);
    expect([...container.querySelectorAll<HTMLElement>('.bar')].map((bar) => bar.style.getPropertyValue('--v'))).toEqual(['0', '0']);
  });

  it('marks the current label', () => {
    render(<CapsuleChart bars={bars} ariaLabel="Entries" />);
    expect(screen.getByText('Sep')).toHaveClass('labelCurrent');
    expect(screen.getByText('Jul')).not.toHaveClass('labelCurrent');
  });
});

describe('ProgressLine', () => {
  it.each([
    [0.5, 50],
    [0, 0],
    [1, 100],
    [-1, 0],
    [4, 100],
  ])('shows %s as %s%', (value, percent) => {
    render(<ProgressLine value={value} label="Protection" />);
    expect(screen.getByRole('progressbar', { name: 'Protection' })).toHaveAttribute('aria-valuenow', String(percent));
  });
});

describe('RatingPicker', () => {
  const label = (rating: number) => `${rating} of 5`;

  it('offers five hearts as a radio group', () => {
    render(<RatingPicker value={3} onChange={() => undefined} label="Rating" optionLabel={label} />);
    expect(screen.getByRole('radiogroup', { name: 'Rating' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.getByRole('radio', { name: '3 of 5' })).toBeChecked();
    expect(screen.getByRole('radio', { name: '2 of 5' })).not.toBeChecked();
  });

  it('picks a rating, and clears it when the current one is tapped again', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<RatingPicker value={null} onChange={onChange} label="Rating" optionLabel={label} />);
    await user.click(screen.getByRole('radio', { name: '4 of 5' }));
    expect(onChange).toHaveBeenLastCalledWith(4);

    rerender(<RatingPicker value={4} onChange={onChange} label="Rating" optionLabel={label} />);
    await user.click(screen.getByRole('radio', { name: '4 of 5' }));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});

describe('DiscCalendar', () => {
  const cell = (day: number, state: CalendarCell['state'], extra: Partial<CalendarCell> = {}): CalendarCell => ({
    state,
    day,
    key: `2026-12-${day}`,
    isToday: false,
    count: state === 'recorded' ? 1 : 0,
    mood: null,
    ...extra,
  });

  it('draws a disc for a recorded day, a dot for a missed one, an outline ahead, and a ring on today', () => {
    const cells = [
      cell(0, 'blank'),
      cell(1, 'recorded', { mood: 'cozy' }),
      cell(2, 'missed'),
      cell(3, 'pending', { isToday: true }),
      cell(4, 'future'),
    ];
    const { container } = render(
      <DiscCalendar cells={cells} weekdays={['S', 'M', 'T', 'W', 'T', 'F', 'S']} swatchFor={() => 'night'} ariaLabel="Calendar for December 2026" />,
    );
    expect(screen.getByRole('img', { name: 'Calendar for December 2026' })).toBeInTheDocument();
    expect(container.querySelectorAll('.disc')).toHaveLength(1);
    expect(container.querySelectorAll('.dot')).toHaveLength(1);
    expect(container.querySelectorAll('.outline')).toHaveLength(2);
    expect(container.querySelectorAll('.markToday')).toHaveLength(1);
    expect(container.querySelectorAll('.cell')).toHaveLength(5);
  });
});
