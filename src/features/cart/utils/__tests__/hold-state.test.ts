import { describe, expect, it } from 'vitest';
import { cartHoldFor, heldLinesNotice, isOnSaleForCart, splitHeldLines } from '../hold-state';

const NOW = new Date('2026-12-02T12:00:00Z');
const live = new Date(NOW.getTime() + 5 * 60_000).toISOString();
const lapsed = new Date(NOW.getTime() - 60_000).toISOString();

describe('cartHoldFor', () => {
  it("is the shopper's own hold — live or lapsed — while they check out", () => {
    expect(cartHoldFor({ reserved_by: 'me', reserved_until: live }, 'me', NOW)).toBe('own');
    expect(cartHoldFor({ reserved_by: 'me', reserved_until: lapsed }, 'me', NOW)).toBe('own');
  });

  it("is someone else's while their hold is live", () => {
    expect(cartHoldFor({ reserved_by: 'them', reserved_until: live }, 'me', NOW)).toBe('other');
  });

  it('is no hold once it has lapsed', () => {
    expect(cartHoldFor({ reserved_by: 'them', reserved_until: lapsed }, 'me', NOW)).toBeNull();
    expect(cartHoldFor(null, 'me', NOW)).toBeNull();
  });

  it('treats every live hold as someone else’s for a guest, who cannot own a checkout', () => {
    expect(cartHoldFor({ reserved_by: 'them', reserved_until: live }, null, NOW)).toBe('other');
    expect(cartHoldFor({ reserved_by: 'them', reserved_until: lapsed }, null, NOW)).toBeNull();
  });
});

describe('isOnSaleForCart', () => {
  it('keeps active and held listings; drops sold and off-sale ones', () => {
    expect(isOnSaleForCart('active')).toBe(true);
    expect(isOnSaleForCart('reserved')).toBe(true);
    expect(isOnSaleForCart('sold')).toBe(false);
    expect(isOnSaleForCart('archived')).toBe(false);
    expect(isOnSaleForCart('draft')).toBe(false);
  });
});

describe('splitHeldLines', () => {
  it('separates lines another shopper holds from the lines checkout will buy', () => {
    const lines = [
      { id: 'a', hold: null },
      { id: 'b', hold: 'other' as const },
      { id: 'c', hold: 'own' as const },
      { id: 'd', hold: 'other' as const },
    ];
    const { buyable, held } = splitHeldLines(lines);
    expect(buyable.map((l) => l.id)).toEqual(['a', 'c']);
    expect(held.map((l) => l.id)).toEqual(['b', 'd']);
  });
});

describe('heldLinesNotice', () => {
  it('says plainly that held items stay in the cart', () => {
    expect(heldLinesNotice(0)).toBeNull();
    expect(heldLinesNotice(1)).toBe(
      '1 item is held by another shopper and will stay in your cart.',
    );
    expect(heldLinesNotice(2)).toBe(
      '2 items are held by another shopper and will stay in your cart.',
    );
  });
});
