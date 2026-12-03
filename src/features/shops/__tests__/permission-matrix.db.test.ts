// @vitest-environment node
/**
 * The permission matrix, as each seeded role, against the real routes (audit SS-B6).
 *
 * For every role in Ozark Bait & Barrel (hank Owner, earl Manager, sam Contributor) and every
 * shop route, the route must allow exactly what the Roles page shows that role: the permission
 * levels are read from `shop_roles`, the same rows GET /api/shops/[id]/roles returns to the page.
 * Each probe sends a request the route will reject AFTER its permission check (an empty body, a
 * member who is not there), so "allowed" is any answer but 403 and nothing is changed.
 *
 * A refusal must also say it is a refusal of one action (SHOP_PERMISSION_DENIED), never that the
 * member's access is gone (SHOP_ACCESS_REVOKED): the client ends the shop context only on that.
 *
 * Then Sales scoping (SS-S17) and answering a shop's offer as staff.
 *
 *   pnpm vitest run src/features/shops/__tests__/permission-matrix.db.test.ts
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js';
import { NextRequest } from 'next/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { meetsLevel } from '@/features/shops/utils/check-permission';
import type {
  ShopPermissionFeature,
  ShopPermissionLevel,
  ShopPermissions,
} from '@/features/shops/types/permissions';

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

const OZARK = '66660001-0000-4000-8000-000000000001';
const ROLES = [
  { slug: 'owner', email: 'hank@nessi.test' },
  { slug: 'manager', email: 'earl@nessi.test' },
  { slug: 'contributor', email: 'sam@nessi.test' },
] as const;

async function signIn(email: string) {
  const client = createSupabaseClient(env!.url, env!.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password: 'password123' });
  if (error) throw error;
  return { client, id: data.user.id };
}

type Who = Awaited<ReturnType<typeof signIn>>;

function shopReq(method: string, body?: BodyInit | object, contextShop = OZARK) {
  const headers = new Headers({ 'X-Nessi-Context': `shop:${contextShop}` });
  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers.set('content-type', 'application/json');
    payload = JSON.stringify(body);
  }
  return new NextRequest('http://localhost/', { method, headers, body: payload });
}

const id = { params: Promise.resolve({ id: OZARK }) };
const NOBODY = '00000000-0000-4000-8000-0000000000ff';

/** One row per guarded action: the permission the Roles page says it needs, and a harmless probe. */
const PROBES: {
  action: string;
  feature: ShopPermissionFeature;
  level: ShopPermissionLevel;
  call: () => Promise<Response>;
}[] = [
  {
    action: 'see roles',
    feature: 'members',
    level: 'view',
    call: async () => (await import('@/app/api/shops/[id]/roles/route')).GET(shopReq('GET'), id),
  },
  {
    action: 'see invites',
    feature: 'members',
    level: 'view',
    call: async () => (await import('@/app/api/shops/[id]/invites/route')).GET(shopReq('GET'), id),
  },
  {
    action: 'invite a member',
    feature: 'members',
    level: 'full',
    call: async () =>
      (await import('@/app/api/shops/[id]/invites/route')).POST(shopReq('POST', {}), id),
  },
  {
    action: "change a member's role",
    feature: 'members',
    level: 'full',
    call: async () =>
      (await import('@/app/api/shops/[id]/members/[memberId]/role/route')).PATCH(
        shopReq('PATCH', {}),
        { params: Promise.resolve({ id: OZARK, memberId: NOBODY }) },
      ),
  },
  {
    action: 'remove a member',
    feature: 'members',
    level: 'full',
    call: async () =>
      (await import('@/app/api/shops/[id]/members/[memberId]/route')).DELETE(shopReq('DELETE'), {
        params: Promise.resolve({ id: OZARK, memberId: NOBODY }),
      }),
  },
  {
    action: 'start an ownership transfer',
    feature: 'members',
    level: 'full',
    call: async () =>
      (await import('@/app/api/shops/[id]/ownership/route')).POST(shopReq('POST', {}), id),
  },
  {
    action: 'see a pending transfer',
    feature: 'members',
    level: 'view',
    call: async () =>
      (await import('@/app/api/shops/[id]/ownership-transfer/route')).GET(shopReq('GET'), id),
  },
  {
    action: 'cancel a transfer',
    feature: 'members',
    level: 'full',
    call: async () =>
      (await import('@/app/api/shops/[id]/ownership-transfer/route')).DELETE(shopReq('DELETE'), id),
  },
  {
    action: 'upload the shop photo',
    feature: 'shop_settings',
    level: 'full',
    call: async () =>
      (await import('@/app/api/shops/avatar/route')).POST(shopReq('POST', new FormData())),
  },
  {
    action: 'upload the shop banner',
    feature: 'shop_settings',
    level: 'full',
    call: async () =>
      (await import('@/app/api/shops/hero-banner/route')).POST(shopReq('POST', new FormData())),
  },
  {
    action: 'edit the shop profile',
    feature: 'shop_settings',
    level: 'full',
    call: async () =>
      (await import('@/app/api/shops/[id]/profile/route')).PATCH(shopReq('PATCH', {}), id),
  },
  {
    action: 'change the shop handle',
    feature: 'shop_settings',
    level: 'full',
    call: async () => (await import('@/app/api/shops/slug/route')).POST(shopReq('POST', {})),
  },
  {
    action: 'read the shop inbox',
    feature: 'messaging',
    level: 'view',
    call: async () => (await import('@/app/api/messaging/threads/route')).GET(shopReq('GET')),
  },
  {
    action: 'count unread shop messages',
    feature: 'messaging',
    level: 'view',
    call: async () => (await import('@/app/api/messaging/unread-count/route')).GET(shopReq('GET')),
  },
  {
    action: "see the shop's sales",
    feature: 'orders',
    level: 'view',
    call: async () => (await import('@/app/api/orders/seller/route')).GET(shopReq('GET')),
  },
  {
    action: "see the shop's payouts",
    feature: 'orders',
    level: 'view',
    call: async () => (await import('@/app/api/stripe/earnings/route')).GET(shopReq('GET')),
  },
  {
    action: "see the shop's listings",
    feature: 'listings',
    level: 'view',
    call: async () => (await import('@/app/api/listings/seller/route')).GET(shopReq('GET')),
  },
];

describe.skipIf(!reachable)('shop permission matrix (local database)', () => {
  let admin: SupabaseClient;
  const people = new Map<string, Who>();
  const permissionsBySlug = new Map<string, ShopPermissions>();
  const created = { threadIds: [] as string[] };

  beforeAll(async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', env!.url);
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', env!.key);
    vi.stubEnv('SUPABASE_SECRET_KEY', env!.secret);
    vi.stubEnv('RESEND_API_KEY', '');
    vi.spyOn(console, 'error').mockImplementation(() => {});

    admin = createSupabaseClient(env!.url, env!.secret, { auth: { persistSession: false } });
    for (const r of ROLES) people.set(r.slug, await signIn(r.email));

    // The seeded roles must be what this test thinks they are.
    for (const r of ROLES) {
      const { data } = await admin
        .from('shop_members')
        .select('shop_roles(slug, permissions)')
        .eq('shop_id', OZARK)
        .eq('member_id', people.get(r.slug)!.id)
        .single();
      const role = data?.shop_roles as unknown as { slug: string; permissions: ShopPermissions };
      expect(role?.slug, `${r.email} must be the ${r.slug} of Ozark`).toBe(r.slug);
      permissionsBySlug.set(r.slug, role.permissions);
    }
  });

  afterAll(async () => {
    if (!admin) return;
    for (const threadId of created.threadIds) {
      await admin.from('offers').delete().eq('thread_id', threadId);
      await admin.from('messages').delete().eq('thread_id', threadId);
      await admin.from('message_thread_participants').delete().eq('thread_id', threadId);
      await admin.from('message_threads').delete().eq('id', threadId);
    }
  });

  for (const r of ROLES) {
    for (const probe of PROBES) {
      it(`${r.slug}: ${probe.action}`, async () => {
        session.client = people.get(r.slug)!.client;
        const permissions = permissionsBySlug.get(r.slug)!;
        const allowed = r.slug === 'owner' || meetsLevel(permissions, probe.feature, probe.level);

        const res = await probe.call();
        const body = await res.json().catch(() => null);

        if (allowed) {
          expect(res.status, JSON.stringify(body)).not.toBe(403);
        } else {
          expect(res.status, JSON.stringify(body)).toBe(403);
          expect(body?.code).toBe('SHOP_PERMISSION_DENIED');
        }
      });
    }
  }

  // ------------------------------------------------------------------ SS-S17

  it("Sales in shop context lists only the shop's orders; member context only personal ones", async () => {
    const { GET } = await import('@/app/api/orders/seller/route');
    const hank = people.get('owner')!;
    session.client = hank.client;

    const shopRes = await GET(shopReq('GET'));
    const shopOrders = (await shopRes.json()) as { shop_id: string | null }[];
    expect(shopRes.status).toBe(200);
    expect(shopOrders.length).toBeGreaterThan(0);
    expect(shopOrders.every((o) => o.shop_id === OZARK)).toBe(true);

    const memberReq = new NextRequest('http://localhost/', {
      headers: { 'X-Nessi-Context': 'member' },
    });
    const memberOrders = (await (await GET(memberReq)).json()) as { shop_id: string | null }[];
    expect(memberOrders.every((o) => o.shop_id === null)).toBe(true);

    // A Manager (Orders: full) sees the same shop orders the owner does.
    session.client = people.get('manager')!.client;
    const managerOrders = (await (await GET(shopReq('GET'))).json()) as unknown[];
    expect(managerOrders.length).toBe(shopOrders.length);
  });

  // ------------------------------------------------------------------ verify-seller #4

  it("every staff member with Listings sees the shop's listings, whoever listed them", async () => {
    const { GET } = await import('@/app/api/listings/seller/route');
    const { count } = await admin
      .from('listings')
      .select('id', { count: 'exact', head: true })
      .eq('shop_id', OZARK)
      .is('deleted_at', null);
    expect(count).toBeGreaterThan(0);

    for (const slug of ['owner', 'manager', 'contributor'] as const) {
      session.client = people.get(slug)!.client;
      const res = await GET(shopReq('GET'));
      const rows = (await res.json()) as { shop_id: string | null }[];
      expect(res.status, slug).toBe(200);
      expect(rows.length, slug).toBe(count);
      expect(rows.every((l) => l.shop_id === OZARK)).toBe(true);
    }
  });

  // ------------------------------------------------------------------ shop offers

  it('staff with Pricing answer an offer made to the shop; a Contributor cannot', async () => {
    const hank = people.get('owner')!;
    const buyer = await signIn('dev@nessi.test');
    const { data: listing } = await admin
      .from('listings')
      .select('id, price_cents')
      .eq('shop_id', OZARK)
      .eq('status', 'active')
      .is('deleted_at', null)
      .limit(1)
      .single();
    expect(listing).toBeTruthy();

    const { data: thread } = await admin
      .from('message_threads')
      .insert({ type: 'offer', created_by: buyer.id, listing_id: listing!.id, shop_id: OZARK })
      .select('id')
      .single();
    created.threadIds.push(thread!.id);
    await admin.from('message_thread_participants').insert([
      {
        thread_id: thread!.id,
        member_id: buyer.id,
        role: 'buyer',
        context_type: 'member',
        context_id: buyer.id,
      },
      {
        thread_id: thread!.id,
        member_id: hank.id,
        role: 'seller',
        context_type: 'shop',
        context_id: OZARK,
      },
    ]);
    const { data: offer, error } = await admin
      .from('offers')
      .insert({
        thread_id: thread!.id,
        listing_id: listing!.id,
        buyer_id: buyer.id,
        seller_id: hank.id,
        offered_by: buyer.id,
        amount_cents: Math.max(100, Math.floor(listing!.price_cents * 0.9)),
        expires_at: new Date(Date.now() + 86_400_000).toISOString(),
      })
      .select('id')
      .single();
    expect(error).toBeNull();

    const { POST: decline } = await import('@/app/api/offers/[id]/decline/route');
    const params = { params: Promise.resolve({ id: offer!.id }) };

    session.client = people.get('contributor')!.client;
    // Not a party and no Pricing: to them the offer does not exist.
    const refused = await decline(shopReq('POST', {}), params);
    expect([403, 404]).toContain(refused.status);
    const { data: still } = await admin
      .from('offers')
      .select('status')
      .eq('id', offer!.id)
      .single();
    expect(still?.status).toBe('pending');

    session.client = people.get('manager')!.client;
    const answered = await decline(shopReq('POST', {}), params);
    expect(answered.status, JSON.stringify(await answered.clone().json())).toBe(200);
    const { data: after } = await admin
      .from('offers')
      .select('status')
      .eq('id', offer!.id)
      .single();
    expect(after?.status).toBe('declined');
  });
});
