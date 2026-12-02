import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { loadMemberPage } from './load-member-page';

/**
 * Resolves whether this member exists before anything streams. `loading.tsx` sits below this layout,
 * and no loading boundary sits above it (see `features/shell/components/route-loading`), so a
 * missing one throws `notFound()` while the status can still be 404. The page reuses the same
 * per-request lookup.
 */
export default async function Layout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!(await loadMemberPage(slug))) notFound();
  return children;
}
