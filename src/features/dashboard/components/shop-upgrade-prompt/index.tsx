'use client';

import { HiCheck } from 'react-icons/hi';
import styles from './shop-upgrade-prompt.module.scss';
import Button from '@/components/controls/button';
import { countLabel } from '@/features/shared/utils/format';

interface ShopUpgradePromptProps {
  listingCount: number;
  totalSales: number;
  onUpgrade: () => void;
  onDismiss: () => void;
  className?: string;
}

// Only what a shop gets today (audit SS-S19). Nothing here is sold: a shop is free.
const benefits = [
  'A shop page with its own name, handle, photo and banner',
  'Up to five people on your team, each with a role',
  'One shared inbox for buyer messages and offers',
  'Shop sales kept apart from your personal ones',
];

export default function ShopUpgradePrompt({
  listingCount,
  totalSales,
  onUpgrade,
  onDismiss,
  className,
}: ShopUpgradePromptProps) {
  return (
    <div className={`${styles.prompt}${className ? ` ${className}` : ''}`}>
      <span className={styles.pill}>Free to open</span>
      <h2 className={styles.headline}>Open your shop</h2>
      <p className={styles.subtext}>
        You have {countLabel(listingCount, 'listing')} and {countLabel(totalSales, 'sale')}. A shop
        is free and your current listings stay on your profile.
      </p>
      <ul className={styles.benefits} aria-label="Shop benefits">
        {benefits.map((benefit) => (
          <li key={benefit} className={styles.benefitItem}>
            <HiCheck className={styles.benefitIcon} aria-hidden="true" />
            <span>{benefit}</span>
          </li>
        ))}
      </ul>
      <div className={styles.actions}>
        <Button variant="light" onClick={onUpgrade}>
          Open my shop
        </Button>
        <Button variant="light" outline onClick={onDismiss}>
          Later
        </Button>
      </div>
    </div>
  );
}
