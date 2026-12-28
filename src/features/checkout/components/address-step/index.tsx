'use client';

import { useEffect, useRef } from 'react';
import { addressTitle } from '@/features/addresses/utils/format-address';
import { HiPlus } from 'react-icons/hi';
import Button from '@/components/controls/button';
import Pill from '@/components/indicators/pill';
import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';
import { MAX_ADDRESSES, type Address } from '@/features/addresses/types/address';
import MetaLine from '@/components/indicators/meta-line';
import EmptyState from '@/components/layout/empty-state';
import { AddressDoodle } from '@/components/media/doodle/address';
import styles from './address-step.module.scss';

interface AddressStepProps {
  addresses: Address[] | undefined;
  isLoading: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
  /** The member's name, which every parcel is addressed to. */
  recipientName: string;
  /**
   * An address that was just added: its radio takes focus as soon as it renders, so saving the
   * add-address sheet does not leave focus on the page heading or <body> (audit A-M15c).
   */
  focusId?: string | null;
  /** Called once `focusId`'s radio has taken focus. */
  onFocused?: () => void;
}

/**
 * Step 1 — where it ships. Saved addresses are radio cards (one native radio group, so arrow keys
 * move the selection); adding one opens the addresses feature's own form and selects the result.
 */
export default function AddressStep({
  addresses,
  isLoading,
  selectedId,
  onSelect,
  onAdd,
  recipientName,
  focusId = null,
  onFocused,
}: AddressStepProps) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!focusId) return;
    const radio = listRef.current?.querySelector<HTMLInputElement>(
      `input[type="radio"][value="${CSS.escape(focusId)}"]`,
    );
    if (!radio) return;
    radio.focus();
    onFocused?.();
  }, [focusId, addresses, onFocused]);

  if (isLoading) {
    return (
      <SkeletonGroup label="Loading your addresses" className={styles.list}>
        <Skeleton height="thumb-xl" radius="lg" />
        <Skeleton height="thumb-xl" radius="lg" />
      </SkeletonGroup>
    );
  }

  if (!addresses || addresses.length === 0) {
    return (
      <EmptyState
        compact
        headingLevel={3}
        className={styles.empty}
        icon={<AddressDoodle />}
        message="Where should it go?"
        description="Add a shipping address. It’s saved to your account, so next time it’s one tap."
        action={
          <Button
            variant="primary"
            onClick={onAdd}
            icon={<HiPlus aria-hidden="true" />}
            iconPosition="left"
          >
            Add an Address
          </Button>
        }
      />
    );
  }

  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>Ship To</legend>

      <div className={styles.list} ref={listRef}>
        {addresses.map((address) => {
          const checked = address.id === selectedId;
          return (
            <label
              key={address.id}
              className={`${styles.option} ${checked ? styles.selected : ''}`}
            >
              <input
                type="radio"
                name="checkout-address"
                value={address.id}
                checked={checked}
                onChange={() => onSelect(address.id)}
                className={styles.radio}
              />
              <span className={styles.optionBody}>
                <span className={styles.optionHead}>
                  <span className={styles.label}>
                    {address.recipient_name || recipientName || addressTitle(address)}
                  </span>
                  {address.is_default && <Pill color="primary">Default</Pill>}
                </span>
                <span className={styles.lines}>
                  <MetaLine
                    as="span"
                    parts={[
                      address.label,
                      `${address.line1}${address.line2 ? `, ${address.line2}` : ''}`,
                    ]}
                  />
                  {address.city}, {address.state} {address.zip}
                </span>
              </span>
            </label>
          );
        })}
      </div>

      {addresses.length < MAX_ADDRESSES ? (
        <Button
          variant="ghost"
          onClick={onAdd}
          icon={<HiPlus aria-hidden="true" />}
          iconPosition="left"
        >
          Add a New Address
        </Button>
      ) : (
        <p className={styles.capNote}>
          You have {MAX_ADDRESSES} saved addresses, the most an account can keep. Remove one in
          account settings to add another.
        </p>
      )}
    </fieldset>
  );
}
