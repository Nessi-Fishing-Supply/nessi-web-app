import ShopHighlight from '@/features/editorial/components/shop-highlight';
import Container from '@/components/layout/container';
import Panel from '@/components/layout/panel';
import { getHighlightShop } from '@/features/editorial/services/editorial';
import { loadMakerStories } from '@/features/editorial/services/home-data';

/**
 * The featured shop: one seller's storefront, on the page's one deep-green panel. Absent when no
 * active shop has written a tagline, or has neither a banner nor a listing to show.
 *
 * The panel lives in here rather than in the page, so an absent shop leaves no empty green block
 * behind it. The heading is the shop's name under the words "Featured Shop" (ShopHighlight renders
 * both in one `<h2>`), so the landmark and the outline both read "Featured Shop: Osprey Tackle".
 */
export default async function ShopHighlightSection() {
  // The maker story further down is one shop in its own words. Featuring that same shop here
  // made the page say one thing twice, with two "Visit the Shop" buttons; so this block takes the
  // next shop, and falls back to the same one only when there is no other to feature.
  const stories = await loadMakerStories();
  const storyShops = stories.map((story) => story.shopSlug);
  const shop = (await getHighlightShop(storyShops)) ?? (await getHighlightShop());
  if (!shop) return null;

  return (
    <Container as="section" aria-labelledby="home-shop-feature">
      <Panel tone="forest" inset="flush">
        <ShopHighlight
          headingId="home-shop-feature"
          shopName={shop.shopName}
          shopUrl={`/shop/${shop.slug}`}
          avatarUrl={shop.avatarUrl ?? undefined}
          bannerImage={shop.bannerImage ?? undefined}
          location={shop.location ?? undefined}
          ownerName={shop.ownerName ?? undefined}
          quote={shop.tagline}
          items={shop.items.map((item) => ({
            href: `/listing/${item.id}`,
            title: item.title,
            price: item.price,
            image: item.image,
            focus: item.focus,
          }))}
          rating={shop.rating}
          reviewCount={shop.reviewCount}
          listingCount={shop.listingCount}
          salesCount={shop.salesCount}
          sinceYear={shop.sinceYear}
        />
      </Panel>
    </Container>
  );
}
