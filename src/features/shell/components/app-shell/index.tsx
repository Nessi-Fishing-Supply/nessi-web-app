'use client';

import React, { Suspense, useEffect } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import LogoFull from '@/assets/logos/logo_full.svg';
import OnboardingBanner from '@/components/navigation/onboarding-banner';
import BottomTabBar from '@/components/navigation/bottom-tab-bar';
import PrimaryNav from '@/components/navigation/primary-nav';
import SellFab from '@/components/navigation/sell-fab';
import TopBar from '@/components/navigation/top-bar';
import CartIcon from '@/features/cart/components/cart-icon';
import { MAIN_CONTENT_ID, SHELL_BOTTOM_PROBE_ID } from '@/features/shared/constants/dom-ids';
import AccountTrigger from '@/features/shell/components/account-trigger';
import AuthQueryListener from '@/features/shell/components/auth-query-listener';
import SessionEffects from '@/features/shell/components/session-effects';
import SiteSearch from '@/features/shell/components/site-search';
import {
  BODY_CLASS_BOTTOM_BAR,
  BODY_CLASS_TOP_BAR,
  BODY_CLASS_TOP_BAR_DESKTOP,
} from '@/features/shell/constants';
import { useKeyboardOpen } from '@/features/shell/hooks/use-keyboard-open';
import { useSellEntry } from '@/features/shell/hooks/use-sell-entry';
import { hasFooter } from '@/features/shell/config/routes';
import { useShellConfig } from '@/features/shell/hooks/use-shell-config';
import { ShellPathnameProvider } from '@/features/shell/context/shell-pathname';
import { useTabItems } from '@/features/shell/hooks/use-tab-items';
import useShellStore, { selectAnyShellOverlayOpen } from '@/features/shell/stores/shell-store';
import DeferredDialogs from './deferred-dialogs';
import styles from './app-shell.module.scss';

// test/home-wide-1800: the color study's switcher, a test tool. It draws nothing on the server,
// so it loads after hydration in a chunk of its own: no page carries it in its first-load
// JavaScript. Remove with the study.
const ColorSwitcher = dynamic(() => import('@/features/shell/components/color-switcher'), {
  ssr: false,
});

export interface AppShellProps {
  children: React.ReactNode;
  /**
   * The site footer, passed in as a slot rather than imported here.
   *
   * This component is `'use client'`, so anything it imports is client code. The footer is static
   * markup and links with no behaviour at all — handing it in from the server layout keeps every
   * byte of it out of the browser bundle. The route registry still decides whether it renders.
   */
  footer?: React.ReactNode;
  /**
   * Draw the shell for this pathname instead of the URL's. Only the 404 document sets it
   * (`NOT_FOUND_PATHNAME`), so its server HTML and the browser agree; see `shell-pathname.tsx`.
   */
  pathname?: string;
}

/**
 * Composition only. Owns the skip link, the header slot (TopBar, driven by the route registry —
 * the legacy Navbar is no longer mounted here as of task 7.8), the ONE `main#main-content`, the
 * BottomTabBar, the inset probe and every shell-level dialog. Body classes are toggled from the
 * route registry so the step-1 `--shell-bottom-inset` / `--shell-top-inset` tokens resolve per
 * route.
 */
export default function AppShell({ children, footer, pathname }: AppShellProps) {
  if (pathname) {
    return (
      <ShellPathnameProvider pathname={pathname}>
        <AppShell footer={footer}>{children}</AppShell>
      </ShellPathnameProvider>
    );
  }
  return <AppShellBody footer={footer}>{children}</AppShellBody>;
}

function AppShellBody({ children, footer }: AppShellProps) {
  const config = useShellConfig();
  const items = useTabItems();
  const { onSell, busy } = useSellEntry();
  // Registry rows with `none` at both breakpoints (wizards) render no banner at all.
  const showTopBar = !(config.topBar === 'none' && config.topBarDesktop === 'none');
  const showFooter = footer != null && hasFooter(config);
  const sellBandSuppressed = useShellStore.use.sellBandSuppressed();
  const showSellBand = config.sellBand && !sellBandSuppressed;
  const detail =
    config.topBar === 'detail' && config.detailTitle && config.backHref && config.backLabel
      ? { title: config.detailTitle, backHref: config.backHref, backLabel: config.backLabel }
      : undefined;
  // A brand bar with a back target (the listing page) offers it below lg beside the logo.
  const brandBack =
    config.topBar === 'brand' && config.backHref && config.backLabel
      ? { href: config.backHref, label: config.backLabel }
      : undefined;
  const keyboardOpen = useKeyboardOpen();
  const anyOverlayOpen = useShellStore(selectAnyShellOverlayOpen);

  useEffect(() => {
    // DOM mutation, not setState (react-hooks v7). Absent in server HTML by design.
    const { classList } = document.body;
    classList.toggle(BODY_CLASS_BOTTOM_BAR, config.bottomBar);
    classList.toggle(BODY_CLASS_TOP_BAR, config.topBar !== 'none');
    classList.toggle(BODY_CLASS_TOP_BAR_DESKTOP, config.topBarDesktop !== 'none');
  }, [config.bottomBar, config.topBar, config.topBarDesktop]);

  useEffect(() => {
    useShellStore.getState().setKeyboardOpen(keyboardOpen); // mirror for non-React readers
  }, [keyboardOpen]);

  return (
    <>
      <a href={`#${MAIN_CONTENT_ID}`} className={styles.skipLink}>
        Skip to Content
      </a>
      {showTopBar ? (
        <TopBar
          variant={config.topBar}
          desktopVariant={config.topBarDesktop}
          brand={
            <Link href="/" aria-label="Nessi — Home" className={styles.brandLink}>
              <LogoFull className={styles.logo} aria-hidden="true" />
            </Link>
          }
          primaryNav={<PrimaryNav items={items} />}
          search={<SiteSearch />}
          actions={
            <>
              <CartIcon tone="light" />
              <AccountTrigger />
              {/* Sell sits with the actions, not inside nav[Primary]: it creates a listing
                  rather than going anywhere, and moving it out is what lets the nav centre
                  on the bar. Last in the row so the CTA terminates the reading line.
                  lg-only — below that the BottomTabBar's FAB is the Sell entry point. */}
              <div className={styles.sellAction}>
                <SellFab
                  variant="pill"
                  onClick={(event) => onSell(event.currentTarget)}
                  busy={busy}
                />
              </div>
            </>
          }
          detail={detail}
          brandBack={brandBack}
        />
      ) : null}
      <OnboardingBanner />
      <SessionEffects />
      <Suspense fallback={null}>
        <AuthQueryListener />
      </Suspense>
      <main
        id={MAIN_CONTENT_ID}
        tabIndex={-1}
        className={styles.content}
        data-footer={showFooter ? 'true' : undefined}
      >
        {children}
      </main>
      {showFooter ? (
        <div className={styles.footerSlot} data-sell-band={showSellBand ? 'true' : 'false'}>
          {footer}
        </div>
      ) : null}
      <BottomTabBar
        items={items}
        sell={<SellFab onClick={(event) => onSell(event.currentTarget)} busy={busy} />}
        hidden={keyboardOpen || !config.bottomBar}
        inert={anyOverlayOpen}
      />
      <div id={SHELL_BOTTOM_PROBE_ID} aria-hidden="true" className={styles.probe} />
      {/* Sign-in, gate, context and search dialogs: split out and mounted on idle or on open. */}
      <DeferredDialogs />
      {/* test/home-wide-1800: the color study's switcher (lazy, see above). */}
      <ColorSwitcher />
    </>
  );
}
