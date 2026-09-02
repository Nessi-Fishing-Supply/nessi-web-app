'use client';

import React, { useRef, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import styles from './navbar.module.scss';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  HiOutlineShoppingBag,
  HiOutlineHome,
  HiOutlineUserCircle,
  HiOutlineHeart,
  HiSearch,
  HiSwitchHorizontal,
  HiCheckCircle,
  HiOutlineX,
  HiOutlineChatAlt2,
  HiOutlineClipboardList,
} from 'react-icons/hi';

// Components
import NotificationBar from '@/components/navigation/notification-bar';
import { Button, AppLink, Dropdown, DropdownItem, DropdownTitle } from '@/components/controls';

// Assets
import LogoFull from '@/assets/logos/logo_full.svg';

// Listings
import { LISTING_CATEGORIES } from '@/features/listings/constants/category';
import { useAutocomplete } from '@/features/listings/hooks/use-autocomplete';
import DesktopSearchDropdown from '@/features/listings/components/desktop-search-dropdown';
import SearchOverlay from '@/features/listings/components/search-overlay';
import { useRecentSearches } from '@/features/listings/hooks/use-recent-searches';
import type { AutocompleteSuggestion } from '@/features/listings/types/search';
import type { ListingCategory } from '@/features/listings/types/listing';

// Cart
import CartIcon from '@/features/cart/components/cart-icon';

// Notifications
import NotificationBell from '@/features/notifications/components/notification-bell';

// Auth & Toast
import { useAuth } from '@/features/auth/context';
import { useToast } from '@/components/indicators/toast/context';
import { useMember } from '@/features/members/hooks/use-member';
import useContextStore from '@/features/context/stores/context-store';
import { useShop, useShopsByMember } from '@/features/shops/hooks/use-shops';
// Shell — session hooks, auth modals and the ?login/?register listener now live in
// features/shell (SessionEffects, AuthModals, AuthQueryListener), mounted by the root layout.
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import useShellStore from '@/features/shell/stores/shell-store';
import { useLogout } from '@/features/shell/hooks/use-logout';

export default function Navbar() {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [searchActiveIndex, setSearchActiveIndex] = useState(-1);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { recentSearches, addRecentSearch, removeRecentSearch, clearRecentSearches } =
    useRecentSearches();

  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const { data: member } = useMember(user?.id ?? '', !!user);
  const activeContext = useContextStore.use.activeContext();
  const switchToMember = useContextStore.use.switchToMember();
  const switchToShop = useContextStore.use.switchToShop();
  const { data: shops } = useShopsByMember(user?.id ?? '', !!user);
  const activeShopId = activeContext.type === 'shop' ? activeContext.shopId : '';
  const { data: activeShop } = useShop(activeShopId, activeContext.type === 'shop');
  const openLogin = useAuthModalStore.use.openLogin();
  const searchOverlayOpen = useShellStore.use.searchOverlayOpen();
  const openSearch = useShellStore.use.openSearch();
  const closeSearch = useShellStore.use.closeSearch();
  const logout = useLogout();

  const { data: searchSuggestions = [] } = useAutocomplete(searchQuery);
  const hasSearchSuggestions = searchSuggestions.length > 0 && searchQuery.length >= 2;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim().length < 2) return;

    const term =
      searchActiveIndex >= 0 && searchSuggestions[searchActiveIndex]
        ? searchSuggestions[searchActiveIndex].term
        : searchQuery.trim();

    addRecentSearch(term);
    router.push(`/search?q=${encodeURIComponent(term)}`);
    setShowDropdown(false);
    setSearchActiveIndex(-1);
    searchInputRef.current?.blur();
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!hasSearchSuggestions) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSearchActiveIndex((prev) => (prev >= searchSuggestions.length - 1 ? 0 : prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSearchActiveIndex((prev) => (prev <= 0 ? searchSuggestions.length - 1 : prev - 1));
    } else if (e.key === 'Escape') {
      setShowDropdown(false);
      setSearchActiveIndex(-1);
    }
  };

  const handleSearchSelect = (suggestion: AutocompleteSuggestion) => {
    addRecentSearch(suggestion.term);
    router.push(`/search?q=${encodeURIComponent(suggestion.term)}`);
    setSearchQuery(suggestion.term);
    setShowDropdown(false);
    setSearchActiveIndex(-1);
  };

  const handleCategorySelect = (category: ListingCategory) => {
    router.push(`/search?category=${category}`);
    setShowDropdown(false);
    searchInputRef.current?.blur();
  };

  const handleRecentSearchSelect = (term: string) => {
    router.push(`/search?q=${encodeURIComponent(term)}`);
    setSearchQuery(term);
    setShowDropdown(false);
    searchInputRef.current?.blur();
  };

  const firstName = user?.user_metadata?.firstName ?? '';
  const lastName = user?.user_metadata?.lastName ?? '';

  // Determine displayed identity based on active context
  const isShopContext = mounted && activeContext.type === 'shop' && !!activeShop;
  const displayName = isShopContext ? activeShop.shop_name : `${firstName} ${lastName}`;
  const displayAvatarUrl = isShopContext ? activeShop.avatar_url : member?.avatar_url;
  const displayInitials = isShopContext
    ? (activeShop.shop_name?.[0] ?? '').toUpperCase()
    : `${(firstName?.[0] ?? '').toUpperCase()}${(lastName?.[0] ?? '').toUpperCase()}`;

  const showOnboardingBanner = isAuthenticated && !!member && !member.onboarding_completed_at;

  const hasShops = (shops?.length ?? 0) > 0;

  return (
    <nav>
      <NotificationBar showOnboardingBanner={showOnboardingBanner} />
      <div className={styles.container}>
        <Link href="/" aria-label="Nessi — Home">
          <LogoFull className={styles.logo} aria-hidden="true" />
        </Link>
        <button
          className={styles.mobileSearchButton}
          type="button"
          onClick={openSearch}
          aria-label="Open search"
        >
          <HiSearch aria-hidden="true" />
        </button>
        <form
          className={styles.form}
          role="search"
          aria-label="Site search"
          onSubmit={handleSearchSubmit}
        >
          <label htmlFor="site-search" className="sr-only">
            Search fishing gear
          </label>
          <div className={styles.searchPill}>
            <span className={styles.searchPillIcon}>
              <HiSearch aria-hidden="true" />
            </span>
            <input
              ref={searchInputRef}
              id="site-search"
              type="search"
              role="combobox"
              placeholder="Search fishing gear..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchActiveIndex(-1);
                setShowDropdown(true);
              }}
              onFocus={() => setShowDropdown(true)}
              onBlur={() => {
                setTimeout(() => setShowDropdown(false), 200);
              }}
              onKeyDown={handleSearchKeyDown}
              aria-autocomplete="list"
              aria-expanded={showDropdown}
              aria-controls={showDropdown ? 'desktop-search-suggestions' : undefined}
              aria-activedescendant={
                searchActiveIndex >= 0
                  ? `desktop-search-suggestions-option-${searchActiveIndex}`
                  : undefined
              }
              autoComplete="off"
            />
            {searchQuery && (
              <button
                type="button"
                className={styles.clearButton}
                onClick={() => {
                  setSearchQuery('');
                  setSearchActiveIndex(-1);
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
              >
                <HiOutlineX aria-hidden="true" />
              </button>
            )}
            <button className={styles.searchSubmit} type="submit" aria-label="Submit search">
              <HiSearch aria-hidden="true" />
            </button>
          </div>
          <DesktopSearchDropdown
            isOpen={showDropdown}
            query={searchQuery}
            suggestions={searchSuggestions}
            showSuggestions={hasSearchSuggestions}
            activeIndex={searchActiveIndex}
            listId="desktop-search-suggestions"
            recentSearches={recentSearches}
            onSelectSuggestion={handleSearchSelect}
            onSelectRecentSearch={handleRecentSearchSelect}
            onRemoveRecentSearch={removeRecentSearch}
            onClearRecentSearches={clearRecentSearches}
            onSelectCategory={handleCategorySelect}
          />
        </form>
        <button className={styles.button} type="button" aria-disabled="true">
          Sell Your Gear
        </button>

        {mounted && isAuthenticated && <NotificationBell />}

        {mounted && isAuthenticated && user ? (
          <Dropdown
            icon={
              displayAvatarUrl ? (
                <Image
                  src={displayAvatarUrl}
                  alt={displayName}
                  width={32}
                  height={32}
                  priority
                  className={styles.navAvatar}
                />
              ) : (
                <span className={styles.navAvatarInitials} aria-hidden="true">
                  {displayInitials}
                </span>
              )
            }
            ariaLabel="Account menu"
          >
            <DropdownItem isClickable={false}>
              <p>{displayName}</p>
            </DropdownItem>
            <DropdownTitle>
              <p>My Account</p>
            </DropdownTitle>
            <DropdownItem>
              <AppLink href="/dashboard" icon={<HiOutlineHome />}>
                Dashboard
              </AppLink>
            </DropdownItem>
            <DropdownItem>
              <AppLink href="/dashboard/messages" icon={<HiOutlineChatAlt2 />}>
                Messages
              </AppLink>
            </DropdownItem>
            <DropdownItem>
              <AppLink href="/dashboard/watchlist" icon={<HiOutlineHeart />}>
                Watchlist
              </AppLink>
            </DropdownItem>
            <DropdownItem>
              <AppLink href="/dashboard/orders" icon={<HiOutlineClipboardList />}>
                Orders
              </AppLink>
            </DropdownItem>
            <DropdownItem>
              <AppLink href="/dashboard/account" icon={<HiOutlineUserCircle />}>
                Account
              </AppLink>
            </DropdownItem>
            {member?.is_seller && (
              <DropdownItem>
                <AppLink href="/dashboard/listings" icon={<HiOutlineShoppingBag />}>
                  Listings
                </AppLink>
              </DropdownItem>
            )}
            <DropdownItem>
              <Button onClick={logout} fullWidth>
                Log Out
              </Button>
            </DropdownItem>
            {mounted && hasShops && (
              <>
                <DropdownTitle>
                  <p>Profiles</p>
                </DropdownTitle>
                <div className={styles.profilesList}>
                  <DropdownItem>
                    <button
                      type="button"
                      className={styles.switchItem}
                      onClick={() => {
                        if (isShopContext) {
                          switchToMember();
                          showToast({
                            type: 'success',
                            message: `Now acting as ${firstName} ${lastName}`,
                            description: 'Your context has been switched.',
                          });
                        }
                      }}
                      aria-current={!isShopContext ? 'true' : undefined}
                    >
                      {member?.avatar_url ? (
                        <Image
                          src={member.avatar_url}
                          alt=""
                          width={32}
                          height={32}
                          className={styles.switchAvatarImage}
                        />
                      ) : (
                        <span className={styles.switchAvatar} aria-hidden="true">
                          {(firstName?.[0] ?? '').toUpperCase()}
                          {(lastName?.[0] ?? '').toUpperCase()}
                        </span>
                      )}
                      <span>
                        {firstName} {lastName}
                      </span>
                      {!isShopContext ? (
                        <HiCheckCircle className={styles.activeIcon} aria-label="Active profile" />
                      ) : (
                        <HiSwitchHorizontal className={styles.switchIcon} aria-hidden="true" />
                      )}
                    </button>
                  </DropdownItem>
                  {shops?.map((shop) => {
                    const isActive = activeShopId === shop.id;
                    return (
                      <DropdownItem key={shop.id}>
                        <button
                          type="button"
                          className={styles.switchItem}
                          onClick={() => {
                            if (!isActive) {
                              switchToShop(shop.id, shop.shop_name ?? undefined);
                              showToast({
                                type: 'success',
                                message: `Now acting as ${shop.shop_name}`,
                                description: 'Your context has been switched.',
                              });
                            }
                          }}
                          aria-current={isActive ? 'true' : undefined}
                        >
                          {shop.avatar_url ? (
                            <Image
                              src={shop.avatar_url}
                              alt=""
                              width={32}
                              height={32}
                              className={styles.switchAvatarImage}
                            />
                          ) : (
                            <span className={styles.switchAvatar} aria-hidden="true">
                              {(shop.shop_name?.[0] ?? '').toUpperCase()}
                            </span>
                          )}
                          <span>{shop.shop_name}</span>
                          {isActive ? (
                            <HiCheckCircle
                              className={styles.activeIcon}
                              aria-label="Active profile"
                            />
                          ) : (
                            <HiSwitchHorizontal className={styles.switchIcon} aria-hidden="true" />
                          )}
                        </button>
                      </DropdownItem>
                    );
                  })}
                </div>
              </>
            )}
          </Dropdown>
        ) : (
          mounted && (
            <button type="button" onClick={() => openLogin()} className={styles.link}>
              Sign Up / Log In
            </button>
          )
        )}

        {mounted && <CartIcon />}
      </div>

      <div className={styles.categories}>
        {LISTING_CATEGORIES.map((category) => (
          <Link
            key={category.value}
            href={`/category/${category.value}`}
            className={styles.categoryLink}
          >
            {category.label}
          </Link>
        ))}
      </div>

      <SearchOverlay isOpen={searchOverlayOpen} onClose={closeSearch} />
    </nav>
  );
}
