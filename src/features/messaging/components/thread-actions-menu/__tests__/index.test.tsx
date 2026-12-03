/// <reference types="@testing-library/jest-dom" />
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const showToast = vi.fn();
const api = vi.hoisted(() => ({
  blocked: [] as { id: string; blocked_id: string }[],
  blockMember: vi.fn(),
  unblockMember: vi.fn(),
}));

vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }));
vi.mock('@/features/auth/context', () => ({ useAuth: () => ({ user: { id: 'me' } }) }));
vi.mock('@/features/messaging/services/blocks', () => ({
  blockMember: (id: string) => api.blockMember(id),
}));
vi.mock('@/features/blocks/services/block', () => ({
  getBlockedMembers: async () => api.blocked,
  unblockMember: (id: string) => api.unblockMember(id),
}));

import ThreadActionsMenu from '../index';
import BlockMemberButton from '@/features/blocks/components/block-member-button';

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  api.blocked = [];
  api.blockMember.mockReset().mockImplementation(async (id: string) => {
    api.blocked = [{ id: 'b1', blocked_id: id }];
    return { id: 'b1' };
  });
  api.unblockMember.mockReset().mockImplementation(async () => {
    api.blocked = [];
    return { success: true };
  });
  showToast.mockClear();
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
});

afterEach(cleanup);

const menuProps = {
  memberId: 'dana',
  name: 'Dana Whitfield',
  profileHref: '/member/dana',
  profileLabel: 'View profile',
  canBlock: true,
};

describe('Block from a conversation’s ⋮ menu', () => {
  it('opens a menu with View profile and Block, and blocks only after confirming', async () => {
    renderWithQuery(<ThreadActionsMenu {...menuProps} />);
    fireEvent.click(screen.getByRole('button', { name: 'More options for Dana Whitfield' }));
    const menu = screen.getByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'View profile' })).toHaveAttribute(
      'href',
      '/member/dana',
    );
    fireEvent.click(await within(menu).findByRole('menuitem', { name: 'Block Dana Whitfield' }));

    const dialog = await screen.findByRole('alertdialog').catch(() => screen.getByRole('dialog'));
    expect(dialog).toHaveTextContent(/won’t be able to message you/);
    expect(api.blockMember).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Block' }));
    await waitFor(() => expect(api.blockMember).toHaveBeenCalledWith('dana'));
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'You blocked Dana Whitfield' }),
      ),
    );
  });

  it('offers Unblock for a member already blocked, and unblocks at once', async () => {
    api.blocked = [{ id: 'b1', blocked_id: 'dana' }];
    renderWithQuery(<ThreadActionsMenu {...menuProps} />);
    fireEvent.click(screen.getByRole('button', { name: 'More options for Dana Whitfield' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Unblock Dana Whitfield' }));
    await waitFor(() => expect(api.unblockMember).toHaveBeenCalledWith('dana'));
  });

  it('offers no Block in a conversation with a shop', () => {
    renderWithQuery(<ThreadActionsMenu {...menuProps} canBlock={false} profileLabel="View shop" />);
    fireEvent.click(screen.getByRole('button', { name: 'More options for Dana Whitfield' }));
    expect(screen.queryByRole('menuitem', { name: /Block/ })).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'View shop' })).toBeInTheDocument();
  });

  it('closes on Escape and returns focus to its button', () => {
    renderWithQuery(<ThreadActionsMenu {...menuProps} />);
    const trigger = screen.getByRole('button', { name: 'More options for Dana Whitfield' });
    fireEvent.click(trigger);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});

describe('Block from a member’s profile', () => {
  it('blocks after confirming, then offers Unblock', async () => {
    renderWithQuery(<BlockMemberButton memberId="dana" name="Dana Whitfield" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Block Dana Whitfield' }));
    const dialog = await screen.findByRole('alertdialog').catch(() => screen.getByRole('dialog'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Block' }));
    await waitFor(() => expect(api.blockMember).toHaveBeenCalledWith('dana'));
    expect(
      await screen.findByRole('button', { name: 'Unblock Dana Whitfield' }),
    ).toBeInTheDocument();
  });

  it('renders nothing on the member’s own profile', () => {
    const { container } = renderWithQuery(<BlockMemberButton memberId="me" name="Me" />);
    expect(container).toBeEmptyDOMElement();
  });
});
