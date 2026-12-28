'use client';

import { useState } from 'react';
import Link from 'next/link';
import { HiChevronRight } from 'react-icons/hi';
import { useAuth } from '@/features/auth/context';
import { useMember } from '@/features/members/hooks/use-member';
import { useLogout } from '@/features/shell/hooks/use-logout';
import SettingsSection from '@/components/layout/settings-section';
import AccountAccess from '@/features/members/components/account/account-access';
import { useContextSwitch } from '@/features/shell/hooks/use-context-switch';
import { useToast } from '@/components/indicators/toast/context';
import Modal from '@/components/layout/modal';
import Button from '@/components/controls/button';
import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';
import ErrorState from '@/components/indicators/error-state';
import PersonalInfo from '@/features/members/components/account/personal-info';
import FishingIdentity from '@/features/members/components/account/fishing-identity';
import Notifications from '@/features/members/components/account/notifications';
import LinkedAccounts from '@/features/members/components/account/linked-accounts';
import SellerSettings from '@/features/members/components/account/seller-settings';
import AddressList from '@/features/addresses/components/address-list';
import type { DeletionBlockers } from '@/features/auth/services/account-deletion';
import type { Member } from '@/features/members/types/member';
import MetaLine from '@/components/indicators/meta-line';
import styles from './account.module.scss';

/** The page's sections, in order, for the jump links under the title. */
const SECTIONS = [
  { id: 'profile', label: 'Profile' },
  { id: 'fishing', label: 'Fishing Identity' },
  { id: 'emails', label: 'Emails' },
  { id: 'addresses', label: 'Addresses' },
  { id: 'selling', label: 'Selling' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'sign-in', label: 'Sign-In' },
] as const;

/**
 * Account settings: one column of `SettingsSection` cards, every one open, with jump links
 * under the title (it used to be five closed accordions beside a profile card that repeated the
 * name, the handle and the email). Each section owns its one action; the page has none. Signing
 * out and deleting the account close the page, apart from each other, and deletion opens a
 * dialog which explains, checks and only then confirms.
 */
export default function Account() {
  const { user, isLoading: authLoading } = useAuth();
  const userId = user?.id ?? '';
  const { data: member, isLoading: memberLoading, isError, refetch } = useMember(userId, !!userId);
  const { showToast } = useToast();
  const { switchToShop } = useContextSwitch();
  const [isDeleteModalOpen, setDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [blockers, setBlockers] = useState<DeletionBlockers | null>(null);

  // Single sign-out implementation: context reset + signingOut flag + hard redirect
  const signOutAfterDelete = useLogout('/?account_deleted=true');

  const closeDeleteModal = () => {
    if (isDeleting) return;
    setDeleteModalOpen(false);
    setBlockers(null);
  };

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    try {
      const response = await fetch('/api/auth/delete-account', { method: 'DELETE' });

      if (response.status === 409) {
        const data = await response.json();
        setBlockers({ shops: data.shops ?? [], orders: data.orders ?? [] });
        setIsDeleting(false);
        return;
      }

      if (!response.ok) throw new Error('Couldn’t delete account');

      await signOutAfterDelete();
    } catch {
      setIsDeleting(false);
      setDeleteModalOpen(false);
      showToast({
        type: 'error',
        message: 'Couldn’t delete your account',
        description: 'Nothing was changed. Try again, or contact support.',
      });
    }
  };

  if (authLoading || memberLoading) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Account Settings</h1>
        <SkeletonGroup className={styles.sections} label="Loading your account">
          {Array.from({ length: 4 }).map((_, i) => (
            <span key={i} className={styles.skeletonSection}>
              <Skeleton height="100%" radius="lg" />
            </span>
          ))}
        </SkeletonGroup>
      </div>
    );
  }

  if (isError || !member) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Account Settings</h1>
        <ErrorState
          variant="banner"
          message="Couldn’t load your account"
          action={{ label: 'Try Again', onClick: () => refetch() }}
        />
      </div>
    );
  }

  const hasBlockers = !!blockers && (blockers.shops.length > 0 || blockers.orders.length > 0);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Account Settings</h1>
        <p className={styles.subtitle}>Your profile, addresses and the emails we send you.</p>
      </header>

      {/* Every section is open on the page; these jump to one. */}
      <nav className={styles.jump} aria-label="Account Sections">
        <ul className={styles.jumpList}>
          {SECTIONS.map((section) => (
            <li key={section.id}>
              <a href={`#${section.id}`} className={styles.jumpLink}>
                {section.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className={styles.sections}>
        <PersonalInfo member={member as Member} userId={userId} />
        <FishingIdentity member={member as Member} userId={userId} />
        <Notifications member={member as Member} userId={userId} />
        <AddressList />
        <SellerSettings member={member as Member} />
        <LinkedAccounts />

        <SettingsSection
          id="privacy"
          title="Blocked Members"
          description="Members you block can’t message you, make offers to you or buy from you."
          action={
            <Button href="/dashboard/account/blocked-members" variant="light" outline size="sm">
              Manage
            </Button>
          }
        />

        <AccountAccess />

        <SettingsSection
          tone="danger"
          title="Delete Account"
          description="Removes your profile, listings and photos. Orders and reviews stay for the other person, under “Former Member”."
          action={
            <Button variant="danger" outline size="sm" onClick={() => setDeleteModalOpen(true)}>
              Delete Account
            </Button>
          }
        />
      </div>

      <Modal
        isOpen={isDeleteModalOpen}
        onClose={closeDeleteModal}
        ariaLabelledBy="delete-account-heading"
      >
        {hasBlockers && blockers ? (
          <div className={styles.dialog}>
            <h2 id="delete-account-heading" className={styles.dialogTitle}>
              Finish These First
            </h2>
            <p className={styles.dialogText}>
              Your account can be deleted once nothing below still needs you. Nothing has been
              changed.
            </p>

            {blockers.shops.length > 0 && (
              <section className={styles.blockerGroup} aria-labelledby="blocker-shops">
                <h3 id="blocker-shops" className={styles.blockerHeading}>
                  {blockers.shops.length === 1 ? 'A Shop You Own' : 'Shops You Own'}
                </h3>
                <p className={styles.blockerHint}>Transfer or close each shop.</p>
                <ul className={styles.blockerList}>
                  {blockers.shops.map((shop) => (
                    <li key={shop.id}>
                      <Link
                        href="/dashboard/shop/settings"
                        className={styles.blockerLink}
                        onClick={() => switchToShop(shop.id, shop.shop_name)}
                      >
                        <span className={styles.blockerTitle}>{shop.shop_name}</span>
                        <span className={styles.blockerState}>Shop Settings</span>
                        <HiChevronRight aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {blockers.orders.length > 0 && (
              <section className={styles.blockerGroup} aria-labelledby="blocker-orders">
                <h3 id="blocker-orders" className={styles.blockerHeading}>
                  {blockers.orders.length === 1 ? 'An Order in Progress' : 'Orders in Progress'}
                </h3>
                <p className={styles.blockerHint}>
                  Each one has to be completed, refunded or resolved, so the other person is not
                  left without you.
                </p>
                <ul className={styles.blockerList}>
                  {blockers.orders.map((order) => (
                    <li key={order.id}>
                      <Link href={order.href} className={styles.blockerLink}>
                        <span className={styles.blockerTitle}>{order.title}</span>
                        <MetaLine
                          as="span"
                          className={styles.blockerState}
                          parts={[
                            order.role === 'buyer' ? 'You bought it' : 'You sold it',
                            order.state,
                          ]}
                        />
                        <HiChevronRight aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className={styles.dialogActions}>
              <Button variant="primary" onClick={closeDeleteModal}>
                Got It
              </Button>
            </div>
          </div>
        ) : (
          <div className={styles.dialog}>
            <h2 id="delete-account-heading" className={styles.dialogTitle}>
              Delete your account?
            </h2>
            <p className={styles.dialogText}>
              Your profile, listings, saved addresses, messages you sent and every photo you
              uploaded are removed. Orders you bought or sold and reviews you wrote stay for the
              other person, shown as &ldquo;Former Member&rdquo;. This can&apos;t be undone.
            </p>
            <div className={styles.dialogActions}>
              <Button variant="light" outline onClick={closeDeleteModal} disabled={isDeleting}>
                Keep My Account
              </Button>
              <Button variant="danger" onClick={handleDeleteAccount} loading={isDeleting}>
                Delete Account
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
