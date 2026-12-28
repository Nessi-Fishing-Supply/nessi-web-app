'use client';

import { useAvailableHeight } from '@/features/shared/hooks/use-available-height';
import EmptyState from '@/components/layout/empty-state';
import { MessagesDoodle } from '@/components/media/doodle/messages';
import InboxPanel from '@/features/messaging/components/inbox-panel';
import styles from './messages-page.module.scss';

export default function MessagesPage() {
  const { ref: shellRef, height: shellHeight } = useAvailableHeight();

  return (
    <div className={styles.shell} ref={shellRef} style={{ height: shellHeight }}>
      <div className={styles.listPanel}>
        <InboxPanel />
      </div>

      {/* Desktop only: nothing is open yet */}
      <div className={styles.chatPanel}>
        <EmptyState
          className={styles.noThreadSelected}
          icon={<MessagesDoodle />}
          message="Select a Conversation"
          description="Pick one from the list to read it and reply."
        />
      </div>
    </div>
  );
}
