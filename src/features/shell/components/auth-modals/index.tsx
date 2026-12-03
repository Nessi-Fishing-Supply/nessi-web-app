'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import BottomSheet from '@/components/layout/bottom-sheet';
import Button from '@/components/controls/button';
import LoginForm from '@/features/auth/components/login-form';
import RegisterForm, { type RegisterStep } from '@/features/auth/components/registration-form';
import { useToast } from '@/components/indicators/toast/context';
import { createClient } from '@/libs/supabase/client';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import useShellStore from '@/features/shell/stores/shell-store';
import type { Continuation } from '@/features/shell/types';
import { getAuthGateCopy, getRegisterTitle } from './gate-copy';
import styles from './auth-modals.module.scss';

// BottomSheet's body deliberately leaves its bottom gutter to the content, and `auth-modals.module.
// scss` is outside this item's ownership, so the gutter is expressed here from the same two tokens
// the sheet's own footer uses. It moves into a `.sheetBody` rule the moment that file is in scope —
// see the handoff note.
const SHEET_BODY_GUTTER = {
  paddingBottom: 'calc(var(--spacing-600) + var(--shell-bottom-safe))',
} as const;

/**
 * The Sign in / Create an account sheet pair, driven by useAuthModalStore and mounted once by the
 * root layout. Runs the post-login continuation: `href` → router.push, `sell` → shell-store
 * pendingSell (consumed by SellEntryController, step 4).
 *
 * DS overlay type #6 — "sign in / join prompt (bottom sheet, contextual icon/title)"
 * (`docs/design/v1/components/extraction.md:419`). These shipped as centered modals until the
 * owner's 2026-09-05 ruling; an auth prompt raised mid-task from a tap belongs at the thumb.
 */
export default function AuthModals() {
  const router = useRouter();
  const { showToast } = useToast();
  const modal = useAuthModalStore.use.modal();
  const inviteToken = useAuthModalStore.use.inviteToken();
  const returnFocusTo = useAuthModalStore.use.returnFocusTo();
  const reason = useAuthModalStore.use.reason();
  const subject = useAuthModalStore.use.subject();
  const close = useAuthModalStore.use.close();
  const switchToLogin = useAuthModalStore.use.switchToLogin();
  const switchToRegister = useAuthModalStore.use.switchToRegister();
  const takeContinuation = useAuthModalStore.use.takeContinuation();
  // A ref, not state: OtpInput calls onInviteAccepted() and then onSuccess() in one
  // synchronous stretch (otp-input/index.tsx:56,62), so a scheduled state update would not be
  // visible to handleRegisterSuccess and the invite branch could never run.
  const inviteAcceptedShopNameRef = useRef<string | null>(null);
  const [registerStep, setRegisterStep] = useState<RegisterStep>('form');

  // BottomSheet does not expose useOverlay's `returnFocusTo`, so the gate's explicit opener is
  // restored here instead. The sheets' own restore runs first (child effects flush before the
  // parent's) and lands on whatever happened to have focus; this one then lands on the element the
  // gate actually handed us. Delete it the day BottomSheet grows the prop — see the handoff note.
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (modal) {
      wasOpenRef.current = true;
      // Snapshotted while open: close() nulls `modal` and `returnFocusTo` in the same set().
      returnFocusRef.current = returnFocusTo ?? null;
      return;
    }
    if (!wasOpenRef.current) return;
    wasOpenRef.current = false;
    const target = returnFocusRef.current;
    returnFocusRef.current = null;
    target?.focus();
  }, [modal, returnFocusTo]);

  const runContinuation = (continuation: Continuation | null) => {
    if (!continuation) return;
    if (continuation.kind === 'href') {
      // Cookies are already written by the @supabase/ssr browser client, so the
      // proxy admits /dashboard/* here.
      router.push(continuation.href);
      return;
    }
    if (continuation.kind === 'run') {
      // The page's closure predates the session, so hand the action the new user's id. The browser
      // client holds the session locally right after sign-in or OTP verification.
      void createClient()
        .auth.getSession()
        .then(({ data }) => {
          if (data.session) continuation.run(data.session.user.id);
        });
      return;
    }
    useShellStore.getState().setPendingSell(true);
  };

  const handleLoginSuccess = () => {
    // Take before close(): close() clears continueWith so a dismissed modal never continues.
    const continuation = takeContinuation();
    close();
    runContinuation(continuation);
  };

  const handleRegisterClose = () => {
    inviteAcceptedShopNameRef.current = null;
    setRegisterStep('form');
    close();
  };

  const handleRegisterSuccess = () => {
    // Read-and-clear: the accepted shop name is consumed exactly once per registration.
    const acceptedShopName = inviteAcceptedShopNameRef.current;
    inviteAcceptedShopNameRef.current = null;

    if (acceptedShopName) {
      showToast({
        type: 'success',
        message: `You've joined ${acceptedShopName}`,
        description: 'You now have access to this shop.',
      });
      close(); // any continuation is discarded — the invite flow owns the destination
      router.push('/dashboard');
      return;
    }

    if (inviteToken) {
      // Invite was present but auto-accept failed
      showToast({
        type: 'error',
        message: 'We couldn’t auto-join the shop.',
        description: 'Try accepting the invite from your dashboard.',
      });
      close();
      return;
    }

    const continuation = takeContinuation();
    setRegisterStep('form');
    close();
    showToast({
      type: 'success',
      message: 'Welcome to Nessi',
      description: 'Your account is ready.',
    });
    runContinuation(continuation);
  };

  const copy = getAuthGateCopy(reason, subject);

  return (
    <>
      {/* The sheets stay mounted while closed (inert + visibility:hidden), so each form is rendered
          only while its own sheet is open — a permanently mounted auth form would run its effects
          on every page of the app. The sheet header now carries the title the <h2> used to. */}
      <BottomSheet title={copy.title} isOpen={modal === 'login'} onClose={close}>
        {modal === 'login' && (
          <div style={SHEET_BODY_GUTTER}>
            {copy.description && <p className={styles.reason}>{copy.description}</p>}
            <LoginForm onSuccess={handleLoginSuccess} onClose={close} />
            {/* The create-account switch used to sit opposite the title in the modal's header row. The
                sheet header belongs to BottomSheet, so it becomes what it always was on a phone —
                the secondary action under the primary one. */}
            <div className={styles.modalHeader}>
              <Button variant="dark" outline fullWidth onClick={switchToRegister}>
                Create an account
              </Button>
            </div>
          </div>
        )}
      </BottomSheet>

      <BottomSheet
        title={getRegisterTitle(registerStep)}
        isOpen={modal === 'register'}
        onClose={handleRegisterClose}
      >
        {modal === 'register' && (
          <div style={SHEET_BODY_GUTTER}>
            {copy.description && registerStep === 'form' && (
              <p className={styles.reason}>{copy.description}</p>
            )}
            <RegisterForm
              onSuccess={handleRegisterSuccess}
              onStepChange={setRegisterStep}
              onSwitchToLogin={switchToLogin}
              inviteToken={inviteToken ?? undefined}
              onInviteAccepted={(data) => {
                inviteAcceptedShopNameRef.current = data.shopName;
              }}
            />
          </div>
        )}
      </BottomSheet>
    </>
  );
}
