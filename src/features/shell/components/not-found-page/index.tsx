import { HiSearch } from 'react-icons/hi';
import Button from '@/components/controls/button';
import Container from '@/components/layout/container';
import { HookDoodle } from '@/components/media/doodle/hook';
import styles from './not-found-page.module.scss';

/**
 * The branded 404 — the design system's "The one that got away." — with three ways back in: a
 * search field, a Browse gear link and a Home link.
 *
 * Shared by `(frontend)/not-found.tsx` (a `notFound()` thrown from a bad listing, shop or category
 * id) and `app/global-not-found.tsx` (a URL no route matches at all), so both read the same.
 *
 * A server component with a plain `<form action="/search">`: it must work in the document Next
 * renders for an unmatched URL, where the least possible JavaScript is in play. The page is a
 * `<div>` with the one `<h1>`; `AppShell` supplies `main`.
 */
export default function NotFoundPage() {
  return (
    <div className={styles.page}>
      <Container size="prose" className={styles.inner}>
        <span className={styles.icon} aria-hidden="true">
          <HookDoodle />
        </span>
        <p className={styles.eyebrow}>Error 404</p>
        <h1 className={styles.title}>The one that got away.</h1>
        <p className={styles.message}>
          That link didn&rsquo;t land anywhere. The page may have moved, or there&rsquo;s a typo in
          the address. Search for what you were after, or pick it up from the front of the store.
        </p>

        <form action="/search" method="get" role="search" className={styles.search}>
          <label htmlFor="not-found-search" className="sr-only">
            Search Fishing Gear
          </label>
          <span className={styles.searchIcon} aria-hidden="true">
            <HiSearch />
          </span>
          <input
            id="not-found-search"
            name="q"
            type="search"
            className={styles.searchInput}
            placeholder="Search gear, brands, sellers…"
            autoComplete="off"
            minLength={2}
            required
          />
          <button type="submit" className={styles.searchSubmit}>
            Search
          </button>
        </form>

        <div className={styles.actions}>
          <Button href="/search" variant="secondary">
            Browse Gear
          </Button>
          <Button href="/" variant="ghost">
            Back to Home
          </Button>
        </div>
      </Container>
    </div>
  );
}
