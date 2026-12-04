import React, { AnchorHTMLAttributes, ReactNode } from 'react';
import NextLink, { LinkProps as NextLinkProps } from 'next/link';
import IntentLink from '@/components/navigation/intent-link';
import styles from './app-link.module.scss';

/**
 * The design system ships five kinds of text link: primary green, orange accent, secondary muted,
 * inline body copy and destructive. `primary` and `secondary` keep the meanings they already had
 * (`secondary` is the orange accent, drawn in accent-800 because accent-500 fails 4.5:1 as text).
 */
export type AppLinkVariant = 'primary' | 'secondary' | 'muted' | 'destructive' | 'inline';

// Props for external links
interface ExternalLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
}

// Props for internal Next.js links
interface InternalLinkProps extends NextLinkProps {
  href:
    | string
    | { pathname: string; query?: Record<string, string | number | boolean | undefined> };
}

// Combine external and internal props along with additional custom props
type AppLinkProps = (InternalLinkProps | ExternalLinkProps) & {
  /**
   * DS variant. Named `variant`, not `style`: the old name collided with the DOM `style` attribute
   * inherited from `AnchorHTMLAttributes`, so an inline style could not be passed through.
   */
  variant?: AppLinkVariant;
  underline?: boolean;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  center?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  iconPosition?: 'left' | 'right';
  /**
   * Prefetch on hover, focus or touch instead of on sight (`IntentLink`). For links that come in
   * numbers, such as the two on every card of a long list.
   */
  prefetchOnIntent?: boolean;
  children: ReactNode;
};

const AppLink: React.FC<AppLinkProps> = ({
  href,
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  underline = false,
  center = false,
  disabled = false,
  icon = null,
  iconPosition = 'left',
  prefetchOnIntent = false,
  ...props
}) => {
  // Check if it's an external link
  const isExternal = typeof href === 'string' && (href.startsWith('http') || href.startsWith('//'));

  // Generate the class names dynamically
  const linkClassName = [
    styles.link,
    styles[variant],
    styles[size],
    underline ? styles.underline : '',
    center ? styles.center : '',
    fullWidth ? styles.fullWidth : '',
    disabled ? styles.disabled : '',
  ]
    .filter(Boolean)
    .join(' ');

  const iconElement = icon && (
    <span className={styles.icon} aria-hidden="true">
      {icon}
    </span>
  );

  const content = (
    <>
      {iconPosition === 'left' && iconElement}
      {children}
      {iconPosition === 'right' && iconElement}
    </>
  );

  // A disabled link is not a link. Rendering an anchor with an href and hiding it behind
  // `pointer-events: none` still leaves it reachable by keyboard and still navigates on Enter,
  // so the disabled state renders a non-navigable element carrying `role="link"` and
  // `aria-disabled` instead — announced as a link, inert to both pointer and keyboard.
  if (disabled) {
    return (
      <span className={linkClassName} role="link" aria-disabled="true">
        {content}
      </span>
    );
  }

  if (isExternal) {
    // Handle external links
    return (
      <a href={href} className={linkClassName} target="_blank" rel="noopener noreferrer" {...props}>
        {content}
      </a>
    );
  }

  if (prefetchOnIntent) {
    // IntentLink owns `prefetch`; a caller's value would defeat the point.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { prefetch: _prefetch, ...rest } = props as Omit<InternalLinkProps, 'href'>;
    return (
      <IntentLink href={href} className={linkClassName} {...rest}>
        {content}
      </IntentLink>
    );
  }

  // Handle internal Next.js links
  return (
    <NextLink href={href} className={linkClassName} {...props}>
      {content}
    </NextLink>
  );
};

export default AppLink;
