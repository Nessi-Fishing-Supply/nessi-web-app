/// <reference types="@testing-library/jest-dom" />
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, cleanup } from '@testing-library/react';
import SiteFooter from '../index';

vi.mock('@/assets/logos/logo_full.svg', () => ({
  default: (props: React.SVGProps<SVGSVGElement>) => <svg {...props} />,
}));

describe('SiteFooter', () => {
  beforeEach(cleanup);

  it('exposes each link group as a separately named navigation landmark', () => {
    render(<SiteFooter />);
    // Two <nav>s in one footer are indistinguishable to a screen reader without distinct names.
    expect(screen.getByRole('navigation', { name: 'Shop' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Nessi' })).toBeInTheDocument();
  });

  it('links only to routes a signed-out visitor can reach', () => {
    render(<SiteFooter />);
    const hrefs = screen
      .getAllByRole('link')
      .map((link) => link.getAttribute('href') ?? '')
      .filter(Boolean);

    expect(hrefs.length).toBeGreaterThan(0);
    // proxy.ts bounces guests off /dashboard/* and /watchlist straight back to `/`. A footer link
    // to one of those reads as a broken link to exactly the people most likely to click it.
    expect(hrefs.filter((href) => href.startsWith('/dashboard') || href === '/watchlist')).toEqual(
      [],
    );
  });

  it('sends the closing call to action to the seller page, and says so only once', () => {
    render(<SiteFooter />);
    expect(screen.getByRole('link', { name: 'Sell your gear' })).toHaveAttribute('href', '/sell');
  });

  it('gives every link its own words', () => {
    render(<SiteFooter />);
    // Two links with the same accessible name are one link rendered twice — a screen-reader user
    // listing the footer's links hears the same entry and has no way to tell them apart.
    const names = screen.getAllByRole('link').map((link) => link.textContent?.trim());
    expect(new Set(names).size).toBe(names.length);
  });

  it('links Help and How buying works from every page it appears on', () => {
    render(<SiteFooter />);
    const nessi = within(screen.getByRole('navigation', { name: 'Nessi' }));
    expect(nessi.getByRole('link', { name: 'Help' })).toHaveAttribute('href', '/help');
    expect(nessi.getByRole('link', { name: 'How buying works' })).toHaveAttribute(
      'href',
      '/buying',
    );
  });

  it('offers a way into every category it names', () => {
    render(<SiteFooter />);
    const shop = within(screen.getByRole('navigation', { name: 'Shop' }));
    expect(shop.getByRole('link', { name: 'Rods' })).toHaveAttribute('href', '/category/rods');
    expect(shop.getByRole('link', { name: 'Browse all gear' })).toHaveAttribute('href', '/search');
  });
});
