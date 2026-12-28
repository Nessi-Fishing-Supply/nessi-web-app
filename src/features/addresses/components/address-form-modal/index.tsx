'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useController, useForm, FormProvider } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';

import BottomSheet from '@/components/layout/bottom-sheet';
import Input from '@/components/controls/input';
import Select from '@/components/controls/select';
import ToggleField from '@/components/controls/toggle/toggle-field';
import Button from '@/components/controls/button';
import { useToast } from '@/components/indicators/toast/context';
import InlineBanner from '@/components/indicators/inline-banner';
import { FetchError } from '@/libs/fetch-error';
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
  // The same form field the checkbox was: a boolean saved with the rest on Add / Save.
  const { field: isDefault } = useController({ name: 'is_default', control: methods.control });

  // A refusal the member can fix (a name or address already saved, the five-address cap) is
  // shown in the sheet beside what to change; only an unexpected failure is a toast.
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    methods.reset(toFormValues(address, holderName));
  }, [isOpen, address, holderName, methods]);

  const close = () => {
    setFormError(null);
    onClose();
  };

  /** True when the error was shown in the form. */
  const showInForm = (error: unknown): boolean => {
    if (!(error instanceof FetchError)) return false;
    if (error.code === 'address_label_taken') {
      methods.setError('label', { type: 'server', message: error.message }, { shouldFocus: true });
      return true;
    }
    if (error.code === 'address_duplicate') {
      methods.setError('line1', { type: 'server', message: error.message }, { shouldFocus: true });
      return true;
    }
    if (error.status === 422 || error.status === 409) {
      setFormError(error.message);
      return true;
    }
    return false;
  };

  const onSubmit = (data: AddressFormData) => {
    setFormError(null);
    if (isEditMode && address) {
      updateAddress.mutate(
        { addressId: address.id, data },
        {
          onSuccess: () => {
            showToast({
              message: 'Address Saved',
              description: 'Your changes are in place.',
              type: 'success',
            });
            onClose();
          },
          onError: (error) => {
            if (showInForm(error)) return;
            showToast({
              message: 'Couldn’t save the address',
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
            message: 'Address Added',
            description: 'You can choose it at checkout.',
            type: 'success',
          });
          onClose();
        },
        onError: (error) => {
          if (showInForm(error)) return;
          showToast({
            message: 'Couldn’t add the address',
            description: 'Try again in a moment.',
            type: 'error',
          });
        },
      });
    }
  };

  const isPending = createAddress.isPending || updateAddress.isPending;

  return (
    <BottomSheet
      title={isEditMode ? 'Edit Address' : 'Add an Address'}
      isOpen={isOpen}
      onClose={close}
    >
      {isOpen && (
        <FormProvider {...methods}>
          <form className={styles.form} onSubmit={methods.handleSubmit(onSubmit)} noValidate>
            {formError && (
              <InlineBanner
                variant="error"
                title="This address wasn’t saved"
                description={formError}
              />
            )}
            <Input
              name="recipient_name"
              label="Full Name"
              isRequired
              autoComplete="shipping name"
            />

            <Input
              name="line1"
              label="Street Address"
              isRequired
              autoComplete="shipping address-line1"
            />

            <Input
              name="line2"
              label="Apartment, Suite, Unit (Optional)"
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
              <Input name="zip" label="ZIP Code" isRequired autoComplete="shipping postal-code" />
            </div>

            <Input
              name="phone"
              label="Phone (Optional)"
              type="tel"
              autoComplete="shipping tel"
              helperText="Only for the carrier, if they need to reach you."
            />

            <Input
              name="label"
              label="Name This Address (Optional)"
              placeholder="Home, Cabin, Work"
              autoComplete="off"
            />

            <ToggleField
              id="is_default"
              label="Use as My Default Address"
              checked={Boolean(isDefault.value)}
              onChange={isDefault.onChange}
            />

            <div className={styles.actions}>
              <Button type="button" variant="light" outline onClick={close} disabled={isPending}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={isPending}>
                {isEditMode ? 'Save Address' : 'Add Address'}
              </Button>
            </div>
          </form>
        </FormProvider>
      )}
    </BottomSheet>
  );
}
