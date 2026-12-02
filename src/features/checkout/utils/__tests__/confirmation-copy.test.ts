import { describe, expect, it } from 'vitest';
import { confirmationLead, confirmationNextStep } from '../confirmation-copy';

describe('confirmationNextStep', () => {
  it('a shipped line: the seller ships, tracking appears on the order', () => {
    expect(confirmationNextStep({ fulfillmentMethod: 'shipping', sellerName: 'Priya Nair' })).toBe(
      'Priya Nair has been told to ship it. Tracking shows on the order once it does.',
    );
  });

  it('a pickup line: arrange it by message, and where', () => {
    expect(
      confirmationNextStep({
        fulfillmentMethod: 'pickup',
        sellerName: 'Gulfside Salt Co.',
        pickupLocation: 'Lyons, CO',
      }),
    ).toBe('Local pickup in Lyons, CO. Message Gulfside Salt Co. from the order to agree a time.');
  });
});

describe('confirmationLead', () => {
  it('says what was charged and that it is held', () => {
    expect(confirmationLead(3500)).toBe(
      'You paid $35.00. Nessi holds the payment until you have the gear and confirm it’s as described.',
    );
  });
});
