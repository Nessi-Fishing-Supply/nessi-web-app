/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';
import RegisterForm from '../index';

vi.mock('@/features/auth/services/auth', () => ({
  register: vi.fn(),
  login: vi.fn(),
  verifyOtp: vi.fn(),
  resendVerification: vi.fn(),
}));

vi.mock('@/libs/supabase/client', () => ({
  createClient: vi.fn(),
}));

import {
  register as registerMock,
  login as loginMock,
  verifyOtp as verifyOtpMock,
} from '@/features/auth/services/auth';

const fillAndSubmitForm = async () => {
  await act(async () => {
    fireEvent.change(document.getElementById('firstName')!, { target: { value: 'Jane' } });
    fireEvent.change(document.getElementById('lastName')!, { target: { value: 'Doe' } });
    fireEvent.change(document.getElementById('email')!, { target: { value: 'jane@example.com' } });
    fireEvent.change(document.getElementById('password')!, {
      target: { value: 'Str0ngPass!' },
    });
    fireEvent.click(document.getElementById('terms')!);
  });

  await act(async () => {
    fireEvent.submit(document.querySelector('form')!);
  });

  // Allow async handleSubmit to settle
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
};

describe('RegisterForm', () => {
  beforeEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it('renders the friendly duplicate email message when register throws DUPLICATE_EMAIL', async () => {
    vi.mocked(registerMock).mockRejectedValueOnce(new Error('DUPLICATE_EMAIL'));

    render(<RegisterForm onSwitchToLogin={vi.fn()} />);
    await fillAndSubmitForm();

    await waitFor(() => {
      expect(screen.getByText(/that email already has an account/i)).toBeInTheDocument();
    });
  });

  it('does not render the raw DUPLICATE_EMAIL string to the user', async () => {
    vi.mocked(registerMock).mockRejectedValueOnce(new Error('DUPLICATE_EMAIL'));

    render(<RegisterForm onSwitchToLogin={vi.fn()} />);
    await fillAndSubmitForm();

    await waitFor(() => {
      expect(screen.getByText(/that email already has an account/i)).toBeInTheDocument();
    });
    expect(screen.queryByText('DUPLICATE_EMAIL')).not.toBeInTheDocument();
  });

  // The reported bug: pressing Create account with a taken email looked like nothing happened,
  // because the only feedback was one line of text at the top of a tall dialog.
  it('marks the email field as the problem and moves focus to it when the email is taken', async () => {
    vi.mocked(registerMock).mockRejectedValueOnce(new Error('DUPLICATE_EMAIL'));

    render(<RegisterForm onSwitchToLogin={vi.fn()} />);
    await fillAndSubmitForm();

    const email = screen.getByRole('textbox', { name: /email/i });
    await waitFor(() => expect(email).toHaveAttribute('aria-invalid', 'true'));
    expect(email).toHaveAccessibleDescription(/already has an account/i);
    expect(document.activeElement).toBe(email);
  });

  it('brings the error into view when the account could not be created', async () => {
    const scrollIntoView = vi.fn();
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrollIntoView;
    try {
      vi.mocked(registerMock).mockRejectedValueOnce(new Error('Network error'));

      render(<RegisterForm onSwitchToLogin={vi.fn()} />);
      await fillAndSubmitForm();

      await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Network error'));
      expect(scrollIntoView).toHaveBeenCalled();
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it('renders a Sign in button when DUPLICATE_EMAIL error is shown', async () => {
    vi.mocked(registerMock).mockRejectedValueOnce(new Error('DUPLICATE_EMAIL'));

    render(<RegisterForm onSwitchToLogin={vi.fn()} />);
    await fillAndSubmitForm();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    });
  });

  it('calls onSwitchToLogin when the Sign in button is clicked', async () => {
    vi.mocked(registerMock).mockRejectedValueOnce(new Error('DUPLICATE_EMAIL'));
    const onSwitchToLogin = vi.fn();

    render(<RegisterForm onSwitchToLogin={onSwitchToLogin} />);
    await fillAndSubmitForm();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    });

    const signInButton = screen.getByRole('button', { name: /sign in/i });
    await act(async () => {
      signInButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(onSwitchToLogin).toHaveBeenCalledOnce();
  });

  it('renders the original error message for non-DUPLICATE_EMAIL errors', async () => {
    vi.mocked(registerMock).mockRejectedValueOnce(new Error('Network error'));

    render(<RegisterForm onSwitchToLogin={vi.fn()} />);
    await fillAndSubmitForm();

    await waitFor(() => {
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });
  });

  it('transitions to OTP step after successful registration', async () => {
    vi.mocked(registerMock).mockResolvedValueOnce({ needsVerification: true });

    render(<RegisterForm onSwitchToLogin={vi.fn()} />);
    await fillAndSubmitForm();

    await waitFor(() => {
      expect(screen.getByText(/we sent an 8-digit code to/i)).toBeInTheDocument();
    });
  });

  it('displays the registered email in OTP step', async () => {
    vi.mocked(registerMock).mockResolvedValueOnce({ needsVerification: true });

    render(<RegisterForm onSwitchToLogin={vi.fn()} />);
    await fillAndSubmitForm();

    await waitFor(() => {
      expect(screen.getByText('jane@example.com')).toBeInTheDocument();
    });
  });

  it('calls onSuccess after OTP verification succeeds', async () => {
    vi.mocked(registerMock).mockResolvedValueOnce({ needsVerification: true });
    vi.mocked(verifyOtpMock).mockResolvedValueOnce({ user: { id: 'user-123' } } as any);

    const onSuccess = vi.fn();
    render(<RegisterForm onSuccess={onSuccess} onSwitchToLogin={vi.fn()} />);
    await fillAndSubmitForm();

    await waitFor(() => {
      expect(screen.getByText(/we sent an 8-digit code to/i)).toBeInTheDocument();
    });

    // Enter every digit into the OTP inputs (one box per digit of the 8-digit code)
    const digitInputs = screen.getAllByRole('textbox', { name: /verification code digit/i });
    await act(async () => {
      digitInputs.forEach((input, index) => {
        fireEvent.change(input, { target: { value: String(index + 1) } });
      });
    });

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith({
        message: 'Verification Successful',
        email: 'jane@example.com',
      });
    });
  });

  it('says what the code step is for once, not three times', async () => {
    vi.mocked(registerMock).mockResolvedValueOnce({ needsVerification: true });
    const onStepChange = vi.fn();
    render(<RegisterForm onSwitchToLogin={vi.fn()} onStepChange={onStepChange} />);
    await fillAndSubmitForm();

    await waitFor(() => expect(onStepChange).toHaveBeenCalledWith('code'));
    expect(screen.getAllByText(/we sent an 8-digit code to/i)).toHaveLength(1);
    expect(screen.queryByText(/check your email for/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/enter the code sent to/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/enter each digit/i)).not.toBeInTheDocument();
  });

  it('signs the new member straight in when the project needs no code', async () => {
    vi.mocked(registerMock).mockResolvedValueOnce({ needsVerification: false });
    vi.mocked(loginMock).mockResolvedValueOnce({ user: { id: 'u' }, session: {} } as any);
    const onSuccess = vi.fn();

    render(<RegisterForm onSuccess={onSuccess} onSwitchToLogin={vi.fn()} />);
    await fillAndSubmitForm();

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(loginMock).toHaveBeenCalledWith({ email: 'jane@example.com', password: 'Str0ngPass!' });
    expect(screen.queryByRole('group', { name: /verification code/i })).not.toBeInTheDocument();
  });

  it("shows the app's own inline errors on an empty submit, not the browser's", async () => {
    render(<RegisterForm onSwitchToLogin={vi.fn()} />);
    const form = document.querySelector('form')!;
    // The browser's "Fill out this field" bubble only appears when validation is on.
    expect(form.noValidate).toBe(true);

    await act(async () => {
      fireEvent.submit(form);
    });
    await waitFor(() => {
      expect(screen.getByText('Enter your first name')).toBeInTheDocument();
    });
    expect(screen.getByText('Enter your email address')).toBeInTheDocument();
    expect(registerMock).not.toHaveBeenCalled();
  });

  it('links the terms and the privacy notice from the agreement', () => {
    render(<RegisterForm onSwitchToLogin={vi.fn()} />);
    expect(screen.getByRole('link', { name: /terms of service/i })).toHaveAttribute(
      'href',
      '/terms',
    );
    expect(screen.getByRole('link', { name: /privacy notice/i })).toHaveAttribute(
      'href',
      '/privacy',
    );
  });

  it('ticks off each password rule as it is met', async () => {
    render(<RegisterForm onSwitchToLogin={vi.fn()} />);
    const rules = screen.getByRole('list', { name: /password must have/i });
    expect(rules).toHaveTextContent('8 or more characters');

    await act(async () => {
      fireEvent.change(document.getElementById('password')!, { target: { value: 'abcdefgh' } });
    });
    expect(screen.getByText('8 or more characters').closest('li')).toHaveTextContent('(done)');
    expect(screen.getByText('An uppercase letter').closest('li')).not.toHaveTextContent('(done)');
  });
});
