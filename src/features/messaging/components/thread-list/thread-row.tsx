'use client';

import type { ReactNode } from 'react';
import IntentLink from '@/components/navigation/intent-link';
import { HiCamera } from 'react-icons/hi';
import Avatar from '@/components/controls/avatar';
import TypeBadge from '@/features/messaging/components/type-badge';
import { isOnline } from '@/features/messaging/hooks/use-online-status';
import { IMAGE_MESSAGE_PREVIEW } from '@/features/messaging/utils/constants';
import type { ThreadWithParticipants } from '@/features/messaging/types/thread';
import styles from './thread-row.module.scss';
import LocalDate from '@/components/indicators/local-date';
import { participantDisplayName } from '@/features/members/utils/format-name';

interface ThreadRowProps {
  thread: ThreadWithParticipants;
  currentUserId: string;
  isActive?: boolean;
  basePath?: string;
}

function formatRelativeTime(dateStr: string | null): ReactNode {
  if (!dateStr) return '';
  const relative = relativeLabel(dateStr);
  if (relative) return <time dateTime={dateStr}>{relative}</time>;
  // An older day is a calendar date: the viewer's own day from the server paint on (LocalDate).
  return <LocalDate value={dateStr} style="short" />;
}

function relativeLabel(dateStr: string): string | null {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const diffMinutes = Math.floor(diffMs / 60_000);
  const diffHours = Math.floor(diffMs / 3_600_000);

  if (diffMinutes < 1) return 'Just now';
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffHours < 48) return 'Yesterday';
  return null;
}

export default function ThreadRow({ thread, currentUserId, isActive, basePath }: ThreadRowProps) {
  const other = thread.participants.find((p) => p.member.id !== currentUserId);

  // Resolve display identity — shop name/avatar if shop context, member otherwise
  const displayName = participantDisplayName(other);

  const displayAvatar =
    other?.context_type === 'shop' && other.shop
      ? (other.shop.avatar_url ?? undefined)
      : (other?.member.avatar_url ?? undefined);

  const isUnread = thread.my_unread_count > 0;
  const otherIsOnline = isOnline(other?.member.last_seen_at ?? null);
  const href = basePath ? `${basePath}/${thread.id}` : `/dashboard/messages/${thread.id}`;

  return (
    <IntentLink href={href} className={`${styles.row}${isActive ? ` ${styles.active}` : ''}`}>
      <div className={styles.avatarWrap}>
        <Avatar name={displayName} imageUrl={displayAvatar} size="md" isOnline={otherIsOnline} />
      </div>
      <div className={styles.content}>
        <div className={styles.header}>
          <span className={`${styles.name}${isUnread ? ` ${styles.unread}` : ''}`}>
            {displayName}
          </span>
          <TypeBadge type={thread.type} />
        </div>
        {thread.listing && <p className={styles.listingTitle}>{thread.listing.title}</p>}
        <p className={styles.preview}>
          {thread.last_message_preview === IMAGE_MESSAGE_PREVIEW && (
            <HiCamera aria-hidden="true" className={styles.previewIcon} />
          )}
          {thread.last_message_preview ?? ''}
        </p>
      </div>
      <div className={styles.meta}>
        <span className={styles.timestamp}>{formatRelativeTime(thread.last_message_at)}</span>
        {isUnread && (
          <>
            <span className={styles.dot} aria-hidden="true" />
            <span className="sr-only">Unread</span>
          </>
        )}
      </div>
    </IntentLink>
  );
}
