'use client';

import { useCallback, useState } from 'react';
import Button from '@/components/controls/button';
import RadioButton from '@/components/controls/radio-button';
import BottomSheet from '@/components/layout/bottom-sheet';
import { useToast } from '@/components/indicators/toast/context';
import { FLAG_REASONS } from '@/features/flags/constants/reasons';
import { useSubmitFlag } from '@/features/flags/hooks/use-flags';
import { flagSchema } from '@/features/flags/validations/flag';
import type { FlagReason, FlagTargetType } from '@/features/flags/types/flag';
import styles from './flag-bottom-sheet.module.scss';

/**
 * DS overlay type #7 — "report listing (centered modal, radio options)"
 * (`docs/design/v1/components/extraction.md:420`). This was the one overlay pointing the wrong way:
 * a bottom sheet where the DS asks for a centered modal, which the owner's 2026-09-05 ruling
 * reversed. The radio list `FLAG_REASONS` already renders is exactly what the DS describes.
 *
 * The component and its folder keep the `flag-bottom-sheet` name only because the barrel
 * (`src/features/flags/index.ts`) and `flag-trigger` are outside this item's ownership — see the
 * handoff note asking for the rename.
 */
interface FlagBottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: FlagTargetType;
  targetId: string;
}

function capitalizeFirst(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

const MAX_DESCRIPTION_LENGTH = 1000;

export default function FlagBottomSheet({
  isOpen,
  onClose,
  targetType,
  targetId,
}: FlagBottomSheetProps) {
  const [selectedReason, setSelectedReason] = useState<FlagReason | null>(null);
  const [description, setDescription] = useState('');
  const { showToast } = useToast();

  const resetForm = useCallback(() => {
    setSelectedReason(null);
    setDescription('');
  }, []);

  const handleClose = useCallback(() => {
    resetForm();
    onClose();
  }, [resetForm, onClose]);

  const submitFlag = useSubmitFlag({
    onSuccess: () => {
      handleClose();
      showToast({
        message: 'Report Submitted',
        description: 'Thank you for helping keep Nessi safe.',
        type: 'success',
      });
    },
    onDuplicate: () => {
      showToast({
        message: 'Already Reported',
        description: `You have already reported this ${targetType}.`,
        type: 'error',
      });
    },
    onError: () => {
      showToast({
        message: 'Couldn’t send your report',
        description: 'Try again in a few minutes.',
        type: 'error',
      });
    },
  });

  const handleSubmit = useCallback(async () => {
    if (!selectedReason) return;

    const formData = {
      target_type: targetType,
      target_id: targetId,
      reason: selectedReason,
      ...(description.trim() ? { description: description.trim() } : {}),
    };

    try {
      await flagSchema.validate(formData);
    } catch {
      showToast({
        message: 'Invalid Report',
        description: 'Check your input and try again.',
        type: 'error',
      });
      return;
    }

    submitFlag.mutate(formData);
  }, [selectedReason, targetType, targetId, description, showToast, submitFlag]);

  const displayType = capitalizeFirst(targetType);
  const isOther = selectedReason === 'other';
  const descriptionLength = description.trim().length;
  const isNearLimit = descriptionLength > MAX_DESCRIPTION_LENGTH * 0.9;
  const isOverLimit = descriptionLength > MAX_DESCRIPTION_LENGTH;
  const isSubmitDisabled =
    selectedReason === null || (isOther && descriptionLength === 0) || isOverLimit;

  return (
    <BottomSheet isOpen={isOpen} onClose={handleClose} title={`Report ${displayType}`}>
      <RadioButton
        name="flag-reason"
        label={`Why are you reporting this ${targetType}?`}
        hideLabel
        variant="cards"
        options={FLAG_REASONS.map(({ value, label, description }) => ({
          value,
          label,
          description,
        }))}
        value={selectedReason ?? ''}
        onChange={(next) => setSelectedReason(next as FlagReason)}
      />

      <div className={styles.descriptionSection}>
        <label htmlFor="flag-description" className={styles.descriptionLabel}>
          Additional Details{isOther ? ' (Required)' : ' (Optional)'}
        </label>
        <textarea
          id="flag-description"
          className={styles.descriptionTextarea}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Provide more context about your report..."
          rows={3}
          aria-required={isOther}
          aria-invalid={isOverLimit || undefined}
          aria-describedby="flag-description-counter"
        />
        <span
          id="flag-description-counter"
          className={`${styles.charCounter}${isNearLimit ? ` ${styles.charCounterWarning}` : ''}${isOverLimit ? ` ${styles.charCounterError}` : ''}`}
          aria-live="polite"
        >
          {descriptionLength}/{MAX_DESCRIPTION_LENGTH}
        </span>
      </div>

      <div className={styles.footer}>
        <Button
          variant="primary"
          size="lg"
          fullWidth
          loading={submitFlag.isPending}
          disabled={isSubmitDisabled}
          onClick={handleSubmit}
        >
          Submit Report
        </Button>
      </div>
    </BottomSheet>
  );
}
