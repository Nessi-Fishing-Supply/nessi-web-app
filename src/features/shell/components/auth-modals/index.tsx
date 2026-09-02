'use client';

import { useRef } from 'react';
import { useRouter } from 'next/navigation';
import Modal from '@/components/layout/modal';
import Button from '@/components/controls/button';
import LoginForm from '@/features/auth/components/login-form';
import RegisterForm from '@/features/auth/components/registration-form';
import { useToast } from '@/components/indicators/toast/context';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import useShellStore from '@/features/shell/stores/shell-store';
import type { Continuation } from '@/features/shell/types';
import styles from './auth-modals.module.scss';

/**
 * The Login / Register Modal pair, driven by useAuthModalStore and mounted once
 * by the root layout. Runs the post-login continuation: `href` → router.push,
 * `sell` → shell-store pendingSell (consumed by SellEntryController, step 4).
 */
export default function AuthModals() {
  const router = useRouter();
  const { showToast } = useToast();
  const modal = useAuthModalStore.use.modal();
  const inviteToken = useAuthModalStore.use.inviteToken();
  const returnFocusTo = useAuthModalStore.use.returnFocusTo();
  const close = useAuthModalStore.use.close();
  const switchToLogin = useAuthModalStore.use.switchToLogin();
  const switchToRegister = useAuthModalStore.use.switchToRegister();
  const takeContinuation = useAuthModalStore.use.takeContinuation();
  // A ref, not state: OtpInput calls onInviteAccepted() and then onSuccess() in one
  // synchronous stretch (otp-input/index.tsx:56,62), so a scheduled state update would not be
  // visible to handleRegisterSuccess and the invite branch could never run.
  const inviteAcceptedShopNameRef = useRef<string | null>(null);

  const runContinuation = (continuation: Continuation | null) => {
    if (!continuation) return;
    if (continuation.kind === 'href') {
      // Cookies are already written by the @supabase/ssr browser client, so the
      // proxy admits /dashboard/* here.
      router.push(continuation.href);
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
    close();
  };

  const handleRegisterSuccess = () => {
    // Read-and-clear: the accepted shop name is consumed exactly once per registration.
    const acceptedShopName = inviteAcceptedShopNameRef.current;
    inviteAcceptedShopNameRef.current = null;

    if (acceptedShopName) {
      showToast({
        type: 'success',
        message: `You've joined ${acceptedShopName}!`,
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
        message: "We couldn't auto-join the shop.",
        description: 'Try accepting the invite from your dashboard.',
      });
      close();
      return;
    }

    const continuation = takeContinuation();
    close();
    showToast({
      type: 'success',
      message: 'Welcome to Nessi!',
      description: 'Your account is ready.',
    });
    runContinuation(continuation);
  };

  return (
    <>
      <Modal
        isOpen={modal === 'login'}
        onClose={close}
        ariaLabelledBy="login-title"
        returnFocusTo={returnFocusTo}
      >
        <div className={styles.modalHeader}>
          <h2 id="login-title">Log In</h2>
          <Button style="dark" round outline onClick={switchToRegister}>
            Register
          </Button>
        </div>
        <LoginForm onSuccess={handleLoginSuccess} onClose={close} />
      </Modal>

      <Modal
        isOpen={modal === 'register'}
        onClose={handleRegisterClose}
        ariaLabelledBy="register-title"
        returnFocusTo={returnFocusTo}
      >
        <h2 id="register-title">Create Your Account</h2>
        <RegisterForm
          onSuccess={handleRegisterSuccess}
          onSwitchToLogin={switchToLogin}
          inviteToken={inviteToken ?? undefined}
          onInviteAccepted={(data) => {
            inviteAcceptedShopNameRef.current = data.shopName;
          }}
        />
      </Modal>
    </>
  );
}
