/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import type { HubSummary } from '@/features/dashboard/hooks/use-hub-summary';
import HubHeader from '../index';

beforeEach(() => {
  cleanup();
});

const member = {
  id: 'user-1',
  first_name: 'Ava',
  last_name: 'Stone',
  slug: 'ava-stone',
  avatar_url: null,
};
const shop = {
  id: 'shop-1',
  shop_name: 'Reel Deals',
  slug: 'reel-deals',
  avatar_url: null,
  follower_count: 12,
};

function makeSummary(overrides: Partial<HubSummary>): HubSummary {
  return {
    isShopCtx: false,
    isMemberCtx: true,
    user: { id: 'user-1' },
    member,
    shops: [],
    shop: undefined,
    ...overrides,
  } as unknown as HubSummary;
}

describe('HubHeader', () => {
  it('member ctx: h1 welcomes the member, links to the public profile, no switch row without shops', () => {
    render(<HubHeader summary={makeSummary({})} onSwitch={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Welcome back, Ava Stone');
    expect(screen.getByRole('link', { name: 'View profile' })).toHaveAttribute(
      'href',
      '/member/ava-stone',
    );
    expect(screen.queryByRole('button', { name: /acting as/i })).not.toBeInTheDocument();
  });

  it('member with shops: switch row calls onSwitch', () => {
    const onSwitch = vi.fn();
    render(
      <HubHeader
        summary={makeSummary({ shops: [shop] as HubSummary['shops'] })}
        onSwitch={onSwitch}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /acting as ava stone/i }));
    expect(onSwitch).toHaveBeenCalledTimes(1);
  });

  it('shop ctx: h1 is the shop name, shows logged-in member, followers and shop page link', () => {
    render(
      <HubHeader
        summary={makeSummary({
          isShopCtx: true,
          isMemberCtx: false,
          shop: shop as HubSummary['shop'],
          shops: [shop] as HubSummary['shops'],
        })}
        onSwitch={vi.fn()}
      />,
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Reel Deals');
    expect(screen.getByText(/logged in as Ava Stone/i)).toBeInTheDocument();
    expect(screen.getByText(/12 followers/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View shop page' })).toHaveAttribute(
      'href',
      '/shop/reel-deals',
    );
    expect(screen.getByRole('button', { name: /acting as reel deals/i })).toBeInTheDocument();
  });

  it('renders a name-less welcome while the member row is loading', () => {
    render(<HubHeader summary={makeSummary({ member: undefined })} onSwitch={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Welcome back');
  });
});
