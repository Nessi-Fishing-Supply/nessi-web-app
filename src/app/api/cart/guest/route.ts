import { NextResponse } from 'next/server';
import { getGuestCartServer } from '@/features/cart/services/cart-server';

/** Guest carts are small and capped; anything over this is a malformed or hostile request. */
const MAX_IDS = 25;

// Looks up the listings a signed-out shopper has saved in their cart, so the cart page can show
// each item's photo, title and condition instead of just a price.
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const raw = searchParams.get('ids') ?? '';
    const ids = raw
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean)
      .slice(0, MAX_IDS);

    if (ids.length === 0) {
      return NextResponse.json([]);
    }

    const items = await getGuestCartServer(ids);
    return NextResponse.json(items);
  } catch (error) {
    console.error('Error resolving guest cart:', error);
    return NextResponse.json({ error: 'Failed to load cart' }, { status: 500 });
  }
}
