import type { FormEvent, ReactNode } from 'react';
import { HiArrowLeft } from 'react-icons/hi';
import styles from './step-shell.module.scss';

interface StepShellProps {
  /** The step's question. It is the page's `<h1>`: one step is on screen at a time. */
  title: string;
  subtitle?: string;
  /** Renders "Back" above the title. The first step has none. */
  onBack?: () => void;
  /** Makes the step a form, so its primary button submits and Enter works. */
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  /** The step's actions: one primary button, and at most one quiet way past it. */
  footer: ReactNode;
  children: ReactNode;
}

/**
 * The one frame every onboarding step sits in: Back, the question, its one-line reason, the
 * step's own controls, then the actions at the foot of the card (pinned above the phone's home
 * indicator when the step is taller than the screen). Each of the five steps used to restate
 * these in its own stylesheet, and they had drifted: two insets, two "Back" links, a title that
 * touched the first field on one step, actions floating mid-card on a phone.
 */
export default function StepShell({
  title,
  subtitle,
  onBack,
  onSubmit,
  footer,
  children,
}: StepShellProps) {
  const content = (
    <>
      {onBack && (
        <button type="button" className={styles.back} onClick={onBack}>
          <HiArrowLeft aria-hidden="true" />
          Back
        </button>
      )}
      <header className={styles.header}>
        {/* Focusable by script only: the wizard moves focus here when the step changes. */}
        <h1 className={styles.title} tabIndex={-1}>
          {title}
        </h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </header>
      <div className={styles.body}>{children}</div>
      <div className={styles.footer}>{footer}</div>
    </>
  );

  return onSubmit ? (
    <form className={styles.step} onSubmit={onSubmit} noValidate>
      {content}
    </form>
  ) : (
    <div className={styles.step}>{content}</div>
  );
}
