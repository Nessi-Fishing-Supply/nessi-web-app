/// <reference types="@testing-library/jest-dom" />
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import StorefrontNav from '../storefront-nav';

const SECTIONS = [
  { id: 'shop', label: 'Shop' },
  { id: 'about', label: 'About' },
  { id: 'reviews', label: 'Reviews' },
  { id: 'buying', label: 'Buying' },
];

/** Where each section's top sits in the viewport; the nav's bottom edge is at 100px. */
let tops: Record<string, number> = {};

function placeSections(next: Record<string, number>) {
  tops = next;
}

/** Scroll, and let the nav take its one measurement for the frame. */
function scroll() {
  act(() => {
    window.dispatchEvent(new Event('scroll'));
    vi.runAllTimers();
  });
}

const current = () =>
  screen
    .getAllByRole('link')
    .filter((link) => link.hasAttribute('aria-current'))
    .map((link) => link.textContent);

beforeEach(() => {
  vi.useFakeTimers();
  for (const { id } of SECTIONS) {
    const section = document.createElement('section');
    section.id = id;
    section.getBoundingClientRect = () => ({ top: tops[id] ?? 9999 }) as DOMRect;
    document.body.appendChild(section);
  }
  // The nav itself: stuck under the top bar, its bottom edge 100px down the viewport.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    return { bottom: this.tagName === 'NAV' ? 100 : 0, top: 0 } as DOMRect;
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('StorefrontNav', () => {
  it('links to each section of the page, in order, in a named landmark', () => {
    placeSections({ shop: 400, about: 2000, reviews: 3000, buying: 4000 });
    render(<StorefrontNav sections={SECTIONS} shopName="Osprey Tackle" />);

    expect(
      screen.getByRole('navigation', { name: 'Osprey Tackle: sections of this page' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '#shop',
      '#about',
      '#reviews',
      '#buying',
    ]);
  });

  it('marks nothing while the reader is still above the first section', () => {
    placeSections({ shop: 400, about: 2000, reviews: 3000, buying: 4000 });
    render(<StorefrontNav sections={SECTIONS} shopName="Osprey Tackle" />);
    expect(current()).toEqual([]);
  });

  it('marks the section being read as the page scrolls, one at a time', () => {
    placeSections({ shop: 400, about: 2000, reviews: 3000, buying: 4000 });
    render(<StorefrontNav sections={SECTIONS} shopName="Osprey Tackle" />);

    // Shop has passed under the bar; About is still below it.
    placeSections({ shop: -300, about: 1300, reviews: 2300, buying: 3300 });
    scroll();
    expect(current()).toEqual(['Shop']);
    expect(screen.getByRole('link', { name: 'Shop' })).toHaveAttribute('aria-current', 'location');

    placeSections({ shop: -1600, about: 0, reviews: 1000, buying: 2000 });
    scroll();
    expect(current()).toEqual(['About']);

    // Back up the page: the mark follows.
    placeSections({ shop: -300, about: 1300, reviews: 2300, buying: 3300 });
    scroll();
    expect(current()).toEqual(['Shop']);
  });

  it('counts a section as reached where an anchor jump leaves it, just under the bar', () => {
    placeSections({ shop: -1600, about: 0, reviews: 1000, buying: 2000 });
    render(<StorefrontNav sections={SECTIONS} shopName="Osprey Tackle" />);

    // A jump to #reviews stops its top a little below the bar's bottom edge (100px).
    placeSections({ shop: -2400, about: -800, reviews: 145, buying: 1145 });
    scroll();
    expect(current()).toEqual(['Reviews']);
  });

  it('renders nothing when there is only one section to go to', () => {
    const { container } = render(
      <StorefrontNav sections={[SECTIONS[0]]} shopName="Osprey Tackle" />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
