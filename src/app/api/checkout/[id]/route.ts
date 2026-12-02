import { withCheckoutUser } from '@/features/checkout/services/checkout-route';
import { createCheckoutDeps } from '@/features/checkout/services/checkout-deps';
import { abandonCheckout } from '@/features/checkout/services/checkout-server';

// Cancel a checkout and put its held items back on sale
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withCheckoutUser(request, async (user) => {
    await abandonCheckout(createCheckoutDeps(), user.id, id);
    return { success: true };
  });
}
