'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/features/auth/context';
import { useToast } from '@/components/indicators/toast/context';
import { useCreateThread } from '@/features/messaging/hooks/use-create-thread';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import styles from './message-button.module.scss';

type MessageButtonProps = {
  participantId: string;
  participantName: string;
  /** Messaging a shop: the conversation is with the shop (its name and avatar), via its owner. */
  shopId?: string;
  className?: string;
};

export default function MessageButton({
  participantId,
  participantName,
  shopId,
  className,
}: MessageButtonProps) {
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const { mutate, isPending } = useCreateThread({
    onSuccess: (thread) => {
      router.push(`/dashboard/messages/${thread.id}`);
    },
    onError: () => {
      showToast({
        message: 'Couldn’t open the conversation',
        description: 'Check your connection and try again.',
        type: 'error',
      });
    },
  });

  const handleClick = useCallback(() => {
    if (!isAuthenticated || !user) {
      // The sign-in dialog is the gate (never a toast). After sign-in the thread opens, using the
      // new session's id because this closure still holds the guest.
      useAuthModalStore.getState().openLogin({
        reason: 'message-seller',
        subject: participantName,
        continueWith: {
          kind: 'run',
          run: (userId) =>
            mutate({
              type: 'direct',
              participantIds: [userId, participantId],
              roles: ['initiator', 'recipient'],
              shopId,
            }),
        },
      });
      return;
    }

    mutate({
      type: 'direct',
      participantIds: [user.id, participantId],
      roles: ['initiator', 'recipient'],
      shopId,
    });
  }, [isAuthenticated, user, participantId, participantName, shopId, mutate]);

  const buttonClassName = [styles.button, styles.sm].filter(Boolean).join(' ');

  return (
    <button
      type="button"
      className={[buttonClassName, className].filter(Boolean).join(' ')}
      onClick={handleClick}
      disabled={isPending}
      aria-label={`Message ${participantName}`}
      aria-busy={isPending}
    >
      Message
    </button>
  );
}
