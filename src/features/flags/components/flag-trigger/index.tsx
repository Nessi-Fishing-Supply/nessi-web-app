'use client';

import dynamic from 'next/dynamic';
import { HiOutlineFlag } from 'react-icons/hi';
import { useFlagTarget } from '@/features/flags/hooks/use-flag-target';
import { useDeferredMount } from '@/features/shell/hooks/use-deferred-mount';
import type { FlagTargetType } from '@/features/flags/types/flag';
import styles from './flag-trigger.module.scss';

// The sheet (its radio list, form controls and yup schema) is split out of the listing, shop and
// member pages' first load and mounted closed once the browser is idle, or at once when opened
// first, so its open and close animations run as before.
const FlagBottomSheet = dynamic(() => import('@/features/flags/components/flag-bottom-sheet'), {
  ssr: false,
});

interface FlagTriggerProps {
  currentUserId: string | null;
  isOwnEntity: boolean;
  targetType: FlagTargetType;
  targetId: string;
}

export default function FlagTrigger({
  currentUserId,
  isOwnEntity,
  targetType,
  targetId,
}: FlagTriggerProps) {
  const { openFlagSheet, isOpen, close } = useFlagTarget({
    target_type: targetType,
    target_id: targetId,
  });
  const sheetMounted = useDeferredMount(isOpen);

  if (!currentUserId || isOwnEntity) return null;

  return (
    <>
      <button type="button" className={styles.triggerButton} onClick={openFlagSheet}>
        <HiOutlineFlag aria-hidden="true" />
        Report This {targetType.charAt(0).toUpperCase() + targetType.slice(1)}
      </button>

      {sheetMounted && (
        <FlagBottomSheet
          isOpen={isOpen}
          onClose={close}
          targetType={targetType}
          targetId={targetId}
        />
      )}
    </>
  );
}
