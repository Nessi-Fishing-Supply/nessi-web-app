import type { OnboardingIntent, OnboardingSellerType } from '@/features/members/types/onboarding';

/**
 * Where onboarding hands off, and the line the welcome toast says about it. Finishing used to
 * land everyone on Home with nothing to do next (audit SB-P10).
 */
export function onboardingNextStep(
  intent: OnboardingIntent | null,
  sellerType: OnboardingSellerType | null,
): { href: string; description: string } {
  if (intent === 'seller' && sellerType === 'shop') {
    return {
      href: '/dashboard/shop/create',
      description: 'Your profile is ready. Next, set up your shop.',
    };
  }
  if (intent === 'seller') {
    return {
      href: '/dashboard/listings/new',
      description: 'Your profile is ready. List your first piece of gear.',
    };
  }
  return {
    href: '/search',
    description: 'Your profile is ready. Here is what anglers are selling.',
  };
}
