/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import ShopCreationForm from '../index';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

const toast = vi.hoisted(() => ({ showToast: vi.fn() }));
vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => toast }));

const mutation = vi.hoisted(() => ({ mutateAsync: vi.fn(), isPending: false }));
vi.mock('@/features/shops/hooks/use-shops', () => ({
  useCreateShop: () => mutation,
  useShopSlugCheck: () => ({ data: true, isLoading: false }),
}));

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function fillAndSubmit() {
  render(<ShopCreationForm ownerId="owner-1" />);
  fireEvent.change(screen.getByLabelText(/shop name/i), { target: { value: 'Kyles Creek' } });
  const submit = screen.getByRole('button', { name: /create shop/i });
  await waitFor(() => expect(submit).not.toBeDisabled());
  fireEvent.click(submit);
}

describe('ShopCreationForm', () => {
  it('shows a taken handle from the server on the handle field', async () => {
    mutation.mutateAsync.mockRejectedValue(
      Object.assign(new Error('That handle is taken. Try another.'), { code: 'SLUG_TAKEN' }),
    );
    await fillAndSubmit();

    expect(await screen.findByText('That handle is taken. Try another.')).toBeInTheDocument();
    expect(screen.getByLabelText(/handle/i)).toHaveAttribute('aria-invalid', 'true');
  });

  it('tells the person when creating the shop failed for another reason', async () => {
    mutation.mutateAsync.mockRejectedValue(new Error('Failed to create shop'));
    await fillAndSubmit();

    await waitFor(() =>
      expect(toast.showToast).toHaveBeenCalledWith(expect.objectContaining({ type: 'error' })),
    );
  });
});
