-- The account hub's first paint in one database round trip (audit P-4), and the listing manager's
-- checkout-hold end times through the caller's own session (audit P-2 follow-up).
--
-- 1. `get_dashboard_summary(p_shop_id)` returns, as one JSON document, the rows and counts the hub
--    derives its tiles from: listing counts, the seller's orders (lifecycle fields only), the
--    buyer's orders in progress, live offers, saved / following / unread counts and the five
--    latest activity notifications. SECURITY INVOKER: every read below runs under the caller's
--    RLS, so it can return nothing the caller could not read table by table. The function adds
--    two checks of its own on top: it refuses an anonymous caller, and in shop context it refuses
--    anyone who is not on the shop's staff and leaves out each block whose shop permission the
--    caller lacks (null, not zero, so the hub can tell "not yours to see" from "none").
--    The TypeScript side (`src/features/dashboard/services/dashboard-summary-server.ts`) turns the
--    rows into tiles with the same reducers the hub always used (`deriveHubStats`,
--    `hubSectionOrder`), so the numbers cannot drift from the pages they link to.
--
-- 2. `listing_hold_ends(p_listing_ids)` returns only `(listing_id, reserved_until)` of live holds
--    on listings the caller manages (their own, or their shop's with Listings view). A seller
--    cannot read a buyer's reservation row (it names the buyer), so this is SECURITY DEFINER and
--    exposes the end time alone; until now the route read it through the admin client, which kept
--    the listing manager from being prefetched on the server.

begin;

create or replace function public.get_dashboard_summary(p_shop_id uuid default null)
  returns jsonb
  language plpgsql
  stable
  security invoker
  set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_can_listings boolean;
  v_can_orders boolean;
  v_can_messaging boolean;
  v_can_members boolean;
begin
  if v_uid is null then
    raise exception 'Sign in to see your dashboard' using errcode = '42501';
  end if;

  -- ---------- Member context ----------
  if p_shop_id is null then
    return jsonb_build_object(
      'context', 'member',
      'is_seller', coalesce(
        (select m.is_seller from public.members m where m.id = v_uid), false),
      'payouts_ready', coalesce(
        (select m.is_stripe_connected from public.members m where m.id = v_uid), false),
      'listings', (
        select jsonb_build_object(
          'active', count(*) filter (where l.status = 'active'),
          'draft', count(*) filter (where l.status = 'draft'),
          'views', coalesce(sum(l.view_count), 0),
          'watchers', coalesce(sum(l.watcher_count), 0))
        from public.listings l
        where l.seller_id = v_uid and l.shop_id is null and l.deleted_at is null),
      'seller_orders', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', o.id, 'status', o.status, 'escrow_status', o.escrow_status,
          'fulfillment_method', o.fulfillment_method, 'amount_cents', o.amount_cents,
          'nessi_fee_cents', o.nessi_fee_cents, 'shipping_cost_cents', o.shipping_cost_cents,
          'created_at', o.created_at, 'shipped_at', o.shipped_at, 'delivered_at', o.delivered_at,
          'verification_deadline', o.verification_deadline, 'released_at', o.released_at,
          'release_claimed_at', o.release_claimed_at, 'buyer_accepted_at', o.buyer_accepted_at,
          'listing_id', o.listing_id)
          order by o.created_at desc)
        from public.orders o
        where o.seller_id = v_uid and o.shop_id is null), '[]'::jsonb),
      'buyer_orders', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', o.id, 'status', o.status, 'escrow_status', o.escrow_status,
          'fulfillment_method', o.fulfillment_method, 'created_at', o.created_at,
          'shipped_at', o.shipped_at, 'delivered_at', o.delivered_at,
          'verification_deadline', o.verification_deadline, 'released_at', o.released_at,
          'buyer_accepted_at', o.buyer_accepted_at, 'carrier', o.carrier,
          'seller', case when s.id is null then null else jsonb_build_object(
            'first_name', s.first_name, 'last_name', s.last_name, 'slug', s.slug) end,
          'listing', case when l.id is null then null else jsonb_build_object(
            'title', l.title, 'location_city', l.location_city,
            'location_state', l.location_state,
            'shop', case when sh.id is null then null else jsonb_build_object(
              'shop_name', sh.shop_name, 'slug', sh.slug) end) end)
          order by o.created_at desc)
        from public.orders o
        left join public.members s on s.id = o.seller_id
        left join public.listings l on l.id = o.listing_id
        left join public.shops sh on sh.id = l.shop_id
        -- Every buyer number on the hub reads only orders still in motion.
        where o.buyer_id = v_uid
          and o.status in ('paid', 'shipped', 'delivered', 'verification', 'disputed')),
        '[]'::jsonb),
      'offers', coalesce((
        select jsonb_agg(jsonb_build_object(
          'buyer_id', f.buyer_id, 'seller_id', f.seller_id, 'offered_by', f.offered_by,
          'status', f.status, 'expires_at', f.expires_at, 'created_at', f.created_at,
          'consumed_at', f.consumed_at))
        from (
          select * from public.offers o
          where (o.buyer_id = v_uid or o.seller_id = v_uid)
            and o.status in ('pending', 'accepted')
            and o.expires_at > now()
            and o.consumed_at is null
          order by o.created_at desc
          limit 100) f), '[]'::jsonb),
      'saved', (
        select count(*)
        from public.watchers w
        join public.listings l on l.id = w.listing_id
        where w.user_id = v_uid and l.deleted_at is null),
      'following', (select count(*) from public.follows f where f.follower_id = v_uid),
      'unread_messages', (
        select coalesce(sum(p.unread_count), 0)
        from public.message_thread_participants p
        join public.message_threads t on t.id = p.thread_id
        where p.context_type = 'member' and p.member_id = v_uid and t.status = 'active'),
      'unread_notifications', (
        select count(*) from public.notifications n where n.user_id = v_uid and not n.is_read),
      'pending_invites', null,
      'activity', coalesce((
        select jsonb_agg(to_jsonb(n) order by n.created_at desc)
        from (
          select * from public.notifications n
          where n.user_id = v_uid
          order by n.created_at desc
          limit 5) n), '[]'::jsonb)
    );
  end if;

  -- ---------- Shop context ----------
  if not exists (
    select 1 from public.shop_members sm where sm.shop_id = p_shop_id and sm.member_id = v_uid
  ) then
    raise exception 'You no longer have access to this shop' using errcode = '42501';
  end if;

  v_can_listings := public.shop_member_has_permission(p_shop_id, 'listings', 'view');
  v_can_orders := public.shop_member_has_permission(p_shop_id, 'orders', 'view');
  v_can_messaging := public.shop_member_has_permission(p_shop_id, 'messaging', 'view');
  v_can_members := public.shop_member_has_permission(p_shop_id, 'members', 'view');

  return jsonb_build_object(
    'context', 'shop',
    'is_seller', true,
    'payouts_ready', coalesce(
      (select s.is_stripe_connected from public.shops s where s.id = p_shop_id), false),
    'listings', case when v_can_listings then (
      select jsonb_build_object(
        'active', count(*) filter (where l.status = 'active'),
        'draft', count(*) filter (where l.status = 'draft'),
        'views', coalesce(sum(l.view_count), 0),
        'watchers', coalesce(sum(l.watcher_count), 0))
      from public.listings l
      where l.shop_id = p_shop_id and l.deleted_at is null) end,
    'seller_orders', case when v_can_orders then coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', o.id, 'status', o.status, 'escrow_status', o.escrow_status,
        'fulfillment_method', o.fulfillment_method, 'amount_cents', o.amount_cents,
        'nessi_fee_cents', o.nessi_fee_cents, 'shipping_cost_cents', o.shipping_cost_cents,
        'created_at', o.created_at, 'shipped_at', o.shipped_at, 'delivered_at', o.delivered_at,
        'verification_deadline', o.verification_deadline, 'released_at', o.released_at,
        'release_claimed_at', o.release_claimed_at, 'buyer_accepted_at', o.buyer_accepted_at,
        'listing_id', o.listing_id)
        order by o.created_at desc)
      from public.orders o
      where o.shop_id = p_shop_id), '[]'::jsonb) end,
    'buyer_orders', null,
    'offers', null,
    'saved', null,
    'following', null,
    'unread_messages', case when v_can_messaging then (
      select coalesce(sum(p.unread_count), 0)
      from public.message_thread_participants p
      join public.message_threads t on t.id = p.thread_id
      where p.context_type = 'shop' and p.context_id = p_shop_id and t.status = 'active') end,
    'unread_notifications', (
      select count(*) from public.notifications n where n.user_id = v_uid and not n.is_read),
    'pending_invites', case when v_can_members then (
      select count(*) from public.shop_invites i
      where i.shop_id = p_shop_id and i.status = 'pending') end,
    -- A notification belongs to a member, not a shop: as the shop, only those about the shop's
    -- own orders and listings, and only those the caller's role lets them see.
    'activity', coalesce((
      select jsonb_agg(to_jsonb(n) order by n.created_at desc)
      from (
        select * from public.notifications n
        where n.user_id = v_uid
          and (
            (v_can_orders and exists (
              select 1 from public.orders o
              where o.shop_id = p_shop_id and o.id::text = n.data ->> 'order_id'))
            or (n.data ->> 'order_id' is null and v_can_listings and exists (
              select 1 from public.listings l
              where l.shop_id = p_shop_id and l.id::text = n.data ->> 'listing_id')))
        order by n.created_at desc
        limit 5) n), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.get_dashboard_summary(uuid) from public, anon;
grant execute on function public.get_dashboard_summary(uuid) to authenticated;

comment on function public.get_dashboard_summary(uuid) is
  'The account hub''s first paint for the caller (member context) or a shop they staff. SECURITY INVOKER: RLS applies to every read.';

create or replace function public.listing_hold_ends(p_listing_ids uuid[])
  returns table (listing_id uuid, reserved_until timestamptz)
  language sql
  stable
  security definer
  set search_path = ''
as $$
  select r.listing_id, max(r.reserved_until)
  from public.reservations r
  join public.listings l on l.id = r.listing_id
  where r.listing_id = any (p_listing_ids)
    and r.reserved_until > now()
    and l.deleted_at is null
    and (
      (l.shop_id is null and l.seller_id = (select auth.uid()))
      or (l.shop_id is not null
          and public.shop_member_has_permission(l.shop_id, 'listings', 'view'))
    )
  group by r.listing_id;
$$;

revoke all on function public.listing_hold_ends(uuid[]) from public, anon;
grant execute on function public.listing_hold_ends(uuid[]) to authenticated;

comment on function public.listing_hold_ends(uuid[]) is
  'When each live checkout hold on the caller''s own (or their shop''s) listings ends. Never says who holds it.';

commit;
