import { ReactNode } from 'react';
import Grid from '@/components/layout/grid';

interface ListingGridProps {
  children: ReactNode;
  /**
   * Five across from xxl, for a grid that has the whole page column (a storefront, a member's
   * profile). Leave it off beside a rail or a side nav (Saved), where five would be small cards.
   */
  wide?: boolean;
}

/**
 * The marketplace listing grid. A thin wrapper over the shared `Grid` primitive so
 * that storefronts, profiles and the watchlist all lay listings out on the design
 * system's schedule — 2 up below md, 3 at md, 4 from lg, 8px gutter at every width.
 */
export default function ListingGrid({ children, wide = false }: ListingGridProps) {
  return <Grid preset={wide ? 'listings-wide' : 'listings'}>{children}</Grid>;
}
