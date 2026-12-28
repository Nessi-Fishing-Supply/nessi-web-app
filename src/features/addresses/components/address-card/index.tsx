'use client';

import { useRef, useState } from 'react';
import Pill from '@/components/indicators/pill';
import Button from '@/components/controls/button';
import type { Address } from '@/features/addresses/types/address';
import { addressTitle } from '@/features/addresses/utils/format-address';
import { useFocusOnChange } from '@/features/shared/hooks/use-focus-on-change';
import { useRecoverFocus } from '@/features/shared/hooks/use-recover-focus';
import styles from './address-card.module.scss';

interface AddressCardProps {
  address: Address;
  onEdit: (address: Address) => void;
  onDelete: (addressId: string) => void;
  onSetDefault: (addressId: string) => void;
  isDeleting?: boolean;
  isSettingDefault?: boolean;
}

export default function AddressCard({
  address,
  onEdit,
  onDelete,
  onSetDefault,
  isDeleting = false,
  isSettingDefault = false,
}: AddressCardProps) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);
  // Delete and the confirmation replace each other, so the pressed button is always gone: focus
  // follows to "Keep it" (the safe choice) and back to Delete.
  const confirmFocusRef = showDeleteConfirm ? keepRef : deleteRef;
  useFocusOnChange(confirmFocusRef, showDeleteConfirm);

  const handleDeleteClick = () => {
    setShowDeleteConfirm(true);
  };

  const handleCancelDelete = () => {
    setShowDeleteConfirm(false);
  };

  const handleConfirmDelete = () => {
    onDelete(address.id);
  };

  const title = addressTitle(address);
  // "Make default" disappears once this is the default: focus the card's title and say so.
  useRecoverFocus(cardRef, titleRef, address.is_default, (isDefault) =>
    isDefault ? `${title} is now your default address` : undefined,
  );

  return (
    <div className={styles.card} ref={cardRef}>
      <div>
        <div className={styles.header}>
          <h3 className={styles.label} ref={titleRef}>
            {title}
          </h3>
          {address.is_default && <Pill color="primary">Default</Pill>}
        </div>

        <address className={styles.addressLines}>
          {address.recipient_name && (
            <span className={styles.recipient}>{address.recipient_name}</span>
          )}
          <span>{address.line1}</span>
          {address.line2 && <span>{address.line2}</span>}
          <span>
            {address.city}, {address.state} {address.zip}
          </span>
          {address.phone && <span>{address.phone}</span>}
        </address>
      </div>

      {/* Quiet actions: the page's one accent belongs to "Add address". Delete is the only red,
          and it asks before it acts. */}
      <div className={styles.actions}>
        {showDeleteConfirm ? (
          <div className={styles.deleteConfirm} role="group" aria-label={`Delete ${title}?`}>
            <span className={styles.confirmText}>Delete this address?</span>
            <div className={styles.confirmButtons}>
              <Button
                ref={keepRef}
                variant="light"
                outline
                size="sm"
                onClick={handleCancelDelete}
                disabled={isDeleting}
              >
                Keep It
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleConfirmDelete}
                loading={isDeleting}
                ariaLabel={`Delete ${title}`}
              >
                Delete
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onEdit(address)}
              ariaLabel={`Edit ${title}`}
            >
              Edit
            </Button>
            {!address.is_default && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onSetDefault(address.id)}
                loading={isSettingDefault}
                ariaLabel={`Make ${title} your default address`}
              >
                Make Default
              </Button>
            )}
            <button
              ref={deleteRef}
              type="button"
              className={styles.deleteLink}
              onClick={handleDeleteClick}
              aria-label={`Delete ${title}`}
            >
              Delete
            </button>
          </>
        )}
      </div>
    </div>
  );
}
