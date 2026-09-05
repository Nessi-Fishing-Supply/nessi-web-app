import { formatMemberName } from '@/features/members/utils/format-name';
import type { ListingSeller, ListingWithPhotos } from '@/features/listings/types/listing';

/**
 * The seller join behind the product card's seller line.
 *
 * A listing carries two identities at once. `seller_id` is always the member who created it, and
 * `shop_id` is set only when that member listed on behalf of a shop. The design system's card names
 * the SHOP when there is one and the member otherwise, so both have to be fetched and the shop has
 * to win. Both are embedded in a single round trip rather than resolved afterwards, because this
 * runs on the busiest query in the app and a second query per listing would be N+1 on a grid.
 *
 * `members` is embedded with an explicit foreign-key hint. There are two foreign keys from
 * `listings` to `members` (`listings_seller_id_fkey` on `seller_id` and `products_member_id_fkey`
 * on `member_id`), so PostgREST cannot pick one on its own and an un-hinted embed fails outright.
 * `seller_id` is the hinted one because it is NOT NULL — `member_id` is null on every shop listing.
 *
 * The select stays narrow on purpose: a display name, the slug the profile link needs, and the
 * avatar. No counts, no ratings, no bio.
 */
export const LISTING_SELLER_SELECT =
  'seller_member:members!listings_seller_id_fkey(first_name, last_name, slug, avatar_url), ' +
  'seller_shop:shops(shop_name, slug, avatar_url, is_verified)';

/** `*, listing_photos(*)` plus the seller embeds — the select every card-feeding query uses. */
export const LISTING_CARD_SELECT = `*, listing_photos(*), ${LISTING_SELLER_SELECT}`;

type EmbeddedMember = {
  first_name: string | null;
  last_name: string | null;
  slug: string | null;
  avatar_url: string | null;
};

type EmbeddedShop = {
  shop_name: string | null;
  slug: string | null;
  avatar_url: string | null;
  is_verified: boolean | null;
};

type SellerEmbeds = {
  seller_member?: EmbeddedMember | EmbeddedMember[] | null;
  seller_shop?: EmbeddedShop | EmbeddedShop[] | null;
};

/**
 * PostgREST returns a many-to-one embed as a single object, but the same select shape comes back as
 * a one-element array under a few planner paths and through the generated types. Normalizing here
 * means the mapper below never has to care which it got.
 */
function first<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function nonEmpty(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/**
 * Collapses the two embeds into one `ListingSeller`, and strips them off the row so the payload
 * crossing the wire carries the seller once rather than twice.
 *
 * A seller with no usable name resolves to `null` rather than to an empty line: the card renders
 * nothing at all in that case, which is better than a blank row where a name should be.
 */
export function attachSeller(row: unknown): ListingWithPhotos {
  const { seller_member, seller_shop, ...rest } = (row ?? {}) as SellerEmbeds &
    Record<string, unknown>;

  const shop = first(seller_shop);
  const member = first(seller_member);

  const shopName = nonEmpty(shop?.shop_name);
  const memberName = nonEmpty(formatMemberName(member?.first_name ?? '', member?.last_name ?? ''));

  let seller: ListingSeller | null = null;

  if (shop && shopName) {
    seller = {
      kind: 'shop',
      name: shopName,
      slug: shop.slug ?? '',
      avatar_url: shop.avatar_url ?? null,
      is_verified: shop.is_verified ?? false,
    };
  } else if (member && memberName) {
    seller = {
      kind: 'member',
      name: memberName,
      slug: member.slug ?? '',
      avatar_url: member.avatar_url ?? null,
    };
  }

  return { ...rest, seller } as ListingWithPhotos;
}

/** `attachSeller` over a result set, tolerating the `null` Supabase returns on an empty read. */
export function attachSellers(rows: readonly unknown[] | null | undefined): ListingWithPhotos[] {
  return (rows ?? []).map(attachSeller);
}
