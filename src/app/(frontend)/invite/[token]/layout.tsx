import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { loadInvitePage } from './load-invite-page';

/**
 * Resolves whether this invite exists before anything streams. `loading.tsx` sits below this
 * layout, and no loading boundary sits above it (see `features/shell/components/route-loading`),
 * so a link with an unknown token throws `notFound()` while the status can still be 404. Without
 * it the page answered 200, streamed its skeleton, then swapped to the not-found screen with a
 * React error in the console. The page reuses the same per-request lookup.
 */
export default async function Layout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!(await loadInvitePage(token))) notFound();
  return children;
}
