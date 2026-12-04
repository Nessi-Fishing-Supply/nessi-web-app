'use client';

import { useEffect, useState } from 'react';

/** The longest a closed dialog waits for an idle moment before it mounts anyway. */
export const DEFERRED_MOUNT_TIMEOUT_MS = 2500;

/**
 * Whether a lazily loaded shell dialog should be mounted yet.
 *
 * The shell's dialogs (sign-in, the gate sheet, the context sheet, the search overlay) are
 * closed on every first paint, so their code is split out of the shared bundle and mounted only
 * once the browser is idle after load (audit P-9): off the critical path for LCP and out of
 * hydration. A dialog opened before then (a `?login=true` link, a tap during load) mounts at
 * once. Once mounted it stays mounted, so its close animation and focus restoration run as
 * before.
 */
export function useDeferredMount(open: boolean): boolean {
  const [idle, setIdle] = useState(false);
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);

  useEffect(() => {
    if (idle) return;
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(() => setIdle(true), {
        timeout: DEFERRED_MOUNT_TIMEOUT_MS,
      });
      return () => window.cancelIdleCallback(handle);
    }
    const timer = setTimeout(() => setIdle(true), DEFERRED_MOUNT_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [idle]);

  return idle || opened;
}
