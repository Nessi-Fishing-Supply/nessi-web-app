/**
 * Account deletion, all-or-nothing.
 *
 * 1. Every blocking condition is checked first (active shops, orders still in flight on either
 *    side). If any holds, nothing is touched and the caller gets the full list.
 * 2. The auth user is deleted. Everything in the database happens inside that one delete: the
 *    member row cascades, `handle_member_deletion()` takes the member's listings down and releases
 *    slugs, and orders / reviews / disputes keep their rows with the member's id set to null
 *    ("Former Member"). If it fails, nothing has changed.
 * 3. Storage is cleaned up afterwards, best-effort (the Storage API cannot join a transaction).
 *    Paths are collected before step 2, because the rows that locate them (messages, shops)
 *    are gone after it.
 *
 * The data access is injected (`AccountDeletionRepo`) so the order of operations is testable;
 * `createAccountDeletionRepo` in `account-deletion-repo.ts` is the Supabase implementation.
 */

import { describeBuyerOrder } from '@/features/orders/utils/buyer-order-status';
import { describeSellerOrder } from '@/features/orders/utils/seller-order-status';

/** Orders that still need both parties: money held, or a problem report under review. */
export const IN_FLIGHT_ORDER_STATUSES = [
  'paid',
  'shipped',
  'delivered',
  'verification',
  'disputed',
] as const;

export interface InFlightOrderRow {
  id: string;
  buyer_id: string | null;
  seller_id: string | null;
  status: string;
  title: string;
  /** What the order pages read to word its state; older callers may leave these out. */
  fulfillment_method?: string | null;
  escrow_status?: string;
  created_at?: string;
  shipped_at?: string | null;
  delivered_at?: string | null;
  verification_deadline?: string | null;
  released_at?: string | null;
  buyer_accepted_at?: string | null;
  carrier?: string | null;
}

export interface BlockingOrder {
  id: string;
  role: 'buyer' | 'seller';
  title: string;
  /** Where the order stands, from the member's side, in a few words. */
  state: string;
  href: string;
}

export interface DeletionBlockers {
  shops: Array<{ id: string; shop_name: string }>;
  orders: BlockingOrder[];
}

export type DeleteAccountResult =
  | { ok: true }
  | { ok: false; reason: 'BLOCKED'; blockers: DeletionBlockers }
  | { ok: false; reason: 'FAILED'; error: string };

export interface AccountDeletionRepo {
  activeShops(userId: string): Promise<Array<{ id: string; shop_name: string }>>;
  inFlightOrders(userId: string): Promise<InFlightOrderRow[]>;
  /** Every shop the member owns, soft-deleted ones included — they are hard-deleted with them. */
  ownedShops(userId: string): Promise<Array<{ id: string; hero_banner_url: string | null }>>;
  /**
   * Of `listingIds` (the folders in the member's photo storage), those whose photos outlive the
   * member: listings an order points at (the buyer's record shows them), and shop listings, which
   * stay with the shop whoever uploaded their photos.
   */
  keptListingIds(userId: string, listingIds: string[]): Promise<Set<string>>;
  shopListingPhotos(
    shopIds: string[],
  ): Promise<Array<{ listing_id: string; image_url: string; thumbnail_url: string | null }>>;
  /** `metadata` of every message the member sent. */
  sentMessageMetadata(userId: string): Promise<unknown[]>;
  listFolder(bucket: string, prefix: string): Promise<Array<{ name: string; isFolder: boolean }>>;
  deleteUser(userId: string): Promise<{ error: string | null }>;
  removeObjects(bucket: string, paths: string[]): Promise<void>;
}

/**
 * The pill label each order page shows for it (`describeBuyerOrder` / `describeSellerOrder`), so
 * the refusal and the page agree: a pickup order is "Arrange pickup", never "waiting to ship".
 */
function orderState(row: InFlightOrderRow, role: 'buyer' | 'seller'): string {
  const base = {
    status: row.status,
    escrow_status: row.escrow_status ?? 'held',
    fulfillment_method: row.fulfillment_method ?? 'shipping',
    created_at: row.created_at ?? new Date().toISOString(),
    shipped_at: row.shipped_at ?? null,
    delivered_at: row.delivered_at ?? null,
    verification_deadline: row.verification_deadline ?? null,
    released_at: row.released_at ?? null,
    buyer_accepted_at: row.buyer_accepted_at ?? null,
  };
  if (role === 'buyer') {
    return describeBuyerOrder({ ...base, carrier: row.carrier ?? null, sellerName: 'the seller' })
      .label;
  }
  return describeSellerOrder(
    {
      ...base,
      id: row.id,
      amount_cents: 0,
      nessi_fee_cents: 0,
      shipping_cost_cents: 0,
      buyerName: null,
    },
    { payoutsReady: false },
  ).label;
}

function toBlockingOrder(row: InFlightOrderRow, userId: string): BlockingOrder {
  const role = row.buyer_id === userId ? 'buyer' : 'seller';
  return {
    id: row.id,
    role,
    title: row.title,
    state: orderState(row, role),
    href:
      role === 'buyer'
        ? `/dashboard/orders?orderId=${row.id}`
        : `/dashboard/sales?orderId=${row.id}`,
  };
}

/** The object path inside `bucket` for one of its public URLs, or null. */
export function storagePathFromPublicUrl(bucket: string, url: unknown): string | null {
  if (typeof url !== 'string') return null;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const index = url.indexOf(marker);
  if (index === -1) return null;
  return url.slice(index + marker.length) || null;
}

/**
 * `message-images` paths (`threads/{thread_id}/{msg_id}/{uuid}.webp`) from message metadata.
 * The `{msg_id}` folder is minted by the upload route, not the message's id, so the only record
 * of which photos a member sent is the `images[]` the message carries: `path` since the bucket
 * went private (2026-12-03), a public `url` on older rows.
 */
export function messageImagePaths(metadata: unknown[]): string[] {
  const paths: string[] = [];
  for (const entry of metadata) {
    if (!entry || typeof entry !== 'object') continue;
    const images = (entry as { images?: unknown }).images;
    if (!Array.isArray(images)) continue;
    for (const image of images) {
      const stored = (image as { path?: unknown } | null)?.path;
      const path =
        typeof stored === 'string' && stored
          ? stored
          : storagePathFromPublicUrl('message-images', (image as { url?: unknown } | null)?.url);
      if (path) paths.push(path);
    }
  }
  return paths;
}

async function findBlockers(repo: AccountDeletionRepo, userId: string): Promise<DeletionBlockers> {
  const [shops, orders] = await Promise.all([
    repo.activeShops(userId),
    repo.inFlightOrders(userId),
  ]);
  return { shops, orders: orders.map((row) => toBlockingOrder(row, userId)) };
}

/** Every file under `prefix`, walking folders (listing photos keep thumbnails in `thumbs/`). */
async function listFilesDeep(
  repo: AccountDeletionRepo,
  bucket: string,
  prefix: string,
  depth = 3,
): Promise<string[]> {
  if (depth === 0) return [];
  const entries = await repo.listFolder(bucket, prefix);
  const files: string[] = [];
  for (const entry of entries) {
    const path = `${prefix}/${entry.name}`;
    if (entry.isFolder) files.push(...(await listFilesDeep(repo, bucket, path, depth - 1)));
    else files.push(path);
  }
  return files;
}

interface StoragePlan {
  'profile-assets': string[];
  'listing-images': string[];
  'message-images': string[];
}

async function collectStorage(repo: AccountDeletionRepo, userId: string): Promise<StoragePlan> {
  const plan: StoragePlan = {
    'profile-assets': [`members/${userId}/avatar.webp`],
    'listing-images': [],
    'message-images': [],
  };

  // Photos of a listing someone bought stay (the buyer's order record shows them), and so do a
  // shop listing's: the listing stays on sale with the shop.
  // Member listing photos: {user_id}/{listing_id}/{uuid}.webp and …/thumbs/{uuid}.webp
  const listingFolders = await repo.listFolder('listing-images', userId);
  const ordered = await repo.keptListingIds(
    userId,
    listingFolders.filter((entry) => entry.isFolder).map((entry) => entry.name),
  );
  for (const entry of listingFolders) {
    if (entry.isFolder) {
      if (ordered.has(entry.name)) continue;
      plan['listing-images'].push(
        ...(await listFilesDeep(repo, 'listing-images', `${userId}/${entry.name}`)),
      );
    } else {
      plan['listing-images'].push(`${userId}/${entry.name}`);
    }
  }

  // Shops (hard-deleted with the member): avatar, banner, and their unsold listing photos.
  const shops = await repo.ownedShops(userId);
  if (shops.length > 0) {
    for (const shop of shops) {
      plan['profile-assets'].push(`shops/${shop.id}/avatar.webp`);
      const banner = storagePathFromPublicUrl('profile-assets', shop.hero_banner_url);
      if (banner) plan['profile-assets'].push(banner);
    }
    const photos = await repo.shopListingPhotos(shops.map((s) => s.id));
    for (const photo of photos) {
      if (ordered.has(photo.listing_id)) continue;
      for (const url of [photo.image_url, photo.thumbnail_url]) {
        const path = storagePathFromPublicUrl('listing-images', url);
        if (path && !plan['listing-images'].includes(path)) plan['listing-images'].push(path);
      }
    }
  }

  // Photos the member sent in messages (their messages are deleted with them).
  plan['message-images'] = messageImagePaths(await repo.sentMessageMetadata(userId));

  return plan;
}

export async function deleteAccount(
  repo: AccountDeletionRepo,
  userId: string,
): Promise<DeleteAccountResult> {
  const blockers = await findBlockers(repo, userId);
  if (blockers.shops.length > 0 || blockers.orders.length > 0) {
    return { ok: false, reason: 'BLOCKED', blockers };
  }

  let plan: StoragePlan | null = null;
  try {
    plan = await collectStorage(repo, userId);
  } catch (error) {
    // Read-only; a failure here only means some files outlive the account. Log and go on.
    console.error('Account deletion: storage path collection failed', error);
  }

  const { error } = await repo.deleteUser(userId);
  if (error) return { ok: false, reason: 'FAILED', error };

  if (plan) {
    for (const bucket of Object.keys(plan) as Array<keyof StoragePlan>) {
      if (plan[bucket].length === 0) continue;
      try {
        await repo.removeObjects(bucket, plan[bucket]);
      } catch (removeError) {
        console.error(`Account deletion: ${bucket} cleanup failed`, removeError);
      }
    }
  }

  return { ok: true };
}
