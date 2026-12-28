'use client';

import { useRouter } from 'next/navigation';
import { HiOutlinePencil } from 'react-icons/hi';
import Button from '@/components/controls/button';
import { useContextSwitch } from '@/features/shell/hooks/use-context-switch';

interface EditShopButtonProps {
  shopId: string;
  shopName: string;
}

/**
 * "Edit Shop" on the owner's own public shop page (audit SS-P10). Shop settings open in the
 * shop's context, so it switches to the shop first and then goes there.
 */
export default function EditShopButton({ shopId, shopName }: EditShopButtonProps) {
  const router = useRouter();
  const { switchToShop } = useContextSwitch();

  return (
    <Button
      variant="ghost"
      size="sm"
      icon={<HiOutlinePencil aria-hidden="true" />}
      iconPosition="left"
      onClick={() => {
        switchToShop(shopId, shopName);
        router.push('/dashboard/shop/settings');
      }}
    >
      Edit Shop
    </Button>
  );
}
