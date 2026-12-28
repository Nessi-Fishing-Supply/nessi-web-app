'use client';

import { useId, useState, type FormEvent } from 'react';
import BottomSheet from '@/components/layout/bottom-sheet';
import Button from '@/components/controls/button';
import RadioButton from '@/components/controls/radio-button';
import Textarea from '@/components/controls/text-area';
import { useReportProblem } from '@/features/orders/hooks/use-report-problem';
import {
  PROBLEM_DESCRIPTION_MAX,
  PROBLEM_DESCRIPTION_MIN,
  type ProblemReasonOption,
} from '@/features/orders/utils/lifecycle';
import styles from './report-problem-modal.module.scss';

interface ReportProblemModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string;
  onReported: () => void;
  /** The reasons open for this order now (`availableProblemReasons`). */
  reasons: ProblemReasonOption[];
}

/**
 * The buyer's "Report a problem": a reason from a fixed list and a description. Sending it holds
 * the seller's payment and puts the order under review. No photos: the only image upload in the
 * app is scoped to message threads, so the copy asks the buyer to keep them for the team.
 */
export default function ReportProblemModal({
  isOpen,
  onClose,
  orderId,
  onReported,
  reasons,
}: ReportProblemModalProps) {
  const fieldId = useId();
  // A stalled order has one reason only ("Seller hasn't shipped"): it is chosen for the buyer.
  const onlyReason = reasons.length === 1 ? reasons[0].value : '';
  const [picked, setReason] = useState('');
  const reason = picked || onlyReason;
  const notShipped = reason === 'not_shipped';
  const [description, setDescription] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const report = useReportProblem({
    onSuccess: () => {
      setReason('');
      setDescription('');
      setSubmitted(false);
      onReported();
    },
  });

  const trimmed = description.trim();
  const reasonError = submitted && !reason ? 'Choose what went wrong.' : undefined;
  const descriptionError =
    submitted && trimmed.length < PROBLEM_DESCRIPTION_MIN
      ? `Tell us a little more (at least ${PROBLEM_DESCRIPTION_MIN} characters).`
      : undefined;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!reason || trimmed.length < PROBLEM_DESCRIPTION_MIN || report.isPending) return;
    report.mutate({ orderId, reason, description: trimmed });
  }

  return (
    // A bottom sheet on a phone, like every other dialog raised from a tap (DS overlay type 6).
    <BottomSheet isOpen={isOpen} onClose={onClose} title="Report a Problem">
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <p className={styles.intro}>
          {notShipped
            ? 'Your payment stays on hold while we look into it, and the seller is not paid. We contact the seller and email you with next steps.'
            : 'Your payment stays on hold while we look into it, so the seller is not paid until it is sorted. We review every report and email you with next steps.'}
        </p>

        <RadioButton
          name="reason"
          id={`${fieldId}-reason`}
          label="What went wrong?"
          options={reasons.map(({ value, label }) => ({ value, label }))}
          value={reason}
          onChange={setReason}
          error={reasonError}
          variant="cards"
          isRequired
        />

        <Textarea
          name="description"
          id={`${fieldId}-description`}
          label="Describe the Problem"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder={
            notShipped
              ? 'When you last heard from the seller, and anything they have said.'
              : 'What you expected, what arrived, and anything the seller has said.'
          }
          helperText={
            notShipped
              ? undefined
              : 'Keep any photos of the item and packaging. We will ask for them by email.'
          }
          error={descriptionError}
          rows={5}
          maxLength={PROBLEM_DESCRIPTION_MAX}
          isRequired
        />

        {report.error && (
          <p className={styles.error} role="alert">
            {report.error.message}
          </p>
        )}

        <div className={styles.actions}>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={report.isPending}>
            Send Report
          </Button>
        </div>
      </form>
    </BottomSheet>
  );
}
