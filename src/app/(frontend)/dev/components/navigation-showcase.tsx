'use client';

import type { MouseEvent } from 'react';
import Link from 'next/link';
import { HiSearch } from 'react-icons/hi';
import LogoFull from '@/assets/logos/logo_full.svg';
import Avatar from '@/components/controls/avatar';
import TopBar from '@/components/navigation/top-bar';
import PrimaryNav from '@/components/navigation/primary-nav';
import BottomTabBar from '@/components/navigation/bottom-tab-bar';
import SellFab from '@/components/navigation/sell-fab';
import type { TabItem } from '@/components/navigation/tab-bar-item';
import CartIcon from '@/features/cart/components/cart-icon';
import SearchPill from '@/features/shell/components/search-pill';
import { TABS } from '@/features/shell/config/routes';
import useShellStore from '@/features/shell/stores/shell-store';
import type { GuestGateReason } from '@/features/shell/types';
import styles from './navigation-showcase.module.scss';

// The showcase is a guest-shaped fixture: Home active, Inbox gated (real openGate path), Saved a link.
const DEMO_ITEMS: TabItem[] = TABS.map((tab) => ({
  id: tab.id,
  label: tab.label,
  href: tab.href,
  icon: tab.icon,
  activeIcon: tab.activeIcon,
  isActive: tab.id === 'home',
  dot: tab.id === 'inbox',
  dotLabel: tab.id === 'inbox' ? '3 unread' : undefined,
  gate:
    tab.id === 'inbox'
      ? (event: MouseEvent<HTMLButtonElement>) =>
          useShellStore
            .getState()
            .openGate('inbox-guest', event.currentTarget, { kind: 'href', href: tab.href })
      : undefined,
}));

const GUEST_GATES: { reason: GuestGateReason; title: string }[] = [
  { reason: 'inbox-guest', title: 'Sign In to See Your Messages' },
  { reason: 'saved-guest', title: 'Sign In to See Your Saved Gear' },
  { reason: 'sell-guest', title: 'Sign In to Sell Your Gear' },
];

function onSell(event: MouseEvent<HTMLButtonElement>) {
  useShellStore.getState().openGate('sell-guest', event.currentTarget, { kind: 'sell' });
}

// A decorative stand-in, not the real SiteSearch. SiteSearch hard-codes four DOM ids
// (site-search, site-search-row, site-search-dropdown, desktop-search-suggestions) and mounts a
// role="search" landmark its own docstring promises is the only one at any breakpoint, so a second
// instance would duplicate both. Same reason AccountTrigger is shown as swatches below: the live
// one is in this page's own TopBar.
const searchStandIn = (
  <span className={styles.searchStandIn} aria-hidden="true">
    <HiSearch />
    <span className={styles.searchStandInText}>Search gear, brands, sellers…</span>
  </span>
);

// Same node AppShell passes to the TopBar `brand` slot.
const brand = (
  <Link href="/" aria-label="Nessi — Home">
    <LogoFull className={styles.logo} aria-hidden="true" />
  </Link>
);

export default function NavigationShowcase() {
  return (
    <div className={styles.root}>
      {/* ── TopBar variants ─────────────────────────────────────────── */}
      <div className={styles.block}>
        <p className={styles.label}>TopBar · Brand</p>
        <p className={styles.note}>
          The bar on most pages. On a phone: logo, search icon, cart, account. From 1024px the
          search field is always open and the page links and the Sell button join the bar. The frame
          is narrower than a desktop window, so scroll it sideways to see the right end. The search
          field in this frame is a stand-in, and the only one on this page: the real field can exist
          once per page, and it is in the bar at the top of the screen.
        </p>
        <div className={styles.shellFrame}>
          <TopBar
            variant="brand"
            brand={brand}
            search={searchStandIn}
            primaryNav={<PrimaryNav items={DEMO_ITEMS} />}
            actions={
              <span className={styles.actions}>
                <CartIcon tone="light" />
                <span className={styles.memberRing}>
                  <Avatar size="md" name="Kyle Holloway" />
                </span>
                {/* Mirrors AppShell exactly: Sell rides in `actions`, never inside nav[Primary].
                    It creates a listing rather than going anywhere, and keeping it out is what
                    lets the nav center on the bar. lg-only — below that the BottomTabBar's FAB
                    is the Sell entry point. */}
                <span className={styles.sellAction}>
                  <SellFab variant="pill" onClick={onSell} />
                </span>
              </span>
            }
          />
          <div className={styles.frameBody} />
        </div>
      </div>

      <div className={styles.block}>
        <p className={styles.label}>TopBar · Detail</p>
        <p className={styles.note}>
          A dashboard sub-page on a phone: a back link and the page&apos;s name. From 1024px the
          same page wears the brand bar instead, which is what a wide window shows here.
        </p>
        <div className={styles.shellFrame}>
          <TopBar
            variant="detail"
            desktopVariant="brand"
            brand={brand}
            detail={{ title: 'Orders', backHref: '/dashboard', backLabel: 'Back to Account' }}
          />
          <div className={styles.frameBody} />
        </div>
      </div>

      <div className={styles.block}>
        <p className={styles.label}>TopBar · Minimal</p>
        <p className={styles.note}>
          Logo only, for a flow with one way forward: onboarding, an invite, a shop transfer.
        </p>
        <div className={styles.shellFrame}>
          <TopBar variant="minimal" desktopVariant="minimal" brand={brand} />
          <div className={styles.frameBody} />
        </div>
      </div>

      {/* ── BottomTabBar + SellFab ──────────────────────────────────── */}
      <div className={styles.block}>
        <p className={styles.label}>BottomTabBar and SellFab</p>
        <p className={styles.note}>
          The floating bar at the bottom of a phone and a tablet. Shown in a frame so it stays put
          instead of floating over this page.
        </p>
        <div className={styles.phoneFrame}>
          <BottomTabBar
            className={styles.pill}
            items={DEMO_ITEMS}
            sell={<SellFab onClick={onSell} />}
          />
        </div>
        <p className={styles.note}>
          Messages is a guest gate (<code>button[aria-haspopup=&quot;dialog&quot;]</code>) that
          opens the shell&apos;s <code>NavGateSheet</code> with <code>continueWith</code> set to the
          tab href; Home is the active link; the FAB opens the Sell gate.
        </p>
      </div>

      {/* ── SearchPill ──────────────────────────────────────────────── */}
      <div className={styles.block}>
        <p className={styles.label}>SearchPill · Opens the Search Overlay</p>
        <SearchPill />
        <p className={styles.note}>
          Not TopBar chrome and no longer on <code>/search</code>, which has a real field of its own
          (<code>BrowseSearch</code>). The bar uses <code>SiteSearch</code>: a 44×44 icon toggle
          below lg, a persistent field from lg. The pill remains the way to open the overlay from a
          page without a field.
          <code>tone=&quot;light&quot;</code> exists for a green ground.
        </p>
      </div>

      {/* ── NavGateSheet triggers ───────────────────────────────────── */}
      <div className={styles.block}>
        <p className={styles.label}>NavGateSheet · Guest Reasons</p>
        <div className={styles.triggers}>
          {GUEST_GATES.map(({ reason, title }) => (
            <button
              key={reason}
              type="button"
              className={styles.trigger}
              onClick={(event) =>
                useShellStore.setState({
                  gate: { reason, returnFocusTo: event.currentTarget, continueWith: null },
                })
              }
            >
              Preview Sheet: {title}
            </button>
          ))}
        </div>
        <p className={styles.note}>
          These previews write <code>gate</code> straight into <code>useShellStore</code> so the
          sheet is visible at every width. The real <code>openGate()</code> path (used by the tab
          items above) short-circuits to the login dialog at lg.
        </p>
      </div>

      {/* ── AccountTrigger states ───────────────────────────────────── */}
      <div className={styles.block}>
        <p className={styles.label}>AccountTrigger · States on the Green Bar</p>
        <div className={styles.greenStrip}>
          <figure className={styles.swatch}>
            <span className={styles.guestGhost} aria-hidden="true" />
            <figcaption className={styles.swatchCaption}>Guest</figcaption>
          </figure>
          <figure className={styles.swatch}>
            <span className={styles.memberRing}>
              <Avatar size="md" name="Dana Rivers" decorative />
            </span>
            <figcaption className={styles.swatchCaption}>Member</figcaption>
          </figure>
          <figure className={styles.swatch}>
            <span className={styles.memberRing}>
              <Avatar size="md" name="Dana Rivers" decorative hasDot />
            </span>
            <figcaption className={styles.swatchCaption}>Member · New Notifications</figcaption>
          </figure>
          <figure className={styles.swatch}>
            <Avatar size="md" name="Fable Fly Co" isShop decorative />
            <figcaption className={styles.swatchCaption}>Shop</figcaption>
          </figure>
        </div>
        <p className={styles.note}>
          The live <code>AccountTrigger</code> is the one in this page&apos;s own TopBar (it owns
          the <code>shell-account-trigger</code> / <code>shell-account-menu</code> ids, so it is not
          duplicated here). Guest → <code>openLogin()</code>; member below lg → link to{' '}
          <code>/dashboard</code>; member at lg → non-modal <code>AccountMenu</code>.
        </p>
      </div>
    </div>
  );
}
