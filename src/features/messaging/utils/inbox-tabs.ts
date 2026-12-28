import type { ThreadType } from '@/features/messaging/types/thread';

export interface InboxTab {
  label: string;
  type?: ThreadType;
  /** What the empty tab says. */
  empty: string;
}

/**
 * The inbox tabs, named for what a member is looking for rather than the thread type behind them
 * (audit SB-P6). "Requests" (custom gear requests) only appears for a member who has one: nothing
 * in the app starts that kind of thread yet.
 */
const ALL_TABS: InboxTab[] = [
  { label: 'All', empty: 'Ask a seller about a listing and the conversation starts here.' },
  {
    label: 'Questions',
    type: 'inquiry',
    empty: 'Questions you ask about a listing, and questions about yours, land here.',
  },
  {
    label: 'Offers',
    type: 'offer',
    empty: 'Offers you make, and offers made on your gear, land here.',
  },
  {
    label: 'People',
    type: 'direct',
    empty: 'Conversations started from a member or shop profile show up here.',
  },
  {
    label: 'Requests',
    type: 'custom_request',
    empty: 'Nobody has asked you to find them anything yet.',
  },
];

export function inboxTabs(threads: { type: ThreadType }[] | undefined): InboxTab[] {
  const hasRequests = (threads ?? []).some((t) => t.type === 'custom_request');
  return ALL_TABS.filter((tab) => tab.type !== 'custom_request' || hasRequests);
}
