import Link from 'next/link';
import { HiOutlineShieldCheck } from 'react-icons/hi';
import styles from './buyer-protection.module.scss';

interface BuyerProtectionProps {
  /**
   * `block` is the full callout for a listing page. `compact` is the one-or-two-line form for the
   * cart, where the promise needs to be present but not loud.
   */
  variant?: 'block' | 'compact';
}

/**
 * The escrow promise, said where the buyer decides.
 *
 * Every sentence here describes what the orders code does (src/features/orders/CLAUDE.md): the
 * payment is held until delivery, the buyer has a 3-day verification window after delivery,
 * accepting releases the money at once, and a dispute stops the release until Nessi has reviewed
 * it. It deliberately does NOT promise an automatic refund — a dispute is resolved by manual
 * review, so the copy says "we review it", not "you are refunded".
 */
export default function BuyerProtection({ variant = 'block' }: BuyerProtectionProps) {
  if (variant === 'compact') {
    return (
      <p className={styles.compact}>
        <HiOutlineShieldCheck className={styles.compactIcon} aria-hidden="true" />
        <span>
          Your payment is held until the gear arrives and you confirm it.{' '}
          <Link href="/buying" className={styles.link}>
            How buying works
          </Link>
        </span>
      </p>
    );
  }

  return (
    <section className={styles.block} aria-labelledby="buyer-protection-heading">
      <div className={styles.head}>
        <HiOutlineShieldCheck className={styles.icon} aria-hidden="true" />
        <h2 id="buyer-protection-heading" className={styles.title}>
          Buyer protection
        </h2>
      </div>
      <ul className={styles.list}>
        <li>Your payment is held until the gear arrives and you confirm it is as described.</li>
        <li>You have 3 days after delivery to check it over.</li>
        <li>
          If it is not as described, tell us before those 3 days are up. The seller is not paid
          while we review it.
        </li>
      </ul>
      <Link href="/buying" className={styles.link}>
        How buying works
      </Link>
    </section>
  );
}
