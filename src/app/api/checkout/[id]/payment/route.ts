import { withCheckoutUser } from '@/features/checkout/services/checkout-route';
import { createCheckoutDeps } from '@/features/checkout/services/checkout-deps';
import { startPayment } from '@/features/checkout/services/checkout-server';

// Prepare the card payment for a checkout, for the order total the server computed
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withCheckoutUser(request, (user) => startPayment(createCheckoutDeps(), user.id, id));
}
