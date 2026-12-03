import { describe, expect, it } from 'vitest';
import type { ShopPermissions } from '@/features/shops/types/permissions';
import { getShopNavItems } from '@/components/navigation/side-nav';
import { canOpenInShop, noAccessSentence, shopRouteRule } from '../shop-route-access';

/**
 * Every dashboard route, acting as a shop, for each system role: the page, the explained
 * no-access state, and whether the side nav shows it. The permissions are the seeded system roles
 * (`shop_roles`); `permission-matrix.db.test.ts` checks the database still says the same.
 */
const ROLES: Record<'owner' | 'manager' | 'contributor', ShopPermissions> = {
  owner: {
    listings: 'full',
    pricing: 'full',
    orders: 'full',
    messaging: 'full',
    shop_settings: 'full',
    members: 'full',
  },
  manager: {
    listings: 'full',
    pricing: 'full',
    orders: 'full',
    messaging: 'full',
    shop_settings: 'view',
    members: 'none',
  },
  contributor: {
    listings: 'full',
    pricing: 'none',
    orders: 'none',
    messaging: 'none',
    shop_settings: 'none',
    members: 'none',
  },
};

type Outcome = 'page' | 'no-access';

// route → [owner, manager, contributor]
const TABLE: [string, Outcome, Outcome, Outcome][] = [
  ['/dashboard', 'page', 'page', 'page'],
  ['/dashboard/listings', 'page', 'page', 'page'],
  ['/dashboard/listings/new', 'page', 'page', 'page'],
  ['/dashboard/listings/abc/edit', 'page', 'page', 'page'],
  ['/dashboard/messages', 'page', 'page', 'no-access'],
  ['/dashboard/messages/thread-1', 'page', 'page', 'no-access'],
  ['/dashboard/sales', 'page', 'page', 'no-access'],
  ['/dashboard/sales?orderId=o1', 'page', 'page', 'no-access'],
  ['/dashboard/payouts', 'page', 'page', 'no-access'],
  ['/dashboard/shop/settings', 'page', 'page', 'no-access'],
  ['/dashboard/shop/roles', 'page', 'no-access', 'no-access'],
  ['/dashboard/notifications', 'page', 'page', 'page'],
  ['/dashboard/orders', 'page', 'page', 'page'],
  ['/dashboard/watchlist', 'page', 'page', 'page'],
  ['/dashboard/following', 'page', 'page', 'page'],
  ['/dashboard/account', 'page', 'page', 'page'],
  ['/dashboard/account/blocked-members', 'page', 'page', 'page'],
  ['/dashboard/shop/create', 'page', 'page', 'page'],
];

describe('shop route access: role × route', () => {
  for (const [route, ...outcomes] of TABLE) {
    (['owner', 'manager', 'contributor'] as const).forEach((role, i) => {
      it(`${role} → ${route}: ${outcomes[i]}`, () => {
        const outcome: Outcome = canOpenInShop(route, ROLES[role]) ? 'page' : 'no-access';
        expect(outcome).toBe(outcomes[i]);
      });
    });
  }

  it('the side nav shows exactly the shop pages each role can open, and hides the rest', () => {
    for (const role of ['owner', 'manager', 'contributor'] as const) {
      const shown = getShopNavItems(ROLES[role]).map((item) => item.href);
      for (const href of shown) expect(canOpenInShop(href, ROLES[role]), href).toBe(true);
      for (const [route, ...outcomes] of TABLE) {
        const isNavItem = getShopNavItems(ROLES.owner).some((item) => item.href === route);
        if (!isNavItem) continue;
        const expected = outcomes[['owner', 'manager', 'contributor'].indexOf(role)] === 'page';
        expect(shown.includes(route), `${role} ${route}`).toBe(expected);
      }
    }
  });

  it('the shop nav offers Sales and Payouts to a role with Orders', () => {
    const hrefs = getShopNavItems(ROLES.manager).map((item) => item.href);
    expect(hrefs).toEqual(expect.arrayContaining(['/dashboard/sales', '/dashboard/payouts']));
  });

  it('explains a closed page in one sentence naming the shop and the area', () => {
    const rule = shopRouteRule('/dashboard/messages/thread-1')!;
    expect(noAccessSentence('Ozark Bait & Barrel', rule.area)).toBe(
      "Your role in Ozark Bait & Barrel doesn't include messages. Ask the owner if you need it.",
    );
  });
});
