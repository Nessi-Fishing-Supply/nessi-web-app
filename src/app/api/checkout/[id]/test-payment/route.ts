import { NextResponse } from 'next/server';
import { isTestPaymentsEnabled } from '@/libs/stripe/test-mode';
import { TEST_PAYMENT_OUTCOMES, type TestPaymentOutcome } from '@/libs/stripe/test-payments';
import { withCheckoutUser } from '@/features/checkout/services/checkout-route';
import { createCheckoutDeps } from '@/features/checkout/services/checkout-deps';
import { confirmTestPayment } from '@/features/checkout/services/checkout-server';
import { CheckoutError } from '@/features/checkout/services/errors';

// Pay a checkout with a local test payment, when test payments are turned on
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  // With the switch off (or refused) this route does not exist: nothing is read, nothing is paid.
  if (!isTestPaymentsEnabled()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { outcome?: unknown } | null;
  const outcome = body?.outcome;

  return withCheckoutUser(request, async (user) => {
    if (!TEST_PAYMENT_OUTCOMES.includes(outcome as TestPaymentOutcome)) {
      throw new CheckoutError('invalid_request', 400, 'Choose a test payment outcome.');
    }
    return confirmTestPayment(createCheckoutDeps(), user.id, id, outcome as TestPaymentOutcome);
  });
}
