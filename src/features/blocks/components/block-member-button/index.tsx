'use client';

import { HiOutlineBan } from 'react-icons/hi';
import { useBlockToggle } from '@/features/blocks/hooks/use-block-toggle';
import styles from './block-member-button.module.scss';

interface BlockMemberButtonProps {
  memberId: string;
  /** The name the page shows for them. */
  name: string;
}

/**
 * Block (or unblock) a member from their profile. Quiet until used — a text button with the
 * error ink — and blocking asks first, saying what it does. Renders nothing for a guest or on the
 * member's own profile.
 */
export default function BlockMemberButton({ memberId, name }: BlockMemberButtonProps) {
  const block = useBlockToggle({ memberId, name });
  if (!block.canBlock) return null;

  return (
    <>
      <button
        type="button"
        className={styles.button}
        onClick={block.toggle}
        disabled={block.isPending}
        aria-busy={block.isPending}
      >
        <HiOutlineBan aria-hidden="true" />
        {block.label}
      </button>
      {block.dialog}
    </>
  );
}
