import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { getServerUser } from '@/features/auth/services/server-user';
import ShopDirectory from '@/features/shops/components/shop-directory';
import DirectoryHeader, {
  getDirectoryFacts,
} from '@/features/shops/components/shop-directory/directory-header';
import {
  applyShopDirectoryQuery,
  DEFAULT_DIRECTORY_SORT,
  getDirectoryCategories,
  isFiltered,
  parseShopDirectoryQuery,
} from '@/features/shops/components/shop-directory/directory-query';
import { getShopDirectoryServer } from '@/features/shops/services/shop-server';
import { makeServerQueryClient } from '@/libs/query-client-server';

type SearchParams = Record<string, string | string[] | undefined>;

interface ShopsPageProps {
  searchParams: Promise<SearchParams>;
}

const DESCRIPTION =
  'Browse independent tackle shops and makers on Nessi. Each has its own storefront, ratings from buyers and fishing gear for sale.';

/** The page's address on the public site, for the canonical link; null when it is not set. */
function directoryUrl(): string | null {
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '');
  return base ? `${base}/shops` : null;
}

export async function generateMetadata({ searchParams }: ShopsPageProps): Promise<Metadata> {
  const query = parseShopDirectoryQuery(await searchParams);
  // A sorted, filtered or later page is the same directory as the plain URL: followed, but kept
  // out of the index, the rule `/search` follows for its own filtered views.
  const isView = isFiltered(query) || query.sort !== DEFAULT_DIRECTORY_SORT || query.page > 1;
  const url = directoryUrl();

  return {
    title: 'Shops',
    description: DESCRIPTION,
    ...(url && { alternates: { canonical: url } }),
    openGraph: { title: 'Shops on Nessi', description: DESCRIPTION, ...(url && { url }) },
    ...(isView && { robots: { index: false, follow: true } }),
  };
}

/**
 * `/shops`: every active shop, as cards that open its storefront.
 *
 * Rendered on the server from one read of the directory (`getShopDirectoryServer`), then sorted,
 * filtered and paged from the URL. The route reads the session, so it renders per request; it is
 * dynamic regardless, because it reads its search parameters.
 *
 * Each card carries a Follow button, which on its own asks the server for the shop's follower
 * count and (signed in) whether the viewer follows it: two requests a card. Both answers are
 * already in the directory read, so they are handed to the browser's query cache here, under the
 * keys `useFollowerCount` and `useFollowStatus` read, and a page of cards makes none.
 */
export default async function ShopsPage({ searchParams }: ShopsPageProps) {
  const [params, user] = await Promise.all([searchParams, getServerUser()]);
  const directory = await getShopDirectoryServer(user?.id ?? null);

  const query = parseShopDirectoryQuery(params);
  const view = applyShopDirectoryQuery(directory, query);

  const queryClient = makeServerQueryClient();
  for (const shop of view.shops) {
    queryClient.setQueryData(['follows', 'count', 'shop', shop.id], { count: shop.followers });
    if (shop.viewerFollows !== null) {
      queryClient.setQueryData(['follows', 'status', 'shop', shop.id], {
        is_following: shop.viewerFollows,
      });
    }
  }

  return (
    <div>
      <DirectoryHeader facts={getDirectoryFacts(directory)} />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <ShopDirectory
          view={view}
          query={{ ...query, page: view.page }}
          total={directory.length}
          stocked={getDirectoryCategories(directory)}
        />
      </HydrationBoundary>
    </div>
  );
}
