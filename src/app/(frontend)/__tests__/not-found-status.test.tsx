import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi } from 'vitest';

/**
 * A bad listing, shop, member, category or shop-invite URL must answer HTTP 404, not 200.
 *
 * Next fixes the status when the response starts streaming, and rendering a `loading.tsx`
 * fallback starts it (node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/
 * loading.md, "Status codes"). So each of these segments 404s in its own `layout.tsx`, and no
 * loading boundary may wrap that layout. The second half is a property of the file tree, which is
 * why it is checked there.
 */

const notFound = vi.hoisted(() =>
  vi.fn((): never => {
    throw new Error('NEXT_HTTP_ERROR_FALLBACK;404');
  }),
);
vi.mock('next/navigation', () => ({ notFound }));

const loaders = vi.hoisted(() => ({
  listing: vi.fn(),
  shop: vi.fn(),
  member: vi.fn(),
}));
vi.mock('../listing/[id]/load-listing-page', () => ({ loadListingPage: loaders.listing }));
vi.mock('../shop/[slug]/load-shop-page', () => ({ loadShopPage: loaders.shop }));
vi.mock('../member/[slug]/load-member-page', () => ({ loadMemberPage: loaders.member }));

import ListingLayout from '../listing/[id]/layout';
import ShopLayout from '../shop/[slug]/layout';
import MemberLayout from '../member/[slug]/layout';
import CategoryLayout from '../category/[slug]/layout';

const FRONTEND = path.resolve(__dirname, '..');

const SEGMENTS = [
  {
    name: 'listing',
    dir: 'listing/[id]',
    param: 'id',
    Layout: ListingLayout,
    loader: loaders.listing,
  },
  { name: 'shop', dir: 'shop/[slug]', param: 'slug', Layout: ShopLayout, loader: loaders.shop },
  {
    name: 'member',
    dir: 'member/[slug]',
    param: 'slug',
    Layout: MemberLayout,
    loader: loaders.member,
  },
] as const;

function props(param: string, value: string) {
  return { children: 'page', params: Promise.resolve({ [param]: value }) } as never;
}

describe('not-found status for dynamic routes', () => {
  for (const { name, param, Layout, loader } of SEGMENTS) {
    it(`throws notFound from the ${name} layout when the ${name} does not resolve`, async () => {
      loader.mockResolvedValueOnce(null);
      await expect(Layout(props(param, 'nope'))).rejects.toThrow('404');
    });

    it(`renders the ${name} page when the ${name} resolves`, async () => {
      loader.mockResolvedValueOnce({ found: true });
      await expect(Layout(props(param, 'real'))).resolves.toBe('page');
    });
  }

  it('throws notFound from the category layout for an unknown slug', async () => {
    await expect(CategoryLayout(props('slug', 'not-a-category'))).rejects.toThrow('404');
  });

  it('renders the category page for a known slug', async () => {
    await expect(CategoryLayout(props('slug', 'rods'))).resolves.toBe('page');
  });

  // The invite layout's own lookup is tested beside it (invite/[token]/__tests__/layout.test.tsx).
  for (const dir of [...SEGMENTS.map((s) => s.dir), 'category/[slug]', 'invite/[token]']) {
    it(`has no loading boundary above ${dir}/layout.tsx, and keeps one below it`, () => {
      expect(existsSync(path.join(FRONTEND, dir, 'layout.tsx'))).toBe(true);
      expect(existsSync(path.join(FRONTEND, dir, 'loading.tsx'))).toBe(true);

      const ancestors = [FRONTEND, path.join(FRONTEND, dir.split('/')[0])];
      for (const ancestor of ancestors) {
        expect(existsSync(path.join(ancestor, 'loading.tsx')), ancestor).toBe(false);
      }
    });
  }
});
