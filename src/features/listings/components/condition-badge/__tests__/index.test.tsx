/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import ConditionBadge from '../index';
import { CONDITION_TIERS } from '@/features/listings/constants/condition';

beforeEach(() => {
  cleanup();
});

describe('ConditionBadge', () => {
  it('renders the tier label for the given condition', () => {
    render(<ConditionBadge condition="like_new" />);
    expect(screen.getByRole('button', { name: 'Like New' })).toBeInTheDocument();
  });

  it('opens the tooltip on click and wires aria-describedby to it', () => {
    render(<ConditionBadge condition="poor" />);
    const badge = screen.getByRole('button');
    expect(badge).not.toHaveAttribute('aria-describedby');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    fireEvent.click(badge);

    const tooltip = screen.getByRole('tooltip');
    expect(tooltip).toBeInTheDocument();
    expect(badge.getAttribute('aria-describedby')).toBe(tooltip.getAttribute('id'));
  });

  it('closes the tooltip on a second click', () => {
    render(<ConditionBadge condition="poor" />);
    const badge = screen.getByRole('button');

    fireEvent.click(badge);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    fireEvent.click(badge);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('opens the tooltip on hover and closes it shortly after the pointer leaves', () => {
    vi.useFakeTimers();
    render(<ConditionBadge condition="new_with_tags" />);
    const badge = screen.getByRole('button');

    fireEvent.mouseEnter(badge);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    fireEvent.mouseLeave(badge);
    act(() => vi.advanceTimersByTime(300));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it('stays open while the pointer moves from the badge onto the tooltip (A-M6, 1.4.13)', () => {
    vi.useFakeTimers();
    render(<ConditionBadge condition="good" />);
    const badge = screen.getByRole('button');

    fireEvent.mouseEnter(badge);
    fireEvent.mouseLeave(badge);
    fireEvent.mouseEnter(screen.getByRole('tooltip'));
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('closes on Escape and keeps focus on the badge (A-M6)', () => {
    render(<ConditionBadge condition="fair" />);
    const badge = screen.getByRole('button');
    badge.focus();
    fireEvent.click(badge);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    fireEvent.keyDown(badge, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    expect(badge).toHaveFocus();
  });

  it('renders nothing for a condition with no tier', () => {
    const { container } = render(
      <ConditionBadge condition={'not_a_condition' as (typeof CONDITION_TIERS)[number]['value']} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
