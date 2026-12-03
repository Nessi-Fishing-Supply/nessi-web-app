import { del, get, post } from '@/libs/fetch';
import type { OwnershipTransfer, OwnershipTransferWithDetails } from '@/features/shops/types/shop';

export async function initiateOwnershipTransfer(
  shopId: string,
  newOwnerId: string,
): Promise<{
  success: true;
  expiresAt: string;
  emailSent: boolean;
  notified: boolean;
  transferUrl: string;
}> {
  return post(`/api/shops/${shopId}/ownership`, { newOwnerId });
}

/** The shop's pending transfer request, or null (the API answers 200 null; SS-P12). */
export async function getOwnershipTransfer(shopId: string): Promise<OwnershipTransfer | null> {
  return get<OwnershipTransfer | null>(`/api/shops/${shopId}/ownership-transfer`);
}

export async function cancelOwnershipTransfer(shopId: string): Promise<{ success: true }> {
  return del(`/api/shops/${shopId}/ownership-transfer`);
}

export async function getOwnershipTransferByToken(
  token: string,
): Promise<OwnershipTransferWithDetails> {
  const res = await fetch(`/api/shops/ownership-transfer/${token}`);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw Object.assign(new Error(data.error || 'Failed to fetch transfer details'), {
      code: data.code,
      status: res.status,
    });
  }
  return res.json();
}

export async function declineOwnershipTransfer(token: string): Promise<{ success: true }> {
  const res = await fetch(`/api/shops/ownership-transfer/${token}/decline`, { method: 'POST' });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "We couldn't decline this request. Please try again.");
  }
  return res.json();
}

export async function acceptOwnershipTransfer(
  token: string,
): Promise<{ success: true; shopId: string; shopName: string }> {
  const res = await fetch(`/api/shops/ownership-transfer/${token}/accept`, { method: 'POST' });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw Object.assign(new Error(data.error || 'Failed to accept ownership transfer'), {
      code: data.code,
      status: res.status,
    });
  }
  return res.json();
}
