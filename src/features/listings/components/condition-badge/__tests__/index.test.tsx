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

  it('drives its colors from the tier data via the inline custom properties', () => {
    const tier = CONDITION_TIERS.find((t) => t.value === 'fair')!;
    const { container } = render(<ConditionBadge condition="fair" />);
    const badge = container.querySelector('button') as HTMLElement;
    expect(badge.style.getPropertyValue('--condition-badge-bg')).toBe(tier.color);
    expect(badge.style.getPropertyValue('--condition-badge-text')).toBe(tier.textColor);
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
