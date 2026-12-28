/**
 * The hold timer, explained once. Starting checkout holds each item for 10 minutes; reaching the
 * pay step gives each hold its one 10-minute extension (`extendReservationsForListingsServer`), so
 * the timer jumps from about 9 minutes to about 19. That is by design, and the copy says so before
 * it happens instead of leaving the buyer to wonder.
 */
export const HOLD_EXTENSION_MINUTES = 10;

const ENDING = 'If time runs out, they go back on sale and nothing is charged.';

export function holdExplanation(step: 'address' | 'review' | 'pay'): string {
  if (step === 'pay') {
    return `We added ${HOLD_EXTENSION_MINUTES} minutes when you reached payment. ${ENDING}`;
  }
  return `No one else can buy these while you check out. You get ${HOLD_EXTENSION_MINUTES} more minutes when you reach payment. ${ENDING}`;
}
