'use client';

import { useState } from 'react';
import { useAuth } from '@/features/auth/context';
import useContextStore from '@/features/context/stores/context-store';
import { useShop } from '@/features/shops/hooks/use-shops';
import { useShopRoles } from '@/features/shops/hooks/use-shop-roles';
import { useShopPermissions } from '@/features/shops/hooks/use-shop-permissions';
import RoleCard from '@/features/shops/components/role-card';
import ShopMembersSection from '@/features/shops/components/shop-settings/shop-members-section';
import Tabs from '@/components/controls/tabs';
import SettingsSection from '@/components/layout/settings-section';
import type { ShopRole } from '@/features/shops/types/permissions';
import styles from './roles-permissions-page.module.scss';
import ErrorState from '@/components/indicators/error-state';
import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';

const SYSTEM_ROLE_ORDER = ['owner', 'manager', 'contributor'];

function sortRoles(roles: ShopRole[]): ShopRole[] {
  return [...roles].sort((a, b) => {
    const aIndex = SYSTEM_ROLE_ORDER.indexOf(a.slug);
    const bIndex = SYSTEM_ROLE_ORDER.indexOf(b.slug);
    if (aIndex === -1 && bIndex === -1) return 0;
    if (aIndex === -1) return 1;
    if (bIndex === -1) return -1;
    return aIndex - bIndex;
  });
}

export default function RolesPermissionsPage() {
  const [activeRoleId, setActiveRoleId] = useState<string | null>(null);
  const { isLoading: authLoading } = useAuth();
  const activeContext = useContextStore.use.activeContext();

  const isShopContext = activeContext.type === 'shop';
  const shopId = isShopContext ? activeContext.shopId : '';

  const { data: shop, isLoading: shopLoading } = useShop(shopId, isShopContext);
  const { data: roles, isLoading: rolesLoading, isError, refetch } = useShopRoles(shopId);
  const { permissions, isLoading: permissionsLoading } = useShopPermissions(shopId);

  if (authLoading || shopLoading || rolesLoading || permissionsLoading) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Roles &amp; Permissions</h1>
        <SkeletonGroup label="Loading roles and permissions" className={styles.sections}>
          <Skeleton height="spacing-1200" radius="lg" />
          <Skeleton height="dimension-sm" radius="lg" />
          <Skeleton height="thumb-2xl" radius="lg" />
        </SkeletonGroup>
      </div>
    );
  }

  if (isError) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Roles &amp; Permissions</h1>
        <ErrorState
          variant="banner"
          message="Couldn’t load the roles"
          action={{ label: 'Try Again', onClick: () => refetch() }}
        />
      </div>
    );
  }

  const hasFullMembers = permissions.members === 'full';
  const sortedRoles = sortRoles(roles ?? []);
  const selectedRoleId = activeRoleId ?? sortedRoles[0]?.id ?? null;
  const selectedRole = sortedRoles.find((r) => r.id === selectedRoleId);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Roles &amp; Permissions</h1>
        <p className={styles.subtitle}>
          Who works on {shop?.shop_name ?? 'this shop'}, and what each role lets them do.
        </p>
      </header>

      <div className={styles.sections}>
        {/* People first: inviting and managing the team is what an owner comes here to do (SS-S28). */}
        {shop && hasFullMembers && <ShopMembersSection shop={shop} />}

        {sortedRoles.length > 0 && (
          <SettingsSection
            title="What Each Role Can Do"
            description="The three roles are fixed. An owner changes a member’s role from the member’s menu."
          >
            {/* The shared Tabs: roving tabIndex and Left / Right / Home / End (audit A-M4). */}
            <Tabs
              items={sortedRoles.map((r) => ({ label: r.name }))}
              activeIndex={Math.max(
                0,
                sortedRoles.findIndex((r) => r.id === selectedRoleId),
              )}
              onChange={(index) => setActiveRoleId(sortedRoles[index].id)}
              ariaLabel="Shop Roles"
              idPrefix="role"
            />

            {selectedRole && (
              <div
                role="tabpanel"
                id={`role-panel-${sortedRoles.indexOf(selectedRole)}`}
                aria-labelledby={`role-tab-${sortedRoles.indexOf(selectedRole)}`}
                tabIndex={0}
                className={styles.tabPanel}
              >
                <RoleCard role={selectedRole} />
              </div>
            )}
          </SettingsSection>
        )}
      </div>
    </div>
  );
}
