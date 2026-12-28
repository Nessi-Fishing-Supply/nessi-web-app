'use client';

import Link from 'next/link';
import { HiXCircle } from 'react-icons/hi';
import Button from '@/components/controls/button';
import { describeProblem, isRemovable } from '@/features/checkout/utils/problem-copy';
import type { CheckoutProblem } from '@/features/checkout/types/checkout';
import styles from './problem-banner.module.scss';

interface ProblemBannerProps {
  problems: CheckoutProblem[];
  /** Remove the removable items from the cart and try again. */
  onRemoveAndContinue?: () => void;
  isRemoving?: boolean;
}

/**
 * The checkout's rejection, item by item: which one and why, with the way forward. The DS
 * inline-banner error treatment (tint, border, icon) with a list the shared `InlineBanner`'s
 * title + description shape cannot carry.
 */
export default function ProblemBanner({
  problems,
  onRemoveAndContinue,
  isRemoving = false,
}: ProblemBannerProps) {
  const removable = problems.filter(isRemovable);
  const count = problems.length;

  return (
    <div className={styles.banner} role="alert">
      <HiXCircle className={styles.icon} aria-hidden="true" />
      <div className={styles.body}>
        <p className={styles.title}>
          {count === 1
            ? 'One item can’t be bought right now'
            : `${count} items can’t be bought right now`}
        </p>
        <ul className={styles.list}>
          {problems.map((problem) => (
            <li key={problem.cartItemId || problem.listingId}>
              {problem.listingId ? (
                <Link href={`/listing/${problem.listingId}`} className={styles.itemTitle}>
                  {problem.title}
                </Link>
              ) : (
                <span className={styles.itemTitle}>{problem.title}</span>
              )}
              <span className={styles.reason}>{describeProblem(problem)}</span>
            </li>
          ))}
        </ul>
        <div className={styles.actions}>
          {onRemoveAndContinue && removable.length === count && (
            <Button size="sm" variant="primary" onClick={onRemoveAndContinue} loading={isRemoving}>
              {count === 1 ? 'Remove It and Continue' : 'Remove Them and Continue'}
            </Button>
          )}
          <Link href="/cart" className={styles.cartLink}>
            Edit Your Cart
          </Link>
        </div>
      </div>
    </div>
  );
}
