import Link from 'next/link';
import Container from '@/components/layout/container';
import ListingCard from '@/features/listings/components/listing-card';
import { getMerchandisedRows } from '@/features/editorial/services/editorial';
import styles from './merchandised-rows.module.scss';

/**
 * Rows built from the depth of the inventory: price drops, most watched, under $50.
 *
 * Home used to be the same page at ten times the stock. Each row renders only when the data
 * supports it (see `getMerchandisedRows`), so on a thin marketplace this renders nothing and on a
 * deep one it earns its space. Each row is a swipeable strip on a phone, two cards and a peek of
 * the third, and settles into a single row of cards from md.
 */
export default async function MerchandisedRows() {
  const rows = await getMerchandisedRows();
  if (rows.length === 0) return null;

  return (
    <>
      {rows.map((row) => (
        <section key={row.id} className={styles.row} aria-labelledby={`home-row-${row.id}`}>
          <Container>
            <div className={styles.head}>
              <div>
                <span className={styles.eyebrow}>{row.eyebrow}</span>
                <h2 id={`home-row-${row.id}`} className={styles.title}>
                  {row.title}
                </h2>
              </div>
              {row.href ? (
                <Link href={row.href} className={styles.seeAll}>
                  See all
                </Link>
              ) : null}
            </div>
            <ul className={styles.track}>
              {row.items.map(({ listing, previousPriceCents }) => (
                <li key={listing.id} className={styles.item}>
                  <ListingCard
                    listing={listing}
                    previousPriceCents={previousPriceCents}
                    layout="row"
                  />
                </li>
              ))}
            </ul>
          </Container>
        </section>
      ))}
    </>
  );
}
