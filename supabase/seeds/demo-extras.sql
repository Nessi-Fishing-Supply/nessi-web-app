-- ============================================================
-- Demo extras: saved items, follows and a shipping address. LOCAL ONLY, after journey-states.sql.
--
--   docker exec -i supabase_db_nessi-web-app psql -U postgres -v ON_ERROR_STOP=1 \
--     < supabase/seeds/demo-extras.sql
--
-- `pnpm demo:reset` applies it last. The audit seeds build listings, orders, reviews and offers,
-- but nothing a buyer does between purchases, so after a reset Saved and Following were empty for
-- every persona and checkout had no address to offer. A walkthrough should open those pages with
-- something on them. This gives the two buyer personas what a returning buyer has:
--
--   Dana  five saved listings (one of them a price drop), follows two shops and one seller,
--         one default shipping address
--   Kyle  two saved listings, follows one shop
--
-- Rows are inserted the way the app writes them, so the watcher and follower counters are kept
-- by their triggers. Every id starts `de300` ("demo"). It also drops the "(test order)" suffix
-- from the seeded orders' titles (section 4) and puts the buyer's own name on their ship-to
-- addresses (section 5).
--
-- Safe to apply twice: fixed ids with ON CONFLICT DO NOTHING. One transaction.
-- ============================================================

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'hank@nessi.test') THEN
    RAISE EXCEPTION 'demo-extras.sql is local only: apply supabase/seed.sql and supabase/seeds/audit-density.sql first';
  END IF;
END
$$;

-- People and shops (from the seeds)
--   Dana  11111111-1111-1111-1111-111111111111
--   Kyle  22222222-2222-2222-2222-222222222222
--   Priya 55550004-0000-4000-8000-000000000004
--   Ozark Bait & Barrel   66660001-0000-4000-8000-000000000001
--   North Shore Rod Works 66660003-0000-4000-8000-000000000003
--   Gulfside Salt Co.     66660002-0000-4000-8000-000000000002

-- ------------------------------------------------------------
-- 1. Saved listings
-- ------------------------------------------------------------

INSERT INTO public.watchers (id, listing_id, user_id, watched_at)
VALUES
  -- Dana: Shimano Curado DC 150, G. Loomis NRX+, Lamson Liquid 5+, loaded fly box, Megabass jerkbait
  ('de300001-0000-4000-8000-000000000001', 'b0000013-0000-4000-8000-000000000013',
   '11111111-1111-1111-1111-111111111111', now() - interval '2 hours'),
  ('de300001-0000-4000-8000-000000000002', 'b0000003-0000-4000-8000-000000000003',
   '11111111-1111-1111-1111-111111111111', now() - interval '1 day'),
  ('de300001-0000-4000-8000-000000000003', 'b0000016-0000-4000-8000-000000000016',
   '11111111-1111-1111-1111-111111111111', now() - interval '3 days'),
  ('de300001-0000-4000-8000-000000000004', 'b0000028-0000-4000-8000-000000000028',
   '11111111-1111-1111-1111-111111111111', now() - interval '6 days'),
  ('de300001-0000-4000-8000-000000000005', 'b0000021-0000-4000-8000-000000000021',
   '11111111-1111-1111-1111-111111111111', now() - interval '9 days'),
  -- Kyle: Penn International 30 two-speed, six-rod offshore trolling set
  ('de300001-0000-4000-8000-000000000006', 'b0000018-0000-4000-8000-000000000018',
   '22222222-2222-2222-2222-222222222222', now() - interval '5 hours'),
  ('de300001-0000-4000-8000-000000000007', 'b0000008-0000-4000-8000-000000000008',
   '22222222-2222-2222-2222-222222222222', now() - interval '4 days')
ON CONFLICT DO NOTHING;

-- ------------------------------------------------------------
-- 2. Follows
-- ------------------------------------------------------------

INSERT INTO public.follows (id, follower_id, target_type, target_id, created_at)
VALUES
  ('de300002-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111',
   'shop', '66660001-0000-4000-8000-000000000001', now() - interval '12 days'),
  ('de300002-0000-4000-8000-000000000002', '11111111-1111-1111-1111-111111111111',
   'shop', '66660003-0000-4000-8000-000000000003', now() - interval '5 days'),
  ('de300002-0000-4000-8000-000000000003', '11111111-1111-1111-1111-111111111111',
   'member', '55550004-0000-4000-8000-000000000004', now() - interval '2 days'),
  ('de300002-0000-4000-8000-000000000004', '22222222-2222-2222-2222-222222222222',
   'shop', '66660002-0000-4000-8000-000000000002', now() - interval '8 days')
ON CONFLICT DO NOTHING;

-- ------------------------------------------------------------
-- 3. Dana's shipping address (fictional; 555 numbers are reserved for fiction). The same street
--    journey-states.sql ships her seeded orders to, so her saved address and her order history
--    agree.
-- ------------------------------------------------------------

INSERT INTO public.addresses (id, user_id, label, recipient_name, line1, line2, city, state, zip, phone, is_default)
VALUES
  ('de300003-0000-4000-8000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Home', 'Dana Rivers', '14 Lakeview Dr', NULL, 'Duluth', 'MN', '55802', '218-555-0142', true)
ON CONFLICT DO NOTHING;

-- ------------------------------------------------------------
-- 4. Order titles without the seed marker
-- ------------------------------------------------------------

-- journey-states.sql names each sold listing "… (test order)" so an auditor can tell seeded
-- orders from ones they placed. In a walkthrough the suffix reads as a defect on every order
-- row. The rows stay identifiable by their `7e570` ids and `test_pi_seed_` payment ids.
UPDATE public.listings
SET title = replace(title, ' (test order)', '')
WHERE id::text LIKE '7e570%' AND title LIKE '% (test order)';

-- audit-notifications.sql copied those titles into the notifications it wrote.
UPDATE public.notifications
SET title = replace(title, ' (test order)', ''),
    body = replace(body, ' (test order)', '')
WHERE title LIKE '%(test order)%' OR body LIKE '%(test order)%';

-- ------------------------------------------------------------
-- 5. Ship-to names that match the buyer
-- ------------------------------------------------------------

-- journey-states.sql addresses the seeded orders to "Dana Whitfield" and "Kyle Brandt"; the
-- personas are Dana Rivers and Kyle Holloway. A seller's "Ship it to Dana Rivers" above an
-- address for someone else reads as a bug.
UPDATE public.orders o
SET shipping_address = jsonb_set(o.shipping_address, '{name}', to_jsonb(m.first_name || ' ' || m.last_name))
FROM public.members m
WHERE m.id = o.buyer_id
  AND o.id::text LIKE '7e570%'
  AND o.shipping_address ? 'name'
  AND o.shipping_address->>'name' <> m.first_name || ' ' || m.last_name;

COMMIT;
