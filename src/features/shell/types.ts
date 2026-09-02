export type TabId = 'home' | 'browse' | 'inbox' | 'saved';

export type NavGateReason =
  | 'inbox-guest'
  | 'saved-guest'
  | 'sell-guest'
  | 'inbox-no-permission'
  | 'sell-no-permission';

export type GuestGateReason = Extract<NavGateReason, 'inbox-guest' | 'saved-guest' | 'sell-guest'>;

/** Where the user was going when a gate or auth modal interrupted them. */
export type Continuation = { kind: 'href'; href: string } | { kind: 'sell' };

export interface GateState {
  reason: NavGateReason;
  returnFocusTo: HTMLElement | null;
  continueWith: Continuation | null;
}

export type TopBarVariant = 'brand' | 'detail' | 'minimal' | 'none';
export type TopBarDesktopVariant = 'brand' | 'minimal' | 'none';
