'use client';

import Link from 'next/link';
import { HiChevronRight } from 'react-icons/hi';
import Button from '@/components/controls/button';
import { useAuth } from '@/features/auth/context';
import { useMember } from '@/features/members/hooks/use-member';
import { useSellerListings } from '@/features/listings/hooks/use-listings';
import { useSellerOrders } from '@/features/orders/hooks/use-seller-orders';
import { useSellEntry } from '@/features/shell/hooks/use-sell-entry';
import SellCta from '@/features/shell/components/sell-cta';
import { sellerNextSteps } from './seller-next-steps';
import styles from './sell-page.module.scss';

/**
 * The hero's ask. A guest or a member who has never sold gets the pitch ("Get started"); a seller
 * already knows the pitch, so they get what is waiting for them (sales to ship, the draft they
 * left) and a way to list the next thing.
 */
export default function SellHeroActions() {
  const { user, isAuthenticated } = useAuth();
  const { data: member } = useMember(user?.id ?? '', !!user?.id);
  const isSeller = isAuthenticated && member?.is_seller === true;
  const { data: listings = [] } = useSellerListings(undefined, isSeller);
  const { data: orders = [] } = useSellerOrders(undefined, isSeller);
  const { onSell, busy } = useSellEntry();

  if (!isSeller) return <SellCta />;

  const steps = sellerNextSteps({
    toShip: orders.filter((o) => o.status === 'paid').length,
    drafts: listings
      .filter((l) => l.status === 'draft')
      .map((l) => ({ id: l.id, title: l.title, updated_at: l.updated_at })),
  });

  return (
    <div className={styles.sellerActions}>
      {steps.length > 0 && (
        <ul className={styles.nextSteps} aria-label="Waiting for You">
          {steps.map((step) => (
            <li key={step.id}>
              <Link href={step.href} className={styles.nextStep}>
                <span>{step.label}</span>
                <HiChevronRight aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.sellerButtons}>
        <Button variant="primary" loading={busy} onClick={(e) => onSell(e.currentTarget)}>
          List Another Item
        </Button>
        <Link href="/dashboard/listings" className={styles.secondaryLink}>
          Your Listings
        </Link>
      </div>
    </div>
  );
}
