/**
 * What signing in did to the cart. A guest who signs in at checkout has their guest cart merged
 * into the account's saved one; if the account already held other lines, checking out straight
 * away would charge for gear the buyer did not just choose. These decide when to stop and say so.
 */

type MergedLine = { listing_id: string; listing: { title: string } };

/** The lines in the merged cart that the guest did not add: the account's earlier saves. */
export function linesSavedEarlier<T extends MergedLine>(cart: T[], guestListingIds: string[]): T[] {
  const chosen = new Set(guestListingIds);
  return cart.filter((line) => !chosen.has(line.listing_id));
}

const NAMED = 3;

export function mergeNotice(saved: MergedLine[]): string {
  const tail = 'Check your cart before you check out.';
  if (saved.length === 1) {
    return `We added ${saved[0].listing.title}, which you saved to your cart earlier. ${tail}`;
  }
  const names = saved.slice(0, NAMED).map((line) => line.listing.title);
  const more = saved.length - names.length;
  const list = more > 0 ? `${names.join(', ')} and ${more} more` : joinAnd(names);
  return `We added ${saved.length} items you saved to your cart earlier: ${list}. ${tail}`;
}

function joinAnd(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Only a buyer on their way into checkout is turned back; anywhere else a notice is enough. */
export function shouldReturnToCart(pathname: string, savedCount: number): boolean {
  return savedCount > 0 && pathname.startsWith('/checkout');
}
