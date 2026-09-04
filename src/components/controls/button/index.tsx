// components/controls/button
import React from 'react';
import styles from './button.module.scss';

type ButtonProps = {
  children: React.ReactNode;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  /** React 19 ref-as-prop — assigned to the native <button> (used by BottomSheet initialFocusRef). */
  ref?: React.Ref<HTMLButtonElement>;
  type?: 'button' | 'submit';
  style?: 'primary' | 'secondary' | 'ghost' | 'dark' | 'light' | 'danger';
  /** DS size step. `sm` holds a 44px tap target below the md breakpoint, then drops to 36px. */
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  /** No-op — every button is a pill now. Kept so existing call sites keep compiling. */
  round?: boolean;
  outline?: boolean;
  marginBottom?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
  loader?: React.ReactNode;
  ariaLabel?: string;
};

export default function Button({
  children,
  onClick,
  ref,
  type = 'button',
  style = 'primary',
  size = 'md',
  fullWidth = false,
  round = false,
  outline = false,
  disabled = false,
  marginBottom = false,
  icon = null,
  iconPosition = 'right',
  loading = false,
  loader = <span className={styles.loader}></span>, // Default loader spinner
  ariaLabel,
}: ButtonProps) {
  const isDisabled = disabled || loading;

  // Determine if loader should be rendered
  const renderLoader = loading && loader;

  // `.base` carries the shape, size scaffolding and states; the variant and size classes layer on
  // top. Built as a filtered list so the class attribute has no blank entries or stray newlines.
  const className = [
    styles.base,
    styles[style],
    styles[size],
    outline && styles.outline,
    round && styles.round,
    fullWidth && styles.fullWidth,
    marginBottom && styles.marginBottom,
  ]
    .filter(Boolean)
    .join(' ');

  // Determine the button's content based on loading, icon, and iconPosition
  const buttonContent = (
    <>
      {/* Loader or icon on the left if iconPosition is 'left' */}
      {renderLoader && iconPosition === 'left' && <span className={styles.icon}>{loader}</span>}
      {!renderLoader && icon && iconPosition === 'left' && (
        <span className={styles.icon}>{icon}</span>
      )}

      {/* Button text */}
      {children}

      {/* Loader or icon on the right if no iconPosition is specified or it's 'right' */}
      {renderLoader && iconPosition === 'right' && <span className={styles.icon}>{loader}</span>}
      {!renderLoader && icon && iconPosition === 'right' && (
        <span className={styles.icon}>{icon}</span>
      )}
    </>
  );

  return (
    <button
      ref={ref}
      type={type}
      onClick={onClick}
      className={className}
      disabled={isDisabled}
      aria-busy={loading}
      aria-label={ariaLabel || undefined}
    >
      {buttonContent}
    </button>
  );
}
