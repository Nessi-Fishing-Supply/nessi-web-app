import { withCheckoutUser } from '@/features/checkout/services/checkout-route';
import { createCheckoutDeps } from '@/features/checkout/services/checkout-deps';
import { getCurrentCheckout, startCheckout } from '@/features/checkout/services/checkout-server';
import { CheckoutError } from '@/features/checkout/services/errors';

// Resume the shopper's checkout in progress, if they have one
export async function GET(request: Request) {
  return withCheckoutUser(request, async (user) => ({
    checkout: await getCurrentCheckout(createCheckoutDeps(), user.id),
  }));
}

// Start checkout: price the cart, hold the items for 10 minutes, set the address
export async function POST(request: Request) {
  return withCheckoutUser(request, async (user) => {
    const body = await request.json().catch(() => null);
    if (
      body?.addressId !== undefined &&
      body?.addressId !== null &&
      typeof body.addressId !== 'string'
    ) {
      throw new CheckoutError('invalid_request', 400, 'Choose where to ship your order.');
    }
    // No address is fine when every line is collected in person; the service decides.
    const addressId: string | null = body?.addressId || null;
    return {
      checkout: await startCheckout(createCheckoutDeps(), {
        buyerId: user.id,
        buyerEmail: user.email,
        addressId,
      }),
    };
  });
}
