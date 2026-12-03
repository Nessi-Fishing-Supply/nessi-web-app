import { describe, expect, it } from 'vitest';
import type { Notification } from '@/features/notifications/types/notification';
import { shopActivity } from '../shop-activity';

const n = (id: string, type: string, data: Record<string, unknown>) =>
  ({
    id,
    type,
    data,
    title: id,
    body: null,
    link: null,
    is_read: false,
  }) as unknown as Notification;

describe('shopActivity — the hub Activity tile acting as a shop', () => {
  const personal = [
    n('bought', 'order_shipped', { order_id: 'my-purchase' }),
    n('my-offer', 'offer_accepted', { offer_id: 'o1', listing_id: 'someone-elses' }),
    n('invite', 'shop_invite', {}),
    n('dm', 'new_message', { thread_id: 't1' }),
  ];
  const shops = [
    n('sold', 'item_sold', { order_id: 'shop-order', listing_id: 'shop-listing' }),
    n('offer-in', 'offer_received', { offer_id: 'o2', listing_id: 'shop-listing' }),
    n('released', 'order_released', { order_id: 'shop-order' }),
  ];

  it("keeps only notifications about the shop's own orders and listings", () => {
    const kept = shopActivity([...personal, ...shops], {
      orderIds: ['shop-order'],
      listingIds: ['shop-listing'],
    });
    expect(kept.map((x) => x.id)).toEqual(['sold', 'offer-in', 'released']);
  });

  it('shows nothing personal when the role cannot see the shop’s orders or listings', () => {
    expect(shopActivity([...personal, ...shops], { orderIds: [], listingIds: [] })).toEqual([]);
  });
});
