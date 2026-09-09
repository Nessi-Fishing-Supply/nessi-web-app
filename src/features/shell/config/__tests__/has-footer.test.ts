import { describe, it, expect } from 'vitest';
import { getShellConfig, hasFooter } from '../routes';

/**
 * The footer is derived from the top bar rather than carried per route, so what actually needs
 * asserting is the derivation's consequences: which real paths end up with a footer under them.
 * A route added later that sets an unexpected top bar shows up here as a changed answer.
 */
describe('hasFooter', () => {
  it.each([
    '/',
    '/search',
    '/search?q=rod',
    '/category/rods',
    '/listing/abc',
    '/shop/river-and-rail',
    '/member/alex',
    '/cart',
    '/sell',
    '/about',
    '/terms',
    '/privacy',
  ])('renders under the public surface %s', (pathname) => {
    expect(hasFooter(getShellConfig(pathname))).toBe(true);
  });

  it.each([
    // Private account surfaces: a back-titled bar, not the brand bar.
    '/dashboard',
    '/dashboard/orders',
    '/dashboard/messages',
    '/dashboard/watchlist',
    '/dashboard/account',
    // A message thread owns its own header and its compose bar owns the bottom.
    '/dashboard/messages/thread-1',
    // Wizards own their own chrome and their own exits.
    '/dashboard/listings/new',
    '/dashboard/listings/abc/edit',
    // Linear flows: everything but the flow is a distraction.
    '/onboarding',
    '/auth/reset-password',
    '/invite/token-1',
    '/shop/transfer/token-1',
  ])('stays off %s', (pathname) => {
    expect(hasFooter(getShellConfig(pathname))).toBe(false);
  });
});
