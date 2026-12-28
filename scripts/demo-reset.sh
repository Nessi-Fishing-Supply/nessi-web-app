#!/usr/bin/env bash
# Demo reset: return the LOCAL database to the known state every walkthrough starts from.
#
#   pnpm demo:reset
#
# What it does:
#   1. `supabase db reset`: drops the local database, replays every migration and loads
#      supabase/seed.sql (the sparse, launch-week state).
#   2. Applies the audit seeds on top, in the order their headers require:
#        audit-density      60 more listings, 8 more members, 3 more shops
#        audit-attributes   gear attributes and local pickup on the seeded listings
#        audit-reviews      39 reviews, each behind a released order
#        audit-order-photos photos for the archived listings behind those orders
#        journey-states     one order at every stage, two offers, five price drops
#        audit-notifications the notifications those orders would have written
#        demo-extras        saved items, follows and a shipping address for the buyers
#        photo-framing      the focal point of each seeded photo, so every frame crops it well
#   3. Prints the personas to sign in as.
#
# Everything a rehearsal or a demo created (accounts, listings, orders, carts, messages) is gone
# afterwards. Seed dates are relative to now(), so "shipped 2 days ago" is true again after each
# reset. Rerun it before every walkthrough.
#
# LOCAL ONLY. `supabase db reset` without `--linked` only ever touches the local stack, and this
# script also refuses to run unless that stack's container is up. It needs the stack running
# (`supabase start`) and takes about a minute. Restart `next start` afterwards only if a signed-in
# browser tab misbehaves: sessions from before the reset no longer exist, so sign in again.
set -euo pipefail

cd "$(dirname "$0")/.."

DB_CONTAINER=supabase_db_nessi-web-app
SEEDS=(
  audit-density
  audit-attributes
  audit-reviews
  audit-order-photos
  journey-states
  audit-notifications
  demo-extras
  photo-framing
)

if ! docker ps --format '{{.Names}}' | grep -qx "$DB_CONTAINER"; then
  echo "demo:reset needs the local Supabase stack. Start it with: supabase start" >&2
  exit 1
fi

echo "Resetting the local database (migrations + seed.sql)…"
supabase db reset

for seed in "${SEEDS[@]}"; do
  echo "Applying supabase/seeds/$seed.sql"
  docker exec -i "$DB_CONTAINER" psql -U postgres -q -v ON_ERROR_STOP=1 \
    <"supabase/seeds/$seed.sql" >/dev/null
done

docker exec -i "$DB_CONTAINER" psql -U postgres -At -F ' | ' <<'SQL'
select 'Ready: ' || (select count(*) from public.listings where status = 'active') || ' active listings, '
  || (select count(*) from public.orders) || ' orders, '
  || (select count(*) from public.shops) || ' shops, '
  || (select count(*) from public.reviews) || ' reviews';
SQL

cat <<'TXT'

Sign in as <first name>@nessi.test / password123:
  dana   buyer: an order at every stage, an open offer, saved items, a saved address
  kyle   buyer and seller: a disputed and a refunded order, a countered offer
  priya  member seller: sales to ship, payouts
  tom    member seller: a pickup sale, an offer to answer
  hank   owns the shop Ozark Bait & Barrel (earl is a Manager, sam a Contributor)
TXT
