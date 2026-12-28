'use client';

import { useCallback } from 'react';
import { HiOutlineShare } from 'react-icons/hi';
import Button from '@/components/controls/button';
import { useToast } from '@/components/indicators/toast/context';

interface ShareShopButtonProps {
  shopName: string;
  /** The shop's handle; the link shared is always the plain shop URL, never a filtered view. */
  slug: string;
}

/**
 * Share a shop: the device's share sheet where there is one (a phone), otherwise the link is
 * copied and a toast says so. The same two paths as the listing page's share button.
 */
export default function ShareShopButton({ shopName, slug }: ShareShopButtonProps) {
  const { showToast } = useToast();

  const handleShare = useCallback(async () => {
    const url = `${window.location.origin}/shop/${slug}`;

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: `${shopName} on Nessi`, url });
      } catch (error) {
        // Closing the share sheet is not a failure.
        if (error instanceof Error && error.name === 'AbortError') return;
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      showToast({
        type: 'success',
        message: 'Link Copied',
        description: 'The link to this shop is on your clipboard.',
      });
    } catch {
      showToast({
        type: 'error',
        message: 'Couldn’t copy the link',
        description: 'Copy the address from your browser’s address bar.',
      });
    }
  }, [shopName, slug, showToast]);

  return (
    <Button
      variant="ghost"
      size="sm"
      icon={<HiOutlineShare aria-hidden="true" />}
      iconPosition="left"
      onClick={handleShare}
      ariaLabel={`Share ${shopName}`}
    >
      Share
    </Button>
  );
}
