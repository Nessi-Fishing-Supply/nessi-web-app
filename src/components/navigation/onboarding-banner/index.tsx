'use client';

import React, { useSyncExternalStore } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { HiX } from 'react-icons/hi';
import InlineBanner from '@/components/indicators/inline-banner';
import { useAuth } from '@/features/auth/context';
import { useMember } from '@/features/members/hooks/use-member';
import styles from './onboarding-banner.module.scss';

/** Session-scoped dismissal. Key inherited from the retired NotificationBar. */
const DISMISS_KEY = 'nessi-onboarding-dismissed';
const DISMISS_EVENT = 'nessi:onboarding-dismissed';

function subscribe(callback: () => void) {
  window.addEventListener(DISMISS_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(DISMISS_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

function getSnapshot() {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === 'true';
  } catch {
    return false;
  }
}

function getServerSnapshot() {
  return false;
}

function dismiss() {
  try {
    sessionStorage.setItem(DISMISS_KEY, 'true');
  } catch {
    // Storage unavailable (private mode quota, disabled storage): nothing to persist.
  }
  window.dispatchEvent(new Event(DISMISS_EVENT));
}

/**
 * The onboarding nudge that rides above every route in the app shell.
 *
 * This used to be a third, hand-rolled banner anatomy — centered text, no icon, an
 * underlined inline link with an arrow — alongside InlineBanner and ErrorState's banner
 * variant. The DS has exactly ONE inline banner, so the message itself is now an
 * InlineBanner: its 16px icon (info, not warning: this is a friendly nudge, nothing is wrong), its 13px semibold title, its 44px pill action and
 * its live-region derivation. This file contributes only the two things InlineBanner is
 * deliberately not: a full-bleed chrome shell (no radius, no side borders, a hairline
 * rule under it) and the session dismissal.
 *
 * The dismissal stays even though the DS says an inline banner is "not dismissible unless
 * action taken" — it is nav chrome the owner shipped deliberately, and it sits OUTSIDE the
 * live region so the announcement is the nudge, not "dismiss reminder, button".
 *
 * `announce="polite"` rather than the warning variant's assertive default: this is a
 * persistent strip that appears once the member row resolves, so it should wait for a
 * pause rather than interrupt. The account hub's copy of the same nudge uses "none"
 * because it is inert page content; this one genuinely appears after an async fetch.
 */
export default function OnboardingBanner() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { data: member, isLoading: memberLoading } = useMember(user?.id ?? '', !!user);
  const isDismissed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const pathname = usePathname();
  const router = useRouter();

  // Don't show on the onboarding page itself
  if (pathname === '/onboarding') return null;

  // Don't show while loading, if not authenticated, or if dismissed this session
  if (authLoading || memberLoading || !isAuthenticated || isDismissed) return null;

  // Don't show if onboarding is already complete
  if (member?.onboarding_completed_at) return null;

  return (
    // Under the top bar: the phone toast stack starts below it (ToastProvider, PAGE_TOP_BANNER_ATTR).
    <div className={styles.shell} data-page-top-banner="">
      <InlineBanner
        className={styles.banner}
        variant="info"
        announce="polite"
        title="Finish setting up your profile"
        action={{ label: 'Continue setup', onClick: () => router.push('/onboarding') }}
      />
      <button
        type="button"
        className={styles.close}
        onClick={dismiss}
        aria-label="Dismiss profile completion reminder"
      >
        <HiX aria-hidden="true" />
      </button>
    </div>
  );
}
