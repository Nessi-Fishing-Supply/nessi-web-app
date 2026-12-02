/**
 * Proves account deletion against the local stack (pnpm tsx --env-file=.env.local <file>):
 *  1. dry runs (deleteUser stubbed) for seeded members print who is blocked and why — no writes;
 *  2. a throwaway seller with a completed sale, an unsold listing and an in-flight purchase is
 *     refused, then, once the purchase completes, deleted: the order survives with seller null.
 */
import { createAdminClient } from '@/libs/supabase/admin';
import { deleteAccount } from '@/features/auth/services/account-deletion';
import { createAccountDeletionRepo } from '@/features/auth/services/account-deletion-repo';

const admin = createAdminClient();
const check = (c: unknown, l: string) => {
  console.log(`${c ? 'PASS' : 'FAIL'}  ${l}`);
  if (!c) process.exitCode = 1;
};

async function dryRun(id: string, name: string) {
  const repo = createAccountDeletionRepo(admin);
  let reached = false;
  const result = await deleteAccount(
    { ...repo, deleteUser: async () => ((reached = true), { error: 'dry run' }) },
    id,
  );
  const summary =
    !result.ok && result.reason === 'BLOCKED'
      ? `blocked: ${result.blockers.shops.length} shop(s), ${result.blockers.orders.length} order(s) ${JSON.stringify(result.blockers.orders.slice(0, 2))}`
      : `would delete (reached deleteUser: ${reached})`;
  console.log(`DRY   ${name}: ${summary}`);
}

async function main() {
  await dryRun('55550002-0000-4000-8000-000000000002', 'Lucia (shop + open orders)');
  await dryRun('11111111-1111-1111-1111-111111111111', 'Dana (sold 4, no shop)');

  const { data: buyerList } = await admin.from('members').select('id').limit(1);
  const buyerId = buyerList![0].id;
  const { data: created } = await admin.auth.admin.createUser({
    email: `del-proof-${Date.now()}@nessi.test`,
    password: 'Str0ngPass1',
    email_confirm: true,
    user_metadata: { firstName: 'Del', lastName: 'Proof' },
  });
  const sellerId = created.user!.id;
  const base = {
    seller_id: sellerId,
    member_id: sellerId,
    category: 'reels',
    condition: 'good',
    price_cents: 5000,
  } as const;
  const { data: sold } = await admin
    .from('listings')
    .insert({ ...base, title: 'Proof sold reel', status: 'sold' })
    .select('id')
    .single();
  const { data: unsold } = await admin
    .from('listings')
    .insert({ ...base, title: 'Proof unsold reel', status: 'active' })
    .select('id')
    .single();
  const order = {
    listing_id: sold!.id,
    buyer_id: buyerId,
    buyer_email: 'b@nessi.test',
    seller_id: sellerId,
    amount_cents: 5000,
    nessi_fee_cents: 300,
    stripe_payment_intent_id: `pi_proof_${Date.now()}`,
  };
  const { data: o } = await admin
    .from('orders')
    .insert({ ...order, status: 'shipped' })
    .select('id')
    .single();

  const repo = createAccountDeletionRepo(admin);
  const refused = await deleteAccount(repo, sellerId);
  check(
    !refused.ok && refused.reason === 'BLOCKED' && refused.blockers.orders[0]?.id === o!.id,
    'refused while the sale is shipped, naming that order',
  );
  const { data: still } = await admin
    .from('listings')
    .select('status, deleted_at')
    .eq('id', unsold!.id)
    .single();
  check(
    still?.status === 'active' && !still.deleted_at,
    'refusal touched nothing (unsold listing still active)',
  );

  await admin
    .from('orders')
    .update({ status: 'released', escrow_status: 'released' })
    .eq('id', o!.id);
  const done = await deleteAccount(repo, sellerId);
  check(done.ok, `deleted once the order completed (${JSON.stringify(done)})`);
  const { data: after } = await admin
    .from('orders')
    .select('seller_id, amount_cents, listing_id')
    .eq('id', o!.id)
    .single();
  check(
    after && after.seller_id === null && after.amount_cents === 5000,
    'order survives, seller_id null ("Former member")',
  );
  const { data: l1 } = await admin
    .from('listings')
    .select('status, deleted_at, seller_id')
    .eq('id', sold!.id)
    .single();
  const { data: l2 } = await admin
    .from('listings')
    .select('status, deleted_at')
    .eq('id', unsold!.id)
    .single();
  check(
    l1?.status === 'sold' && l1.deleted_at && l1.seller_id === null,
    'sold listing kept for the buyer, soft-deleted',
  );
  check(l2?.status === 'deleted' && l2.deleted_at, 'unsold listing taken down');

  // tidy
  await admin.from('orders').delete().eq('id', o!.id);
  await admin.from('listings').delete().in('id', [sold!.id, unsold!.id]);
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
