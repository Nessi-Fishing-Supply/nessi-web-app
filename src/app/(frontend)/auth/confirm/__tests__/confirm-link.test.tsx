/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const auth = vi.hoisted(() => ({
  resendVerification: vi.fn(async () => ({})),
  sendResetCode: vi.fn(async () => ({})),
  verifyOtp: vi.fn(async () => ({})),
}));
const push = vi.fn();

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/features/auth/context', () => ({ useAuth: () => ({ user: null, isLoading: false }) }));
vi.mock('@/features/auth/services/auth', () => auth);

import ConfirmLink from '../confirm-link';

afterEach(cleanup);

describe('the confirm page', () => {
  it('with the address in the link, names it and posts it', () => {
    const { container } = render(<ConfirmLink tokenHash="abc" type="signup" email="a@b.co" />);
    expect(screen.getByText('a@b.co')).toBeInTheDocument();
    expect(container.querySelector('input[name="email"]')).toHaveValue('a@b.co');
    expect(screen.getByRole('button', { name: 'Confirm and Sign In' })).toBeInTheDocument();
  });

  it('without an address (an older link), asks for it instead of refusing the link', () => {
    render(<ConfirmLink tokenHash="abc" type="signup" email="" />);
    expect(screen.queryByText(/doesn’t work/)).not.toBeInTheDocument();
    const field = screen.getAllByLabelText('Email Address')[0];
    expect(field).toHaveAttribute('name', 'entered_email');
    expect(field).toBeRequired();
    expect(screen.getByRole('button', { name: 'Confirm and Sign In' })).toBeInTheDocument();
  });

  it('after a wrong address, says so beside the field and keeps the way forward', () => {
    render(<ConfirmLink tokenHash="abc" type="recovery" email="" state="mismatch" />);
    const field = screen.getAllByLabelText('Email Address')[0];
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent(/isn’t the address this link was sent to/);
    expect(screen.getByRole('button', { name: 'Send Me a New Link' })).toBeInTheDocument();
  });

  it('a spent link offers a new link, and sends it', async () => {
    render(<ConfirmLink tokenHash="" type="signup" email="a@b.co" state="expired" />);
    expect(screen.getByRole('heading', { name: 'This link has expired' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Send Me a New Link' }));
    await waitFor(() => expect(auth.resendVerification).toHaveBeenCalledWith({ email: 'a@b.co' }));
    expect(await screen.findByRole('status')).toHaveTextContent(/We sent a new link to a@b.co/);
  });

  it('a spent link can be finished with the code from the email', async () => {
    render(<ConfirmLink tokenHash="" type="recovery" email="a@b.co" state="expired" />);
    fireEvent.click(screen.getByRole('button', { name: 'Use the Code from the Email Instead' }));
    fireEvent.change(screen.getByLabelText('Code from the Email'), {
      target: { value: '123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Use the Code' }));
    await waitFor(() =>
      expect(auth.verifyOtp).toHaveBeenCalledWith({
        email: 'a@b.co',
        token: '123456',
        type: 'recovery',
      }),
    );
    expect(push).toHaveBeenCalledWith('/auth/reset-password?step=password');
  });
});
