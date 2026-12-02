'use client';

import { useState } from 'react';
import Modal from '@/components/layout/modal';
import Button from '@/components/controls/button';
import RoleSelect from '@/features/shops/components/role-select';
import { useCreateInvite } from '@/features/shops/hooks/use-shop-invites';
import { validateInviteInput } from '@/features/shops/validations/invite';
import { DEFAULT_ROLE_ID } from '@/features/shops/constants/roles';
import type { ShopRole } from '@/features/shops/types/permissions';
import { copyText } from '@/features/shops/utils/copy-text';
import styles from './invite-member-modal.module.scss';

interface InviteMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  shopId: string;
  roles: ShopRole[];
  /** The invite went out by email; the parent closes the modal and confirms. */
  onSuccess: (email: string) => void;
}

export default function InviteMemberModal({
  isOpen,
  onClose,
  shopId,
  roles,
  onSuccess,
}: InviteMemberModalProps) {
  const [email, setEmail] = useState('');
  const [roleId, setRoleId] = useState<string>(DEFAULT_ROLE_ID);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  // Set when the invite was created but its email did not go: the link is handed to the owner.
  const [unsent, setUnsent] = useState<{ email: string; url: string; notified: boolean } | null>(
    null,
  );
  const [copied, setCopied] = useState(false);

  const createInvite = useCreateInvite();

  const resetForm = () => {
    setEmail('');
    setRoleId(DEFAULT_ROLE_ID);
    setFieldError(null);
    setApiError(null);
    setUnsent(null);
    setCopied(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = () => {
    setApiError(null);

    const validationError = validateInviteInput({ email, roleId });
    if (validationError) {
      setFieldError(validationError);
      return;
    }

    setFieldError(null);

    createInvite.mutate(
      { shopId, email, roleId },
      {
        onSuccess: (result) => {
          if (result.emailSent) {
            resetForm();
            onSuccess(email);
            return;
          }
          setUnsent({ email, url: result.inviteUrl, notified: !!result.notified });
        },
        onError: (error) => {
          const message =
            error instanceof Error ? error.message : 'Something went wrong. Please try again.';
          setApiError(message);
        },
      },
    );
  };

  const hasError = !!fieldError || !!apiError;
  const errorMessage = fieldError ?? apiError;

  if (unsent) {
    return (
      <Modal isOpen={isOpen} onClose={handleClose} ariaLabel="Share the invite link">
        <div className={styles.content}>
          <h2 className={styles.title}>Invite created, email not sent</h2>
          <p className={styles.description}>
            We couldn&apos;t email <strong>{unsent.email}</strong>.{' '}
            {unsent.notified
              ? 'They have a Nessi account, so they will also see the invite in their notifications. '
              : ''}
            Send them this link yourself. It works for 7 days.
          </p>
          <div className={styles.field}>
            <label htmlFor="invite-link" className={styles.label}>
              Invite link
            </label>
            <input
              id="invite-link"
              className={styles.input}
              type="text"
              readOnly
              value={unsent.url}
              onFocus={(e) => e.currentTarget.select()}
            />
          </div>
          <p className="sr-only" role="status" aria-live="polite">
            {copied ? 'Link copied' : ''}
          </p>
          <div className={styles.actions}>
            <Button variant="ghost" onClick={handleClose}>
              Done
            </Button>
            <Button variant="primary" onClick={async () => setCopied(await copyText(unsent.url))}>
              {copied ? 'Copied' : 'Copy link'}
            </Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} ariaLabel="Invite a member to this shop">
      <div className={styles.content}>
        <h2 className={styles.title}>Invite a member</h2>
        <p className={styles.description}>
          Enter the email address of the person you want to invite and select a role for them.
        </p>

        <div className={styles.field}>
          <label htmlFor="invite-email" className={styles.label}>
            Email address
          </label>
          <input
            id="invite-email"
            type="email"
            className={`${styles.input}${hasError && fieldError ? ` ${styles.inputError}` : ''}`}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldError) setFieldError(null);
            }}
            placeholder="member@example.com"
            autoComplete="email"
            aria-required="true"
            aria-describedby={hasError && fieldError ? 'invite-email-error' : undefined}
            aria-invalid={!!fieldError || undefined}
            disabled={createInvite.isPending}
          />
          {fieldError && (
            <p
              id="invite-email-error"
              className={styles.errorMessage}
              role="alert"
              aria-live="assertive"
            >
              {fieldError}
            </p>
          )}
        </div>

        <div className={styles.field}>
          <label className={styles.label}>Role</label>
          <RoleSelect
            roles={roles}
            currentRoleId={roleId}
            onChange={(id) => setRoleId(id)}
            disabled={createInvite.isPending}
            ariaLabel="Role for invited member"
          />
        </div>

        {apiError && (
          <p className={styles.errorMessage} role="alert" aria-live="assertive">
            {errorMessage}
          </p>
        )}

        <div className={styles.actions}>
          <Button variant="ghost" onClick={handleClose} disabled={createInvite.isPending}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            loading={createInvite.isPending}
            disabled={createInvite.isPending}
          >
            Send invite
          </Button>
        </div>
      </div>
    </Modal>
  );
}
