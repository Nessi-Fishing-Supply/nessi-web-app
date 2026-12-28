'use client';

import { HiOutlineTag } from 'react-icons/hi';
import Button from '@/components/controls/button';
import styles from './start-selling-cta.module.scss';

interface StartSellingCtaProps {
  onStartSelling: () => void;
}

/**
 * The hub's one invitation to sell, for a member who never has. Calm on purpose: it sits below
 * their buying, says the fee and the hold in the `/sell` voice, and asks once.
 */
export default function StartSellingCta({ onStartSelling }: StartSellingCtaProps) {
  return (
    <div className={styles.card}>
      <HiOutlineTag className={styles.icon} aria-hidden="true" />
      <div className={styles.body}>
        <h2 className={styles.heading}>Got gear you don’t fish anymore?</h2>
        <p className={styles.description}>
          Six percent when it sells, nothing before. Nessi holds the buyer’s payment until the gear
          lands.
        </p>
      </div>
      <Button onClick={onStartSelling} variant="secondary" size="sm">
        Start Selling
      </Button>
    </div>
  );
}
