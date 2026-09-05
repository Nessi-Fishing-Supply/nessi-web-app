// components/controls/button
import React from 'react';
import styles from './button.module.scss';

/**
 * Everything the native `<button>` accepts, minus the attributes this component owns, is forwarded
 * to the element. That is what makes `style` — the real DOM attribute — passable again now that the
 * variant prop no longer squats on the name.
 */
type ButtonProps = Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'type' | 'onClick' | 'disabled' | 'children' | 'className' | 'aria-busy' | 'aria-label'
> & {
  /** Optional so an icon-only button can pass its glyph through `icon` and carry no label text. */
  children?: React.ReactNode;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  /** React 19 ref-as-prop — assigned to the native <button> (used by BottomSheet initialFocusRef). */
  ref?: React.Ref<HTMLButtonElement>;
  type?: 'button' | 'submit';
  /**
   * DS variant. Named `variant`, not `style`: the old name shadowed the DOM `style` attribute and
   * made an inline style impossible to pass.
   */
  variant?: 'primary' | 'secondary' | 'ghost' | 'dark' | 'light' | 'danger';
  /** DS size step. `sm` holds a 44px tap target below the md breakpoint, then drops to 36px. */
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  /** No-op — every button is a pill now. Kept so existing call sites keep compiling. */
  round?: boolean;
  /**
   * Square, circular button sized to the tap-target floor at every step. `ariaLabel` is required
   * with it — there is no visible text for a screen reader to announce.
   */
  iconOnly?: boolean;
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
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  round = false,
  iconOnly = false,
  outline = false,
  disabled = false,
  marginBottom = false,
  icon = null,
  iconPosition = 'right',
  loading = false,
  loader = <span className={styles.loader}></span>, // Default loader spinner
  ariaLabel,
  ...rest
}: ButtonProps) {
  const isDisabled = disabled || loading;

  // An icon-only button has no accessible name of its own: whatever it renders is a glyph, and
  // react-icons emits `aria-hidden` SVGs. Without `ariaLabel` a screen reader announces it as
  // "button" and nothing else, so this is a development-time warning rather than a silent pass.
  if (process.env.NODE_ENV !== 'production' && iconOnly && !ariaLabel) {
    console.warn(
      'Button: `iconOnly` renders no visible text, so `ariaLabel` is required. Without it the ' +
        'button has no accessible name.',
    );
  }

  // Determine if loader should be rendered
  const renderLoader = loading && loader;

  // `.base` carries the shape, size scaffolding and states; the variant and size classes layer on
  // top. Built as a filtered list so the class attribute has no blank entries or stray newlines.
  const className = [
    styles.base,
    styles[variant],
    styles[size],
    outline && styles.outline,
    round && styles.round,
    iconOnly && styles.iconOnly,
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
      {...rest}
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
