'use client';

import BottomSheet from '@/components/layout/bottom-sheet';
import useShellStore from '@/features/shell/stores/shell-store';
import ContextSwitcher from '@/features/shell/components/context-switcher';
import styles from './context-sheet.module.scss';

/** Global "Act as" sheet; opened from anywhere via useShellStore.getState().openContextSheet(). */
export default function ContextSheet() {
  const contextSheetOpen = useShellStore.use.contextSheetOpen();
  const closeContextSheet = useShellStore.use.closeContextSheet();

  return (
    <BottomSheet
      title="Act As"
      isOpen={contextSheetOpen}
      onClose={closeContextSheet}
      cta={{ label: 'Done', onClick: closeContextSheet }}
    >
      <ContextSwitcher className={styles.switcher} />
    </BottomSheet>
  );
}
