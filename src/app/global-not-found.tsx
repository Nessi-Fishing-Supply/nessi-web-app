import type { Metadata } from 'next';
import RootDocument from './(frontend)/root-document';
import NotFoundPage from '@/features/shell/components/not-found-page';

export const metadata: Metadata = {
  // Absolute: no layout wraps this file, so the `%s | Nessi` template never applies (A-M1).
  title: { absolute: 'Page not found | Nessi' },
  description: 'That page does not exist. Search Nessi or browse used fishing gear.',
};

/**
 * A URL no route matches at all. Next renders this WITHOUT any layout, so it brings the same
 * document the root layout does (`RootDocument`): the shell, the footer, the brand, with a true
 * HTTP 404. (Bad ids and slugs on matched routes 404 from their segment layouts; see
 * `features/shell/components/route-loading`.)
 * Enabled by `experimental.globalNotFound` in `next.config.mjs`.
 */
export default function GlobalNotFound() {
  return (
    <RootDocument>
      <NotFoundPage />
    </RootDocument>
  );
}
