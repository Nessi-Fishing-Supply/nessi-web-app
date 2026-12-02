import { createClient } from '@/libs/supabase/server';
import { LISTING_CARD_SELECT, attachSellers } from '@/features/listings/services/listing-seller';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import { buildPrefixTsQuery, sanitizeIlikeTerm } from '@/features/listings/services/search-query';
import { NextResponse } from 'next/server';

// The subset of the PostgREST filter builder the facet filters use, shared by table and RPC queries
type FilterableQuery = {
  is: (...args: any[]) => any;
  eq: (...args: any[]) => any;
  in: (...args: any[]) => any;
  gte: (...args: any[]) => any;
  lte: (...args: any[]) => any;
};

// Search listings by keyword, best match first, with category, condition, price and location filters
export async function GET(req: Request) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(req.url);

    const q = searchParams.get('q');
    const category = searchParams.get('category');
    const condition = searchParams.get('condition');
    const priceMin = searchParams.get('price_min');
    const priceMax = searchParams.get('price_max');
    const locationState = searchParams.get('location_state');
    const freeShipping = searchParams.get('free_shipping');
    const sort = searchParams.get('sort') ?? (q ? 'relevance' : 'newest');
    const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10));
    const limit = Math.max(1, Math.min(100, parseInt(searchParams.get('limit') ?? '24', 10)));

    // species and listing_type are accepted but ignored: the columns don't exist yet, so the
    // filter panel does not offer them (see docs/launch-checklist.md)

    if (q !== null && q.length < 2) {
      return NextResponse.json(
        { error: 'Search query must be at least 2 characters' },
        { status: 400 },
      );
    }

    const offset = (page - 1) * limit;

    const applyFilters = <T extends FilterableQuery>(base: T): T => {
      let query = base.is('deleted_at', null).eq('status', 'active');

      if (category) {
        const categories = category.split(',').map((c) => c.trim());
        query = query.in('category', categories);
      }

      if (condition) {
        const conditions = condition.split(',').map((c) => c.trim());
        query = query.in('condition', conditions);
      }

      if (priceMin) {
        query = query.gte('price_cents', parseInt(priceMin, 10));
      }

      if (priceMax) {
        query = query.lte('price_cents', parseInt(priceMax, 10));
      }

      if (locationState) {
        query = query.eq('location_state', locationState);
      }

      if (freeShipping === 'true') {
        query = query.eq('shipping_paid_by', 'seller');
      }

      return query as T;
    };

    const applySorting = <T extends { order: (...args: any[]) => any }>(base: T): T => {
      if (sort === 'price_asc') {
        return base.order('price_cents', { ascending: true });
      } else if (sort === 'price_desc') {
        return base.order('price_cents', { ascending: false });
      } else if (sort === 'watched') {
        return base.order('watcher_count', { ascending: false });
      } else if (sort === 'newest') {
        return base.order('published_at', { ascending: false });
      } else {
        return base.order('published_at', { ascending: false });
      }
    };

    // --- Primary FTS attempt ---
    let listings: ListingWithPhotos[] | null = null;
    let total = 0;

    if (q) {
      const tsQuery = buildPrefixTsQuery(q);
      let ftsCount = 0;

      if (tsQuery) {
        // Step 1: matching ids in rank order (or the chosen sort), filtered and paged.
        // `search_listings` orders by relevance; any explicit sort replaces that order.
        let idQuery: any = applyFilters(
          supabase.rpc('search_listings', { search_query: tsQuery }, { count: 'exact' }) as any,
        ).select('id, price_cents, watcher_count, published_at');
        if (sort !== 'relevance') idQuery = applySorting(idQuery);
        const {
          data: idRows,
          count,
          error: idError,
        } = await idQuery.range(offset, offset + limit - 1);

        if (idError) {
          console.error('Search error:', idError);
          return NextResponse.json({ error: 'Failed to fetch listings' }, { status: 500 });
        }

        ftsCount = count ?? 0;
        const ids = ((idRows ?? []) as { id: string }[]).map((row) => row.id);

        if (ids.length > 0) {
          // Step 2: card data for this page, put back in step 1's order.
          const { data, error } = await supabase
            .from('listings')
            .select(LISTING_CARD_SELECT)
            .in('id', ids)
            .order('position', { referencedTable: 'listing_photos', ascending: true });

          if (error) {
            console.error('Search fetch error:', error);
            return NextResponse.json({ error: 'Failed to fetch listings' }, { status: 500 });
          }

          const byId = new Map(attachSellers(data).map((listing) => [listing.id, listing]));
          listings = ids.flatMap((id) => byId.get(id) ?? []);
        } else {
          listings = [];
        }
        total = ftsCount;
      }

      if (ftsCount === 0) {
        // FTS returned 0 — fall back to a substring match on title and brand (typos, fragments)
        const term = sanitizeIlikeTerm(q);
        const fallbackFilter = `title.ilike.%${term}%,brand.ilike.%${term}%`;

        if (!term) {
          listings = [];
          total = 0;
        } else {
          const fallbackCountQuery = applyFilters(
            supabase.from('listings').select('*', { count: 'exact', head: true }),
          ).or(fallbackFilter);

          const { count: fallbackCount, error: fallbackCountError } = await fallbackCountQuery;

          if (fallbackCountError) {
            console.error('Fallback count error:', fallbackCountError);
            return NextResponse.json({ error: 'Failed to fetch listings' }, { status: 500 });
          }

          let fallbackDataQuery = applyFilters(
            supabase.from('listings').select(LISTING_CARD_SELECT),
          )
            .or(fallbackFilter)
            .range(offset, offset + limit - 1);

          fallbackDataQuery = applySorting(fallbackDataQuery);
          fallbackDataQuery = fallbackDataQuery.order('position', {
            referencedTable: 'listing_photos',
            ascending: true,
          });

          const { data: fallbackData, error: fallbackError } = await fallbackDataQuery;

          if (fallbackError) {
            console.error('Fallback fetch error:', fallbackError);
            return NextResponse.json({ error: 'Failed to fetch listings' }, { status: 500 });
          }

          listings = attachSellers(fallbackData);
          total = fallbackCount ?? 0;
        }
      }
    } else {
      // No search query — plain filtered browse
      const countQuery = applyFilters(
        supabase.from('listings').select('*', { count: 'exact', head: true }),
      );

      const { count, error: countError } = await countQuery;

      if (countError) {
        console.error('Search count error:', countError);
        return NextResponse.json({ error: 'Failed to fetch listings' }, { status: 500 });
      }

      let dataQuery = applyFilters(supabase.from('listings').select(LISTING_CARD_SELECT)).range(
        offset,
        offset + limit - 1,
      );

      dataQuery = applySorting(dataQuery);
      dataQuery = dataQuery.order('position', {
        referencedTable: 'listing_photos',
        ascending: true,
      });

      const { data, error } = await dataQuery;

      if (error) {
        console.error('Search fetch error:', error);
        return NextResponse.json({ error: 'Failed to fetch listings' }, { status: 500 });
      }

      listings = attachSellers(data);
      total = count ?? 0;
    }

    return NextResponse.json({
      listings,
      total,
      page,
      limit,
    });
  } catch (error) {
    console.error('Error searching listings:', error);
    return NextResponse.json({ error: 'Failed to fetch listings' }, { status: 500 });
  }
}
