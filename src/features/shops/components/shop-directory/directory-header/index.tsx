import Container from '@/components/layout/container';
import { formatCount } from '@/features/shared/utils/format';
import styles from './directory-header.module.scss';

export type DirectoryFact = { id: 'shops' | 'items' | 'sales'; value: string; label: string };

/**
 * The directory's own facts, in the words a storefront uses for one shop: how many shops are
 * open, how much gear they have for sale between them, and how many sales they have made. A
 * figure with nothing to count is left out, as it is on a storefront.
 */
export function getDirectoryFacts(
  shops: { listingCount: number; sales: number }[],
): DirectoryFact[] {
  const items = shops.reduce((sum, shop) => sum + shop.listingCount, 0);
  const sales = shops.reduce((sum, shop) => sum + shop.sales, 0);
  return [
    ...(shops.length > 0
      ? [
          {
            id: 'shops' as const,
            value: formatCount(shops.length),
            label: shops.length === 1 ? 'Shop' : 'Shops',
          },
        ]
      : []),
    ...(items > 0
      ? [
          {
            id: 'items' as const,
            value: formatCount(items),
            label: items === 1 ? 'Item' : 'Items',
          },
        ]
      : []),
    ...(sales > 0
      ? [
          {
            id: 'sales' as const,
            value: formatCount(sales),
            label: sales === 1 ? 'Sale' : 'Sales',
          },
        ]
      : []),
  ];
}

interface DirectoryHeaderProps {
  facts: DirectoryFact[];
}

/**
 * The plate at the top of `/shops`, and the page's `<h1>`.
 *
 * The same skeleton as a category page's plate (`CategoryHero`): an eyebrow, the display title
 * and one line saying what the page holds. It carries no photograph, because the directory owns
 * none and a borrowed one would be a picture of something else (the rule `CategoryHero` states
 * for its four unphotographed categories). In its place the band ground and, beside the copy,
 * the directory's facts set the way a storefront sets a shop's.
 */
export default function DirectoryHeader({ facts }: DirectoryHeaderProps) {
  return (
    <header className={styles.header}>
      <Container className={styles.inner}>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>Browse</p>
          <h1 className={styles.title}>Shops on Nessi</h1>
          <p className={styles.lead}>
            Independent tackle shops and makers, each with its own storefront, ratings from buyers
            and gear for sale.
          </p>
        </div>

        {facts.length > 0 && (
          // Label first in the markup ("Shops: 4"), figure first on screen.
          <dl className={styles.facts}>
            {facts.map((fact) => (
              <div key={fact.id} className={styles.fact} data-fact={fact.id}>
                <dt className={styles.factLabel}>{fact.label}</dt>
                <dd className={styles.factValue}>{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </Container>
    </header>
  );
}
