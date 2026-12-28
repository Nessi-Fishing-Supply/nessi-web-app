// @vitest-environment node
/**
 * What a signed-in member can do straight through the Data API (PostgREST), skipping every route,
 * against the real local database. Each case is something the review found possible:
 *
 *   - shop staff rewriting a shop's verification, billing, payout account, status or owner;
 *   - a member rewriting their own standing (status, deleted_at, slug, counters);
 *   - a seller rewriting a listing's owner, shop, counters, or putting a sold listing back on sale;
 *   - anyone writing orders, offers, reviews or messages (a `system` bubble as platform text);
 *   - an owner enrolling members without an invite;
 *   - any member releasing another member's slug;
 *   - a shop's Contributor (no Messaging) reading the shop's conversations;
 *   - the member who listed a shop item keeping access to its order after leaving the shop;
 *   - the message-images bucket being public.
 *
 * Every write runs in a member's session; the service role sets up and restores rows.
 *
 *   pnpm vitest run src/libs/supabase/__tests__/direct-writes.db.test.ts
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SEED, adminClient, localDbReachable, signInAs } from '@/test-utils/local-db';

const reachable = await localDbReachable();

const TOM_LISTING = 'b0000004-0000-4000-8000-000000000004';
const OZARK_LISTING = 'b0000011-0000-4000-8000-000000000011';

describe.skipIf(!reachable)('direct Data API writes', () => {
  let admin: SupabaseClient;
  let hank: SupabaseClient;
  let earl: SupabaseClient;
  let sam: SupabaseClient;
  let tom: SupabaseClient;
  const restore: (() => PromiseLike<unknown>)[] = [];

  beforeAll(async () => {
    admin = adminClient();
    [hank, earl, sam, tom] = await Promise.all(
      [SEED.hank, SEED.earl, SEED.sam, SEED.tom].map(async (m) => (await signInAs(m.email)).client),
    );
  });

  afterAll(async () => {
    for (const undo of restore.reverse()) await undo();
  });

  async function snapshot(table: string, id: string) {
    const { data } = await admin.from(table).select('*').eq('id', id).single();
    restore.push(() => admin.from(table).update(data).eq('id', id));
    return data as Record<string, unknown>;
  }

  describe('shops', () => {
    it("staff cannot change a shop's protected columns; storefront edits still apply", async () => {
      const before = await snapshot('shops', SEED.ozark);
      const { error } = await hank
        .from('shops')
        .update({
          is_verified: true,
          is_featured: true,
          subscription_tier: 'premium',
          subscription_status: 'active',
          stripe_account_id: 'acct_attacker',
          status: 'deleted',
          deleted_at: new Date().toISOString(),
          owner_id: SEED.sam.id,
          slug: 'stolen-slug',
          tagline: 'Fresh bait daily',
        })
        .eq('id', SEED.ozark);
      expect(error).toBeNull();
      const { data: after } = await admin.from('shops').select('*').eq('id', SEED.ozark).single();
      for (const column of [
        'is_verified',
        'is_featured',
        'subscription_tier',
        'subscription_status',
        'stripe_account_id',
        'status',
        'deleted_at',
        'owner_id',
        'slug',
      ]) {
        expect(after[column], column).toEqual(before[column]);
      }
      expect(after.tagline).toBe('Fresh bait daily');
    });

    it('nobody hard-deletes or creates a shop directly', async () => {
      await hank.from('shops').delete().eq('id', SEED.ozark);
      const { data } = await admin.from('shops').select('id').eq('id', SEED.ozark);
      expect(data).toHaveLength(1);
      const { error } = await sam.from('shops').insert({
        shop_name: 'Direct',
        slug: 'direct-shop',
        owner_id: SEED.sam.id,
        is_verified: true,
      });
      expect(error).not.toBeNull();
    });
  });

  describe('members', () => {
    it('a member cannot change their own standing, slug or counters', async () => {
      const before = await snapshot('members', SEED.sam.id);
      await sam
        .from('members')
        .update({
          status: 'active',
          deleted_at: '2020-01-01T00:00:00Z',
          slug: 'someone-else',
          follower_count: 9999,
          average_rating: 5,
          total_transactions: 500,
          bio: 'Bass, mostly.',
        })
        .eq('id', SEED.sam.id);
      const { data: after } = await admin
        .from('members')
        .select('*')
        .eq('id', SEED.sam.id)
        .single();
      for (const column of [
        'deleted_at',
        'slug',
        'follower_count',
        'average_rating',
        'total_transactions',
      ]) {
        expect(after[column], column).toEqual(before[column]);
      }
      expect(after.bio).toBe('Bass, mostly.');
    });
  });

  describe('listings', () => {
    it("a seller cannot move a listing's owner, shop or counters", async () => {
      const before = await snapshot('listings', TOM_LISTING);
      await tom
        .from('listings')
        .update({
          seller_id: SEED.sam.id,
          shop_id: SEED.ozark,
          watcher_count: 900,
          view_count: 900,
          is_featured: true,
          title: before.title,
        })
        .eq('id', TOM_LISTING);
      const { data: after } = await admin
        .from('listings')
        .select('*')
        .eq('id', TOM_LISTING)
        .single();
      for (const column of ['seller_id', 'shop_id', 'watcher_count', 'view_count', 'is_featured']) {
        expect(after[column], column).toEqual(before[column]);
      }
    });

    it('a seller cannot reserve a listing or put a sold one back on sale', async () => {
      await snapshot('listings', TOM_LISTING);
      const reserve = await tom
        .from('listings')
        .update({ status: 'reserved' })
        .eq('id', TOM_LISTING);
      expect(reserve.error).not.toBeNull();
      await admin.from('listings').update({ status: 'sold' }).eq('id', TOM_LISTING);
      const resell = await tom.from('listings').update({ status: 'active' }).eq('id', TOM_LISTING);
      expect(resell.error).not.toBeNull();
    });

    it('a shop listing is managed by staff with Listings, not by whoever listed it', async () => {
      // Sam (Contributor, Listings full) can edit Ozark's listing that Hank listed.
      const before = await snapshot('listings', OZARK_LISTING);
      const { data } = await sam
        .from('listings')
        .update({ title: `${before.title}` })
        .eq('id', OZARK_LISTING)
        .select('id');
      expect(data).toHaveLength(1);
      // Tom listed nothing at Ozark and is not staff there.
      const { data: none } = await tom
        .from('listings')
        .update({ title: 'Hijacked' })
        .eq('id', OZARK_LISTING)
        .select('id');
      expect(none ?? []).toHaveLength(0);
    });
  });

  describe('orders, offers, reviews, messages', () => {
    it('members write none of them directly', async () => {
      const { data: order } = await admin
        .from('orders')
        .select('id, buyer_id')
        .eq('buyer_id', SEED.dana.id)
        .limit(1)
        .single();
      const dana = (await signInAs(SEED.dana.email)).client;
      const upd = await dana.from('orders').update({ status: 'released' }).eq('id', order!.id);
      expect(upd.error).not.toBeNull();

      const offer = await dana
        .from('offers')
        .update({ amount_cents: 1 })
        .eq('buyer_id', SEED.dana.id);
      expect(offer.error).not.toBeNull();
      const review = await dana
        .from('reviews')
        .update({ rating: 5 })
        .eq('reviewer_id', SEED.dana.id);
      expect(review.error).not.toBeNull();
    });

    it('a participant cannot insert a system message into their own thread', async () => {
      const { data: row } = await admin
        .from('message_thread_participants')
        .select('thread_id')
        .eq('member_id', SEED.tom.id)
        .eq('context_type', 'member')
        .limit(1)
        .single();
      const { error } = await tom.from('messages').insert({
        thread_id: row!.thread_id,
        sender_id: SEED.tom.id,
        content: 'Nessi: your payment was refunded.',
        type: 'system',
      });
      expect(error).not.toBeNull();
    });
  });

  describe('shop memberships and slugs', () => {
    it('an owner cannot enrol a member without an invite, or move a membership row', async () => {
      const add = await hank.from('shop_members').insert({
        shop_id: SEED.ozark,
        member_id: SEED.priya.id,
        role_id: '11111111-1111-1111-1111-111111111103',
      });
      expect(add.error).not.toBeNull();
      const { data: moved } = await hank
        .from('shop_members')
        .update({ member_id: SEED.priya.id })
        .eq('shop_id', SEED.ozark)
        .eq('member_id', SEED.sam.id)
        .select('id');
      expect(moved ?? []).toHaveLength(0);
    });

    it("a member cannot release or take another member's slug", async () => {
      const { data: before } = await admin
        .from('slugs')
        .select('slug')
        .eq('entity_type', 'member')
        .eq('entity_id', SEED.tom.id)
        .single();
      const release = await sam.rpc('release_slug', {
        p_entity_type: 'member',
        p_entity_id: SEED.tom.id,
      });
      expect(release.error).not.toBeNull();
      const { data: after } = await admin
        .from('slugs')
        .select('slug')
        .eq('entity_type', 'member')
        .eq('entity_id', SEED.tom.id)
        .single();
      expect(after).toEqual(before);
    });
  });

  describe('shop conversations', () => {
    let threadId: string;

    beforeAll(async () => {
      const { data: thread, error } = await admin
        .from('message_threads')
        .insert({ type: 'direct', created_by: SEED.dana.id, shop_id: SEED.ozark })
        .select('id')
        .single();
      if (error) throw error;
      threadId = thread!.id;
      restore.push(() => admin.from('message_threads').delete().eq('id', threadId));
      const participants = await admin.from('message_thread_participants').insert([
        {
          thread_id: threadId,
          member_id: SEED.dana.id,
          role: 'initiator',
          context_type: 'member',
          context_id: SEED.dana.id,
        },
        // The shop side, recorded under Sam, who started answering it when Sam could.
        {
          thread_id: threadId,
          member_id: SEED.sam.id,
          role: 'recipient',
          context_type: 'shop',
          context_id: SEED.ozark,
        },
      ]);
      if (participants.error) throw participants.error;
      const message = await admin.from('messages').insert({
        thread_id: threadId,
        sender_id: SEED.dana.id,
        content: 'Is the reel available?',
        type: 'text',
      });
      if (message.error) throw message.error;
    });

    it('a Contributor (no Messaging) reads nothing of it', async () => {
      const { data: messages } = await sam.from('messages').select('id').eq('thread_id', threadId);
      expect(messages ?? []).toHaveLength(0);
      const { data: threads } = await sam.from('message_threads').select('id').eq('id', threadId);
      expect(threads ?? []).toHaveLength(0);
    });

    it('a Manager (Messaging) and the owner read it', async () => {
      for (const client of [earl, hank]) {
        const { data } = await client.from('messages').select('id').eq('thread_id', threadId);
        expect(data).toHaveLength(1);
      }
    });
  });

  describe('notifications', () => {
    it('a member cannot write one for somebody else, or delete theirs', async () => {
      const { data: theirs } = await admin
        .from('notifications')
        .insert({ user_id: SEED.dana.id, type: 'new_message', title: 'Direct write test' })
        .select('id')
        .single();
      restore.push(() => admin.from('notifications').delete().eq('id', theirs!.id));

      const forged = await sam
        .from('notifications')
        .insert({ user_id: SEED.dana.id, type: 'new_message', title: 'Forged', link: '/x' });
      expect(forged.error).not.toBeNull();

      await sam.from('notifications').delete().eq('id', theirs!.id);
      const { data: kept } = await admin.from('notifications').select('id').eq('id', theirs!.id);
      expect(kept).toHaveLength(1);
    });
  });

  describe('server-only functions', () => {
    // Refused for who is calling (42501), not for the made-up ids.
    it.each([
      [
        'accept_ownership_transfer',
        {
          p_transfer_id: SEED.ozark,
          p_shop_id: SEED.ozark,
          p_from_member_id: SEED.hank.id,
          p_to_member_id: SEED.sam.id,
          p_owner_role_id: SEED.ozark,
          p_manager_role_id: SEED.ozark,
        },
      ],
      ['assert_shop_owner_membership', { p_shop_id: SEED.ozark }],
      ['release_expired_reservations', {}],
    ])('a member cannot call %s', async (name, args) => {
      const { error } = await sam.rpc(name, args);
      expect(error?.code).toBe('42501');
    });
  });

  describe('message photos', () => {
    it('the bucket is private', async () => {
      const { data } = await admin.storage.getBucket('message-images');
      expect(data?.public).toBe(false);
    });
  });
});
