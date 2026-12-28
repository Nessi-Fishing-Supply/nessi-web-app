import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const revoke = vi.hoisted(() => vi.fn());
vi.mock('@/features/context/utils/handle-context-revocation', () => ({
  handleContextRevocation: revoke,
}));

import { del, get, post } from '@/libs/fetch';
import { FetchError } from '@/libs/fetch-error';
import useContextStore from '@/features/context/stores/context-store';

function respond(status: number, body: unknown) {
  return vi.fn(
    async (_url: string, _init: RequestInit) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      }),
  );
}

describe('fetch wrapper', () => {
  beforeEach(() => {
    revoke.mockReset();
    useContextStore.getState().switchToShop('shop-1', "Kyle's Creek Co.");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    useContextStore.getState().reset();
  });

  // Audit SS-B6: a Contributor was thrown out of the shop because one query their role cannot
  // use (the unread message count) answered 403.
  it('does not revoke the shop context when a member simply lacks a permission', async () => {
    vi.stubGlobal('fetch', respond(403, { error: 'Forbidden', code: 'SHOP_PERMISSION_DENIED' }));

    await expect(get('/api/messaging/unread-count')).rejects.toBeInstanceOf(FetchError);
    expect(revoke).not.toHaveBeenCalled();
  });

  it('does not revoke on a 403 that has nothing to do with shop membership', async () => {
    vi.stubGlobal('fetch', respond(403, { error: 'Only the buyer can do that' }));

    await expect(post('/api/orders/1/accept')).rejects.toBeInstanceOf(FetchError);
    expect(revoke).not.toHaveBeenCalled();
  });

  it('revokes the shop context when the membership itself is gone', async () => {
    vi.stubGlobal('fetch', respond(403, { error: 'Forbidden', code: 'SHOP_ACCESS_REVOKED' }));

    const error = (await get('/api/shops/shop-1/roles').catch((e) => e)) as FetchError;
    expect(error).toBeInstanceOf(FetchError);
    expect(error.code).toBe('SHOP_ACCESS_REVOKED');
    expect(revoke).toHaveBeenCalledTimes(1);
  });

  // Audit SS-B8: shop asset uploads and member removal went out without the context header.
  it('sends the active shop context on FormData uploads and deletes', async () => {
    const fetchMock = respond(200, { url: 'x' });
    vi.stubGlobal('fetch', fetchMock);

    await post('/api/shops/avatar', new FormData());
    await del('/api/shops/shop-1/members/m-1');

    for (const [, init] of fetchMock.mock.calls) {
      expect(new Headers(init?.headers).get('X-Nessi-Context')).toBe('shop:shop-1');
    }
  });
});
