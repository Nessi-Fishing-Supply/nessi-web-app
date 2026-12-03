'use client';

import Link from 'next/link';
import { HiOutlineShoppingBag } from 'react-icons/hi';
import { useCartBadgeCount } from '@/features/cart/hooks/use-cart';
import { countLabel } from '@/features/shared/utils/format';

import styles from './cart-icon.module.scss';

interface CartIconProps {
  /** `light` renders the white-on-green treatment for the TopBar; `dark` (default) is today's parchment look. */
  tone?: 'dark' | 'light';
  className?: string;
}

export default function CartIcon({ tone = 'dark', className }: CartIconProps) {
  const count = useCartBadgeCount();

  return (
    <Link
      href="/cart"
      className={`${styles.link}${tone === 'light' ? ` ${styles.light}` : ''}${className ? ` ${className}` : ''}`}
      aria-label={count > 0 ? `Cart, ${countLabel(count, 'item')}` : 'Cart'}
    >
      <HiOutlineShoppingBag className={styles.icon} aria-hidden="true" />
      {count > 0 && (
        <span className={styles.badge} aria-hidden="true">
          {count}
        </span>
      )}
    </Link>
  );
}
