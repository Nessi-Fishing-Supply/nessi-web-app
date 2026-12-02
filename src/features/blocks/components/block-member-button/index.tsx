'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { HiOutlineBan } from 'react-icons/hi';
import ConfirmationDialog from '@/components/layout/confirmation-dialog';
import { useToast } from '@/components/indicators/toast/context';
import { blockMember } from '@/features/messaging/services/blocks';
import styles from './block-member-button.module.scss';

interface BlockMemberButtonProps {
  memberId: string;
  /** First name, as the conversation shows it. */
  name: string;
}

/**
 * Block the other person in a conversation. Quiet until used — a text button with the error
 * ink — and it asks first. The way back is Account → Blocked members, which the toast names.
 */
export default function BlockMemberButton({ memberId, name }: BlockMemberButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const block = useMutation({
    mutationFn: () => blockMember(memberId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blocks'] });
      queryClient.invalidateQueries({ queryKey: ['messages'] });
      showToast({
        type: 'success',
        message: `You blocked ${name}`,
        description: 'Undo it any time from Account, Blocked members.',
      });
    },
    onError: () => {
      showToast({ type: 'error', message: `Could not block ${name}`, description: 'Try again.' });
    },
  });

  return (
    <>
      <button
        type="button"
        className={styles.button}
        onClick={() => setIsOpen(true)}
        disabled={block.isPending}
        aria-busy={block.isPending}
      >
        <HiOutlineBan aria-hidden="true" />
        Block {name}
      </button>
      <ConfirmationDialog
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onConfirm={() => {
          setIsOpen(false);
          block.mutate();
        }}
        title={`Block ${name}?`}
        message={`${name} won't be able to message you, see your profile or listings, or buy from you.`}
        confirmLabel="Block"
        cancelLabel="Cancel"
        variant="destructive"
      />
    </>
  );
}
