// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/libs/supabase/client', () => ({
  createClient: vi.fn(),
}));

vi.mock('@/libs/fetch', () => ({
  post: vi.fn(),
}));

import { post } from '@/libs/fetch';
import { mockChain } from '@/test-utils/supabase-mock';
import {
  getMember,
  getMemberBySlug,
  updateMember,
  checkSlugAvailable,
  completeOnboarding,
} from '../member';

const mockMember = {
  id: 'user-123',
  first_name: 'Jane',
  last_name: 'Doe',
  slug: 'jane-doe-1234',
  bio: null,
  avatar_url: null,
  is_seller: false,
  onboarding_completed_at: null,
  home_state: null,
  primary_species: null,
  primary_technique: null,
  years_fishing: null,
  notification_preferences: null,
  deleted_at: null,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  stripe_account_id: null,
  is_stripe_connected: false,
  stripe_onboarding_status: null,
  average_rating: null,
  review_count: 0,
  total_transactions: 0,
  last_seen_at: null,
  response_time_hours: null,
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('getMember', () => {
  it('returns a member on success', async () => {
    const c = mockChain(['from', 'select', 'eq', 'single'], { data: mockMember, error: null });

    const result = await getMember('user-123');

    expect(result).toEqual(mockMember);
    expect(c.from).toHaveBeenCalledWith('members');
    expect(c.select).toHaveBeenCalledWith('*');
    expect(c.eq).toHaveBeenCalledWith('id', 'user-123');
  });

  it('returns null when member is not found (PGRST116)', async () => {
    mockChain(['from', 'select', 'eq', 'single'], {
      data: null,
      error: { code: 'PGRST116', message: 'Row not found' },
    });

    await expect(getMember('nonexistent-user')).resolves.toBeNull();
  });

  it('throws an error on unexpected Supabase error', async () => {
    mockChain(['from', 'select', 'eq', 'single'], {
      data: null,
      error: { code: '500', message: 'Database error' },
    });

    await expect(getMember('user-123')).rejects.toThrow('Failed to fetch member: Database error');
  });
});

describe('getMemberBySlug', () => {
  it('returns a member on success', async () => {
    const c = mockChain(['from', 'select', 'eq', 'is', 'single'], {
      data: mockMember,
      error: null,
    });

    const result = await getMemberBySlug('jane-doe-1234');

    expect(result).toEqual(mockMember);
    expect(c.from).toHaveBeenCalledWith('members');
    expect(c.select).toHaveBeenCalledWith('*');
    expect(c.eq).toHaveBeenCalledWith('slug', 'jane-doe-1234');
    expect(c.is).toHaveBeenCalledWith('deleted_at', null);
  });

  it('returns null when no member matches the slug (PGRST116)', async () => {
    mockChain(['from', 'select', 'eq', 'is', 'single'], {
      data: null,
      error: { code: 'PGRST116', message: 'Row not found' },
    });

    await expect(getMemberBySlug('nonexistent-slug')).resolves.toBeNull();
  });

  it('throws an error on unexpected Supabase error', async () => {
    mockChain(['from', 'select', 'eq', 'is', 'single'], {
      data: null,
      error: { code: '500', message: 'Connection failed' },
    });

    await expect(getMemberBySlug('jane-doe-1234')).rejects.toThrow(
      'Failed to fetch member by slug: Connection failed',
    );
  });
});

describe('updateMember', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('routes text fields through API and returns updated member', async () => {
    const updatedMember = { ...mockMember, bio: 'I love fishing' };
    vi.mocked(post).mockResolvedValueOnce(updatedMember);

    const result = await updateMember('user-123', { bio: 'I love fishing' });

    expect(result).toEqual(updatedMember);
    expect(post).toHaveBeenCalledWith('/api/members/profile', { bio: 'I love fishing' });
  });

  it('uses direct Supabase for non-text fields', async () => {
    const updatedMember = { ...mockMember, home_state: 'TX' };
    const c = mockChain(['from', 'update', 'eq', 'select', 'single'], {
      data: updatedMember,
      error: null,
    });

    const result = await updateMember('user-123', { home_state: 'TX' });

    expect(result).toEqual(updatedMember);
    expect(c.from).toHaveBeenCalledWith('members');
    expect(c.update).toHaveBeenCalledWith({ home_state: 'TX' });
    expect(c.eq).toHaveBeenCalledWith('id', 'user-123');
    expect(post).not.toHaveBeenCalled();
  });

  it('throws when API call fails for text fields', async () => {
    vi.mocked(post).mockRejectedValueOnce(new Error('Update rejected'));

    await expect(updateMember('user-123', { bio: 'I love fishing' })).rejects.toThrow(
      'Update rejected',
    );
  });

  it('throws when Supabase fails for non-text fields', async () => {
    mockChain(['from', 'update', 'eq', 'select', 'single'], {
      data: null,
      error: { message: 'Update rejected' },
    });

    await expect(updateMember('user-123', { home_state: 'TX' })).rejects.toThrow(
      'Failed to update member: Update rejected',
    );
  });
});

describe('checkSlugAvailable', () => {
  it('returns true when the slug is available', async () => {
    const c = mockChain(['rpc'], { data: true, error: null });

    const result = await checkSlugAvailable('new-unique-slug');

    expect(result).toBe(true);
    expect(c.rpc).toHaveBeenCalledWith('check_slug_available', { p_slug: 'new-unique-slug' });
  });

  it('returns false when the slug is already taken', async () => {
    mockChain(['rpc'], { data: false, error: null });

    await expect(checkSlugAvailable('taken-slug')).resolves.toBe(false);
  });

  it('throws an error when the RPC call fails', async () => {
    mockChain(['rpc'], { data: null, error: { message: 'RPC function not found' } });

    await expect(checkSlugAvailable('some-slug')).rejects.toThrow(
      'Failed to check slug availability: RPC function not found',
    );
  });
});

describe('completeOnboarding', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2024-06-15T12:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('calls updateMember with onboarding_completed_at set to current ISO timestamp', async () => {
    const completedMember = {
      ...mockMember,
      onboarding_completed_at: '2024-06-15T12:00:00.000Z',
    };
    const c = mockChain(['from', 'update', 'eq', 'select', 'single'], {
      data: completedMember,
      error: null,
    });

    const result = await completeOnboarding('user-123');

    expect(result).toEqual(completedMember);
    expect(c.update).toHaveBeenCalledWith({
      onboarding_completed_at: '2024-06-15T12:00:00.000Z',
    });
    expect(c.eq).toHaveBeenCalledWith('id', 'user-123');
  });
});
