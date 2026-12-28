import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';

import CategoryArt from '../index';
import { LISTING_CATEGORIES } from '@/features/listings/constants/category';

afterEach(cleanup);

/** What a drawing is made of, without its container: enough to tell two drawings apart. */
const drawn = (category: string) => {
  const { container } = render(<CategoryArt category={category} />);
  const markup = container.innerHTML;
  cleanup();
  return markup;
};

describe('CategoryArt', () => {
  it('has a drawing of its own for every listing category', () => {
    const drawings = LISTING_CATEGORIES.map(({ value }) => drawn(value));

    expect(new Set(drawings).size).toBe(LISTING_CATEGORIES.length);
    for (const drawing of drawings) expect(drawing).toContain('<svg');
  });

  it.each(LISTING_CATEGORIES.map(({ value }) => value))(
    'hides the %s drawing from assistive technology and from the tab order',
    (category) => {
      const { container } = render(<CategoryArt category={category} />);
      const drawings = container.querySelectorAll('svg');

      expect(drawings).toHaveLength(1);
      expect(drawings[0].getAttribute('aria-hidden')).toBe('true');
      expect(drawings[0].getAttribute('focusable')).toBe('false');
      // Nothing in a decoration may carry a name of its own.
      expect(container.querySelector('title, desc, [aria-label], [role]')).toBeNull();
    },
  );

  it('draws every category on the same plate, so a row of tiles lines up', () => {
    const plates = LISTING_CATEGORIES.map(({ value }) => {
      const { container } = render(<CategoryArt category={value} />);
      const viewBox = container.querySelector('svg')?.getAttribute('viewBox');
      cleanup();
      return viewBox;
    });

    expect(new Set(plates).size).toBe(1);
  });

  it('gives a category it has no drawing for the catch-all drawing, never an empty tile', () => {
    expect(drawn('a-category-added-later')).toBe(drawn('other'));
  });

  it('asks for no image: the drawing is inline', () => {
    const { container } = render(<CategoryArt category="reels" />);

    expect(container.querySelector('img, image, use')).toBeNull();
  });
});
