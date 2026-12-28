/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

import CategoryRail from '../category-rail';

afterEach(cleanup);

const links = () => screen.getAllByRole('link');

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

describe('CategoryRail', () => {
  it('links each stocked category to its page, in the order given', () => {
    render(<CategoryRail categories={['flies', 'reels', 'rods']} />);

    expect(links().map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Flies', '/category/flies'],
      ['Reels', '/category/reels'],
      ['Rods', '/category/rods'],
    ]);
  });

  it('names each link by its category alone: the drawing is decoration', () => {
    render(<CategoryRail categories={['reels']} />);

    const link = screen.getByRole('link', { name: 'Reels' });
    expect(link.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('puts a drawing and the name inside one link for every category', () => {
    render(<CategoryRail categories={ALL} />);

    expect(links()).toHaveLength(ALL.length);
    for (const link of links()) {
      expect(link.querySelectorAll('svg')).toHaveLength(1);
      expect(link.textContent).not.toBe('');
    }
  });

  it('downloads no photograph', () => {
    const { container } = render(<CategoryRail categories={ALL} />);

    expect(container.querySelector('img')).toBeNull();
  });

  it('leaves out a value that is not a category', () => {
    render(<CategoryRail categories={['reels', 'not-a-category']} />);

    expect(links()).toHaveLength(1);
  });

  it('renders nothing when nothing is stocked', () => {
    const { container } = render(<CategoryRail categories={[]} />);

    expect(container).toBeEmptyDOMElement();
  });
});
