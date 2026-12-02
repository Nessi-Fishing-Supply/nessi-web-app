-- ============================================================
-- Migration: review_security_fixes
-- Created: 2026-12-03
--
-- Fixes from the independent review of escrow orders, shops and messaging. Every section is
-- idempotent (CREATE OR REPLACE, DROP ... IF EXISTS) so it can be re-run safely.
--
--  1. open_order_dispute() derives every rule from the order row. The caller passed the
--     statuses it could freeze, so a buyer could call the RPC with ('other', ['paid']) minutes
--     after paying and freeze the seller's money.
--  2. An accepted offer buys one unit, once: offers.consumed_at / consumed_order_id, set by
--     create_checkout_order() in the transaction that creates the order.
--  3. Shop conversations are readable only by staff whose role grants Messaging.
--  4. Members cannot write messages directly; only the server does (text and image from members
--     through the API, every other type from server code).
--  5. Protected columns: guard triggers on shops, members, listings, offers, reviews, addresses,
--     shop_members and message_thread_participants; orders lose their direct UPDATE path.
--  6. Shop sales: the shop is the seller of record (payout, earnings, access, notifications);
--     shop listings survive the lister leaving or deleting their account.
--  7. message-images is a private bucket; photos are served through short-lived signed URLs and
--     messages store storage paths.
--  8. reserve_slug / release_slug: search_path pinned, execute revoked from members.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Problem reports: the database decides what can be reported
-- ------------------------------------------------------------
--
-- Rules (mirrored by src/features/orders/utils/lifecycle.ts):
--   not_shipped   still `paid`, and 5 days since payment (7 for pickup)
--   item reasons  once the buyer could have the item:
--                   shipping: `shipped`, `delivered`, `verification`
--                   pickup:   `delivered`, `verification` (after the handover, never while
--                             it is still awaiting pickup)
--                 and only while the 3-day check window is open
--                 ('never_arrived' is not a pickup reason)

DROP FUNCTION IF EXISTS public.open_order_dispute(UUID, TEXT, TEXT, TEXT[]);

CREATE OR REPLACE FUNCTION public.open_order_dispute(
  p_order_id    UUID,
  p_reason      TEXT,
  p_description TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_buyer      UUID := auth.uid();
  v_dispute_id UUID;
BEGIN
  IF v_buyer IS NULL THEN
    RETURN NULL;
  END IF;

  IF p_reason NOT IN ('not_as_described', 'damaged', 'wrong_item', 'never_arrived',
                      'not_shipped', 'other') THEN
    RETURN NULL;
  END IF;

  -- The escrow claim's mirror image: only a held, unclaimed order moves, so a report and a
  -- release can never both win.
  UPDATE public.orders o
     SET status = 'disputed', escrow_status = 'disputed'
   WHERE o.id = p_order_id
     AND o.buyer_id = v_buyer
     AND o.escrow_status = 'held'
     AND o.release_claimed_at IS NULL
     AND CASE
       WHEN p_reason = 'not_shipped' THEN
         o.status = 'paid'
         AND o.created_at <= now() - CASE
           WHEN o.fulfillment_method = 'pickup' THEN interval '7 days'
           ELSE interval '5 days'
         END
       ELSE
         NOT (o.fulfillment_method = 'pickup' AND p_reason = 'never_arrived')
         AND (
           (o.fulfillment_method <> 'pickup' AND o.status = 'shipped')
           OR (
             o.status IN ('delivered', 'verification')
             AND o.verification_deadline > now()
           )
         )
     END;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.order_disputes (order_id, opened_by, reason, description)
  VALUES (p_order_id, v_buyer, p_reason, btrim(p_description))
  RETURNING id INTO v_dispute_id;

  RETURN v_dispute_id;
END;
$$;

REVOKE ALL ON FUNCTION public.open_order_dispute(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.open_order_dispute(UUID, TEXT, TEXT) TO authenticated;

-- ------------------------------------------------------------
-- 2. An accepted offer buys one unit, once
-- ------------------------------------------------------------
--
-- Checkout prices a line at an accepted offer's amount while the offer is accepted, unexpired and
-- unconsumed (checkout-deps.ts). The line carries the offer's id into the checkout snapshot, and
-- create_checkout_order() consumes it in the same transaction that creates the order: locked,
-- re-checked (this buyer, this listing, accepted, not consumed, not expired), stamped. A refused
-- offer raises `offer_unavailable`, which the webhook refunds like an unavailable listing. A
-- payment that fails creates no order, so it consumes nothing.

ALTER TABLE public.offers
  ADD COLUMN IF NOT EXISTS consumed_at timestamptz,
  ADD COLUMN IF NOT EXISTS consumed_order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.offers.consumed_at IS
  'When an order bought one unit at this accepted offer''s price. A consumed offer never prices another purchase.';

DROP FUNCTION IF EXISTS public.create_checkout_order(
  UUID, UUID, UUID, TEXT, UUID, TEXT, INTEGER, INTEGER, INTEGER, INTEGER, JSONB, TEXT
);

CREATE OR REPLACE FUNCTION public.create_checkout_order(
  p_checkout_id              UUID,
  p_listing_id               UUID,
  p_buyer_id                 UUID,
  p_buyer_email              TEXT,
  p_seller_id                UUID,
  p_stripe_payment_intent_id TEXT,
  p_amount_cents             INTEGER,
  p_nessi_fee_cents          INTEGER,
  p_shipping_cost_cents      INTEGER,
  p_quantity                 INTEGER,
  p_shipping_address         JSONB,
  p_fulfillment_method       TEXT DEFAULT 'shipping',
  p_offer_id                 UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
$$;

REVOKE ALL ON FUNCTION public.create_checkout_order(
  UUID, UUID, UUID, TEXT, UUID, TEXT, INTEGER, INTEGER, INTEGER, INTEGER, JSONB, TEXT, UUID
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_checkout_order(
  UUID, UUID, UUID, TEXT, UUID, TEXT, INTEGER, INTEGER, INTEGER, INTEGER, JSONB, TEXT, UUID
) TO service_role;

-- ------------------------------------------------------------
-- 3. Shop conversations need the Messaging permission
-- ------------------------------------------------------------
--
-- A member reads a thread as themselves (their own `member` participant row), or as a shop whose
-- role grants Messaging (view to read, the API asks for full to answer). Being the member named on
-- a shop participant row grants nothing by itself: staff who lose Messaging, or leave, lose the
-- shop's conversations. Threads, participants, messages (and so Realtime postgres_changes, which
-- applies the subscriber's SELECT policies) and message photos all read through this function.

CREATE OR REPLACE FUNCTION public.can_access_thread(p_thread_id uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.message_thread_participants p
    WHERE p.thread_id = p_thread_id
      AND (
        (coalesce(p.context_type, 'member') = 'member' AND p.member_id = (SELECT auth.uid()))
        OR (
          p.context_type = 'shop'
          AND public.shop_member_has_permission(p.context_id, 'messaging', 'view')
        )
      )
  );
$$;

-- ------------------------------------------------------------
-- 4. Messages, threads and participants are written by the server only
-- ------------------------------------------------------------
--
-- `messages_insert_participants` let a member insert any message type straight through the API
-- (a `system` or `offer_node` bubble that renders as platform text). Every message is written by
-- the API with the service role after it has checked the sender; members send text through
-- /messages and photos through /upload, and every other type is written by server code.

DROP POLICY IF EXISTS "messages_insert_participants" ON public.messages;
DROP POLICY IF EXISTS "message_thread_participants_update_own" ON public.message_thread_participants;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.messages FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.message_threads FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.message_thread_participants FROM anon, authenticated;

-- ------------------------------------------------------------
-- 5. Protected columns
-- ------------------------------------------------------------
--
-- A member writing a row directly through the Data API runs as `authenticated` (or `anon`).
-- SECURITY DEFINER functions and triggers run as their owner and the server runs as
-- `service_role`, so `current_user` tells a direct write from the platform's own. The guards
-- below follow members' existing pattern (handle_members_system_fields): a protected column
-- written directly keeps its old value; a forbidden status move raises.

CREATE OR REPLACE FUNCTION public.is_direct_member_write()
  RETURNS boolean
  LANGUAGE sql
  STABLE
AS $$
  SELECT current_user IN ('authenticated', 'anon');
$$;

-- Orders, offers, disputes and reviews have no write policy for members; remove the grants too,
-- so a future permissive policy cannot reopen them by accident.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.orders FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.offers FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.order_disputes FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.reviews FROM anon, authenticated;
REVOKE TRUNCATE ON public.shops, public.members, public.listings, public.addresses,
  public.shop_members, public.listing_photos FROM anon, authenticated;

-- shops: settings editors edit the storefront, nothing else. Creating, deleting, slugs, ownership,
-- verification, billing and payouts go through the API (service role).
CREATE OR REPLACE FUNCTION public.guard_shops_protected_columns()
  RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = public
AS $$
BEGIN
  IF NOT public.is_direct_member_write() THEN
    RETURN NEW;
  END IF;
  NEW.id                       := OLD.id;
  NEW.owner_id                 := OLD.owner_id;
  NEW.slug                     := OLD.slug;
  NEW.is_verified              := OLD.is_verified;
  NEW.is_featured              := OLD.is_featured;
  NEW.subscription_tier        := OLD.subscription_tier;
  NEW.subscription_status      := OLD.subscription_status;
  NEW.stripe_account_id        := OLD.stripe_account_id;
  NEW.is_stripe_connected      := OLD.is_stripe_connected;
  NEW.stripe_onboarding_status := OLD.stripe_onboarding_status;
  NEW.stripe_subscription_id   := OLD.stripe_subscription_id;
  NEW.average_rating           := OLD.average_rating;
  NEW.review_count             := OLD.review_count;
  NEW.total_transactions       := OLD.total_transactions;
  NEW.follower_count           := OLD.follower_count;
  NEW.status                   := OLD.status;
  NEW.deleted_at               := OLD.deleted_at;
  NEW.created_at               := OLD.created_at;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_shops_protected_columns ON public.shops;
CREATE TRIGGER guard_shops_protected_columns
  BEFORE UPDATE ON public.shops
  FOR EACH ROW EXECUTE FUNCTION public.guard_shops_protected_columns();

-- Shops are created and deleted by the API (POST /api/shops reserves the slug; DELETE
-- /api/shops/[id] is owner-only and cleans up storage). A direct hard delete skipped both.
DROP POLICY IF EXISTS "Users can create own shops" ON public.shops;
DROP POLICY IF EXISTS "Only shop owner can delete shop" ON public.shops;
REVOKE INSERT, DELETE ON public.shops FROM anon, authenticated;

-- members: the profile, preferences and seller switch. Never identity, standing or counters.
CREATE OR REPLACE FUNCTION public.guard_members_protected_columns()
  RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = public
AS $$
BEGIN
  IF NOT public.is_direct_member_write() THEN
    RETURN NEW;
  END IF;
  NEW.id                  := OLD.id;
  NEW.slug                := OLD.slug;
  NEW.follower_count      := OLD.follower_count;
  NEW.response_time_hours := OLD.response_time_hours;
  NEW.status              := OLD.status;
  NEW.deleted_at          := OLD.deleted_at;
  NEW.created_at          := OLD.created_at;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_members_protected_columns ON public.members;
CREATE TRIGGER guard_members_protected_columns
  BEFORE UPDATE ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.guard_members_protected_columns();

-- Member rows are created by handle_new_user() and deleted by account deletion (service role).
DROP POLICY IF EXISTS "Users can insert own member row" ON public.members;
REVOKE INSERT, DELETE ON public.members FROM anon, authenticated;

-- listings: the seller edits the listing; ownership, counters, the hold and the sale are the
-- platform's. A shop listing is managed by staff whose role grants Listings, whoever listed it.
CREATE OR REPLACE FUNCTION public.can_manage_listing(p_seller_id uuid, p_shop_id uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
AS $$
  SELECT CASE
    WHEN p_shop_id IS NULL THEN p_seller_id = (SELECT auth.uid())
    ELSE public.shop_member_has_permission(p_shop_id, 'listings', 'full')
  END;
$$;

REVOKE ALL ON FUNCTION public.can_manage_listing(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_manage_listing(uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.guard_listings_protected_columns()
  RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = public
AS $$
BEGIN
  IF NOT public.is_direct_member_write() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- The member listing it is recorded; a shop listing belongs to the shop, not to them.
    NEW.seller_id      := (SELECT auth.uid());
    NEW.member_id      := CASE WHEN NEW.shop_id IS NULL THEN (SELECT auth.uid()) END;
    NEW.view_count     := 0;
    NEW.favorite_count := 0;
    NEW.inquiry_count  := 0;
    NEW.watcher_count  := 0;
    NEW.is_featured    := false;
    NEW.sold_at        := NULL;
    NEW.deleted_at     := NULL;
    IF NEW.status NOT IN ('draft', 'active') THEN
      RAISE EXCEPTION 'listing_status_forbidden: a new listing is a draft or active'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  NEW.id             := OLD.id;
  NEW.seller_id      := OLD.seller_id;
  NEW.member_id      := OLD.member_id;
  NEW.shop_id        := OLD.shop_id;
  NEW.view_count     := OLD.view_count;
  NEW.favorite_count := OLD.favorite_count;
  NEW.inquiry_count  := OLD.inquiry_count;
  NEW.watcher_count  := OLD.watcher_count;
  NEW.is_featured    := OLD.is_featured;
  NEW.created_at     := OLD.created_at;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    -- `reserved` is a checkout hold (try_reserve_listing); `deleted` is final; a sold listing
    -- can only be removed from view, never put back on sale.
    IF NEW.status = 'reserved'
       OR OLD.status IN ('reserved', 'deleted')
       OR (OLD.status = 'sold' AND NEW.status <> 'deleted') THEN
      RAISE EXCEPTION 'listing_status_forbidden: % to %', OLD.status, NEW.status
        USING ERRCODE = '42501';
    END IF;
  END IF;
  -- sold_at is stamped with a sale, never rewritten afterwards; deleted_at never cleared.
  IF NOT (NEW.status = 'sold' AND OLD.status <> 'sold') THEN
    NEW.sold_at := OLD.sold_at;
  END IF;
  IF OLD.deleted_at IS NOT NULL THEN
    NEW.deleted_at := OLD.deleted_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_listings_protected_columns ON public.listings;
CREATE TRIGGER guard_listings_protected_columns
  BEFORE INSERT OR UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.guard_listings_protected_columns();

DROP POLICY IF EXISTS "Users can insert own listings" ON public.listings;
CREATE POLICY "Users can insert own listings"
  ON public.listings FOR INSERT
  TO authenticated
  WITH CHECK (public.can_manage_listing((SELECT auth.uid()), shop_id));

DROP POLICY IF EXISTS "Users can update own listings" ON public.listings;
CREATE POLICY "Users can update own listings"
  ON public.listings FOR UPDATE
  TO authenticated
  USING (public.can_manage_listing(seller_id, shop_id))
  WITH CHECK (public.can_manage_listing(seller_id, shop_id));

DROP POLICY IF EXISTS "Users can delete own listings" ON public.listings;
CREATE POLICY "Users can delete own listings"
  ON public.listings FOR DELETE
  TO authenticated
  USING (public.can_manage_listing(seller_id, shop_id) AND status = 'draft');

DROP POLICY IF EXISTS "Listings are viewable when active, sold, or by owner" ON public.listings;
CREATE POLICY "Listings are viewable when active, sold, or by owner"
  ON public.listings FOR SELECT
  TO anon, authenticated
  USING (
    (status IN ('active', 'reserved', 'sold') AND deleted_at IS NULL)
    OR (shop_id IS NULL AND (seller_id = (SELECT auth.uid()) OR member_id = (SELECT auth.uid())))
    OR (shop_id IS NOT NULL AND public.shop_member_has_permission(shop_id, 'listings', 'view'))
  );

DROP POLICY IF EXISTS "Users can insert photos for own listings" ON public.listing_photos;
CREATE POLICY "Users can insert photos for own listings"
  ON public.listing_photos FOR INSERT
  TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.listings l
    WHERE l.id = listing_photos.listing_id AND public.can_manage_listing(l.seller_id, l.shop_id)
  ));

DROP POLICY IF EXISTS "Users can update photos for own listings" ON public.listing_photos;
CREATE POLICY "Users can update photos for own listings"
  ON public.listing_photos FOR UPDATE
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.listings l
    WHERE l.id = listing_photos.listing_id AND public.can_manage_listing(l.seller_id, l.shop_id)
  ));

DROP POLICY IF EXISTS "Users can delete photos for own listings" ON public.listing_photos;
CREATE POLICY "Users can delete photos for own listings"
  ON public.listing_photos FOR DELETE
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.listings l
    WHERE l.id = listing_photos.listing_id AND public.can_manage_listing(l.seller_id, l.shop_id)
  ));

DROP POLICY IF EXISTS "Listing photos are viewable with their listing" ON public.listing_photos;
CREATE POLICY "Listing photos are viewable with their listing"
  ON public.listing_photos FOR SELECT
  TO anon, authenticated
  USING (EXISTS (
    SELECT 1 FROM public.listings l
    WHERE l.id = listing_photos.listing_id
      AND (
        (l.status IN ('active', 'reserved', 'sold') AND l.deleted_at IS NULL)
        OR (l.shop_id IS NULL AND (l.seller_id = (SELECT auth.uid()) OR l.member_id = (SELECT auth.uid())))
        OR (l.shop_id IS NOT NULL AND public.shop_member_has_permission(l.shop_id, 'listings', 'view'))
      )
  ));

-- addresses: the owner's own rows; user_id cannot move (the policies' WITH CHECK) and the
-- timestamps are the database's.
CREATE OR REPLACE FUNCTION public.guard_addresses_protected_columns()
  RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = public
AS $$
BEGIN
  IF public.is_direct_member_write() THEN
    NEW.id         := OLD.id;
    NEW.user_id    := OLD.user_id;
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_addresses_protected_columns ON public.addresses;
CREATE TRIGGER guard_addresses_protected_columns
  BEFORE UPDATE ON public.addresses
  FOR EACH ROW EXECUTE FUNCTION public.guard_addresses_protected_columns();

-- shop_members: invites, role changes and removals by the owner go through the API (service
-- role). A direct write let an owner enrol any member without an invite, or move a membership
-- row to another member or shop. Leaving a shop yourself, or an owner removing someone, stays.
DROP POLICY IF EXISTS "Only shop owner can add members" ON public.shop_members;
DROP POLICY IF EXISTS "Only shop owner can update member roles" ON public.shop_members;
DROP POLICY IF EXISTS "Only shop owner can remove members" ON public.shop_members;
REVOKE INSERT, UPDATE ON public.shop_members FROM anon, authenticated;

-- ------------------------------------------------------------
-- 6. The shop is the seller of record for shop listings
-- ------------------------------------------------------------
--
-- orders.shop_id (from the listing at sale time) names the seller of a shop sale; orders.seller_id
-- keeps recording the member who listed it, and grants that member nothing. Access to a shop
-- order is current membership whose role grants Orders (orders_shop_staff_select), or being the
-- buyer. Payout goes to shops.stripe_account_id (release-escrow-store.ts); earnings and Sales in
-- shop context include these orders, a member's never do.

DROP POLICY IF EXISTS "orders_seller_select" ON public.orders;
CREATE POLICY "orders_seller_select"
  ON public.orders FOR SELECT
  TO authenticated
  USING (shop_id IS NULL AND seller_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Order parties can read disputes" ON public.order_disputes;
CREATE POLICY "Order parties can read disputes"
  ON public.order_disputes FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_disputes.order_id
        AND (
          o.buyer_id = (SELECT auth.uid())
          OR (o.shop_id IS NULL AND o.seller_id = (SELECT auth.uid()))
          OR (o.shop_id IS NOT NULL
              AND public.shop_member_has_permission(o.shop_id, 'orders', 'view'))
        )
    )
  );

-- An offer on a shop listing is the shop's to answer (staff with Pricing, offers_select_shop_staff);
-- the member who listed it reads it only while it is their own listing.
DROP POLICY IF EXISTS "offers_select_buyer_seller" ON public.offers;
CREATE POLICY "offers_select_buyer_seller"
  ON public.offers FOR SELECT
  TO authenticated
  USING (
    buyer_id = (SELECT auth.uid())
    OR (
      seller_id = (SELECT auth.uid())
      AND NOT EXISTS (
        SELECT 1 FROM public.listings l WHERE l.id = offers.listing_id AND l.shop_id IS NOT NULL
      )
    )
  );

-- Sales count: the order's own seller of record.
CREATE OR REPLACE FUNCTION public.count_released_sale()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_shop_id UUID;
BEGIN
  IF NEW.status <> 'released' OR NEW.sale_counted_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  v_shop_id := NEW.shop_id;
  IF v_shop_id IS NULL THEN
    SELECT l.shop_id INTO v_shop_id FROM public.listings l WHERE l.id = NEW.listing_id;
  END IF;

  PERFORM set_config('nessi.sales_count', 'on', true);
  IF v_shop_id IS NOT NULL THEN
    UPDATE public.shops SET total_transactions = total_transactions + 1 WHERE id = v_shop_id;
  ELSIF NEW.seller_id IS NOT NULL THEN
    UPDATE public.members SET total_transactions = total_transactions + 1 WHERE id = NEW.seller_id;
  END IF;
  PERFORM set_config('nessi.sales_count', 'off', true);

  NEW.sale_counted_at := now();
  RETURN NEW;
END;
$$;

-- Account deletion takes down the member's own listings and those of shops they own (which go
-- with them). A shop listing they merely listed stays with the shop; listings.seller_id becomes
-- NULL through its foreign key and the shop remains its seller.
CREATE OR REPLACE FUNCTION public.handle_member_deletion()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.listings
  SET deleted_at = now(),
      status = CASE WHEN status = 'sold' THEN status ELSE 'deleted'::listing_status END
  WHERE deleted_at IS NULL
    AND (
      (shop_id IS NULL AND seller_id = OLD.id)
      OR shop_id IN (SELECT id FROM public.shops WHERE owner_id = OLD.id)
    );

  DELETE FROM public.slugs
  WHERE entity_type = 'member' AND entity_id = OLD.id;

  DELETE FROM public.slugs
  WHERE entity_type = 'shop' AND entity_id IN (
    SELECT id FROM public.shops WHERE owner_id = OLD.id
  );

  RETURN OLD;
END;
$function$;

-- offers.seller_id cascaded from members, so a lister's account deletion erased every offer on
-- the shop listings they had listed, accepted ones included. The listing's seller can be null.
ALTER TABLE public.offers ALTER COLUMN seller_id DROP NOT NULL;
ALTER TABLE public.offers DROP CONSTRAINT IF EXISTS offers_seller_id_fkey;
ALTER TABLE public.offers
  ADD CONSTRAINT offers_seller_id_fkey
  FOREIGN KEY (seller_id) REFERENCES public.members(id) ON DELETE SET NULL;

-- ------------------------------------------------------------
-- 7. Message photos are private
-- ------------------------------------------------------------
--
-- The bucket was public, so anyone holding a URL (a former participant, someone it was forwarded
-- to, a member blocked since) could read a private photo forever. The bucket is now private;
-- the API signs a short-lived URL for each photo, on the server, for a reader who can access
-- the thread. Messages store the storage path (`images[].path`); old rows stored the public URL
-- and are rewritten to the path here.

UPDATE storage.buckets SET public = false WHERE id = 'message-images';

UPDATE public.messages m
SET metadata = jsonb_set(
  m.metadata,
  '{images}',
  (
    SELECT coalesce(jsonb_agg(
      CASE
        WHEN img ? 'path' THEN img
        ELSE (img - 'url') || jsonb_build_object(
          'path',
          regexp_replace(img ->> 'url', '^.*/storage/v1/object/(public|sign)/message-images/([^?]*).*$', '\2')
        )
      END
    ), '[]'::jsonb)
    FROM jsonb_array_elements(m.metadata -> 'images') AS img
  )
)
WHERE m.type = 'image'
  AND jsonb_typeof(m.metadata -> 'images') = 'array'
  AND EXISTS (
    SELECT 1 FROM jsonb_array_elements(m.metadata -> 'images') AS img WHERE NOT img ? 'path'
  );

-- ------------------------------------------------------------
-- 8. Slugs are reserved and released by the server only
-- ------------------------------------------------------------
--
-- Both functions are SECURITY DEFINER and were executable by every member with no ownership
-- check, so any member could release another member's or a shop's slug and claim it. Only the
-- API calls them (with the service role, after its own checks).

ALTER FUNCTION public.reserve_slug(text, text, uuid) SET search_path = public;
ALTER FUNCTION public.release_slug(text, uuid) SET search_path = public;
REVOKE ALL ON FUNCTION public.reserve_slug(text, text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_slug(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_slug(text, text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_slug(text, uuid) TO service_role;
