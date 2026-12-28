'use client';

import { useState } from 'react';
import Button from '@/components/controls/button';
import { useToast } from '@/components/indicators/toast/context';
import Modal from '@/components/layout/modal';
import SettingsSection from '@/components/layout/settings-section';
import ChangeEmailForm from '@/features/auth/components/change-email-form';
import { useAuth } from '@/features/auth/context';
import { useLogout } from '@/features/shell/hooks/use-logout';
import styles from './account-access.module.scss';

/**
 * How the member signs in: the email on the account (with the dialog that changes it) and
 * signing out. The email used to sit in the profile card and again at the page's foot.
 */
export default function AccountAccess() {
  const { user } = useAuth();
  const { showToast } = useToast();
  // Single sign-out implementation: context reset + signingOut flag + hard redirect
  const signOut = useLogout();
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);

  const currentEmail = user?.email ?? '';

  const handleEmailChangeSuccess = () => {
    setIsEmailModalOpen(false);
    showToast({
      message: 'Email Updated',
      description: 'Your email address has been changed.',
      type: 'success',
      duration: 3000,
    });
  };

  return (
    <SettingsSection id="sign-in" title="Sign-In">
      <div className={styles.row}>
        <div className={styles.text}>
          <p className={styles.label}>Signed In As</p>
          <p className={styles.value}>{currentEmail}</p>
        </div>
        <div className={styles.actions}>
          <Button
            variant="light"
            outline
            size="sm"
            onClick={() => setIsEmailModalOpen(true)}
            ariaLabel="Change Email Address"
          >
            Change Email
          </Button>
          <Button variant="light" outline size="sm" onClick={signOut}>
            Sign Out
          </Button>
        </div>
      </div>

      <Modal
        isOpen={isEmailModalOpen}
        onClose={() => setIsEmailModalOpen(false)}
        ariaLabel="Change Email Address"
      >
        <ChangeEmailForm currentEmail={currentEmail} onSuccess={handleEmailChangeSuccess} />
      </Modal>
    </SettingsSection>
  );
}
