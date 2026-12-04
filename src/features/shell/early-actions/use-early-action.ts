'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import type { EarlyActionName, EarlyActionState } from './capture-script';

type EarlyWindow = Window & { __nessiEarly?: EarlyActionState };

function earlyState(): EarlyActionState | null {
  if (typeof window === 'undefined') return null;
  return (window as EarlyWindow).__nessiEarly ?? null;
}

/** The key a control is marked with: `<name>:<id>`, e.g. `make-offer:<listing id>`. */
export function earlyActionKey(name: EarlyActionName, id: string): string {
  return `${name}:${id}`;
}

/**
 * Take the early tap recorded for `key`, if there is one. True exactly once, and only while the
 * tap is fresh and was made on this page. Taking it also marks the key live, so the capture
 * script stops recording it (the island handles its own taps now).
 */
export function takeEarlyAction(key: string, now: number = Date.now()): boolean {
  const state = earlyState();
  if (!state) return false;
  state.live[key] = true;
  const rec = state.rec;
  if (!rec || rec.key !== key) return false;
  const fresh =
    now - rec.at <= state.maxAge && rec.path === window.location.pathname + window.location.search;
  state.clear();
  return fresh;
}

/** The island has gone: a later server paint of the same control may record again. */
function releaseEarlyAction(key: string) {
  const state = earlyState();
  if (state) delete state.live[key];
}

/**
 * Drop a record for `key` because the island handled the tap itself — the moment between
 * hydration and the marker's removal, when both the capture script and React see one tap.
 */
export function discardEarlyAction(key: string) {
  const state = earlyState();
  if (state?.rec?.key === key) state.clear();
}

/**
 * Wire a control into early-action replay. Spread `earlyActionProps` on the control (it carries
 * the marker only in the server paint and the hydrating render), and call `discard()` at the top
 * of the control's own click handler. On mount, a tap recorded before hydration runs `replay`
 * once. Pass `null` as the key for a control that must never replay.
 */
export function useEarlyAction(key: string | null, replay: () => void) {
  const mounted = useIsMounted();
  const replayRef = useRef(replay);

  useEffect(() => {
    replayRef.current = replay;
  });

  useEffect(() => {
    if (!key) return;
    if (takeEarlyAction(key)) replayRef.current();
    return () => releaseEarlyAction(key);
  }, [key]);

  const discard = useCallback(() => {
    if (key) discardEarlyAction(key);
  }, [key]);
  const marked = !!key && !mounted;

  return useMemo(
    () => ({
      earlyActionProps: marked ? ({ 'data-early-action': key } as Record<string, string>) : {},
      discard,
    }),
    [discard, key, marked],
  );
}
