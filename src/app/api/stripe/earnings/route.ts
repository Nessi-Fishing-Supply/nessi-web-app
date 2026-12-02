import { NextResponse } from 'next/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { requireShopPermission } from '@/libs/shop-permissions';
import { parseMessageContext } from '@/features/messaging/utils/parse-context';
import { getSellerEarningsServer } from '@/features/orders/services/seller-earnings-server';

// Show a seller or shop where their money is: held, releasing, under review, paid
export async function GET(req: Request) {
  try {
    const context = parseMessageContext(req);
    if (context.type === 'shop') {
      const permitted = await requireShopPermission(req, 'orders', 'view');
      if (permitted instanceof NextResponse) return permitted;
    }
    const earnings = await getSellerEarningsServer(context);
    if (!earnings) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401, headers: AUTH_CACHE_HEADERS },
      );
    }
    return NextResponse.json(earnings, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    console.error('Error computing seller earnings:', error);
    return NextResponse.json(
      { error: 'Failed to load earnings' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}
