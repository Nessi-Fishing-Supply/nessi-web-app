/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import HoldNotice from '../index';

beforeEach(() => {
  cleanup();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-02T12:00:00Z'));
});

afterEach(() => vi.useRealTimers());

const inMinutes = (m: number) => new Date(Date.now() + m * 60_000).toISOString();
const warning = () => screen.getByTestId('hold-warning');

describe('HoldNotice — warnings a screen reader hears (A-M8)', () => {
  it('says nothing while there is plenty of time', () => {
    render(<HoldNotice expiresAt={inMinutes(9)} onExpired={vi.fn()} step="review" />);
    expect(warning()).toHaveAttribute('aria-live', 'polite');
    expect(warning()).toBeEmptyDOMElement();
  });

  it('announces once at two minutes, saying how to keep the items', () => {
    render(<HoldNotice expiresAt={inMinutes(3)} onExpired={vi.fn()} step="review" />);
    act(() => vi.advanceTimersByTime(61_000));
    expect(warning()).toHaveTextContent('held for 2 more minutes');
    expect(warning()).toHaveTextContent('Continue to payment');
    const text = warning().textContent;
    act(() => vi.advanceTimersByTime(10_000));
    expect(warning().textContent).toBe(text);
  });

  it('announces again at thirty seconds', () => {
    render(<HoldNotice expiresAt={inMinutes(1)} onExpired={vi.fn()} step="pay" />);
    act(() => vi.advanceTimersByTime(31_000));
    expect(warning()).toHaveTextContent('30 more seconds');
    expect(warning()).toHaveTextContent('Pay now');
  });
});
