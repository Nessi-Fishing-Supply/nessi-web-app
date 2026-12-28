/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';

const signOut = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({ user: { email: 'dana@nessi.test' } }),
}));
vi.mock('@/features/shell/hooks/use-logout', () => ({
  useLogout: () => signOut,
}));
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
vi.mock('@/components/layout/modal', () => ({
  default: ({
    isOpen,
    ariaLabel,
    children,
  }: {
    isOpen: boolean;
    ariaLabel: string;
    children: React.ReactNode;
  }) =>
    isOpen ? (
      <div role="dialog" aria-label={ariaLabel}>
        {children}
      </div>
    ) : null,
}));
vi.mock('@/features/auth/components/change-email-form', () => ({
  default: ({ currentEmail }: { currentEmail: string }) => <p>Changing {currentEmail}</p>,
}));

import AccountAccess from '../index';

describe('Sign-in settings', () => {
  afterEach(() => {
    cleanup();
    signOut.mockReset();
  });

  it('shows the email the member signs in with, once', () => {
    render(<AccountAccess />);
    const section = screen.getByRole('region', { name: 'Sign-In' });
    expect(within(section).getAllByText('dana@nessi.test')).toHaveLength(1);
  });

  it('opens the change-email dialog for the current email', () => {
    render(<AccountAccess />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Change Email Address' }));
    const dialog = screen.getByRole('dialog', { name: 'Change Email Address' });
    expect(within(dialog).getByText('Changing dana@nessi.test')).toBeInTheDocument();
  });

  it('signs out through the one sign-out implementation', () => {
    render(<AccountAccess />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
