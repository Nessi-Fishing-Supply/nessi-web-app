import { get } from '@/libs/fetch';
import type { DashboardSummary } from '@/features/dashboard/types/summary';

/** The hub's summary for the context being acted as (`X-Nessi-Context` comes from the store). */
export const getDashboardSummary = (): Promise<DashboardSummary> =>
  get<DashboardSummary>('/api/dashboard/summary');
