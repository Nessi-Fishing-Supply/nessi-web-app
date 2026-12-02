import { describe, expect, it } from 'vitest';
import { linesSavedEarlier, mergeNotice, shouldReturnToCart } from '../merge-outcome';

const line = (listing_id: string, title: string) => ({ listing_id, listing: { title } });

describe('linesSavedEarlier', () => {
  it('finds the lines the account already had, not the ones the guest just chose', () => {
    const cart = [line('a', 'Reel'), line('b', 'Rod'), line('c', 'Waders')];
    expect(linesSavedEarlier(cart, ['b']).map((l) => l.listing_id)).toEqual(['a', 'c']);
  });

  it('is empty when the account cart held nothing else', () => {
    expect(linesSavedEarlier([line('b', 'Rod')], ['b'])).toEqual([]);
  });
});

describe('mergeNotice', () => {
  it('names a single item', () => {
    expect(mergeNotice([line('a', 'Penn Battle III')])).toBe(
      'We added Penn Battle III, which you saved to your cart earlier. Check your cart before you check out.',
    );
  });

  it('counts and names a few, then says how many more', () => {
    expect(
      mergeNotice([line('a', 'Reel'), line('b', 'Rod'), line('c', 'Waders'), line('d', 'Net')]),
    ).toBe(
      'We added 4 items you saved to your cart earlier: Reel, Rod, Waders and 1 more. Check your cart before you check out.',
    );
  });
});

describe('shouldReturnToCart', () => {
  it('sends a buyer headed for checkout back to the cart when saved lines joined it', () => {
    expect(shouldReturnToCart('/checkout', 2)).toBe(true);
  });

  it('lets them go straight on when nothing was added', () => {
    expect(shouldReturnToCart('/checkout', 0)).toBe(false);
  });

  it('leaves every other page alone', () => {
    expect(shouldReturnToCart('/listing/abc', 3)).toBe(false);
    expect(shouldReturnToCart('/cart', 3)).toBe(false);
  });
});
