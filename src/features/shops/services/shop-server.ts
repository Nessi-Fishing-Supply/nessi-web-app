import { createClient } from '@/libs/supabase/server';
import type { Shop } from '@/features/shops/types/shop';

export async function getShopBySlugServer(slug: string): Promise<Shop | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('shops')
    .select('*')
    .eq('slug', slug)
    .is('deleted_at', null)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(`Failed to fetch shop by slug: ${error.message}`);
  }

  return data;
}

/** The public card of a shop's owner, for the shop page's "Run by" link back to their profile. */
export async function getShopOwnerServer(
  ownerId: string,
): Promise<{ first_name: string | null; last_name: string | null; slug: string } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('members')
    .select('first_name, last_name, slug')
    .eq('id', ownerId)
    .maybeSingle();

  if (error) throw new Error(`Failed to fetch shop owner: ${error.message}`);
  return data;
}

/** Live shops a member owns, oldest first, for the member page's link to their shop. */
export async function getShopsOwnedByMemberServer(
  memberId: string,
): Promise<
  Pick<Shop, 'id' | 'shop_name' | 'slug' | 'avatar_url' | 'average_rating' | 'review_count'>[]
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('shops')
    .select('id, shop_name, slug, avatar_url, average_rating, review_count')
    .eq('owner_id', memberId)
    .is('deleted_at', null)
    .order('created_at', { ascending: true });

  if (error) throw new Error(`Failed to fetch shops owned by member: ${error.message}`);
  return data ?? [];
}
