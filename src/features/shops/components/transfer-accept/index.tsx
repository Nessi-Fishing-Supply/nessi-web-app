'use client';

import { endSentence } from '@/features/shared/utils/sentence';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  useAcceptOwnershipTransfer,
  useDeclineOwnershipTransfer,
} from '@/features/shops/hooks/use-ownership-transfer';
import useContextStore from '@/features/context/stores/context-store';
import Button from '@/components/controls/button';
import { useToast } from '@/components/indicators/toast/context';
import type { TransferAcceptData } from '@/features/shops/types/shop';
import styles from './transfer-accept.module.scss';

interface Props {
  transfer: TransferAcceptData;
}

export default function TransferAccept({ transfer }: Props) {
  const router = useRouter();
  const { showToast } = useToast();
  const acceptMutation = useAcceptOwnershipTransfer();
  const declineMutation = useDeclineOwnershipTransfer();
  const busy = acceptMutation.isPending || declineMutation.isPending;
  const [apiError, setApiError] = useState<string | null>(null);

  const handleAccept = () => {
    setApiError(null);
    acceptMutation.mutate(transfer.token, {
      onSuccess: (data) => {
        // Land them in the shop they now own.
        useContextStore.getState().switchToShop(data.shopId, data.shopName);
        showToast({
          type: 'success',
          message: `You now own ${data.shopName}`,
          description: `${transfer.fromMemberName} is a Manager now.`,
        });
        router.push('/dashboard');
      },
      onError: (err: Error) => {
        // The API answers in words; never show anything else (audit SS-B7).
        setApiError(err.message || "We couldn't complete the transfer. Nothing has changed.");
      },
    });
  };

  const handleDecline = () => {
    setApiError(null);
    declineMutation.mutate(transfer.token, {
      onSuccess: () => {
        showToast({
          type: 'success',
          message: 'Request declined',
          description: endSentence(
            `Nothing has changed. ${transfer.fromMemberName} still owns ${transfer.shopName}`,
          ),
        });
        router.push('/dashboard');
      },
      onError: (err: Error) => setApiError(err.message),
    });
  };

  const expiryDate = new Date(transfer.expiresAt).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  if (transfer.status === 'expired') {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <div className={styles.errorState}>
            <h1 className={styles.errorTitle}>Transfer expired</h1>
            <p className={styles.errorMessage}>
              This ownership transfer request has expired. Please ask the current owner to send a
              new request.
            </p>
            <Button onClick={() => router.push('/dashboard')} variant="dark" outline>
              Back to Dashboard
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.details}>
          <h1 className={styles.shopName}>{transfer.shopName}</h1>
          <p className={styles.inviteMeta}>
            <strong>{transfer.fromMemberName}</strong> has asked you to become the owner of this
            shop.
          </p>
          <ul className={styles.terms}>
            <li>You get full control: settings, members, listings, orders and messages.</li>
            <li>
              {transfer.fromMemberName} stays on the team as a Manager. You can change that later.
            </li>
            <li>Nothing changes if you decline.</li>
          </ul>
          <p className={styles.expiry}>Expires on {expiryDate}</p>
        </div>

        {apiError && (
          <div role="alert" aria-live="assertive" className={styles.apiError}>
            {apiError}
          </div>
        )}

        <div className={styles.actions}>
          <Button
            onClick={handleAccept}
            loading={acceptMutation.isPending}
            disabled={busy}
            fullWidth
          >
            Accept ownership
          </Button>
          <Button
            onClick={handleDecline}
            loading={declineMutation.isPending}
            disabled={busy}
            variant="ghost"
            fullWidth
          >
            Decline
          </Button>
        </div>
      </div>
    </div>
  );
}
