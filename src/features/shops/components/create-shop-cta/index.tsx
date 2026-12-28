'use client';

import AppLink from '@/components/controls/app-link';
import { ShopDoodle } from '@/components/media/doodle/shop';
import styles from './create-shop-cta.module.scss';

export default function CreateShopCta() {
  return (
    <div className={styles.ctaCard}>
      <span className={styles.ctaIcon} aria-hidden="true">
        <ShopDoodle />
      </span>
      <h2 className={styles.ctaTitle}>Open Your Own Shop</h2>
      <p className={styles.ctaDescription}>
        A free shop page with its own name and banner, and room for a team of up to five to list and
        sell together.
      </p>
      <span className={styles.ctaLink}>
        <AppLink href="/dashboard/shop/create" variant="secondary">
          Create a Shop
        </AppLink>
      </span>
    </div>
  );
}
