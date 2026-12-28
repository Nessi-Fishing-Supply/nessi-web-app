'use client';

import { useAuth } from '@/features/auth/context';
import useContextStore from '@/features/context/stores/context-store';
import { useShop } from '@/features/shops/hooks/use-shops';
import { useShopPermissions } from '@/features/shops/hooks/use-shop-permissions';
import ShopDetailsSection from '@/features/shops/components/shop-settings/shop-details-section';
import ShopDeletionSection from '@/features/shops/components/shop-settings/shop-deletion-section';
import Link from 'next/link';
import { HiExternalLink } from 'react-icons/hi';
import styles from './shop-settings.module.scss';
import ErrorState from '@/components/indicators/error-state';
import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';

export default function ShopSettings() {
  const { isLoading: authLoading } = useAuth();
  const activeContext = useContextStore.use.activeContext();

  const isShopContext = activeContext.type === 'shop';
  const shopId = isShopContext ? activeContext.shopId : '';

  const { data: shop, isLoading: shopLoading, isError, refetch } = useShop(shopId, isShopContext);
  const { permissions, isLoading: permissionsLoading } = useShopPermissions(shopId);

  if (authLoading || shopLoading || permissionsLoading) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Shop Settings</h1>
        <SkeletonGroup label="Loading your shop settings" className={styles.sections}>
          <Skeleton height="spacing-1200" radius="lg" />
          <Skeleton height="dimension-sm" radius="lg" />
          <Skeleton height="thumb-2xl" radius="lg" />
        </SkeletonGroup>
      </div>
    );
  }

  if (isError) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Shop Settings</h1>
        <ErrorState
          variant="banner"
          message="Couldn’t load your shop"
          action={{ label: 'Try Again', onClick: () => refetch() }}
        />
      </div>
    );
  }

  const hasFullSettings = permissions.shop_settings === 'full';

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Shop Settings</h1>
        <p className={styles.subtitle}>
          The name, photos and description buyers see on your shop page.
        </p>
        {shop?.slug && (
          <Link href={`/shop/${shop.slug}`} className={styles.viewShop}>
            View Public Shop Page <HiExternalLink aria-hidden="true" />
          </Link>
        )}
      </header>

      {/* One stack, one gap: every section is the shared settings card. */}
      {shop && (
        <div className={styles.sections}>
          <ShopDetailsSection shop={shop} readOnly={!hasFullSettings} />
          {/* Deletion needs full Shop settings, the same level DELETE /api/shops/[id] checks. */}
          {hasFullSettings && <ShopDeletionSection shop={shop} />}
        </div>
      )}
    </div>
  );
}
