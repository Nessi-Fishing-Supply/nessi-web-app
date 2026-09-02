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
  className?: string;
};

export default function MessageButton({
  participantId,
  participantName,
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
        message: 'Something went wrong',
        description: 'Please try again.',
        type: 'error',
      });
    },
  });

  const handleClick = useCallback(() => {
    if (!isAuthenticated || !user) {
      // The login modal is the gate (never a toast). The user stays on this page and can tap
      // Message again once signed in, so no continuation is recorded.
      useAuthModalStore.getState().openLogin();
      return;
    }

    mutate({
      type: 'direct',
      participantIds: [user.id, participantId],
      roles: ['initiator', 'recipient'],
    });
  }, [isAuthenticated, user, participantId, mutate]);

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
