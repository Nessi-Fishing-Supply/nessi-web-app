/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import TopBar from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const brand = (
  // eslint-disable-next-line @next/next/no-html-link-for-pages -- isolated fixture standing in for AppShell's real next/link brand anchor
  <a href="/" aria-label="Nessi — Home">
    Nessi
  </a>
);
const search = (
  <button type="button" aria-label="Search">
    Search
  </button>
);
const actions = (
  <a href="/cart" aria-label="Cart">
    Cart
  </a>
);
const primaryNav = (
  <nav aria-label="Primary">
    {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- isolated fixture standing in for a real next/link nav item */}
    <a href="/">Home</a>
  </nav>
);
const detail = { title: 'Orders', backHref: '/dashboard', backLabel: 'Back to account' };

describe('TopBar', () => {
  it('renders exactly one banner landmark and never nests a header', () => {
    const { container } = render(
      <TopBar
        variant="detail"
        desktopVariant="brand"
        brand={brand}
        actions={actions}
        detail={detail}
      />,
    );
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(container.querySelectorAll('header')).toHaveLength(1);
  });

  it('brand variant renders the brand link, search, primary nav and actions', () => {
    const { container } = render(
      <TopBar
        variant="brand"
        brand={brand}
        search={search}
        primaryNav={primaryNav}
        actions={actions}
      />,
    );
    expect(screen.getByRole('link', { name: 'Nessi — Home' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Search' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cart' })).toBeInTheDocument();
    expect(container.querySelector('header')!.className).toMatch(/mobileBrand/);
  });

  it('minimal variant renders only the brand link', () => {
    render(
      <TopBar
        variant="minimal"
        desktopVariant="minimal"
        brand={brand}
        search={search}
        primaryNav={primaryNav}
        actions={actions}
      />,
    );
    expect(screen.getByRole('link', { name: 'Nessi — Home' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Search' })).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Cart' })).not.toBeInTheDocument();
  });

  it('detail variant renders a back link with the registry label/href and a readable title', () => {
    render(<TopBar variant="detail" desktopVariant="brand" brand={brand} detail={detail} />);
    const back = screen.getByRole('link', { name: 'Back to account' });
    expect(back).toHaveAttribute('href', '/dashboard');
    const title = screen.getByText('Orders');
    expect(title.tagName).toBe('P');
    expect(title).not.toHaveAttribute('aria-hidden');
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('detail variant keeps the brand row for lg when desktopVariant is brand', () => {
    render(
      <TopBar
        variant="detail"
        desktopVariant="brand"
        brand={brand}
        actions={actions}
        detail={detail}
      />,
    );
    expect(screen.getByRole('link', { name: 'Nessi — Home' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cart' })).toBeInTheDocument();
  });

  it('does not render the detail row without a detail prop', () => {
    render(<TopBar variant="detail" brand={brand} />);
    expect(screen.queryByRole('link', { name: 'Back to account' })).not.toBeInTheDocument();
  });

  it('applies the per-breakpoint variant classes and any extra className', () => {
    const { container } = render(
      <TopBar variant="none" desktopVariant="brand" brand={brand} className="extra" />,
    );
    const header = container.querySelector('header')!;
    expect(header.className).toMatch(/mobileNone/);
    expect(header.className).toMatch(/desktopBrand/);
    expect(header).toHaveClass('extra');
  });
});
