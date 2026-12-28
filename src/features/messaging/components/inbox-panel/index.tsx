'use client';

import { useState } from 'react';
import { useAuth } from '@/features/auth/context';
import { useThreads } from '@/features/messaging/hooks/use-threads';
import { inboxTabs } from '@/features/messaging/utils/inbox-tabs';
import Tabs from '@/components/controls/tabs';
import type { TabItem } from '@/components/controls/tabs';
import EmptyState from '@/components/layout/empty-state';
import { MessagesDoodle } from '@/components/media/doodle/messages';
import ErrorState from '@/components/indicators/error-state';
import { SkeletonCircle, SkeletonGroup, SkeletonText } from '@/components/indicators/skeleton';
import ThreadList from '@/features/messaging/components/thread-list';
import styles from './inbox-panel.module.scss';

const SKELETON_COUNT = 6;

interface InboxPanelProps {
  /** The open conversation, marked in the list (the thread page, from `lg`). */
  activeThreadId?: string;
  /**
   * The inbox page's panel is the page: its title is the `<h1>`. Beside an open conversation the
   * `<h1>` names that conversation, so the same title is an `<h2>` there (audit A-M2).
   */
  headingLevel?: 1 | 2;
}

/**
 * The inbox column: title, the conversation-type tabs and the thread list. One component for the
 * inbox page and for the column beside an open conversation, so the list keeps its title, its
 * tab rail and its rows in the same place when a conversation opens. It fills the column the page
 * puts it in (a flex column: the page owns the width and when the column shows).
 */
export default function InboxPanel({ activeThreadId, headingLevel = 1 }: InboxPanelProps) {
  const { user } = useAuth();
  const [activeTabIndex, setActiveTabIndex] = useState(0);
  const { data: allThreads, isLoading, isError, refetch } = useThreads();

  const tabs = inboxTabs(allThreads);
  const activeTab = tabs[activeTabIndex] ?? tabs[0];
  const threads = activeTab.type
    ? allThreads?.filter((t) => t.type === activeTab.type)
    : allThreads;

  const tabItems: TabItem[] = tabs.map(({ label, type }) => {
    const relevant = type ? allThreads?.filter((t) => t.type === type) : allThreads;
    const unread = relevant?.reduce((sum, t) => sum + t.my_unread_count, 0) ?? 0;
    return { label, count: unread > 0 ? unread : undefined };
  });

  const Heading = headingLevel === 1 ? 'h1' : 'h2';

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <Heading className={styles.heading}>Messages</Heading>
      </div>
      <Tabs
        items={tabItems}
        activeIndex={activeTabIndex}
        onChange={setActiveTabIndex}
        ariaLabel="Conversation Types"
        fit
      />
      <div className={styles.content}>
        {isLoading ? (
          <SkeletonGroup className={styles.skeleton} label="Loading your messages">
            {Array.from({ length: SKELETON_COUNT }).map((_, i) => (
              <div key={i} className={styles.skeletonRow}>
                <SkeletonCircle size="md" />
                <div className={styles.skeletonBody}>
                  <SkeletonText width="55%" />
                  <SkeletonText width="75%" size="sm" />
                </div>
              </div>
            ))}
          </SkeletonGroup>
        ) : isError ? (
          <ErrorState
            variant="banner"
            message="Couldn’t load your messages"
            action={{ label: 'Try Again', onClick: () => refetch() }}
          />
        ) : !threads || threads.length === 0 ? (
          <EmptyState
            icon={<MessagesDoodle />}
            message="No Messages Yet"
            description={activeTab.empty}
            ctaLabel="Browse Gear"
            ctaHref="/search"
          />
        ) : user ? (
          <ThreadList
            threads={threads}
            currentUserId={user.id}
            activeThreadId={activeThreadId}
            basePath="/dashboard/messages"
          />
        ) : null}
      </div>
    </div>
  );
}
