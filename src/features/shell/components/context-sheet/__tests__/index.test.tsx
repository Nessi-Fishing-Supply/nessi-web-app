/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useShellStore from '@/features/shell/stores/shell-store';
import useContextStore from '@/features/context/stores/context-store';
import ContextSheet from '../index';

const authState = vi.hoisted(() => ({ user: { id: 'user-1' } as { id: string } | null }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({ user: authState.user, isAuthenticated: !!authState.user, isLoading: false }),
}));
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
const getMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));
const getShopsByMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/shops/services/shop', () => ({ getShopsByMember }));

function renderSheet(children: ReactNode = <ContextSheet />) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Wrapper = ({ children: wrapped }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{wrapped}</QueryClientProvider>
  );
  return render(children, { wrapper: Wrapper });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  useShellStore.getState().reset();
  useContextStore.getState().reset();
  getMember.mockResolvedValue({
    id: 'user-1',
    first_name: 'Ava',
    last_name: 'Stone',
    avatar_url: null,
  });
  getShopsByMember.mockResolvedValue([]);
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
});

describe('ContextSheet', () => {
  it('is hidden until openContextSheet() is called, then shows the "Act as" dialog', () => {
    renderSheet();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    act(() => useShellStore.getState().openContextSheet());
    expect(screen.getByRole('dialog', { name: 'Act as' })).toBeInTheDocument();
    expect(screen.getByRole('listbox', { name: 'Act as' })).toBeInTheDocument();
  });

  it('"Done" closes the sheet via the store', () => {
    renderSheet();
    act(() => useShellStore.getState().openContextSheet());
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(useShellStore.getState().contextSheetOpen).toBe(false);
  });

  it('exposes the BottomSheet Close button', () => {
    renderSheet();
    act(() => useShellStore.getState().openContextSheet());
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(useShellStore.getState().contextSheetOpen).toBe(false);
  });

  // The trap/restoration mechanics live inside BottomSheet, but nothing guarantees ContextSheet
  // wires isOpen/onClose so those mechanics actually engage — a swapped or dropped prop here
  // would silently break trapping/restoration without BottomSheet's own suite ever noticing.
  it('traps Tab focus within the sheet, wrapping last -> first and first -> last', async () => {
    renderSheet();
    act(() => useShellStore.getState().openContextSheet());
    // Only the member option is tabbable (no shops mocked in), so the sheet's focusable set is
    // exactly [Close, member option, Done].
    await screen.findByRole('option', { name: /ava stone/i });
    const closeButton = screen.getByRole('button', { name: 'Close' });
    const doneButton = screen.getByRole('button', { name: 'Done' });

    doneButton.focus();
    expect(doneButton).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(closeButton).toHaveFocus();

    closeButton.focus();
    expect(closeButton).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(doneButton).toHaveFocus();
  });

  it('restores focus to the element that opened it once the sheet closes', async () => {
    function Harness() {
      return (
        <>
          <button type="button">Open trigger</button>
          <ContextSheet />
        </>
      );
    }
    renderSheet(<Harness />);
    const trigger = screen.getByRole('button', { name: 'Open trigger' });
    trigger.focus();
    expect(trigger).toHaveFocus();

    act(() => useShellStore.getState().openContextSheet());
    await screen.findByRole('option', { name: /ava stone/i });

    act(() => useShellStore.getState().closeContextSheet());
    expect(trigger).toHaveFocus();
  });
});
