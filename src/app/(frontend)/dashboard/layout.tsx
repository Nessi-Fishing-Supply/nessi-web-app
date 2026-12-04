import React from 'react';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import SideNav from '@/components/navigation/side-nav';
import { AuthSeed } from '@/features/auth/context';
import { getServerUser } from '@/features/auth/services/server-user';
import { prefetchIdentity } from '@/features/dashboard/services/dashboard-prefetch';
import ShopRouteGuard from '@/features/shops/components/shop-route-guard';
import { makeServerQueryClient } from '@/libs/query-client-server';
import { ViewerTimeZoneProvider } from '@/components/indicators/local-date';
import { getViewerTimeZone } from '@/features/shared/services/viewer-time-zone';
import styles from './dashboard.module.scss';

/**
 * Every dashboard page renders for the member from the first paint: `proxy.ts` has already sent
 * guests away, so the session is read here from the cookies it refreshed and seeded into
 * `AuthProvider` (audit P-2). Pages below prefetch their primary query on the server against the
 * same cached `getServerUser()`; nothing here is cached across requests.
 */
export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getServerUser();
  // Who the member is (their row and their shops): the shell's account control, the context
  // switcher and every dashboard header read these, on every dashboard page.
  const queryClient = makeServerQueryClient();
  if (user) await prefetchIdentity(queryClient, user.id);
  // Order, sale and inbox dates render on the server too; in the viewer's zone, they never change
  // on hydration (`<LocalDate>`).
  const viewerTimeZone = await getViewerTimeZone();

  return (
    <AuthSeed user={user ?? undefined}>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <ViewerTimeZoneProvider zone={viewerTimeZone}>
          <div className={styles.dashboardLayout}>
            <SideNav />
            <div className={styles.mainContent}>
              <ShopRouteGuard>{children}</ShopRouteGuard>
            </div>
          </div>
        </ViewerTimeZoneProvider>
      </HydrationBoundary>
    </AuthSeed>
  );
}
