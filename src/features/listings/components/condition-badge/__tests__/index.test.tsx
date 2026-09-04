/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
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

  it('defaults to the sm size and honors an explicit md', () => {
    const { container, rerender } = render(<ConditionBadge condition="good" />);
    const badge = () => container.querySelector('button') as HTMLElement;
    expect(badge().className).toMatch(/sm/);

    rerender(<ConditionBadge condition="good" size="md" />);
    expect(badge().className).toMatch(/md/);
  });

  // The colors are DS tokens and live in the stylesheet as one variant class per tier, so what
  // there is to assert is the wiring: every tier gets a chip, and no two tiers share one. A tier
  // that fell through the map would render an unstyled badge, which is the failure worth catching.
  it('gives every condition tier its own chip variant class', () => {
    const variants = CONDITION_TIERS.map((tier) => {
      const { container } = render(<ConditionBadge condition={tier.value} />);
      const badge = container.querySelector('button') as HTMLElement;
      const classes = badge.className.split(' ').filter(Boolean);
      cleanup();
      return classes;
    });

    // Each badge carries the base chip, its size and exactly one tier variant.
    variants.forEach((classes) => expect(classes).toHaveLength(3));

    const tierClasses = variants.map((classes) => classes[2]);
    tierClasses.forEach((cls) => expect(cls).toBeTruthy());
    expect(new Set(tierClasses).size).toBe(CONDITION_TIERS.length);
  });

  it('does not set the tier colors inline — they are tokens owned by the stylesheet', () => {
    const { container } = render(<ConditionBadge condition="fair" />);
    const badge = container.querySelector('button') as HTMLElement;
    expect(badge.getAttribute('style')).toBeNull();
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

  it('opens the tooltip on hover and closes it on leave', () => {
    render(<ConditionBadge condition="new_with_tags" />);
    const badge = screen.getByRole('button');

    fireEvent.mouseEnter(badge);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    fireEvent.mouseLeave(badge);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('renders nothing for a condition with no tier', () => {
    const { container } = render(
      <ConditionBadge condition={'not_a_condition' as (typeof CONDITION_TIERS)[number]['value']} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
