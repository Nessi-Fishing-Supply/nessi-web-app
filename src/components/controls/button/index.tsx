// components/controls/button
import React from 'react';
import Link from 'next/link';
import styles from './button.module.scss';

/** The props every Button shares, whether it renders a `<button>` or a link. */
type SharedProps = {
  /** Optional so an icon-only button can pass its glyph through `icon` and carry no label text. */
  children?: React.ReactNode;
  /**
   * DS variant. Named `variant`, not `style`: the old name shadowed the DOM `style` attribute and
   * made an inline style impossible to pass.
   */
  variant?: 'primary' | 'secondary' | 'ghost' | 'inverse' | 'dark' | 'light' | 'danger' | 'quiet';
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
  /**
   * A placement class from the caller's own stylesheet: position, margin, grid area, and for the
   * `quiet` variant the ink and glyph size. Never the button's shape, height or fill — those are
   * the variant's and size's, and overriding them is how 68 hand-rolled icon buttons drifted.
   */
  className?: string;
};

/** Attributes the component owns; a forwarded attribute may not clobber them. */
type Owned =
  | 'type'
  | 'onClick'
  | 'disabled'
  | 'children'
  | 'className'
  | 'aria-busy'
  | 'aria-label';

/**
 * A `<button>`. Everything the native element accepts, minus the attributes this component owns, is
 * forwarded — that is what makes `style`, the real DOM attribute, passable.
 */
type ButtonElementProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, Owned> &
  SharedProps & {
    href?: undefined;
    onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
    /** React 19 ref-as-prop — assigned to the native <button> (BottomSheet initialFocusRef). */
    ref?: React.Ref<HTMLButtonElement>;
    type?: 'button' | 'submit';
  };

/**
 * A link that looks like a button: a CTA that NAVIGATES. Renders `next/link` with exactly the
 * classes the button would carry, so the 15 hand-restated "link styled as a button" rules and the
 * two files that imported this component's private stylesheet can use the component instead.
 *
 * Disabled or busy renders an `<a role="link">` with no `href` and `aria-disabled`, so no activation
 * path — click, middle-click, modified click, Enter — can navigate while it is inert. Disabled is
 * not focusable (as a disabled `<button>`); busy stays focusable and `aria-busy` (as a busy button).
 *
 * Server-safe: without `onClick` or `loading` it passes `next/link` no function, so a Server
 * Component can render it.
 */
type LinkElementProps = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, Owned | 'href'> &
  SharedProps & {
    href: string;
    onClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
    ref?: React.Ref<HTMLAnchorElement>;
    /** Forwarded to `next/link`. */
    prefetch?: boolean;
    replace?: boolean;
    scroll?: boolean;
  };

type ButtonProps = ButtonElementProps | LinkElementProps;

export default function Button(props: ButtonProps) {
  if (props.href !== undefined) return <LinkButton {...props} />;
  return <NativeButton {...props} />;
}

/** The class list both elements carry: `.base` plus the variant, size and modifier classes. */
function buttonClassName({
  variant = 'primary',
  size = 'md',
  outline = false,
  round = false,
  iconOnly = false,
  fullWidth = false,
  marginBottom = false,
  className,
}: SharedProps) {
  return [
    styles.base,
    styles[variant],
    styles[size],
    outline && styles.outline,
    round && styles.round,
    iconOnly && styles.iconOnly,
    fullWidth && styles.fullWidth,
    marginBottom && styles.marginBottom,
    className,
  ]
    .filter(Boolean)
    .join(' ');
}

/** An icon-only control has no visible text, so without `ariaLabel` it has no accessible name. */
function warnIfUnnamed(iconOnly: boolean | undefined, ariaLabel: string | undefined) {
  if (process.env.NODE_ENV !== 'production' && iconOnly && !ariaLabel) {
    console.warn(
      'Button: `iconOnly` renders no visible text, so `ariaLabel` is required. Without it the ' +
        'button has no accessible name.',
    );
  }
}

/** Loader or icon, label, loader or icon — in the order `iconPosition` asks for. */
function ButtonContent({
  children,
  icon = null,
  iconPosition = 'right',
  loading = false,
  loader = <span className={styles.loader}></span>,
}: SharedProps) {
  const renderLoader = loading && loader;
  return (
    <>
      {renderLoader && iconPosition === 'left' && <span className={styles.icon}>{loader}</span>}
      {!renderLoader && icon && iconPosition === 'left' && (
        <span className={styles.icon}>{icon}</span>
      )}
      {children}
      {renderLoader && iconPosition === 'right' && <span className={styles.icon}>{loader}</span>}
      {!renderLoader && icon && iconPosition === 'right' && (
        <span className={styles.icon}>{icon}</span>
      )}
    </>
  );
}

function LinkButton({
  children,
  onClick,
  ref,
  href,
  variant,
  size,
  fullWidth,
  round,
  iconOnly,
  outline,
  disabled = false,
  marginBottom,
  icon,
  iconPosition,
  loading = false,
  loader,
  ariaLabel,
  className: placement,
  ...rest
}: LinkElementProps) {
  warnIfUnnamed(iconOnly, ariaLabel);
  const className = buttonClassName({
    variant,
    size,
    outline,
    round,
    iconOnly,
    fullWidth,
    marginBottom,
    className: placement,
  });
  const content = (
    <ButtonContent icon={icon} iconPosition={iconPosition} loading={loading} loader={loader}>
      {children}
    </ButtonContent>
  );

  if (disabled || loading) {
    // No href: nothing to open, so no activation path navigates — click, middle-click (`auxclick`),
    // Ctrl/Cmd/Shift-click or Enter. `role="link"` keeps it named as the link it is. Disabled is
    // not a tab stop, like a disabled button; busy stays focusable (the user may have just pressed
    // it), like a busy button, and says so.
    const isBusy = !disabled;
    return (
      <a
        {...rest}
        ref={ref}
        role="link"
        tabIndex={isBusy ? 0 : undefined}
        className={className}
        aria-disabled="true"
        aria-busy={isBusy || undefined}
        aria-label={ariaLabel || undefined}
      >
        {content}
      </a>
    );
  }

  // `next/link` is a Client Component, so every prop here crosses the server/client boundary when
  // a Server Component renders this button — and a function cannot. A plain link therefore hands
  // Link no handler at all; only a caller's own onClick does.
  return (
    <Link
      {...rest}
      ref={ref}
      href={href}
      onClick={onClick}
      className={className}
      aria-label={ariaLabel || undefined}
    >
      {content}
    </Link>
  );
}

function NativeButton({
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
  loader,
  ariaLabel,
  className: placement,
  ...rest
}: ButtonElementProps) {
  // A loading button is NOT natively disabled. `disabled` makes the element unfocusable, so the
  // button a keyboard user just pressed would drop focus to <body> the moment its request started
  // (audit A-S1). Busy instead means aria-disabled + aria-busy, with the click swallowed below:
  // preventDefault on a submit button's click also cancels the form submission, including the
  // implicit one Enter in a text field triggers, so double-submit protection is unchanged.
  const isBusy = loading && !disabled;
  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (isBusy) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };

  warnIfUnnamed(iconOnly, ariaLabel);
  const className = buttonClassName({
    variant,
    size,
    outline,
    round,
    iconOnly,
    fullWidth,
    marginBottom,
    className: placement,
  });

  return (
    <button
      {...rest}
      ref={ref}
      type={type}
      onClick={handleClick}
      className={className}
      disabled={disabled}
      aria-disabled={isBusy || undefined}
      aria-busy={loading}
      aria-label={ariaLabel || undefined}
    >
      <ButtonContent icon={icon} iconPosition={iconPosition} loading={loading} loader={loader}>
        {children}
      </ButtonContent>
    </button>
  );
}
