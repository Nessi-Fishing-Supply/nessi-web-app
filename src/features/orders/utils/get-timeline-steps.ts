import type { TimelineStep } from '@/features/orders/components/order-timeline';
import type { OrderWithListing, OrderStatus } from '@/features/orders/types/order';
import { TIMELINE_STEPS } from '@/features/orders/types/order';

const STATUS_TO_STEP_INDEX: Record<string, number> = {
  paid: 0,
  shipped: 1,
  delivered: 2,
  verification: 3,
  released: 4,
  disputed: 2,
  refunded: 0,
};

export function getTimelineSteps(order: OrderWithListing): {
  steps: TimelineStep[];
  currentStep: number;
} {
  // A local-pickup order never ships: no Shipped step, and delivery is the handover.
  const isPickup = order.fulfillment_method === 'pickup';
  const defs = isPickup ? TIMELINE_STEPS.filter((d) => d.key !== 'shipped') : TIMELINE_STEPS;

  const steps: TimelineStep[] = defs.map((stepDef) => ({
    label: isPickup && stepDef.key === 'delivered' ? 'Picked up' : stepDef.label,
    description:
      isPickup && stepDef.key === 'delivered'
        ? order.delivered_at
          ? `Picked up on ${new Date(order.delivered_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
          : undefined
        : stepDef.getDescription(order),
    timestamp: getTimestampForStep(stepDef.key, order),
  }));

  const index = STATUS_TO_STEP_INDEX[order.status] ?? 0;
  // Without the Shipped step every later step moves up one.
  const currentStep = isPickup && index >= 1 ? Math.max(0, index - 1) : index;

  return { steps, currentStep };
}

function getTimestampForStep(key: OrderStatus, order: OrderWithListing): Date | undefined {
  switch (key) {
    case 'paid':
      return order.created_at ? new Date(order.created_at) : undefined;
    case 'shipped':
      return order.shipped_at ? new Date(order.shipped_at) : undefined;
    case 'delivered':
      return order.delivered_at ? new Date(order.delivered_at) : undefined;
    case 'verification':
      return order.delivered_at ? new Date(order.delivered_at) : undefined;
    case 'released':
      return order.released_at ? new Date(order.released_at) : undefined;
    default:
      return undefined;
  }
}
