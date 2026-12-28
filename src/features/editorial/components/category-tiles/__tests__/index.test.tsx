/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

import CategoryTiles from '../index';

afterEach(cleanup);

const ALL = [
  'rods',
  'reels',
  'lures',
  'flies',
  'tackle',
  'line',
  'apparel',
  'electronics',
  'watercraft',
  'other',
];

/** The column counts the compact row lays out with from lg and from xl. */
const columns = () => {
  const list = screen.getByRole('list');
  return {
    lg: list.style.getPropertyValue('--tiles-lg'),
    xl: list.style.getPropertyValue('--tiles'),
    rows: list.getAttribute('data-rows'),
  };
};

describe('CategoryTiles', () => {
  it('links each category to its page, in catalog order whatever order they arrive in', () => {
    render(<CategoryTiles categories={['flies', 'rods', 'reels']} />);

    expect(screen.getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual(
      [
        ['Rods', '/category/rods'],
        ['Reels', '/category/reels'],
        ['Flies', '/category/flies'],
      ],
    );
  });

  it('names each link by its category alone: the drawing is decoration', () => {
    render(<CategoryTiles categories={['reels']} />);

    const link = screen.getByRole('link', { name: 'Reels' });
    expect(link.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('puts a drawing and the name inside one link for every category', () => {
    render(<CategoryTiles categories={ALL} compact />);

    const links = screen.getAllByRole('link');
    expect(links.map((a) => a.textContent)).toEqual([
      'Rods',
      'Reels',
      'Lures',
      'Flies',
      'Tackle',
      'Line',
      'Apparel',
      'Electronics',
      'Watercraft',
      'Other',
    ]);
    for (const link of links) expect(link.querySelectorAll('svg')).toHaveLength(1);
  });

  it('downloads no photograph', () => {
    const { container } = render(<CategoryTiles categories={ALL} compact />);

    expect(container.querySelector('img')).toBeNull();
  });

  it('renders nothing when no category is given', () => {
    const { container } = render(<CategoryTiles categories={[]} />);

    expect(container).toBeEmptyDOMElement();
  });

  describe('the compact row on Browse', () => {
    // The defect this guards: ten tiles at a fixed minimum width overflowed the column and the
    // row stopped part-way through the eighth.
    it('fits all ten in view: two rows of five on a small desktop, one row of ten on a wide one', () => {
      render(<CategoryTiles categories={ALL} compact />);

      expect(columns()).toEqual({ lg: '5', xl: '10', rows: '2' });
    });

    it('splits eight into two even rows of four, never five and three', () => {
      render(<CategoryTiles categories={ALL.slice(0, 8)} compact />);

      expect(columns()).toEqual({ lg: '4', xl: '8', rows: '2' });
    });

    it('keeps seven on one row', () => {
      render(<CategoryTiles categories={ALL.slice(0, 7)} compact />);

      expect(columns()).toEqual({ lg: '7', xl: '8', rows: null });
    });

    it('does not stretch a short list across the column', () => {
      render(<CategoryTiles categories={ALL.slice(0, 3)} compact />);

      expect(columns()).toEqual({ lg: '5', xl: '8', rows: null });
    });
  });

  it('sets no column counts on the wrapping grid', () => {
    render(<CategoryTiles categories={ALL} />);

    expect(columns()).toEqual({ lg: '', xl: '', rows: null });
  });
});
