import { SkeletonText } from '@/components/indicators/skeleton';
import Container from '@/components/layout/container';
import ResultsSkeleton from '@/features/listings/components/results-grid/results-skeleton';

/**
 * `/search` while its first page of results renders on the server: the page title and the results
 * grid's own skeleton, at the measure `BrowseSearch` renders into, so the cards replace bones of
 * their own size instead of the generic route blocks (and the footer stays out of the viewport).
 */
export default function Loading() {
  return (
    <Container>
      <SkeletonText width="40%" size="lg" />
      <ResultsSkeleton label="Loading search results" />
    </Container>
  );
}
