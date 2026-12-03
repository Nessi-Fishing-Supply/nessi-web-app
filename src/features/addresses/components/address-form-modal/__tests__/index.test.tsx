/// <reference types="@testing-library/jest-dom" />
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { FetchError } from '@/libs/fetch-error';

const showToast = vi.fn();
const createError = vi.hoisted(() => ({ current: null as unknown }));

vi.mock('@/components/layout/bottom-sheet', () => ({
  default: ({ children, title }: { children: React.ReactNode; title: string }) => (
    <div role="dialog" aria-label={title}>
      {children}
    </div>
  ),
}));
vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }));
vi.mock('@/features/auth/context', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/features/members/hooks/use-member', () => ({
  useMember: () => ({ data: { first_name: 'Vera', last_name: 'Buyer' } }),
}));
vi.mock('@/features/addresses/hooks/use-addresses', () => ({
  useCreateAddress: () => ({
    isPending: false,
    mutate: (_data: unknown, opts: { onError: (e: unknown) => void }) =>
      opts.onError(createError.current),
  }),
  useUpdateAddress: () => ({ isPending: false, mutate: vi.fn() }),
}));

import AddressFormModal from '../index';

function fillAndSubmit() {
  fireEvent.change(screen.getByLabelText(/Street address/), { target: { value: '9 Main St' } });
  fireEvent.change(screen.getByLabelText(/^City/), { target: { value: 'Lyons' } });
  fireEvent.change(screen.getByLabelText(/^State/), { target: { value: 'CO' } });
  fireEvent.change(screen.getByLabelText(/ZIP code/), { target: { value: '80540' } });
  fireEvent.change(screen.getByLabelText(/Name this address/), { target: { value: 'Work' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add address' }));
}

describe('AddressFormModal refusals', () => {
  beforeEach(() => {
    cleanup();
    showToast.mockClear();
  });

  it('shows a name already in use beside the name field, not as a toast', async () => {
    createError.current = new FetchError(
      'You already have an address named “Work”. Choose another name.',
      409,
      'address_label_taken',
    );
    render(<AddressFormModal isOpen onClose={vi.fn()} />);
    fillAndSubmit();
    const field = screen.getByLabelText(/Name this address/);
    await waitFor(() => expect(field).toHaveAttribute('aria-invalid', 'true'));
    expect(screen.getByText(/already have an address named “Work”/)).toBeInTheDocument();
    expect(showToast).not.toHaveBeenCalled();
  });

  it('shows a street address already saved beside the street field', async () => {
    createError.current = new FetchError(
      'You already saved this address as “Work”.',
      409,
      'address_duplicate',
    );
    render(<AddressFormModal isOpen onClose={vi.fn()} />);
    fillAndSubmit();
    await waitFor(() =>
      expect(screen.getByLabelText(/Street address/)).toHaveAttribute('aria-invalid', 'true'),
    );
    expect(screen.getByText('You already saved this address as “Work”.')).toBeInTheDocument();
    expect(showToast).not.toHaveBeenCalled();
  });

  it('shows the five-address cap in the sheet', async () => {
    createError.current = new FetchError('Maximum of 5 addresses allowed', 422);
    render(<AddressFormModal isOpen onClose={vi.fn()} />);
    fillAndSubmit();
    expect(await screen.findByText('Maximum of 5 addresses allowed')).toBeInTheDocument();
    expect(showToast).not.toHaveBeenCalled();
  });
});
