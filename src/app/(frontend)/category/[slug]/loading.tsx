import Container from '@/components/layout/container';
import ResultsSkeleton from '@/features/listings/components/results-grid/results-skeleton';
import styles from '@/features/shell/components/route-loading/route-loading.module.scss';

import browseStyles from './category-browse.module.scss';

/**
 * A category while it loads: the plate's place at the plate's height (the green its white type
 * sits on), then the same results skeleton the page streams behind its hero.
 */
export default function Loading() {
  return (
    <div>
      <div className={styles.plate} data-size="compact" />
      <Container className={browseStyles.results}>
        <ResultsSkeleton label="Loading listings" />
      </Container>
    </div>
  );
}
