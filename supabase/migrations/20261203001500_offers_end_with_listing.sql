-- An offer carries its own outcome when its listing leaves the market.
--
-- Until this change `settleListingOffersServer` reworded an offer's notifications ("this offer has
-- ended") but left the offer row `accepted` with `consumed_at` null. Archive a listing, reactivate
-- it inside the 4-hour window, and the buyer — told the offer had ended — could still check out at
-- the agreed price. Now:
--
--   1. offers.ended_at / ended_reason: set when the listing sold to someone else, was marked sold
--      by hand, or was taken down. An ended offer is never revived (reactivating the listing does
--      not touch it).
--   2. end_listing_offers(): ends every still-open offer on a listing (pending, or accepted and
--      unused) AND rewrites their notifications, in one transaction, so state and text agree.
--   3. create_checkout_order() refuses an ended offer (`offer_unavailable`, refunded like an
--      unavailable line); the app's checkout read (`getAgreedOffers`) and offer answers refuse it
--      too.

begin;

alter table public.offers
  add column if not exists ended_at timestamptz,
  add column if not exists ended_reason text;

alter table public.offers drop constraint if exists offers_ended_reason_check;
alter table public.offers
  add constraint offers_ended_reason_check
  check (ended_reason is null or ended_reason in ('sold', 'marked_sold', 'unavailable'));

comment on column public.offers.ended_at is
  'When the offer''s listing left the market (sold elsewhere, marked sold, taken down). An ended offer cannot be answered or used at checkout, and is never revived.';
comment on column public.offers.ended_reason is
  'Why the offer ended: sold (to another buyer), marked_sold (by the seller, buyer unknown), unavailable (taken down).';

create or replace function public.end_listing_offers(
  p_listing_id uuid,
  p_reason text,
  p_except_buyer uuid,
  p_buyer_body text,
  p_seller_body text
)
returns setof uuid
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_offer record;
begin
  for v_offer in
    update public.offers
       set ended_at = now(), ended_reason = p_reason
     where listing_id = p_listing_id
       and status in ('pending', 'accepted')
       and consumed_at is null
       and ended_at is null
       and (p_except_buyer is null or buyer_id <> p_except_buyer)
    returning id, buyer_id
  loop
    update public.notifications
       set is_read = true, body = p_buyer_body
     where type in ('offer_received', 'offer_countered', 'offer_accepted')
       and data @> jsonb_build_object('offer_id', v_offer.id::text)
       and user_id = v_offer.buyer_id;
    update public.notifications
       set is_read = true, body = p_seller_body
     where type in ('offer_received', 'offer_countered', 'offer_accepted')
       and data @> jsonb_build_object('offer_id', v_offer.id::text)
       and user_id <> v_offer.buyer_id;
    return next v_offer.id;
  end loop;
end;
$$;

revoke all on function public.end_listing_offers(uuid, text, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.end_listing_offers(uuid, text, uuid, text, text) to service_role;

CREATE OR REPLACE FUNCTION public.create_checkout_order(p_checkout_id uuid, p_listing_id uuid, p_buyer_id uuid, p_buyer_email text, p_seller_id uuid, p_stripe_payment_intent_id text, p_amount_cents integer, p_nessi_fee_cents integer, p_shipping_cost_cents integer, p_quantity integer, p_shipping_address jsonb, p_fulfillment_method text DEFAULT 'shipping'::text, p_offer_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_order_id UUID;
  v_status   listing_status;
  v_quantity INTEGER;
  v_deleted  TIMESTAMPTZ;
  v_offer    public.offers%ROWTYPE;
BEGIN
  -- Serialize every sale of this listing.
  SELECT status, quantity, deleted_at INTO v_status, v_quantity, v_deleted
    FROM public.listings
   WHERE id = p_listing_id
   FOR UPDATE;

  -- A replay: the order exists, nothing else is touched.
  IF EXISTS (
    SELECT 1 FROM public.orders
     WHERE stripe_payment_intent_id = p_stripe_payment_intent_id
       AND listing_id = p_listing_id
  ) THEN
    RETURN NULL;
  END IF;

  IF NOT FOUND
     OR v_deleted IS NOT NULL
     OR v_status NOT IN ('active', 'reserved')
     OR v_quantity < p_quantity
     OR EXISTS (
       SELECT 1 FROM public.reservations r
        WHERE r.listing_id = p_listing_id
          AND r.reserved_until >= now()
          AND r.reserved_by IS DISTINCT FROM p_buyer_id
     ) THEN
    RAISE EXCEPTION 'listing_unavailable: %', p_listing_id USING ERRCODE = 'P0001';
  END IF;

  -- The agreed price was charged for one unit: the offer must still be good, and is used up here.
  IF p_offer_id IS NOT NULL THEN
    SELECT * INTO v_offer FROM public.offers WHERE id = p_offer_id FOR UPDATE;
    IF NOT FOUND
       OR v_offer.buyer_id <> p_buyer_id
       OR v_offer.listing_id <> p_listing_id
       OR v_offer.status <> 'accepted'
       OR v_offer.consumed_at IS NOT NULL
       OR v_offer.ended_at IS NOT NULL
       OR v_offer.expires_at <= now() THEN
      RAISE EXCEPTION 'offer_unavailable: %', p_offer_id USING ERRCODE = 'P0001';
    END IF;
  END IF;

  INSERT INTO public.orders (
    checkout_id, listing_id, buyer_id, buyer_email, seller_id, stripe_payment_intent_id,
    amount_cents, nessi_fee_cents, shipping_cost_cents, quantity, shipping_address,
    fulfillment_method
  )
  VALUES (
    p_checkout_id, p_listing_id, p_buyer_id, p_buyer_email, p_seller_id,
    p_stripe_payment_intent_id, p_amount_cents, p_nessi_fee_cents, p_shipping_cost_cents,
    p_quantity, p_shipping_address, coalesce(p_fulfillment_method, 'shipping')
  )
  ON CONFLICT ON CONSTRAINT orders_payment_intent_listing_unique DO NOTHING
  RETURNING id INTO v_order_id;

  IF v_order_id IS NULL THEN
    RETURN NULL;
  END IF;

  IF p_offer_id IS NOT NULL THEN
    UPDATE public.offers
       SET consumed_at = now(), consumed_order_id = v_order_id
     WHERE id = p_offer_id;
  END IF;

  DELETE FROM public.reservations
   WHERE listing_id = p_listing_id
     AND (reserved_by = p_buyer_id OR reserved_until < now());

  UPDATE public.listings
  SET
    status   = CASE WHEN quantity <= p_quantity THEN 'sold'::listing_status
                    ELSE 'active'::listing_status END,
    sold_at  = CASE WHEN quantity <= p_quantity THEN now() ELSE sold_at END,
    quantity = CASE WHEN quantity <= p_quantity THEN quantity
                    ELSE quantity - p_quantity END
  WHERE id = p_listing_id;

  DELETE FROM public.cart_items
  WHERE listing_id = p_listing_id AND user_id = p_buyer_id;

  RETURN v_order_id;
END;
$function$;

commit;
