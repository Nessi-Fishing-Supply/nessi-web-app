import { describe, expect, it } from 'vitest';
import { orderThreadPlan } from '../order-thread';

const BUYER = 'buyer-1';
const LISTER = 'lister-1';
const OWNER = 'owner-1';
const SHOP = 'shop-1';

const memberSale = { buyer_id: BUYER, seller_id: LISTER, shop_id: null, listing_id: 'l1' };
const shopSale = { ...memberSale, shop_id: SHOP };

describe('orderThreadPlan', () => {
  it("a buyer's message about a shop order goes to the shop, through its owner", () => {
    const plan = orderThreadPlan(shopSale, BUYER, { shopOwnerId: OWNER, canActForSeller: false });
    expect(plan).toEqual({
      ok: true,
      participantIds: [BUYER, OWNER],
      roles: ['initiator', 'recipient'],
      contextTypes: ['member', 'shop'],
      contextIds: [BUYER, SHOP],
      shopId: SHOP,
      listingId: 'l1',
    });
    // Never the member who happened to list it.
    if (plan.ok) expect(plan.participantIds).not.toContain(LISTER);
  });

  it("a buyer's message about a member's sale goes to that member", () => {
    const plan = orderThreadPlan(memberSale, BUYER, { shopOwnerId: null, canActForSeller: false });
    expect(plan).toMatchObject({
      ok: true,
      participantIds: [BUYER, LISTER],
      contextTypes: ['member', 'member'],
      contextIds: [BUYER, LISTER],
    });
  });

  it('shop staff message the buyer as the shop', () => {
    const plan = orderThreadPlan(shopSale, 'staff-1', {
      shopOwnerId: OWNER,
      canActForSeller: true,
    });
    expect(plan).toMatchObject({
      ok: true,
      participantIds: ['staff-1', BUYER],
      contextTypes: ['shop', 'member'],
      contextIds: [SHOP, BUYER],
      shopId: SHOP,
    });
  });

  it('refuses when the other party deleted their account', () => {
    expect(
      orderThreadPlan({ ...memberSale, seller_id: null }, BUYER, {
        shopOwnerId: null,
        canActForSeller: false,
      }),
    ).toEqual({ ok: false, reason: 'gone' });
    expect(
      orderThreadPlan({ ...memberSale, buyer_id: null }, LISTER, {
        shopOwnerId: null,
        canActForSeller: true,
      }),
    ).toEqual({ ok: false, reason: 'gone' });
  });

  it('refuses anyone who is not a party to the order', () => {
    expect(
      orderThreadPlan(memberSale, 'stranger', { shopOwnerId: null, canActForSeller: false }),
    ).toEqual({ ok: false, reason: 'forbidden' });
  });
});
