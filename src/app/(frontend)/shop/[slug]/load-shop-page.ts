import { cache } from 'react';
import { getShopBySlugServer } from '@/features/shops/services/shop-server';
import { isBlockedByServer } from '@/features/blocks';
import { createClient } from '@/libs/supabase/server';

/**
 * Everything that decides whether `/shop/[slug]` exists for this viewer: the shop, and no block
 * between viewer and owner. `null` means 404.
 *
 * Cached per request, so the segment layout (which 404s before anything streams) and the page
 * share one lookup.
 */
export const loadShopPage = cache(async (slug: string) => {
  const shop = await getShopBySlugServer(slug);
  if (!shop) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const currentUserId = user?.id ?? null;

  if (await isBlockedByServer(currentUserId, shop.owner_id)) return null;
  return { shop, currentUserId };
});
