import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react';
import styles from './container.module.scss';

interface ContainerProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'className'> {
  children: ReactNode;
  /**
   * `wide` (default) is the page content column — 1440px, the width every browse and detail
   * surface should share. `prose` is the 600px reading measure for long-form copy.
   */
  size?: 'wide' | 'prose';
  /** Defaults to `div`. Pass `section` when the container IS the landmark. */
  as?: ElementType;
  className?: string;
}

/**
 * The page content column.
 *
 * `AppShell`'s `<main>` is deliberately full-bleed and has no gutters, so that a page can run a
 * hero or a colored band edge to edge. The cost of that was every page inventing its own column:
 * before this component, `browse-landing` hand-rolled `max-width: var(--width-page-max)` and most
 * other routes simply ran full width at any viewport.
 *
 * So the rule is: bands are full-bleed, their CONTENTS sit in a Container. On a phone it is just
 * the page gutter; the max-width only bites once there is room to spare.
 */
export default function Container({
  children,
  size = 'wide',
  as: Tag = 'div',
  className,
  ...rest
}: ContainerProps) {
  return (
    <Tag
      {...rest}
      className={[styles.container, className].filter(Boolean).join(' ')}
      data-size={size}
    >
      {children}
    </Tag>
  );
}
