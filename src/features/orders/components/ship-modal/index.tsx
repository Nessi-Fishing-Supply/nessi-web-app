'use client';

import { useId, useState } from 'react';
import BottomSheet from '@/components/layout/bottom-sheet';
import Button from '@/components/controls/button';
import Input from '@/components/controls/input';
import Select from '@/components/controls/select';
import { useShipOrder } from '@/features/orders/hooks/use-ship-order';
import { useToast } from '@/components/indicators/toast/context';
import { checkTrackingNumber, trackingHint } from '@/features/orders/utils/tracking-number';
import styles from './ship-modal.module.scss';

interface ShipModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** The sale being shipped. Null while the dialog is closed and has never been opened. */
  orderId: string | null;
  /** Where it is going, one line per label line. The dialog repeats it so nothing ships blind. */
  addressLines?: string[];
  /** The buyer's name, for the confirmation toast. */
  buyerName?: string | null;
}

const CARRIERS = ['USPS', 'UPS', 'FedEx', 'DHL', 'Other'].map((c) => ({ value: c, label: c }));

/**
 * The seller's "Mark as shipped": the address once more, the carrier and the tracking number.
 * A bottom sheet on a phone and a centered dialog from md, like every other form raised from a
 * tap, built from the shared Select and Input so its fields, errors and focus are the app's.
 */
export default function ShipModal({
  isOpen,
  onClose,
  orderId,
  addressLines = [],
  buyerName,
}: ShipModalProps) {
  const fieldId = useId();
  const { showToast } = useToast();
  const [trackingNumber, setTrackingNumber] = useState('');
  const [carrier, setCarrier] = useState('');
  const [carrierError, setCarrierError] = useState<string>();
  const [trackingError, setTrackingError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();

  function reset() {
    setTrackingNumber('');
    setCarrier('');
    setCarrierError(undefined);
    setTrackingError(undefined);
    setSubmitError(undefined);
  }

  function close() {
    reset();
    onClose();
  }

  const shipOrder = useShipOrder({
    onSuccess: () => {
      showToast({
        type: 'success',
        message: 'Marked as Shipped',
        description: `${buyerName ?? 'The buyer'} has the tracking number.`,
      });
      close();
    },
    onError: (err) => {
      setSubmitError(err.message || 'That didn’t go through. Try again.');
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (shipOrder.isPending || !orderId) return;
    setSubmitError(undefined);
    // Each message sits under its own field: the carrier's used to appear under the tracking
    // number, and a short number repeated the hint already printed above it.
    const check = checkTrackingNumber(trackingNumber, carrier);
    setCarrierError(carrier ? undefined : 'Choose the carrier.');
    setTrackingError(carrier && !check.ok ? check.message : undefined);
    if (!carrier || !check.ok) return;
    shipOrder.mutate({ orderId, trackingNumber: trackingNumber.trim(), carrier });
  }

  return (
    <BottomSheet isOpen={isOpen} onClose={close} title="Mark as Shipped">
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {addressLines.length > 0 && (
          <div className={styles.shipTo}>
            <p className={styles.shipToLabel}>Shipping To</p>
            <address className={styles.address}>
              {addressLines.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </address>
          </div>
        )}

        <Select
          name="carrier"
          id={`${fieldId}-carrier`}
          label="Carrier"
          placeholder="Select Carrier"
          options={CARRIERS}
          value={carrier}
          onChange={(e) => {
            setCarrier(e.target.value);
            setCarrierError(undefined);
            setTrackingError(undefined);
          }}
          error={carrierError}
          isRequired
        />

        <Input
          name="tracking-number"
          id={`${fieldId}-tracking`}
          label="Tracking Number"
          placeholder="As printed on the label"
          value={trackingNumber}
          onChange={(e) => {
            setTrackingNumber(e.target.value);
            setTrackingError(undefined);
          }}
          helperText={trackingHint(carrier) ?? undefined}
          error={trackingError}
          autoComplete="off"
          isRequired
        />

        {submitError && (
          <p className={styles.error} role="alert">
            {submitError}
          </p>
        )}

        <div className={styles.actions}>
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" loading={shipOrder.isPending}>
            Mark as Shipped
          </Button>
        </div>
      </form>
    </BottomSheet>
  );
}
