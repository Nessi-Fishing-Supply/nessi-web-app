/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import type { FacetCounts } from '@/features/listings/services/facet-counts-server';
import type { SearchFilters } from '@/features/listings/types/search';
import type { ProfileFacets } from '@/features/personalization/utils/profile-facets';
import FilteredResults from '../filtered-results';

const nav = vi.hoisted(() => ({
  params: new URLSearchParams(),
  replace: vi.fn(),
  push: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => nav.params,
  usePathname: () => '/search',
  useRouter: () => ({ replace: nav.replace, push: nav.push, back: vi.fn() }),
}));

const search = vi.hoisted(() => ({
  result: {
    data: undefined as unknown,
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    isLoading: false,
  },
}));
const refreshResults = vi.hoisted(() => vi.fn());
vi.mock('@/features/listings/hooks/use-search', () => ({
  useSearchListingsInfinite: () => search.result,
  useRefreshSearchResults: () => refreshResults,
}));

const facets = vi.hoisted(() => ({
  data: undefined as FacetCounts | undefined,
  calls: [] as { filters: SearchFilters; enabled: boolean }[],
}));
vi.mock('@/features/listings/hooks/use-facet-counts', () => ({
  useFacetCounts: (filters: SearchFilters, enabled: boolean) => {
    facets.calls.push({ filters, enabled });
    return { data: enabled ? facets.data : undefined };
  },
}));

const locating = vi.hoisted(() => ({
  result: { ok: false, reason: 'denied' } as
    | { ok: true; location: { state: string; near: { lat: number; lng: number } } }
    | { ok: false; reason: string },
  locateVisitor: vi.fn(),
  saveLocation: vi.fn(),
}));
vi.mock('@/features/personalization/utils/locate', () => ({
  locateVisitor: locating.locateVisitor,
  locateMessage: (result: { ok: boolean }) =>
    result.ok ? 'Near Tennessee.' : 'No problem. Pick your state instead.',
}));
vi.mock('@/features/personalization/hooks/use-locate-me', () => ({
  saveLocation: locating.saveLocation,
}));

const histogram = vi.hoisted(() => ({ calls: [] as SearchFilters[] }));
vi.mock('@/features/listings/hooks/use-price-histogram', () => ({
  usePriceHistogram: (filters: SearchFilters) => {
    histogram.calls.push(filters);
    return { data: { buckets: Array.from({ length: 20 }, () => 1) } };
  },
}));

vi.mock('@/features/listings/components/listing-card', () => ({
  default: ({ listing }: { listing: ListingWithPhotos }) => <article>{listing.title}</article>,
}));

const desktop = vi.hoisted(() => ({ matches: true }));
vi.mock('@/features/shared/hooks/use-media-query', () => ({
  LG_MEDIA_QUERY: '(min-width: 1024px)',
  useMediaQuery: () => desktop.matches,
}));

function page(count: number, total = count) {
  const listings = Array.from({ length: count }, (_, i) => ({ id: `l${i}`, title: `Gear ${i}` }));
  return { pages: [{ listings, total, page: 1, limit: 24 }] };
}

function renderAt(
  query: string,
  props: Partial<React.ComponentProps<typeof FilteredResults>> = {},
) {
  nav.params = new URLSearchParams(query);
  return render(
    <FilteredResults
      describeCount={(total) => `${total} listings`}
      empty={() => <p>Nothing listed</p>}
      {...props}
    />,
  );
}

const filtersButton = () => screen.getByRole('button', { name: /^Filters/ });
/** The filters start closed everywhere: a desktop opens its rail, a phone its sheet. */
/** The panel's code is fetched on demand, so opening it is something to wait for. */
const openFilters = async () => {
  if (filtersButton().getAttribute('aria-expanded') !== 'true') fireEvent.click(filtersButton());
  await waitFor(() => expect(groupHeaders()).not.toHaveLength(0));
};
const groupHeaders = () =>
  Array.from(document.querySelectorAll('summary')).map((summary) =>
    summary.textContent?.replace(/\d.*$/, ''),
  );

const REEL_COUNTS: FacetCounts = {
  category: 'reels',
  counts: {
    reel_type: { spinning: 5, baitcasting: 2 },
    brand: { Penn: 2, Shimano: 1 },
    size: { '2500': 2, '4/5 wt': 1 },
    gear_ratio: { 'under-6': 4 },
  },
  capped: false,
};

/** The URL the last navigation went to, as params. */
function lastUrl(): URLSearchParams {
  const href = nav.replace.mock.lastCall![0] as string;
  return new URLSearchParams(href.split('?')[1] ?? '');
}

const clearButtons = () => screen.queryAllByRole('button', { name: /^clear all/i });

describe('FilteredResults', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    histogram.calls = [];
    facets.data = undefined;
    facets.calls = [];
    locating.result = { ok: false, reason: 'denied' };
    locating.locateVisitor.mockImplementation(async () => locating.result);
    locating.saveLocation.mockResolvedValue({});
    desktop.matches = true;
    search.result = {
      data: page(3, 10),
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
      isLoading: false,
    };
    document.getElementById('modal-root')?.remove();
    const root = document.createElement('div');
    root.id = 'modal-root';
    document.body.appendChild(root);
  });

  describe('Clear All', () => {
    it('is not offered when no filter is on', () => {
      renderAt('');
      expect(clearButtons()).toHaveLength(0);
    });

    it('appears once, beside the chips: the open rail does not repeat it', async () => {
      renderAt('category=rods');
      await openFilters();
      const rail = screen.getByRole('region', { name: 'Filters' });
      expect(clearButtons()).toHaveLength(1);
      expect(
        within(screen.getByRole('group', { name: 'Active Filters' })).getByRole('button', {
          name: 'Clear All Filters',
        }),
      ).toBeInTheDocument();
      expect(within(rail).queryByRole('button', { name: /^clear all/i })).not.toBeInTheDocument();
    });

    it('appears once with the rail closed, as the page opens', () => {
      renderAt('category=rods');
      expect(screen.getByRole('button', { name: 'Filters, 1 active' })).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Filters' })).not.toBeInTheDocument();
      expect(clearButtons()).toHaveLength(1);
    });

    it('is the empty state’s button, and only that, when the filters matched nothing', () => {
      search.result.data = page(0, 0);
      renderAt('category=rods');
      expect(clearButtons()).toHaveLength(1);
      expect(screen.getByText('Nothing Matches Those Filters')).toBeInTheDocument();
      // The chip can still be taken off on its own.
      expect(screen.getByRole('button', { name: 'Remove Rods Filter' })).toBeInTheDocument();
    });

    it('keeps the query and the sort, drops every filter, and puts focus on the Filters button', () => {
      renderAt('q=reel&sort=price_asc&category=rods&price_max=40000');
      fireEvent.click(screen.getByRole('button', { name: 'Clear All Filters' }));
      expect(lastUrl().toString()).toBe('q=reel&sort=price_asc');
      expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Filters/ }));
    });
  });

  describe('the price range', () => {
    it('comes off in one navigation that removes both params', () => {
      renderAt('price_min=2500&price_max=40000&condition=good');
      fireEvent.click(screen.getByRole('button', { name: 'Remove $25 – $400 Filter' }));
      expect(nav.replace).toHaveBeenCalledTimes(1);
      expect(lastUrl().toString()).toBe('condition=good');
    });

    it('is written by the slider as the same params the URL already uses', async () => {
      renderAt('condition=good');
      await openFilters();
      fireEvent.change(screen.getByRole('slider', { name: 'Maximum Price' }), {
        target: { value: '8' },
      });
      expect(nav.replace).toHaveBeenCalledTimes(1);
      expect(lastUrl().toString()).toBe('condition=good&price_max=10000');
    });
  });

  describe('the price chart', () => {
    it('is not asked for on a desktop until the rail is opened', () => {
      renderAt('category=rods');
      expect(histogram.calls).toHaveLength(0);
      fireEvent.click(filtersButton());
      expect(histogram.calls.at(-1)).toMatchObject({ category: ['rods'] });
    });

    it('is not asked for on a phone until the sheet is opened', () => {
      desktop.matches = false;
      renderAt('category=rods');
      expect(histogram.calls).toHaveLength(0);
      fireEvent.click(filtersButton());
      expect(histogram.calls.at(-1)).toMatchObject({ category: ['rods'] });
    });
  });

  describe('the toolbar', () => {
    it('starts a desktop with the rail closed, and the button opens it and folds it away', async () => {
      renderAt('');
      const toggle = screen.getByRole('button', { name: 'Filters' });
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('region', { name: 'Filters' })).not.toBeInTheDocument();

      fireEvent.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect(await screen.findByRole('region', { name: 'Filters' })).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      fireEvent.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('region', { name: 'Filters' })).not.toBeInTheDocument();
    });

    it('opens the sheet on a phone, from the same button', async () => {
      desktop.matches = false;
      renderAt('');
      const toggle = screen.getByRole('button', { name: 'Filters' });
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      fireEvent.click(toggle);
      expect(await screen.findByRole('dialog', { name: 'Filters' })).toBeInTheDocument();
    });

    it('shows no rail beside a category with nothing in it', () => {
      search.result.data = page(0, 0);
      renderAt('', { category: 'reels' });
      expect(screen.queryByRole('button', { name: /^Filters/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Filters' })).not.toBeInTheDocument();
    });

    it('counts a price range once on the Filters button, as its one chip does', () => {
      renderAt('price_min=2500&price_max=40000&condition=good');
      expect(screen.getByRole('button', { name: 'Filters, 2 active' })).toBeInTheDocument();
    });

    it('gives focus back to the Filters button when the sheet is closed', async () => {
      desktop.matches = false;
      renderAt('condition=good');
      const toggle = screen.getByRole('button', { name: 'Filters, 1 active' });
      toggle.focus();
      fireEvent.click(toggle);
      fireEvent.click(await screen.findByRole('button', { name: 'Show 10 Results' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      await waitFor(() => expect(document.activeElement).toBe(toggle));
    });

    it('announces the count and offers the sort beside it', () => {
      renderAt('');
      expect(screen.getByText('10 listings')).toHaveAttribute('role', 'status');
      expect(screen.getByLabelText('Sort By')).toBeInTheDocument();
    });
  });

  describe('category-specific filters', () => {
    it('shows a category page its own groups, the leading two above Condition', async () => {
      facets.data = REEL_COUNTS;
      renderAt('', { category: 'reels' });
      await openFilters();
      expect(groupHeaders()).toEqual([
        'Type',
        'Brand',
        'Condition',
        'Price',
        'Size',
        'Gear Ratio',
        'Location',
      ]);
      // Rods have a Power; reels do not.
      expect(screen.queryByText('Power', { selector: 'summary' })).not.toBeInTheDocument();
    });

    it('counts each option and leaves out the ones nothing matches', async () => {
      facets.data = REEL_COUNTS;
      renderAt('', { category: 'reels' });
      await openFilters();
      const types = screen.getByRole('group', { name: 'Filter by Type' });
      expect(within(types).getByRole('checkbox', { name: /^Spinning/ })).toBeInTheDocument();
      expect(within(types).getByText('5')).toBeInTheDocument();
      // "Fly" is a reel type the schema has and these results do not.
      expect(within(types).queryByRole('checkbox', { name: /^Fly/ })).not.toBeInTheDocument();
    });

    it('keeps a chosen option listed when nothing matches it, so it can be taken off', async () => {
      facets.data = REEL_COUNTS;
      renderAt('reel_type=fly', { category: 'reels' });
      await openFilters();
      expect(screen.getByRole('checkbox', { name: /^Fly/ })).toBeChecked();
    });

    it('writes an option as its own param, in one navigation', async () => {
      facets.data = REEL_COUNTS;
      renderAt('condition=good', { category: 'reels' });
      await openFilters();
      fireEvent.click(screen.getByRole('checkbox', { name: /^Baitcasting/ }));
      expect(nav.replace).toHaveBeenCalledTimes(1);
      expect(lastUrl().toString()).toBe('condition=good&reel_type=baitcasting');
    });

    it('adds a second choice to the same param, and free text as written', async () => {
      facets.data = REEL_COUNTS;
      renderAt('brand=Penn', { category: 'reels' });
      await openFilters();
      fireEvent.click(screen.getByRole('checkbox', { name: /^Shimano/ }));
      expect(lastUrl().get('brand')).toBe('Penn,Shimano');
    });

    it('offers search only Brand until it is narrowed to one category', async () => {
      facets.data = { category: null, counts: { brand: { Penn: 3 } }, capped: false };
      renderAt('');
      await openFilters();
      expect(groupHeaders()).toEqual(['Category', 'Brand', 'Condition', 'Price', 'Location']);
    });

    it('shows search the groups of the one category it is narrowed to', async () => {
      facets.data = {
        category: 'rods',
        counts: { rod_type: { fly: 2 }, power: { medium: 1 }, length_ft: { '6-7': 2 } },
        capped: false,
      };
      renderAt('category=rods');
      await openFilters();
      expect(groupHeaders()).toEqual([
        'Category',
        'Type',
        'Condition',
        'Price',
        'Length',
        'Power',
        'Location',
      ]);
    });

    it('offers no category groups once a second category is ticked', async () => {
      facets.data = { category: null, counts: {}, capped: false };
      renderAt('category=rods,reels');
      await openFilters();
      expect(groupHeaders()).toEqual(['Category', 'Condition', 'Price', 'Location']);
    });

    it('clears a category’s own filters when the category is unticked, and keeps Brand', async () => {
      renderAt('category=rods&length_ft=6-7&power=medium&brand=Penn');
      await openFilters();
      fireEvent.click(screen.getByRole('checkbox', { name: 'Rods' }));
      expect(nav.replace).toHaveBeenCalledTimes(1);
      expect(lastUrl().toString()).toBe('brand=Penn');
    });

    it('asks a desktop for the counts only once the rail is opened', () => {
      renderAt('', { category: 'reels' });
      expect(facets.calls.every((call) => !call.enabled)).toBe(true);
      fireEvent.click(filtersButton());
      expect(facets.calls.at(-1)?.enabled).toBe(true);
    });

    it('asks a phone for the counts only once someone heads for the filters', () => {
      desktop.matches = false;
      renderAt('', { category: 'reels' });
      expect(facets.calls.every((call) => !call.enabled)).toBe(true);
      fireEvent.focus(screen.getByRole('button', { name: 'Filters' }));
      expect(facets.calls.at(-1)?.enabled).toBe(true);
      expect(facets.calls.at(-1)?.filters.category).toEqual(['reels']);
    });

    it('counts a corrected search for the words its results are for', async () => {
      search.result.data = {
        pages: [{ ...page(1).pages[0], correction: { query: 'reels', original: 'reell' } }],
      };
      renderAt('q=reell');
      await openFilters();
      expect(facets.calls.at(-1)?.filters.q).toBe('reels');
    });

    it('puts a yes/no attribute among the switches', async () => {
      facets.data = {
        category: 'watercraft',
        counts: { trailer_included: { yes: 1 } },
        capped: false,
      };
      renderAt('', { category: 'watercraft' });
      await openFilters();
      const more = screen.getByRole('group', { name: 'More Filters' });
      fireEvent.click(within(more).getByRole('switch', { name: 'Trailer Included' }));
      expect(lastUrl().toString()).toBe('trailer_included=yes');
    });
  });

  describe('attribute filters in the toolbar', () => {
    it('shows each as a chip that names its group, and counts them on the Filters button', () => {
      renderAt('reel_type=spinning&gear_ratio=7-8&brand=Penn', { category: 'reels' });
      expect(screen.getByRole('button', { name: 'Filters, 3 active' })).toBeInTheDocument();
      for (const chip of ['Type: Spinning', 'Brand: Penn', 'Gear Ratio: 7:1 to 7.9:1']) {
        expect(screen.getByRole('button', { name: `Remove ${chip} Filter` })).toBeInTheDocument();
      }
    });

    it('takes one value off its param when its chip is removed', () => {
      renderAt('reel_type=spinning,fly&brand=Penn', { category: 'reels' });
      fireEvent.click(screen.getByRole('button', { name: 'Remove Type: Fly Filter' }));
      expect(lastUrl().toString()).toBe('reel_type=spinning&brand=Penn');
    });

    it('clears them with everything else', () => {
      renderAt('sort=price_asc&reel_type=spinning&brand=Penn&condition=good', {
        category: 'reels',
      });
      fireEvent.click(screen.getByRole('button', { name: 'Clear All Filters' }));
      expect(lastUrl().toString()).toBe('sort=price_asc');
    });

    it('ignores a param the category in view does not define: no chip, no count', () => {
      // A rod length on a search across every category, and a rod power on the reels page.
      renderAt('length_ft=6-7');
      expect(screen.getByRole('button', { name: 'Filters' })).toBeInTheDocument();
      expect(screen.queryByRole('group', { name: 'Active Filters' })).not.toBeInTheDocument();

      cleanup();
      renderAt('power=medium&reel_type=bogus', { category: 'reels' });
      expect(screen.getByRole('button', { name: 'Filters' })).toBeInTheDocument();
    });
  });

  describe('For You', () => {
    const flyAngler: ProfileFacets = {
      state: 'MT',
      categories: [],
      brands: ['Sage'],
      attributes: { rod_type: ['Fly'] },
    };
    const sortBy = (value: string) =>
      fireEvent.change(screen.getByLabelText('Sort By'), { target: { value } });
    const forYouPage = (matched: number, loaded = 4, total = 10) => ({
      pages: [
        { ...page(loaded, total).pages[0], forYou: { matched, basis: 'Fly fishing · Sage' } },
      ],
    });
    const divider = () => screen.queryByRole('separator', { name: 'Everything Else' });

    it('never turns a pick into a filter: no chips, and nothing to press that narrows', () => {
      renderAt('', { category: 'reels', profile: flyAngler });
      expect(screen.queryByRole('button', { name: 'Match my profile' })).not.toBeInTheDocument();
      expect(screen.queryByRole('group', { name: 'Active Filters' })).not.toBeInTheDocument();
    });

    it('is the order in force for a visitor with picks who is browsing without a query', () => {
      renderAt('', { profile: flyAngler });
      expect(screen.getByLabelText('Sort By')).toHaveValue('for_you');
    });

    it('gives way to relevance for a query, and to the order the visitor chooses', () => {
      renderAt('q=reel', { profile: flyAngler });
      expect(screen.getByLabelText('Sort By')).toHaveValue('relevance');

      cleanup();
      renderAt('sort=price_asc', { profile: flyAngler });
      expect(screen.getByLabelText('Sort By')).toHaveValue('price_asc');
    });

    it('is not the order for a visitor with no picks, even when the link says so', () => {
      renderAt('sort=for_you');
      expect(screen.getByLabelText('Sort By')).toHaveValue('newest');
    });

    it('sends a visitor with no picks to the questions that make some', () => {
      renderAt('category=rods');
      sortBy('for_you');
      expect(nav.push).toHaveBeenCalledWith('/#home-for-you');
      expect(nav.replace).not.toHaveBeenCalled();
    });

    it('says what the order is based on and how many listings fit, with the way to change it', () => {
      search.result.data = forYouPage(3);
      renderAt('', { profile: flyAngler });
      expect(
        screen.getByText(
          'Sorted for you: 3 listings fit your picks (Fly fishing · Sage) and come first. Everything else follows.',
        ),
      ).toHaveAttribute('role', 'status');
      expect(screen.getByRole('link', { name: 'Change Your Picks' })).toHaveAttribute(
        'href',
        '/#home-for-you',
      );
    });

    it('draws one line where the fits end and everything else begins', () => {
      search.result.data = forYouPage(3);
      renderAt('', { profile: flyAngler });
      const line = divider()!;
      const cards = screen.getAllByRole('article');
      expect(cards).toHaveLength(4);
      // Three cards before the line, one after it.
      expect(
        cards[2].compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        line.compareDocumentPosition(cards[3]) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it('draws no line when everything fits, and says so', () => {
      search.result.data = forYouPage(4, 4, 4);
      renderAt('', { profile: flyAngler });
      expect(divider()).not.toBeInTheDocument();
      expect(
        screen.getByText(
          'Sorted for you: everything here fits your picks (Fly fishing · Sage), closest fits first.',
        ),
      ).toBeInTheDocument();
    });

    it('is honest when nothing fits: the usual order, no line', () => {
      search.result.data = forYouPage(0);
      renderAt('', { profile: flyAngler });
      expect(divider()).not.toBeInTheDocument();
      expect(
        screen.getByText(
          'Nothing here fits your picks yet (Fly fishing · Sage), so this is most recent first.',
        ),
      ).toBeInTheDocument();
    });

    it('claims nothing when the server did not rank the page', () => {
      renderAt('', { profile: flyAngler });
      expect(screen.queryByText(/Sorted for you/)).not.toBeInTheDocument();
    });
  });

  describe('Near Me', () => {
    const sortBy = (value: string) =>
      fireEvent.change(screen.getByLabelText('Sort By'), { target: { value } });
    const note = () =>
      screen.getAllByRole('status').find((region) => region.textContent?.includes('first'));

    it('is in the sort menu', () => {
      renderAt('');
      expect(screen.getByRole('option', { name: 'Near Me' })).toBeInTheDocument();
    });

    it('never asks for a location on its own', () => {
      renderAt('sort=near');
      expect(locating.locateVisitor).not.toHaveBeenCalled();
    });

    it('sorts without asking when the visitor has a stored location', () => {
      renderAt('category=rods', { viewerLocation: { state: 'TN', shared: false } });
      sortBy('near');
      expect(locating.locateVisitor).not.toHaveBeenCalled();
      expect(lastUrl().toString()).toBe('category=rods&sort=near');
    });

    it('asks first when there is none, then saves it and sorts', async () => {
      locating.result = { ok: true, location: { state: 'TN', near: { lat: 36.2, lng: -86.8 } } };
      renderAt('category=rods');
      sortBy('near');
      await waitFor(() => expect(nav.replace).toHaveBeenCalled());
      expect(locating.locateVisitor).toHaveBeenCalledTimes(1);
      expect(locating.saveLocation).toHaveBeenCalledWith(locating.result.location);
      // Whatever is cached was ordered without the location.
      expect(refreshResults).toHaveBeenCalled();
      expect(lastUrl().toString()).toBe('category=rods&sort=near');
    });

    it('leaves the order alone when the visitor says no, and says so in one line', async () => {
      renderAt('category=rods');
      sortBy('near');
      await waitFor(() =>
        expect(note()).toHaveTextContent(
          'No problem. Pick your state instead. Showing most recent first.',
        ),
      );
      expect(nav.replace).not.toHaveBeenCalled();
      expect(locating.saveLocation).not.toHaveBeenCalled();
    });

    it('says where distance is measured from, only when the page was measured', () => {
      search.result.data = {
        pages: [{ ...page(3, 10).pages[0], near: { state: 'TN', shared: true } }],
      };
      renderAt('sort=near');
      expect(
        screen.getByText(/^Sorted by distance from your location in Tennessee\./),
      ).toHaveAttribute('role', 'status');
    });

    it('says the order is the default one when there was nowhere to measure from', () => {
      renderAt('sort=near');
      const line = screen.getByText(
        'Near Me needs to know where you are. Showing most recent first until then.',
      );
      // The note carries its own way out, beside the sentence (the rail's Location group, closed
      // until it is opened, holds the standing one).
      expect(
        within(line.parentElement!).getByRole('button', { name: 'Use My Location' }),
      ).toBeInTheDocument();
    });

    it('offers "Use My Location" above the state list, sorting from a stored place', async () => {
      renderAt('', { viewerLocation: { state: 'CO', shared: true } });
      await openFilters();
      fireEvent.click(screen.getByText('Location', { selector: 'summary' }));
      fireEvent.click(screen.getByRole('button', { name: 'Use My Location' }));
      expect(locating.locateVisitor).not.toHaveBeenCalled();
      expect(lastUrl().toString()).toBe('sort=near');
    });
  });
});
