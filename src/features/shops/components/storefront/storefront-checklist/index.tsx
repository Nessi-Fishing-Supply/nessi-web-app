'use client';

import { useRouter } from 'next/navigation';
import { HiCheckCircle } from 'react-icons/hi';
import Button from '@/components/controls/button';
import Panel from '@/components/layout/panel';
import { useContextSwitch } from '@/features/shell/hooks/use-context-switch';
import type { ChecklistItem } from '../derive';
import styles from './storefront-checklist.module.scss';

const DESTINATIONS: Record<ChecklistItem['action'], string> = {
  settings: '/dashboard/shop/settings',
  list: '/dashboard/listings/new',
};

interface StorefrontChecklistProps {
  shopId: string;
  shopName: string;
  /** `getStorefrontChecklist`: every item, done or not. */
  items: ChecklistItem[];
}

/**
 * "Your Storefront": what the owner's shop page is still missing, each with the way to fix it.
 * Rendered only for the owner (the caller decides) and only while something is missing: a
 * finished storefront shows the owner exactly what a visitor sees.
 *
 * It stands above the owner's own shop, so it stays short: only what is left gets a row and a
 * button, and what is done is one line of ticks under them.
 *
 * Shop settings and the listing wizard act as the shop, so each button switches to the shop
 * first and then goes there, as "Edit Shop" does.
 */
export default function StorefrontChecklist({ shopId, shopName, items }: StorefrontChecklistProps) {
  const router = useRouter();
  const { switchToShop } = useContextSwitch();
  const done = items.filter((item) => item.done).length;

  if (done === items.length) return null;

  const open = (action: ChecklistItem['action']) => {
    switchToShop(shopId, shopName);
    router.push(DESTINATIONS[action]);
  };

  return (
    <Panel
      as="section"
      tone="raised"
      inset="flush"
      className={styles.panel}
      aria-labelledby="storefront-checklist-heading"
    >
      <div className={styles.head}>
        <h2 id="storefront-checklist-heading" className={styles.title}>
          Your Storefront
        </h2>
        <p className={styles.progress}>
          {done} of {items.length} done. Only you can see this.
        </p>
      </div>
      <ul className={styles.items}>
        {items
          .filter((item) => !item.done)
          .map((item) => (
            <li key={item.id} className={styles.item}>
              <span className={styles.ring} aria-hidden="true" />
              <div className={styles.text}>
                <p className={styles.itemTitle}>
                  <span className="sr-only">To Do: </span>
                  {item.title}
                </p>
                <p className={styles.hint}>{item.hint}</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className={styles.action}
                onClick={() => open(item.action)}
              >
                {item.actionLabel}
              </Button>
            </li>
          ))}
      </ul>
      {done > 0 && (
        <ul className={styles.done}>
          {items
            .filter((item) => item.done)
            .map((item) => (
              <li key={item.id} className={styles.doneItem}>
                <HiCheckCircle className={styles.tick} aria-hidden="true" />
                <span className="sr-only">Done: </span>
                {item.title}
              </li>
            ))}
        </ul>
      )}
    </Panel>
  );
}
