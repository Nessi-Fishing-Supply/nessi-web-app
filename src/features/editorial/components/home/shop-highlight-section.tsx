import ShopHighlight from '@/features/editorial/components/shop-highlight';
import Band from '@/components/layout/band';
import Container from '@/components/layout/container';
import { getHighlightShop } from '@/features/editorial/services/editorial';
import styles from './shop-highlight-section.module.scss';

/**
 * A shop, in its own words. Absent when no active shop has written a tagline.
 *
 * The band lives in here rather than in the page, so an absent shop leaves no empty stripe of
 * colour behind it.
 */
export default async function ShopHighlightSection() {
  const shop = await getHighlightShop();
  if (!shop) return null;

  return (
    <Band tone="forest" space="lg" as="section" aria-labelledby="home-shop-feature">
      <Container>
        {/* ShopHighlight renders no heading of its own — even the shop name is a <p> — so this
            section had a name for assistive tech via aria-label and nothing visible, and nothing
            in the document outline.

            The heading names the SECTION, not the shop, matching "Just listed" and "Shop by
            category". The shop's own name is already the loudest thing inside the block. */}
        <div className={styles.head}>
          <h2 id="home-shop-feature" className={styles.title}>
            Shop in focus
          </h2>
        </div>
        <ShopHighlight
          shopName={shop.shopName}
          location={shop.location}
          avatarUrl={shop.avatarUrl ?? undefined}
          heroImage={shop.heroImage}
          quote={shop.tagline}
          identityTags={shop.identityTags}
          previewItems={shop.previewItems}
          rating={shop.rating}
          salesCount={shop.salesCount}
          shopUrl={`/shop/${shop.slug}`}
        />
      </Container>
    </Band>
  );
}
