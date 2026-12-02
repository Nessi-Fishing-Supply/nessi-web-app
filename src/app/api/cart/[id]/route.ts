import { createClient } from '@/libs/supabase/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { NextResponse } from 'next/server';
import {
  removeFromCartServer,
  updateCartFulfillmentServer,
  updateCartQuantityServer,
} from '@/features/cart/services/cart-server';

// Changes a cart item's quantity, or whether it is shipped or picked up locally.
export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401, headers: AUTH_CACHE_HEADERS },
      );
    }

    const body = await req.json();
    const item =
      body && 'fulfillment_method' in body
        ? await updateCartFulfillmentServer(user.id, id, body.fulfillment_method)
        : await updateCartQuantityServer(user.id, id, body?.quantity);

    return NextResponse.json(item, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Cart item not found') {
        return NextResponse.json(
          { error: error.message },
          { status: 404, headers: AUTH_CACHE_HEADERS },
        );
      }
      if (error.message.startsWith('Fulfillment: ')) {
        return NextResponse.json(
          { error: error.message.slice('Fulfillment: '.length) },
          { status: 422, headers: AUTH_CACHE_HEADERS },
        );
      }
      if (error.message.startsWith('Only ') || error.message.startsWith('Quantity must')) {
        return NextResponse.json(
          { error: error.message },
          { status: 422, headers: AUTH_CACHE_HEADERS },
        );
      }
    }
    console.error('Error updating cart quantity:', error);
    return NextResponse.json(
      { error: 'Failed to update quantity' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

// Removes a single item from the user's cart.
export async function DELETE(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401, headers: AUTH_CACHE_HEADERS },
      );
    }

    await removeFromCartServer(user.id, id);

    return NextResponse.json({ success: true }, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    if (error instanceof Error && error.message === 'Cart item not found') {
      return NextResponse.json(
        { error: 'Cart item not found' },
        { status: 404, headers: AUTH_CACHE_HEADERS },
      );
    }
    console.error('Error removing cart item:', error);
    return NextResponse.json(
      { error: 'Failed to remove cart item' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}
