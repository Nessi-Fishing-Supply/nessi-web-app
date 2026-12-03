import type { createClient } from '@/libs/supabase/server';

type Supabase = Awaited<ReturnType<typeof createClient>>;
type ListingRow = { seller_id: string | null; shop_id: string | null };

/**
 * What a reader is never shown in a strip: listings they made, and listings of a shop they work in.
 * One definition for the recommendation strips and every Home block (Sam saw his own waders under
 * "You might also like"; Earl saw his shop's lures under "Under $50").
 *
 * Always resolved per request from the signed-in viewer, never cached across viewers: the result is
 * one member's ownership, and a shared cache would hand it to the next member.
 */
export type ViewerOwnership = {
  viewerId: string;
  shopIds: string[];
  owns: (row: ListingRow) => boolean;
};

export async function getViewerOwnership(
  supabase: Supabase,
  viewerId: string | null | undefined,
): Promise<ViewerOwnership | null> {
  if (!viewerId) return null;
  const { data } = await supabase.from('shop_members').select('shop_id').eq('member_id', viewerId);
  const shopIds = [
    ...new Set(
      ((data ?? []) as { shop_id: string | null }[])
        .map((r) => r.shop_id)
        .filter((id): id is string => !!id),
    ),
  ];
  const shopSet = new Set(shopIds);
  return {
    viewerId,
    shopIds,
    owns: (row) => row.seller_id === viewerId || (row.shop_id !== null && shopSet.has(row.shop_id)),
  };
}

/** The ownership of whoever is signed in on this request's server client, or null for a guest. */
export async function getSignedInViewerOwnership(
  supabase: Supabase,
): Promise<ViewerOwnership | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return getViewerOwnership(supabase, user?.id);
}

/** Drops the viewer's own rows. A guest (null ownership) keeps everything. */
export function withoutViewerListings<T extends ListingRow>(
  rows: T[] | null | undefined,
  ownership: ViewerOwnership | null,
): T[] {
  return ownership ? (rows ?? []).filter((row) => !ownership.owns(row)) : (rows ?? []);
}

// Structural, so any PostgREST filter builder fits without naming its many generics.
type FilterBuilder = {
  neq: (column: string, value: string) => unknown;
  or: (filters: string) => unknown;
};

/**
 * The same rule inside a listings query, so a `limit` still fills: not the viewer's, and not one of
 * their shops'. A guest's query is returned untouched.
 */
export function excludeViewerListings<Q extends FilterBuilder>(
  query: Q,
  ownership: ViewerOwnership | null,
): Q {
  if (!ownership) return query;
  let q = query.neq('seller_id', ownership.viewerId) as Q;
  if (ownership.shopIds.length > 0) {
    q = q.or(`shop_id.is.null,shop_id.not.in.(${ownership.shopIds.join(',')})`) as Q;
  }
  return q;
}
