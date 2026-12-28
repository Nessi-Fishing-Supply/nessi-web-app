import { describe, it, expect } from 'vitest';
import type { Preferences, ScorableListing } from '@/features/personalization/types';
import { SCORE, isRankable, orderForViewer, rankListings, scoreListing } from '../rank-listings';

const NONE: Preferences = { state: null, near: null, styles: [], categories: [], brands: [] };
const prefs = (partial: Partial<Preferences>): Preferences => ({ ...NONE, ...partial });

let day = 0;
/** A listing with sensible blanks. Each one is a day newer than the last, unless told otherwise. */
function listing(partial: Partial<ScorableListing> & { id: string }): ScorableListing {
  day += 1;
  return {
    title: 'Untitled gear',
    description: null,
    category: 'other',
    brand: null,
    model: null,
    location_state: null,
    local_pickup: false,
    attributes: {},
    watcher_count: 0,
    created_at: new Date(Date.UTC(2026, 0, day)).toISOString(),
    ...partial,
  };
}

const flyReel = listing({
  id: 'fly-reel',
  title: 'Lamson Liquid 5+ with spare spool',
  category: 'reels',
  brand: 'Lamson',
  location_state: 'MT',
  attributes: { reel_type: 'Fly' },
});
const baitcaster = listing({
  id: 'baitcaster',
  title: 'Shimano Curado DC 150',
  category: 'reels',
  brand: 'Shimano',
  location_state: 'TX',
  attributes: { reel_type: 'Baitcasting' },
});
const kayak = listing({
  id: 'kayak',
  title: 'Old Town Sportsman 120 PDL pedal kayak',
  category: 'watercraft',
  brand: 'Old Town',
  location_state: 'TX',
  local_pickup: true,
  attributes: { watercraft_type: 'Kayak' },
});
const books = listing({ id: 'books', title: 'Fishing books, lot of five', location_state: 'TN' });

describe('scoreListing', () => {
  it('scores nothing when nothing the visitor said applies', () => {
    expect(scoreListing(books, prefs({ styles: ['fly'], brands: ['Orvis'] }))).toBe(0);
    expect(scoreListing(flyReel, NONE)).toBe(0);
  });

  it('counts a chosen brand from the brand field', () => {
    expect(scoreListing(flyReel, prefs({ brands: ['lamson'] }))).toBe(SCORE.brand);
  });

  it('counts a chosen brand named only in the title', () => {
    const untagged = listing({ id: 'untagged', title: 'Orvis Clearwater 9ft 5wt', brand: null });
    expect(scoreListing(untagged, prefs({ brands: ['Orvis'] }))).toBe(SCORE.brand);
  });

  it('matches brands with punctuation', () => {
    const rod = listing({ id: 'rod', title: 'NRX+ 852C jig and worm rod', brand: 'G. Loomis' });
    expect(scoreListing(rod, prefs({ brands: ['G. Loomis'] }))).toBe(SCORE.brand);
  });

  it('counts a chosen category', () => {
    expect(scoreListing(baitcaster, prefs({ categories: ['reels'] }))).toBe(SCORE.category);
    expect(scoreListing(kayak, prefs({ categories: ['reels'] }))).toBe(0);
  });

  it('claims a listing for a style by attribute, whatever the casing', () => {
    expect(scoreListing(flyReel, prefs({ styles: ['fly'] }))).toBe(SCORE.style);
    const shouting = listing({ id: 'shouting', attributes: { reel_type: 'FLY' } });
    expect(scoreListing(shouting, prefs({ styles: ['fly'] }))).toBe(SCORE.style);
  });

  it('claims a whole category for a style that owns it', () => {
    const flies = listing({ id: 'flies', title: 'Box of twelve', category: 'flies' });
    expect(scoreListing(flies, prefs({ styles: ['fly'] }))).toBe(SCORE.style);
  });

  it('claims a listing by a keyword in the title, on whole words only', () => {
    const flasher = listing({ id: 'flasher', title: 'Portable flasher for ice fishing' });
    const priced = listing({ id: 'priced', title: 'Priced to move: nice rod, great price' });
    expect(scoreListing(flasher, prefs({ styles: ['ice'] }))).toBe(SCORE.styleKeyword);
    expect(scoreListing(priced, prefs({ styles: ['ice'] }))).toBe(0);
  });

  it('reads keywords only when the listing carries none of the style’s attributes', () => {
    // Nobody filled in a reel type: the title is all there is to go on.
    const untyped = listing({ id: 'untyped', title: 'Bass reel, smooth', category: 'reels' });
    expect(scoreListing(untyped, prefs({ styles: ['bass'] }))).toBe(SCORE.styleKeyword);

    // The seller said what it is, and it is not a bass style's reel. The title does not overrule.
    const spinning = listing({
      id: 'spinning',
      title: 'Bass reel, smooth',
      category: 'reels',
      attributes: { reel_type: 'Spinning' },
    });
    expect(scoreListing(spinning, prefs({ styles: ['bass'] }))).toBe(0);

    // An attribute the style says nothing about leaves the fallback in place.
    const colored = listing({
      id: 'colored',
      title: 'Bass reel, smooth',
      attributes: { hand: 'Right hand' },
    });
    expect(scoreListing(colored, prefs({ styles: ['bass'] }))).toBe(SCORE.styleKeyword);
  });

  it('puts a structured match above a keyword match', () => {
    expect(SCORE.style).toBeGreaterThan(SCORE.styleKeyword);
    expect(SCORE.styleKeyword).toBeGreaterThan(SCORE.styleBrand);
    expect(SCORE.styleBrand).toBeGreaterThan(SCORE.styleMention);
  });

  it('tolerates a plural', () => {
    const waders = listing({ id: 'waders', title: 'Chest waders with boots attached' });
    expect(scoreListing(waders, prefs({ styles: ['trout'] }))).toBe(SCORE.styleKeyword);
  });

  it('gives less for a style reached only through its typical brand', () => {
    const vest = listing({ id: 'vest', title: 'Vest, loaded pockets', brand: 'Orvis' });
    expect(scoreListing(vest, prefs({ styles: ['fly'] }))).toBe(SCORE.styleBrand);
  });

  it('gives least for a style mentioned only in the description', () => {
    const net = listing({
      id: 'net',
      title: 'Rubber mesh hoop',
      description: 'Used it for walleye up north for two seasons.',
    });
    expect(scoreListing(net, prefs({ styles: ['walleye'] }))).toBe(SCORE.styleMention);
  });

  it('counts a style once at its strongest sign, plus one point per further style', () => {
    const steelheadSpey = listing({
      id: 'spey',
      title: 'Skagit head for steelhead, fly line',
      attributes: { line_type: 'Fly line' },
    });
    expect(scoreListing(steelheadSpey, prefs({ styles: ['fly'] }))).toBe(SCORE.style);
    expect(scoreListing(steelheadSpey, prefs({ styles: ['fly', 'salmon'] }))).toBe(
      SCORE.style + SCORE.extraStyle,
    );
  });

  it('adds for the same state, and again for local pickup there', () => {
    expect(scoreListing(baitcaster, prefs({ state: 'TX' }))).toBe(SCORE.state);
    expect(scoreListing(kayak, prefs({ state: 'TX' }))).toBe(SCORE.state + SCORE.pickup);
    expect(scoreListing(kayak, prefs({ state: 'CO' }))).toBe(0);
  });

  describe('distance', () => {
    const inState = (state: string, local_pickup = false) =>
      listing({ id: `in-${state}`, location_state: state, local_pickup });
    const nashville = prefs({ state: 'TN', near: { lat: 36.2, lng: -86.8 } });

    it('ranks the same state first, a near state next, a regional one after, the rest nowhere', () => {
      expect(scoreListing(inState('TN'), nashville)).toBe(SCORE.state);
      // Kentucky's middle is about 100 miles from Nashville; Arkansas's about 330.
      expect(scoreListing(inState('KY'), nashville)).toBe(SCORE.near);
      expect(scoreListing(inState('AR'), nashville)).toBe(SCORE.region);
      expect(scoreListing(inState('MT'), nashville)).toBe(0);
      expect(SCORE.state).toBeGreaterThan(SCORE.near);
      expect(SCORE.near).toBeGreaterThan(SCORE.region);
    });

    it('measures from where the visitor is, not from the middle of their state', () => {
      // Memphis is in Tennessee's far corner: Arkansas is near it, though not near Nashville.
      const memphis = prefs({ state: 'TN', near: { lat: 35.1, lng: -90 } });
      expect(scoreListing(inState('AR'), memphis)).toBe(SCORE.near);
      expect(scoreListing(inState('AR'), nashville)).toBe(SCORE.region);
    });

    it('falls back to the middle of the chosen state when no position was shared', () => {
      const byHand = prefs({ state: 'TN' });
      expect(scoreListing(inState('KY'), byHand)).toBe(SCORE.near);
      expect(scoreListing(inState('MT'), byHand)).toBe(0);
    });

    it('adds for local pickup only in the visitor’s own state', () => {
      expect(scoreListing(inState('TN', true), nashville)).toBe(SCORE.state + SCORE.pickup);
      expect(scoreListing(inState('KY', true), nashville)).toBe(SCORE.near);
    });

    it('ignores a listing with no state, or one that is not a state', () => {
      expect(scoreListing(listing({ id: 'nowhere', location_state: null }), nashville)).toBe(0);
      expect(scoreListing(listing({ id: 'typo', location_state: 'ZZ' }), nashville)).toBe(0);
    });

    it('orders a pool by nearness when place is all the visitor gave', () => {
      const pool = [
        inState('MT'),
        inState('AR'),
        inState('KY'),
        inState('TN', true),
        inState('TN'),
      ];
      const { picks, matched } = rankListings(pool, nashville, 5);
      expect(picks.map((pick) => pick.location_state)).toEqual(['TN', 'TN', 'KY', 'AR', 'MT']);
      expect(picks[0].local_pickup).toBe(true);
      expect(matched).toBe(4);
    });
  });

  it('adds the signals together', () => {
    expect(
      scoreListing(flyReel, prefs({ state: 'MT', styles: ['fly'], categories: ['reels'] })),
    ).toBe(SCORE.state + SCORE.style + SCORE.category);
  });

  it('ignores attributes that are not an object of strings', () => {
    const odd = listing({ id: 'odd', attributes: 'Fly' });
    const numeric = listing({ id: 'numeric', attributes: { reel_type: 5, pieces: 2 } });
    expect(scoreListing(odd, prefs({ styles: ['fly'] }))).toBe(0);
    expect(scoreListing(numeric, prefs({ styles: ['fly'] }))).toBe(0);
  });

  it('ignores a style id that is no longer in the config', () => {
    expect(scoreListing(flyReel, prefs({ styles: ['retired-style'] }))).toBe(0);
  });
});

describe('rankListings', () => {
  const pool = [books, kayak, baitcaster, flyReel];

  it('adds a listing’s signals together and orders by the total', () => {
    const { picks } = rankListings(
      pool,
      prefs({ brands: ['Old Town'], styles: ['fly'], categories: ['reels'] }),
      3,
    );
    // kayak: brand 6. fly reel: style 5 + category 4. baitcaster: category 4.
    expect(picks.map((pick) => pick.id)).toEqual(['fly-reel', 'kayak', 'baitcaster']);
  });

  it('breaks a tie in favor of the newer listing', () => {
    const older = listing({ id: 'older', category: 'lures', created_at: '2026-03-01T00:00:00Z' });
    const newer = listing({ id: 'newer', category: 'lures', created_at: '2026-03-09T00:00:00Z' });
    const { picks } = rankListings([older, newer], prefs({ categories: ['lures'] }), 2);
    expect(picks.map((pick) => pick.id)).toEqual(['newer', 'older']);
  });

  it('fills short rows with the most watched of the rest and reports how many matched', () => {
    const quiet = listing({ id: 'quiet', watcher_count: 1 });
    const popular = listing({ id: 'popular', watcher_count: 40 });
    const result = rankListings([quiet, popular, flyReel], prefs({ styles: ['fly'] }), 3);
    expect(result.picks.map((pick) => pick.id)).toEqual(['fly-reel', 'popular', 'quiet']);
    expect(result.matched).toBe(1);
  });

  it('reports zero matches when everything shown is filler', () => {
    const result = rankListings(pool, prefs({ styles: ['ice'] }), 2);
    expect(result.matched).toBe(0);
    expect(result.picks).toHaveLength(2);
  });

  it('never reports more matches than it returns', () => {
    const lures = Array.from({ length: 8 }, (_, index) =>
      listing({ id: `lure-${index}`, category: 'lures' }),
    );
    const result = rankListings(lures, prefs({ categories: ['lures'] }), 5);
    expect(result.picks).toHaveLength(5);
    expect(result.matched).toBe(5);
  });

  it('returns what there is from a thin pool, and nothing from an empty one', () => {
    expect(rankListings([books], prefs({ styles: ['fly'] }), 10).picks).toEqual([books]);
    expect(rankListings([], prefs({ styles: ['fly'] }), 10)).toEqual({ picks: [], matched: 0 });
  });

  it('gives the same order for the same input, whatever order the pool arrives in', () => {
    const preferences = prefs({ state: 'TX', styles: ['bass', 'kayak'] });
    const forward = rankListings(pool, preferences, 4).picks.map((pick) => pick.id);
    const backward = rankListings([...pool].reverse(), preferences, 4).picks.map((pick) => pick.id);
    expect(backward).toEqual(forward);
  });
});

describe('orderForViewer (the Browse "For you" order)', () => {
  const ids = (list: readonly ScorableListing[]) => list.map((item) => item.id);

  it('returns every listing exactly once: it reorders and never removes', () => {
    const pool = [kayak, baitcaster, flyReel];
    const { ordered } = orderForViewer(
      pool,
      prefs({ styles: ['fly'], brands: ['Sage', 'Orvis', 'Simms'], categories: ['flies'] }),
    );
    expect(ids(ordered).sort()).toEqual(ids(pool).sort());
  });

  it('a fuller profile can only sharpen the top: it never empties the list', () => {
    const pool = [kayak, baitcaster];
    const { ordered, matched } = orderForViewer(
      pool,
      prefs({ styles: ['fly'], brands: ['Sage'], categories: ['flies'], state: 'ME' }),
    );
    expect(matched).toBe(0);
    // Nothing fits, so the order is exactly the one the results came in.
    expect(ids(ordered)).toEqual(ids(pool));
  });

  it('puts what fits first and leaves the rest in the order it came in', () => {
    const { ordered, matched } = orderForViewer(
      [kayak, baitcaster, flyReel],
      prefs({ styles: ['fly'] }),
    );
    expect(ids(ordered)).toEqual(['fly-reel', 'kayak', 'baitcaster']);
    expect(matched).toBe(1);
  });

  it('place alone does not make a pick for a visitor who said what they fish with', () => {
    // The baitcaster is in Texas, where this fly angler lives. It is still not a fly reel.
    const { ordered, matched } = orderForViewer(
      [baitcaster, flyReel],
      prefs({ styles: ['fly'], state: 'TX' }),
    );
    expect(ids(ordered)).toEqual(['fly-reel', 'baitcaster']);
    expect(matched).toBe(1);
  });

  it('among fits, the one nearby comes first', () => {
    const far = listing({
      id: 'far',
      category: 'reels',
      location_state: 'ME',
      attributes: { reel_type: 'Fly' },
    });
    const near = listing({
      id: 'near',
      category: 'reels',
      location_state: 'MT',
      attributes: { reel_type: 'Fly' },
    });
    const { ordered } = orderForViewer([far, near], prefs({ styles: ['fly'], state: 'MT' }));
    expect(ids(ordered)).toEqual(['near', 'far']);
  });

  it('for a visitor who said only where they are, nearby is the fit', () => {
    const { ordered, matched } = orderForViewer([baitcaster, flyReel], prefs({ state: 'MT' }));
    expect(ids(ordered)).toEqual(['fly-reel', 'baitcaster']);
    expect(matched).toBe(1);
  });

  it('keeps the incoming order between equal fits, so paging never repeats a listing', () => {
    const a = listing({ id: 'a', category: 'reels', attributes: { reel_type: 'Fly' } });
    const b = listing({ id: 'b', category: 'reels', attributes: { reel_type: 'Fly' } });
    expect(ids(orderForViewer([b, a], prefs({ styles: ['fly'] })).ordered)).toEqual(['b', 'a']);
    expect(ids(orderForViewer([a, b], prefs({ styles: ['fly'] })).ordered)).toEqual(['a', 'b']);
  });
});

describe('isRankable', () => {
  it('needs something to rank by: a taste or a place', () => {
    expect(isRankable(null)).toBe(false);
    expect(isRankable(NONE)).toBe(false);
    expect(isRankable(prefs({ state: 'MT' }))).toBe(true);
    expect(isRankable(prefs({ brands: ['Sage'] }))).toBe(true);
  });
});
