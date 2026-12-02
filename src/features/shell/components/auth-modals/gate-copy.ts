import type { AuthGateReason } from '@/features/shell/types';

export interface AuthGateCopy {
  title: string;
  /** One line stating what the account is for; null when there is no reason to give. */
  description: string | null;
}

/**
 * Headline and benefit line for the sign-in dialog. Voice follows the tab-bar gates ("Sign in to
 * see your saved gear"): the benefit before the ask, one vocabulary ("Sign in" / "Create an
 * account"), and the listing title or seller name when the caller has it.
 */
export function getAuthGateCopy(
  reason: AuthGateReason | null,
  subject: string | null,
): AuthGateCopy {
  switch (reason) {
    case 'save-listing':
      return {
        title: subject ? `Sign in to save ${subject}` : 'Sign in to save this listing',
        description: "Never miss a deal. We'll tell you if the price drops.",
      };
    case 'make-offer':
      return {
        title: subject ? `Sign in to make an offer on ${subject}` : 'Sign in to make an offer',
        description: 'Name your price. The seller replies in your inbox.',
      };
    case 'message-seller':
      return {
        title: subject ? `Sign in to message ${subject}` : 'Sign in to message the seller',
        description: 'Ask about condition or shipping before you buy.',
      };
    case 'follow':
      return {
        title: subject ? `Sign in to follow ${subject}` : 'Sign in to follow',
        description: 'Keep up with their new gear as it is listed.',
      };
    case 'checkout':
      return {
        title: 'Sign in to check out',
        description: 'Your cart stays right where it is. Sign in to pay and track your order.',
      };
    default:
      return { title: 'Sign in', description: null };
  }
}

export function getRegisterTitle(step: 'form' | 'code' = 'form'): string {
  return step === 'code' ? 'Check your email' : 'Create an account';
}
