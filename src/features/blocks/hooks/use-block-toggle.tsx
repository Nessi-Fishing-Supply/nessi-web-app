'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import ConfirmationDialog from '@/components/layout/confirmation-dialog';
import { useToast } from '@/components/indicators/toast/context';
import { useAuth } from '@/features/auth/context';
import { blockMember } from '@/features/messaging/services/blocks';
import { useBlockedMembers, useUnblockMember } from '@/features/blocks/hooks/use-blocked-members';
import { blockEffectSentence } from '@/features/blocks/utils/block-copy';

/**
 * Block or unblock one member, from wherever the member is named (a conversation's menu, their
 * profile). Blocking asks first and says what it does; unblocking is immediate, with a toast.
 * Render `dialog` once beside the trigger.
 */
export function useBlockToggle({ memberId, name }: { memberId: string; name: string }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [isConfirming, setIsConfirming] = useState(false);
  const { data: blocked } = useBlockedMembers();
  const isBlocked = (blocked ?? []).some((b) => b.blocked_id === memberId);

  const block = useMutation({
    mutationFn: () => blockMember(memberId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blocks'] });
      queryClient.invalidateQueries({ queryKey: ['messages'] });
      showToast({
        type: 'success',
        message: `You blocked ${name}`,
        description: 'Undo it any time from Account settings, Blocked members.',
      });
    },
    onError: () => {
      showToast({ type: 'error', message: `Could not block ${name}`, description: 'Try again.' });
    },
  });

  const unblock = useUnblockMember();

  function toggle() {
    if (isBlocked) {
      unblock.mutate(memberId, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ['messages'] });
          showToast({
            type: 'success',
            message: `You unblocked ${name}`,
            description: 'They can message you and see your gear again.',
          });
        },
        onError: () =>
          showToast({
            type: 'error',
            message: `Could not unblock ${name}`,
            description: 'Try again.',
          }),
      });
    } else {
      setIsConfirming(true);
    }
  }

  const dialog = (
    <ConfirmationDialog
      isOpen={isConfirming}
      onClose={() => setIsConfirming(false)}
      onConfirm={() => {
        setIsConfirming(false);
        block.mutate();
      }}
      title={`Block ${name}?`}
      message={blockEffectSentence(name)}
      confirmLabel="Block"
      cancelLabel="Cancel"
      variant="destructive"
    />
  );

  return {
    /** False for a guest or for the member themself: there is nothing to block. */
    canBlock: !!user && user.id !== memberId,
    isBlocked,
    isPending: block.isPending || unblock.isPending,
    label: `${isBlocked ? 'Unblock' : 'Block'} ${name}`,
    toggle,
    dialog,
  };
}
