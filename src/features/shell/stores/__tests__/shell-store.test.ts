import { describe, it, expect, beforeEach, vi } from 'vitest';
import useShellStore, { selectAnyShellOverlayOpen } from '../shell-store';
import useAuthModalStore from '../auth-modal-store';

function stubMatchMedia(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  useShellStore.getState().reset();
  useAuthModalStore.getState().reset();
  stubMatchMedia(false);
});

describe('useShellStore', () => {
  it('carries the search page query for the TopBar field, and reset clears it', () => {
    expect(useShellStore.getState().searchQuery).toBe('');
    useShellStore.getState().setSearchQuery('lamson');
    expect(useShellStore.getState().searchQuery).toBe('lamson');
    useShellStore.getState().reset();
    expect(useShellStore.getState().searchQuery).toBe('');
  });

  it('starts with every overlay closed', () => {
    const s = useShellStore.getState();
    expect(s.searchOverlayOpen).toBe(false);
    expect(s.accountMenuOpen).toBe(false);
    expect(s.contextSheetOpen).toBe(false);
    expect(s.sellerOnboardingOpen).toBe(false);
    expect(s.gate).toBeNull();
    expect(s.pendingSell).toBe(false);
    expect(s.keyboardOpen).toBe(false);
    expect(s.signingOut).toBe(false);
    expect(selectAnyShellOverlayOpen(s)).toBe(false);
  });

  it('open/close pairs toggle their flag', () => {
    const s = useShellStore.getState();
    s.openSearch();
    expect(useShellStore.getState().searchOverlayOpen).toBe(true);
    s.closeSearch();
    expect(useShellStore.getState().searchOverlayOpen).toBe(false);
    s.openContextSheet();
    expect(useShellStore.getState().contextSheetOpen).toBe(true);
    s.closeContextSheet();
    expect(useShellStore.getState().contextSheetOpen).toBe(false);
    s.openSellerOnboarding();
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(true);
    s.closeSellerOnboarding();
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(false);
    s.openAccountMenu();
    expect(useShellStore.getState().accountMenuOpen).toBe(true);
    s.toggleAccountMenu();
    expect(useShellStore.getState().accountMenuOpen).toBe(false);
    s.toggleAccountMenu();
    expect(useShellStore.getState().accountMenuOpen).toBe(true);
    s.closeAccountMenu();
    expect(useShellStore.getState().accountMenuOpen).toBe(false);
  });

  it('openGate below lg records reason, opener and continuation', () => {
    const opener = document.createElement('button');
    useShellStore
      .getState()
      .openGate('inbox-guest', opener, { kind: 'href', href: '/dashboard/messages' });
    expect(useShellStore.getState().gate).toEqual({
      reason: 'inbox-guest',
      returnFocusTo: opener,
      continueWith: { kind: 'href', href: '/dashboard/messages' },
    });
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('openGate defaults opener and continuation to null', () => {
    useShellStore.getState().openGate('sell-no-permission');
    expect(useShellStore.getState().gate).toEqual({
      reason: 'sell-no-permission',
      returnFocusTo: null,
      continueWith: null,
    });
  });

  it('openGate at lg short-circuits guest reasons to the login modal', () => {
    stubMatchMedia(true);
    const opener = document.createElement('button');
    useShellStore.getState().openGate('saved-guest', opener, { kind: 'sell' });
    expect(useShellStore.getState().gate).toBeNull();
    const auth = useAuthModalStore.getState();
    expect(auth.modal).toBe('login');
    expect(auth.returnFocusTo).toBe(opener);
    expect(auth.continueWith).toEqual({ kind: 'sell' });
  });

  it('openGate at lg still opens the sheet for permission reasons', () => {
    stubMatchMedia(true);
    useShellStore.getState().openGate('inbox-no-permission');
    expect(useShellStore.getState().gate?.reason).toBe('inbox-no-permission');
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('closeGate clears the gate', () => {
    useShellStore.getState().openGate('inbox-guest');
    useShellStore.getState().closeGate();
    expect(useShellStore.getState().gate).toBeNull();
  });

  it('selectAnyShellOverlayOpen is true for each overlay', () => {
    const cases: Array<() => void> = [
      () => useShellStore.getState().openSearch(),
      () => useShellStore.getState().openContextSheet(),
      () => useShellStore.getState().openAccountMenu(),
      () => useShellStore.getState().openSellerOnboarding(),
      () => useShellStore.getState().openGate('inbox-guest'),
    ];
    for (const open of cases) {
      useShellStore.getState().reset();
      open();
      expect(selectAnyShellOverlayOpen(useShellStore.getState())).toBe(true);
    }
  });

  it('reset() clears shell state without touching the auth-modal store', () => {
    useAuthModalStore.getState().openLogin();
    useShellStore.getState().openSearch();
    useShellStore.getState().openGate('inbox-guest');
    useShellStore.getState().setPendingSell(true);
    useShellStore.getState().setKeyboardOpen(true);
    useShellStore.getState().setSigningOut(true);
    // Asserted before reset() so the clears below cannot pass vacuously against
    // setters that never wrote anything in the first place.
    expect(useShellStore.getState().pendingSell).toBe(true);
    expect(useShellStore.getState().keyboardOpen).toBe(true);
    expect(useShellStore.getState().signingOut).toBe(true);

    useShellStore.getState().reset();
    const s = useShellStore.getState();
    expect(s.searchOverlayOpen).toBe(false);
    expect(s.gate).toBeNull();
    expect(s.pendingSell).toBe(false);
    expect(s.keyboardOpen).toBe(false);
    expect(s.signingOut).toBe(false);
    expect(useAuthModalStore.getState().modal).toBe('login');
  });
});
