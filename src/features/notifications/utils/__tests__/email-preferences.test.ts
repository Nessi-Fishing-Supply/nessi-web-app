import { describe, expect, it } from 'vitest';
import { emailAllowed } from '../email-preferences';

describe('emailAllowed', () => {
  it('defaults every category to on when nothing is saved', () => {
    expect(emailAllowed(null, 'order_updates')).toBe(true);
    expect(emailAllowed({}, 'community_messages')).toBe(true);
  });

  it('honors each switch on its own', () => {
    const prefs = {
      email: {
        order_updates: false,
        listing_activity: true,
        community_messages: true,
        marketing: false,
      },
    };
    expect(emailAllowed(prefs, 'order_updates')).toBe(false);
    expect(emailAllowed(prefs, 'listing_activity')).toBe(true);
    expect(emailAllowed(prefs, 'community_messages')).toBe(true);
  });

  it('ignores malformed values', () => {
    expect(emailAllowed({ email: { order_updates: 'no' } }, 'order_updates')).toBe(true);
    expect(emailAllowed([] as unknown as null, 'order_updates')).toBe(true);
  });
});
