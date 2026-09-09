'use client';

import { useState } from 'react';
import { useShopMembers } from '@/features/shops/hooks/use-shops';
import {
  useOwnershipTransfer,
  useInitiateOwnershipTransfer,
  useCancelOwnershipTransfer,
} from '@/features/shops/hooks/use-ownership-transfer';
import { useToast } from '@/components/indicators/toast/context';
import Modal from '@/components/layout/modal';
import Button from '@/components/controls/button';
import Pill from '@/components/indicators/pill';
import type { Shop } from '@/features/shops/types/shop';
import { SYSTEM_ROLE_IDS } from '@/features/shops/constants/roles';
import styles from './ownership-transfer-section.module.scss';

interface OwnershipTransferSectionProps {
  shop: Shop;
}

export default function OwnershipTransferSection({ shop }: OwnershipTransferSectionProps) {
  const { showToast } = useToast();
  const { data: members } = useShopMembers(shop.id);
  const { data: pendingTransfer } = useOwnershipTransfer(shop.id);
  const initiateTransferMutation = useInitiateOwnershipTransfer();
  const cancelTransferMutation = useCancelOwnershipTransfer();

  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [showStep1Modal, setShowStep1Modal] = useState(false);
  const [showStep2Modal, setShowStep2Modal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [confirmName, setConfirmName] = useState('');

  const transferableCandidates = (members ?? []).filter((m) => m.member_id !== shop.owner_id);

  const transfereeMember = pendingTransfer
    ? (members ?? []).find((m) => m.member_id === pendingTransfer.to_member_id)
    : null;

  const transfereeName = transfereeMember?.members
    ? `${transfereeMember.members.first_name ?? ''} ${transfereeMember.members.last_name ?? ''}`.trim()
    : (pendingTransfer?.to_member_id ?? '');

  const handleOpenStep1 = () => {
    setShowStep1Modal(true);
  };

  const handleStep1Confirm = () => {
    setShowStep1Modal(false);
    setConfirmName('');
    setShowStep2Modal(true);
  };

  const handleStep2Cancel = () => {
    setShowStep2Modal(false);
    setConfirmName('');
  };

  const handleTransfer = async () => {
    try {
      await initiateTransferMutation.mutateAsync({
        shopId: shop.id,
        newOwnerId: selectedMemberId,
      });
      const selectedMember = transferableCandidates.find((m) => m.member_id === selectedMemberId);
      const name = selectedMember?.members
        ? `${selectedMember.members.first_name ?? ''} ${selectedMember.members.last_name ?? ''}`.trim()
        : '';
      showToast({
        type: 'success',
        message: 'Transfer request sent',
        description: `${name || 'The member'} will receive an email.`,
      });
      setShowStep2Modal(false);
      setConfirmName('');
      setSelectedMemberId('');
    } catch {
      showToast({
        type: 'error',
        message: 'Transfer failed',
        description: 'Something went wrong. Please try again.',
      });
    }
  };

  const handleCancelTransfer = async () => {
    try {
      await cancelTransferMutation.mutateAsync({ shopId: shop.id });
      showToast({
        type: 'success',
        message: 'Transfer request cancelled.',
        description: 'No ownership change has been made.',
      });
      setShowCancelModal(false);
    } catch (err) {
      showToast({
        type: 'error',
        message: 'Cancel failed',
        description: err instanceof Error ? err.message : 'Something went wrong. Please try again.',
      });
    }
  };

  const isConfirmNameMatch = confirmName === shop.shop_name;

  const expiryDate = pendingTransfer?.expires_at
    ? new Date(pendingTransfer.expires_at).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  return (
    <section className={styles.card}>
      <h2 className={styles.heading}>Transfer ownership</h2>
      <p className={styles.description}>
        Transfer ownership of this shop to another member. You will lose owner privileges
        immediately.
      </p>

      {pendingTransfer ? (
        <div>
          <div className={styles.statusHeader}>
            <Pill color="warning">Transfer Pending</Pill>
          </div>
          <p className={styles.transfereeName}>{transfereeName}</p>
          {expiryDate && <p className={styles.expiryText}>Expires on {expiryDate}</p>}
          <div className={styles.cancelRow}>
            <Button
              variant="danger"
              onClick={() => setShowCancelModal(true)}
              ariaLabel="Cancel ownership transfer"
            >
              Cancel Transfer
            </Button>
          </div>
        </div>
      ) : transferableCandidates.length === 0 ? (
        <p className={styles.emptyText}>Add members to your shop before transferring ownership.</p>
      ) : (
        <div className={styles.selectRow}>
          <label htmlFor="transfer-member-select" className="sr-only">
            Select new owner
          </label>
          <select
            id="transfer-member-select"
            className={styles.select}
            value={selectedMemberId}
            onChange={(e) => setSelectedMemberId(e.target.value)}
          >
            <option value="">Select a member…</option>
            {transferableCandidates.map((m) => {
              const name = m.members
                ? `${m.members.first_name ?? ''} ${m.members.last_name ?? ''}`.trim()
                : '';
              return (
                <option key={m.member_id} value={m.member_id}>
                  {name || m.member_id} (
                  {m.role_id === SYSTEM_ROLE_IDS.OWNER
                    ? 'Owner'
                    : m.role_id === SYSTEM_ROLE_IDS.MANAGER
                      ? 'Manager'
                      : 'Contributor'}
                  )
                </option>
              );
            })}
          </select>

          <Button
            variant="primary"
            onClick={handleOpenStep1}
            disabled={!selectedMemberId}
            ariaLabel="Transfer ownership"
          >
            Transfer ownership
          </Button>
        </div>
      )}

      {/* Step 1 modal — initial confirmation */}
      <Modal
        isOpen={showStep1Modal}
        onClose={() => setShowStep1Modal(false)}
        ariaLabel="Confirm ownership transfer"
      >
        <div className={styles.modalContent}>
          <h2>Transfer shop ownership?</h2>
          <p>
            Are you sure you want to transfer ownership? You will lose owner privileges for this
            shop immediately.
          </p>
          <div className={styles.modalActions}>
            <Button variant="secondary" onClick={() => setShowStep1Modal(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleStep1Confirm} ariaLabel="Continue transfer">
              Yes, continue
            </Button>
          </div>
        </div>
      </Modal>

      {/* Step 2 modal — name confirmation */}
      <Modal
        isOpen={showStep2Modal}
        onClose={handleStep2Cancel}
        ariaLabel="Confirm shop name to transfer"
      >
        <div className={styles.modalContent}>
          <h2>Confirm transfer</h2>
          <p id="confirm-hint" className={styles.confirmHint}>
            Type <strong>{shop.shop_name}</strong> to confirm ownership transfer.
          </p>
          <label htmlFor="confirm-name-input" className="sr-only">
            Shop name confirmation
          </label>
          <input
            id="confirm-name-input"
            className={styles.confirmInput}
            type="text"
            value={confirmName}
            onChange={(e) => setConfirmName(e.target.value)}
            placeholder={shop.shop_name ?? ''}
            aria-describedby="confirm-hint"
            autoComplete="off"
          />
          <div className={styles.modalActions}>
            <Button
              variant="secondary"
              onClick={handleStep2Cancel}
              disabled={initiateTransferMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleTransfer}
              disabled={!isConfirmNameMatch}
              loading={initiateTransferMutation.isPending}
              ariaLabel="Confirm ownership transfer"
            >
              Transfer
            </Button>
          </div>
        </div>
      </Modal>

      {/* Cancel transfer modal */}
      <Modal
        isOpen={showCancelModal}
        onClose={() => setShowCancelModal(false)}
        ariaLabel="Cancel ownership transfer"
      >
        <div className={styles.modalContent}>
          <h2>Cancel ownership transfer?</h2>
          <p>
            The pending transfer to {transfereeName} will be cancelled. You can initiate a new
            transfer at any time.
          </p>
          <div className={styles.modalActions}>
            <Button
              variant="secondary"
              onClick={() => setShowCancelModal(false)}
              disabled={cancelTransferMutation.isPending}
            >
              Keep Transfer
            </Button>
            <Button
              variant="danger"
              onClick={handleCancelTransfer}
              loading={cancelTransferMutation.isPending}
              ariaLabel="Yes, cancel ownership transfer"
            >
              Yes, cancel
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
