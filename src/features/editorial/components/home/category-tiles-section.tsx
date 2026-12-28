import Container from '@/components/layout/container';
import SectionHeader from '@/components/layout/section-header';
import CategoryRail from '@/features/editorial/components/category-tiles/category-rail';
import { getCategoriesWithStock } from '@/features/editorial/services/editorial';

/**
 * "Shop by Category": every category that has active stock, as one compact row of photographs.
 * Renders nothing when nothing is for sale.
 */
export default async function CategoryTilesSection() {
  // "Other" is where a listing goes when nothing fits: not a place anyone sets out to shop, and
  // "Browse All Gear" beside the heading already leads to it.
  const categories = (await getCategoriesWithStock()).filter((category) => category !== 'other');
  if (categories.length === 0) return null;

  return (
    <Container as="section" aria-labelledby="home-categories">
      <SectionHeader
        id="home-categories"
        title="Shop by Category"
        size="md"
        href="/search"
        linkLabel="Browse All Gear"
      />
      <CategoryRail categories={categories} />
    </Container>
  );
}
