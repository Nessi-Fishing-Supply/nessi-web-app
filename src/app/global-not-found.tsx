import type { Metadata } from 'next';
import RootDocument from './(frontend)/root-document';
import NotFoundPage from '@/features/shell/components/not-found-page';

export const metadata: Metadata = {
  title: 'Page not found',
  description: 'That page does not exist. Search Nessi or browse used fishing gear.',
};

/**
 * A URL no route matches at all. Next renders this WITHOUT any layout, so it brings the same
 * document the root layout does (`RootDocument`): the shell, the footer, the brand. It is also what
 * makes the response a true HTTP 404 — a `notFound()` thrown inside the layout tree streams under
 * `(frontend)/loading.tsx`, which sends its 200 status line before the page can say otherwise.
 * Enabled by `experimental.globalNotFound` in `next.config.mjs`.
 */
export default function GlobalNotFound() {
  return (
    <RootDocument>
      <NotFoundPage />
    </RootDocument>
  );
}
