'use client';

import React, { useEffect, useMemo } from 'react';
import { useForm, FormProvider } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';

import BottomSheet from '@/components/layout/bottom-sheet';
import Input from '@/components/controls/input';
import Select from '@/components/controls/select';
import Checkbox from '@/components/controls/checkbox';
import Button from '@/components/controls/button';
import { useToast } from '@/components/indicators/toast/context';
import { useAuth } from '@/features/auth/context';
import { useMember } from '@/features/members/hooks/use-member';
import { useCreateAddress, useUpdateAddress } from '@/features/addresses/hooks/use-addresses';
import { addressSchema } from '@/features/addresses/validations/address';
import { US_STATES } from '@/features/listings/config/us-states';
import type { Address, AddressFormData } from '@/features/addresses/types/address';

import styles from './address-form-modal.module.scss';

interface AddressFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  address?: Address | null;
  /** Called with the saved address before the modal closes — checkout selects a new one. */
  onSaved?: (address: Address) => void;
}

function toFormValues(address: Address | null | undefined, holderName: string): AddressFormData {
  return {
    // A row saved before recipients existed ships to the account holder, so that is its value.
    recipient_name: address?.recipient_name ?? holderName,
    phone: address?.phone ?? '',
    label: address?.label ?? '',
    line1: address?.line1 ?? '',
    line2: address?.line2 ?? '',
    city: address?.city ?? '',
    state: address?.state ?? '',
    zip: address?.zip ?? '',
    is_default: address?.is_default ?? false,
  };
}

/**
 * Add or edit a shipping address. A bottom sheet on phone and a centered dialog from md, like the
 * app's other forms. Fields run in the order an address is written on a parcel: who it is for,
 * the street, then City on its own row and State beside ZIP, so no field is squeezed to a
 * sliver at 390px. The name defaults to the account holder; phone and label are optional.
 */
export default function AddressFormModal({
  isOpen,
  onClose,
  address,
  onSaved,
}: AddressFormModalProps) {
  const isEditMode = !!address;
  const { showToast } = useToast();
  const { user } = useAuth();
  const { data: member } = useMember(user?.id ?? '', !!user?.id);
  const createAddress = useCreateAddress();
  const updateAddress = useUpdateAddress();

  const holderName = useMemo(
    () => [member?.first_name, member?.last_name].filter(Boolean).join(' ').trim(),
    [member?.first_name, member?.last_name],
  );

  const methods = useForm<AddressFormData>({
    resolver: yupResolver(addressSchema) as any,
    defaultValues: toFormValues(address, holderName),
  });

  useEffect(() => {
    if (isOpen) methods.reset(toFormValues(address, holderName));
  }, [isOpen, address, holderName, methods]);

  const onSubmit = (data: AddressFormData) => {
    if (isEditMode && address) {
      updateAddress.mutate(
        { addressId: address.id, data },
        {
          onSuccess: () => {
            showToast({
              message: 'Address saved',
              description: 'Your changes are in place.',
              type: 'success',
            });
            onClose();
          },
          onError: () => {
            showToast({
              message: 'Could not save the address',
              description: 'Try again in a moment.',
              type: 'error',
            });
          },
        },
      );
    } else {
      createAddress.mutate(data, {
        onSuccess: (created) => {
          onSaved?.(created);
          showToast({
            message: 'Address added',
            description: 'You can choose it at checkout.',
            type: 'success',
          });
          onClose();
        },
        onError: (error) => {
          showToast({
            message: 'Could not add the address',
            description:
              error instanceof Error && error.message.includes('Maximum of')
                ? error.message
                : 'Try again in a moment.',
            type: 'error',
          });
        },
      });
    }
  };

  const isPending = createAddress.isPending || updateAddress.isPending;

  return (
    <BottomSheet
      title={isEditMode ? 'Edit address' : 'Add an address'}
      isOpen={isOpen}
      onClose={onClose}
    >
      {isOpen && (
        <FormProvider {...methods}>
          <form className={styles.form} onSubmit={methods.handleSubmit(onSubmit)} noValidate>
            <Input
              name="recipient_name"
              label="Full name"
              isRequired
              autoComplete="shipping name"
            />

            <Input
              name="line1"
              label="Street address"
              isRequired
              autoComplete="shipping address-line1"
            />

            <Input
              name="line2"
              label="Apartment, suite, unit (optional)"
              autoComplete="shipping address-line2"
            />

            <Input name="city" label="City" isRequired autoComplete="shipping address-level2" />

            <div className={styles.stateZip}>
              <Select
                name="state"
                label="State"
                options={[...US_STATES]}
                placeholder="Choose"
                isRequired
                autoComplete="shipping address-level1"
              />
              <Input name="zip" label="ZIP code" isRequired autoComplete="shipping postal-code" />
            </div>

            <Input
              name="phone"
              label="Phone (optional)"
              type="tel"
              autoComplete="shipping tel"
              helperText="Only for the carrier, if they need to reach you."
            />

            <Input
              name="label"
              label="Name this address (optional)"
              placeholder="Home, Cabin, Work"
              autoComplete="off"
            />

            <Checkbox name="is_default" label="Use as my default address" />

            <div className={styles.actions}>
              <Button type="button" variant="light" outline onClick={onClose} disabled={isPending}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={isPending}>
                {isEditMode ? 'Save address' : 'Add address'}
              </Button>
            </div>
          </form>
        </FormProvider>
      )}
    </BottomSheet>
  );
}
