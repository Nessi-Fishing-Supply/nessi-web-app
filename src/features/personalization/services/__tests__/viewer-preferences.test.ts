// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { STATE_CENTROIDS } from '@/features/personalization/config/state-geo';
import { getViewerLocation, getViewerPreferences } from '../viewer-preferences';

const jar = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === 'nessi_prefs' && jar.value !== undefined ? { name, value: jar.value } : undefined,
  }),
}));

beforeEach(() => {
  jar.value = undefined;
});

describe('getViewerLocation', () => {
  it('is null for a visitor who has not said where they are', async () => {
    expect(await getViewerLocation()).toBeNull();
    jar.value = '2~~~fly~~';
    expect(await getViewerLocation()).toBeNull();
    jar.value = 'garbage';
    expect(await getViewerPreferences()).toBeNull();
    expect(await getViewerLocation()).toBeNull();
  });

  it('measures from the middle of a state picked by hand', async () => {
    jar.value = '2~CO~~fly~~';
    expect(await getViewerLocation()).toEqual({
      state: 'CO',
      ...STATE_CENTROIDS.CO,
      shared: false,
    });
  });

  it('measures from the visitor’s own rough position when they shared it', async () => {
    jar.value = '2~TN~36.2_-86.8~~~';
    expect(await getViewerLocation()).toEqual({ state: 'TN', lat: 36.2, lng: -86.8, shared: true });
  });
});
