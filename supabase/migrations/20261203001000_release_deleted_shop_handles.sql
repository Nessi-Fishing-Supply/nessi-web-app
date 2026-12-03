-- A deleted shop's handle is released for reuse (verify-seller #1).
--
-- The shared `slugs` table already released a deleted shop's handle, so the availability check
-- said "Handle is available", but the soft-deleted `shops` row still held the slug under the
-- table-wide `shops_slug_key`, and creating the shop again failed with a 500.
--
-- Rule: only a live shop holds its handle. Uniqueness on `shops.slug` covers live rows only (the
-- shared `slugs` table stays the one namespace across members and shops), and soft-deleting a
-- shop releases its `slugs` row in the database itself, so no API path can leave the two
-- disagreeing.
--
-- Members: a member is hard-deleted (the auth user cascade removes the row, and
-- handle_member_deletion releases the slug), so the members table cannot hold a released handle.

begin;

alter table public.shops drop constraint if exists shops_slug_key;
create unique index if not exists shops_slug_live_key
  on public.shops (slug)
  where deleted_at is null;

create or replace function public.release_deleted_shop_slug()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.deleted_at is not null and old.deleted_at is null then
    delete from public.slugs where entity_type = 'shop' and entity_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_shop_soft_deleted_release_slug on public.shops;
create trigger on_shop_soft_deleted_release_slug
  after update of deleted_at on public.shops
  for each row
  execute function public.release_deleted_shop_slug();

-- Backfill: any deleted shop still holding a handle gives it up.
delete from public.slugs s
using public.shops sh
where s.entity_type = 'shop'
  and s.entity_id = sh.id
  and sh.deleted_at is not null;

commit;
