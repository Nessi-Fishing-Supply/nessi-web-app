-- A cart line can hold more than one unit of a listing that has several available
-- (listings.quantity). Existing rows are single units.
ALTER TABLE public.cart_items
  ADD COLUMN quantity integer NOT NULL DEFAULT 1;

ALTER TABLE public.cart_items
  ADD CONSTRAINT cart_items_quantity_at_least_one CHECK (quantity >= 1);
