import { create } from 'zustand';
import createSelectors from '@/libs/create-selectors';
import type { AuthGateReason, Continuation } from '@/features/shell/types';

export type { AuthGateReason, Continuation };

export type AuthModalKind = 'login' | 'register';

export interface AuthModalOpenOptions {
  /** Element to focus when the modal closes (the gate/tab that opened it). */
  returnFocusTo?: HTMLElement | null;
  /** Where the user was going; consumed exactly once by AuthModals on success. */
  continueWith?: Continuation | null;
  /** Why the shopper is being asked to sign in; picks the dialog headline. */
  reason?: AuthGateReason | null;
  /** Listing title or seller/shop name woven into the headline ("Sign in to message Osprey"). */
  subject?: string | null;
}

export interface AuthModalState {
  modal: AuthModalKind | null;
  inviteToken: string | null;
  returnFocusTo: HTMLElement | null;
  continueWith: Continuation | null;
  reason: AuthGateReason | null;
  subject: string | null;
  /** Opens Log In. The latest gate wins: returnFocusTo/continueWith are replaced, not merged. */
  openLogin: (opts?: AuthModalOpenOptions) => void;
  openRegister: (inviteToken?: string | null, opts?: AuthModalOpenOptions) => void;
  /** Register → Login inside the dialog; keeps returnFocusTo + continueWith. */
  switchToLogin: () => void;
  /** Login → Register inside the dialog; keeps returnFocusTo + continueWith. */
  switchToRegister: () => void;
  /** Dismiss: a closed modal never continues later. */
  close: () => void;
  /** Returns the pending continuation and clears it (exactly once). */
  takeContinuation: () => Continuation | null;
  reset: () => void;
}

const CLOSED = {
  modal: null,
  inviteToken: null,
  returnFocusTo: null,
  continueWith: null,
  reason: null,
  subject: null,
} as const;

const useAuthModalStoreBase = create<AuthModalState>()((set, get) => ({
  ...CLOSED,
  openLogin: (opts) =>
    set({
      modal: 'login',
      inviteToken: null,
      returnFocusTo: opts?.returnFocusTo ?? null,
      continueWith: opts?.continueWith ?? null,
      reason: opts?.reason ?? null,
      subject: opts?.subject ?? null,
    }),
  openRegister: (inviteToken, opts) =>
    set({
      modal: 'register',
      inviteToken: inviteToken ?? null,
      returnFocusTo: opts?.returnFocusTo ?? null,
      continueWith: opts?.continueWith ?? null,
      reason: opts?.reason ?? null,
      subject: opts?.subject ?? null,
    }),
  // Both switches PRESERVE inviteToken. Nothing reads it while modal === 'login', so carrying it is
  // inert — and clearing it here silently dropped the invite on a register -> login -> register round
  // trip inside the dialog, so the user registered unlinked to the shop that invited them.
  // close()/reset() still clear it, so a dismissed dialog never leaks an invite into a later session.
  switchToLogin: () => set({ modal: 'login' }),
  switchToRegister: () => set({ modal: 'register' }),
  close: () => set({ ...CLOSED }),
  takeContinuation: () => {
    const continuation = get().continueWith;
    if (continuation) set({ continueWith: null });
    return continuation;
  },
  reset: () => set({ ...CLOSED }),
}));

/** Not persisted — a reload never re-opens a modal. */
const useAuthModalStore = createSelectors(useAuthModalStoreBase);

export default useAuthModalStore;
