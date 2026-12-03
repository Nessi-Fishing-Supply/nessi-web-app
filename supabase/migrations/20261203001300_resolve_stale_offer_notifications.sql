-- Offer notifications and thread lines that still promise a checkout after the offer has ended.
--
-- Until this change, an accepted offer's notifications ("The buyer has 4 hours to check out.",
-- "Check out within 4 hours to get this price.") were only reworded when the offer was answered or
-- used. When the listing sold to someone else, was taken down, or the checkout window simply ran
-- out, they kept asking. The app now settles them at the moment that happens
-- (`settleListingOffersServer`, `notifyOfferEvent`); this backfills the rows written before it,
-- from the current state of each offer and listing.
--
-- Only rows still in their original, open-ended wording are touched (the listing title alone, or a
-- line naming the 4-hour window), so a row the app has already settled keeps its wording. Every
-- settled row is marked read: it no longer asks for anything. Idempotent: a second run matches
-- nothing.

begin;

with offer_state as (
  select
    n.id as notification_id,
    n.user_id,
    n.type,
    o.buyer_id,
    o.status as offer_status,
    o.consumed_at,
    o.consumed_order_id,
    o.expires_at,
    l.title,
    (l.status = 'sold') as listing_sold,
    (l.deleted_at is not null or l.status in ('archived', 'deleted', 'draft')) as listing_gone,
    '$' || to_char(o.amount_cents / 100.0, 'FM999,999,990.00') as amount
  from public.notifications n
  join public.offers o on o.id::text = n.data ->> 'offer_id'
  join public.listings l on l.id = o.listing_id
  where n.type in ('offer_received', 'offer_countered', 'offer_accepted')
    and (n.body = l.title or n.body ilike '%4 hours%')
),
outcome as (
  select
    notification_id,
    case
      -- Used by an order: the purchase, or the sale.
      when consumed_at is not null and user_id = buyer_id then title || '. Bought at ' || amount || '.'
      when consumed_at is not null then title || '. Sold at ' || amount || '.'
      -- Sold to someone else.
      when listing_sold and user_id = buyer_id
        then title || '. It sold to another buyer, so this offer has ended.'
      when listing_sold then title || '. Sold to another buyer.'
      -- Taken down.
      when listing_gone then title || '. No longer listed, so this offer has ended.'
      -- Answered.
      when offer_status = 'declined' and type <> 'offer_accepted' then title || '. Declined.'
      when offer_status = 'countered' and type <> 'offer_accepted' then title || '. Countered.'
      when offer_status = 'accepted' and type <> 'offer_accepted'
        then title || '. Accepted at ' || amount || '.'
      -- Ran out: an accepted offer's checkout window, or a pending offer nobody answered.
      when type = 'offer_accepted' and (offer_status = 'expired' or expires_at <= now())
        then title || '. The checkout window closed.'
      when offer_status = 'expired' or (offer_status = 'pending' and expires_at <= now())
        then title || '. It expired unanswered.'
      else null
    end as body,
    case
      when consumed_at is not null and consumed_order_id is not null and user_id = buyer_id
        then '/dashboard/orders?orderId=' || consumed_order_id::text
      when consumed_at is not null and consumed_order_id is not null
        then '/dashboard/sales?orderId=' || consumed_order_id::text
      else null
    end as link
  from offer_state
)
update public.notifications n
set body = outcome.body,
    link = coalesce(outcome.link, n.link),
    is_read = true
from outcome
where n.id = outcome.notification_id
  and outcome.body is not null;

-- The thread's "accepted" line ("This price is good for 4 hours", or the older "Check out within
-- 4 hours"), once that price can no longer be used: keep what happened, replace the promise with
-- how it ended. Each line is matched to the newest offer in its thread at that amount made before
-- it.
with accepted_lines as (
  select
    m.id as message_id,
    m.content,
    substring(m.content from '^(Offer of \$[0-9,]+\.[0-9]{2} accepted\.)') as lead,
    (replace(substring(m.content from '^Offer of \$([0-9,]+\.[0-9]{2})'), ',', '')::numeric
      * 100)::int as amount_cents,
    m.thread_id,
    m.created_at
  from public.messages m
  where m.type = 'system'
    and m.content ~ '^Offer of \$[0-9,]+\.[0-9]{2} accepted\.'
    and (m.content ilike '%good for 4 hours%' or m.content ilike '%check out within 4 hours%')
),
matched as (
  select
    a.message_id,
    a.lead,
    o.consumed_at,
    o.status as offer_status,
    o.expires_at,
    (l.status = 'sold') as listing_sold,
    (l.deleted_at is not null or l.status in ('archived', 'deleted', 'draft')) as listing_gone
  from accepted_lines a
  join lateral (
    select *
    from public.offers o
    where o.thread_id = a.thread_id
      and o.amount_cents = a.amount_cents
      and o.created_at <= a.created_at
    order by o.created_at desc
    limit 1
  ) o on true
  join public.listings l on l.id = o.listing_id
),
rewritten as (
  select
    message_id,
    case
      when consumed_at is not null then lead || ' The buyer checked out at this price.'
      when listing_sold then lead || ' It sold to another buyer, so this price has ended.'
      when listing_gone then lead || ' The listing was taken down, so this price has ended.'
      when offer_status = 'expired' or expires_at <= now()
        then lead || ' The checkout window closed, so this price has ended.'
      else null
    end as content
  from matched
)
update public.messages m
set content = rewritten.content
from rewritten
where m.id = rewritten.message_id
  and rewritten.content is not null;

-- The inbox preview carries a copy of the line when it was the thread's latest: rebuild those, as
-- 20261203001200 does (first 100 characters, then "...").
update public.message_threads t
set last_message_preview = (
  select case when length(m.content) > 100 then left(m.content, 100) || '...' else m.content end
  from public.messages m
  where m.thread_id = t.id
    and m.content is not null
  order by m.created_at desc
  limit 1
)
where (t.last_message_preview ilike 'Offer of % accepted.%4 hours%'
    or t.last_message_preview ilike 'Offer of % accepted. This price is good%')
  and exists (select 1 from public.messages m where m.thread_id = t.id and m.content is not null);

commit;
