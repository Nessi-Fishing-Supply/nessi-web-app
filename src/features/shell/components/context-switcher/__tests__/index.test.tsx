/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import ContextSwitcher from '../index';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }));

const getMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));

const getShopsByMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/shops/services/shop', () => ({ getShopsByMember }));

function renderSwitcher(props: { onSwitched?: () => void } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return render(<ContextSwitcher {...props} />, { wrapper: Wrapper });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  useContextStore.getState().reset();
  authState.user = { id: 'user-1' };
  getMember.mockResolvedValue({
    id: 'user-1',
    first_name: 'Ava',
    last_name: 'Stone',
    avatar_url: null,
  });
  getShopsByMember.mockResolvedValue([
    { id: 'shop-1', shop_name: 'Reel Deals', avatar_url: null },
    { id: 'shop-2', shop_name: 'Fly Co', avatar_url: null },
  ]);
});

describe('ContextSwitcher', () => {
  it('renders an "Act as" listbox with the member row selected and one option per shop', async () => {
    renderSwitcher();
    expect(screen.getByRole('listbox', { name: 'Act As' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3));
    const options = screen.getAllByRole('option');
    expect(options[0]).toHaveTextContent('Ava Stone');
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(options[1]).toHaveTextContent('Reel Deals');
    expect(options[1]).toHaveAttribute('aria-selected', 'false');
  });

  it('ArrowDown moves focus without changing the selection', async () => {
    renderSwitcher();
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3));
    const options = screen.getAllByRole('option');
    options[0].focus();
    fireEvent.keyDown(options[0], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(options[1]);
    expect(options[1]).toHaveAttribute('tabindex', '0');
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(options[1]).toHaveAttribute('aria-selected', 'false');
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
  });

  it('Enter selects the focused shop, updates the store, toasts and calls onSwitched', async () => {
    const onSwitched = vi.fn();
    renderSwitcher({ onSwitched });
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3));
    const options = screen.getAllByRole('option');
    fireEvent.keyDown(options[1], { key: 'Enter' });
    expect(useContextStore.getState().activeContext).toEqual({
      type: 'shop',
      shopId: 'shop-1',
      shopName: 'Reel Deals',
    });
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Now Acting as Reel Deals' }),
    );
    expect(onSwitched).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true');
  });

  it('click selects the member row when a shop is active', async () => {
    useContextStore.getState().switchToShop('shop-2', 'Fly Co');
    renderSwitcher();
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3));
    expect(screen.getAllByRole('option')[2]).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getAllByRole('option')[0]);
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
  });
});
