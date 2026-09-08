import ShopHighlight from '@/features/editorial/components/shop-highlight';
import { getHighlightShop } from '@/features/editorial/services/editorial';

/** A shop, in its own words. Absent when no active shop has written a tagline. */
export default async function ShopHighlightSection() {
  const shop = await getHighlightShop();
  if (!shop) return null;

  return (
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
  );
}
