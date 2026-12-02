/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

vi.mock('@/features/members/hooks/use-member', () => ({
  useUpdateMember: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
vi.mock('@/components/layout/collapsible-card', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import Notifications from '../index';
import type { Member } from '@/features/members/types/member';

const member = { notification_preferences: null } as unknown as Member;

describe('Notification preferences', () => {
  afterEach(cleanup);

  it('names each switch for the emails it actually controls', () => {
    render(<Notifications member={member} userId="u" />);
    expect(screen.getByText('Messages and offers')).toBeInTheDocument();
    expect(screen.getByText('Orders')).toBeInTheDocument();
    expect(screen.getByText('Price drops')).toBeInTheDocument();
    expect(screen.getByText(/something you saved drops in price/i)).toBeInTheDocument();
  });

  it('promises nothing that does not exist', () => {
    render(<Notifications member={member} userId="u" />);
    expect(screen.queryByText(/likes/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/promotional emails and deals/i)).not.toBeInTheDocument();
    // Nothing asks the browser for permission, so a browser switch would do nothing.
    expect(screen.queryByText(/browser notifications/i)).not.toBeInTheDocument();
    expect(screen.getByText(/no marketing email/i)).toBeInTheDocument();
  });
});
