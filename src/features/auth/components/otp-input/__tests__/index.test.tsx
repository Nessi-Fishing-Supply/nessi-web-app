/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';
import OtpInput from '../index';

vi.mock('@/features/auth/services/auth', () => ({
  verifyOtp: vi.fn(),
}));

vi.mock('@/libs/supabase/client', () => ({
  createClient: vi.fn(),
}));

import { verifyOtp } from '@/features/auth/services/auth';

// Supabase emails 8-digit codes for this project (Auth → Email → "Email OTP Length").
// Kept as a literal here on purpose so the test proves the UI matches that setting.
const CODE_LENGTH = 8;
const VALID_CODE = '12345678';
const digitLabel = new RegExp(`digit \\d of ${CODE_LENGTH}`);

const defaultProps = {
  email: 'test@example.com',
  type: 'signup' as const,
  onSuccess: vi.fn(),
  onResend: vi.fn(),
};

const getDigitInputs = () =>
  screen.getAllByRole('textbox').filter((el) => el.getAttribute('aria-label')?.match(digitLabel));

const enterDigits = async (digits: string) => {
  const digitInputs = getDigitInputs();
  for (let i = 0; i < digits.length && i < digitInputs.length; i++) {
    await act(async () => {
      fireEvent.change(digitInputs[i], { target: { value: digits[i] } });
    });
  }
};

describe('OtpInput', () => {
  beforeEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it(`renders ${CODE_LENGTH} digit inputs`, () => {
    render(<OtpInput {...defaultProps} />);
    expect(getDigitInputs()).toHaveLength(CODE_LENGTH);
  });

  it('tells the user how many digits the code has', () => {
    render(<OtpInput {...defaultProps} />);
    expect(screen.getByText(new RegExp(`${CODE_LENGTH}-digit`))).toBeInTheDocument();
  });

  it('displays the email address', () => {
    render(<OtpInput {...defaultProps} />);
    expect(screen.getByText('test@example.com')).toBeInTheDocument();
  });

  it('auto-advances focus to next input on digit entry', async () => {
    render(<OtpInput {...defaultProps} />);
    const inputs = getDigitInputs();

    await act(async () => {
      fireEvent.change(inputs[0], { target: { value: '1' } });
    });

    expect(document.activeElement).toBe(inputs[1]);
  });

  it('moves focus back on backspace when input is empty', async () => {
    render(<OtpInput {...defaultProps} />);
    const inputs = getDigitInputs();

    await act(async () => {
      fireEvent.change(inputs[0], { target: { value: '1' } });
    });

    await act(async () => {
      fireEvent.keyDown(inputs[1], { key: 'Backspace' });
    });

    expect(document.activeElement).toBe(inputs[0]);
  });

  it('does not submit after only 6 digits', async () => {
    render(<OtpInput {...defaultProps} />);

    await enterDigits('123456');

    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it(`auto-submits when all ${CODE_LENGTH} digits are entered and calls verifyOtp with correct params`, async () => {
    vi.mocked(verifyOtp).mockResolvedValueOnce({ user: null });
    render(<OtpInput {...defaultProps} />);

    await enterDigits(VALID_CODE);

    await waitFor(() => {
      expect(verifyOtp).toHaveBeenCalledWith({
        email: 'test@example.com',
        token: VALID_CODE,
        type: 'signup',
      });
    });
  });

  it(`accepts a pasted ${CODE_LENGTH}-digit code and submits the whole code`, async () => {
    vi.mocked(verifyOtp).mockResolvedValueOnce({ user: null });
    render(<OtpInput {...defaultProps} />);
    const [first] = getDigitInputs();

    await act(async () => {
      fireEvent.paste(first, { clipboardData: { getData: () => VALID_CODE } });
    });

    await waitFor(() => {
      expect(verifyOtp).toHaveBeenCalledWith({
        email: 'test@example.com',
        token: VALID_CODE,
        type: 'signup',
      });
    });
  });

  it('calls onSuccess after successful verification', async () => {
    vi.mocked(verifyOtp).mockResolvedValueOnce({ user: null });
    render(<OtpInput {...defaultProps} />);

    await enterDigits(VALID_CODE);

    await waitFor(() => {
      expect(defaultProps.onSuccess).toHaveBeenCalledOnce();
    });
  });

  it('shows error message on invalid code', async () => {
    vi.mocked(verifyOtp).mockRejectedValueOnce(new Error('Invalid OTP'));
    render(<OtpInput {...defaultProps} />);

    await enterDigits(VALID_CODE);

    await waitFor(() => {
      expect(
        screen.getByText('That code didn’t work. Check it, or request a new one.'),
      ).toBeInTheDocument();
    });
  });

  it('does not call a wrong code expired: Supabase answers both with "expired or is invalid"', async () => {
    vi.mocked(verifyOtp).mockRejectedValueOnce(new Error('Token has expired or is invalid'));
    render(<OtpInput {...defaultProps} />);

    await enterDigits(VALID_CODE);

    await waitFor(() => {
      expect(
        screen.getByText('That code didn’t work. Check it, or request a new one.'),
      ).toBeInTheDocument();
    });
    expect(screen.queryByText(/Code expired/)).toBeNull();
  });

  it('says so when the lookup timed out, rather than blaming the code', async () => {
    vi.mocked(verifyOtp).mockRejectedValueOnce(
      new Error('Something went wrong. Check your connection and try again.'),
    );
    render(<OtpInput {...defaultProps} />);

    await enterDigits(VALID_CODE);

    await waitFor(() => {
      expect(
        screen.getByText('Something went wrong. Check your connection and try again.'),
      ).toBeInTheDocument();
    });
  });

  it('keeps the digit boxes mounted and the focused box focused while verifying (A-M15a)', async () => {
    let reject: (error: Error) => void = () => {};
    vi.mocked(verifyOtp).mockImplementationOnce(
      () => new Promise((_, r) => (reject = r as (error: Error) => void)),
    );
    render(<OtpInput {...defaultProps} />);
    const inputs = getDigitInputs();
    await enterDigits(VALID_CODE);

    // Verifying: the group is busy, the boxes are still there, and focus stayed in them.
    expect(screen.getByRole('group', { name: 'Verification code' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
    expect(screen.getByRole('status')).toHaveTextContent('Verifying code');
    expect(inputs[CODE_LENGTH - 1]).toHaveFocus();

    await act(async () => reject(new Error('Invalid OTP')));
    await waitFor(() => expect(getDigitInputs()[0]).toHaveFocus());
    expect(document.activeElement).not.toBe(document.body);
  });

  it('shows expired error message when error contains "expired"', async () => {
    vi.mocked(verifyOtp).mockRejectedValueOnce(new Error('Token has expired'));
    render(<OtpInput {...defaultProps} />);

    await enterDigits(VALID_CODE);

    await waitFor(() => {
      expect(screen.getByText('Code expired. Request a new one.')).toBeInTheDocument();
    });
  });

  it('has correct accessibility attributes on the digit group', () => {
    render(<OtpInput {...defaultProps} />);

    const group = screen.getByRole('group', { name: 'Verification code' });
    expect(group).toBeInTheDocument();
    expect(group).toHaveAttribute('aria-describedby', 'otp-instructions');
  });

  it('has correct aria-label and inputmode on each digit input', () => {
    render(<OtpInput {...defaultProps} />);

    for (let i = 1; i <= CODE_LENGTH; i++) {
      const input = screen.getByLabelText(`Verification code digit ${i} of ${CODE_LENGTH}`);
      expect(input).toBeInTheDocument();
      expect(input).toHaveAttribute('inputmode', 'numeric');
    }
  });

  it('renders resend link after cooldown expires', async () => {
    vi.useFakeTimers();
    render(<OtpInput {...defaultProps} />);

    // Advance one second at a time so each setTimeout fires and React re-renders
    for (let i = 0; i < 60; i++) {
      await act(async () => {
        vi.advanceTimersByTime(1000);
      });
    }

    expect(screen.getByRole('button', { name: /resend code/i })).toBeInTheDocument();
    vi.useRealTimers();
  });
});
