/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import AuthQueryListener, { AUTH_QUERY_PARAMS } from '../index';

const authState = vi.hoisted(() => ({
  user: null as { id: string } | null,
  isLoading: false,
}));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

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

/** Puts the browser on `/` + search and feeds the same params to the mocked hook. */
function visit(search: string) {
  window.history.replaceState(null, '', `/${search}`);
  nav.params = new URLSearchParams(search.replace(/^\?/, ''));
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  authState.isLoading = false;
  useAuthModalStore.getState().reset();
  visit('');
});

describe('AuthQueryListener — guests', () => {
  it('?register=true&invite=abc opens the register modal with the token and strips the URL', () => {
    visit('?register=true&invite=abc');
    render(<AuthQueryListener />);
    const s = useAuthModalStore.getState();
    expect(s.modal).toBe('register');
    expect(s.inviteToken).toBe('abc');
    expect(s.continueWith).toBeNull();
    expect(window.location.search).toBe('');
  });

  it('?login=true opens the login modal', () => {
    visit('?login=true');
    render(<AuthQueryListener />);
    expect(useAuthModalStore.getState().modal).toBe('login');
    expect(window.location.search).toBe('');
  });

  it('?login=true&returnTo=<same-origin path> opens login with an href continuation', () => {
    visit('?login=true&returnTo=%2Fdashboard%2Forders%3Fx%3D1');
    render(<AuthQueryListener />);
    const s = useAuthModalStore.getState();
    expect(s.modal).toBe('login');
    expect(s.continueWith).toEqual({ kind: 'href', href: '/dashboard/orders?x=1' });
    expect(window.location.search).toBe('');
  });

  it.each([['//evil.com'], ['https://evil.com'], ['/\\evil.com']])(
    'drops returnTo=%s and opens login with no continuation',
    (bad) => {
      visit(`?login=true&returnTo=${encodeURIComponent(bad)}`);
      render(<AuthQueryListener />);
      const s = useAuthModalStore.getState();
      expect(s.modal).toBe('login');
      expect(s.continueWith).toBeNull();
      expect(window.location.search).toBe('');
    },
  );

  it('?verified=true toasts success and opens login', () => {
    visit('?verified=true');
    render(<AuthQueryListener />);
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: 'Email verified',
      description: 'Sign in to get started.',
    });
    expect(useAuthModalStore.getState().modal).toBe('login');
  });

  it('?auth_error=true toasts an error and opens login', () => {
    visit('?auth_error=true');
    render(<AuthQueryListener />);
    expect(showToast).toHaveBeenCalledWith({
      type: 'error',
      message: 'We couldn’t confirm your email',
      description: 'Request a new link from the sign-in dialog.',
    });
    expect(useAuthModalStore.getState().modal).toBe('login');
  });

  it('?account_deleted=true toasts once and does not open a dialog, even across re-renders', () => {
    visit('?account_deleted=true');
    const { rerender } = render(<AuthQueryListener />);
    rerender(<AuthQueryListener />);
    expect(showToast).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: 'Your account has been deleted',
      description: "We're sorry to see you go.",
    });
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(window.location.search).toBe('');
  });

  it('waits for auth to resolve', () => {
    authState.isLoading = true;
    visit('?login=true');
    const { rerender } = render(<AuthQueryListener />);
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(window.location.search).toBe('?login=true');

    authState.isLoading = false;
    rerender(<AuthQueryListener />);
    expect(useAuthModalStore.getState().modal).toBe('login');
    expect(window.location.search).toBe('');
  });

  it('strips only the handled params', () => {
    visit('?login=true&utm_source=newsletter');
    render(<AuthQueryListener />);
    expect(window.location.search).toBe('?utm_source=newsletter');
  });

  it('does nothing when no handled param is present', () => {
    visit('?q=rods');
    render(<AuthQueryListener />);
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(showToast).not.toHaveBeenCalled();
    expect(window.location.search).toBe('?q=rods');
  });
});

describe('AuthQueryListener — authenticated', () => {
  beforeEach(() => {
    authState.user = { id: 'user-1' };
  });

  it('?login=true shows no dialog and strips the param', () => {
    visit('?login=true');
    render(<AuthQueryListener />);
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(nav.replace).not.toHaveBeenCalled();
    expect(window.location.search).toBe('');
  });

  it('bare ?register=true only strips', () => {
    visit('?register=true');
    render(<AuthQueryListener />);
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it('?register=true&invite=abc routes to the invite page', () => {
    visit('?register=true&invite=abc');
    render(<AuthQueryListener />);
    expect(nav.replace).toHaveBeenCalledWith('/invite/abc');
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('valid returnTo → router.replace(href), with or without login=true', () => {
    visit('?returnTo=%2Fdashboard%2Forders%3Fx%3D1');
    render(<AuthQueryListener />);
    expect(nav.replace).toHaveBeenCalledWith('/dashboard/orders?x=1');

    nav.replace.mockClear();
    visit('?login=true&returnTo=%2Fdashboard%2Fmessages');
    render(<AuthQueryListener />);
    expect(nav.replace).toHaveBeenCalledWith('/dashboard/messages');
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('invalid returnTo is dropped silently', () => {
    visit('?returnTo=https%3A%2F%2Fevil.com');
    render(<AuthQueryListener />);
    expect(nav.replace).not.toHaveBeenCalled();
    expect(window.location.search).toBe('');
  });

  it('?verified=true toasts the confirmed copy only', () => {
    visit('?verified=true');
    render(<AuthQueryListener />);
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: 'Email verified',
      description: 'Your email address is confirmed.',
    });
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('?auth_error=true toasts without a dialog', () => {
    visit('?auth_error=true');
    render(<AuthQueryListener />);
    expect(showToast).toHaveBeenCalledTimes(1);
    expect(useAuthModalStore.getState().modal).toBeNull();
  });
});

describe('AUTH_QUERY_PARAMS', () => {
  it('lists the seven handled params', () => {
    expect([...AUTH_QUERY_PARAMS]).toEqual([
      'login',
      'register',
      'invite',
      'verified',
      'auth_error',
      'account_deleted',
      'returnTo',
    ]);
  });
});
