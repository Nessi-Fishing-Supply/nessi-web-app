/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import MessageButton from '../index';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
}));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast }),
}));

const createThread = vi.hoisted(() => vi.fn());
vi.mock('@/features/messaging/services/messaging', () => ({ createThread }));

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  authState.isLoading = false;
  useAuthModalStore.getState().reset();
});

describe('MessageButton', () => {
  it('opens the login modal for a guest and shows no toast', () => {
    render(<MessageButton participantId="member-2" participantName="Alex" />, {
      wrapper: createWrapper(),
    });

    fireEvent.click(screen.getByRole('button', { name: 'Message Alex' }));

    const gate = useAuthModalStore.getState();
    expect(gate.modal).toBe('login');
    expect(gate.reason).toBe('message-seller');
    expect(gate.subject).toBe('Alex');
    expect(showToast).not.toHaveBeenCalled();
    expect(createThread).not.toHaveBeenCalled();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('after sign-in the continuation opens the thread with the new user id', async () => {
    createThread.mockResolvedValue({ id: 'thread-7' });
    render(<MessageButton participantId="member-2" participantName="Alex" />, {
      wrapper: createWrapper(),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Message Alex' }));
    const continuation = useAuthModalStore.getState().continueWith;
    expect(continuation?.kind).toBe('run');
    if (continuation?.kind === 'run') continuation.run('member-9');
    await waitFor(() => expect(createThread).toHaveBeenCalled());
    expect(createThread.mock.calls[0][0]).toMatchObject({
      type: 'direct',
      participantIds: ['member-9', 'member-2'],
    });
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/dashboard/messages/thread-7'));
  });

  it('creates a direct thread and navigates to it for a member', async () => {
    authState.user = { id: 'member-1' };
    createThread.mockResolvedValue({ id: 'thread-9' });
    render(<MessageButton participantId="member-2" participantName="Alex" />, {
      wrapper: createWrapper(),
    });

    fireEvent.click(screen.getByRole('button', { name: 'Message Alex' }));

    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/dashboard/messages/thread-9'));
    expect(createThread).toHaveBeenCalledWith({
      type: 'direct',
      participantIds: ['member-1', 'member-2'],
      roles: ['initiator', 'recipient'],
    });
    expect(useAuthModalStore.getState().modal).toBeNull();
  });
});

describe('MessageButton before the session is known', () => {
  it('a signed-in member who taps while the session resolves opens the thread, never the gate', async () => {
    authState.isLoading = true;
    createThread.mockResolvedValue({ id: 'thread-8' });
    const view = render(<MessageButton participantId="member-2" participantName="Alex" />, {
      wrapper: createWrapper(),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Message Alex' }));
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(createThread).not.toHaveBeenCalled();

    authState.isLoading = false;
    authState.user = { id: 'member-1' };
    view.rerender(<MessageButton participantId="member-2" participantName="Alex" />);

    expect(useAuthModalStore.getState().modal).toBeNull();
    await waitFor(() => expect(createThread).toHaveBeenCalled());
    expect(createThread.mock.calls[0][0]).toMatchObject({
      participantIds: ['member-1', 'member-2'],
    });
  });
});
