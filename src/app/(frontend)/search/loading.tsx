import Skeleton from '@/components/indicators/skeleton';
import Container from '@/components/layout/container';
import browseStyles from '@/features/listings/components/browse-search/browse-search.module.scss';
import ResultsSkeleton from '@/features/listings/components/results-grid/results-skeleton';
import { TitleBone } from '@/features/shell/components/route-loading/parts';

/**
 * `/search` while its first page of results renders on the server, in `BrowseSearch`'s own boxes
 * (its root padding, its title's margin, the phone's search field), so the toolbar and the cards
 * replace bones where they will sit. On the wide measure, as the page is: without it the top bar
 * itself moved sideways when the page arrived.
 */
export default function Loading() {
  return (
    <Container className={browseStyles.root}>
      <div className={browseStyles.title}>
        <TitleBone width="dimension-lg" />
      </div>
      <div className={browseStyles.field}>
        <Skeleton height="touch" radius="pill" />
      </div>
      <ResultsSkeleton label="Loading search results" />
    </Container>
  );
}
