'use client';

import { useId } from 'react';

import Button from '@/components/controls/button';
import InlineBanner from '@/components/indicators/inline-banner';
import Modal from '@/components/layout/modal';
import type { ListingWithPhotos } from '@/features/listings/types/listing';

import styles from './delete-listing-modal.module.scss';

interface DeleteListingModalProps {
  listing: ListingWithPhotos;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  loading?: boolean;
  /** Why the server refused, e.g. a buyer checking out with it. Shown in the dialog. */
  error?: string | null;
}

export default function DeleteListingModal({
  listing,
  isOpen,
  onClose,
  onConfirm,
  loading = false,
  error = null,
}: DeleteListingModalProps) {
  const titleId = useId();
  const isDraft = listing.status === 'draft';

  return (
    // A destructive confirm: an alertdialog, and a stray click on the scrim cannot dismiss it.
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy={titleId}
      role="alertdialog"
      dismissOnScrim={false}
    >
      <div className={styles.content}>
        <h2 id={titleId} className={styles.title}>
          {isDraft ? 'Delete this draft?' : 'Delete this listing?'}
        </h2>
        <p className={styles.listingTitle}>{listing.title}</p>
        <p className={styles.warning}>
          {isDraft
            ? 'The draft and its photos are removed. This cannot be undone.'
            : 'Buyers can no longer find it, and it leaves your dashboard. This cannot be undone.'}
        </p>
        {/* The server's refusal (a buyer's checkout hold, for one), in the dialog that asked. */}
        {error && <InlineBanner variant="error" title={error} />}

        <div className={styles.actions}>
          <Button variant="danger" fullWidth onClick={onConfirm} loading={loading}>
            {isDraft ? 'Delete Draft' : 'Delete Listing'}
          </Button>
          <Button variant="secondary" fullWidth outline onClick={onClose} disabled={loading}>
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  );
}
