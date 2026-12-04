'use client';

import { useAuth } from '@/features/auth/context';
import ShopCreationForm from '@/features/shops/components/shop-creation-form';
import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';
import styles from './create-shop.module.scss';

export default function CreateShop() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Create your shop</h1>
        <SkeletonGroup label="Loading">
          <Skeleton height="dimension-lg" radius="lg" />
        </SkeletonGroup>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Create your shop</h1>
      <p className={styles.subtitle}>
        A shop is a storefront for selling as a business or a team, next to your personal profile.
      </p>

      {/* What a shop is, before the form asks for anything (audit SS-S24). */}
      <section className={styles.explainer} aria-labelledby="shop-what-you-get">
        <h2 id="shop-what-you-get" className={styles.explainerTitle}>
          What you get
        </h2>
        <ul className={styles.points}>
          <li>
            <strong>Its own page.</strong> A name, handle, photo and banner at /shop/your-handle,
            separate from your profile.
          </li>
          <li>
            <strong>It&apos;s free.</strong> Opening a shop costs nothing. Shop sales pay the same
            fee as selling on your profile.
          </li>
          <li>
            <strong>A team.</strong> Up to five people in all, each as Owner, Manager or
            Contributor.
          </li>
          <li>
            <strong>Your listings stay put.</strong> What you list today stays on your profile.
            Listings you create while acting as the shop belong to the shop.
          </li>
        </ul>
      </section>

      <ShopCreationForm ownerId={user.id} />
    </div>
  );
}
