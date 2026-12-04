'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAvailableHeight } from '@/features/shared/hooks/use-available-height';
import { useRouter } from 'next/navigation';
import Photo from '@/components/media/photo';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import Link from 'next/link';
import { HiChevronLeft } from 'react-icons/hi';
import { useAuth } from '@/features/auth/context';
import useContextStore from '@/features/context/stores/context-store';
import { useShopPermissions } from '@/features/shops/hooks/use-shop-permissions';
import { useThreads } from '@/features/messaging/hooks/use-threads';
import { useThread } from '@/features/messaging/hooks/use-thread';
import { useMessages } from '@/features/messaging/hooks/use-messages';
import { useMarkRead } from '@/features/messaging/hooks/use-mark-read';
import { useRealtimeMessages } from '@/features/messaging/hooks/use-realtime-messages';
import { useTypingIndicator } from '@/features/messaging/hooks/use-typing-indicator';
import { useThreadOffers } from '@/features/messaging/hooks/use-thread-offers';
import { useOfferActions } from '@/features/messaging/hooks/use-offer-actions';
import { addToCart } from '@/features/cart/services/cart';
import { useToast } from '@/components/indicators/toast/context';
import {
  acceptedOfferResolution,
  effectiveOfferStatus,
  listingAvailability as readListingAvailability,
  offerRoleFor,
  pickLiveOffer,
  type ListingAvailability,
} from '@/features/messaging/utils/offer-state';
import { inboxTabs } from '@/features/messaging/utils/inbox-tabs';
import { formatPriceExact } from '@/features/shared/utils/format';
import type { OfferStatus } from '@/features/messaging/types/offer';
import { isOnline } from '@/features/messaging/hooks/use-online-status';
import Pagination from '@/components/controls/pagination';
import Tabs from '@/components/controls/tabs';
import type { TabItem } from '@/components/controls/tabs';
import Avatar from '@/components/controls/avatar';
import Button from '@/components/controls/button';
import Pill, { type PillColor } from '@/components/indicators/pill';
import Spinner from '@/components/indicators/spinner';
import ErrorState from '@/components/indicators/error-state';
import { SkeletonCircle, SkeletonGroup, SkeletonText } from '@/components/indicators/skeleton';
import InlineBanner from '@/components/indicators/inline-banner';
import ConfirmationDialog from '@/components/layout/confirmation-dialog';
import { acceptOfferConfirmation } from '@/features/messaging/utils/offer-accept-confirmation';
import ThreadList from '@/features/messaging/components/thread-list';
import MessageThread from '@/features/messaging/components/message-thread';
import ComposeBar from '@/features/messaging/components/compose-bar';
import {
  ORDER_ONLY_THREAD_NOTICE,
  THREAD_UNAVAILABLE_MESSAGE,
} from '@/features/messaging/utils/constants';
import TypingIndicator from '@/features/messaging/components/typing-indicator';
import OfferSheet from '@/features/messaging/components/offer-sheet';
import ThreadActionsMenu from '@/features/messaging/components/thread-actions-menu';
import { useBlockedMembers } from '@/features/blocks/hooks/use-blocked-members';
import styles from './thread-page.module.scss';
import { participantDisplayName } from '@/features/members/utils/format-name';

/** The offer's tone as a Pill color; `countered` and `expired` take the neutral chip. */
const OFFER_BADGE_COLOR: Partial<Record<string, PillColor>> = {
  pending: 'warning',
  accepted: 'success',
  declined: 'error',
};

/** The header's word for where the live offer stands, from the reader's side. */
const OFFER_STATUS_LABEL: Record<OfferStatus, string> = {
  pending: 'Open',
  accepted: 'Accepted',
  declined: 'Declined',
  countered: 'Countered',
  expired: 'Expired',
};

interface ThreadPageProps {
  threadId: string;
}

export default function ThreadPage({ threadId }: ThreadPageProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [activeTabIndex, setActiveTabIndex] = useState(0);
  const [isDeclineDialogOpen, setIsDeclineDialogOpen] = useState(false);
  const [isAcceptDialogOpen, setIsAcceptDialogOpen] = useState(false);
  const [isOfferSheetOpen, setIsOfferSheetOpen] = useState(false);
  const [offerSheetMode, setOfferSheetMode] = useState<'create' | 'counter'>('create');
  const [showNewMessagePill, setShowNewMessagePill] = useState(false);

  // Thread list data
  const { data: allThreads, isLoading: isListLoading } = useThreads();
  const tabs = inboxTabs(allThreads);
  const activeType = (tabs[activeTabIndex] ?? tabs[0]).type;
  const threads = activeType ? allThreads?.filter((t) => t.type === activeType) : allThreads;

  const tabItems: TabItem[] = tabs.map(({ label, type }) => {
    const relevantThreads = type ? allThreads?.filter((t) => t.type === type) : allThreads;
    const unreadCount = relevantThreads?.reduce((sum, t) => sum + t.my_unread_count, 0) ?? 0;
    return { label, count: unreadCount > 0 ? unreadCount : undefined };
  });

  // Active thread data
  const {
    data: thread,
    isLoading: isThreadLoading,
    isError: isThreadError,
    refetch: refetchThread,
  } = useThread(threadId);

  const {
    data,
    isLoading: isMessagesLoading,
    isError: isMessagesError,
    refetch: refetchMessages,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useMessages(threadId);

  useRealtimeMessages(threadId, user?.id ?? null);
  const { startTyping, isOtherTyping } = useTypingIndicator(threadId, user?.id ?? null);

  // Offer handling. Every offer in the thread, from its rows: the live one (pending or accepted)
  // is the one anyone can act on, and only the party it is addressed to can answer it.
  const { showToast } = useToast();
  const { data: threadOffers } = useThreadOffers(threadId);
  const liveOffer = pickLiveOffer(threadOffers ?? []);
  // Acting as a shop whose role grants Pricing, the viewer answers offers made to the shop's
  // seller as the shop (the server checks the same permission). Their own purchases stay theirs.
  const activeContext = useContextStore.use.activeContext();
  const { permissions: shopPermissions } = useShopPermissions(
    activeContext.type === 'shop' ? activeContext.shopId : '',
  );
  const offerActorId =
    user && liveOffer && activeContext.type === 'shop' && shopPermissions.pricing === 'full'
      ? liveOffer.buyer_id === user.id
        ? user.id
        : liveOffer.seller_id
      : user?.id;
  // Accepting an offer does not hold the item: it can sell to someone else, or be taken down,
  // while the price is held. Until the thread has loaded, assume it is still for sale.
  const listingAvailability: ListingAvailability = thread
    ? readListingAvailability(thread.listing)
    : 'available';
  const liveOfferRole =
    liveOffer && offerActorId
      ? offerRoleFor(liveOffer, offerActorId, undefined, listingAvailability)
      : 'none';
  const liveOfferResolution =
    liveOffer && offerActorId
      ? acceptedOfferResolution(liveOffer, offerActorId, listingAvailability)
      : null;
  const offerActions = useOfferActions({
    offerId: liveOffer?.id ?? '',
    onError: (error) =>
      showToast({
        type: 'error',
        message: 'Couldn’t update the offer',
        description: error.message,
      }),
  });
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  // Why "Check out at $X" could not go ahead, said beside the button instead of doing nothing.
  const [checkoutProblem, setCheckoutProblem] = useState<string | null>(null);
  const isOfferActionPending =
    offerActions.accept.isPending ||
    offerActions.decline.isPending ||
    offerActions.counter.isPending ||
    isCheckingOut;

  // Accepted: the buyer checks out at the agreed price, which checkout reads from the offer.
  const handleCheckoutOffer = async () => {
    if (!liveOffer) return;
    setCheckoutProblem(null);
    setIsCheckingOut(true);
    try {
      await addToCart(liveOffer.listing_id, 'offer');
    } catch (error) {
      // Already in the cart is fine; anything else is not.
      const status = (error as { status?: number }).status;
      if (status !== 409) {
        setIsCheckingOut(false);
        setCheckoutProblem(
          status === 404
            ? 'This item is no longer for sale, so checkout cannot go ahead.'
            : error instanceof Error && error.message
              ? `Checkout could not start: ${error.message}`
              : 'Checkout could not start. Try again.',
        );
        // The item may have sold or been taken down: refresh what the thread knows.
        refetchThread();
        return;
      }
    }
    router.push('/checkout');
  };

  const { ref: shellRef, height: shellHeight } = useAvailableHeight();

  // Scroll management
  const messageAreaRef = useRef<HTMLDivElement>(null);
  const previousScrollHeightRef = useRef(0);
  const hasScrolledToBottomRef = useRef(false);

  useEffect(() => {
    if (messageAreaRef.current && data && !hasScrolledToBottomRef.current) {
      messageAreaRef.current.scrollTop = messageAreaRef.current.scrollHeight;
      previousScrollHeightRef.current = messageAreaRef.current.scrollHeight;
      hasScrolledToBottomRef.current = true;
    }
  }, [data]);

  useEffect(() => {
    const container = messageAreaRef.current;
    if (!container || !data || !hasScrolledToBottomRef.current) return;
    const newScrollHeight = container.scrollHeight;
    const diff = newScrollHeight - previousScrollHeightRef.current;
    if (diff > 0 && previousScrollHeightRef.current > 0) {
      container.scrollTop += diff;
    }
    previousScrollHeightRef.current = newScrollHeight;
  }, [data]);

  // Reset scroll state when switching threads
  useEffect(() => {
    hasScrolledToBottomRef.current = false;
    previousScrollHeightRef.current = 0;
  }, [threadId]);

  // The pill belongs to one thread; drop it during render when the thread changes.
  const [pillThreadId, setPillThreadId] = useState(threadId);
  if (pillThreadId !== threadId) {
    setPillThreadId(threadId);
    setShowNewMessagePill(false);
  }

  function isNearBottom() {
    const el = messageAreaRef.current;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 150;
  }

  const latestMessageId = data?.pages[0]?.messages[0]?.id;
  useEffect(() => {
    if (!latestMessageId || !hasScrolledToBottomRef.current) return;
    if (isNearBottom()) {
      messageAreaRef.current?.scrollTo({
        top: messageAreaRef.current.scrollHeight,
        behavior: 'smooth',
      });
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reacts to a new message after measuring scroll position in the DOM
      setShowNewMessagePill(false);
    } else {
      setShowNewMessagePill(true);
    }
  }, [latestMessageId]);

  // Loading older messages is upward pagination, so the scroll position has to be anchored: the
  // browser keeps scrollTop, and prepending a page silently pushes what you were reading off the
  // bottom. Recording the height at request time is what the effect above measures against.
  // Pagination owns the observer and the manual fallback button; this only keeps the anchor.
  const handleLoadOlder = useCallback(() => {
    const container = messageAreaRef.current;
    if (container) previousScrollHeightRef.current = container.scrollHeight;
    fetchNextPage();
  }, [fetchNextPage]);

  const markRead = useMarkRead();
  useEffect(() => {
    if (threadId) markRead.mutate(threadId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadId, latestMessageId]);

  const otherParticipant = thread?.participants.find((p) => p.member.id !== user?.id);
  const currentUserParticipant = thread?.participants.find((p) => p.member.id === user?.id);

  // Resolve display identity — shop name/avatar/link if shop context, member otherwise
  const otherDisplayName = participantDisplayName(otherParticipant);

  // The route's metadata can only say "Messages"; name the conversation once we know who it is
  // with, so a tab switch or a screen reader's window list says more than that (audit A-M1).
  useEffect(() => {
    if (!otherParticipant) return;
    document.title = `${otherDisplayName} · Messages | Nessi`;
  }, [otherParticipant, otherDisplayName]);

  const otherDisplayAvatar =
    otherParticipant?.context_type === 'shop' && otherParticipant.shop
      ? (otherParticipant.shop.avatar_url ?? undefined)
      : (otherParticipant?.member.avatar_url ?? undefined);

  const otherProfileHref =
    otherParticipant?.context_type === 'shop' && otherParticipant.shop?.slug
      ? `/shop/${otherParticipant.shop.slug}`
      : otherParticipant?.member.slug
        ? `/member/${otherParticipant.member.slug}`
        : null;
  const currentUserRole = currentUserParticipant?.role;
  const otherIsShop = otherParticipant?.context_type === 'shop' && !!otherParticipant.shop;
  const profileLabel = otherIsShop ? 'View shop' : 'View profile';
  // Blocks are between members: offered only member to member, never with or as a shop.
  const canBlockOther =
    !!otherParticipant &&
    !otherIsShop &&
    currentUserParticipant?.context_type !== 'shop' &&
    activeContext.type === 'member';
  const { data: blockedMembers } = useBlockedMembers();
  const iBlockedOther =
    !!otherParticipant &&
    (blockedMembers ?? []).some((b) => b.blocked_id === otherParticipant.member.id);
  // The server says when a block either way stops sending; it does not say who blocked whom, so the
  // blocked side sees only that this conversation is closed to new messages and offers.
  const sendingUnavailable = thread?.can_send === false && !iBlockedOther;
  // A block, but an order between the two is still in flight: the conversation stays open for
  // that order (text and photos only), for both sides.
  const orderOnly = thread?.order_only === true && thread?.can_send !== false;
  const isThreadInactive =
    thread?.status === 'archived' ||
    thread?.status === 'closed' ||
    (iBlockedOther && !orderOnly) ||
    sendingUnavailable;

  const handleMakeOffer = () => {
    if (isThreadInactive || orderOnly) return;
    setOfferSheetMode('create');
    setIsOfferSheetOpen(true);
  };

  const handleCounterOffer = () => {
    if (liveOfferRole !== 'respond' || isThreadInactive) return;
    setOfferSheetMode('counter');
    setIsOfferSheetOpen(true);
  };

  const handleOfferCreated = (newOffer: { thread_id: string }) => {
    if (newOffer.thread_id) router.push(`/dashboard/messages/${newOffer.thread_id}`);
  };

  const listingId = thread?.listing_id ?? liveOffer?.listing_id ?? '';
  const listingTitle = thread?.listing?.title ?? '';
  const listingPriceCents = thread?.listing?.price_cents ?? 0;
  const sellerId =
    liveOffer?.seller_id ?? thread?.participants.find((p) => p.role === 'seller')?.member.id ?? '';
  const liveOfferStatus = liveOffer ? effectiveOfferStatus(liveOffer) : null;
  // A resolved accepted offer is no longer "accepted" in tone: bought/sold reads as done, the rest
  // as over.
  const liveOfferBadge = liveOfferResolution
    ? liveOfferResolution.kind === 'bought' || liveOfferResolution.kind === 'sold'
      ? 'accepted'
      : 'expired'
    : liveOfferStatus;
  const liveOfferHint =
    liveOfferRole === 'respond'
      ? 'Waiting for you'
      : liveOfferRole === 'waiting'
        ? `Waiting for ${otherDisplayName}`
        : liveOfferRole === 'checkout'
          ? 'Ready to check out'
          : liveOfferRole === 'awaiting_payment'
            ? 'Waiting for checkout'
            : null;

  const messages = data
    ? data.pages
        .slice()
        .reverse()
        .flatMap((page) => [...page.messages].reverse())
    : [];

  const isEmpty = messages.length === 0;
  const isLoading = isThreadLoading || isMessagesLoading;
  const isError = isThreadError || isMessagesError;

  return (
    <div className={styles.shell} ref={shellRef} style={{ height: shellHeight }}>
      {/* ─── Left: Thread list (desktop only) ─── */}
      <div className={styles.listPanel}>
        <div className={styles.listHeader}>
          {/* An <h2>: the page's one <h1> names the conversation, in the chat panel, which is
              the only panel shown on a phone (audit A-M2). */}
          <h2 className={styles.heading}>Messages</h2>
        </div>
        <div className={styles.tabsWrap}>
          <Tabs
            items={tabItems}
            activeIndex={activeTabIndex}
            onChange={setActiveTabIndex}
            ariaLabel="Conversation types"
            fit
          />
        </div>
        <div className={styles.listContent}>
          {isListLoading ? (
            <SkeletonGroup className={styles.skeleton} label="Loading your conversations">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className={styles.skeletonRow}>
                  <SkeletonCircle size="md" />
                  <div className={styles.skeletonBody}>
                    <SkeletonText width="55%" />
                    <SkeletonText width="75%" size="sm" />
                  </div>
                </div>
              ))}
            </SkeletonGroup>
          ) : threads && user ? (
            <ThreadList
              threads={threads}
              currentUserId={user.id}
              activeThreadId={threadId}
              basePath="/dashboard/messages"
            />
          ) : null}
        </div>
      </div>

      {/* ─── Center: Chat area ─── */}
      <div className={styles.chatPanel}>
        <h1 className="sr-only">
          {otherParticipant ? `Conversation with ${otherDisplayName}` : 'Conversation'}
        </h1>
        {/* Mobile back header */}
        <div className={styles.mobileHeader}>
          <Button
            iconOnly
            variant="quiet"
            className={styles.backBtn}
            onClick={() => router.push('/dashboard/messages')}
            ariaLabel="Back to messages"
          >
            <HiChevronLeft aria-hidden="true" />
          </Button>
          {otherParticipant &&
            (otherProfileHref ? (
              <Link href={otherProfileHref} className={styles.mobileHeaderInfo}>
                {/* Decorative: the name is printed beside it (audit A-N3). */}
                <Avatar
                  size="sm"
                  name={otherDisplayName}
                  imageUrl={otherDisplayAvatar}
                  isOnline={isOnline(otherParticipant.member.last_seen_at ?? null)}
                  decorative
                />
                <span className={styles.mobileHeaderName}>{otherDisplayName}</span>
                {isOnline(otherParticipant.member.last_seen_at ?? null) && (
                  <span className="sr-only">, online</span>
                )}
              </Link>
            ) : (
              <div className={styles.mobileHeaderInfo}>
                <Avatar
                  size="sm"
                  name={otherDisplayName}
                  imageUrl={otherDisplayAvatar}
                  isOnline={isOnline(otherParticipant.member.last_seen_at ?? null)}
                  decorative
                />
                <span className={styles.mobileHeaderName}>{otherDisplayName}</span>
                {isOnline(otherParticipant.member.last_seen_at ?? null) && (
                  <span className="sr-only">, online</span>
                )}
              </div>
            ))}
          {otherParticipant && (
            <ThreadActionsMenu
              memberId={otherParticipant.member.id}
              name={otherDisplayName}
              profileHref={otherProfileHref}
              profileLabel={profileLabel}
              canBlock={canBlockOther}
            />
          )}
        </div>

        {/* Desktop chat header */}
        <div className={styles.chatHeader}>
          {otherParticipant && (
            <>
              <div className={styles.chatHeaderInner}>
                <Avatar
                  size="md"
                  name={otherDisplayName}
                  imageUrl={otherDisplayAvatar}
                  isOnline={isOnline(otherParticipant.member.last_seen_at ?? null)}
                  decorative
                />
                <div className={styles.chatHeaderMeta}>
                  <span className={styles.chatHeaderName}>{otherDisplayName}</span>
                  <span className={styles.chatHeaderStatus}>
                    {isOnline(otherParticipant.member.last_seen_at ?? null)
                      ? 'Active now'
                      : 'Offline'}
                  </span>
                </div>
              </div>
              <div className={styles.chatHeaderActions}>
                {otherProfileHref && (
                  <Link href={otherProfileHref} className={styles.chatHeaderProfileLink}>
                    {profileLabel}
                  </Link>
                )}
                <ThreadActionsMenu
                  memberId={otherParticipant.member.id}
                  name={otherDisplayName}
                  profileHref={otherProfileHref}
                  profileLabel={profileLabel}
                  canBlock={canBlockOther}
                />
              </div>
            </>
          )}
        </div>

        {/* Thread context bar — what the conversation is about, and where the offer stands */}
        {thread && (thread.listing || liveOffer) && (
          <div className={styles.contextBar}>
            {thread.listing && (
              <Link href={`/listing/${thread.listing.id}`} className={styles.contextBarListing}>
                {thread.listing.image_url && (
                  <div className={styles.contextBarThumb}>
                    <Photo
                      {...listingThumbnail(thread.listing.image_url)!}
                      alt=""
                      fill
                      sizes="32px"
                      style={{ objectFit: 'cover' }}
                    />
                  </div>
                )}
                <span className={styles.contextBarListingTitle}>{thread.listing.title}</span>
                <span className={styles.contextBarListingPrice}>
                  {formatPriceExact(thread.listing.price_cents)}
                </span>
              </Link>
            )}
            {liveOffer && liveOfferStatus && (
              <div className={styles.contextBarOffer}>
                <span className={styles.contextBarOfferAmount}>
                  {liveOffer.parent_offer_id ? 'Counter-offer' : 'Offer'}:{' '}
                  {formatPriceExact(liveOffer.amount_cents)}
                </span>
                {liveOfferResolution?.link && (
                  <Link href={liveOfferResolution.link.href} className={styles.contextBarOfferLink}>
                    {liveOfferResolution.link.label}
                  </Link>
                )}
                <Pill color={OFFER_BADGE_COLOR[liveOfferBadge ?? ''] ?? 'default'}>
                  {liveOfferResolution?.title ??
                    liveOfferHint ??
                    OFFER_STATUS_LABEL[liveOfferStatus]}
                </Pill>
              </div>
            )}
          </div>
        )}

        {/* Messages area */}
        {isLoading ? (
          <div className={styles.messageArea}>
            <div className={styles.chatSkeleton}>
              <Spinner size="lg" label="Loading conversation" />
            </div>
          </div>
        ) : isError ? (
          <div className={styles.messageArea}>
            <ErrorState
              variant="banner"
              message="Couldn’t load this conversation"
              action={{
                label: 'Try again',
                onClick: () => {
                  refetchThread();
                  refetchMessages();
                },
              }}
            />
          </div>
        ) : (
          <div className={styles.messageArea} ref={messageAreaRef}>
            <Pagination
              direction="up"
              scrollRoot={messageAreaRef}
              onLoadMore={handleLoadOlder}
              hasMore={!!hasNextPage}
              isLoading={isFetchingNextPage}
              loadMoreLabel="Load older messages"
              renderLoading={() => (
                <SkeletonGroup label="Loading older messages" className={styles.loadingMore}>
                  <SkeletonText width="70%" size="sm" />
                </SkeletonGroup>
              )}
            />
            {isEmpty ? (
              <div className={styles.emptyChat}>
                <p className={styles.emptyChatText}>Send a message to get started</p>
              </div>
            ) : (
              <MessageThread
                messages={messages}
                currentUserId={user?.id ?? ''}
                otherParticipantLastReadAt={otherParticipant?.last_read_at}
                offers={threadOffers}
                offerActorId={offerActorId}
                onAcceptOffer={() => setIsAcceptDialogOpen(true)}
                onDeclineOffer={() => setIsDeclineDialogOpen(true)}
                onCounterOffer={handleCounterOffer}
                onCheckoutOffer={handleCheckoutOffer}
                isOfferActionPending={isOfferActionPending}
                listingAvailability={listingAvailability}
                onOfferAgain={handleMakeOffer}
                checkoutProblem={checkoutProblem}
              />
            )}
            {showNewMessagePill && (
              <button
                className={styles.newMessagePill}
                onClick={() => {
                  messageAreaRef.current?.scrollTo({
                    top: messageAreaRef.current.scrollHeight,
                    behavior: 'smooth',
                  });
                  setShowNewMessagePill(false);
                }}
                aria-label="Scroll to new message"
              >
                New message
              </button>
            )}
          </div>
        )}

        {isOtherTyping && (
          <TypingIndicator name={otherParticipant?.member.first_name ?? 'Someone'} />
        )}
        {isThreadInactive && !sendingUnavailable && (
          <div className={styles.inactiveBanner}>
            <InlineBanner
              variant="info"
              title={
                iBlockedOther
                  ? `You blocked ${otherDisplayName}`
                  : thread?.status === 'archived'
                    ? 'This conversation is archived'
                    : 'This conversation is closed'
              }
              description={
                iBlockedOther
                  ? 'Neither of you can send messages or offers here. Unblock them from the ⋮ menu to talk again.'
                  : undefined
              }
            />
          </div>
        )}
        {orderOnly && !isThreadInactive && (
          <div className={styles.inactiveBanner}>
            <InlineBanner variant="info" title={ORDER_ONLY_THREAD_NOTICE} />
          </div>
        )}
        <ComposeBar
          threadId={threadId}
          disabled={isThreadInactive}
          disabledReason={sendingUnavailable ? THREAD_UNAVAILABLE_MESSAGE : undefined}
          threadType={thread?.type}
          currentUserRole={currentUserRole}
          onMakeOffer={orderOnly ? undefined : handleMakeOffer}
          onTyping={startTyping}
        />
      </div>

      {/* Dialogs */}
      {liveOffer && (
        <ConfirmationDialog
          isOpen={isAcceptDialogOpen}
          onClose={() => setIsAcceptDialogOpen(false)}
          onConfirm={() => {
            offerActions.accept.mutate();
            setIsAcceptDialogOpen(false);
          }}
          confirmLabel="Accept offer"
          {...acceptOfferConfirmation({
            amountCents: liveOffer.amount_cents,
            itemTitle: thread?.listing?.title,
            buyerName: thread?.participants.find((p) => p.role === 'buyer')?.member.first_name,
            confirmerRole: currentUserRole === 'buyer' ? 'buyer' : 'seller',
          })}
        />
      )}
      <ConfirmationDialog
        isOpen={isDeclineDialogOpen}
        onClose={() => setIsDeclineDialogOpen(false)}
        onConfirm={() => {
          offerActions.decline.mutate();
          setIsDeclineDialogOpen(false);
        }}
        title="Decline this offer?"
        message="They will be told you declined. They can still make a new offer."
        confirmLabel="Decline"
        variant="destructive"
      />

      {listingPriceCents > 0 && (
        <OfferSheet
          isOpen={isOfferSheetOpen}
          onClose={() => setIsOfferSheetOpen(false)}
          listingId={listingId}
          listingTitle={listingTitle}
          listingPriceCents={listingPriceCents}
          sellerId={sellerId}
          mode={offerSheetMode}
          currentOfferAmountCents={liveOffer?.amount_cents}
          offerId={liveOffer?.id}
          onOfferCreated={handleOfferCreated}
        />
      )}
    </div>
  );
}
