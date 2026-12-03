/// <reference types="@testing-library/jest-dom" />
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import SellerCard from '../index';
import { withPaletteColors } from '@/test-utils/design-tokens';

// Semantic tokens resolved to the primitives these assertions name.
const scss = withPaletteColors(
  readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), '../seller-card.module.scss'),
    'utf8',
  ),
);

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('SellerCard', () => {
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
});

// Each of these records a contrast or touch-target failure measured against the live DS, and each
// is scoped to the one rule block it guards so a rename elsewhere in the file cannot satisfy it.
const block = (selector: string) =>
  scss.match(new RegExp(`^\\.${selector}\\s*{[\\s\\S]*?\\n}`, 'm'))?.[0] ?? '';

describe('SellerCard styles', () => {
  it('lifts the small text off surface-800, which measures 4.27:1 on surface-raised', () => {
    for (const selector of ['meta', 'trustItem']) {
      expect(block(selector)).toMatch(/color: var\(--color-surface-900\)/);
      expect(block(selector)).not.toMatch(/--color-surface-800/);
    }
  });

  it('uses primary-400 for the trust dot, not the 2.24:1 primary-300 the DS names', () => {
    expect(block('dot')).toMatch(/background-color: var\(--color-primary-400\)/);
    expect(block('dot')).not.toMatch(/--color-primary-300/);
  });

  it('holds a 44px minimum tap target on the identity link', () => {
    expect(block('identityLink')).toMatch(/min-height: var\(--min-touch-target\)/);
  });

  it('underlines the seller name from the identity link without changing its color', () => {
    expect(block('name')).toMatch(/@include link-underline\(\$from: '\.identityLink'\)/);
    expect(block('name')).not.toMatch(/--color-primary-500/);
  });
});
