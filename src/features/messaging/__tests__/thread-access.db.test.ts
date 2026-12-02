// @vitest-environment node
/**
 * Shop conversations and message writes through the real routes, against the local database:
 *
 *   - a member cannot post a `system` (or any non-text) message through /messages;
 *   - in shop context, a Contributor (no Messaging) cannot list, open or answer the shop's
 *     conversations; a Manager (Messaging) can;
 *   - a message photo comes back as a short-lived signed URL, only to a reader of the thread.
 *
 *   pnpm vitest run src/features/messaging/__tests__/thread-access.db.test.ts
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { NextRequest } from 'next/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SEED, adminClient, localDb, localDbReachable, signInAs } from '@/test-utils/local-db';

const reachable = await localDbReachable();

const session = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/libs/supabase/server', () => ({ createClient: async () => session.client }));

const asShop = (method: string, url: string, body?: unknown, shopId: string | null = null) =>
  new NextRequest(url, {
    method,
    headers: {
      'content-type': 'application/json',
      'X-Nessi-Context': shopId ? `shop:${shopId}` : 'member',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const threadParams = (thread_id: string) => ({ params: Promise.resolve({ thread_id }) });

describe.skipIf(!reachable)('thread access and message writes', () => {
  let admin: SupabaseClient;
  let threadId: string;
  const PHOTO = () => `threads/${threadId}/${crypto.randomUUID()}/photo.webp`;
  let photoPath: string;

  beforeAll(async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', localDb!.url);
    vi.stubEnv('SUPABASE_SECRET_KEY', localDb!.secret);
    admin = adminClient();
    const { data: thread, error } = await admin
      .from('message_threads')
      .insert({ type: 'direct', created_by: SEED.dana.id, shop_id: SEED.ozark })
      .select('id')
      .single();
    if (error) throw error;
    threadId = thread.id;
    const participants = await admin.from('message_thread_participants').insert([
      {
        thread_id: threadId,
        member_id: SEED.dana.id,
        role: 'initiator',
        context_type: 'member',
        context_id: SEED.dana.id,
      },
      {
        thread_id: threadId,
        member_id: SEED.sam.id,
        role: 'recipient',
        context_type: 'shop',
        context_id: SEED.ozark,
      },
    ]);
    if (participants.error) throw participants.error;

    photoPath = PHOTO();
    const upload = await admin.storage
      .from('message-images')
      .upload(photoPath, new Blob([new Uint8Array([82, 73, 70, 70])]), {
        contentType: 'image/webp',
      });
    if (upload.error) throw upload.error;
    const msg = await admin.from('messages').insert({
      thread_id: threadId,
      sender_id: SEED.dana.id,
      content: 'Sent a photo',
      type: 'image',
      metadata: { images: [{ path: photoPath, width: 4, height: 4 }] },
    });
    if (msg.error) throw msg.error;
  });

  afterAll(async () => {
    await admin.storage.from('message-images').remove([photoPath]);
    await admin.from('message_threads').delete().eq('id', threadId);
    vi.unstubAllEnvs();
  });

  async function post(client: SupabaseClient, body: unknown, shopId: string | null = null) {
    session.client = client;
    const { POST } = await import('@/app/api/messaging/threads/[thread_id]/messages/route');
    const url = `http://localhost/api/messaging/threads/${threadId}/messages`;
    return POST(asShop('POST', url, body, shopId), threadParams(threadId));
  }

  async function list(client: SupabaseClient, shopId: string | null = null) {
    session.client = client;
    const { GET } = await import('@/app/api/messaging/threads/[thread_id]/messages/route');
    const url = `http://localhost/api/messaging/threads/${threadId}/messages`;
    return GET(asShop('GET', url, undefined, shopId), threadParams(threadId));
  }

  it('refuses a system message from a member', async () => {
    const dana = (await signInAs(SEED.dana.email)).client;
    const res = await post(dana, { content: 'Nessi: refund issued.', type: 'system' });
    expect(res.status).toBe(400);
    const { data } = await admin
      .from('messages')
      .select('id')
      .eq('thread_id', threadId)
      .eq('type', 'system');
    expect(data).toHaveLength(0);
  });

  it('a Contributor cannot read or answer the shop conversation', async () => {
    const sam = (await signInAs(SEED.sam.email)).client;
    expect((await list(sam, SEED.ozark)).status).toBe(403);
    expect((await list(sam)).status).toBe(403);
    expect((await post(sam, { content: 'Hello from the shop' }, SEED.ozark)).status).toBe(403);
    expect((await post(sam, { content: 'Hello as me' })).status).toBe(403);
  });

  it('a Manager reads it, with each photo as a short-lived signed URL', async () => {
    const earl = (await signInAs(SEED.earl.email)).client;
    const res = await list(earl, SEED.ozark);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      messages: { type: string; metadata: { images?: { url: string; path?: string }[] } }[];
    };
    const image = body.messages.find((m) => m.type === 'image')!.metadata.images![0];
    expect(image.url).toMatch(/\/storage\/v1\/object\/sign\/message-images\/threads\//);
    expect(image.path).toBeUndefined();
    const fetched = await fetch(image.url);
    expect(fetched.status).toBe(200);
    // The public URL no longer serves it.
    const publicUrl = `${localDb!.url}/storage/v1/object/public/message-images/${photoPath}`;
    expect((await fetch(publicUrl)).status).not.toBe(200);
  });
});
