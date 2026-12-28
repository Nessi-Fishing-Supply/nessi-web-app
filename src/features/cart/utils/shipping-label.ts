import { formatPriceExact } from '@/features/shared/utils/format';
import type { ShippingState } from './cart-totals';

/** The one string for a shipping amount, shared by the seller groups and the order summary. */
export function shippingLabel(state: ShippingState, cents: number): string {
  switch (state) {
    case 'free':
      return 'Free';
    case 'pickup':
      return 'Local Pickup';
    case 'paid':
      return formatPriceExact(cents);
    case 'partial':
      if (cents === 0) return 'Calculated at checkout';
      return `${formatPriceExact(cents)} + more at checkout`;
    case 'unknown':
      return 'Calculated at checkout';
  }
}
