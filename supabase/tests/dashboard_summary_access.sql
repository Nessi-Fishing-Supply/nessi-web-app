-- Access tests for get_dashboard_summary and listing_hold_ends (migration 20261203001400).
--
-- Run against the local stack with the audit seed loaded:
--   docker exec -i supabase_db_nessi-web-app psql -U postgres -v ON_ERROR_STOP=1 \
--     < supabase/tests/dashboard_summary_access.sql
-- Every check raises on failure; the transaction is rolled back, so nothing is written.
--
-- Seed identities: Hank owns shop 6666…0001 (10 shop sales); Earl manages it (no Members);
-- Sam is its contributor (Listings only); Kyle owns other shops and has 3 personal sales;
-- Priya (12 personal sales) belongs to no shop.

begin;

create or replace function pg_temp.act_as(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create or replace function pg_temp.assert(p_ok boolean, p_message text) returns void
language plpgsql as $$
begin
  if not coalesce(p_ok, false) then raise exception 'FAILED: %', p_message; end if;
  raise notice 'ok: %', p_message;
end $$;

do $$
declare
  s jsonb;
  kyle constant uuid := '22222222-2222-2222-2222-222222222222';
  priya constant uuid := '55550004-0000-4000-8000-000000000004';
  hank constant uuid := '55550001-0000-4000-8000-000000000001';
  earl constant uuid := '55550005-0000-4000-8000-000000000005';
  sam constant uuid := '55550008-0000-4000-8000-000000000008';
  shop1 constant uuid := '66660001-0000-4000-8000-000000000001';
  failed boolean;
  held uuid;
  live integer;
begin
  -- A live hold by Priya on one of shop 1's active listings (as postgres, before any role switch).
  select id into held from public.listings where shop_id = shop1 and status = 'active' limit 1;
  insert into public.reservations (listing_id, reserved_by, reserved_until)
  values (held, priya, now() + interval '10 minutes');
  select count(*) into live from public.listings
  where shop_id = shop1 and status = 'active' and deleted_at is null;
  update public.listings set status = 'reserved' where id = held;

  -- Anonymous: refused.
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);
  failed := false;
  begin
    perform public.get_dashboard_summary(null);
  exception when insufficient_privilege then failed := true;
  end;
  perform pg_temp.assert(failed, 'anon cannot call get_dashboard_summary');

  -- Member context is always the caller's own: there is no parameter that names a member.
  perform pg_temp.act_as(kyle);
  s := public.get_dashboard_summary(null);
  perform pg_temp.assert(s ->> 'context' = 'member', 'member context');
  perform pg_temp.assert(jsonb_array_length(s -> 'seller_orders') = 3, 'Kyle sees his 3 personal sales');

  perform pg_temp.act_as(priya);
  s := public.get_dashboard_summary(null);
  perform pg_temp.assert(jsonb_array_length(s -> 'seller_orders') = 12, 'Priya sees her 12 sales, not Kyle''s');
  perform pg_temp.assert(
    not exists (
      select 1 from jsonb_array_elements(s -> 'activity') a
      where (a ->> 'user_id')::uuid <> priya),
    'activity holds only the caller''s notifications');

  -- A shop the caller does not staff: refused.
  failed := false;
  begin
    perform public.get_dashboard_summary(shop1);
  exception when insufficient_privilege then failed := true;
  end;
  perform pg_temp.assert(failed, 'a non-member cannot read a shop''s summary');

  -- Owner: everything.
  perform pg_temp.act_as(hank);
  s := public.get_dashboard_summary(shop1);
  perform pg_temp.assert(jsonb_array_length(s -> 'seller_orders') = 10, 'owner sees the shop''s 10 sales');
  perform pg_temp.assert(s -> 'pending_invites' <> 'null'::jsonb, 'owner sees pending invites');
  perform pg_temp.assert(
    (s -> 'listings' ->> 'active')::integer = live, 'a listing on hold still counts as active');
  perform pg_temp.assert(s -> 'saved' = 'null'::jsonb, 'no member-only blocks in shop context');

  -- Manager (Orders, Listings, Messaging; not Members).
  perform pg_temp.act_as(earl);
  s := public.get_dashboard_summary(shop1);
  perform pg_temp.assert(jsonb_array_length(s -> 'seller_orders') = 10, 'manager sees the shop''s sales');
  perform pg_temp.assert(s -> 'pending_invites' = 'null'::jsonb, 'manager without Members sees no invites');

  -- Contributor (Listings only).
  perform pg_temp.act_as(sam);
  s := public.get_dashboard_summary(shop1);
  perform pg_temp.assert(s -> 'seller_orders' = 'null'::jsonb, 'contributor without Orders sees no sales');
  perform pg_temp.assert(s -> 'unread_messages' = 'null'::jsonb, 'contributor without Messaging sees no unread count');
  perform pg_temp.assert(s -> 'listings' <> 'null'::jsonb, 'contributor with Listings sees listing counts');

  -- Hold end times: only for listings the caller manages, and never who holds them.
  perform pg_temp.act_as(sam);
  perform pg_temp.assert(
    exists (select 1 from public.listing_hold_ends(array[held])),
    'shop staff with Listings read the hold''s end time');
  perform pg_temp.act_as(kyle);
  perform pg_temp.assert(
    not exists (select 1 from public.listing_hold_ends(array[held])),
    'a member reads no hold on a shop''s listing they do not staff');
end $$;

rollback;
