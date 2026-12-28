'use client';

import React from 'react';
import Link from 'next/link';
import { HiChevronLeft } from 'react-icons/hi';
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
  /** `<SiteSearch/>` — an icon toggle below lg, a persistent field at lg and up. Sits ahead
   * of `actions` (cart, account, Sell). */
  search?: React.ReactNode;
  /** `<PrimaryNav …/>` (lg+). */
  primaryNav?: React.ReactNode;
  /** `<CartIcon tone="light"/>` + `<AccountTrigger/>`. */
  actions?: React.ReactNode;
  /** Required when variant === 'detail'. */
  detail?: TopBarDetail;
  /**
   * A way back for a brand bar, drawn as a 44px chevron link before the wordmark below lg. For the
   * pages that drop the tab bar (the listing page) and so lose the Browse tab as a way out. A real
   * link, never `router.back()`: the page might have been opened from a message or an email.
   */
  brandBack?: { href: string; label: string };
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
  brandBack,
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
        {brandBack && variant === 'brand' ? (
          <Link href={brandBack.href} className={styles.brandBack} aria-label={brandBack.label}>
            <HiChevronLeft aria-hidden="true" />
          </Link>
        ) : null}
        <div className={styles.brandSlot}>{brand}</div>
        {showBrandSlots && primaryNav ? (
          <div className={styles.primaryNav}>{primaryNav}</div>
        ) : null}
        {showBrandSlots && (search || actions) ? (
          <div className={styles.trailing}>
            {search ? <div className={styles.search}>{search}</div> : null}
            {actions ? <div className={styles.actions}>{actions}</div> : null}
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
