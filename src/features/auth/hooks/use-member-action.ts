'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/features/auth/context';

/** How long a tap may wait on the session before its control shows busy. */
export const MEMBER_ACTION_BUSY_DELAY_MS = 300;

export interface MemberActionHandlers {
  /**
   * The visitor is signed in. `deferred` is true when the tap came before the session was known:
   * state the component read for a member (saved, following) was not loaded at tap time, so the
   * action should decide from fresh server state rather than this render's closure.
   */
  member: (userId: string, info: { deferred: boolean }) => void;
  /** The visitor is known to be a guest: open the sign-in dialog or gate, with `continueWith`. */
  guest: () => void;
}

export interface MemberAction {
  /** Run a member-only action, or gate it — once the session is known. */
  run: (handlers: MemberActionHandlers) => void;
  /** A tap is waiting on the session and has waited longer than a moment. */
  busy: boolean;
}

/**
 * Every member-only control (Save, Follow, Message, Make an offer, Add to cart, …) goes through
 * this. `AuthProvider` reads the session on the client after hydration, so for a moment after the
 * page becomes interactive `isAuthenticated` is false for everyone. Treating that as "guest" sent
 * signed-in members to the sign-in sheet. Here, "not known yet" is its own state: the tap is held
 * until the session resolves, then runs as the member or opens the gate — exactly once. A second
 * tap while waiting replaces the first; unmounting drops it.
 */
export function useMemberAction(): MemberAction {
  const { user, isLoading } = useAuth();
  const pending = useRef<MemberActionHandlers | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setSlow(true), MEMBER_ACTION_BUSY_DELAY_MS);
    return () => clearTimeout(timer);
  }, [waiting]);

  useEffect(() => {
    if (isLoading) return;
    const handlers = pending.current;
    if (!handlers) return;
    pending.current = null;
    setWaiting(false);
    setSlow(false);
    if (user) handlers.member(user.id, { deferred: true });
    else handlers.guest();
  }, [isLoading, user]);

  useEffect(
    () => () => {
      pending.current = null;
    },
    [],
  );

  const run = useCallback(
    (handlers: MemberActionHandlers) => {
      if (isLoading) {
        pending.current = handlers;
        setWaiting(true);
        return;
      }
      if (user) handlers.member(user.id, { deferred: false });
      else handlers.guest();
    },
    [isLoading, user],
  );

  return { run, busy: waiting && slow };
}
