/**
 * What turning selling off does, said before it happens (audit SS-S8). A sale in flight blocks
 * it: a buyer is waiting on the seller and the money is held until the order finishes. Active
 * listings do not block; they are archived (the toggle route does it), and the seller is told so
 * and asked to confirm.
 */
export type SellerDisableCheck = {
  canDisable: boolean;
  /** Why it can't be turned off, when it can't. */
  blockedReason: string | null;
  /** What happens, one sentence each, for the confirmation. */
  consequences: string[];
  /** Something would change that the seller should agree to first. */
  needsConfirmation: boolean;
};

export function describeSellerDisable({
  activeListingsCount,
  activeOrdersCount,
}: {
  activeListingsCount: number;
  activeOrdersCount: number;
}): SellerDisableCheck {
  if (activeOrdersCount > 0) {
    const sales = activeOrdersCount === 1 ? '1 sale' : `${activeOrdersCount} sales`;
    return {
      canDisable: false,
      blockedReason: `You have ${sales} in progress. Finish them first: buyers are waiting on you, and the money is held until they’re done.`,
      consequences: [],
      needsConfirmation: false,
    };
  }
  const consequences: string[] = [];
  if (activeListingsCount > 0) {
    consequences.push(
      activeListingsCount === 1
        ? 'Your 1 active listing is archived: buyers can’t see it, and you can relist it later.'
        : `Your ${activeListingsCount} active listings are archived: buyers can’t see them, and you can relist them later.`,
    );
  }
  consequences.push('Your drafts and past sales stay. You can turn selling back on anytime.');
  return {
    canDisable: true,
    blockedReason: null,
    consequences,
    needsConfirmation: activeListingsCount > 0,
  };
}
