import { NextResponse } from 'next/server';

import { handleStripeEvent } from '@/features/webhooks/handlers/stripe/registry';
import {
  claimWebhookEvent,
  isEventAlreadyProcessed,
  markEventFailed,
  markEventProcessed,
} from '@/features/webhooks/services/event-logger';
import { getStripe, isStripeConfigured } from '@/libs/stripe/client';

// Receive and process incoming Stripe webhook events
export async function POST(request: Request) {
  const body = await request.text();
  const signature = request.headers.get('stripe-signature');

  if (!signature) {
    return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
  }

  if (!isStripeConfigured() || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json(
      { error: 'Payments are not configured', code: 'payments_not_configured' },
      { status: 503 },
    );
  }

  const stripe = getStripe();
  let event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const isDuplicate = await isEventAlreadyProcessed(event.id);
  if (isDuplicate) {
    return NextResponse.json({ received: true });
  }

  // Record the event, or take back one that failed before. False: another delivery owns it.
  const claimed = await claimWebhookEvent(event.id, event.type, 'stripe', event);
  if (!claimed) {
    return NextResponse.json({ received: true });
  }

  try {
    await handleStripeEvent(event);
    await markEventProcessed(event.id);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Stripe webhook handler failed:', error);
    try {
      await markEventFailed(event.id, message);
    } catch (markError) {
      console.error('Could not record the failed webhook event:', markError);
    }
    // Non-2xx so Stripe delivers it again. Handlers are idempotent and permanent failures are
    // settled inside them (refunded) rather than thrown, so a retry only ever finishes the job.
    return NextResponse.json({ error: 'Handler failed' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
