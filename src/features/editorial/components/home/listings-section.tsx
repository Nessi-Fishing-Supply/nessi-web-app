import Container from '@/components/layout/container';
import SectionHeader from '@/components/layout/section-header';
import ListingCard from '@/features/listings/components/listing-card';
import { HOME_LISTING_LIMIT, loadJustListed } from '@/features/editorial/services/home-data';
import styles from './listings-section.module.scss';

const HEADING_ID = 'home-listings';

/**
 * "Just Listed": the newest inventory, which is what most people came for, as the page's one
 * grid of product cards. Its cards are the largest on Home (four across the column); the rows
 * further down are five across. A phone and a desktop show eight (four rows of two, two rows of
 * four); a tablet shows all nine. The stylesheet hides the ninth elsewhere, and a hidden card's
 * lazy photo is never requested.
 *
 * Self-contained: its own landmark, column and heading, so the page only has to place it. It
 * renders nothing when there is nothing listed: the footer's sell pitch is already on the page.
 */
export default async function ListingsSection() {
  let listings;
  try {
    listings = (await loadJustListed()).slice(0, HOME_LISTING_LIMIT);
  } catch {
    // One failed query must not take the front door down with it.
    return null;
  }

  if (listings.length === 0) return null;

  return (
    <section aria-labelledby={HEADING_ID}>
      <Container>
        <SectionHeader id={HEADING_ID} title="Just Listed" size="md" href="/search" />
        <ul className={styles.grid}>
          {listings.map((listing) => (
            <li key={listing.id} className={styles.item}>
              <ListingCard listing={listing} layout="homeGrid" />
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
