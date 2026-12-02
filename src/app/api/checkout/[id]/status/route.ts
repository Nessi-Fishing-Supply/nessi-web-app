import { withCheckoutUser } from '@/features/checkout/services/checkout-route';
import { createCheckoutDeps } from '@/features/checkout/services/checkout-deps';
import { getCheckoutStatus } from '@/features/checkout/services/checkout-server';

// Check whether a checkout's payment has landed and its orders exist yet
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withCheckoutUser(request, (user) => getCheckoutStatus(createCheckoutDeps(), user.id, id));
}
