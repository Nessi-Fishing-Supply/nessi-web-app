'use client';

import { useState, useRef, useEffect, useId } from 'react';
import Modal from '@/components/layout/modal';
import Button from '@/components/controls/button';
import { useShipOrder } from '@/features/orders/hooks/use-ship-order';
import { useToast } from '@/components/indicators/toast/context';
import { checkTrackingNumber, trackingHint } from '@/features/orders/utils/tracking-number';
import styles from './ship-modal.module.scss';

interface ShipModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string;
  /** Where it is going, one line per label line. The dialog repeats it so nothing ships blind. */
  addressLines?: string[];
  /** The buyer's name, for the confirmation toast. */
  buyerName?: string | null;
}

const CARRIERS = ['USPS', 'UPS', 'FedEx', 'DHL', 'Other'] as const;

export default function ShipModal({
  isOpen,
  onClose,
  orderId,
  addressLines = [],
  buyerName,
}: ShipModalProps) {
  const titleId = useId();
  const trackingId = useId();
  const carrierId = useId();
  const hintId = useId();
  const errorId = useId();
  const { showToast } = useToast();
  const [trackingNumber, setTrackingNumber] = useState('');
  const [carrier, setCarrier] = useState('');
  const [error, setError] = useState<string | null>(null);
  const trackingRef = useRef<HTMLInputElement>(null);

  const shipOrder = useShipOrder({
    onSuccess: () => {
      showToast({
        type: 'success',
        message: 'Marked as shipped',
        description: `${buyerName ?? 'The buyer'} has the tracking number.`,
      });
      setTrackingNumber('');
      setCarrier('');
      setError(null);
      onClose();
    },
    onError: (err) => {
      setError(err.message || 'That didn’t go through. Please try again.');
    },
  });

  useEffect(() => {
    if (isOpen) {
      requestAnimationFrame(() => trackingRef.current?.focus());
    }
  }, [isOpen]);

  const hint = trackingHint(carrier);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (shipOrder.isPending) return;
    if (!carrier) {
      setError('Choose the carrier.');
      return;
    }
    const check = checkTrackingNumber(trackingNumber, carrier);
    if (!check.ok) {
      setError(check.message);
      trackingRef.current?.focus();
      return;
    }
    setError(null);
    shipOrder.mutate({ orderId, trackingNumber: trackingNumber.trim(), carrier });
  }

  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ');

  return (
    <Modal isOpen={isOpen} onClose={onClose} ariaLabelledBy={titleId}>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <h2 id={titleId} className={styles.title}>
          Mark as shipped
        </h2>

        {addressLines.length > 0 && (
          <div className={styles.shipTo}>
            <p className={styles.shipToLabel}>Shipping to</p>
            <address className={styles.address}>
              {addressLines.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </address>
          </div>
        )}

        <div className={styles.field}>
          <label htmlFor={carrierId} className={styles.label}>
            Carrier
          </label>
          <select
            id={carrierId}
            className={styles.select}
            value={carrier}
            onChange={(e) => {
              setCarrier(e.target.value);
              setError(null);
            }}
            aria-required="true"
          >
            <option value="" disabled>
              Select carrier
            </option>
            {CARRIERS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor={trackingId} className={styles.label}>
            Tracking number
          </label>
          <input
            ref={trackingRef}
            id={trackingId}
            type="text"
            className={styles.input}
            value={trackingNumber}
            onChange={(e) => {
              setTrackingNumber(e.target.value);
              setError(null);
            }}
            placeholder="As printed on the label"
            aria-required="true"
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={describedBy || undefined}
            autoComplete="off"
            spellCheck={false}
          />
          {hint && (
            <p id={hintId} className={styles.hint}>
              {hint}
            </p>
          )}
          {error && (
            <p id={errorId} className={styles.error} role="alert">
              {error}
            </p>
          )}
        </div>

        <Button type="submit" fullWidth loading={shipOrder.isPending}>
          Mark as shipped
        </Button>
      </form>
    </Modal>
  );
}
