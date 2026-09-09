/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import OrdersPage from '../orders-page';

const nav = vi.hoisted(() => ({
  pathname: '/dashboard/orders',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

const orderService = vi.hoisted(() => ({
  getOrders: vi.fn(),
  getOrder: vi.fn(),
  getSellerOrders: vi.fn(),
  shipOrder: vi.fn(),
  acceptOrder: vi.fn(),
}));
vi.mock('@/features/orders/services/order', () => orderService);

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  // SlidePanel reads window.matchMedia during render
  vi.stubGlobal(
    'matchMedia',
    vi
      .fn()
      .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  );
});

describe('OrdersPage — empty state', () => {
  it('sends someone with an empty list to /search, the surface that lists everything', async () => {
    orderService.getOrders.mockResolvedValue([]);
    render(<OrdersPage />, { wrapper: createWrapper() });

    const link = await screen.findByRole('link', { name: 'Browse gear' });
    expect(link).toHaveAttribute('href', '/search');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Nothing bought yet' }),
    ).toBeInTheDocument();
  });
});
