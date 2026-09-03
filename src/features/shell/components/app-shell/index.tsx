'use client';

import React, { Suspense, useEffect } from 'react';
import Navbar from '@/components/navigation/navbar';
import OnboardingBanner from '@/components/navigation/onboarding-banner';
import BottomTabBar from '@/components/navigation/bottom-tab-bar';
import SellFab from '@/components/navigation/sell-fab';
import SearchOverlay from '@/features/listings/components/search-overlay';
import { MAIN_CONTENT_ID, SHELL_BOTTOM_PROBE_ID } from '@/features/shared/constants/dom-ids';
import AuthModals from '@/features/shell/components/auth-modals';
import AuthQueryListener from '@/features/shell/components/auth-query-listener';
import ContextSheet from '@/features/shell/components/context-sheet';
import SellEntryController from '@/features/shell/components/sell-entry-controller';
import SessionEffects from '@/features/shell/components/session-effects';
import {
  BODY_CLASS_BOTTOM_BAR,
  BODY_CLASS_TOP_BAR,
  BODY_CLASS_TOP_BAR_DESKTOP,
} from '@/features/shell/constants';
import { useKeyboardOpen } from '@/features/shell/hooks/use-keyboard-open';
import { useSellEntry } from '@/features/shell/hooks/use-sell-entry';
import { useShellConfig } from '@/features/shell/hooks/use-shell-config';
import { useTabItems } from '@/features/shell/hooks/use-tab-items';
import useShellStore, { selectAnyShellOverlayOpen } from '@/features/shell/stores/shell-store';
import styles from './app-shell.module.scss';

export interface AppShellProps {
  children: React.ReactNode;
}

/**
 * Composition only. Owns the skip link, the header slot (the legacy Navbar until step 7 swaps
 * in TopBar), the ONE `main#main-content`, the BottomTabBar, the inset probe and every
 * shell-level dialog. Body classes are toggled from the route registry so the step-1
 * `--shell-bottom-inset` / `--shell-top-inset` tokens resolve per route.
 */
export default function AppShell({ children }: AppShellProps) {
  const config = useShellConfig();
  const items = useTabItems();
  const { onSell, busy } = useSellEntry();
  const keyboardOpen = useKeyboardOpen();
  const anyOverlayOpen = useShellStore(selectAnyShellOverlayOpen);
  const searchOverlayOpen = useShellStore.use.searchOverlayOpen();
  const closeSearch = useShellStore.use.closeSearch();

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
        Skip to content
      </a>
      <Navbar />
      <OnboardingBanner />
      <SessionEffects />
      <Suspense fallback={null}>
        <AuthQueryListener />
      </Suspense>
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className={styles.content}>
        {children}
      </main>
      <BottomTabBar
        items={items}
        sell={<SellFab onClick={(event) => onSell(event.currentTarget)} busy={busy} />}
        hidden={keyboardOpen || !config.bottomBar}
        inert={anyOverlayOpen}
      />
      <div id={SHELL_BOTTOM_PROBE_ID} aria-hidden="true" className={styles.probe} />
      <AuthModals />
      <SellEntryController />
      <ContextSheet />
      <SearchOverlay isOpen={searchOverlayOpen} onClose={closeSearch} />
    </>
  );
}
