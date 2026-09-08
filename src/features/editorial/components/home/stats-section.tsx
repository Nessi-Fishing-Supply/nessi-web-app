import SocialProofStrip from '@/features/editorial/components/social-proof-strip';
import { getMarketplaceStats } from '@/features/editorial/services/editorial';

/**
 * Marketplace counts.
 *
 * Absent when there is nothing worth saying — on a new marketplace "0 sold" is a worse signal than
 * silence, so the service omits any stat that is zero and this renders nothing if all of them are.
 */
export default async function StatsSection() {
  const stats = await getMarketplaceStats();
  if (stats.length === 0) return null;

  return <SocialProofStrip variant="stats" stats={stats} />;
}
