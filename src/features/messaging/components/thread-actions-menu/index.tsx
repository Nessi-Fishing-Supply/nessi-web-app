'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { HiDotsVertical, HiOutlineBan, HiOutlineUserCircle } from 'react-icons/hi';
import { useBlockToggle } from '@/features/blocks/hooks/use-block-toggle';
import { useMenu } from '@/components/controls/menu';
import Button from '@/components/controls/button';
import styles from './thread-actions-menu.module.scss';

interface ThreadActionsMenuProps {
  /** The member behind the other side of the conversation. */
  memberId: string;
  /** The name the header shows for them. */
  name: string;
  /** Their profile or shop page, when they have one. */
  profileHref: string | null;
  profileLabel: string;
  /**
   * Blocks are between members, so a conversation with a shop, or one read as a shop, offers no
   * Block: it would block the person behind the shop, not the shop.
   */
  canBlock: boolean;
}

/**
 * The ⋮ menu in a conversation's header, at every width: View profile, and Block / Unblock. A
 * non-modal menu hung from its button, with the shared `useMenu` keyboard behavior; Escape and a
 * click elsewhere close it, and focus returns to the button.
 */
export default function ThreadActionsMenu({
  memberId,
  name,
  profileHref,
  profileLabel,
  canBlock,
}: ThreadActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const block = useBlockToggle({ memberId, name });
  const showBlock = canBlock && block.canBlock;
  // The shared menu-button behavior (audit A-M5): arrows, Home / End, typeahead, Escape and Tab.
  const { triggerRef, menuRef, onTriggerKeyDown, onMenuKeyDown, closeAndFocusTrigger } = useMenu<
    HTMLButtonElement,
    HTMLDivElement
  >({ isOpen: open, onOpenChange: setOpen });

  if (!profileHref && !showBlock) return null;

  return (
    <div className={styles.wrap}>
      <Button
        ref={triggerRef}
        iconOnly
        variant="quiet"
        className={styles.trigger}
        ariaLabel={`More options for ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onTriggerKeyDown}
      >
        <HiDotsVertical aria-hidden="true" />
      </Button>
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          className={styles.menu}
          role="menu"
          aria-label={`Options for ${name}`}
          onKeyDown={onMenuKeyDown}
        >
          {profileHref && (
            <Link
              href={profileHref}
              role="menuitem"
              className={styles.item}
              onClick={() => setOpen(false)}
            >
              <HiOutlineUserCircle aria-hidden="true" />
              {profileLabel}
            </Link>
          )}
          {showBlock && (
            <button
              type="button"
              role="menuitem"
              className={`${styles.item} ${block.isBlocked ? '' : styles.danger}`}
              disabled={block.isPending}
              aria-busy={block.isPending}
              onClick={() => {
                // Back to the ⋮ button first, so the confirmation dialog captures it as its
                // opener and returns focus there.
                closeAndFocusTrigger();
                block.toggle();
              }}
            >
              <HiOutlineBan aria-hidden="true" />
              {block.label}
            </button>
          )}
        </div>
      )}
      {block.dialog}
    </div>
  );
}
