/// <reference types="@testing-library/jest-dom" />
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import SellerCard from '../index';

const scss = readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), '../seller-card.module.scss'),
  'utf8',
);

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('SellerCard', () => {
  it('renders the seller name', () => {
    render(<SellerCard name="Kyle Holloway" />);
    expect(screen.getByText('Kyle Holloway')).toBeInTheDocument();
  });

  it('exposes the card as a group named after the seller', () => {
    render(<SellerCard name="Kyle Holloway" />);
    expect(screen.getByRole('group', { name: 'Seller Kyle Holloway' })).toBeInTheDocument();
  });

  it('joins the meta entries with commas, as the DS writes them', () => {
    render(<SellerCard name="Kyle Holloway" meta={['Shop', '4.9 stars', 'Ships in 24h']} />);
    expect(screen.getByText('Shop, 4.9 stars, Ships in 24h')).toBeInTheDocument();
  });

  it('drops nullish, false and blank meta entries so callers can build the list inline', () => {
    render(<SellerCard name="Kyle Holloway" meta={['Shop', false, null, '   ', '4.9 stars']} />);
    expect(screen.getByText('Shop, 4.9 stars')).toBeInTheDocument();
  });

  it('trims surrounding whitespace off the entries it keeps', () => {
    render(<SellerCard name="Kyle Holloway" meta={['  Shop  ', ' 4.9 stars']} />);
    expect(screen.getByText('Shop, 4.9 stars')).toBeInTheDocument();
  });

  it('renders no meta line when every entry is filtered out', () => {
    const { container } = render(<SellerCard name="Kyle Holloway" meta={[false, undefined]} />);
    expect(container.querySelector('[class*="meta"]')).toBeNull();
  });

  it('renders the trust row as a labeled list, one item per fact', () => {
    render(<SellerCard name="Kyle Holloway" trust={['Verified', '327 sales', '2 returns']} />);
    const list = screen.getByRole('list', { name: 'Seller trust signals' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[1]).toHaveTextContent('327 sales');
  });

  it('omits the trust row entirely when there are no facts', () => {
    render(<SellerCard name="Kyle Holloway" trust={[]} />);
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('hides the trust dot from assistive tech so the label carries the meaning alone', () => {
    render(<SellerCard name="Kyle Holloway" trust={['Verified']} />);
    const item = screen.getByRole('listitem');
    expect(item).toHaveTextContent('Verified');
    expect(item.querySelector('[class*="dot"]')).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders no action button without onAction', () => {
    render(<SellerCard name="Kyle Holloway" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders the action button and fires onAction when clicked', () => {
    const onAction = vi.fn();
    render(<SellerCard name="Kyle Holloway" onAction={onAction} />);
    fireEvent.click(screen.getByRole('button', { name: 'Message Kyle Holloway' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('names the action button with the label and the seller, and honors an override', () => {
    const { rerender } = render(
      <SellerCard name="Kyle Holloway" actionLabel="Follow" onAction={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Follow Kyle Holloway' })).toBeInTheDocument();

    // The override extends the visible label rather than replacing it: WCAG 2.5.3 (Label in Name)
    // requires the accessible name to contain the text the user can see.
    rerender(
      <SellerCard
        name="Kyle Holloway"
        onAction={vi.fn()}
        actionAriaLabel="Message Kyle Holloway about this rod"
      />,
    );
    const button = screen.getByRole('button', { name: 'Message Kyle Holloway about this rod' });
    expect(button).toHaveTextContent('Message');
    expect(button.getAttribute('aria-label')).toContain('Message');
  });

  it('marks the action button busy while loading', () => {
    render(<SellerCard name="Kyle Holloway" onAction={vi.fn()} actionLoading />);
    expect(screen.getByRole('button')).toHaveAttribute('aria-busy', 'true');
  });

  it('does not fire onAction while disabled', () => {
    const onAction = vi.fn();
    render(<SellerCard name="Kyle Holloway" onAction={onAction} actionDisabled />);
    fireEvent.click(screen.getByRole('button', { name: 'Message Kyle Holloway' }));
    expect(onAction).not.toHaveBeenCalled();
  });

  it('wraps the whole identity block in one link when href is set', () => {
    render(<SellerCard name="Kyle Holloway" href="/member/kyle" meta={['Shop']} />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/member/kyle');
    expect(link).toHaveTextContent('Kyle Holloway');
    expect(link).toHaveTextContent('Shop');
  });

  it('renders no link without href', () => {
    render(<SellerCard name="Kyle Holloway" />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('renders the avatar image when avatarUrl is given', () => {
    render(<SellerCard name="Kyle Holloway" avatarUrl="https://example.com/a.webp" />);
    const img = document.querySelector('img');
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute('src', 'https://example.com/a.webp');
  });

  it('falls back to initials with no avatarUrl', () => {
    render(<SellerCard name="Kyle Holloway" />);
    expect(document.querySelector('img')).toBeNull();
    expect(screen.getByText('KH')).toBeInTheDocument();
  });

  it('keeps the avatar out of the accessibility tree — the name beside it already reads', () => {
    const { container } = render(<SellerCard name="Kyle Holloway" />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(container.querySelector('[aria-hidden="true"][class*="avatar"]')).toBeInTheDocument();
  });

  it('passes the shop ring through to the avatar', () => {
    const { container } = render(<SellerCard name="Reel Deal Tackle" isShop />);
    expect(container.querySelector('[class*="shop"]')).toBeInTheDocument();
  });

  it('appends an extra className to the card root', () => {
    const { container } = render(<SellerCard name="Kyle Holloway" className="extra" />);
    expect(container.firstElementChild).toHaveClass('extra');
  });
});

describe('SellerCard styles', () => {
  it('uses only DS surface, border, radius and shadow tokens on the card', () => {
    expect(scss).toMatch(/background-color: var\(--surface-raised\)/);
    expect(scss).toMatch(/border: 1px solid var\(--color-surface-500\)/);
    expect(scss).toMatch(/border-radius: var\(--radius-500\)/);
    expect(scss).toMatch(/box-shadow: var\(--shadow-200\)/);
  });

  it('lifts the small text off surface-800, which measures 4.27:1 on surface-raised', () => {
    expect(scss).not.toMatch(/^\s*[\w-]+:\s*var\(--color-surface-800\)/m);
    expect(scss).toMatch(/color: var\(--color-surface-900\)/);
  });

  it('uses primary-400 for the trust dot, not the 2.24:1 primary-300 the DS names', () => {
    expect(scss).toMatch(/background-color: var\(--color-primary-400\)/);
    expect(scss).not.toMatch(/^\s*[\w-]+:\s*var\(--color-primary-300\)/m);
  });

  it('holds a 44px minimum tap target on the identity link', () => {
    expect(scss).toMatch(/min-height: var\(--min-touch-target\)/);
  });

  it('is mobile-first — no max-width media queries', () => {
    expect(scss).not.toMatch(/max-width:\s*\d/);
    expect(scss).toMatch(/@include breakpoint\(md\)/);
  });

  it('guards its one transition behind prefers-reduced-motion', () => {
    expect(scss).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });

  it('has no bare // comment lines, which fail scss/comment-no-empty', () => {
    expect(scss.split('\n').filter((line) => /^[ \t]*\/\/[ \t]*$/.test(line))).toEqual([]);
  });
});
