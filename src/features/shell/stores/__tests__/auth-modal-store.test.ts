import { describe, it, expect, beforeEach } from 'vitest';
import useAuthModalStore from '../auth-modal-store';

beforeEach(() => {
  useAuthModalStore.getState().reset();
});

describe('useAuthModalStore', () => {
  it('starts closed with no continuation', () => {
    const s = useAuthModalStore.getState();
    expect(s.modal).toBeNull();
    expect(s.inviteToken).toBeNull();
    expect(s.returnFocusTo).toBeNull();
    expect(s.continueWith).toBeNull();
  });

  it('openLogin() with no options opens login and clears everything else', () => {
    useAuthModalStore.getState().openRegister('tok', {
      continueWith: { kind: 'sell' },
      returnFocusTo: document.createElement('button'),
    });
    useAuthModalStore.getState().openLogin();
    const s = useAuthModalStore.getState();
    expect(s.modal).toBe('login');
    expect(s.inviteToken).toBeNull();
    expect(s.returnFocusTo).toBeNull();
    expect(s.continueWith).toBeNull();
  });

  it('openLogin(opts) records returnFocusTo and continueWith', () => {
    const opener = document.createElement('button');
    useAuthModalStore.getState().openLogin({
      returnFocusTo: opener,
      continueWith: { kind: 'href', href: '/dashboard/messages' },
    });
    const s = useAuthModalStore.getState();
    expect(s.modal).toBe('login');
    expect(s.returnFocusTo).toBe(opener);
    expect(s.continueWith).toEqual({ kind: 'href', href: '/dashboard/messages' });
  });

  it('the latest gate wins', () => {
    useAuthModalStore.getState().openLogin({ continueWith: { kind: 'href', href: '/a' } });
    useAuthModalStore.getState().openLogin({ continueWith: { kind: 'sell' } });
    expect(useAuthModalStore.getState().continueWith).toEqual({ kind: 'sell' });
  });

  it('openRegister(token, opts) opens register with the invite token', () => {
    useAuthModalStore.getState().openRegister('abc', { continueWith: { kind: 'sell' } });
    const s = useAuthModalStore.getState();
    expect(s.modal).toBe('register');
    expect(s.inviteToken).toBe('abc');
    expect(s.continueWith).toEqual({ kind: 'sell' });
  });

  it('openRegister() without a token stores null', () => {
    useAuthModalStore.getState().openRegister();
    expect(useAuthModalStore.getState().inviteToken).toBeNull();
    useAuthModalStore.getState().openRegister(undefined);
    expect(useAuthModalStore.getState().inviteToken).toBeNull();
  });

  it('switchToLogin keeps returnFocusTo + continueWith and drops the invite token', () => {
    const opener = document.createElement('button');
    useAuthModalStore
      .getState()
      .openRegister('abc', { returnFocusTo: opener, continueWith: { kind: 'sell' } });
    useAuthModalStore.getState().switchToLogin();
    const s = useAuthModalStore.getState();
    expect(s.modal).toBe('login');
    expect(s.returnFocusTo).toBe(opener);
    expect(s.continueWith).toEqual({ kind: 'sell' });
  });

  it('keeps the invite token across a register -> login -> register round trip', () => {
    // AuthModals renders both switches, so this path is one tap each way from an invite link.
    // Clearing the token on the way to login lost it for good and the registration completed
    // unlinked to the inviting shop.
    useAuthModalStore.getState().openRegister('invite-token-123');
    useAuthModalStore.getState().switchToLogin();
    expect(useAuthModalStore.getState().inviteToken).toBe('invite-token-123');
    useAuthModalStore.getState().switchToRegister();
    const s = useAuthModalStore.getState();
    expect(s.modal).toBe('register');
    expect(s.inviteToken).toBe('invite-token-123');
  });

  it('switchToRegister keeps returnFocusTo + continueWith', () => {
    const opener = document.createElement('button');
    useAuthModalStore
      .getState()
      .openLogin({ returnFocusTo: opener, continueWith: { kind: 'href', href: '/x' } });
    useAuthModalStore.getState().switchToRegister();
    const s = useAuthModalStore.getState();
    expect(s.modal).toBe('register');
    expect(s.returnFocusTo).toBe(opener);
    expect(s.continueWith).toEqual({ kind: 'href', href: '/x' });
  });

  it('close() clears the modal, invite token, focus target and continuation', () => {
    useAuthModalStore.getState().openRegister('abc', {
      returnFocusTo: document.createElement('button'),
      continueWith: { kind: 'sell' },
    });
    useAuthModalStore.getState().close();
    const s = useAuthModalStore.getState();
    expect(s.modal).toBeNull();
    expect(s.inviteToken).toBeNull();
    expect(s.returnFocusTo).toBeNull();
    expect(s.continueWith).toBeNull();
  });

  it('takeContinuation() returns the continuation exactly once', () => {
    useAuthModalStore.getState().openLogin({ continueWith: { kind: 'href', href: '/x' } });
    expect(useAuthModalStore.getState().takeContinuation()).toEqual({ kind: 'href', href: '/x' });
    expect(useAuthModalStore.getState().continueWith).toBeNull();
    expect(useAuthModalStore.getState().takeContinuation()).toBeNull();
    // the modal itself stays open until close()
    expect(useAuthModalStore.getState().modal).toBe('login');
  });
});

describe('useAuthModalStore — gate reason', () => {
  it('records reason and subject on openLogin and clears them on close', () => {
    useAuthModalStore.getState().openLogin({ reason: 'message-seller', subject: 'Osprey Tackle' });
    let s = useAuthModalStore.getState();
    expect(s.reason).toBe('message-seller');
    expect(s.subject).toBe('Osprey Tackle');
    s.close();
    s = useAuthModalStore.getState();
    expect(s.reason).toBeNull();
    expect(s.subject).toBeNull();
  });

  it('defaults to no reason', () => {
    useAuthModalStore.getState().openLogin();
    expect(useAuthModalStore.getState().reason).toBeNull();
  });

  it('keeps the reason across the login/register switch and replaces it on the next gate', () => {
    useAuthModalStore.getState().openLogin({ reason: 'follow', subject: 'A' });
    useAuthModalStore.getState().switchToRegister();
    expect(useAuthModalStore.getState().reason).toBe('follow');
    useAuthModalStore.getState().openLogin({ reason: 'checkout' });
    expect(useAuthModalStore.getState().reason).toBe('checkout');
    expect(useAuthModalStore.getState().subject).toBeNull();
  });

  it('openRegister records a reason too', () => {
    useAuthModalStore.getState().openRegister(undefined, { reason: 'save-listing' });
    expect(useAuthModalStore.getState().reason).toBe('save-listing');
  });

  it('takeContinuation returns a run continuation exactly once', () => {
    const run = () => {};
    useAuthModalStore.getState().openLogin({ continueWith: { kind: 'run', run } });
    const first = useAuthModalStore.getState().takeContinuation();
    expect(first).toEqual({ kind: 'run', run });
    expect(useAuthModalStore.getState().takeContinuation()).toBeNull();
  });
});
