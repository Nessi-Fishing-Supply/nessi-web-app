import CategoryTiles from '@/features/editorial/components/category-tiles';
import { getCategoriesWithStock } from '@/features/editorial/services/editorial';

/** "Shop by category" with every category that has active stock, not a fixed six. */
export default async function CategoryTilesSection() {
  const categories = await getCategoriesWithStock();
  if (categories.length === 0) return null;
  return <CategoryTiles categories={categories} />;
}
