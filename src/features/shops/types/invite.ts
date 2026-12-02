import type { Database } from '@/types/database';

export type ShopInvite = Database['public']['Tables']['shop_invites']['Row'];

export type ShopInviteWithInviter = ShopInvite & {
  members: { first_name: string | null; last_name: string | null } | null;
};

export interface InvitePageData {
  token: string;
  shopName: string;
  shopAvatarUrl: string | null;
  inviterName: string;
  roleName: string;
  expiresAt: string;
  status: 'pending' | 'expired' | 'accepted' | 'revoked';
}

/** What creating or resending an invite reports back: the row, and whether the email really went. */
export type InviteDelivery = ShopInvite & {
  emailSent: boolean;
  /** An existing member was also told in the app (create only). */
  notified?: boolean;
  /** The accept link, for the owner to pass on when the email did not go. */
  inviteUrl: string;
};
