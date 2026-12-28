'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDeleteShop } from '@/features/shops/hooks/use-shops';
import useContextStore from '@/features/context/stores/context-store';
import { useToast } from '@/components/indicators/toast/context';
import Modal from '@/components/layout/modal';
import Button from '@/components/controls/button';
import Input from '@/components/controls/input';
import SettingsSection from '@/components/layout/settings-section';
import DialogBody from '@/features/shops/components/dialog-body';
import type { Shop } from '@/features/shops/types/shop';

interface ShopDeletionSectionProps {
  shop: Shop;
}

export default function ShopDeletionSection({ shop }: ShopDeletionSectionProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const deleteShopMutation = useDeleteShop();

  const [isModalOpen, setModalOpen] = useState(false);
  const [confirmName, setConfirmName] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await deleteShopMutation.mutateAsync(shop.id);
      useContextStore.getState().switchToMember();
      showToast({
        type: 'success',
        message: 'Shop Deleted',
        description: `${shop.shop_name} has been deleted.`,
      });
      router.push('/dashboard');
    } catch {
      setIsDeleting(false);
      setModalOpen(false);
      showToast({
        type: 'error',
        message: 'Couldn’t delete shop',
        description: 'Check your connection and try again.',
      });
    }
  };

  const closeModal = () => {
    if (isDeleting) return;
    setModalOpen(false);
    setConfirmName('');
  };

  return (
    <>
      <SettingsSection
        tone="danger"
        title="Delete Shop"
        description="Permanently deletes this shop and all its listings. This can’t be undone."
        action={
          <Button variant="danger" outline onClick={() => setModalOpen(true)}>
            Delete Shop
          </Button>
        }
      />

      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={`Delete ${shop.shop_name}?`}
        role="alertdialog"
        dismissOnScrim={false}
      >
        <DialogBody
          actions={
            <>
              <Button variant="light" outline onClick={closeModal} disabled={isDeleting}>
                Keep This Shop
              </Button>
              <Button
                variant="danger"
                onClick={handleDelete}
                loading={isDeleting}
                disabled={confirmName !== shop.shop_name}
              >
                Delete This Shop
              </Button>
            </>
          }
        >
          <p>
            The shop, its page and every listing in it are deleted for good. This can’t be undone.
          </p>
          <Input
            name="delete-shop-confirm"
            label={`Type “${shop.shop_name}” to Confirm`}
            value={confirmName}
            onChange={(e) => setConfirmName(e.target.value)}
            autoComplete="off"
            disabled={isDeleting}
          />
        </DialogBody>
      </Modal>
    </>
  );
}
