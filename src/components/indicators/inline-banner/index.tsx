import React from 'react';
import Link from 'next/link';
import { HiInformationCircle, HiCheckCircle, HiExclamation, HiXCircle } from 'react-icons/hi';
import styles from './inline-banner.module.scss';

/** The banner's one action: something it does (`onClick`) or somewhere it goes (`href`, a real link). */
export type InlineBannerAction = { label: string } & ({ onClick: () => void } | { href: string });

interface InlineBannerProps {
  variant: 'warning' | 'error' | 'info' | 'success';
  title: string;
  description?: string;
  action?: InlineBannerAction;
  className?: string;
  /** For a control this banner explains (`aria-describedby`). */
  id?: string;
  /**
   * Live-region politeness. Defaults from the variant (error/warning → assertive alert, info/success → polite status).
   * Use 'none' for persistent, static content (e.g. the hub's onboarding nudge) so it never announces on load,
   * and whenever the banner renders INSIDE another live region — nesting live regions makes announcements double.
   */
  announce?: 'assertive' | 'polite' | 'none';
}

const icons = {
  info: HiInformationCircle,
  success: HiCheckCircle,
  warning: HiExclamation,
  error: HiXCircle,
};

const InlineBanner: React.FC<InlineBannerProps> = ({
  variant,
  title,
  description,
  action,
  className,
  id,
  announce,
}) => {
  const Icon = icons[variant];
  const defaultAnnounce = variant === 'error' || variant === 'warning' ? 'assertive' : 'polite';
  const liveMode = announce ?? defaultAnnounce;

  let liveProps: React.HTMLAttributes<HTMLDivElement> = {};
  if (liveMode === 'assertive') {
    liveProps = { role: 'alert', 'aria-live': 'assertive' };
  } else if (liveMode === 'polite') {
    liveProps = { role: 'status', 'aria-live': 'polite' };
  }

  /* DS anatomy: three row siblings — Icon + Content + optional Action. The action is
     deliberately a sibling of `.body`, not a child of it: nesting it under the
     description turned it into a stacked text link and lost the DS row. There is no
     dismiss affordance by design — the DS says "not dismissible unless action taken". */
  return (
    <div id={id} className={`${styles.root} ${styles[variant]} ${className ?? ''}`} {...liveProps}>
      <Icon className={styles.icon} aria-hidden="true" />
      <div className={styles.body}>
        <p className={styles.title}>{title}</p>
        {description && <p className={styles.description}>{description}</p>}
      </div>
      {action && 'href' in action && (
        <Link className={styles.action} href={action.href}>
          {action.label}
        </Link>
      )}
      {action && 'onClick' in action && (
        <button className={styles.action} onClick={action.onClick} type="button">
          {action.label}
        </button>
      )}
    </div>
  );
};

export default InlineBanner;
