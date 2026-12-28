import { useEffect } from 'react';
import useShellStore from '@/features/shell/stores/shell-store';

/**
 * Drops the footer's "Got gear that deserves another season?" band while `suppress` is true.
 *
 * For the cases the route registry cannot express because they depend on what the page found, not
 * where it is — a search that matched nothing, where the visitor is already at a dead end and a
 * pitch to sell is a non-sequitur. Anything decided by the URL alone belongs in `SHELL_ROUTES`
 * (`sellBand: false`). Released on unmount, so it can never outlive the page that asked.
 */
export function useSuppressSellBand(suppress: boolean): void {
  useEffect(() => {
    if (!suppress) return;
    useShellStore.getState().setSellBandSuppressed(true);
    return () => useShellStore.getState().setSellBandSuppressed(false);
  }, [suppress]);
}
