import { buildProductSpecs, type ProductSpecsListing } from './build-specs';
import SpecList from './spec-list';
import styles from './product-specs.module.scss';

interface ProductSpecsProps {
  listing: ProductSpecsListing;
  /** Placement only: the page's own section spacing and rule. */
  className?: string;
  /** The heading's id. Change it only when two of these share a page. */
  headingId?: string;
}

/**
 * The listing page's Product specs section, in two layers.
 *
 * 1. At a glance: one panel of up to six cells, a small label over a larger value, for the specs
 *    a buyer of this category decides on (`SPEC_HIGHLIGHTS`). Left out when the listing has fewer
 *    than three.
 * 2. Details: everything else (brand, model, category, where it is) as one list of label/value
 *    rows, two side by side from `md` (`SpecList`). The category's specs join it only when the
 *    panel does not already show every one (`buildProductSpecs`), so a sparse listing is one
 *    short list and nothing is said twice. Condition has its own section on the listing page.
 *
 * Label/value pairs are `<dl>` in both layers; this is not tabular data, so there is no table.
 * A Server Component apart from the fold.
 */
export default function ProductSpecs({
  listing,
  className,
  headingId = 'listing-specs-title',
}: ProductSpecsProps) {
  const { highlights, groups } = buildProductSpecs(listing);
  const details = groups.flatMap((group) => group.items);

  if (details.length === 0 && highlights.length === 0) return null;

  return (
    <section className={className} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.title}>
        Product Specs
      </h2>
      {highlights.length > 0 && (
        <>
          <h3 className="sr-only">At a Glance</h3>
          <dl className={styles.tiles} data-count={highlights.length}>
            {highlights.map((item) => (
              <div key={item.key} className={styles.tile}>
                <dt className={styles.tileLabel}>{item.label}</dt>
                <dd className={styles.tileValue}>{item.value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {details.length > 0 && (
        <>
          {highlights.length > 0 && <h3 className="sr-only">Details</h3>}
          <SpecList items={details} />
        </>
      )}
    </section>
  );
}
