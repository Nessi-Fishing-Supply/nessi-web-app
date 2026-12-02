/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act, waitFor } from '@testing-library/react';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import useShellStore from '@/features/shell/stores/shell-store';
import AuthModals from '../index';

const nav = vi.hoisted(() => ({
  pathname: '/',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast }),
}));

const session = vi.hoisted(() => ({ user: { id: 'user-42' } as { id: string } | null }));
vi.mock('@/libs/supabase/client', () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: session.user ? { user: session.user } : null } }),
    },
  }),
}));

// The forms are covered by their own suites; stubs expose their callbacks as buttons
vi.mock('@/features/auth/components/login-form', () => ({
  default: ({ onSuccess }: { onSuccess?: () => void }) => (
    <button type="button" onClick={() => onSuccess?.()}>
      login-success
    </button>
  ),
}));
vi.mock('@/features/auth/components/registration-form', () => ({
  default: ({
    onSuccess,
    onSwitchToLogin,
    onInviteAccepted,
    inviteToken,
  }: {
    onSuccess?: () => void;
    onSwitchToLogin?: () => void;
    onInviteAccepted?: (data: { shopName: string }) => void;
    inviteToken?: string;
  }) => (
    <div data-testid="register-form" data-invite={inviteToken ?? ''}>
      <button type="button" onClick={() => onSuccess?.()}>
        register-success
      </button>
      <button type="button" onClick={onSwitchToLogin}>
        switch-to-login
      </button>
      {/* OtpInput calls onInviteAccepted() then onSuccess() in one synchronous stretch
          (otp-input/index.tsx:56,62) — no React commit in between. */}
      <button
        type="button"
        onClick={() => {
          onInviteAccepted?.({ shopName: 'Reel Deals' });
          onSuccess?.();
        }}
      >
        invite-accepted-then-success
      </button>
    </div>
  ),
}));

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  useAuthModalStore.getState().reset();
  useShellStore.getState().reset();
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
});

describe('AuthModals — rendering', () => {
  it('renders nothing while the store is closed', () => {
    render(<AuthModals />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders the plain Sign in dialog from the store when there is no reason', () => {
    render(<AuthModals />);
    act(() => useAuthModalStore.getState().openLogin());
    expect(screen.getByRole('dialog', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^create an account$/i })).toBeInTheDocument();
  });

  it('titles the dialog by the gate reason and subject', () => {
    render(<AuthModals />);
    act(() =>
      useAuthModalStore
        .getState()
        .openLogin({ reason: 'message-seller', subject: 'Osprey Tackle' }),
    );
    expect(
      screen.getByRole('dialog', { name: 'Sign in to message Osprey Tackle' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/ask about condition or shipping/i)).toBeInTheDocument();
  });

  it('runs a run-continuation once with the new user id after sign-in, then clears it', async () => {
    const run = vi.fn();
    render(<AuthModals />);
    act(() =>
      useAuthModalStore
        .getState()
        .openLogin({ reason: 'save-listing', continueWith: { kind: 'run', run } }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'login-success' }));
    await waitFor(() => expect(run).toHaveBeenCalledWith('user-42'));
    expect(run).toHaveBeenCalledTimes(1);
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(useAuthModalStore.getState().continueWith).toBeNull();
  });

  it('does not run the continuation when the dialog is dismissed', () => {
    const run = vi.fn();
    render(<AuthModals />);
    act(() => useAuthModalStore.getState().openLogin({ continueWith: { kind: 'run', run } }));
    act(() => useAuthModalStore.getState().close());
    expect(run).not.toHaveBeenCalled();
  });

  it('renders the Create an account dialog with the invite token', () => {
    render(<AuthModals />);
    act(() => useAuthModalStore.getState().openRegister('tok'));
    expect(screen.getByRole('dialog', { name: 'Create an account' })).toBeInTheDocument();
    expect(screen.getByTestId('register-form')).toHaveAttribute('data-invite', 'tok');
  });

  it('the header Register button switches to the register modal and keeps the continuation', () => {
    render(<AuthModals />);
    act(() => useAuthModalStore.getState().openLogin({ continueWith: { kind: 'sell' } }));
    fireEvent.click(screen.getByRole('button', { name: /^create an account$/i }));
    expect(useAuthModalStore.getState().modal).toBe('register');
    expect(useAuthModalStore.getState().continueWith).toEqual({ kind: 'sell' });
  });

  it('register → login switch preserves the continuation', () => {
    render(<AuthModals />);
    act(() =>
      useAuthModalStore
        .getState()
        .openRegister(undefined, { continueWith: { kind: 'href', href: '/dashboard/watchlist' } }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'switch-to-login' }));
    expect(useAuthModalStore.getState().modal).toBe('login');
    expect(useAuthModalStore.getState().continueWith).toEqual({
      kind: 'href',
      href: '/dashboard/watchlist',
    });
  });

  it('restores focus to the opener passed through the store, not to whatever had focus', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    const distraction = document.createElement('button');
    document.body.appendChild(distraction);
    distraction.focus();

    render(<AuthModals />);
    act(() => useAuthModalStore.getState().openLogin({ returnFocusTo: opener }));
    // close() nulls modal and returnFocusTo in the same set() — the dialog must still
    // return focus to the element the gate handed it.
    act(() => useAuthModalStore.getState().close());

    expect(opener).toHaveFocus();
    opener.remove();
    distraction.remove();
  });

  it('Escape closes the modal and clears the continuation', () => {
    render(<AuthModals />);
    act(() => useAuthModalStore.getState().openLogin({ continueWith: { kind: 'sell' } }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(useAuthModalStore.getState().continueWith).toBeNull();
    expect(nav.push).not.toHaveBeenCalled();
    expect(useShellStore.getState().pendingSell).toBe(false);
  });
});

describe('AuthModals — login success continuation', () => {
  it('href continuation: closes, pushes the href, and the store continuation is null afterwards', () => {
    render(<AuthModals />);
    act(() =>
      useAuthModalStore
        .getState()
        .openLogin({ continueWith: { kind: 'href', href: '/dashboard/messages' } }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'login-success' }));
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(nav.push).toHaveBeenCalledWith('/dashboard/messages');
    expect(useAuthModalStore.getState().continueWith).toBeNull();
  });

  it('sell continuation: sets pendingSell and does not push', () => {
    render(<AuthModals />);
    act(() => useAuthModalStore.getState().openLogin({ continueWith: { kind: 'sell' } }));
    fireEvent.click(screen.getByRole('button', { name: 'login-success' }));
    expect(useShellStore.getState().pendingSell).toBe(true);
    expect(nav.push).not.toHaveBeenCalled();
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('no continuation: closes without navigating', () => {
    render(<AuthModals />);
    act(() => useAuthModalStore.getState().openLogin());
    fireEvent.click(screen.getByRole('button', { name: 'login-success' }));
    expect(nav.push).not.toHaveBeenCalled();
    expect(useShellStore.getState().pendingSell).toBe(false);
    expect(useAuthModalStore.getState().modal).toBeNull();
  });
});

describe('AuthModals — register success', () => {
  it('plain registration: welcome toast then the continuation', () => {
    render(<AuthModals />);
    act(() =>
      useAuthModalStore
        .getState()
        .openRegister(undefined, { continueWith: { kind: 'href', href: '/dashboard/watchlist' } }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'register-success' }));
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: 'Welcome to Nessi!',
      description: 'Your account is ready.',
    });
    expect(nav.push).toHaveBeenCalledWith('/dashboard/watchlist');
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(useAuthModalStore.getState().continueWith).toBeNull();
  });

  it('invite accepted: joined toast, push /dashboard, continuation discarded', () => {
    render(<AuthModals />);
    act(() =>
      useAuthModalStore
        .getState()
        .openRegister('tok', { continueWith: { kind: 'href', href: '/listing/abc' } }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'invite-accepted-then-success' }));
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: "You've joined Reel Deals!",
      description: 'You now have access to this shop.',
    });
    expect(nav.push).toHaveBeenCalledTimes(1);
    expect(nav.push).toHaveBeenCalledWith('/dashboard');
    expect(useAuthModalStore.getState().continueWith).toBeNull();
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('invite present but not accepted: error toast, no navigation', () => {
    render(<AuthModals />);
    act(() => useAuthModalStore.getState().openRegister('tok'));
    fireEvent.click(screen.getByRole('button', { name: 'register-success' }));
    expect(showToast).toHaveBeenCalledWith({
      type: 'error',
      message: "We couldn't auto-join the shop.",
      description: 'Try accepting the invite from your dashboard.',
    });
    expect(nav.push).not.toHaveBeenCalled();
    expect(useAuthModalStore.getState().modal).toBeNull();
  });
});

describe('AuthModals — the bottom sheets the DS assigns', () => {
  it('mounts neither form until its own sheet is open', () => {
    render(<AuthModals />);
    expect(screen.queryByRole('button', { name: 'login-success' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('register-form')).not.toBeInTheDocument();

    act(() => useAuthModalStore.getState().openLogin());
    expect(screen.getByRole('button', { name: 'login-success' })).toBeInTheDocument();
    expect(screen.queryByTestId('register-form')).not.toBeInTheDocument();
  });

  it('closes from the sheet close control', () => {
    render(<AuthModals />);
    act(() => useAuthModalStore.getState().openLogin());
    fireEvent.click(screen.getByRole('button', { name: /close/i }));
    expect(useAuthModalStore.getState().modal).toBeNull();
  });
});
