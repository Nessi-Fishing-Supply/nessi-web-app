import { describe, it, expect } from 'vitest';

import {
  LISTING_CARD_SELECT,
  LISTING_SELLER_SELECT,
  attachSeller,
  attachSellers,
} from '../listing-seller';

const member = {
  first_name: 'Dale',
  last_name: 'Hollow',
  slug: 'dale-hollow',
  avatar_url: 'https://example.test/dale.webp',
};

const shop = {
  shop_name: 'Osprey Tackle',
  slug: 'osprey-tackle',
  avatar_url: null,
  is_verified: true,
};

describe('LISTING_CARD_SELECT', () => {
  it('keeps the photo embed alongside the seller embeds', () => {
    expect(LISTING_CARD_SELECT).toContain('listing_photos(*)');
    expect(LISTING_CARD_SELECT).toContain(LISTING_SELLER_SELECT);
  });

  // Two foreign keys run from listings to members, so an un-hinted embed fails at the database.
  it('disambiguates the members embed with the seller_id foreign key', () => {
    expect(LISTING_SELLER_SELECT).toContain('members!listings_seller_id_fkey');
  });
});

describe('attachSeller', () => {
  it('reads a member listing as a member seller with a formatted name', () => {
    const row = attachSeller({ id: 'l1', seller_member: member, seller_shop: null });

    expect(row.seller).toEqual({
      kind: 'member',
      name: 'Dale Hollow',
      slug: 'dale-hollow',
      avatar_url: 'https://example.test/dale.webp',
    });
  });

  // Every shop listing also carries the member who created it, so the shop has to win — otherwise
  // the card would name an employee where the design system wants the storefront.
  it('prefers the shop when a listing carries both identities', () => {
    const row = attachSeller({ id: 'l1', seller_member: member, seller_shop: shop });

    expect(row.seller).toEqual({
      kind: 'shop',
      name: 'Osprey Tackle',
      slug: 'osprey-tackle',
      avatar_url: null,
      is_verified: true,
    });
  });

  it('accepts an embed returned as a one-element array', () => {
    const row = attachSeller({ id: 'l1', seller_member: [member], seller_shop: [] });
    expect(row.seller?.kind).toBe('member');
    expect(row.seller?.name).toBe('Dale Hollow');
  });

  it('resolves to null when nobody answered the join', () => {
    expect(attachSeller({ id: 'l1', seller_member: null, seller_shop: null }).seller).toBeNull();
    expect(attachSeller({ id: 'l1' }).seller).toBeNull();
  });

  it('resolves to null rather than a blank name when the name columns are empty', () => {
    const row = attachSeller({
      id: 'l1',
      seller_member: { ...member, first_name: '', last_name: '  ' },
    });
    expect(row.seller).toBeNull();
  });

  // The embeds would otherwise ship the seller twice in every card payload on the grid.
  it('strips the raw embeds off the row it returns', () => {
    const row = attachSeller({ id: 'l1', title: 'Curado DC', seller_member: member });

    expect(row).not.toHaveProperty('seller_member');
    expect(row).not.toHaveProperty('seller_shop');
    expect(row.id).toBe('l1');
    expect(row.title).toBe('Curado DC');
  });
});

describe('attachSellers', () => {
  it('maps a result set and tolerates the null Supabase returns on an empty read', () => {
    const rows = attachSellers([
      { id: 'l1', seller_member: member },
      { id: 'l2', seller_shop: shop },
    ]);

    expect(rows.map((r) => r.seller?.kind)).toEqual(['member', 'shop']);
    expect(attachSellers(null)).toEqual([]);
    expect(attachSellers(undefined)).toEqual([]);
  });
});
