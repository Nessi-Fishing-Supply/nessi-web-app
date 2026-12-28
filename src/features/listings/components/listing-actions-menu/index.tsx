'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { useRouter } from 'next/navigation';

import BottomSheet from '@/components/layout/bottom-sheet';
import InlineBanner from '@/components/indicators/inline-banner';
import { MODAL_ROOT_ID } from '@/features/shared/constants/dom-ids';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import type { ListingStatus, SellerListing } from '@/features/listings/types/listing';
import { formatHoldTime, isOnHold } from '@/features/listings/utils/seller-listings';

import styles from './listing-actions-menu.module.scss';

interface ListingActionsMenuProps {
  listing: SellerListing;
  isOpen: boolean;
  onClose: () => void;
  /**
   * `sheet` below `lg` (a bottom sheet, like quick price and the auth sheets); `popover` at `lg`,
   * anchored under the row's ⋮ button like the account menu. The caller picks at click time.
   */
  variant?: 'sheet' | 'popover';
  /** The ⋮ button the popover hangs from, and where focus returns when it closes. */
  anchor?: HTMLElement | null;
  /**
   * Each action is the caller's to carry out. The menu never closes itself first: the dialogs
   * these open are keyed on the same listing, so closing first (clearing the listing) was why
   * Mark as sold and Delete opened nothing.
   */
  onMarkSold: () => void;
  onDeactivate: () => void;
  onActivate: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

interface ActionItem {
  label: string;
  onClick: () => void;
  variant?: 'danger';
  disabled?: boolean;
}

export default function ListingActionsMenu({
  listing,
  isOpen,
  onClose,
  variant = 'sheet',
  anchor = null,
  onMarkSold,
  onDeactivate,
  onActivate,
  onDuplicate,
  onDelete,
}: ListingActionsMenuProps) {
  const router = useRouter();
  const noteId = useId();
  const status = listing.status as ListingStatus;
  const onHold = isOnHold(listing);
  // A `reserved` row whose hold lapsed is on sale again; the server treats it as active.
  const isLive = status === 'active' || (status === 'reserved' && !onHold);

  function go(href: string) {
    onClose();
    router.push(href);
  }

  const actions: ActionItem[] = [];

  if (status === 'draft') {
    actions.push({
      label: 'Resume Draft',
      onClick: () => go(`/dashboard/listings/new?draftId=${listing.id}`),
    });
  } else {
    if (isLive || onHold || status === 'sold') {
      actions.push({ label: 'View Listing', onClick: () => go(`/listing/${listing.id}`) });
    }
    actions.push({ label: 'Edit', onClick: () => go(`/dashboard/listings/${listing.id}/edit`) });
    actions.push({ label: 'Duplicate', onClick: onDuplicate });
  }

  if (isLive || onHold) {
    actions.push({ label: 'Mark as Sold', onClick: onMarkSold, disabled: onHold });
    actions.push({ label: 'Deactivate', onClick: onDeactivate, disabled: onHold });
  }

  if (status === 'archived') {
    actions.push({ label: 'Activate', onClick: onActivate });
  }

  actions.push({ label: 'Delete', onClick: onDelete, variant: 'danger', disabled: onHold });

  const holdNote =
    onHold && listing.hold_until ? (
      <InlineBanner
        id={noteId}
        variant="warning"
        // Static while the menu is open, and already the description of each disabled action.
        announce="none"
        className={styles.holdNote}
        title="A buyer is checking out with this right now."
        description={`Mark as Sold, Deactivate and Delete come back when the hold ends at ${formatHoldTime(listing.hold_until)}.`}
      />
    ) : null;

  const list = (
    <ul className={styles.actionList} role="list">
      {actions.map((action) => (
        <li key={action.label}>
          <button
            type="button"
            className={`${styles.actionButton} ${action.variant === 'danger' ? styles.actionDanger : ''}`}
            onClick={action.onClick}
            disabled={action.disabled}
            aria-describedby={action.disabled && holdNote ? noteId : undefined}
          >
            {action.label}
          </button>
        </li>
      ))}
    </ul>
  );

  if (variant === 'popover') {
    return (
      <ActionsPopover title={listing.title} isOpen={isOpen} onClose={onClose} anchor={anchor}>
        {holdNote}
        {list}
      </ActionsPopover>
    );
  }

  return (
    <BottomSheet title={listing.title} isOpen={isOpen} onClose={onClose}>
      {holdNote}
      {list}
    </BottomSheet>
  );
}

/**
 * The `lg` presentation: a non-modal panel hung from the ⋮ button, the account menu's pattern. No
 * scrim and no Tab trap; Escape and a click elsewhere close it, and focus goes back to the button.
 */
function ActionsPopover({
  title,
  isOpen,
  onClose,
  anchor,
  children,
}: {
  title: string;
  isOpen: boolean;
  onClose: () => void;
  anchor: HTMLElement | null;
  children: React.ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [position, setPosition] = useState<{ top: number; right: number } | null>(null);
  const mounted = useIsMounted();
  const portalTarget = mounted ? document.getElementById(MODAL_ROOT_ID) : null;

  useLayoutEffect(() => {
    if (!isOpen || !anchor) return;
    function place() {
      const rect = anchor!.getBoundingClientRect();
      setPosition({ top: rect.bottom, right: window.innerWidth - rect.right });
    }
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [isOpen, anchor]);

  useEffect(() => {
    if (!isOpen) return;
    const frame = requestAnimationFrame(() =>
      panelRef.current?.querySelector<HTMLElement>('button:not([disabled])')?.focus(),
    );
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
        anchor?.focus();
      }
    }
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || anchor?.contains(target)) return;
      onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [isOpen, onClose, anchor]);

  // The page unmounts this popover rather than flipping isOpen, so the focused item disappears
  // with it. Hand focus back to the ⋮ button when it was lost with the panel; a dialog the chosen
  // action opens then captures the ⋮ button as its own opener and returns focus there too.
  useEffect(() => {
    if (!isOpen) return;
    const panel = panelRef;
    return () => {
      const active = document.activeElement;
      const lost = !active || active === document.body || !active.isConnected;
      if ((lost || panel.current?.contains(active)) && anchor?.isConnected) anchor.focus();
    };
  }, [isOpen, anchor]);

  if (!isOpen || !portalTarget) return null;

  return ReactDOM.createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-labelledby={titleId}
      className={styles.popover}
      style={position ? { top: position.top, right: position.right } : undefined}
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null;
        if (next && !panelRef.current?.contains(next) && !anchor?.contains(next)) onClose();
      }}
    >
      <p id={titleId} className={styles.popoverTitle}>
        {title}
      </p>
      {children}
    </div>,
    portalTarget,
  );
}
