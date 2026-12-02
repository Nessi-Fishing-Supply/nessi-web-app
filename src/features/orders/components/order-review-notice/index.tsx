import { HiOutlineShieldExclamation } from 'react-icons/hi';
import { PROBLEM_REASONS } from '@/features/orders/utils/lifecycle';
import type { OrderDispute } from '@/features/orders/types/order';
import styles from './order-review-notice.module.scss';

interface OrderReviewNoticeProps {
  /** Whose view this is: the copy says what happens next for that party. */
  role: 'buyer' | 'seller';
  /** The open report, if the order was frozen by one. A card dispute freezes it with none. */
  dispute?: OrderDispute | null;
  /**
   * Only the report itself, without the "Under review" heading and what-happens-next line: the
   * buyer's order page already says both in its status header.
   */
  reportOnly?: boolean;
}

/**
 * What a `disputed` order says to the two people on it. Resolution is manual (there is no admin
 * UI), so the copy promises only what the team does: review it and email both of you.
 */
export default function OrderReviewNotice({
  role,
  dispute,
  reportOnly = false,
}: OrderReviewNoticeProps) {
  const reason = dispute
    ? (PROBLEM_REASONS.find((r) => r.value === dispute.reason)?.label ?? dispute.reason)
    : null;
  const reportedOn = dispute
    ? new Date(dispute.created_at).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  return (
    <section className={styles.notice} aria-label={reportOnly ? 'Your report' : 'Under review'}>
      {!reportOnly && (
        <div className={styles.head}>
          <HiOutlineShieldExclamation className={styles.icon} aria-hidden="true" />
          <p className={styles.title}>Under review</p>
        </div>
      )}

      {dispute && (
        <dl className={styles.report}>
          <div>
            <dt>{role === 'buyer' ? 'You reported' : 'The buyer reported'}</dt>
            <dd>
              {reason}, {reportedOn}
            </dd>
          </div>
          <div>
            <dt>{role === 'buyer' ? 'What you wrote' : 'Their words'}</dt>
            <dd className={styles.description}>{dispute.description}</dd>
          </div>
        </dl>
      )}

      {!reportOnly && (
        <p className={styles.next}>
          {role === 'buyer'
            ? 'Your payment is on hold and the seller has not been paid. We review it and email you. If we need photos of the item or packaging, we will ask.'
            : 'Your payment for this sale is on hold while we review it. We email you and the buyer with what happens next. Replying to the buyer in Messages often sorts it out sooner.'}
        </p>
      )}
    </section>
  );
}
