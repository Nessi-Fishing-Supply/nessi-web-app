import { useId, type ReactNode } from 'react';
import styles from './settings-section.module.scss';

interface SettingsSectionProps {
  title: string;
  /** One line under the title saying what the section holds or what its setting does. */
  description?: ReactNode;
  /** The section's one control, at the far end of its header (Add address, Invite). */
  action?: ReactNode;
  /** `danger` marks the section that deletes something: its title takes the error ink. */
  tone?: 'default' | 'danger';
  /** The section's own id: the target of an in-page link (`#addresses`). */
  id?: string;
  /** The heading's id, when something outside the section points at it. */
  headingId?: string;
  children?: ReactNode;
  className?: string;
}

/**
 * The one section card of every settings page (account settings, shop settings, roles): a
 * white card with a hairline, a heading (`<h2>`), an optional one-line description and at most
 * one header action, then the section's rows or fields. Before it, account settings used
 * collapsed accordions, shop settings a borderless card with a 24px heading, and the danger
 * zone no card at all: three treatments for one idea.
 *
 * It is a `<section>` named by its heading. A page stacks them with one gap and gives each the
 * same width; the section never sets its own.
 */
export default function SettingsSection({
  title,
  description,
  action,
  tone = 'default',
  id,
  headingId,
  children,
  className,
}: SettingsSectionProps) {
  const generatedId = useId();
  const titleId = headingId ?? (id ? `${id}-heading` : generatedId);

  return (
    <section
      id={id}
      className={[styles.section, className].filter(Boolean).join(' ')}
      aria-labelledby={titleId}
      data-tone={tone}
    >
      <header className={styles.head}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        {description && <p className={styles.description}>{description}</p>}
        {action && <div className={styles.action}>{action}</div>}
      </header>
      {children && <div className={styles.body}>{children}</div>}
    </section>
  );
}
