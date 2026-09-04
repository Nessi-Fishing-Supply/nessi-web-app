/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import ConditionTrack from '../index';
import { CONDITION_TIERS } from '@/features/listings/constants/condition';
import type { ListingCondition } from '@/features/listings/types/listing';

beforeEach(() => {
  cleanup();
});

/** The rail, the dot row and the label, in the order the DS stacks them. */
function parts(container: HTMLElement) {
  const root = container.firstElementChild as HTMLElement;
  return {
    root,
    fill: root.children[0].firstElementChild as HTMLElement,
    dots: Array.from(root.children[1].children) as HTMLElement[],
    label: root.children[2] as HTMLElement,
  };
}

function reachedCount(container: HTMLElement) {
  return parts(container).dots.filter((dot) => dot.dataset.reached === 'true').length;
}

describe('ConditionTrack', () => {
  it('renders the tier label for the given condition', () => {
    const { container } = render(<ConditionTrack condition="like_new" />);
    expect(parts(container).label).toHaveTextContent('Like New');
  });

  it('renders one dot per condition tier', () => {
    const { container } = render(<ConditionTrack condition="good" />);
    expect(parts(container).dots).toHaveLength(CONDITION_TIERS.length);
  });

  // The DS scale runs worst -> best left to right, while CONDITION_TIERS is stored best -> worst.
  // Getting that backwards is the single most likely bug in this component and it would be
  // invisible in a screenshot, so every tier's rank is asserted explicitly.
  it('fills from the worst tier upward, so a better condition reaches more dots', () => {
    const expected: Array<[ListingCondition, number]> = [
      ['poor', 1],
      ['fair', 2],
      ['good', 3],
      ['like_new', 4],
      ['new_without_tags', 5],
      ['new_with_tags', 6],
    ];

    expected.forEach(([condition, rank]) => {
      const { container } = render(<ConditionTrack condition={condition} />);
      expect(reachedCount(container)).toBe(rank);
      cleanup();
    });
  });

  it('marks every dot past the reached one as unreached', () => {
    const { container } = render(<ConditionTrack condition="good" />);
    const states = parts(container).dots.map((dot) => dot.dataset.reached);
    expect(states).toEqual(['true', 'true', 'true', 'false', 'false', 'false']);
  });

  // The fill's width is driven entirely by this custom property, which the stylesheet turns into
  // the x-position of the reached dot's center. A wrong number here silently desynchronizes the
  // rail from the dot row.
  it('drives the fill from the 0-based step of the reached tier', () => {
    const { container } = render(<ConditionTrack condition="fair" />);
    expect(parts(container).fill.style.getPropertyValue('--condition-track-step')).toBe('1');
  });

  // The stylesheet places the fill at `d/2 + step * (100% - d) / gaps`, which is the dot row's own
  // geometry ONLY while `gaps` matches the real tier count. The component has to supply that
  // denominator; a stylesheet literal would silently keep using a six-tier grid if a seventh tier
  // were added to the `listing_condition` enum. Layout can't be measured in jsdom, so this pins
  // the input the layout is computed from.
  it('supplies the fill denominator from the real tier count, not a pinned literal', () => {
    const { container } = render(<ConditionTrack condition="good" />);
    expect(parts(container).fill.style.getPropertyValue('--condition-track-gaps')).toBe(
      String(CONDITION_TIERS.length - 1),
    );
  });

  // Arithmetic stand-in for the browser measurement: with the step and denominator the component
  // emits, the fill's right edge must land on the reached dot's center for every tier.
  it('lands the fill on the reached dot center at every step', () => {
    const railWidth = 320;
    const dot = 10;
    const gaps = CONDITION_TIERS.length - 1;

    CONDITION_TIERS.forEach(({ value }) => {
      const { container } = render(<ConditionTrack condition={value} />);
      const { fill, dots } = parts(container);
      const step = Number(fill.style.getPropertyValue('--condition-track-step'));
      const denominator = Number(fill.style.getPropertyValue('--condition-track-gaps'));

      const fillRight = dot / 2 + ((railWidth - dot) * step) / denominator;
      const dotCenter = dot / 2 + (step * (railWidth - dot)) / gaps;

      expect(fillRight).toBeCloseTo(dotCenter, 6);
      expect(fillRight).toBeLessThanOrEqual(railWidth);
      expect(dots).toHaveLength(CONDITION_TIERS.length);
      cleanup();
    });
  });

  it('gives the whole graphic one accessible name carrying the tier and its rank', () => {
    render(<ConditionTrack condition="good" />);
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Condition: Good, 3 of 6, where 6 is best.',
    );
  });

  it('exposes no separate accessible nodes for the rail or the dots', () => {
    render(<ConditionTrack condition="poor" />);
    expect(screen.getAllByRole('img')).toHaveLength(1);
  });

  it('renders nothing for a condition that is not on the scale', () => {
    const { container } = render(
      <ConditionTrack condition={'not_a_condition' as ListingCondition} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  // The track reverses the shared constant for display. Reversing in place would flip the
  // recommendation engine's adjacent-tier slice and the condition filter's order too.
  it('does not mutate the shared CONDITION_TIERS order', () => {
    const before = CONDITION_TIERS.map((tier) => tier.value);
    render(<ConditionTrack condition="new_with_tags" />);
    expect(CONDITION_TIERS.map((tier) => tier.value)).toEqual(before);
    expect(CONDITION_TIERS[0].value).toBe('new_with_tags');
  });

  it('forwards className to the root without leaking an "undefined" class', () => {
    const { container } = render(<ConditionTrack condition="good" className="extra" />);
    expect(parts(container).root.className).toContain('extra');

    cleanup();
    const plain = render(<ConditionTrack condition="good" />).container;
    expect(parts(plain).root.className).not.toMatch(/undefined/);
  });

  it('sets no inline color — the palette belongs to the stylesheet', () => {
    const { container } = render(<ConditionTrack condition="fair" />);
    const { root, dots } = parts(container);
    expect(root.getAttribute('style')).toBeNull();
    dots.forEach((dot) => expect(dot.getAttribute('style')).toBeNull());
  });
});
