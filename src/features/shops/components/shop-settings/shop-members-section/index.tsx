'use client';

import { periodAfter } from '@/features/shared/utils/sentence';
import { useState } from 'react';
import {
  HiDotsVertical,
  HiSwitchHorizontal,
  HiUserRemove,
  HiShieldCheck,
  HiUserAdd,
  HiLogout,
} from 'react-icons/hi';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/context';
import {
  useShopMembers,
  useRemoveShopMember,
  useUpdateMemberRole,
} from '@/features/shops/hooks/use-shops';
import {
  useOwnershipTransfer,
  useInitiateOwnershipTransfer,
  useCancelOwnershipTransfer,
} from '@/features/shops/hooks/use-ownership-transfer';
import InlineBanner from '@/components/indicators/inline-banner';
import { useMenu } from '@/components/controls/menu';
import useContextStore from '@/features/context/stores/context-store';
import { useShopRoles } from '@/features/shops/hooks/use-shop-roles';
import { useShopInvites } from '@/features/shops/hooks/use-shop-invites';
import { useToast } from '@/components/indicators/toast/context';
import Modal from '@/components/layout/modal';
import ConfirmationDialog from '@/components/layout/confirmation-dialog';
import SettingsSection from '@/components/layout/settings-section';
import Input from '@/components/controls/input';
import Pill from '@/components/indicators/pill';
import DialogBody from '@/features/shops/components/dialog-body';
import Avatar from '@/components/controls/avatar';
import Button from '@/components/controls/button';
import RoleSelect from '@/features/shops/components/role-select';
import InviteMemberModal from '@/features/shops/components/invite-member-modal';
import PendingInvitesList from '@/features/shops/components/pending-invites-list';
import type { Shop, ShopMember } from '@/features/shops/types/shop';
import type { ShopRole } from '@/features/shops/types/permissions';
import { SYSTEM_ROLE_IDS } from '@/features/shops/constants/roles';
import { MAX_MEMBERS_PER_SHOP } from '@/features/shops/constants/limits';
import { copyText } from '@/features/shops/utils/copy-text';
import styles from './shop-members-section.module.scss';
import { formatDate as formatDateShared } from '@/features/shared/utils/dates';
import { countLabel } from '@/features/shared/utils/format';
import { memberDisplayName } from '@/features/members/utils/format-name';

interface ShopMembersSectionProps {
  shop: Shop;
}

function getRoleLabel(roleId: string, roles: ShopRole[]): string {
  const role = roles.find((r) => r.id === roleId);
  return role?.name ?? 'Contributor';
}

function getMemberDisplayName(member: ShopMember): string {
  return memberDisplayName(member.members);
}

function formatDate(iso: string): string {
  return formatDateShared(iso, { style: 'long' });
}

function getMemberHandle(member: ShopMember): string | null {
  return member.members?.slug ?? null;
}

type ModalAction =
  | { type: 'changeRole'; member: ShopMember }
  | { type: 'remove'; member: ShopMember }
  | { type: 'transfer'; member: ShopMember }
  | { type: 'leave'; member: ShopMember };

interface MemberRowProps {
  member: ShopMember;
  isOwner: boolean;
  isCurrentUser: boolean;
  roles: ShopRole[];
  onAction: (action: ModalAction) => void;
  isPending: boolean;
  /** A transfer request is already out: a second one cannot be sent until it is answered. */
  transferPending: boolean;
}

function MemberRow({
  member,
  isOwner,
  isCurrentUser,
  roles,
  onAction,
  isPending,
  transferPending,
}: MemberRowProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  // The shared menu-button behavior (audit A-M5): focus moves into the menu, arrows / Home / End /
  // typeahead move within it, Escape returns to ⋮, and Tab closes it instead of walking on into
  // the next member's row with the menu still open.
  const { triggerRef, menuRef, onTriggerKeyDown, onMenuKeyDown, closeAndFocusTrigger } = useMenu<
    HTMLButtonElement,
    HTMLDivElement
  >({
    isOpen: menuOpen,
    onOpenChange: setMenuOpen,
  });

  const isOwnerRole = member.role_id === SYSTEM_ROLE_IDS.OWNER;
  const displayName = getMemberDisplayName(member);
  const handle = getMemberHandle(member);
  const roleLabel = getRoleLabel(member.role_id, roles);
  const avatarUrl = member.members?.avatar_url;

  const showMenu = isOwner && !isOwnerRole && !isCurrentUser;
  const showLeaveButton = isCurrentUser && !isOwnerRole;

  return (
    <li className={styles.memberRow}>
      <Avatar
        size="md"
        name={displayName}
        imageUrl={avatarUrl ?? undefined}
        colorSeed={member.member_id}
        decorative
      />
      <div className={styles.memberDetails}>
        <span className={styles.memberName}>
          {displayName}
          {isCurrentUser && <span className={styles.you}> (you)</span>}
        </span>
        {handle && <span className={styles.memberHandle}>@{handle}</span>}
      </div>
      {/* One mark for every role: the shared Pill, the owner's in the brand tint. The role is the
          last text in the row. */}
      <span className={styles.memberRole}>
        <span className="sr-only">Role: </span>
        <Pill color={isOwnerRole ? 'primary' : 'default'}>{roleLabel}</Pill>
      </span>

      {showLeaveButton && (
        <Button
          variant="danger"
          outline
          size="sm"
          className={styles.rowAction}
          onClick={() => onAction({ type: 'leave', member })}
          disabled={isPending}
          ariaLabel="Leave This Shop"
          icon={<HiLogout aria-hidden="true" />}
          iconPosition="left"
        >
          Leave
        </Button>
      )}

      {showMenu && (
        <div className={`${styles.rowAction} ${styles.menuWrapper}`}>
          <button
            ref={triggerRef}
            type="button"
            className={styles.menuButton}
            onClick={() => setMenuOpen(!menuOpen)}
            onKeyDown={onTriggerKeyDown}
            aria-label={`Actions for ${displayName}`}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            disabled={isPending}
          >
            <HiDotsVertical aria-hidden="true" />
          </button>

          {menuOpen && (
            <div
              ref={menuRef}
              className={styles.menu}
              role="menu"
              aria-label="Member Actions"
              onKeyDown={onMenuKeyDown}
            >
              <button
                type="button"
                className={styles.menuItem}
                role="menuitem"
                onClick={() => {
                  closeAndFocusTrigger();
                  onAction({ type: 'changeRole', member });
                }}
              >
                <HiSwitchHorizontal aria-hidden="true" />
                Change Role
              </button>
              <button
                type="button"
                className={styles.menuItem}
                role="menuitem"
                disabled={transferPending}
                title={
                  transferPending
                    ? 'A transfer request is already waiting for an answer'
                    : undefined
                }
                onClick={() => {
                  closeAndFocusTrigger();
                  onAction({ type: 'transfer', member });
                }}
              >
                <HiShieldCheck aria-hidden="true" />
                Transfer Ownership
              </button>
              <button
                type="button"
                className={`${styles.menuItem} ${styles.menuItemDanger}`}
                role="menuitem"
                onClick={() => {
                  closeAndFocusTrigger();
                  onAction({ type: 'remove', member });
                }}
              >
                <HiUserRemove aria-hidden="true" />
                Remove from Shop
              </button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

export default function ShopMembersSection({ shop }: ShopMembersSectionProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { data: members, isLoading, isError } = useShopMembers(shop.id);
  const { data: roles = [] } = useShopRoles(shop.id);
  const removeShopMember = useRemoveShopMember();
  const updateMemberRole = useUpdateMemberRole();
  const transferOwnership = useInitiateOwnershipTransfer();
  const cancelTransfer = useCancelOwnershipTransfer();
  const { data: pendingTransfer } = useOwnershipTransfer(shop.id);

  const {
    data: invites = [],
    isLoading: invitesLoading,
    isError: invitesError,
  } = useShopInvites(shop.id);

  const [modalAction, setModalAction] = useState<ModalAction | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [confirmName, setConfirmName] = useState('');
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);

  const isOwner = !!user && shop.owner_id === user.id;
  const isPending =
    removeShopMember.isPending || updateMemberRole.isPending || transferOwnership.isPending;

  // Every pending invite holds a place until it is accepted or revoked (the server counts them).
  const openInvites = invites.filter((inv) => inv.status === 'pending');
  const pendingInviteCount = openInvites.length;
  // Accepted invites are members now; they leave the invitations list (SS-S28).
  const listedInvites = invites.filter((inv) => inv.status !== 'accepted');
  const memberCount = members?.length ?? 0;
  const totalCount = memberCount + pendingInviteCount;
  const isAtCap = totalCount >= MAX_MEMBERS_PER_SHOP;

  const handleAction = (action: ModalAction) => {
    setModalAction(action);
    if (action.type === 'changeRole') {
      setSelectedRoleId(action.member.role_id);
    }
  };

  const closeModal = () => {
    setModalAction(null);
    setSelectedRoleId(null);
    setConfirmName('');
  };

  const handleConfirmRemove = () => {
    if (modalAction?.type !== 'remove') return;
    const { member } = modalAction;
    closeModal();

    removeShopMember.mutate(
      { shopId: shop.id, memberId: member.member_id },
      {
        onSuccess: () => {
          showToast({
            type: 'success',
            message: 'Member Removed',
            description: `${getMemberDisplayName(member)} has been removed from this shop.`,
          });
        },
        onError: (error) => {
          showToast({
            type: 'error',
            message: 'Couldn’t remove member',
            description:
              error instanceof Error && error.message
                ? error.message
                : 'Check your connection and try again.',
          });
        },
      },
    );
  };

  const handleConfirmRoleChange = () => {
    if (modalAction?.type !== 'changeRole' || !selectedRoleId) return;
    const { member } = modalAction;
    if (selectedRoleId === member.role_id) {
      closeModal();
      return;
    }

    closeModal();

    const previousMembers = queryClient.getQueryData<ShopMember[]>(['shops', shop.id, 'members']);

    queryClient.setQueryData<ShopMember[]>(['shops', shop.id, 'members'], (old) =>
      old?.map((m) => (m.member_id === member.member_id ? { ...m, role_id: selectedRoleId } : m)),
    );

    updateMemberRole.mutate(
      { shopId: shop.id, memberId: member.member_id, roleId: selectedRoleId },
      {
        onSuccess: (data) => {
          showToast({
            type: 'success',
            message: `Role Updated to ${data.roleName}`,
            description: `${getMemberDisplayName(member)}'s role has been updated.`,
          });
        },
        onError: () => {
          queryClient.setQueryData(['shops', shop.id, 'members'], previousMembers);
          showToast({
            type: 'error',
            message: 'Couldn’t update role',
            description: 'Check your connection and try again.',
          });
        },
      },
    );
  };

  const handleTransferConfirm = async () => {
    if (modalAction?.type !== 'transfer') return;
    const { member } = modalAction;
    const name = getMemberDisplayName(member);

    try {
      const result = await transferOwnership.mutateAsync({
        shopId: shop.id,
        newOwnerId: member.member_id,
      });
      // Nothing has changed yet: the request waits for the other person (audit SS-S9).
      showToast({
        type: 'success',
        message: `We've Asked ${name} to Accept`,
        description: result.emailSent
          ? `Nothing changes until they do. The request expires ${formatDate(result.expiresAt)}.`
          : `We couldn't email them${result.notified ? ', but they will see it in their notifications' : ''}. Use "Copy Accept Link" to send it yourself. Nothing changes until they accept.`,
      });
      closeModal();
    } catch (error) {
      showToast({
        type: 'error',
        message: 'Couldn’t send the request',
        description:
          error instanceof Error && error.message
            ? error.message
            : 'Check your connection and try again.',
      });
    }
  };

  const handleCancelTransfer = () => {
    cancelTransfer.mutate(
      { shopId: shop.id },
      {
        onSuccess: () =>
          showToast({
            type: 'success',
            message: 'Transfer Request Canceled',
            description: 'Nothing has changed. You are still the owner.',
          }),
        onError: () =>
          showToast({
            type: 'error',
            message: 'Couldn’t cancel the request',
            description: 'Try again.',
          }),
      },
    );
  };

  const [transferLinkCopied, setTransferLinkCopied] = useState(false);
  const handleCopyTransferLink = async () => {
    if (!pendingTransfer) return;
    const url = `${window.location.origin}/shop/transfer/${pendingTransfer.token}`;
    setTransferLinkCopied(await copyText(url));
  };

  const transfereeName = pendingTransfer
    ? (() => {
        const m = members?.find((x) => x.member_id === pendingTransfer.to_member_id);
        return m ? getMemberDisplayName(m) : 'the new owner';
      })()
    : '';

  const handleConfirmLeave = async () => {
    if (modalAction?.type !== 'leave') return;
    const { member } = modalAction;

    try {
      await removeShopMember.mutateAsync({
        shopId: shop.id,
        memberId: member.member_id,
      });
      useContextStore.getState().switchToMember();
      queryClient.invalidateQueries({ queryKey: ['shops', 'member', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['shops'] });
      showToast({
        type: 'success',
        message: `You Left ${shop.shop_name}`,
        description: 'You no longer have access to this shop.',
      });
      closeModal();
    } catch {
      showToast({
        type: 'error',
        message: 'Couldn’t leave shop',
        description: 'Check your connection and try again.',
      });
    }
  };

  const transferTarget =
    modalAction?.type === 'transfer' ? getMemberDisplayName(modalAction.member) : '';
  const transferPhrase = `Transfer Ownership to ${transferTarget}`;
  const isTransferPhraseMatch = confirmName === transferPhrase;

  const leaveTarget = modalAction?.type === 'leave' ? getMemberDisplayName(modalAction.member) : '';
  const leavePhrase = `I ${leaveTarget} want to leave ${shop.shop_name}`;
  const isLeavePhraseMatch = modalAction?.type === 'leave' && confirmName === leavePhrase;

  const changeRoleTarget =
    modalAction?.type === 'changeRole' ? getMemberDisplayName(modalAction.member) : '';
  const removeTarget =
    modalAction?.type === 'remove' ? getMemberDisplayName(modalAction.member) : '';

  return (
    <>
      <SettingsSection
        headingId="shop-members-heading"
        title="Members"
        description={
          <>
            {!isLoading && !isError
              ? `${countLabel(memberCount, 'member')}${
                  pendingInviteCount > 0
                    ? ` and ${pendingInviteCount} open ${pendingInviteCount === 1 ? 'invite' : 'invites'}`
                    : ''
                }. A shop has room for ${MAX_MEMBERS_PER_SHOP}, invites included.`
              : 'People who have access to this shop.'}
            {isOwner && isAtCap && (
              <>
                {' '}
                The shop is full. Revoke an open invite or remove a member to invite someone new.
              </>
            )}
          </>
        }
        action={
          // No wrapper around the button: the description above already says when the shop is
          // full, and an inline wrapper around this block-level button hid it from a pointer test.
          isOwner && (
            <Button
              variant="primary"
              onClick={() => setIsInviteModalOpen(true)}
              disabled={isAtCap}
              icon={<HiUserAdd aria-hidden="true" />}
              iconPosition="left"
              ariaLabel="Invite Member"
            >
              Invite
            </Button>
          )
        }
      >
        {isOwner && pendingTransfer && (
          <div className={styles.transfer}>
            <InlineBanner
              variant="info"
              announce="none"
              title={`Waiting for ${transfereeName} to Accept Ownership`}
              description={`Nothing changes until they accept. If they do, they become the owner and you become a Manager. The request expires ${formatDate(pendingTransfer.expires_at)}.`}
              action={{
                label: cancelTransfer.isPending ? 'Canceling…' : 'Cancel Request',
                onClick: handleCancelTransfer,
              }}
            />
            <div className={styles.transferLink}>
              <span>You can also send {transfereeName} the link yourself.</span>
              <Button variant="light" outline size="sm" onClick={handleCopyTransferLink}>
                {transferLinkCopied ? 'Link Copied' : 'Copy Accept Link'}
              </Button>
            </div>
            <p className="sr-only" role="status" aria-live="polite">
              {transferLinkCopied ? 'Accept link copied' : ''}
            </p>
          </div>
        )}

        {isLoading && (
          <p className={styles.stateMessage} role="status" aria-live="polite">
            Loading members…
          </p>
        )}

        {isError && (
          <p className={styles.stateMessage} role="alert" aria-live="assertive">
            Couldn’t load members. Refresh and try again.
          </p>
        )}

        {!isLoading && !isError && members && members.length === 0 && (
          <p className={styles.stateMessage}>No members found for this shop.</p>
        )}

        {!isLoading && !isError && members && members.length > 0 && (
          <ul className={styles.memberList} aria-label="Shop Members">
            {members.map((member) => (
              <MemberRow
                key={member.id}
                member={member}
                isOwner={isOwner}
                isCurrentUser={user?.id === member.member_id}
                roles={roles}
                onAction={handleAction}
                isPending={isPending}
                transferPending={!!pendingTransfer}
              />
            ))}
          </ul>
        )}

        {/* Invitations are part of the roster: they hold a place until answered. With none there
            is nothing to show, so there is no block (it was a card of its own saying so). */}
        {isOwner && (
          <PendingInvitesList
            invites={listedInvites}
            roles={roles}
            shopId={shop.id}
            isOwner={isOwner}
            isLoading={invitesLoading}
            isError={invitesError}
          />
        )}
      </SettingsSection>

      <Modal isOpen={modalAction?.type === 'changeRole'} onClose={closeModal} title="Change Role">
        {modalAction?.type === 'changeRole' && (
          <DialogBody
            actions={
              <>
                <Button variant="light" outline onClick={closeModal}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={handleConfirmRoleChange}
                  disabled={!selectedRoleId || selectedRoleId === modalAction.member.role_id}
                >
                  Change Role
                </Button>
              </>
            }
          >
            <p>
              Choose what <strong>{changeRoleTarget}</strong> can do in {shop.shop_name}. It takes
              effect right away.
            </p>
            <RoleSelect
              name="change-role"
              label={`New Role for ${changeRoleTarget}`}
              hideLabel
              roles={roles}
              currentRoleId={selectedRoleId ?? modalAction.member.role_id}
              onChange={(roleId) => setSelectedRoleId(roleId)}
            />
          </DialogBody>
        )}
      </Modal>

      <ConfirmationDialog
        isOpen={modalAction?.type === 'remove'}
        onClose={closeModal}
        onConfirm={handleConfirmRemove}
        title="Remove member?"
        message={`${removeTarget} loses access to ${shop.shop_name} right away. To bring them back you invite them again.`}
        confirmLabel="Remove Member"
        variant="destructive"
      />

      {/* Transfer ownership: the full phrase has to be typed. */}
      <Modal
        isOpen={modalAction?.type === 'transfer'}
        onClose={closeModal}
        title="Transfer Shop Ownership"
        dismissOnScrim={false}
      >
        {modalAction?.type === 'transfer' && (
          <DialogBody
            actions={
              <>
                <Button
                  variant="light"
                  outline
                  onClick={closeModal}
                  disabled={transferOwnership.isPending}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  onClick={handleTransferConfirm}
                  disabled={!isTransferPhraseMatch}
                  loading={transferOwnership.isPending}
                >
                  Send Request
                </Button>
              </>
            }
          >
            <p>
              We&apos;ll ask <strong>{getMemberDisplayName(modalAction.member)}</strong> to accept
              ownership of <strong>{shop.shop_name}</strong>
              {periodAfter(shop.shop_name)}
            </p>
            <ul>
              <li>Nothing changes until they accept. They have 7 days.</li>
              <li>
                When they accept, they become the owner and you become a Manager: you keep access to
                the shop but lose owner controls.
              </li>
              <li>You can cancel the request until then.</li>
            </ul>
            <p>
              To confirm, type <span className={styles.confirmPhrase}>{transferPhrase}</span> below.
            </p>
            <Input
              name="transfer-confirm-input"
              ariaLabel="Transfer Confirmation Phrase"
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              autoComplete="off"
            />
          </DialogBody>
        )}
      </Modal>

      <InviteMemberModal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        shopId={shop.id}
        roles={roles}
        onSuccess={(email) => {
          setIsInviteModalOpen(false);
          showToast({
            type: 'success',
            message: 'Invitation Emailed',
            description: `We emailed an invite to ${email}.`,
          });
        }}
      />

      {/* Leave shop: the full phrase has to be typed. */}
      <Modal
        isOpen={modalAction?.type === 'leave'}
        onClose={closeModal}
        title="Leave shop?"
        dismissOnScrim={false}
      >
        {modalAction?.type === 'leave' && (
          <DialogBody
            actions={
              <>
                <Button
                  variant="light"
                  outline
                  onClick={closeModal}
                  disabled={removeShopMember.isPending}
                >
                  Stay
                </Button>
                <Button
                  variant="danger"
                  onClick={handleConfirmLeave}
                  disabled={!isLeavePhraseMatch}
                  loading={removeShopMember.isPending}
                >
                  Leave Shop
                </Button>
              </>
            }
          >
            <p>
              You are about to leave <strong>{shop.shop_name}</strong>.
            </p>
            <ul>
              <li>You lose access to this shop right away.</li>
              <li>Your listings and contributions stay, but you can no longer manage them.</li>
              <li>You go back to acting as your own profile.</li>
            </ul>
            <p>
              To confirm, type <span className={styles.confirmPhrase}>{leavePhrase}</span> below.
            </p>
            <Input
              name="leave-confirm-input"
              ariaLabel="Leave Confirmation Phrase"
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              autoComplete="off"
            />
          </DialogBody>
        )}
      </Modal>
    </>
  );
}
