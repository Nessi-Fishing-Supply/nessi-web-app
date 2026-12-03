'use client';

import { useState } from 'react';
import Link from 'next/link';
import { HiChevronRight, HiExternalLink, HiOutlineShieldExclamation } from 'react-icons/hi';
import { useAuth } from '@/features/auth/context';
import { useMember } from '@/features/members/hooks/use-member';
import { useLogout } from '@/features/shell/hooks/use-logout';
import { useContextSwitch } from '@/features/shell/hooks/use-context-switch';
import { useToast } from '@/components/indicators/toast/context';
import Modal from '@/components/layout/modal';
import Button from '@/components/controls/button';
import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';
import ErrorState from '@/components/indicators/error-state';
import MemberCompleteness from '@/features/members/components/member-completeness';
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

/**
 * Account settings. One primary action per view: each section owns its own (Add address, Save),
 * and the page itself has none. Signing out and deleting the account are the page's foot, quiet,
 * and apart from each other — sign-out as an outline button, deletion as a red text button that
 * opens a dialog which explains, checks and only then confirms.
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
  const signOut = useLogout();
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

      if (!response.ok) throw new Error('Failed to delete account');

      await signOutAfterDelete();
    } catch {
      setIsDeleting(false);
      setDeleteModalOpen(false);
      showToast({
        type: 'error',
        message: 'Your account was not deleted',
        description: 'Nothing was changed. Try again, or contact support.',
      });
    }
  };

  if (authLoading || memberLoading) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Your account</h1>
        <SkeletonGroup className={styles.layout} label="Loading your account">
          <span className={styles.skeletonSidebar}>
            <Skeleton height="100%" radius="lg" />
          </span>
          <span className={styles.skeletonMain}>
            {Array.from({ length: 4 }).map((_, i) => (
              <span key={i} className={styles.skeletonSection}>
                <Skeleton height="100%" radius="lg" />
              </span>
            ))}
          </span>
        </SkeletonGroup>
      </div>
    );
  }

  if (isError || !member) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Your account</h1>
        <ErrorState
          variant="banner"
          message="We couldn't load your account."
          action={{ label: 'Try again', onClick: () => refetch() }}
        />
      </div>
    );
  }

  const hasBlockers = !!blockers && (blockers.shops.length > 0 || blockers.orders.length > 0);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Your account</h1>
        <p className={styles.subtitle}>Your profile, addresses and the emails we send you.</p>
        {member.slug && (
          <Link href={`/member/${member.slug}`} className={styles.viewProfile}>
            View public profile <HiExternalLink aria-hidden="true" />
          </Link>
        )}
      </header>

      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <div className={styles.profileCard}>
            <PersonalInfo member={member as Member} userId={userId} />
          </div>

          <MemberCompleteness member={member as Member} />

          <Link href="/dashboard/account/blocked-members" className={styles.sidebarLink}>
            <HiOutlineShieldExclamation aria-hidden="true" />
            <span>Blocked members</span>
            <HiChevronRight className={styles.sidebarLinkChevron} aria-hidden="true" />
          </Link>
        </aside>

        <div className={styles.main}>
          <FishingIdentity member={member as Member} userId={userId} />
          <Notifications member={member as Member} userId={userId} />
          <AddressList />
          <SellerSettings member={member as Member} />
          <LinkedAccounts />

          <footer className={styles.foot} aria-label="Session and account">
            <div className={styles.footRow}>
              <div>
                <p className={styles.footLabel}>Signed in as</p>
                <p className={styles.footValue}>{user?.email}</p>
              </div>
              <Button variant="light" outline onClick={signOut}>
                Sign out
              </Button>
            </div>
            <div className={styles.footRow}>
              <div>
                <p className={styles.footLabel}>Delete account</p>
                <p className={styles.footHint}>
                  Removes your profile, listings and photos. Orders and reviews stay for the other
                  person, under &ldquo;Former member&rdquo;.
                </p>
              </div>
              <button
                type="button"
                className={styles.deleteButton}
                onClick={() => setDeleteModalOpen(true)}
              >
                Delete account
              </button>
            </div>
          </footer>
        </div>
      </div>

      <Modal
        isOpen={isDeleteModalOpen}
        onClose={closeDeleteModal}
        ariaLabelledBy="delete-account-heading"
      >
        {hasBlockers && blockers ? (
          <div className={styles.dialog}>
            <h2 id="delete-account-heading" className={styles.dialogTitle}>
              Finish these first
            </h2>
            <p className={styles.dialogText}>
              Your account can be deleted once nothing below still needs you. Nothing has been
              changed.
            </p>

            {blockers.shops.length > 0 && (
              <section className={styles.blockerGroup} aria-labelledby="blocker-shops">
                <h3 id="blocker-shops" className={styles.blockerHeading}>
                  {blockers.shops.length === 1 ? 'A shop you own' : 'Shops you own'}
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
                        <span className={styles.blockerState}>Shop settings</span>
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
                  {blockers.orders.length === 1 ? 'An order in progress' : 'Orders in progress'}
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
                Got it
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
              other person, shown as &ldquo;Former member&rdquo;. This can&apos;t be undone.
            </p>
            <div className={styles.dialogActions}>
              <Button variant="light" outline onClick={closeDeleteModal} disabled={isDeleting}>
                Keep my account
              </Button>
              <Button variant="danger" onClick={handleDeleteAccount} loading={isDeleting}>
                Delete account
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
