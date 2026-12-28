/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PRICE_STOPS, PRICE_TOP_INDEX } from '@/features/listings/utils/price-scale';
import PriceRangeFilter from '..';

afterEach(cleanup);

const at = (dollars: number) =>
  String(PRICE_STOPS.indexOf(dollars as (typeof PRICE_STOPS)[number]));

function setup(props: Partial<React.ComponentProps<typeof PriceRangeFilter>> = {}) {
  const onChange = vi.fn();
  const view = render(
    <PriceRangeFilter min={undefined} max={undefined} onChange={onChange} {...props} />,
  );
  const min = screen.getByRole('slider', { name: 'Minimum Price' }) as HTMLInputElement;
  const max = screen.getByRole('slider', { name: 'Maximum Price' }) as HTMLInputElement;
  return { ...view, onChange, min, max };
}

describe('PriceRangeFilter', () => {
  it('is two labeled sliders that say their value in dollars', () => {
    const { min, max } = setup({ min: 3_000, max: 40_000 });
    expect(min).toHaveAttribute('aria-valuetext', '$30');
    expect(max).toHaveAttribute('aria-valuetext', '$400');
    expect(screen.getByText('$30 – $400')).toBeInTheDocument();
  });

  it('reads as any price, with open ends, until a range is set', () => {
    const { min, max } = setup();
    expect(screen.getByText('Any Price')).toBeInTheDocument();
    expect(min).toHaveAttribute('aria-valuetext', 'No Minimum');
    expect(max).toHaveAttribute('aria-valuetext', 'No Maximum');
    expect(screen.queryByRole('button', { name: 'Reset Price Range' })).not.toBeInTheDocument();
  });

  it('writes price_min in cents when the minimum thumb is let go', () => {
    const { min, onChange } = setup();
    fireEvent.change(min, { target: { value: at(50) } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ price_min: 5_000 });
    // The text follows the thumb before the URL does.
    expect(screen.getByText('$50 – $2,500+')).toBeInTheDocument();
  });

  it('writes price_max in cents when the maximum thumb is let go', () => {
    const { max, onChange } = setup();
    fireEvent.change(max, { target: { value: at(400) } });
    expect(onChange).toHaveBeenCalledWith({ price_max: 40_000 });
  });

  it('removes a parameter when its thumb goes back to its end of the track', () => {
    const { min, max, onChange } = setup({ min: 5_000, max: 40_000 });
    fireEvent.change(max, { target: { value: String(PRICE_TOP_INDEX) } });
    expect(onChange).toHaveBeenLastCalledWith({ price_max: undefined });
    expect(Object.keys(onChange.mock.lastCall![0])).toEqual(['price_max']);

    fireEvent.change(min, { target: { value: '0' } });
    // The maximum moved a moment ago and the URL has not caught up: both go in the one write.
    expect(onChange).toHaveBeenLastCalledWith({ price_min: undefined, price_max: undefined });
  });

  it('stops the minimum one step under the maximum', () => {
    const { min, onChange } = setup({ max: 10_000 });
    fireEvent.change(min, { target: { value: at(500) } });
    expect(min.value).toBe(at(75));
    expect(onChange).toHaveBeenCalledWith({ price_min: 7_500 });
  });

  it('stops the maximum one step over the minimum', () => {
    const { max, onChange } = setup({ min: 10_000 });
    fireEvent.change(max, { target: { value: '0' } });
    expect(max.value).toBe(at(150));
    expect(onChange).toHaveBeenCalledWith({ price_max: 15_000 });
  });

  it('searches once per keyboard gesture: on key up, not on every step', () => {
    const { min, onChange } = setup();
    fireEvent.keyDown(min, { key: 'ArrowRight' });
    fireEvent.change(min, { target: { value: '1' } });
    fireEvent.change(min, { target: { value: '2' } });
    fireEvent.change(min, { target: { value: '3' } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyUp(min, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ price_min: PRICE_STOPS[3] * 100 });
  });

  it('does not send the same release twice', () => {
    const { min, onChange } = setup();
    fireEvent.change(min, { target: { value: at(50) } });
    fireEvent.blur(min);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('writes nothing when a thumb is put back where the URL has it', () => {
    const { min, onChange } = setup({ min: 5_000 });
    fireEvent.keyDown(min, { key: 'ArrowRight' });
    fireEvent.change(min, { target: { value: at(75) } });
    fireEvent.change(min, { target: { value: at(50) } });
    fireEvent.keyUp(min, { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('follows the URL when the range changes from outside', () => {
    const { min, max, rerender, onChange } = setup({ min: 5_000, max: 40_000 });
    rerender(<PriceRangeFilter min={undefined} max={undefined} onChange={onChange} />);
    expect(min.value).toBe('0');
    expect(max.value).toBe(String(PRICE_TOP_INDEX));
    expect(screen.getByText('Any Price')).toBeInTheDocument();
  });

  it('clears both parameters in one write from Reset', () => {
    const { onChange } = setup({ min: 5_000, max: 40_000 });
    fireEvent.click(screen.getByRole('button', { name: 'Reset Price Range' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ price_min: undefined, price_max: undefined });
  });

  it('states a price that is not on a stop exactly, and leaves it alone until its thumb moves', () => {
    const { max, onChange } = setup({ min: 1_234, max: 40_000 });
    expect(screen.getByText('$12.34 – $400')).toBeInTheDocument();
    fireEvent.change(max, { target: { value: at(500) } });
    expect(onChange).toHaveBeenCalledWith({ price_max: 50_000 });
  });

  it('draws one bar per price band and marks the ones inside the range', () => {
    const histogram = Array.from({ length: PRICE_STOPS.length }, (_, i) => i);
    const { container } = setup({ min: 5_000, max: 10_000, histogram });
    const bars = container.querySelectorAll('[aria-hidden="true"] > span[style]');
    expect(bars).toHaveLength(PRICE_STOPS.length);
    const inside = Array.from(bars).filter((bar) => bar.getAttribute('data-in') === 'true');
    // $50 up to $100: the $50 and $75 bands.
    expect(inside).toHaveLength(2);
  });
});
