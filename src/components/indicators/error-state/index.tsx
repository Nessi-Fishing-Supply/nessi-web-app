import React from 'react';
import { HiExclamationCircle } from 'react-icons/hi';

import Button from '@/components/controls/button';
import InlineBanner from '@/components/indicators/inline-banner';
import { HookDoodle } from '@/components/media/doodle/hook';

import styles from './error-state.module.scss';

/**
 * ErrorState — the design system's Error States molecule, in the three shapes the DS names:
 * an inline error, a page-level banner, and the 404.
 *
 * The DS's own language rules apply to every string that reaches this component: specific, honest,
 * human; never an error code; always a path forward. `error.message` from a thrown exception is not
 * copy — do not render it.
 *
 * `banner` DRAWS NOTHING OF ITS OWN. It composes InlineBanner, which is the DS's page-level error
 * banner. The two were separate implementations of one molecule and had already drifted apart
 * (8px radius against the DS's 10px, an error-500 icon against error-700 copy, and a bare
 * underlined text link where the DS draws an action button with a real tap target).
 *
 * `inline` is for NON-FIELD inline errors only — a row that failed to load, a value that could not
 * be resolved. Field-level validation errors are Input's job and Input already owns them: it renders
 * `errorMessage` through its own `.errorText`, wired to the field with `aria-describedby` and
 * `aria-invalid`. Reaching for ErrorState inside a form field would strand the error outside that
 * wiring and announce it twice.
 *
 * `404` is the empty-state pattern — a 96px doodle (the bare hook unless the caller passes
 * another), serif headline, a description no wider than 280px, a primary CTA — with the DS's own
 * "The one that got away." as the default headline. It renders an `<h1>`: every surface that uses it is a whole page, and the app shell
 * already provides the `<main>` landmark, so this component must not declare a second one.
 */

/** A CTA that acts (`onClick`) or one that navigates (`href`). Both are drawn as the primary CTA. */
export type ErrorStateAction =
  | { label: string; onClick: () => void }
  | { label: string; href: string };

interface ErrorStateProps {
  variant: 'inline' | 'banner' | '404';
  /** The error itself. Becomes the banner's title, or the 404's description line. */
  message: string;
  description?: string;
  /** 404 only. The serif headline above the message. */
  headline?: string;
  /**
   * 404 only. The headline's element. `h1` (the default) because every route that uses it is a
   * whole page; a lower level is for the one place it is shown inside another page (the component
   * library, which has its own `<h1>`).
   */
  headlineAs?: 'h1' | 'h2' | 'h3';
  /** 404 only. A doodle from `components/media/doodle`, passed bare; this component sizes it. */
  icon?: React.ReactNode;
  action?: ErrorStateAction;
  className?: string;
}

/** The DS names this headline explicitly for the 404. Overridable, because not every error is a 404. */
const DEFAULT_HEADLINE = 'The one that got away.';

const ErrorState: React.FC<ErrorStateProps> = ({
  variant,
  message,
  description,
  headline = DEFAULT_HEADLINE,
  headlineAs: Headline = 'h1',
  icon,
  action,
  className,
}) => {
  if (variant === 'inline') {
    return (
      <span
        className={[styles.inline, className].filter(Boolean).join(' ')}
        role="alert"
        aria-live="assertive"
      >
        <HiExclamationCircle className={styles.inlineIcon} aria-hidden="true" />
        <span>{message}</span>
      </span>
    );
  }

  if (variant === 'banner') {
    // A navigating CTA has no place in a banner — InlineBanner's action is a button by design, and
    // every production consumer passes a retry handler.
    const bannerAction = action && 'onClick' in action ? action : undefined;

    return (
      <InlineBanner
        variant="error"
        title={message}
        description={description}
        action={bannerAction}
        className={className}
      />
    );
  }

  return (
    <div className={[styles.page, className].filter(Boolean).join(' ')}>
      <span className={styles.pageIcon} aria-hidden="true">
        {icon ?? <HookDoodle />}
      </span>

      <Headline className={styles.pageHeadline}>{headline}</Headline>
      <p className={styles.pageMessage}>{message}</p>
      {description && <p className={styles.pageDescription}>{description}</p>}

      {action && (
        <div className={styles.pageAction}>
          {'href' in action ? (
            <Button href={action.href} variant="primary">
              {action.label}
            </Button>
          ) : (
            <Button variant="primary" onClick={action.onClick}>
              {action.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

export default ErrorState;
