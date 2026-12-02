import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { getCategoryBySlug } from '@/features/listings/config/categories';

/**
 * Resolves whether this category exists before anything streams. `loading.tsx` sits below this layout,
 * and no loading boundary sits above it (see `features/shell/components/route-loading`), so a
 * missing one throws `notFound()` while the status can still be 404.
 */
export default async function Layout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!getCategoryBySlug(slug)) notFound();
  return children;
}
