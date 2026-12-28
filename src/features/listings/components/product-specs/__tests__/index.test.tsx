/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import ProductSpecs from '../index';
import SpecList from '../spec-list';
import type { ProductSpecsListing, SpecItem } from '../build-specs';

afterEach(cleanup);

/** A reel with everything filled in: five specs, all of them highlights. */
const rich: ProductSpecsListing = {
  brand: 'Shimano',
  model: 'Stradic FL 2500HG',
  category: 'reels',
  condition: 'like_new',
  attributes: {
    reel_type: 'Spinning',
    size: '2500',
    hand: 'Right hand',
    gear_ratio: '6.2',
    max_drag_lb: 12,
  },
  location_city: 'Duluth',
  location_state: 'MN',
  shipping_paid_by: 'buyer',
  local_pickup: true,
};

/** A rod with two specs and no brand, model or place. */
const sparse: ProductSpecsListing = {
  brand: null,
  model: null,
  category: 'rods',
  condition: 'good',
  attributes: { rod_type: 'Fly', length_ft: 9 },
  location_city: null,
  location_state: null,
  shipping_paid_by: 'seller',
  local_pickup: false,
};

/** The <dd> that follows a term, as text. */
function valueOf(term: HTMLElement): string {
  const dd = term.nextElementSibling;
  expect(dd?.tagName).toBe('DD');
  return dd?.textContent ?? '';
}

/** The description list under a heading. */
function listUnder(heading: HTMLElement): HTMLElement {
  const list = heading.nextElementSibling as HTMLElement | null;
  expect(list?.tagName).toBe('DL');
  return list!;
}

/** A list's labels paired with their values. */
function pairsIn(list: HTMLElement): Array<[string, string]> {
  return [...list.querySelectorAll('dt')].map((term) => [term.textContent ?? '', valueOf(term)]);
}

function group(name: string): HTMLElement {
  return listUnder(screen.getByRole('heading', { level: 3, name }));
}

describe('ProductSpecs', () => {
  it('is a section named by its heading, built from description lists and no table', () => {
    const { container } = render(<ProductSpecs listing={rich} />);
    const section = screen.getByRole('region', { name: 'Product Specs' });
    expect(section.tagName).toBe('SECTION');
    expect(screen.getByRole('heading', { level: 2, name: 'Product Specs' })).toBeInTheDocument();
    expect(container.querySelector('table')).toBeNull();
    // Every label is a <dt> directly followed by its <dd>, inside a <dl>.
    const terms = [...container.querySelectorAll('dt')];
    expect(terms.length).toBeGreaterThan(0);
    for (const term of terms) {
      expect(term.nextElementSibling?.tagName).toBe('DD');
      expect(term.closest('dl')).not.toBeNull();
    }
  });

  describe('at a glance', () => {
    it('shows a cell for each of the category’s highlights, in priority order, worded for people', () => {
      render(<ProductSpecs listing={rich} />);
      expect(pairsIn(group('At a Glance'))).toEqual([
        ['Type', 'Spinning'],
        ['Size', '2500'],
        ['Gear Ratio', '6.2:1'],
        ['Retrieve', 'Right Hand'],
        ['Max Drag', '12 lb'],
      ]);
    });

    it('is left out for a listing with two or fewer specs, which go in the list instead', () => {
      const { container } = render(<ProductSpecs listing={sparse} />);
      expect(screen.queryByRole('heading', { name: 'At a Glance' })).not.toBeInTheDocument();
      // One list, straight under the section heading: no sub-heading over a handful of facts.
      expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
      const lists = container.querySelectorAll('dl');
      expect(lists).toHaveLength(1);
      expect(pairsIn(lists[0] as HTMLElement)).toEqual([
        ['Category', 'Rods'],
        ['Type', 'Fly'],
        ['Length', '9 ft'],
      ]);
    });

    it('never renders a cell for a spec the listing lacks', () => {
      render(
        <ProductSpecs
          listing={{
            ...rich,
            attributes: { reel_type: 'Spinning', size: '', max_drag_lb: 12, hand: 'Switchable' },
          }}
        />,
      );
      expect(pairsIn(group('At a Glance'))).toEqual([
        ['Type', 'Spinning'],
        ['Retrieve', 'Switchable'],
        ['Max Drag', '12 lb'],
      ]);
    });
  });

  describe('the details list', () => {
    it('is one list: what it is, then where it is', () => {
      render(<ProductSpecs listing={rich} />);
      expect(pairsIn(group('Details'))).toEqual([
        ['Brand', 'Shimano'],
        ['Model', 'Stradic FL 2500HG'],
        ['Category', 'Reels'],
        ['Location', 'Duluth, MN'],
        ['Local Pickup', 'Yes'],
      ]);
      // Two headings for a screen reader to jump between, and no visible sub-headings.
      expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
        'At a Glance',
        'Details',
      ]);
    });

    it('does not repeat the specs when the cells already show every one', () => {
      render(<ProductSpecs listing={rich} />);
      // Each spec is on the page exactly once.
      expect(screen.getAllByText('Gear Ratio')).toHaveLength(1);
      expect(screen.getAllByText('Type')).toHaveLength(1);
    });

    it('leaves out what the listing does not have', () => {
      const { container } = render(<ProductSpecs listing={{ ...sparse, attributes: {} }} />);
      expect(pairsIn(container.querySelector('dl') as HTMLElement)).toEqual([['Category', 'Rods']]);
    });

    it('links the brand into search and the category to its page, and nothing else', () => {
      render(<ProductSpecs listing={{ ...rich, brand: 'St. Croix' }} />);
      const links = screen.getAllByRole('link');
      expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
        ['St. Croix', '/search?q=St.+Croix'],
        ['Reels', '/category/reels'],
      ]);
      // `q` is the parameter the search page reads, and the link round-trips to the brand.
      const query = new URL(links[0].getAttribute('href')!, 'https://nessi.test').searchParams;
      expect([...query.keys()]).toEqual(['q']);
      expect(query.get('q')).toBe('St. Croix');
    });

    it('offers no "Show All Specs" for a list this short', () => {
      const { container } = render(<ProductSpecs listing={rich} />);
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
      expect(container.querySelector('[data-fold], [hidden]')).toBeNull();
    });
  });
});

describe('SpecList: Show All Specs', () => {
  const items = (count: number): SpecItem[] =>
    Array.from({ length: count }, (_, i) => ({
      key: `spec-${i}`,
      label: `Spec ${i + 1}`,
      value: 'x',
      href: `/search?q=spec-${i}`,
    }));

  /** Each row, in reading order, as how it is folded: 'shown', 'compact' or 'hidden'. */
  function foldStates(container: HTMLElement): string[] {
    return [...container.querySelectorAll('dt')].map((term) => {
      const row = term.parentElement!;
      return row.hidden ? 'hidden' : (row.getAttribute('data-fold') ?? 'shown');
    });
  }

  it('folds an eleven-row list after six rows, in the one-column layout only', () => {
    const { container } = render(<SpecList items={items(11)} />);
    const button = screen.getByRole('button', { name: 'Show All Specs' });
    expect(button).toHaveAttribute('aria-expanded', 'false');

    // Six rows stay. The rest are marked for the stylesheet, which hides them below md; nothing
    // is hidden at every width, because two columns hold eleven rows.
    expect(foldStates(container)).toEqual([...Array(6).fill('shown'), ...Array(5).fill('compact')]);
  });

  it('expands on press, says so with aria-expanded, and folds again', () => {
    const { container } = render(<SpecList items={items(11)} />);
    const button = screen.getByRole('button', { name: 'Show All Specs' });
    // What the button controls holds the rows it unfolds.
    const controlled = document.getElementById(button.getAttribute('aria-controls')!);
    expect(controlled).not.toBeNull();
    expect(controlled!.querySelectorAll('[data-fold] dt')).toHaveLength(5);

    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(button).toHaveAccessibleName('Show Fewer Specs');
    expect(container.querySelector('[data-fold], [hidden]')).toBeNull();

    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveAccessibleName('Show All Specs');
    expect(foldStates(container).filter((fold) => fold === 'compact')).toHaveLength(5);
  });

  it('offers no button when folding would hide fewer than three rows', () => {
    const { container } = render(<SpecList items={items(8)} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(foldStates(container)).toEqual(Array(8).fill('shown'));
  });

  it('folds a list too long for two columns at every width, out of reach until expanded', () => {
    const { container } = render(<SpecList items={items(18)} />);
    const button = screen.getByRole('button', { name: 'Show All Specs' });

    // 18 rows: six stay, six more from md, and the last six are hidden outright.
    expect(foldStates(container)).toEqual([
      ...Array(6).fill('shown'),
      ...Array(6).fill('compact'),
      ...Array(6).fill('hidden'),
    ]);
    // Hidden rows are not exposed: neither their terms nor their links can be reached.
    expect(screen.getAllByRole('term')).toHaveLength(12);
    expect(screen.getAllByRole('link')).toHaveLength(12);
    expect(screen.getByText('Spec 13')).not.toBeVisible();

    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('term')).toHaveLength(18);
    expect(screen.getAllByRole('link')).toHaveLength(18);
    expect(screen.getByText('Spec 13')).toBeVisible();
  });
});
