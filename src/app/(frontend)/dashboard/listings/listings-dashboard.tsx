'use client';

import { countLabel, formatCount } from '@/features/shared/utils/format';
import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { HiOutlineSearch } from 'react-icons/hi';

import Button from '@/components/controls/button';
import Select from '@/components/controls/select';
import ErrorState from '@/components/indicators/error-state';
import { SkeletonGroup } from '@/components/indicators/skeleton';
import Pill from '@/components/indicators/pill';
import EmptyState from '@/components/layout/empty-state';
import OrderCardSkeleton from '@/features/orders/components/order-card-skeleton';
import { useToast } from '@/components/indicators/toast/context';
import { useAuth } from '@/features/auth/context';
import {
  useSellerListings,
  useDuplicateListing,
  useUpdateListingStatus,
  useDeleteListing,
} from '@/features/listings/hooks/use-listings';
import ListingRow from '@/features/listings/components/listing-row';
import ListingActionsMenu from '@/features/listings/components/listing-actions-menu';
import MarkSoldModal from '@/features/listings/components/mark-sold-modal';
import { listingActionErrorDescription } from '@/features/listings/utils/listing-action-error';
import DeleteListingModal from '@/features/listings/components/delete-listing-modal';
import {
  DASHBOARD_STATUS_TABS,
  DASHBOARD_TAB_LABELS,
  type DashboardStatusTab,
} from '@/features/listings/constants/status';
import {
  SELLER_LISTING_SORTS,
  attentionReason,
  filterSellerListings,
  sellerTabCount,
  sortSellerListings,
  type SellerListingSort,
} from '@/features/listings/utils/seller-listings';
import { LG_MEDIA_QUERY } from '@/features/shared/hooks/use-media-query';
import { useDeferredMount } from '@/features/shell/hooks/use-deferred-mount';
import type { SellerListing } from '@/features/listings/types/listing';

import styles from './listings-dashboard.module.scss';

// The price sheet opens from a row's price and is closed on every first paint. Its field and the
// fee breakdown (about 5 KB gzip) are split out of the page's first load; `loadQuickEditPrice`
// warms the same chunk once the browser is idle, so the sheet is there when a price is tapped.
const loadQuickEditPrice = () => import('@/features/listings/components/quick-edit-price');
const QuickEditPrice = dynamic(() => import('@/features/listings/components/quick-edit-price'), {
  ssr: false,
});

type ModalType = 'actions' | 'mark-sold' | 'delete' | 'quick-price' | null;

function isDesktop(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.(LG_MEDIA_QUERY).matches;
}

export default function ListingsDashboard() {
  const router = useRouter();
  const { showToast } = useToast();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<DashboardStatusTab>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SellerListingSort>('newest');
  const [openModal, setOpenModal] = useState<ModalType>(null);
  const quickPriceWanted = useDeferredMount(openModal === 'quick-price');
  useEffect(() => {
    if (quickPriceWanted) void loadQuickEditPrice();
  }, [quickPriceWanted]);
  // Kept until the dialog it feeds has closed: every dialog below renders only with a target.
  const [targetListing, setTargetListing] = useState<SellerListing | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [menuVariant, setMenuVariant] = useState<'sheet' | 'popover'>('sheet');
  const [actionError, setActionError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  const { data: allListings = [], isLoading, isError, refetch } = useSellerListings();
  const duplicateListing = useDuplicateListing();
  const updateStatus = useUpdateListingStatus();
  const deleteListing = useDeleteListing();

  // Re-render when the next checkout hold ends, so its row stops saying "held until" on time.
  const nextHoldEnd = useMemo(() => {
    const ends = allListings
      .map((l) => (l.hold_until ? new Date(l.hold_until).getTime() : NaN))
      .filter((t) => t > now.getTime());
    return ends.length > 0 ? Math.min(...ends) : null;
  }, [allListings, now]);

  useEffect(() => {
    if (nextHoldEnd === null) return;
    const timer = setTimeout(() => setNow(new Date()), nextHoldEnd - Date.now() + 500);
    return () => clearTimeout(timer);
  }, [nextHoldEnd]);

  const visibleListings = useMemo(
    () =>
      sortSellerListings(filterSellerListings(allListings, { tab: activeTab, query }), sort, now),
    [allListings, activeTab, query, sort, now],
  );

  // Only a visitor known to be signed out gets this line. While the session resolves the page
  // renders as normal (the listings query shows its skeleton), never "Sign in" to a member.
  if (!authLoading && !isAuthenticated) {
    return <p>Sign in to see your listings.</p>;
  }

  function openActions(listing: SellerListing, anchor: HTMLElement | null) {
    setTargetListing(listing);
    setMenuAnchor(anchor);
    setMenuVariant(anchor && isDesktop() ? 'popover' : 'sheet');
    setOpenModal('actions');
  }

  function openDialog(type: 'mark-sold' | 'delete', listing = targetListing) {
    if (!listing) return;
    setActionError(null);
    setTargetListing(listing);
    setOpenModal(type);
  }

  function openQuickPrice(listing: SellerListing) {
    setTargetListing(listing);
    setOpenModal('quick-price');
  }

  function closeModal() {
    setOpenModal(null);
    setTargetListing(null);
    setActionError(null);
    // The menu and its dialogs unmount rather than animate shut; useOverlay hands focus back to
    // whatever opened them on unmount (the row's ⋮ or price button), or to the page heading when
    // that row is gone.
  }

  function handleDuplicate() {
    if (!targetListing) return;
    const source = targetListing;
    closeModal();
    duplicateListing.mutate(source.id, {
      onSuccess: (newDraft) => {
        showToast({
          type: 'success',
          message: 'Listing Duplicated as Draft',
          description: 'Add photos to publish.',
        });
        router.push(`/dashboard/listings/new?draftId=${newDraft.id}`);
      },
      onError: () =>
        showToast({
          type: 'error',
          message: 'Couldn’t duplicate',
          description: 'Try again.',
        }),
    });
  }

  function changeStatus(status: 'archived' | 'active') {
    if (!targetListing) return;
    const listing = targetListing;
    closeModal();
    const done =
      status === 'archived'
        ? { message: 'Listing Deactivated', description: 'Hidden from public search.' }
        : { message: 'Listing Activated', description: 'Now visible to buyers.' };
    updateStatus.mutate(
      { id: listing.id, status },
      {
        onSuccess: () => showToast({ type: 'success', ...done }),
        onError: (error) =>
          showToast({
            type: 'error',
            message: status === 'archived' ? 'Couldn’t deactivate' : 'Couldn’t activate',
            description: listingActionErrorDescription(error),
          }),
      },
    );
  }

  function handleMarkSold(soldPriceCents?: number) {
    if (!targetListing) return;
    setActionError(null);
    updateStatus.mutate(
      { id: targetListing.id, status: 'sold', sold_price_cents: soldPriceCents },
      {
        onSuccess: () => {
          closeModal();
          showToast({
            type: 'success',
            message: 'Marked as Sold',
            description: 'Congratulations on the sale.',
          });
        },
        // A 409 carries the server's reason, e.g. a buyer checking out with it right now.
        onError: (error) => setActionError(listingActionErrorDescription(error)),
      },
    );
  }

  function handleDelete() {
    if (!targetListing) return;
    setActionError(null);
    const wasDraft = targetListing.status === 'draft';
    deleteListing.mutate(targetListing.id, {
      onSuccess: () => {
        closeModal();
        showToast({
          type: 'success',
          message: wasDraft ? 'Draft Deleted' : 'Listing Deleted',
          description: 'It has been removed.',
        });
      },
      onError: (error) => setActionError(listingActionErrorDescription(error)),
    });
  }

  const hasListings = allListings.some((l) => l.status !== 'deleted');

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.heading}>Your Listings</h1>
        <Button variant="primary" onClick={() => router.push('/dashboard/listings/new')}>
          Create Listing
        </Button>
      </div>

      <nav aria-label="Listing Status Filter">
        <div className={styles.tabScroller}>
          {DASHBOARD_STATUS_TABS.map((tab) => {
            const count = sellerTabCount(allListings, tab);
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                className={`${styles.tab} ${isActive ? styles.tabActive : ''}`}
                onClick={() => setActiveTab(tab)}
                aria-pressed={isActive}
              >
                {DASHBOARD_TAB_LABELS[tab]}
                <Pill className={styles.tabCount}>{formatCount(count)}</Pill>
              </button>
            );
          })}
        </div>
      </nav>

      {hasListings && (
        <div className={styles.toolbar}>
          <div className={styles.search}>
            <label htmlFor="listing-search" className="sr-only">
              Search Your Listings
            </label>
            <HiOutlineSearch className={styles.searchIcon} aria-hidden="true" />
            <input
              id="listing-search"
              type="search"
              className={styles.searchInput}
              placeholder="Search by title"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoComplete="off"
            />
          </div>
          <div className={styles.sort}>
            <Select
              name="listing-sort"
              label="Sort"
              options={SELLER_LISTING_SORTS}
              value={sort}
              onChange={(e) => setSort(e.target.value as SellerListingSort)}
            />
          </div>
        </div>
      )}

      {/* Announces the result count as the seller types or switches tabs. */}
      <p className="sr-only" role="status" aria-live="polite">
        {isLoading ? '' : `${countLabel(visibleListings.length, 'listing')} shown`}
      </p>

      {isError ? (
        <ErrorState
          variant="banner"
          message="Couldn’t load your listings"
          action={{ label: 'Try Again', onClick: () => refetch() }}
        />
      ) : isLoading ? (
        <SkeletonGroup label="Loading your listings" className={styles.list}>
          <OrderCardSkeleton count={4} />
        </SkeletonGroup>
      ) : visibleListings.length === 0 ? (
        /* The "all" tab is someone who has never listed; the others are someone who has, and is
           looking at a filter or a search that happens to be empty. Different people, different
           lines — and each gets the one action that gets them out. */
        query.trim() ? (
          <EmptyState
            message="No Matching Listings"
            description={`Nothing you have listed matches “${query.trim()}”.`}
            ctaLabel="Clear Search"
            onCtaClick={() => setQuery('')}
          />
        ) : activeTab === 'all' ? (
          <EmptyState
            message="Nothing Listed Yet"
            description="Photographs, a price, and a few honest lines about how hard you fished it. Five minutes, and nothing to pay to put it up."
            ctaLabel="Create Your First Listing"
            ctaHref="/dashboard/listings/new"
          />
        ) : (
          <EmptyState
            message="Nothing Here Right Now"
            description={`No listings in ${DASHBOARD_TAB_LABELS[activeTab].toLowerCase()} right now.`}
            ctaLabel="See All Listings"
            onCtaClick={() => setActiveTab('all')}
          />
        )
      ) : (
        <div className={styles.list}>
          {visibleListings.map((listing) => (
            <ListingRow
              key={listing.id}
              listing={listing}
              onActionsClick={openActions}
              onPriceClick={openQuickPrice}
              onDeleteClick={(l) => openDialog('delete', l)}
              note={sort === 'attention' ? attentionReason(listing, now) : null}
            />
          ))}
        </div>
      )}

      {targetListing && openModal === 'actions' && (
        <ListingActionsMenu
          listing={targetListing}
          isOpen
          variant={menuVariant}
          anchor={menuAnchor}
          onClose={closeModal}
          onMarkSold={() => openDialog('mark-sold')}
          onDeactivate={() => changeStatus('archived')}
          onActivate={() => changeStatus('active')}
          onDuplicate={handleDuplicate}
          onDelete={() => openDialog('delete')}
        />
      )}

      {targetListing && openModal === 'mark-sold' && (
        <MarkSoldModal
          listing={targetListing}
          isOpen
          onClose={closeModal}
          onConfirm={handleMarkSold}
          loading={updateStatus.isPending}
          error={actionError}
        />
      )}

      {targetListing && openModal === 'delete' && (
        <DeleteListingModal
          listing={targetListing}
          isOpen
          onClose={closeModal}
          onConfirm={handleDelete}
          loading={deleteListing.isPending}
          error={actionError}
        />
      )}

      {targetListing && openModal === 'quick-price' && (
        <QuickEditPrice listing={targetListing} isOpen onClose={closeModal} />
      )}
    </div>
  );
}
