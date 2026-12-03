// @vitest-environment node
/**
 * Shops against the real local database, every step through the real route handler with the
 * Supabase server client swapped for a client signed in as a seeded member.
 *
 *   - SS-B8: the owner uploads a shop avatar and hero banner and removes a member.
 *   - SS-B7: ownership transfer to an existing member, to a non-member, declined, and expired;
 *     exactly one owner afterward and the outgoing owner is a Manager.
 *   - The owner membership invariant: creating a shop gives the owner a membership, and the
 *     owner's membership cannot be removed while they own the shop.
 *
 * Skips itself when `.env.local` does not point at a reachable local Supabase, and removes what it
 * created when it finishes.
 *
 *   pnpm vitest run src/features/shops/__tests__/shops.db.test.ts
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SYSTEM_ROLE_IDS } from '@/features/shops/constants/roles';

type LocalEnv = { url: string; key: string; secret: string };

function readLocalEnv(): LocalEnv | null {
  try {
    const text = readFileSync(path.resolve(__dirname, '../../../../.env.local'), 'utf8');
    const get = (name: string) => text.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1]?.trim();
    const url = get('NEXT_PUBLIC_SUPABASE_URL');
    const key = get('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
    const secret = get('SUPABASE_SECRET_KEY');
    if (!url || !key || !secret || !/127\.0\.0\.1|localhost/.test(url)) return null;
    return { url, key, secret };
  } catch {
    return null;
  }
}

const env = readLocalEnv();

async function databaseReachable(): Promise<boolean> {
  if (!env) return false;
  try {
    const res = await fetch(`${env.url}/rest/v1/`, { headers: { apikey: env.key } });
    return res.ok;
  } catch {
    return false;
  }
}

const reachable = await databaseReachable();

const session = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/libs/supabase/server', () => ({ createClient: async () => session.client }));
vi.mock('server-only', () => ({}));

const HANK = { email: 'hank@nessi.test', password: 'password123' }; // owns Ozark Bait & Barrel
const DANA = { email: 'dana@nessi.test', password: 'password123' };
const DEV = { email: 'dev@nessi.test', password: 'password123' };
const PRIYA = { email: 'priya@nessi.test', password: 'password123' };
const OZARK = '66660001-0000-4000-8000-000000000001';

async function signIn(who: { email: string; password: string }) {
  const client = createSupabaseClient(env!.url, env!.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword(who);
  if (error) throw error;
  return { client, id: data.user.id };
}

type Who = Awaited<ReturnType<typeof signIn>>;
const as = (who: Who) => {
  session.client = who.client;
};

function shopRequest(shopId: string, init: { method: string; body?: BodyInit; json?: unknown }) {
  const headers = new Headers({ 'X-Nessi-Context': `shop:${shopId}` });
  let body = init.body;
  if (init.json !== undefined) {
    headers.set('content-type', 'application/json');
    body = JSON.stringify(init.json);
  }
  return new Request('http://localhost/', { method: init.method, headers, body });
}

async function pngFile(name: string, width: number, height: number) {
  const buffer = await sharp({
    create: { width, height, channels: 3, background: { r: 30, g: 90, b: 60 } },
  })
    .png()
    .toBuffer();
  return new File([new Uint8Array(buffer)], name, { type: 'image/png' });
}

describe.skipIf(!reachable)('shops (local database)', () => {
  let admin: SupabaseClient;
  let hank: Who;
  let dana: Who;
  let dev: Who;
  let priya: Who;
  const tempShops: string[] = [];
  const storagePaths: string[] = [];
  // The upload tests write Ozark's avatar/banner URLs and afterAll removes the objects, so the
  // seeded URLs are put back: leaving the row pointing at a deleted object broke Ozark's public
  // page (a 400 banner) after every run.
  let ozarkImages: { avatar_url: string | null; hero_banner_url: string | null } | null = null;

  beforeAll(async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', env!.url);
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', env!.key);
    vi.stubEnv('SUPABASE_SECRET_KEY', env!.secret);
    vi.stubEnv('RESEND_API_KEY', '');

    admin = createSupabaseClient(env!.url, env!.secret, { auth: { persistSession: false } });
    [hank, dana, dev, priya] = await Promise.all([
      signIn(HANK),
      signIn(DANA),
      signIn(DEV),
      signIn(PRIYA),
    ]);
    const { data } = await admin
      .from('shops')
      .select('avatar_url, hero_banner_url')
      .eq('id', OZARK)
      .single();
    ozarkImages = data;
  });

  afterAll(async () => {
    if (!admin) return;
    await admin.from('shop_members').delete().eq('shop_id', OZARK).eq('member_id', priya?.id);
    for (const id of tempShops) {
      await admin.from('shop_ownership_transfers').delete().eq('shop_id', id);
      await admin.from('slugs').delete().eq('entity_type', 'shop').eq('entity_id', id);
      await admin.from('shops').delete().eq('id', id);
    }
    if (storagePaths.length) await admin.storage.from('profile-assets').remove(storagePaths);
    if (ozarkImages) await admin.from('shops').update(ozarkImages).eq('id', OZARK);
  });

  async function roleOf(shopId: string, memberId: string) {
    const { data } = await admin
      .from('shop_members')
      .select('role_id')
      .eq('shop_id', shopId)
      .eq('member_id', memberId)
      .maybeSingle();
    return data?.role_id ?? null;
  }

  async function ownerRows(shopId: string) {
    const { data } = await admin
      .from('shop_members')
      .select('member_id')
      .eq('shop_id', shopId)
      .eq('role_id', SYSTEM_ROLE_IDS.OWNER);
    return (data ?? []).map((r) => r.member_id);
  }

  /** A throwaway shop owned by `owner`; the database adds the owner's membership itself. */
  async function makeShop(owner: Who, members: { who: Who; role: string }[] = []) {
    const slug = `t-shop-${crypto.randomUUID().slice(0, 8)}`;
    const { data, error } = await admin
      .from('shops')
      .insert({ shop_name: `Test ${slug}`, slug, owner_id: owner.id })
      .select('id')
      .single();
    if (error) throw error;
    tempShops.push(data.id);
    for (const m of members) {
      const { error: e } = await admin
        .from('shop_members')
        .insert({ shop_id: data.id, member_id: m.who.id, role_id: m.role });
      if (e) throw e;
    }
    return data.id as string;
  }

  async function requestTransfer(shopId: string, owner: Who, to: Who, expiresInMs = 86_400_000) {
    const token = crypto.randomUUID();
    const { error } = await admin.from('shop_ownership_transfers').insert({
      shop_id: shopId,
      from_member_id: owner.id,
      to_member_id: to.id,
      token,
      expires_at: new Date(Date.now() + expiresInMs).toISOString(),
    });
    if (error) throw error;
    return token;
  }

  // ---------------------------------------------------------------- owner invariant

  it('creating a shop gives its owner an Owner membership', async () => {
    const shopId = await makeShop(dana);
    expect(await ownerRows(shopId)).toEqual([dana.id]);
  });

  it("refuses to remove the owner's membership while they own the shop", async () => {
    const shopId = await makeShop(dana);
    const { error } = await admin
      .from('shop_members')
      .delete()
      .eq('shop_id', shopId)
      .eq('member_id', dana.id);
    expect(error?.message).toMatch(/shop_owner_membership/);
    expect(await ownerRows(shopId)).toEqual([dana.id]);
  });

  // ---------------------------------------------------------------- SS-B8

  it('the owner uploads a shop avatar', async () => {
    const { POST } = await import('@/app/api/shops/avatar/route');
    as(hank);
    const form = new FormData();
    form.append('file', await pngFile('avatar.png', 300, 300));
    form.append('shopId', OZARK);
    const res = await POST(shopRequest(OZARK, { method: 'POST', body: form }));
    expect(res.status).toBe(200);
    expect((await res.json()).url).toContain(`shops/${OZARK}/avatar.webp`);
    storagePaths.push(`shops/${OZARK}/avatar.webp`);
  });

  it('the owner uploads a shop hero banner', async () => {
    const { POST } = await import('@/app/api/shops/hero-banner/route');
    as(hank);
    const form = new FormData();
    form.append('file', await pngFile('banner.png', 1500, 500));
    form.append('shopId', OZARK);
    const res = await POST(shopRequest(OZARK, { method: 'POST', body: form }));
    expect(res.status).toBe(200);
    expect((await res.json()).url).toContain(`shops/${OZARK}/hero-banner.webp`);
    storagePaths.push(`shops/${OZARK}/hero-banner.webp`);
  });

  it('the owner removes a member', async () => {
    await admin
      .from('shop_members')
      .insert({ shop_id: OZARK, member_id: priya.id, role_id: SYSTEM_ROLE_IDS.CONTRIBUTOR });
    const { DELETE } = await import('@/app/api/shops/[id]/members/[memberId]/route');
    as(hank);
    const res = await DELETE(shopRequest(OZARK, { method: 'DELETE' }), {
      params: Promise.resolve({ id: OZARK, memberId: priya.id }),
    });
    expect(res.status).toBe(200);
    expect(await roleOf(OZARK, priya.id)).toBeNull();
  });

  it('the owner cannot remove themselves and gets words, not a database error', async () => {
    const { DELETE } = await import('@/app/api/shops/[id]/members/[memberId]/route');
    as(hank);
    const res = await DELETE(shopRequest(OZARK, { method: 'DELETE' }), {
      params: Promise.resolve({ id: OZARK, memberId: hank.id }),
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error).not.toMatch(/violates|constraint|shop_owner_membership/);
    expect(await roleOf(OZARK, hank.id)).toBe(SYSTEM_ROLE_IDS.OWNER);
  });

  // ---------------------------------------------------------------- SS-B7

  async function accept(token: string, who: Who) {
    const { POST } = await import('@/app/api/shops/ownership-transfer/[token]/accept/route');
    as(who);
    return POST(new Request('http://localhost/', { method: 'POST' }), {
      params: Promise.resolve({ token }),
    });
  }

  it('transfers to an existing member: they become Owner, the old owner a Manager', async () => {
    const shopId = await makeShop(dana, [{ who: dev, role: SYSTEM_ROLE_IDS.CONTRIBUTOR }]);
    const token = await requestTransfer(shopId, dana, dev);

    const res = await accept(token, dev);
    expect(res.status).toBe(200);

    expect(await ownerRows(shopId)).toEqual([dev.id]);
    expect(await roleOf(shopId, dana.id)).toBe(SYSTEM_ROLE_IDS.MANAGER);
    const { data: shop } = await admin.from('shops').select('owner_id').eq('id', shopId).single();
    expect(shop?.owner_id).toBe(dev.id);
  });

  it('transfers to a non-member: they are added as Owner', async () => {
    const shopId = await makeShop(dana);
    const token = await requestTransfer(shopId, dana, dev);

    const res = await accept(token, dev);
    expect(res.status).toBe(200);
    expect(await ownerRows(shopId)).toEqual([dev.id]);
    expect(await roleOf(shopId, dana.id)).toBe(SYSTEM_ROLE_IDS.MANAGER);
  });

  it('a declined transfer changes nothing and cannot then be accepted', async () => {
    const shopId = await makeShop(dana, [{ who: dev, role: SYSTEM_ROLE_IDS.MANAGER }]);
    const token = await requestTransfer(shopId, dana, dev);

    const { POST } = await import('@/app/api/shops/ownership-transfer/[token]/decline/route');
    as(dev);
    const res = await POST(new Request('http://localhost/', { method: 'POST' }), {
      params: Promise.resolve({ token }),
    });
    expect(res.status).toBe(200);

    const { data } = await admin
      .from('shop_ownership_transfers')
      .select('status')
      .eq('token', token)
      .single();
    expect(data?.status).toBe('declined');
    expect(await ownerRows(shopId)).toEqual([dana.id]);

    const again = await accept(token, dev);
    expect(again.status).toBe(404);
    expect(await ownerRows(shopId)).toEqual([dana.id]);
  });

  it('an expired transfer is refused, marked expired, and no longer blocks a new request', async () => {
    const shopId = await makeShop(dana, [{ who: dev, role: SYSTEM_ROLE_IDS.MANAGER }]);
    const token = await requestTransfer(shopId, dana, dev, -60_000);

    const res = await accept(token, dev);
    expect(res.status).toBe(410);
    expect(await ownerRows(shopId)).toEqual([dana.id]);

    // The owner can ask again: the stale request does not hold the one-pending-per-shop slot.
    const { POST } = await import('@/app/api/shops/[id]/ownership/route');
    as(dana);
    const again = await POST(
      shopRequest(shopId, { method: 'POST', json: { newOwnerId: dev.id } }),
      {
        params: Promise.resolve({ id: shopId }),
      },
    );
    expect(again.status).toBe(200);
    const body = await again.json();
    expect(body.expiresAt).toBeTruthy();
  });

  it('reports no pending transfer as an empty answer, not a 404 (SS-P12)', async () => {
    const shopId = await makeShop(dana);
    const { GET } = await import('@/app/api/shops/[id]/ownership-transfer/route');
    as(dana);
    const res = await GET(shopRequest(shopId, { method: 'GET' }), {
      params: Promise.resolve({ id: shopId }),
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toBeNull();
  });

  // ---------------------------------------------------------------- handle reuse (verify-seller #1)

  async function createShopAs(who: Who, slug: string) {
    const { POST } = await import('@/app/api/shops/route');
    as(who);
    const res = await POST(
      new Request('http://localhost/api/shops', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ shopName: `Reuse ${slug}`, slug, ownerId: who.id }),
      }),
    );
    const body = await res.json();
    if (res.status === 201) tempShops.push(body.shop.id);
    return { status: res.status, body };
  }

  async function handleAvailable(slug: string) {
    const { data } = await admin.rpc('check_slug_available', { p_slug: slug });
    return data as boolean;
  }

  it("a deleted shop's handle can be created again, and availability agrees", async () => {
    const slug = `t-reuse-${crypto.randomUUID().slice(0, 8)}`;
    const { checkMemberShopLimit } = await import('@/features/shops/utils/check-member-shop-limit');
    const before = (await checkMemberShopLimit(hank.id)).currentCount;
    const first = await createShopAs(hank, slug);
    expect(first.status).toBe(201);
    expect(await handleAvailable(slug)).toBe(false);

    const { DELETE } = await import('@/app/api/shops/[id]/route');
    as(hank);
    const deleted = await DELETE(shopRequest(first.body.shop.id, { method: 'DELETE' }), {
      params: Promise.resolve({ id: first.body.shop.id }),
    });
    expect(deleted.status).toBe(200);
    expect(await handleAvailable(slug)).toBe(true);
    // A deleted shop no longer counts toward the five-shop limit.
    expect((await checkMemberShopLimit(hank.id)).currentCount).toBe(before);

    const second = await createShopAs(hank, slug);
    expect(second.status).toBe(201);
    expect(second.body.shop.slug).toBe(slug);
    expect(await handleAvailable(slug)).toBe(false);
  });

  it('a handle a live shop or member holds is a 409 with a plain reason, never a 500', async () => {
    const shopTaken = await createShopAs(hank, 'osprey-tackle');
    expect(shopTaken.status).toBe(409);
    expect(shopTaken.body.code).toBe('SLUG_TAKEN');
    expect(shopTaken.body.error).toMatch(/taken/i);

    const memberTaken = await createShopAs(hank, 'hank-brewer');
    expect(memberTaken.status).toBe(409);
    expect(memberTaken.body.code).toBe('SLUG_TAKEN');
  });

  it('no deleted shop still holds a handle in the shared namespace', async () => {
    const { data: deleted } = await admin.from('shops').select('id').not('deleted_at', 'is', null);
    const ids = (deleted ?? []).map((s) => s.id);
    if (ids.length === 0) return;
    const { data: held } = await admin
      .from('slugs')
      .select('slug')
      .eq('entity_type', 'shop')
      .in('entity_id', ids);
    expect(held ?? []).toEqual([]);
  });
});
