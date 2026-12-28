'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { HiChevronDown } from 'react-icons/hi';

import type { SpecItem } from './build-specs';
import styles from './product-specs.module.scss';

/**
 * Where the list folds, counted in rows in reading order. A fold must earn its tap, so each
 * layout has its own: one column (below md) is tall quickly; two columns side by side hold twice
 * as much in the same height. A fold that would hide fewer than `minFolded` rows is not offered.
 */
const COMPACT_FOLD = { shown: 6, minFolded: 3 };
const WIDE_FOLD = { shown: 12, minFolded: 4 };

type Fold = 'none' | 'compact' | 'always';

interface SpecListProps {
  items: SpecItem[];
}

/**
 * The details under the tiles: one list of label/value rows, the label at the row's left edge and
 * the value at its right, two rows side by side from `md`. One list and no sub-headings: a listing
 * has at most eight of these rows, and three headings over five facts read as a form, not a
 * summary. It folds behind "Show all specs" when long, which is the section's only client state.
 *
 * A row past the two-column fold carries `hidden`. A row past only the one-column fold carries
 * `data-fold="compact"`, which the stylesheet hides below md and shows from md, where the same
 * button is not displayed because nothing is folded. Either way a folded row is `display: none`:
 * out of the tab order and the accessibility tree, still in the HTML.
 */
export default function SpecList({ items }: SpecListProps) {
  const [expanded, setExpanded] = useState(false);
  const listId = useId();

  const foldsCompact = items.length >= COMPACT_FOLD.shown + COMPACT_FOLD.minFolded;
  const foldsWide = items.length >= WIDE_FOLD.shown + WIDE_FOLD.minFolded;

  const foldAt = (position: number): Fold => {
    if (expanded) return 'none';
    if (foldsWide && position >= WIDE_FOLD.shown) return 'always';
    if (foldsCompact && position >= COMPACT_FOLD.shown) return 'compact';
    return 'none';
  };

  return (
    <>
      <dl id={listId} className={styles.list}>
        {items.map((item, position) => {
          const fold = foldAt(position);
          return (
            <div
              key={item.key}
              className={styles.row}
              hidden={fold === 'always'}
              data-fold={fold === 'compact' ? fold : undefined}
            >
              <dt className={styles.label}>{item.label}</dt>
              <dd className={styles.value}>
                {item.href ? (
                  <Link href={item.href} className={styles.link}>
                    {item.value}
                  </Link>
                ) : (
                  item.value
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      {foldsCompact && (
        <button
          type="button"
          className={`${styles.toggle}${foldsWide ? '' : ` ${styles.toggleCompact}`}`}
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? 'Show Fewer Specs' : 'Show All Specs'}
          <HiChevronDown
            className={`${styles.chevron}${expanded ? ` ${styles.chevronOpen}` : ''}`}
            aria-hidden="true"
          />
        </button>
      )}
    </>
  );
}
