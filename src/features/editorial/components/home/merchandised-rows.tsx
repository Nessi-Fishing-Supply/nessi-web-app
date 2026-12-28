import { cache } from 'react';
import Container from '@/components/layout/container';
import SectionHeader from '@/components/layout/section-header';
import ListingCard from '@/features/listings/components/listing-card';
import PriceDropCard from '@/features/editorial/components/price-drop-card';
import { getMerchandisedRows } from '@/features/editorial/services/editorial';
import { loadJustListed } from '@/features/editorial/services/home-data';
import { withoutRepeats } from '@/features/editorial/utils/merchandising';
import type { MerchandisedRow } from '@/features/editorial/types';
import styles from './merchandised-rows.module.scss';

type RowId = MerchandisedRow['id'];

const PAGE_ORDER: readonly RowId[] = ['price-drops', 'most-watched', 'under-50'];

/** The most cards a row shows: five across from xl. */
const ROW_CARDS = 5;

/** The most deals "Price Drops" shows: two rows of two on a tablet, its fullest layout. */
const DEAL_CARDS = 4;

/**
 * One query set per request, however many slots on the page ask for rows; each row is already cut
 * to the cards it shows, in page order, with what the page has shown before moved to the back.
 */
const loadRows = cache(async (): Promise<MerchandisedRow[]> => {
  const [rows, justListed] = await Promise.all([
    getMerchandisedRows().catch((): MerchandisedRow[] => []),
    loadJustListed().catch(() => []),
  ]);
  const ordered = PAGE_ORDER.flatMap((id) => rows.find((row) => row.id === id) ?? []);
  return withoutRepeats(
    ordered,
    justListed.map((listing) => listing.id),
    ROW_CARDS,
  );
});

interface MerchandisedRowsProps {
  /**
   * Which rows this slot renders, in this order. Home places the rows between its panels, so it
   * renders this component more than once; the rows are fetched once. Defaults to all three.
   */
  show?: readonly RowId[];
}

/**
 * Rows built from the depth of the inventory: price drops, most watched, under $50.
 *
 * Each row renders only when the data supports it (`getMerchandisedRows`: at least
 * `MERCH_MIN_LISTINGS`, four), so a thin marketplace renders nothing here and a failed query
 * drops its row, never the page.
 *
 * **No listing twice.** A listing "Just Listed" already shows, or an earlier row shows, moves to
 * the back of a later row's queue, so the page repeats one only when a row would otherwise run
 * short (`withoutRepeats`).
 *
 * **Three rows, three readings**, under the one shared section head:
 *
 * - **Price Drops** is a short band of deals (`PriceDropCard`): the photo beside the words and
 *   the saving first. Three on a phone (stacked), four on a tablet (two by two), three across
 *   from lg.
 * - **Most Watched** is a chart: the product row, each card under its place in the order.
 * - **Under $50** is the plain product row.
 *
 * A product row is always one row and always ends full: it scrolls sideways below lg, shows four
 * whole cards from lg and five from xl, and a row with only four listings stays four across
 * (`data-fill`).
 */
export default async function MerchandisedRows({ show = PAGE_ORDER }: MerchandisedRowsProps) {
  const rows = await loadRows();
  const picked = show.flatMap((id) => rows.find((row) => row.id === id) ?? []);
  if (picked.length === 0) return null;

  return (
    <>
      {picked.map((row) => {
        const { items } = row;
        const fill = items.length >= ROW_CARDS ? 5 : 4;
        const headingId = `home-row-${row.id}`;

        return (
          <section key={row.id} aria-labelledby={headingId}>
            <Container>
              <SectionHeader
                id={headingId}
                title={row.title}
                size="md"
                href={row.href ?? undefined}
              />
              {row.id === 'price-drops' ? (
                <ul className={styles.deals}>
                  {items.slice(0, DEAL_CARDS).map(({ listing, previousPriceCents }) => (
                    <li key={listing.id} className={styles.deal}>
                      <PriceDropCard
                        listing={listing}
                        previousPriceCents={previousPriceCents ?? listing.price_cents}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <ol className={styles.track} data-fill={fill}>
                  {items.map(({ listing, previousPriceCents }, index) => (
                    <li key={listing.id} className={styles.item}>
                      {/* The list is ordered, so the place is already announced; the numeral is
                          the same fact for the eye. */}
                      {row.id === 'most-watched' ? (
                        <span className={styles.rank} aria-hidden="true">
                          {index + 1}
                        </span>
                      ) : null}
                      <ListingCard
                        listing={listing}
                        previousPriceCents={previousPriceCents}
                        layout={fill === 5 ? 'homeRow' : 'homeRow4'}
                      />
                    </li>
                  ))}
                </ol>
              )}
            </Container>
          </section>
        );
      })}
    </>
  );
}
