import type { AuthGateReason } from '@/features/shell/types';

export interface AuthGateCopy {
  title: string;
  /** One line stating what the account is for; null when there is no reason to give. */
  description: string | null;
}

/**
 * Headline and benefit line for the sign-in dialog. Voice follows the tab-bar gates ("Sign In to
 * See Your Saved Gear"): the benefit before the ask, one vocabulary ("Sign In" / "Create an
 * Account"), and the listing title or seller name when the caller has it.
 */
export function getAuthGateCopy(
  reason: AuthGateReason | null,
  subject: string | null,
): AuthGateCopy {
  switch (reason) {
    case 'save-listing':
      return {
        title: subject ? `Sign In to Save ${subject}` : 'Sign In to Save This Listing',
        description: "Never miss a deal. We'll tell you if the price drops.",
      };
    case 'make-offer':
      return {
        title: subject ? `Sign In to Make an Offer on ${subject}` : 'Sign In to Make an Offer',
        description: 'Name your price. The seller replies in Messages.',
      };
    case 'message-seller':
      return {
        title: subject ? `Sign In to Message ${subject}` : 'Sign In to Message the Seller',
        description: 'Ask about condition or shipping before you buy.',
      };
    case 'follow':
      return {
        title: subject ? `Sign In to Follow ${subject}` : 'Sign In to Follow',
        description: 'Keep up with their new gear as it is listed.',
      };
    case 'checkout':
      return {
        title: 'Sign In to Check Out',
        description:
          'Your cart stays right where it is. An account lets you pay and track your order.',
      };
    default:
      return { title: 'Sign In', description: null };
  }
}

export function getRegisterTitle(step: 'form' | 'code' = 'form'): string {
  return step === 'code' ? 'Check Your Email' : 'Create an Account';
}
