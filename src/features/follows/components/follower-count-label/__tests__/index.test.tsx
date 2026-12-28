/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import FollowerCountLabel from '../index';

const followService = vi.hoisted(() => ({ getFollowerCount: vi.fn() }));
vi.mock('@/features/follows/services/follow', () => followService);

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('FollowerCountLabel', () => {
  it('shows the server count first, then the live count once it loads', async () => {
    followService.getFollowerCount.mockResolvedValue({ count: 642 });
    render(<FollowerCountLabel targetType="shop" targetId="s-1" initialCount={641} />, { wrapper });
    expect(screen.getByText('641 followers')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('642 followers')).toBeInTheDocument());
  });

  it('uses the singular for one follower', () => {
    followService.getFollowerCount.mockReturnValue(new Promise(() => {}));
    render(<FollowerCountLabel targetType="member" targetId="m-1" initialCount={1} />, { wrapper });
    expect(screen.getByText('1 follower')).toBeInTheDocument();
  });
});
