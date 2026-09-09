import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import CategoryHero from '@/features/listings/components/category-hero';
import { getCategoryBySlug } from '@/features/listings/config/categories';
import { RecentlyViewedStrip } from '@/features/recently-viewed';
import CategoryBrowse from './category-browse';
import type { Metadata } from 'next';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);

  if (!category) {
    return { title: 'Category not found' };
  }

  return {
    title: category.label,
    description: category.description,
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);

  if (!category) {
    notFound();
  }

  return (
    /* The plate is server-rendered and carries the page's one <h1>; only the grid below it needs a
       client query, and `useSearchParams` inside it is what the Suspense boundary is for. */
    <div>
      <CategoryHero category={category} />
      {/* The boundary exists for `useSearchParams` inside CategoryBrowse. The route is dynamic, so
          the fallback is never what a visitor sees — the grid's own skeleton is. */}
      <Suspense fallback={null}>
        <CategoryBrowse slug={category.slug} label={category.label} />
      </Suspense>
      <RecentlyViewedStrip />
    </div>
  );
}
