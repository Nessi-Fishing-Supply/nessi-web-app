import { ReactNode } from 'react';
import Grid from '@/components/layout/grid';

interface ListingGridProps {
  children: ReactNode;
}

/**
 * The marketplace listing grid. A thin wrapper over the shared `Grid` primitive so
 * that browse, search, category and watchlist all lay listings out on the design
 * system's schedule — 2 up below md, 3 at md, 4 from lg, 8px gutter at every width.
 */
export default function ListingGrid({ children }: ListingGridProps) {
  return <Grid preset="listings">{children}</Grid>;
}
