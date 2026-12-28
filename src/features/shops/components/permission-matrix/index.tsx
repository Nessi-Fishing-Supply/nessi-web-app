import { HiCheck, HiEye, HiMinus } from 'react-icons/hi';
import type {
  ShopPermissions,
  ShopPermissionFeature,
  ShopPermissionLevel,
} from '@/features/shops/types/permissions';
import styles from './permission-matrix.module.scss';

interface PermissionMatrixProps {
  permissions: ShopPermissions;
}

/** Each area a role can reach, and what it covers in the dashboard's own words. */
const FEATURES: { id: ShopPermissionFeature; label: string; covers: string }[] = [
  { id: 'listings', label: 'Listings', covers: 'The shop’s listings' },
  { id: 'pricing', label: 'Pricing', covers: 'Offers made to the shop' },
  { id: 'orders', label: 'Orders', covers: 'Sales, shipping and payouts' },
  { id: 'messaging', label: 'Messaging', covers: 'The shop’s messages' },
  { id: 'shop_settings', label: 'Shop Settings', covers: 'Name, photos and description' },
  { id: 'members', label: 'Members', covers: 'Invites, roles and removing people' },
];

const LEVELS: Record<ShopPermissionLevel, { label: string; icon: typeof HiCheck }> = {
  full: { label: 'Full Access', icon: HiCheck },
  view: { label: 'View Only', icon: HiEye },
  none: { label: 'No Access', icon: HiMinus },
};

/**
 * A role's access, one row per area: what the area is, and one mark saying full access, view
 * only or no access. It is the same list at every width. From `md` it used to switch to a
 * four-column table (Feature / Full / View / None) in which every row filled one cell and left
 * two columns empty: a grid to read across for what one word says.
 */
export default function PermissionMatrix({ permissions }: PermissionMatrixProps) {
  return (
    <ul className={styles.list} aria-label="Permissions">
      {FEATURES.map(({ id, label, covers }) => {
        const level = permissions[id];
        const { label: levelLabel, icon: Icon } = LEVELS[level];
        return (
          <li key={id} className={styles.row}>
            <span className={styles.area}>
              <span className={styles.label}>{label}</span>
              <span className={styles.covers}>{covers}</span>
            </span>
            <span className={styles.level} data-level={level}>
              <Icon aria-hidden="true" />
              {levelLabel}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
