'use client';

import React, { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HiX, HiArrowRight } from 'react-icons/hi';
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

export default function OnboardingBanner() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { data: member, isLoading: memberLoading } = useMember(user?.id ?? '', !!user);
  const isDismissed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const pathname = usePathname();

  // Don't show on the onboarding page itself
  if (pathname === '/onboarding') return null;

  // Don't show while loading, if not authenticated, or if dismissed this session
  if (authLoading || memberLoading || !isAuthenticated || isDismissed) return null;

  // Don't show if onboarding is already complete
  if (member?.onboarding_completed_at) return null;

  return (
    <div className={styles.banner} role="status" aria-live="polite">
      <p className={styles.text}>
        Your profile is incomplete.{' '}
        <Link href="/onboarding" className={styles.link}>
          Complete your profile <HiArrowRight aria-hidden="true" />
        </Link>
      </p>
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
