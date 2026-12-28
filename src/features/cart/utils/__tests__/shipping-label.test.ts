import { describe, it, expect } from 'vitest';
import { shippingLabel } from '../shipping-label';

describe('shippingLabel', () => {
  it('says Free when the seller pays', () => {
    expect(shippingLabel('free', 0)).toBe('Free');
  });

  it('shows the amount when every rate is known', () => {
    expect(shippingLabel('paid', 1250)).toBe('$12.50');
  });

  it('adds the unknown remainder to a partial amount', () => {
    expect(shippingLabel('partial', 600)).toBe('$6.00 + more at checkout');
  });

  it('does not print $0.00 when the known part is free', () => {
    expect(shippingLabel('partial', 0)).toBe('Calculated at checkout');
  });

  it('defers entirely when no rate exists', () => {
    expect(shippingLabel('unknown', 0)).toBe('Calculated at checkout');
  });

  it('names local pickup when every line is collected', () => {
    expect(shippingLabel('pickup', 0)).toBe('Local Pickup');
  });
});
