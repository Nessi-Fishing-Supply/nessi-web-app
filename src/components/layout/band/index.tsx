import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react';
import styles from './band.module.scss';

interface BandProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'className'> {
  children: ReactNode;
  /**
   * The band's ground. Alternating them is what makes a long page read as chapters instead of one
   * continuous column — the design system's own page does exactly this.
   */
  tone?: 'page' | 'raised' | 'sunken' | 'forest';
  /** `md` (default) is a section; `lg` is a feature band that wants more air around it. */
  space?: 'md' | 'lg';
  as?: ElementType;
  className?: string;
}

/**
 * A full-bleed horizontal band.
 *
 * Bands run edge to edge and their contents sit in a `Container`. That pairing is the page layout
 * of this app: `AppShell`'s `<main>` is deliberately uncapped so a hero photograph or a forest
 * feature can bleed, while every column of text and cards stays on one shared measure.
 *
 * `forest` carries white text, so anything inside it inherits the right ink without each child
 * having to know which ground it landed on.
 */
export default function Band({
  children,
  tone = 'page',
  space = 'md',
  as: Tag = 'div',
  className,
  ...rest
}: BandProps) {
  return (
    <Tag
      {...rest}
      className={[styles.band, className].filter(Boolean).join(' ')}
      data-tone={tone}
      data-space={space}
    >
      {children}
    </Tag>
  );
}
