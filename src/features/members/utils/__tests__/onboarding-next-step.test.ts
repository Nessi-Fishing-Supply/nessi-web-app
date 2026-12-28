import { describe, it, expect } from 'vitest';
import { onboardingNextStep } from '@/features/members/utils/onboarding-next-step';

describe('onboardingNextStep', () => {
  it('sends a new seller to list their first item', () => {
    expect(onboardingNextStep('seller', 'free')).toEqual({
      href: '/dashboard/listings/new',
      description: 'Your profile is ready. List your first piece of gear.',
    });
  });

  it('sends a shop seller to set up the shop', () => {
    expect(onboardingNextStep('seller', 'shop').href).toBe('/dashboard/shop/create');
  });

  it('sends a buyer to browse', () => {
    expect(onboardingNextStep('buyer', null)).toEqual({
      href: '/search',
      description: 'Your profile is ready. Here is what anglers are selling.',
    });
  });

  it('never uses an exclamation mark', () => {
    for (const [i, s] of [
      ['seller', 'free'],
      ['seller', 'shop'],
      ['buyer', null],
      [null, null],
    ] as const) {
      expect(onboardingNextStep(i, s).description).not.toContain('!');
    }
  });
});
