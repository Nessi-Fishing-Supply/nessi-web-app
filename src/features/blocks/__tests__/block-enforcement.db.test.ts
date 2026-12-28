// @vitest-environment node
/**
 * A block, against the real local database: once Sam blocks Dev, Dev can neither start a
 * conversation with Sam, nor send in the one they already have, nor make Sam an offer — and Sam
 * cannot keep writing to Dev either. Unblocking restores messaging. The route handlers run with the
 * Supabase server client swapped for one signed in as each member, so row level security is real.
 * Leaves no block behind (one direct Dev–Sam conversation is created once and reused).
 * Skips itself when `.env.local` does not point at a reachable local Supabase.
 *
 *   pnpm vitest run src/features/blocks/__tests__/block-enforcement.db.test.ts
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { localDb, localDbReachable, signInAs as signIn } from '@/test-utils/local-db';

const reachable = await localDbReachable();

const session = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/libs/supabase/server', () => ({ createClient: async () => session.client }));

// Seeded members (audit-density.sql): Sam sells, Dev buys. Sam's own active listing at $99.
const SAM = '55550008-0000-4000-8000-000000000008';
const DEV = '55550007-0000-4000-8000-000000000007';
const SAM_LISTING = 'b0000009-0000-4000-8000-000000000009';

const clients: Record<string, SupabaseClient> = {};

async function signInAs(email: string) {
  if (!clients[email]) clients[email] = (await signIn(email)).client;
  session.client = clients[email];
  return clients[email];
}

const json = (body: unknown) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-Nessi-Context': 'member' },
  body: JSON.stringify(body),
});

async function startThread(withId: string) {
  const { POST } = await import('@/app/api/messaging/threads/route');
  return POST(
    new Request('http://localhost/api/messaging/threads', {
      ...json({
        type: 'direct',
        participantIds: [withId === SAM ? DEV : SAM, withId],
        roles: ['initiator', 'recipient'],
      }),
    }) as never,
  );
}

async function send(threadId: string, content: string) {
  const { POST } = await import('@/app/api/messaging/threads/[thread_id]/messages/route');
  return POST(
    new Request(
      `http://localhost/api/messaging/threads/${threadId}/messages`,
      json({ content }),
    ) as never,
    { params: Promise.resolve({ thread_id: threadId }) },
  );
}

async function getThread(threadId: string) {
  const { GET } = await import('@/app/api/messaging/threads/[thread_id]/route');
  const res = await GET(
    new Request(`http://localhost/api/messaging/threads/${threadId}`, {
      headers: { 'X-Nessi-Context': 'member' },
    }) as never,
    { params: Promise.resolve({ thread_id: threadId }) },
  );
  return (await res.json()) as { can_send?: boolean };
}

async function makeOffer() {
  const { POST } = await import('@/app/api/offers/route');
  return POST(
    new Request(
      'http://localhost/api/offers',
      json({ listingId: SAM_LISTING, sellerId: SAM, amountCents: 8000 }),
    ) as never,
  );
}

async function setBlock(on: boolean) {
  const sam = await signInAs('sam@nessi.test');
  if (on) {
    await sam
      .from('member_blocks')
      .upsert(
        { blocker_id: SAM, blocked_id: DEV },
        { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true },
      );
  } else {
    await sam.from('member_blocks').delete().eq('blocker_id', SAM).eq('blocked_id', DEV);
  }
}

describe.skipIf(!reachable)('a block, enforced', () => {
  let threadId = '';

  beforeAll(() => {
    // Thread and message writes run with the service role, as in the app.
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', localDb!.url);
    vi.stubEnv('SUPABASE_SECRET_KEY', localDb!.secret);
  });

  afterAll(async () => {
    await setBlock(false);
  });

  it('before the block, Dev and Sam have a conversation', async () => {
    await setBlock(false);
    await signInAs('dev@nessi.test');
    const res = await startThread(SAM);
    expect([201, 409]).toContain(res.status);
    threadId = ((await res.json()) as { id: string }).id;
    expect(threadId).toBeTruthy();
  });

  it('once Sam blocks Dev, Dev cannot start a conversation with Sam', async () => {
    await setBlock(true);
    await signInAs('dev@nessi.test');
    expect((await startThread(SAM)).status).toBe(403);
  });

  it('nor send a message in the conversation they already had', async () => {
    await signInAs('dev@nessi.test');
    const res = await send(threadId, 'Hello again');
    expect(res.status).toBe(403);
    // The reason names no one: the blocked side is not told who blocked whom.
    expect(((await res.json()) as { error: string }).error).toBe(
      "You can't send messages in this conversation.",
    );
  });

  it('and the thread tells both sides, before they type, that sending is unavailable', async () => {
    await signInAs('dev@nessi.test');
    expect((await getThread(threadId)).can_send).toBe(false);
    await signInAs('sam@nessi.test');
    expect((await getThread(threadId)).can_send).toBe(false);
  });

  it('nor make Sam an offer', async () => {
    await signInAs('dev@nessi.test');
    const res = await makeOffer();
    expect(res.status).toBe(403);
  });

  it('and Sam, the blocker, cannot keep writing to Dev', async () => {
    await signInAs('sam@nessi.test');
    expect((await send(threadId, 'Still there?')).status).toBe(403);
  });

  it('the blocker sees why they cannot make an offer, before opening the offer sheet', async () => {
    // This time Dev is the blocker: the listing stays visible to him, the offer does not.
    await setBlock(false);
    await signInAs('dev@nessi.test');
    await clients['dev@nessi.test']
      .from('member_blocks')
      .upsert(
        { blocker_id: DEV, blocked_id: SAM },
        { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true },
      );
    try {
      const { loadListingPage } = await import('@/app/(frontend)/listing/[id]/load-listing-page');
      const page = await loadListingPage(SAM_LISTING);
      expect(page?.offersUnavailable).toBe(true);
    } finally {
      await clients['dev@nessi.test']
        .from('member_blocks')
        .delete()
        .eq('blocker_id', DEV)
        .eq('blocked_id', SAM);
    }
  });

  it('unblocking lets them talk again', async () => {
    await setBlock(false);
    await signInAs('dev@nessi.test');
    const res = await startThread(SAM);
    expect([201, 409]).toContain(res.status);
    expect((await getThread(threadId)).can_send).toBe(true);
    const { loadListingPage } = await import('@/app/(frontend)/listing/[id]/load-listing-page');
    expect((await loadListingPage(SAM_LISTING))?.offersUnavailable).toBe(false);
  });
});
