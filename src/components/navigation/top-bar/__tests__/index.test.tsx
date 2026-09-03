/// <reference types="@testing-library/jest-dom" />
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import TopBar from '../index';

const scssPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '../top-bar.module.scss');
const scss = readFileSync(scssPath, 'utf8');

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
    // getByRole('banner') alone doesn't prove the attribute is there — a bare
    // <header> resolves the implicit ARIA banner role on its own, so this
    // still passes even if role="banner" is deleted from the component.
    expect(container.querySelector('header')).toHaveAttribute('role', 'banner');
  });

  it("centres the detail title against the back control by padding for both its width and PageHeader's gap", () => {
    // PageHeader's own row gap (measured from page-header.module.scss, not assumed)
    // — the title must pad right by min-touch-target (back control) PLUS this gap
    // to actually land in the visual centre of the row.
    const pageHeaderScss = readFileSync(
      path.join(
        path.dirname(fileURLToPath(import.meta.url)),
        '../../../layout/page-header/page-header.module.scss',
      ),
      'utf8',
    );
    const measuredGap = pageHeaderScss.match(/\.header\s*{[^}]*gap:\s*(var\(--[\w-]+\))/)?.[1];
    expect(measuredGap).toBe('var(--spacing-300)');

    const detailTitleBlock = scss.match(/\.detail\s*>\s*p\s*{[^}]*}/)?.[0] ?? '';
    expect(detailTitleBlock).toContain(
      `padding-right: calc(var(--min-touch-target) + ${measuredGap})`,
    );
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
