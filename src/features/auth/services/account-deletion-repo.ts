import type { createAdminClient } from '@/libs/supabase/admin';
import {
  IN_FLIGHT_ORDER_STATUSES,
  type AccountDeletionRepo,
} from '@/features/auth/services/account-deletion';

type Admin = ReturnType<typeof createAdminClient>;

/** Supabase implementation of `AccountDeletionRepo` (service role: it reads both sides of orders). */
export function createAccountDeletionRepo(admin: Admin): AccountDeletionRepo {
  return {
    async activeShops(userId) {
      const { data, error } = await admin
        .from('shops')
        .select('id, shop_name')
        .eq('owner_id', userId)
        .is('deleted_at', null);
      if (error) throw new Error(error.message);
      return data ?? [];
    },

    async inFlightOrders(userId) {
      const { data, error } = await admin
        .from('orders')
        .select(
          'id, buyer_id, seller_id, status, escrow_status, fulfillment_method, created_at, shipped_at, delivered_at, verification_deadline, released_at, buyer_accepted_at, carrier, listing:listings(title)',
        )
        // A shop's sale is the shop's: the member who listed it is not a party to it.
        .or(`buyer_id.eq.${userId},and(seller_id.eq.${userId},shop_id.is.null)`)
        .in('status', [...IN_FLIGHT_ORDER_STATUSES])
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) => {
        const listing = Array.isArray(row.listing) ? row.listing[0] : row.listing;
        return {
          id: row.id,
          buyer_id: row.buyer_id,
          seller_id: row.seller_id,
          status: row.status,
          escrow_status: row.escrow_status,
          fulfillment_method: row.fulfillment_method,
          created_at: row.created_at,
          shipped_at: row.shipped_at,
          delivered_at: row.delivered_at,
          verification_deadline: row.verification_deadline,
          released_at: row.released_at,
          buyer_accepted_at: row.buyer_accepted_at,
          carrier: row.carrier,
          title: (listing as { title?: string } | null)?.title ?? 'An order',
        };
      });
    },

    async ownedShops(userId) {
      const { data, error } = await admin
        .from('shops')
        .select('id, hero_banner_url')
        .eq('owner_id', userId);
      if (error) throw new Error(error.message);
      return data ?? [];
    },

    async keptListingIds(userId, listingIds) {
      const [{ data, error }, { data: shopListings, error: shopError }] = await Promise.all([
        admin.from('orders').select('listing_id').eq('seller_id', userId),
        listingIds.length > 0
          ? admin.from('listings').select('id').in('id', listingIds).not('shop_id', 'is', null)
          : Promise.resolve({ data: [] as { id: string }[], error: null }),
      ]);
      if (error) throw new Error(error.message);
      if (shopError) throw new Error(shopError.message);
      return new Set([
        ...(data ?? []).map((row) => row.listing_id),
        ...(shopListings ?? []).map((row) => row.id),
      ]);
    },

    async shopListingPhotos(shopIds) {
      const { data: listings, error } = await admin
        .from('listings')
        .select('id')
        .in('shop_id', shopIds);
      if (error) throw new Error(error.message);
      const ids = (listings ?? []).map((l) => l.id);
      if (ids.length === 0) return [];
      const { data: photos, error: photoError } = await admin
        .from('listing_photos')
        .select('listing_id, image_url, thumbnail_url')
        .in('listing_id', ids);
      if (photoError) throw new Error(photoError.message);
      return photos ?? [];
    },

    async sentMessageMetadata(userId) {
      const { data, error } = await admin
        .from('messages')
        .select('metadata')
        .eq('sender_id', userId)
        .not('metadata', 'is', null);
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) => row.metadata);
    },

    async listFolder(bucket, prefix) {
      const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: 1000 });
      if (error) throw new Error(error.message);
      // The Storage API reports a folder as an entry with a null id.
      return (data ?? []).map((item) => ({ name: item.name, isFolder: item.id === null }));
    },

    async deleteUser(userId) {
      const { error } = await admin.auth.admin.deleteUser(userId);
      return { error: error ? error.message : null };
    },

    async removeObjects(bucket, paths) {
      // The Storage API takes up to 1,000 paths per call.
      for (let i = 0; i < paths.length; i += 1000) {
        const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 1000));
        if (error) throw new Error(error.message);
      }
    },
  };
}
