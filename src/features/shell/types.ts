export type TabId = 'home' | 'browse' | 'inbox' | 'saved';

export type NavGateReason =
  | 'inbox-guest'
  | 'saved-guest'
  | 'sell-guest'
  | 'inbox-no-permission'
  | 'sell-no-permission';

export type GuestGateReason = Extract<NavGateReason, 'inbox-guest' | 'saved-guest' | 'sell-guest'>;

/**
 * Why a guest is being asked to sign in, for the in-page actions that need an account. Drives the
 * headline and the one-line benefit in the sign-in dialog (`auth-modals/gate-copy.ts`). No reason
 * means a plain account sign-in.
 */
export type AuthGateReason =
  | 'save-listing'
  | 'make-offer'
  | 'message-seller'
  | 'follow'
  | 'checkout';

/**
 * Where the user was going when a gate or auth modal interrupted them. `run` is the in-page
 * action they were attempting (save, offer, message, follow); it is called once, after sign-in,
 * with the new session's user id so it never reads a stale closure.
 */
export type Continuation =
  | { kind: 'href'; href: string }
  | { kind: 'sell' }
  | { kind: 'run'; run: (userId: string) => void };

export interface GateState {
  reason: NavGateReason;
  returnFocusTo: HTMLElement | null;
  continueWith: Continuation | null;
}

export type TopBarVariant = 'brand' | 'detail' | 'minimal' | 'none';
export type TopBarDesktopVariant = 'brand' | 'minimal' | 'none';
