'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';

/**
 * The pathname the shell draws itself for: its top bar, tabs and menus.
 *
 * Normally `usePathname()`. The 404 document (`app/global-not-found.tsx`) fixes it instead: for an
 * unmatched URL Next renders the server HTML with `usePathname() === '/_not-found'` while the
 * browser reports the URL itself, so a URL such as `/dashboard/typo` drew a brand top bar on the
 * server and the dashboard's "Account" bar in the browser, and React threw hydration error #418.
 * With the pathname fixed, both sides resolve the same shell.
 */
export { NOT_FOUND_PATHNAME } from '@/features/shell/constants';

const ShellPathnameContext = createContext<string | null>(null);

export function ShellPathnameProvider({
  pathname,
  children,
}: {
  pathname: string | null | undefined;
  children: ReactNode;
}) {
  return (
    <ShellPathnameContext.Provider value={pathname ?? null}>
      {children}
    </ShellPathnameContext.Provider>
  );
}

/** The shell's pathname: the fixed one inside a provider, else the router's. */
export function useShellPathname(): string {
  const fixed = useContext(ShellPathnameContext);
  const pathname = usePathname();
  return fixed ?? pathname ?? '/';
}
