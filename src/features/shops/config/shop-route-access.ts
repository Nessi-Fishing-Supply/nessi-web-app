import type {
  ShopPermissionFeature,
  ShopPermissionLevel,
  ShopPermissions,
} from '@/features/shops/types/permissions';
import { meetsLevel } from '@/features/shops/utils/check-permission';

/**
 * What each dashboard page needs from a shop role, in one place. Acting as a shop, the route guard
 * explains a page the role cannot use, and every nav (side nav, account menu, tab bar, hub tiles)
 * hides or marks the same pages, so the two can never disagree.
 *
 * A page not listed here is the member's own (orders, saved, following, notifications, account)
 * or the hub: open to every role.
 */
export interface ShopRouteRule {
  /** Page title, shown above the explanation. */
  title: string;
  /** The area in the Roles page's words, lower case: "Your role … doesn't include messaging". */
  area: string;
  feature: ShopPermissionFeature;
  level: ShopPermissionLevel;
  /** The page belongs to a shop: in member context it asks the member to switch to one. */
  shopOnly?: boolean;
  matches: (pathname: string) => boolean;
}

const under = (prefix: string) => (pathname: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

/** Most specific first: the first rule that matches decides. */
export const SHOP_ROUTE_RULES: readonly ShopRouteRule[] = [
  {
    title: 'New Listing',
    area: 'listing changes',
    feature: 'listings',
    level: 'full',
    matches: under('/dashboard/listings/new'),
  },
  {
    title: 'Edit Listing',
    area: 'listing changes',
    feature: 'listings',
    level: 'full',
    matches: (pathname) => /^\/dashboard\/listings\/[^/]+\/edit\/?$/.test(pathname),
  },
  {
    title: 'Listings',
    area: 'listings',
    feature: 'listings',
    level: 'view',
    matches: under('/dashboard/listings'),
  },
  {
    title: 'Messages',
    area: 'messages',
    feature: 'messaging',
    level: 'view',
    matches: under('/dashboard/messages'),
  },
  {
    title: 'Sales',
    area: 'orders',
    feature: 'orders',
    level: 'view',
    matches: under('/dashboard/sales'),
  },
  {
    title: 'Payouts',
    area: 'orders and payouts',
    feature: 'orders',
    level: 'view',
    matches: under('/dashboard/payouts'),
  },
  {
    title: 'Shop Settings',
    area: 'shop settings',
    feature: 'shop_settings',
    level: 'view',
    shopOnly: true,
    matches: under('/dashboard/shop/settings'),
  },
  {
    title: 'Roles & Permissions',
    area: 'members',
    feature: 'members',
    level: 'view',
    shopOnly: true,
    matches: under('/dashboard/shop/roles'),
  },
];

/** The rule a shop-context path falls under, or null for a page every role can open. */
export function shopRouteRule(pathname: string): ShopRouteRule | null {
  const path = pathname.split(/[?#]/)[0];
  return SHOP_ROUTE_RULES.find((rule) => rule.matches(path)) ?? null;
}

/** Whether a role can open a dashboard path while acting as the shop. */
export function canOpenInShop(pathname: string, permissions: Partial<ShopPermissions>): boolean {
  const rule = shopRouteRule(pathname);
  return !rule || meetsLevel(permissions, rule.feature, rule.level);
}

/** The one sentence a page the role cannot use says. */
export function noAccessSentence(shopName: string | null | undefined, area: string): string {
  return `Your role in ${shopName || 'this shop'} doesn't include ${area}. Ask the owner if you need it.`;
}
