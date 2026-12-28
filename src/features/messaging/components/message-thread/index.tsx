'use client';

import { useState, useCallback, type ReactNode } from 'react';
import { HiShieldCheck } from 'react-icons/hi';
import Avatar from '@/components/controls/avatar';
import MessageNode from '@/features/messaging/components/message-node';
import ListingNode from '@/features/messaging/components/message-node/listing-node';
import ImageNode from '@/features/messaging/components/message-node/image-node';
import dynamic from 'next/dynamic';
import { useDeferredMount } from '@/features/shell/hooks/use-deferred-mount';

// The viewer is split out, mounted once the thread is idle or the moment an image is opened, so
// the inbox's first load does not carry it.
const PhotoViewer = dynamic(() => import('@/components/layout/photo-viewer'), { ssr: false });
import OfferBubble from '@/features/messaging/components/offer-bubble';
import type { MessageWithSender } from '@/features/messaging/types/message';
import type { ImageAttachment } from '@/features/messaging/types/message';
import type { Offer, OfferStatus } from '@/features/messaging/types/offer';
import type { RedactedKind } from '@/libs/moderation';
import {
  acceptedOfferResolution,
  effectiveOfferStatus,
  offerRoleFor,
  type ListingAvailability,
} from '@/features/messaging/utils/offer-state';
import { formatMessageTime } from '@/features/messaging/utils/format-message-time';
import { redactionNote } from '@/features/messaging/utils/redaction-note';
import styles from './message-thread.module.scss';
import { formatDate } from '@/features/shared/utils/dates';

export type { MessageWithSender };

interface MessageThreadProps {
  messages: MessageWithSender[];
  currentUserId: string;
  className?: string;
  otherParticipantLastReadAt?: string | null;
  /**
   * The thread's offer rows. Each offer bubble takes its status, expiry and actions from its row;
   * the snapshot in the message is only a fallback for an offer with no row.
   */
  offers?: Offer[];
  /** Called with the offer id the viewer is answering. */
  onAcceptOffer?: (offerId: string) => void;
  onCounterOffer?: (offerId: string) => void;
  onDeclineOffer?: (offerId: string) => void;
  /** The buyer's "Check out at $X" on an accepted offer. */
  onCheckoutOffer?: (offerId: string) => void;
  isOfferActionPending?: boolean;
  /**
   * Whose side the viewer answers offers for. Shop staff with Pricing answer offers to the shop as
   * its seller; defaults to `currentUserId`.
   */
  offerActorId?: string;
  /** Whether the thread's item can still be bought; an accepted offer on a sold item is over. */
  listingAvailability?: ListingAvailability;
  /** The buyer's "Make another offer" on an accepted offer whose window closed. */
  onOfferAgain?: () => void;
  /** Why the last "Check out at $X" could not go ahead. */
  checkoutProblem?: string | null;
  /** The log's accessible name: who the conversation is with ("Messages with Priya Nair"). */
  label?: string;
}

function formatDateSeparator(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 86400000);
  const msgDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  if (msgDay.getTime() === today.getTime()) return 'Today';
  if (msgDay.getTime() === yesterday.getTime()) return 'Yesterday';

  return formatDate(date);
}

function isSameDay(a: string, b: string): boolean {
  const da = new Date(a);
  const db = new Date(b);
  return (
    da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
  );
}

const formatTime = formatMessageTime;

/** Messages a person wrote: the ones drawn as bubbles and gathered into runs. */
const isBubble = (m: MessageWithSender) => m.type === 'text' || m.type === 'image';

/** Two bubbles belong to one run when one person sent both within this many minutes. */
const RUN_GAP_MS = 5 * 60_000;

function inSameRun(a: MessageWithSender | null, b: MessageWithSender | null): boolean {
  return (
    !!a &&
    !!b &&
    isBubble(a) &&
    isBubble(b) &&
    a.sender_id === b.sender_id &&
    isSameDay(a.created_at, b.created_at) &&
    Math.abs(new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) <= RUN_GAP_MS
  );
}

function redactedKinds(metadata: MessageWithSender['metadata']): RedactedKind[] {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return [];
  const value = (metadata as Record<string, unknown>).redacted;
  return Array.isArray(value) ? (value as RedactedKind[]) : [];
}

export default function MessageThread({
  messages,
  currentUserId,
  className,
  otherParticipantLastReadAt,
  offers,
  onAcceptOffer,
  offerActorId,
  onCounterOffer,
  onDeclineOffer,
  onCheckoutOffer,
  isOfferActionPending,
  listingAvailability = 'available',
  onOfferAgain,
  checkoutProblem,
  label = 'Messages',
}: MessageThreadProps) {
  const offersById = new Map((offers ?? []).map((o) => [o.id, o]));
  const [lightboxImages, setLightboxImages] = useState<ImageAttachment[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const viewerMounted = useDeferredMount(lightboxOpen);

  const handleImageClick = useCallback((images: ImageAttachment[], index: number) => {
    setLightboxImages(images);
    setLightboxIndex(index);
    setLightboxOpen(true);
  }, []);

  const handleLightboxClose = useCallback(() => {
    setLightboxOpen(false);
  }, []);

  const lastSentMessageIndex = messages.reduce((last, m, i) => {
    return m.sender_id === currentUserId && isBubble(m) ? i : last;
  }, -1);

  return (
    <div
      className={`${styles.thread}${className ? ` ${className}` : ''}`}
      role="log"
      aria-label={label}
      aria-live="polite"
    >
      {viewerMounted ? (
        <PhotoViewer
          isOpen={lightboxOpen}
          onClose={handleLightboxClose}
          items={lightboxImages.map((image, index) => ({
            id: image.url,
            src: image.url,
            alt: image.alt ?? `Image ${index + 1} of ${lightboxImages.length}`,
          }))}
          initialIndex={lightboxIndex}
          label="Image Viewer"
        />
      ) : null}
      {messages.map((message, index) => {
        const prevMessage = index > 0 ? messages[index - 1] : null;
        const nextMessage = index < messages.length - 1 ? messages[index + 1] : null;
        const showSeparator =
          !prevMessage || !isSameDay(prevMessage.created_at, message.created_at);
        const separator = showSeparator ? (
          <div
            className={styles.dateSeparator}
            role="separator"
            aria-label={formatDateSeparator(message.created_at)}
          >
            <span>{formatDateSeparator(message.created_at)}</span>
          </div>
        ) : null;

        /** A line that belongs to the conversation, not to either person: centered, no bubble. */
        const centered = (node: ReactNode) => (
          <div key={message.id} className={styles.item}>
            {separator}
            <div className={styles.nodeRow}>{node}</div>
          </div>
        );

        if (message.type === 'system' || message.type === 'nudge') {
          return centered(<MessageNode message={message} />);
        }

        if (message.type === 'listing_node') {
          return centered(
            <ListingNode
              metadata={
                message.metadata as {
                  listing_id?: string;
                  title?: string;
                  price_cents?: number;
                  image_url?: string;
                  status?: string;
                } | null
              }
            />,
          );
        }

        if (message.type === 'custom_request_node') {
          return centered(<p className={styles.customRequest}>Custom Request</p>);
        }

        const isSent = message.sender_id === currentUserId;
        const senderName = `${message.sender.first_name} ${message.sender.last_name}`;
        // A run is one person's consecutive bubbles a few minutes apart: they sit close together,
        // and the avatar, the tail corner and the time appear once, on the run's last bubble.
        const joinsPrev = !showSeparator && inSameRun(prevMessage, message);
        const joinsNext = inSameRun(message, nextMessage);
        const isRead =
          isSent &&
          index === lastSentMessageIndex &&
          !!otherParticipantLastReadAt &&
          new Date(otherParticipantLastReadAt) > new Date(message.created_at);

        /** One person's message: their side, their avatar at the run's end, the time under it. */
        const sided = (node: ReactNode, groupClassName = '') => (
          <div key={message.id} className={`${styles.item}${joinsPrev ? ` ${styles.joined}` : ''}`}>
            {separator}
            <div className={`${styles.row} ${isSent ? styles.sent : styles.received}`}>
              {!isSent && (
                <div className={styles.avatarWrap} aria-hidden="true">
                  {!joinsNext && (
                    <Avatar
                      size="sm"
                      name={senderName}
                      imageUrl={message.sender.avatar_url ?? undefined}
                    />
                  )}
                </div>
              )}
              <div
                className={`${styles.bubbleGroup}${joinsNext ? '' : ` ${styles.runEnd}`}${groupClassName ? ` ${groupClassName}` : ''}`}
              >
                {node}
                {!joinsNext && (
                  <p className={styles.meta}>
                    <time dateTime={message.created_at}>{formatTime(message.created_at)}</time>
                    {isRead && <span className={styles.readReceipt}>Read</span>}
                  </p>
                )}
              </div>
            </div>
          </div>
        );

        if (message.type === 'offer_node') {
          const meta = message.metadata as Record<string, unknown> | null;
          // Support both snake_case (new) and camelCase (legacy) metadata keys
          const amountCents =
            (meta?.amount_cents as number | undefined) ??
            (meta?.amountCents as number | undefined) ??
            0;
          const originalPriceCents = (meta?.original_price_cents as number | undefined) ?? 0;
          const offerId = meta?.offer_id as string | undefined;
          const row = offerId ? offersById.get(offerId) : undefined;
          const snapshotStatus = ((meta?.status as string | undefined) ?? 'expired') as OfferStatus;
          const status = row ? effectiveOfferStatus(row) : snapshotStatus;
          const expiresAt = row?.expires_at ?? (meta?.expires_at as string | undefined);
          const viewerId = offerActorId ?? currentUserId;
          const role = row ? offerRoleFor(row, viewerId, undefined, listingAvailability) : 'none';
          const resolution = row
            ? acceptedOfferResolution(row, viewerId, listingAvailability)
            : null;
          const hint =
            role === 'waiting'
              ? 'Waiting for an answer'
              : role === 'awaiting_payment'
                ? 'Waiting for the buyer to check out'
                : undefined;

          return sided(
            <OfferBubble
              amount={row?.amount_cents ?? amountCents}
              originalPrice={originalPriceCents}
              expiresAt={expiresAt ? new Date(expiresAt) : new Date()}
              status={status}
              isCounter={!!(row?.parent_offer_id ?? meta?.parent_offer_id)}
              hint={hint}
              resolution={resolution}
              onOfferAgain={onOfferAgain}
              {...(role === 'respond' && offerId
                ? {
                    onAccept: onAcceptOffer && (() => onAcceptOffer(offerId)),
                    onCounter: onCounterOffer && (() => onCounterOffer(offerId)),
                    onDecline: onDeclineOffer && (() => onDeclineOffer(offerId)),
                    isPending: isOfferActionPending,
                  }
                : {})}
              {...(role === 'checkout' && offerId && onCheckoutOffer
                ? {
                    onCheckout: () => onCheckoutOffer(offerId),
                    isPending: isOfferActionPending,
                    checkoutProblem,
                  }
                : {})}
            />,
            styles.offerGroup,
          );
        }

        if (message.type === 'image') {
          const meta = message.metadata as { images?: ImageAttachment[] } | null;
          const images = meta?.images ?? [];
          return sided(
            <ImageNode
              images={images}
              onImageClick={(imgIndex) => handleImageClick(images, imgIndex)}
            />,
          );
        }

        // text (default)
        return sided(
          <>
            <div
              className={`${styles.bubble} ${isSent ? styles.bubbleSent : styles.bubbleReceived}`}
              aria-label={`${message.sender.first_name}: ${message.content}`}
            >
              {message.content}
            </div>
            {isSent && message.is_filtered && (
              <p className={styles.filterNote}>
                <HiShieldCheck aria-hidden="true" className={styles.filterNoteIcon} />
                <span>{redactionNote(redactedKinds(message.metadata))}</span>
              </p>
            )}
          </>,
        );
      })}
    </div>
  );
}
