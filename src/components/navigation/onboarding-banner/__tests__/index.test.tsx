/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, act } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import OnboardingBanner from '../index';

const DISMISS_KEY = 'nessi-onboarding-dismissed';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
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

const getMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));

function renderBanner() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <OnboardingBanner />
    </QueryClientProvider>,
  );
}

async function flushQueries() {
  await waitFor(() => expect(getMember).toHaveBeenCalled());
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  sessionStorage.clear();
  nav.pathname = '/';
  authState.user = { id: 'user-1' };
  authState.isLoading = false;
  getMember.mockResolvedValue({ id: 'user-1', onboarding_completed_at: null });
});

describe('OnboardingBanner', () => {
  it('shows a polite status strip for a member whose onboarding is incomplete', async () => {
    renderBanner();
    const status = await screen.findByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent('Finish Setting Up Your Profile');
  });

  it('sends the action to onboarding', async () => {
    renderBanner();
    const action = await screen.findByRole('button', { name: 'Continue Setup' });
    fireEvent.click(action);
    expect(nav.push).toHaveBeenCalledWith('/onboarding');
  });

  it('keeps the dismiss control outside the live region', async () => {
    renderBanner();
    const status = await screen.findByRole('status');
    const close = screen.getByRole('button', { name: 'Dismiss Profile Completion Reminder' });
    expect(status).not.toContainElement(close);
  });

  it('renders nothing once onboarding is complete', async () => {
    getMember.mockResolvedValue({ id: 'user-1', onboarding_completed_at: '2026-01-01T00:00:00Z' });
    renderBanner();
    await flushQueries();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('renders nothing for guests and never asks for the member row', () => {
    authState.user = null;
    renderBanner();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(getMember).not.toHaveBeenCalled();
  });

  it('renders nothing on /onboarding itself', async () => {
    nav.pathname = '/onboarding';
    renderBanner();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('dismissal is persisted to sessionStorage and survives a remount', async () => {
    renderBanner();
    const close = await screen.findByRole('button', {
      name: 'Dismiss Profile Completion Reminder',
    });
    fireEvent.click(close);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(sessionStorage.getItem(DISMISS_KEY)).toBe('true');

    cleanup();
    renderBanner();
    await flushQueries();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('getServerSnapshot renders the not-dismissed state, ignoring sessionStorage', () => {
    // SSR hazard guard: the server has no request-scoped sessionStorage, so
    // getServerSnapshot must be a hard-coded "not dismissed" — never a read of
    // storage — or the server HTML and the client's first paint disagree.
    sessionStorage.setItem(DISMISS_KEY, 'true');
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(['members', 'user-1'], {
      id: 'user-1',
      onboarding_completed_at: null,
    });

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <OnboardingBanner />
      </QueryClientProvider>,
    );

    expect(html).toContain('role="status"');
    expect(html).toContain('Finish Setting Up Your Profile');
  });
});
