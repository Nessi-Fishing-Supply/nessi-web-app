'use client';

import { HiOutlineOfficeBuilding } from 'react-icons/hi';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import styles from './listing-as-identity.module.scss';

/**
 * "Listing as <shop>" in the sell wizard (audit SS-S18): after switching to a shop nothing on any
 * step said who the listing would belong to. Shown only in shop context, with a way to switch.
 */
export default function ListingAsIdentity() {
  const isMounted = useIsMounted();
  const activeContext = useContextStore.use.activeContext();
  const openContextSheet = useShellStore.use.openContextSheet();

  if (!isMounted || activeContext.type !== 'shop') return null;
  // Every switch writes the shop's name into the context, so no fetch is needed here.
  const name = activeContext.shopName ?? 'your shop';

  return (
    <p className={styles.identity}>
      <HiOutlineOfficeBuilding className={styles.icon} aria-hidden="true" />
      <span>
        Listing as <strong>{name}</strong>
      </span>
      <button
        type="button"
        className={styles.switch}
        onClick={openContextSheet}
        data-preload-dialog="context"
      >
        Switch
      </button>
    </p>
  );
}
