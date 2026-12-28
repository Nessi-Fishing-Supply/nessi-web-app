import { create } from 'zustand';

import createSelectors from '@/libs/create-selectors';

/**
 * The guest-cart merge at sign-in, as the pages that care see it (`useCartMerge` writes it).
 *
 * - `merging` — the merge request is in flight; checkout waits rather than price a stale cart.
 * - `failed` — the merge errored; the guest cart is still in this browser, so checkout must not
 *   keep waiting for it.
 * - `notice` — what the merge added from the account's earlier saves, shown on the cart until
 *   dismissed.
 * - `returnToCart` — the merge added lines the buyer did not just choose: the next checkout visit
 *   goes back to the cart first. Any cart visit clears it.
 * - `cartChanged` — a merge finished this session and checkout has not been started since: an
 *   open checkout from before may price a different cart, so checkout starts afresh.
 */
interface CartMergeState {
  merging: boolean;
  failed: boolean;
  notice: string | null;
  returnToCart: boolean;
  cartChanged: boolean;
  start: () => void;
  finish: (result: { notice: string | null }) => void;
  fail: () => void;
  dismissNotice: () => void;
  consumeReturnToCart: () => boolean;
  checkoutStarted: () => void;
}

const useCartMergeStoreBase = create<CartMergeState>()((set, get) => ({
  merging: false,
  failed: false,
  notice: null,
  returnToCart: false,
  cartChanged: false,
  start: () => set({ merging: true, failed: false }),
  finish: ({ notice }) =>
    set({
      merging: false,
      failed: false,
      notice,
      returnToCart: notice !== null,
      cartChanged: true,
    }),
  fail: () => set({ merging: false, failed: true }),
  dismissNotice: () => set({ notice: null }),
  consumeReturnToCart: () => {
    const value = get().returnToCart;
    if (value) set({ returnToCart: false });
    return value;
  },
  checkoutStarted: () => set({ cartChanged: false }),
}));

const useCartMergeStore = createSelectors(useCartMergeStoreBase);

export default useCartMergeStore;
