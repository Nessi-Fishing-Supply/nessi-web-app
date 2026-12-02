/** The review box's prompt: a pickup order was never packed or shipped, so it asks about the handover. */
export function reviewBodyPlaceholder(fulfillmentMethod: string | null | undefined): string {
  return fulfillmentMethod === 'pickup'
    ? 'How was the gear against the listing? How did the pickup go?'
    : 'How was the gear against the listing? How was the packing and the shipping?';
}
