'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { HiDotsVertical, HiOutlineBan, HiOutlineUserCircle } from 'react-icons/hi';
import { useBlockToggle } from '@/features/blocks/hooks/use-block-toggle';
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
 * non-modal menu hung from its button; Escape and a click elsewhere close it, and focus returns
 * to the button.
 */
export default function ThreadActionsMenu({
  memberId,
  name,
  profileHref,
  profileLabel,
  canBlock,
}: ThreadActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const block = useBlockToggle({ memberId, name });
  const showBlock = canBlock && block.canBlock;

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() =>
      wrapRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus(),
    );
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    function onPointerDown(event: MouseEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  if (!profileHref && !showBlock) return null;

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.trigger}
        aria-label={`More options for ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <HiDotsVertical aria-hidden="true" />
      </button>
      {open && (
        <div id={menuId} className={styles.menu} role="menu" aria-label={`Options for ${name}`}>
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
                setOpen(false);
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
