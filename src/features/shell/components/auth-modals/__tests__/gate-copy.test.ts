import { describe, it, expect } from 'vitest';
import { getAuthGateCopy, getRegisterTitle } from '../gate-copy';

describe('getAuthGateCopy', () => {
  it('has a plain sign-in headline with no reason', () => {
    expect(getAuthGateCopy(null, null)).toEqual({ title: 'Sign in', description: null });
  });

  it('states the benefit before the ask for every reason', () => {
    expect(getAuthGateCopy('save-listing', null).title).toBe('Sign in to save this listing');
    expect(getAuthGateCopy('make-offer', null).title).toBe('Sign in to make an offer');
    expect(getAuthGateCopy('message-seller', null).title).toBe('Sign in to message the seller');
    expect(getAuthGateCopy('follow', null).title).toBe('Sign in to follow');
    expect(getAuthGateCopy('checkout', null).title).toBe('Sign in to check out');
  });

  it('names the seller or shop when a subject is passed', () => {
    expect(getAuthGateCopy('message-seller', 'Osprey Tackle').title).toBe(
      'Sign in to message Osprey Tackle',
    );
    expect(getAuthGateCopy('follow', 'Reel Deals').title).toBe('Sign in to follow Reel Deals');
    expect(getAuthGateCopy('make-offer', 'Shimano Stella').title).toBe(
      'Sign in to make an offer on Shimano Stella',
    );
    expect(getAuthGateCopy('save-listing', 'Shimano Stella').title).toBe(
      'Sign in to save Shimano Stella',
    );
  });

  it('gives every reason a one-line description', () => {
    for (const r of [
      'save-listing',
      'make-offer',
      'message-seller',
      'follow',
      'checkout',
    ] as const) {
      expect(getAuthGateCopy(r, null).description).toBeTruthy();
    }
  });

  it('never uses the old Log In vocabulary', () => {
    for (const r of [
      null,
      'save-listing',
      'make-offer',
      'message-seller',
      'follow',
      'checkout',
    ] as const) {
      const { title, description } = getAuthGateCopy(r, 'X');
      expect(`${title} ${description ?? ''}`).not.toMatch(/log in|register|submit/i);
    }
  });
});

describe('getRegisterTitle', () => {
  it('is "Create an account" on the form', () => {
    expect(getRegisterTitle()).toBe('Create an account');
    expect(getRegisterTitle('form')).toBe('Create an account');
  });

  it('is "Check your email" once the code has been sent', () => {
    expect(getRegisterTitle('code')).toBe('Check your email');
  });
});
