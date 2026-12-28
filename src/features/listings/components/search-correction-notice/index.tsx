import Link from 'next/link';
import { getCategoryLabel } from '@/features/listings/constants/category';
import type { SearchCorrection } from '@/features/listings/types/search';
import styles from './search-correction-notice.module.scss';

interface SearchCorrectionNoticeProps {
  /** The correction the results in view were found with. */
  correction: SearchCorrection;
  /** The same search with correction turned off (`?exact=true`). */
  insteadHref: string;
}

/**
 * The one line above results that were found for something other than what was typed:
 *
 *   Showing results for “reels”. Search instead for “reell” · Browse all Reels
 *
 * A search never changes the shopper's words silently. This says which words the results are
 * for, offers the search exactly as typed (which is then not corrected again), and, when the
 * corrected word is a category's own name, the category itself.
 */
export default function SearchCorrectionNotice({
  correction,
  insteadHref,
}: SearchCorrectionNoticeProps) {
  return (
    <p className={styles.root}>
      <span>
        Showing results for <strong className={styles.term}>“{correction.query}”</strong>.
      </span>
      <Link href={insteadHref} scroll={false} className={styles.link}>
        Search Instead for “{correction.original}”
      </Link>
      {correction.category ? (
        <Link href={`/category/${correction.category}`} className={styles.link}>
          Browse All {getCategoryLabel(correction.category)}
        </Link>
      ) : null}
    </p>
  );
}
