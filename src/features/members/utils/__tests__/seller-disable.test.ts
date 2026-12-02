import { describe, expect, it } from 'vitest';
import { describeSellerDisable } from '../seller-disable';

describe('describeSellerDisable', () => {
  it('blocks while any sale is in flight, and says why', () => {
    const result = describeSellerDisable({ activeListingsCount: 0, activeOrdersCount: 3 });
    expect(result.canDisable).toBe(false);
    expect(result.blockedReason).toBe(
      'You have 3 sales in progress. Finish them first: buyers are waiting on you, and the money is held until they’re done.',
    );
  });

  it('allows it with active listings, but warns what happens to them', () => {
    const result = describeSellerDisable({ activeListingsCount: 2, activeOrdersCount: 0 });
    expect(result.canDisable).toBe(true);
    expect(result.blockedReason).toBeNull();
    expect(result.consequences).toContain(
      'Your 2 active listings are archived: buyers can’t see them, and you can relist them later.',
    );
    expect(result.needsConfirmation).toBe(true);
  });

  it('allows it plainly with nothing open', () => {
    const result = describeSellerDisable({ activeListingsCount: 0, activeOrdersCount: 0 });
    expect(result.canDisable).toBe(true);
    expect(result.consequences).toEqual([
      'Your drafts and past sales stay. You can turn selling back on anytime.',
    ]);
  });

  it('speaks in the singular for one', () => {
    expect(
      describeSellerDisable({ activeListingsCount: 0, activeOrdersCount: 1 }).blockedReason,
    ).toMatch(/^You have 1 sale in progress\./);
    expect(
      describeSellerDisable({ activeListingsCount: 1, activeOrdersCount: 0 }).consequences[0],
    ).toMatch(/^Your 1 active listing is archived/);
  });
});
