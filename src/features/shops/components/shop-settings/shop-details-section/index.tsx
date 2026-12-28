'use client';

import { refusalMessage } from '@/libs/fetch-error';
import { useEffect, useState } from 'react';
import { HiCheckCircle, HiXCircle } from 'react-icons/hi';
import AvatarUpload from '@/components/controls/avatar-upload';
import InlineEdit from '@/components/controls/inline-edit';
import HeroBannerUpload from '@/features/shops/components/hero-banner-upload';
import Modal from '@/components/layout/modal';
import SettingsSection from '@/components/layout/settings-section';
import DialogBody from '@/features/shops/components/dialog-body';
import Button from '@/components/controls/button';
import {
  useUpdateShop,
  useUpdateShopSlug,
  useShopSlugCheck,
} from '@/features/shops/hooks/use-shops';
import { uploadShopAvatar } from '@/features/shops/services/shop';
import type { Shop } from '@/features/shops/types/shop';
import { useToast } from '@/components/indicators/toast/context';
import styles from './shop-details-section.module.scss';

interface ShopDetailsSectionProps {
  shop: Shop;
  readOnly?: boolean;
}

export default function ShopDetailsSection({ shop, readOnly = false }: ShopDetailsSectionProps) {
  const { showToast } = useToast();
  const updateShop = useUpdateShop();
  const updateShopSlug = useUpdateShopSlug();

  const [draftSlug, setDraftSlug] = useState('');
  const [debouncedSlug, setDebouncedSlug] = useState('');
  const [isSlugModalOpen, setIsSlugModalOpen] = useState(false);
  const [pendingSlug, setPendingSlug] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSlug(draftSlug);
    }, 400);
    return () => clearTimeout(timer);
  }, [draftSlug]);

  const isCurrentSlug = debouncedSlug.toLowerCase() === (shop.slug ?? '').toLowerCase();

  const { data: isAvailable, isLoading: isChecking } = useShopSlugCheck(
    isCurrentSlug || debouncedSlug.length < 2 ? '' : debouncedSlug,
  );

  const availabilityKnown = debouncedSlug.length >= 2 && !isChecking && !isCurrentSlug;
  const slugAvailable = isCurrentSlug || (availabilityKnown && isAvailable === true);
  const slugTaken = !isCurrentSlug && availabilityKnown && isAvailable === false;

  const showAvailabilityIcon = draftSlug.length >= 2 && debouncedSlug.length >= 2;

  const handleSlugChange = (val: string) => {
    setDraftSlug(val);
  };

  const handleShopNameSave = async (newName: string) => {
    await updateShop.mutateAsync({ id: shop.id, data: { shop_name: newName } });
    showToast({
      message: 'Saved',
      description: 'Your shop name has been updated.',
      type: 'success',
      duration: 2000,
    });
  };

  const handleSlugSave = async (newSlug: string) => {
    if (slugTaken) return;
    setPendingSlug(newSlug);
    setIsSlugModalOpen(true);
  };

  const handleSlugModalCancel = () => {
    setIsSlugModalOpen(false);
    setPendingSlug('');
  };

  const handleSlugConfirm = async () => {
    try {
      await updateShopSlug.mutateAsync({ shopId: shop.id, slug: pendingSlug });
      setIsSlugModalOpen(false);
      setPendingSlug('');
      setDraftSlug('');
      setDebouncedSlug('');
      showToast({
        message: 'Saved',
        description: 'Your shop handle has been updated.',
        type: 'success',
        duration: 2000,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      const is409 = message.includes('taken') || message.includes('409');
      showToast({
        message: 'Couldn’t save the change',
        description: is409
          ? 'That handle was just taken by someone else'
          : (refusalMessage(err) ?? 'Couldn’t update handle'),
        type: 'error',
        duration: 4000,
      });
    }
  };

  const handleDescriptionSave = async (newDesc: string) => {
    await updateShop.mutateAsync({ id: shop.id, data: { description: newDesc || null } });
    showToast({
      message: 'Saved',
      description: 'Your shop description has been updated.',
      type: 'success',
      duration: 2000,
    });
  };

  const showUploadError = (what: 'photo' | 'banner', error: unknown) =>
    showToast({
      message: `Couldn’t save your shop ${what}`,
      description:
        error instanceof Error && error.message ? error.message : 'The upload failed. Try again.',
      type: 'error',
      duration: 5000,
    });

  const handleAvatarUpload = async (url: string) => {
    await updateShop.mutateAsync({ id: shop.id, data: { avatar_url: url } });
    showToast({
      message: 'Saved',
      description: 'Your shop photo has been updated.',
      type: 'success',
      duration: 2000,
    });
  };

  const handleHeroBannerUpload = async (url: string) => {
    await updateShop.mutateAsync({ id: shop.id, data: { hero_banner_url: url } });
    showToast({
      message: 'Saved',
      description: 'Your shop banner has been updated.',
      type: 'success',
      duration: 2000,
    });
  };

  return (
    <>
      <SettingsSection
        title="Photo and Banner"
        description={
          readOnly
            ? 'You can see these settings. Only the owner can change them.'
            : 'Your shop’s photo, and the wide photo across the top of its page.'
        }
      >
        <div className={styles.media}>
          <div className={styles.photo}>
            <span className={styles.fieldLabel}>Shop Photo</span>
            <AvatarUpload
              name={shop.shop_name ?? ''}
              avatarUrl={shop.avatar_url ?? null}
              onUpload={handleAvatarUpload}
              upload={(image) => uploadShopAvatar(shop.id, image)}
              onError={(error) => showUploadError('photo', error)}
              readOnly={readOnly}
              disabled={updateShop.isPending}
            />
          </div>

          <div className={styles.banner}>
            <span className={styles.fieldLabel}>Shop Banner</span>
            <HeroBannerUpload
              shopId={shop.id}
              heroBannerUrl={shop.hero_banner_url ?? null}
              onUpload={handleHeroBannerUpload}
              onError={(error) => showUploadError('banner', error)}
              readOnly={readOnly}
              disabled={updateShop.isPending}
            />
            {!readOnly && (
              <p className={styles.hint}>
                A wide photo works best. You crop it to fit before it is saved.
              </p>
            )}
          </div>
        </div>
      </SettingsSection>

      <SettingsSection
        title="Shop Details"
        description="Its name, the handle in its web address, and what you tell buyers about it."
      >
        <div className={styles.field}>
          <span className={styles.fieldLabel}>Shop Name</span>
          <InlineEdit
            value={shop.shop_name ?? ''}
            onSave={handleShopNameSave}
            placeholder="Add a shop name"
            ariaLabel="shop name"
            readOnly={readOnly}
          />
        </div>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>Handle</span>
          <InlineEdit
            value={shop.slug ?? ''}
            onSave={handleSlugSave}
            onChange={handleSlugChange}
            placeholder="Add a handle"
            validating={isChecking || slugTaken}
            ariaLabel="shop handle"
            readOnly={readOnly}
          />
          {showAvailabilityIcon && slugAvailable && !isChecking && (
            <p className={`${styles.status} ${styles.statusOk}`}>
              <HiCheckCircle aria-hidden="true" />
              Handle is available
            </p>
          )}
          {slugTaken && (
            <p className={`${styles.status} ${styles.statusError}`} role="alert">
              <HiXCircle aria-hidden="true" />
              That handle is already taken
            </p>
          )}
          {draftSlug.length > 0 && (
            <p className={styles.hint} aria-live="polite">
              Your shop’s address will be /shop/{draftSlug}
            </p>
          )}
        </div>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>Description</span>
          <InlineEdit
            value={shop.description ?? ''}
            onSave={handleDescriptionSave}
            maxLength={500}
            multiline
            placeholder="Tell buyers about your shop"
            ariaLabel="shop description"
            readOnly={readOnly}
          />
        </div>
      </SettingsSection>

      <Modal
        isOpen={isSlugModalOpen}
        onClose={handleSlugModalCancel}
        title="Change your handle?"
        role="alertdialog"
        dismissOnScrim={false}
      >
        <DialogBody
          actions={
            <>
              <Button
                variant="light"
                outline
                onClick={handleSlugModalCancel}
                disabled={updateShopSlug.isPending}
              >
                Keep Current Handle
              </Button>
              <Button
                variant="primary"
                onClick={handleSlugConfirm}
                loading={updateShopSlug.isPending}
              >
                Change Handle
              </Button>
            </>
          }
        >
          <p>
            Your shop moves to <strong>/shop/{pendingSlug}</strong>. Links to the old address,
            anywhere you have shared them, stop working.
          </p>
        </DialogBody>
      </Modal>
    </>
  );
}
