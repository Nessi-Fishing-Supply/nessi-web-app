import { create } from 'zustand';
import createSelectors from '@/libs/create-selectors';
import { LG_MEDIA_QUERY } from '@/features/shared/hooks/use-media-query';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import type {
  Continuation,
  GateState,
  GuestGateReason,
  NavGateReason,
} from '@/features/shell/types';

export type { NavGateReason, Continuation, GateState };

const GUEST_GATE_REASONS: ReadonlySet<NavGateReason> = new Set<NavGateReason>([
  'inbox-guest',
  'saved-guest',
  'sell-guest',
]);

function isGuestReason(reason: NavGateReason): reason is GuestGateReason {
  return GUEST_GATE_REASONS.has(reason);
}

export interface ShellState {
  searchOverlayOpen: boolean;
  accountMenuOpen: boolean;
  contextSheetOpen: boolean;
  /** The one hoisted SellerOnboardingModal (rendered by SellEntryController, step 4). */
  sellerOnboardingOpen: boolean;
  gate: GateState | null;
  /** Set by AuthModals after a `sell` continuation; consumed by SellEntryController (step 4). */
  pendingSell: boolean;
  /** Mirror only; the source of truth is useKeyboardOpen() (step 4). */
  keyboardOpen: boolean;
  /** Set by useLogout so SessionEffects' sign-out watcher stays quiet for intentional sign-outs. */
  signingOut: boolean;
  /**
   * A page that is showing an empty result asks the footer to drop its "Sell your gear" band
   * (see `useSuppressSellBand`). Per-route cases are declared in the route registry instead.
   */
  sellBandSuppressed: boolean;
  /**
   * The query `/search` is showing, published by the search page (which reads the URL) so the
   * TopBar field can show and follow it without the shell itself calling `useSearchParams`.
   * Empty everywhere else.
   */
  searchQuery: string;
  openSearch: () => void;
  closeSearch: () => void;
  openAccountMenu: () => void;
  closeAccountMenu: () => void;
  toggleAccountMenu: () => void;
  openContextSheet: () => void;
  closeContextSheet: () => void;
  openSellerOnboarding: () => void;
  closeSellerOnboarding: () => void;
  /**
   * Opens the NavGateSheet. At lg (no pill) guest reasons short-circuit to the login
   * modal, decided with matchMedia inside the click handler — never at render time.
   */
  openGate: (
    reason: NavGateReason,
    opener?: HTMLElement | null,
    continueWith?: Continuation | null,
  ) => void;
  closeGate: () => void;
  setPendingSell: (value: boolean) => void;
  setKeyboardOpen: (value: boolean) => void;
  setSigningOut: (value: boolean) => void;
  setSellBandSuppressed: (value: boolean) => void;
  setSearchQuery: (value: string) => void;
  /** All booleans false, gate null. Does not touch useAuthModalStore. */
  reset: () => void;
}

const INITIAL = {
  searchOverlayOpen: false,
  accountMenuOpen: false,
  contextSheetOpen: false,
  sellerOnboardingOpen: false,
  gate: null as GateState | null,
  pendingSell: false,
  keyboardOpen: false,
  signingOut: false,
  sellBandSuppressed: false,
  searchQuery: '',
};

const useShellStoreBase = create<ShellState>()((set) => ({
  ...INITIAL,
  openSearch: () => set({ searchOverlayOpen: true }),
  closeSearch: () => set({ searchOverlayOpen: false }),
  openAccountMenu: () => set({ accountMenuOpen: true }),
  closeAccountMenu: () => set({ accountMenuOpen: false }),
  toggleAccountMenu: () => set((s) => ({ accountMenuOpen: !s.accountMenuOpen })),
  openContextSheet: () => set({ contextSheetOpen: true }),
  closeContextSheet: () => set({ contextSheetOpen: false }),
  openSellerOnboarding: () => set({ sellerOnboardingOpen: true }),
  closeSellerOnboarding: () => set({ sellerOnboardingOpen: false }),
  openGate: (reason, opener, continueWith) => {
    const returnFocusTo = opener ?? null;
    const continuation = continueWith ?? null;
    const isDesktop =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia(LG_MEDIA_QUERY).matches;
    if (isGuestReason(reason) && isDesktop) {
      useAuthModalStore.getState().openLogin({ returnFocusTo, continueWith: continuation });
      return;
    }
    set({ gate: { reason, returnFocusTo, continueWith: continuation } });
  },
  closeGate: () => set({ gate: null }),
  setPendingSell: (value) => set({ pendingSell: value }),
  setKeyboardOpen: (value) => set({ keyboardOpen: value }),
  setSigningOut: (value) => set({ signingOut: value }),
  setSellBandSuppressed: (value) => set({ sellBandSuppressed: value }),
  setSearchQuery: (value) => set({ searchQuery: value }),
  reset: () => set({ ...INITIAL }),
}));

export const selectAnyShellOverlayOpen = (s: ShellState): boolean =>
  s.searchOverlayOpen ||
  s.contextSheetOpen ||
  s.accountMenuOpen ||
  s.sellerOnboardingOpen ||
  s.gate !== null;

/** Not persisted — every overlay starts closed on load. */
const useShellStore = createSelectors(useShellStoreBase);

export default useShellStore;
