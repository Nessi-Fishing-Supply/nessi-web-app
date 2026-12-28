/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup, within } from '@testing-library/react';
import ShopHighlight from '../index';

const items = [
  { href: '/listing/1', title: 'Sage fly rod', price: 4999, image: '/item1.webp' },
  { href: '/listing/2', title: 'Hardy reel', price: 8999, image: '/item2.webp' },
  { href: '/listing/3', title: 'Streamer box', price: 1900, image: '/item3.webp' },
  { href: '/listing/4', title: 'Wading boots', price: 12000, image: '/item4.webp' },
  { href: '/listing/5', title: 'Landing net', price: 6000, image: '/item5.webp' },
  { href: '/listing/6', title: 'Fly line', price: 7500, image: '/item6.webp' },
];

const baseProps = {
  headingId: 'featured',
  shopName: 'Reel Masters',
  shopUrl: '/shop/reel-masters',
  bannerImage: '/banner.webp',
  location: 'Portland, OR',
  ownerName: 'Ana Ruiz',
  quote: 'Fishing is life.',
  items,
  rating: 4.8,
  reviewCount: 12,
  listingCount: 38,
  salesCount: 312,
  sinceYear: 2024,
};

/** The text of a `<dd>` found by its `<dt>` label. */
function stat(label: string) {
  return screen.getByText(label).closest('div')?.querySelector('dd')?.textContent;
}

beforeEach(() => {
  cleanup();
});

describe('ShopHighlight', () => {
  it('is headed "Featured Shop" and the shop’s name, under the id it is given', () => {
    render(<ShopHighlight {...baseProps} />);
    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading).toHaveTextContent('Featured Shop: Reel Masters');
    expect(heading).toHaveAttribute('id', 'featured');
  });

  it('says who runs the shop and where it ships from', () => {
    render(<ShopHighlight {...baseProps} />);
    expect(
      screen.getByText('An independent shop on Nessi, run by Ana Ruiz. Ships from Portland, OR.'),
    ).toBeInTheDocument();
  });

  it('leaves out an owner or a location it was not given, with no placeholder', () => {
    render(<ShopHighlight {...baseProps} ownerName={undefined} location={undefined} />);
    expect(screen.getByText('An independent shop on Nessi.')).toBeInTheDocument();
    expect(screen.queryByText(/ships from/i)).not.toBeInTheDocument();
  });

  it('has one button, "Visit the Shop", that goes to the shop', () => {
    render(<ShopHighlight {...baseProps} />);
    expect(screen.getByRole('link', { name: 'Visit the Shop' })).toHaveAttribute(
      'href',
      '/shop/reel-masters',
    );
  });

  it('shows the rating with its review count, stock, sales and the year it joined', () => {
    render(<ShopHighlight {...baseProps} />);
    expect(stat('12 Reviews')).toBe('4.8 out of 5');
    expect(stat('For Sale')).toBe('38');
    expect(stat('Sales')).toBe('312');
    expect(stat('Joined')).toBe('2024');
  });

  it('shows no rating for a shop nobody has reviewed, and no zero counts', () => {
    render(
      <ShopHighlight {...baseProps} rating={0} reviewCount={0} salesCount={0} listingCount={1} />,
    );
    expect(screen.queryByText(/out of 5/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Reviews?$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Sales?$/)).not.toBeInTheDocument();
    expect(stat('For Sale')).toBe('1');
  });

  it('shows up to five listings as tiles, each a link to the listing with its title and price', () => {
    render(<ShopHighlight {...baseProps} />);
    const tiles = within(screen.getByRole('list')).queryAllByRole('link');
    expect(tiles.map((tile) => tile.getAttribute('href'))).toEqual([
      '/listing/1',
      '/listing/2',
      '/listing/3',
      '/listing/4',
      '/listing/5',
    ]);
    expect(tiles[0]).toHaveTextContent('$49.99');
    expect(tiles[0]).toHaveTextContent('Sage fly rod');
    expect(screen.getByRole('heading', { level: 3, name: 'For Sale in This Shop' })).toBeVisible();
  });

  it('leads with the first listing when the shop has no banner, and the tiles start at the second', () => {
    render(<ShopHighlight {...baseProps} bannerImage={undefined} />);
    expect(screen.getByRole('link', { name: 'Sage fly rod, $49.99' })).toHaveAttribute(
      'href',
      '/listing/1',
    );
    const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual([
      '/listing/1',
      '/listing/2',
      '/listing/3',
      '/listing/4',
      '/listing/5',
      '/listing/6',
      '/shop/reel-masters',
    ]);
  });

  it('still renders with nothing but a name and a link', () => {
    render(<ShopHighlight shopName="Reel Masters" shopUrl="/shop/reel-masters" />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Reel Masters');
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
  });

  // The initials fallback is the shared Avatar, whose own suite holds every gradient to 4.5:1.
  it('keeps the initials fallback out of the accessibility tree', () => {
    render(<ShopHighlight {...baseProps} />);
    expect(screen.queryByRole('img', { name: 'Reel Masters' })).not.toBeInTheDocument();
  });

  it('names the shop photo when there is one', () => {
    render(<ShopHighlight {...baseProps} avatarUrl="/avatar.webp" />);
    expect(screen.getAllByRole('img', { name: 'Reel Masters' }).length).toBeGreaterThan(0);
  });
});
