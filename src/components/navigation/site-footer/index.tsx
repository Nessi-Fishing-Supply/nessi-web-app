import Link from 'next/link';
import LogoFull from '@/assets/logos/logo_full.svg';
import Container from '@/components/layout/container';
import styles from './site-footer.module.scss';

interface FooterLink {
  href: string;
  label: string;
}

/**
 * The same six categories the front door promotes, in the same order, plus the way out to
 * everything. Explicit rather than sliced off `LISTING_CATEGORIES`: that constant is ordered for
 * the sell wizard's picker, and a reorder there should not silently reshuffle the footer.
 */
const SHOP_LINKS: FooterLink[] = [
  { href: '/category/rods', label: 'Rods' },
  { href: '/category/reels', label: 'Reels' },
  { href: '/category/lures', label: 'Lures' },
  { href: '/category/flies', label: 'Flies' },
  { href: '/category/tackle', label: 'Tackle' },
  { href: '/category/apparel', label: 'Apparel' },
  { href: '/search', label: 'Browse All Gear' },
  { href: '/shops', label: 'Shops on Nessi' },
];

/**
 * Every one of these is a public route. Nothing under `/dashboard` belongs in a footer: `proxy.ts`
 * bounces a signed-out visitor from those straight back to `/`, so a footer link to Orders or
 * Saved would read as a broken link to exactly the people most likely to click it.
 *
 * The first one shares a destination with the call to action above, deliberately labeled for what
 * that page actually is — a fee calculator and an explanation — rather than repeating the button's
 * words. Two identical "Sell Your Gear" links a few hundred pixels apart is not two entry points,
 * it is one link rendered twice.
 */
const NESSI_LINKS: FooterLink[] = [
  { href: '/buying', label: 'How Buying Works' },
  { href: '/sell', label: 'How Selling Works' },
  { href: '/help', label: 'Help' },
  { href: '/about', label: 'About Nessi' },
  { href: '/terms', label: 'Terms of Service' },
  { href: '/privacy', label: 'Privacy Policy' },
];

/**
 * The site footer.
 *
 * Owned by no phase until now — SP1 built the top bar and the bottom tab bar and stopped there, so
 * every page in the app simply ended. It is deliberately a server component, passed into the
 * client `AppShell` as a slot: it is forty links and no behaviour, and there is no reason for any
 * of it to reach the browser as JavaScript.
 *
 * Forest ground on purpose. It closes the page against the same color the top bar opens it with,
 * and it is the design system's own closing language — its reference page ends on a forest band
 * with a serif line and a single accent action.
 */
export default function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <Container>
        <div className={styles.cta}>
          <p className={styles.ctaLine}>
            Got gear that deserves <em>another season?</em>
          </p>
          <Link href="/sell" className={styles.ctaAction} prefetch={false}>
            Sell Your Gear
          </Link>
        </div>

        <div className={styles.columns}>
          <div className={styles.brand}>
            <Link href="/" aria-label="Nessi — Home" className={styles.brandLink} prefetch={false}>
              <LogoFull className={styles.logo} aria-hidden="true" />
            </Link>
            <p className={styles.blurb}>
              Buy and sell fishing gear with people who know it. Payment is held until the gear
              arrives and the buyer says it is right.
            </p>
          </div>

          <nav className={styles.column} aria-labelledby="footer-shop">
            <h2 id="footer-shop" className={styles.columnTitle}>
              Shop
            </h2>
            <ul className={styles.list}>
              {SHOP_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={styles.link} prefetch={false}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav className={styles.column} aria-labelledby="footer-nessi">
            <h2 id="footer-nessi" className={styles.columnTitle}>
              Nessi
            </h2>
            <ul className={styles.list}>
              {NESSI_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={styles.link} prefetch={false}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className={styles.legal}>
          {/* Server-side only, so there is no hydration mismatch to guard against. On a dynamic
              route this is the year of the request; on a prerendered one (/terms, /privacy) it is
              the year of the build, and will read one behind until the next deploy after New Year.
              Not worth making a whole page dynamic for — say so here rather than discover it. */}
          <p className={styles.copyright}>© {new Date().getFullYear()} Nessi</p>
          <p className={styles.tagline}>Built for the water&rsquo;s edge.</p>
        </div>
      </Container>
    </footer>
  );
}
