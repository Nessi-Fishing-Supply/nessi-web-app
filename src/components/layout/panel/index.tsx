import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react';
import styles from './panel.module.scss';

interface PanelProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'className'> {
  children: ReactNode;
  /**
   * `band` is the explanatory ground (`--surface-band`): Nessi talking rather than selling.
   * `forest` is the brand feature and carries white ink. `raised` is a quiet card ground.
   */
  tone?: 'band' | 'forest' | 'raised';
  /** `flush` drops the padding, for a panel whose photograph runs to its edge. */
  inset?: 'padded' | 'flush';
  as?: ElementType;
  className?: string;
}

/**
 * A contained, rounded block that sits inside the page column (test/home-wide-1800).
 *
 * `Band` runs edge to edge; on a wide column a page made only of bands and grids reads as one
 * surface stretched sideways. A panel is the other half of the page language: a block with its
 * own edge and ground, so a feature, an explanation or a shelf is a thing on the page rather than
 * a stripe across it. Put it inside a `Container`; it never sets its own width.
 */
export default function Panel({
  children,
  tone = 'band',
  inset = 'padded',
  as: Tag = 'div',
  className,
  ...rest
}: PanelProps) {
  return (
    <Tag
      {...rest}
      className={[styles.panel, className].filter(Boolean).join(' ')}
      data-tone={tone}
      data-inset={inset}
    >
      {children}
    </Tag>
  );
}
