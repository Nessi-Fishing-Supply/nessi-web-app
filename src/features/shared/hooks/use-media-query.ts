import { useCallback, useSyncExternalStore } from 'react';

/** The shell's "desktop" breakpoint — mirrors `@include breakpoint(lg)` in src/styles/mixins/breakpoints.scss. */
export const LG_MEDIA_QUERY = '(min-width: 1024px)';

const getServerSnapshot = () => false;

/**
 * Reactive `window.matchMedia(query).matches`; `false` on the server.
 * For event handlers and logic only — never to choose markup during render
 * (breakpoint-dependent markup is CSS-toggled; see src/styles/AGENTS.md).
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    [query],
  );
  const getSnapshot = useCallback(() => window.matchMedia(query).matches, [query]);

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
