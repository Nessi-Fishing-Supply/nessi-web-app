'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import { useDeferredMount } from '@/features/shell/hooks/use-deferred-mount';

/*
 * Every dialog the shell owns, split out of the shared first-load bundle (audit P-9: there was no
 * code splitting anywhere, and the login and register forms, validation, the search overlay and
 * the sheets shipped to every page). Each is closed on first paint, so each renders nothing
 * until `useDeferredMount` says to: after the browser goes idle, the moment its store says it is
 * opening, or the moment a trigger for it shows intent (below). `ssr: false` because none of them
 * has server markup (they portal into #modal-root).
 */
const LOADERS = {
  auth: () => import('@/features/shell/components/auth-modals'),
  sell: () => import('@/features/shell/components/sell-entry-controller'),
  context: () => import('@/features/shell/components/context-sheet'),
  search: () => import('@/features/listings/components/search-overlay'),
} as const;

export type ShellDialog = keyof typeof LOADERS;

// Inline `import()`s, as `next/dynamic` expects; the bundler gives each module one chunk, so
// `LOADERS` above warms the very chunk these render from.
const AuthModals = dynamic(() => import('@/features/shell/components/auth-modals'), {
  ssr: false,
});
const SellEntryController = dynamic(
  () => import('@/features/shell/components/sell-entry-controller'),
  { ssr: false },
);
const ContextSheet = dynamic(() => import('@/features/shell/components/context-sheet'), {
  ssr: false,
});
const SearchOverlay = dynamic(() => import('@/features/listings/components/search-overlay'), {
  ssr: false,
});

const INTENT_EVENTS = ['pointerover', 'focusin', 'touchstart'] as const;

/**
 * The dialogs a trigger can open, from `data-preload-dialog="auth sell"` on it or an ancestor.
 * Exported for tests.
 */
export function dialogsForTarget(target: EventTarget | null): ShellDialog[] {
  if (!(target instanceof Element)) return [];
  const value = target.closest('[data-preload-dialog]')?.getAttribute('data-preload-dialog');
  if (!value) return [];
  return value.split(/\s+/).filter((name): name is ShellDialog => name in LOADERS);
}

/**
 * Opening a dialog never waits on its code: when a pointer enters, focus lands on, or a finger
 * touches a trigger marked `data-preload-dialog`, its chunk starts loading and the dialog mounts
 * (closed), before the click arrives. One delegated listener for the whole app; it removes
 * itself once every dialog is mounted.
 */
function useIntentPreload(): Set<ShellDialog> {
  const [wanted, setWanted] = useState<Set<ShellDialog>>(() => new Set());
  const done = wanted.size === Object.keys(LOADERS).length;

  useEffect(() => {
    if (done) return;
    const onIntent = (event: Event) => {
      const dialogs = dialogsForTarget(event.target);
      if (dialogs.length === 0) return;
      for (const name of dialogs) void LOADERS[name]();
      setWanted((prev) =>
        dialogs.every((name) => prev.has(name)) ? prev : new Set([...prev, ...dialogs]),
      );
    };
    for (const type of INTENT_EVENTS) {
      document.addEventListener(type, onIntent, { capture: true, passive: true });
    }
    return () => {
      for (const type of INTENT_EVENTS) {
        document.removeEventListener(type, onIntent, { capture: true });
      }
    };
  }, [done]);

  return wanted;
}

export default function DeferredDialogs() {
  const authOpen = useAuthModalStore((state) => state.modal !== null);
  // The gate sheet, the seller onboarding modal, and a sell tap waiting to continue after sign-in.
  const sellOpen = useShellStore(
    (state) => state.gate !== null || state.sellerOnboardingOpen || state.pendingSell,
  );
  const contextOpen = useShellStore.use.contextSheetOpen();
  const searchOpen = useShellStore.use.searchOverlayOpen();
  const closeSearch = useShellStore.use.closeSearch();
  const intent = useIntentPreload();

  const auth = useDeferredMount(authOpen || intent.has('auth'));
  const sell = useDeferredMount(sellOpen || intent.has('sell'));
  const context = useDeferredMount(contextOpen || intent.has('context'));
  const search = useDeferredMount(searchOpen || intent.has('search'));

  return (
    <>
      {auth ? <AuthModals /> : null}
      {sell ? <SellEntryController /> : null}
      {context ? <ContextSheet /> : null}
      {search ? <SearchOverlay isOpen={searchOpen} onClose={closeSearch} /> : null}
    </>
  );
}
