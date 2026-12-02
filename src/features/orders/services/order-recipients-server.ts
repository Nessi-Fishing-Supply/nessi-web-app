import { getShopMembersWithPermission } from '@/features/messaging/utils/shop-notification';

/**
 * Who hears about a sale on the seller's side. A shop's sale is the shop's: every current staff
 * member whose role grants Orders (the Owner always), never the member who listed it as such.
 * A member's own sale: that member. Empty when nobody is left to tell.
 */
export async function orderSellerRecipients(order: {
  seller_id: string | null;
  shop_id: string | null;
}): Promise<string[]> {
  if (order.shop_id) {
    const staff = await getShopMembersWithPermission(order.shop_id, 'orders', 'view');
    return [...new Set(staff.map((s) => s.member_id))];
  }
  return order.seller_id ? [order.seller_id] : [];
}
