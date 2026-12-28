import React from 'react';

import styles from './pill.module.scss';

/**
 * `new` through `active` are the Design System's own pill set. `primary` through `default` are
 * Nessi's semantic set, which predates it and is still used across orders, listings, shops and
 * messaging — both sets render as the same tinted chip.
 */
export type PillColor =
  | 'new'
  | 'verygood'
  | 'good'
  | 'fair'
  | 'shop'
  | 'tag'
  | 'active'
  | 'primary'
  | 'secondary'
  | 'error'
  | 'success'
  | 'warning'
  | 'default';

interface PillProps {
  color?: PillColor;
  children: React.ReactNode;
  className?: string;
}

const Pill: React.FC<PillProps> = ({ color = 'default', children, className }) => {
  return (
    <span className={`${styles.pill} ${styles[color]}${className ? ` ${className}` : ''}`}>
      {children}
    </span>
  );
};

export default Pill;
