'use client';

import React from 'react';
import PageHeader from '@/components/layout/page-header';
import styles from './top-bar.module.scss';

export interface TopBarDetail {
  title: string;
  backHref: string;
  backLabel: string;
}

export interface TopBarProps {
  /** Below lg. 'none' hides the header below lg via CSS. */
  variant: 'brand' | 'detail' | 'minimal' | 'none';
  /** lg and up. Registry rows differ per breakpoint, so it is passed separately. */
  desktopVariant?: 'brand' | 'minimal' | 'none';
  /** `<Link href="/" aria-label="Nessi — Home">` — supplied by AppShell. */
  brand: React.ReactNode;
  /** `<SiteSearch/>` — one icon-toggle component at every breakpoint. Rendered as
   * the first child of `.actions`, ahead of `actions` itself (search, cart, account). */
  search?: React.ReactNode;
  /** `<PrimaryNav …/>` (lg+). */
  primaryNav?: React.ReactNode;
  /** `<CartIcon tone="light"/>` + `<AccountTrigger/>`. */
  actions?: React.ReactNode;
  /** Required when variant === 'detail'. */
  detail?: TopBarDetail;
  className?: string;
}

const MOBILE_CLASS: Record<TopBarProps['variant'], string> = {
  brand: styles.mobileBrand,
  detail: styles.mobileDetail,
  minimal: styles.mobileMinimal,
  none: styles.mobileNone,
};

const DESKTOP_CLASS: Record<NonNullable<TopBarProps['desktopVariant']>, string> = {
  brand: styles.desktopBrand,
  minimal: styles.desktopMinimal,
  none: styles.desktopNone,
};

/**
 * The shell's sticky banner. It owns its own height through the private
 * `--top-bar-height` and never reads `--shell-top-inset` (that token is 0 until
 * hydration); everything offset from the top reads the inset instead.
 */
export default function TopBar({
  variant,
  desktopVariant = 'brand',
  brand,
  search,
  primaryNav,
  actions,
  detail,
  className,
}: TopBarProps) {
  // Search / nav / actions exist only when some breakpoint shows the brand bar;
  // minimal (both breakpoints) renders the logo link alone.
  const showBrandSlots = variant === 'brand' || desktopVariant === 'brand';
  const showDetail = variant === 'detail' && !!detail;

  const headerClassName = [
    styles.header,
    MOBILE_CLASS[variant],
    DESKTOP_CLASS[desktopVariant],
    className ?? '',
  ].join(' ');

  return (
    <header role="banner" className={headerClassName}>
      <div className={styles.brandRow}>
        <div className={styles.brandSlot}>{brand}</div>
        {showBrandSlots && primaryNav ? (
          <div className={styles.primaryNav}>{primaryNav}</div>
        ) : null}
        {showBrandSlots && (search || actions) ? (
          <div className={styles.actions}>
            {search}
            {actions}
          </div>
        ) : null}
      </div>
      {showDetail ? (
        <div className={styles.detailRow}>
          <PageHeader
            as="div"
            titleAs="p"
            backHref={detail.backHref}
            backLabel={detail.backLabel}
            title={detail.title}
            className={styles.detail}
          />
        </div>
      ) : null}
    </header>
  );
}
