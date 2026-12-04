import { createAdminClient } from '@/libs/supabase/admin';

/**
 * May these two parties trade or talk? One answer for messaging, offers and purchase.
 *
 * A party is a member, or a shop. A block is between members (`member_blocks`), so a party is
 * resolved to the people who answer for it:
 *
 * - a member: themselves;
 * - a shop: its **owner** — the person behind the shop, who receives its money — plus, when a staff
 *   member is acting for the shop right now (answering a message or an offer), **that staff
 *   member**.
 *
 * A block either way between anyone on one side and anyone on the other refuses. So a member who
 * blocked (or was blocked by) a shop's owner can neither buy from, offer to nor message that shop;
 * and a member blocked by one staff member is not served by that staff member, while the rest of
 * the staff may still answer for the shop. A purchase has no acting staff member: only the owner
 * counts.
 *
 * Reads with the service role (the order-creation webhook has no session, and a check made for
 * shop staff concerns blocks that are neither theirs). Only a yes/no leaves this module — never who
 * blocked whom.
 */

type AdminClient = ReturnType<typeof createAdminClient>;

export type TradeParty =
  | { kind: 'member'; memberId: string }
  | { kind: 'shop'; shopId: string; actingMemberId?: string | null };

/** The other side of a listing: its shop when it has one, else the member who listed it. */
export function listingParty(listing: {
  seller_id: string | null;
  shop_id: string | null;
}): TradeParty | null {
  if (listing.shop_id) return { kind: 'shop', shopId: listing.shop_id };
  if (listing.seller_id) return { kind: 'member', memberId: listing.seller_id };
  return null;
}

async function shopOwners(client: AdminClient, shopIds: string[]): Promise<Map<string, string>> {
  const owners = new Map<string, string>();
  const ids = [...new Set(shopIds)];
  if (ids.length === 0) return owners;
  const { data, error } = await client.from('shops').select('id, owner_id').in('id', ids);
  if (error) throw new Error(`Couldn’t read shop owners: ${error.message}`);
  for (const row of data ?? []) if (row.owner_id) owners.set(row.id, row.owner_id);
  return owners;
}

function peopleOf(party: TradeParty, owners: Map<string, string>): string[] {
  if (party.kind === 'member') return [party.memberId];
  return [owners.get(party.shopId), party.actingMemberId].filter(
    (id): id is string => typeof id === 'string' && id.length > 0,
  );
}

/** Every member `memberId` has blocked, or been blocked by, among `others`. */
async function blockedAmong(
  client: AdminClient,
  memberIds: string[],
  others: string[],
): Promise<Set<string>> {
  const blocked = new Set<string>();
  const mine = [...new Set(memberIds)];
  const theirs = [...new Set(others)].filter((id) => !mine.includes(id));
  if (mine.length === 0 || theirs.length === 0) return blocked;
  const a = mine.join(',');
  const b = theirs.join(',');
  const { data, error } = await client
    .from('member_blocks')
    .select('blocker_id, blocked_id')
    .or(
      `and(blocker_id.in.(${a}),blocked_id.in.(${b})),and(blocked_id.in.(${a}),blocker_id.in.(${b}))`,
    );
  if (error) throw new Error(`Couldn’t check blocks: ${error.message}`);
  for (const row of data ?? []) {
    blocked.add(theirs.includes(row.blocker_id) ? row.blocker_id : row.blocked_id);
  }
  return blocked;
}

/**
 * Which of `targets` the party `self` may NOT trade with, by key. One query for shop owners and
 * one for blocks, whatever the number of targets (a cart, a checkout).
 */
export async function tradeBlockedKeys(
  self: TradeParty,
  targets: { key: string; party: TradeParty | null }[],
  client: AdminClient = createAdminClient(),
): Promise<Set<string>> {
  const shopIds = [self, ...targets.map((t) => t.party)]
    .filter((p): p is Extract<TradeParty, { kind: 'shop' }> => p?.kind === 'shop')
    .map((p) => p.shopId);
  const owners = await shopOwners(client, shopIds);
  const mine = peopleOf(self, owners);
  const theirsByKey = targets.map((t) => ({
    key: t.key,
    people: t.party ? peopleOf(t.party, owners) : [],
  }));
  const blocked = await blockedAmong(
    client,
    mine,
    theirsByKey.flatMap((t) => t.people),
  );
  const keys = new Set<string>();
  for (const t of theirsByKey) if (t.people.some((id) => blocked.has(id))) keys.add(t.key);
  return keys;
}

/**
 * The member a listing answers to for a block: its shop's owner when it has a shop (whoever on the
 * staff typed it in), else the member who listed it. Null for a shop that no longer exists.
 */
export async function listingAnswererServer(
  listing: { seller_id: string | null; shop_id: string | null },
  client: AdminClient = createAdminClient(),
): Promise<string | null> {
  if (!listing.shop_id) return listing.seller_id;
  return (await shopOwners(client, [listing.shop_id])).get(listing.shop_id) ?? null;
}

/** True when the two parties may trade or talk: no block either way between their people. */
export async function mayTradeServer(
  a: TradeParty,
  b: TradeParty,
  client?: AdminClient,
): Promise<boolean> {
  const blocked = await tradeBlockedKeys(a, [{ key: 'b', party: b }], client);
  return !blocked.has('b');
}

/** The listings, by id, that `memberId` may not buy (a block either way with the other side). */
export async function blockedListingIdsForBuyer(
  memberId: string,
  listings: { id: string; seller_id: string | null; shop_id: string | null }[],
  client?: AdminClient,
): Promise<Set<string>> {
  if (listings.length === 0) return new Set();
  return tradeBlockedKeys(
    { kind: 'member', memberId },
    listings.map((l) => ({ key: l.id, party: listingParty(l) })),
    client,
  );
}

/**
 * The order statuses that keep a conversation open through a block: money is in escrow and the
 * two still have to finish the sale (ship, collect, verify, or settle a problem report).
 */
export const UNFINISHED_ORDER_STATUSES = [
  'paid',
  'shipped',
  'delivered',
  'verification',
  'disputed',
] as const;

type ThreadParticipant = { member_id: string; context_type: string; context_id: string };

/** The other side of a thread. Who will answer for a shop is not known yet: its owner counts. */
function partyOfParticipant(p: ThreadParticipant): TradeParty {
  if (p.context_type === 'shop') return { kind: 'shop', shopId: p.context_id };
  return { kind: 'member', memberId: p.member_id };
}

export type ThreadAccess =
  /** No block: the conversation is open as usual. */
  | { state: 'open' }
  /** A block, but an unfinished order between the two: text and photos about it only. */
  | { state: 'order_only' }
  /** A block and no unfinished order: nothing more can be sent. */
  | { state: 'closed' };

/**
 * Whether `actorId`, acting as `actorContext`, may send in a thread with these participants. A
 * block closes the conversation — unless it is a direct conversation between the buyer and seller
 * of an order that is not finished yet, which stays open for that order (see the orders CLAUDE.md).
 */
export async function threadAccessServer(input: {
  actorId: string;
  actorContext: { type: 'member' } | { type: 'shop'; shopId: string };
  threadType: string | null;
  participants: ThreadParticipant[];
  client?: AdminClient;
}): Promise<ThreadAccess> {
  const client = input.client ?? createAdminClient();
  const { actorId, actorContext, participants } = input;
  const isMine = (p: ThreadParticipant) =>
    actorContext.type === 'shop'
      ? p.context_type === 'shop' && p.context_id === actorContext.shopId
      : p.context_type === 'member' && p.member_id === actorId;
  const others = participants.filter((p) => !isMine(p));
  if (others.length === 0) return { state: 'open' };

  const self: TradeParty =
    actorContext.type === 'shop'
      ? { kind: 'shop', shopId: actorContext.shopId, actingMemberId: actorId }
      : { kind: 'member', memberId: actorId };
  const blocked = await tradeBlockedKeys(
    self,
    others.map((p, i) => ({ key: String(i), party: partyOfParticipant(p) })),
    client,
  );
  if (blocked.size === 0) return { state: 'open' };

  // Only the two-party direct conversation between an order's buyer and its seller (member or
  // shop) carries an order; offer and inquiry threads stay closed.
  if (input.threadType !== 'direct' || others.length !== 1) return { state: 'closed' };
  const other = others[0];
  const sides = [
    actorContext.type === 'shop'
      ? { type: 'shop' as const, id: actorContext.shopId }
      : { type: 'member' as const, id: actorId },
    other.context_type === 'shop'
      ? { type: 'shop' as const, id: other.context_id }
      : { type: 'member' as const, id: other.member_id },
  ];
  return (await hasUnfinishedOrderBetween(client, sides[0], sides[1]))
    ? { state: 'order_only' }
    : { state: 'closed' };
}

type Side = { type: 'member' | 'shop'; id: string };

/** An unfinished order where one side bought from the other (a member buys; a member or shop sells). */
export async function hasUnfinishedOrderBetween(
  client: AdminClient,
  a: Side,
  b: Side,
): Promise<boolean> {
  for (const [buyer, seller] of [
    [a, b],
    [b, a],
  ] as const) {
    if (buyer.type !== 'member') continue;
    let query = client
      .from('orders')
      .select('id')
      .eq('buyer_id', buyer.id)
      .in('status', [...UNFINISHED_ORDER_STATUSES])
      .limit(1);
    query =
      seller.type === 'shop'
        ? query.eq('shop_id', seller.id)
        : query.eq('seller_id', seller.id).is('shop_id', null);
    const { data, error } = await query;
    if (error) throw new Error(`Couldn’t read orders: ${error.message}`);
    if ((data ?? []).length > 0) return true;
  }
  return false;
}

/** `threadAccessServer` for a thread by id (its type and participants read with the service role). */
export async function threadAccessByIdServer(
  threadId: string,
  actorId: string,
  actorContext: { type: 'member' } | { type: 'shop'; shopId: string },
): Promise<ThreadAccess> {
  const client = createAdminClient();
  const [{ data: thread }, { data: participants, error }] = await Promise.all([
    client.from('message_threads').select('type').eq('id', threadId).maybeSingle(),
    client
      .from('message_thread_participants')
      .select('member_id, context_type, context_id')
      .eq('thread_id', threadId),
  ]);
  if (error) throw new Error(`Couldn’t read thread participants: ${error.message}`);
  return threadAccessServer({
    actorId,
    actorContext,
    threadType: thread?.type ?? null,
    participants: participants ?? [],
    client,
  });
}
