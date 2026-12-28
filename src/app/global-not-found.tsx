import type { Metadata } from 'next';
import RootDocument from './(frontend)/root-document';
import NotFoundPage from '@/features/shell/components/not-found-page';
import { NOT_FOUND_PATHNAME } from '@/features/shell/constants';

export const metadata: Metadata = {
  // Absolute: no layout wraps this file, so the `%s | Nessi` template never applies (A-M1).
  title: { absolute: 'Page Not Found | Nessi' },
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
    // The shell is drawn for a fixed pathname: Next renders this page's server HTML as
    // "/_not-found" while the browser reads the real URL, and a URL that looks like a dashboard
    // page would otherwise hydrate a different top bar (React #418).
    <RootDocument shellPathname={NOT_FOUND_PATHNAME}>
      <NotFoundPage />
    </RootDocument>
  );
}
