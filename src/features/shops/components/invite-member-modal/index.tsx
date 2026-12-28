'use client';

import { useState } from 'react';
import Modal from '@/components/layout/modal';
import Button from '@/components/controls/button';
import Input from '@/components/controls/input';
import DialogBody from '@/features/shops/components/dialog-body';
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
            error instanceof Error ? error.message : 'Check your connection and try again.';
          setApiError(message);
        },
      },
    );
  };

  if (unsent) {
    return (
      <Modal isOpen={isOpen} onClose={handleClose} title="Invite Created, Email Not Sent">
        <DialogBody
          actions={
            <>
              <Button variant="light" outline onClick={handleClose}>
                Done
              </Button>
              <Button variant="primary" onClick={async () => setCopied(await copyText(unsent.url))}>
                {copied ? 'Copied' : 'Copy Link'}
              </Button>
            </>
          }
        >
          <p>
            We couldn&apos;t email <strong>{unsent.email}</strong>.{' '}
            {unsent.notified
              ? 'They have a Nessi account, so they will also see the invite in their notifications. '
              : ''}
            Send them this link yourself. It works for 7 days.
          </p>
          <div className={styles.field}>
            <label htmlFor="invite-link" className={styles.label}>
              Invite Link
            </label>
            <input
              id="invite-link"
              className={styles.link}
              type="text"
              readOnly
              value={unsent.url}
              onFocus={(e) => e.currentTarget.select()}
            />
          </div>
          <p className="sr-only" role="status" aria-live="polite">
            {copied ? 'Link copied' : ''}
          </p>
        </DialogBody>
      </Modal>
    );
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Invite a Member">
      <DialogBody
        actions={
          <>
            <Button variant="light" outline onClick={handleClose} disabled={createInvite.isPending}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSubmit} loading={createInvite.isPending}>
              Send Invite
            </Button>
          </>
        }
      >
        <p>We email them a link to join the shop. It works for 7 days.</p>

        <Input
          name="invite-email"
          type="email"
          label="Email Address"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (fieldError) setFieldError(null);
          }}
          placeholder="name@example.com"
          autoComplete="email"
          isRequired
          error={fieldError ?? undefined}
          disabled={createInvite.isPending}
        />

        <RoleSelect
          name="invite-role"
          label="Role"
          roles={roles}
          currentRoleId={roleId}
          onChange={(id) => setRoleId(id)}
          disabled={createInvite.isPending}
        />

        {apiError && (
          <div className={styles.error} role="alert" aria-live="assertive">
            {apiError}
          </div>
        )}
      </DialogBody>
    </Modal>
  );
}
