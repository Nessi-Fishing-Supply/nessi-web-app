import type { ReactNode } from 'react';
import styles from './dialog-body.module.scss';

interface DialogBodyProps {
  children: ReactNode;
  /** The dialog's buttons, in reading order: the way out first, the action last. */
  actions: ReactNode;
}

/**
 * The body of every shop-management dialog that is more than a yes or no (invite, change role,
 * transfer, leave, delete shop): the shared `ConfirmationDialog`'s text and action row, with room
 * for a field between them. It adds no padding: `Modal` owns the panel's, so the text starts on
 * the title's edge (each dialog here used to indent its body 16px past its own title).
 */
export default function DialogBody({ children, actions }: DialogBodyProps) {
  return (
    <div className={styles.body}>
      {children}
      <div className={styles.actions}>{actions}</div>
    </div>
  );
}
