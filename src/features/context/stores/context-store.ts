import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import createSelectors from '@/libs/create-selectors';
import { CONTEXT_COOKIE } from '@/features/context/constants';

export type ActiveContext =
  | { type: 'member' }
  | { type: 'shop'; shopId: string; shopName?: string };

interface ContextState {
  activeContext: ActiveContext;
  switchToMember: () => void;
  switchToShop: (shopId: string, shopName?: string) => void;
  reset: () => void;
}

const useContextStoreBase = create<ContextState>()(
  persist(
    (set) => ({
      activeContext: { type: 'member' } as ActiveContext,
      switchToMember: () => set({ activeContext: { type: 'member' } }),
      switchToShop: (shopId: string, shopName?: string) =>
        set({ activeContext: { type: 'shop', shopId, shopName } }),
      reset: () => set({ activeContext: { type: 'member' } }),
    }),
    {
      name: 'nessi-context',
    },
  ),
);

/**
 * The kind of identity being acted as, mirrored into a first-party cookie so a server render can
 * tell a member's page from a shop's (the account hub renders the member's hub in the HTML only
 * when this says `member`; see `readServerContextType`). Only the kind, never the shop id: the
 * cookie authorizes nothing, and localStorage stays the source of truth in the browser.
 */

function mirrorContextCookie(context: ActiveContext) {
  if (typeof document === 'undefined') return;
  try {
    const secure = window.location.protocol === 'https:' ? '; secure' : '';
    document.cookie = `${CONTEXT_COOKIE}=${context.type}; path=/; max-age=31536000; samesite=lax${secure}`;
  } catch {
    // Cookies blocked: the server simply does not know, and the hub renders after mount.
  }
}

if (typeof window !== 'undefined') {
  mirrorContextCookie(useContextStoreBase.getState().activeContext);
  useContextStoreBase.subscribe((state, prev) => {
    if (state.activeContext.type !== prev.activeContext.type) {
      mirrorContextCookie(state.activeContext);
    }
  });
}

const useContextStore = createSelectors(useContextStoreBase);

export default useContextStore;
