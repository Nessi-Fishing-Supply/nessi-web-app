'use client';

import { useQuery } from '@tanstack/react-query';
import { getDashboardSummary } from '@/features/dashboard/services/dashboard-summary';
import { DASHBOARD_SUMMARY_ROOT } from '@/features/dashboard/utils/summary-invalidation';

/**
 * The account hub's summary, `['dashboard', 'summary', contextKey]` (`'member'` or
 * `'shop:<id>'`). Member context arrives prefetched from the server under the same key; shop
 * context is one browser request. Kept current by `wireDashboardSummaryInvalidation`.
 */
export function useDashboardSummary(contextKey: string, enabled: boolean) {
  return useQuery({
    queryKey: [...DASHBOARD_SUMMARY_ROOT, contextKey],
    queryFn: getDashboardSummary,
    enabled,
  });
}
