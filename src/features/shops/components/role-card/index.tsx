import PermissionMatrix from '@/features/shops/components/permission-matrix';
import { ROLE_SUMMARIES } from '@/features/shops/components/role-select';
import type { ShopRole } from '@/features/shops/types/permissions';
import styles from './role-card.module.scss';

interface RoleCardProps {
  role: ShopRole;
}

/**
 * One role, in the "What Each Role Can Do" section: a sentence saying what it is for, then its
 * access to each area. The tab above already names the role, and the section says the roles are
 * fixed, so the card repeats neither (it used to restate the name beside a lock and a "System"
 * chip, inside a second bordered box).
 */
export default function RoleCard({ role }: RoleCardProps) {
  const summary = ROLE_SUMMARIES[role.slug];

  return (
    <div className={styles.role}>
      {summary && <p className={styles.summary}>{summary}</p>}
      <PermissionMatrix permissions={role.permissions} />
    </div>
  );
}
