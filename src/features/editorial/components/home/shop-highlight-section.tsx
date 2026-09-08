import ShopHighlight from '@/features/editorial/components/shop-highlight';
import Band from '@/components/layout/band';
import Container from '@/components/layout/container';
import { getHighlightShop } from '@/features/editorial/services/editorial';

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
    <Band tone="forest" space="lg" as="section" aria-label={`Shop in focus: ${shop.shopName}`}>
      <Container>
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
