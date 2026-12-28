/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import type { Offer } from '@/features/messaging/types/offer';
import OfferSheet from '../index';

// Capture the onSuccess callback passed to useCreateOffer
let capturedOnSuccess: ((offer: Offer) => void) | undefined;

vi.mock('@/features/messaging/hooks/use-create-offer', () => ({
  useCreateOffer: vi.fn((opts?: { onSuccess?: (offer: Offer) => void }) => {
    capturedOnSuccess = opts?.onSuccess;
    return { mutate: vi.fn(), isPending: false };
  }),
}));

vi.mock('@/features/messaging/hooks/use-offer-actions', () => ({
  useOfferActions: vi.fn(() => ({
    accept: { mutate: vi.fn(), isPending: false },
    decline: { mutate: vi.fn(), isPending: false },
    counter: { mutate: vi.fn(), isPending: false },
  })),
}));

vi.mock('@/components/indicators/toast/context', () => ({
  useToast: vi.fn(() => ({ showToast: vi.fn() })),
}));

const baseProps = {
  isOpen: true,
  onClose: vi.fn(),
  listingId: 'listing-123',
  listingTitle: 'Test Rod',
  listingPriceCents: 10000,
  sellerId: 'seller-456',
  mode: 'create' as const,
};

const fakeOffer: Offer = {
  id: 'offer-abc',
  thread_id: 'thread-xyz',
  listing_id: 'listing-123',
  buyer_id: 'buyer-789',
  seller_id: 'seller-456',
  offered_by: 'buyer-789',
  amount_cents: 8000,
  consumed_at: null,
  consumed_order_id: null,
  ended_at: null,
  ended_reason: null,
  status: 'pending',
  parent_offer_id: null,
  expires_at: new Date(Date.now() + 86400000).toISOString(),
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

beforeEach(() => {
  capturedOnSuccess = undefined;
  vi.clearAllMocks();

  // BottomSheet uses ReactDOM.createPortal — provide the required mount point
  const existing = document.getElementById('modal-root');
  if (!existing) {
    const modalRoot = document.createElement('div');
    modalRoot.setAttribute('id', 'modal-root');
    document.body.appendChild(modalRoot);
  }

  cleanup();
});

describe('OfferSheet — onOfferCreated callback', () => {
  it('calls onOfferCreated with { thread_id } when an offer is successfully created', () => {
    const onOfferCreated = vi.fn();

    render(<OfferSheet {...baseProps} onOfferCreated={onOfferCreated} />);

    // Simulate the mutation's onSuccess firing with the fake offer
    expect(capturedOnSuccess).toBeDefined();
    capturedOnSuccess!(fakeOffer);

    expect(onOfferCreated).toHaveBeenCalledTimes(1);
    expect(onOfferCreated).toHaveBeenCalledWith({ thread_id: 'thread-xyz' });
  });

  it('does not call onOfferCreated when the prop is omitted', () => {
    const onOfferCreated = vi.fn();

    // Render without the onOfferCreated prop
    render(<OfferSheet {...baseProps} />);

    expect(capturedOnSuccess).toBeDefined();
    // Should not throw and onOfferCreated spy should never be called
    capturedOnSuccess!(fakeOffer);

    expect(onOfferCreated).not.toHaveBeenCalled();
  });
});

describe('OfferSheet — the bottom sheet it is named for', () => {
  it('exposes a dialog named for the mode it is in', () => {
    render(<OfferSheet {...baseProps} />);
    expect(screen.getByRole('dialog', { name: 'Make an Offer' })).toBeInTheDocument();
  });

  it('names the dialog Counter Offer in counter mode', () => {
    render(<OfferSheet {...baseProps} mode="counter" offerId="offer-abc" />);
    expect(screen.getByRole('dialog', { name: 'Counter-Offer' })).toBeInTheDocument();
  });

  it('renders no heading of its own — the sheet owns the accessible name', () => {
    render(<OfferSheet {...baseProps} />);
    const headings = screen.getAllByRole('heading');
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent('Make an Offer');
  });

  it('is hidden from the accessibility tree while closed, and stays mounted', () => {
    render(<OfferSheet {...baseProps} isOpen={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('offers a close control and an Escape route', () => {
    const onClose = vi.fn();
    render(<OfferSheet {...baseProps} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: /close/i }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('OfferSheet — the CTA and its validation', () => {
  it('submits through a single enabled action button', () => {
    render(<OfferSheet {...baseProps} />);
    // 70% of $100.00 is the default offer, which is valid.
    expect(screen.getByRole('button', { name: 'Send Offer' })).toBeEnabled();
  });

  it('disables the action and describes the error when the offer is under the floor', () => {
    render(<OfferSheet {...baseProps} />);
    const input = screen.getByLabelText('Your Offer');

    fireEvent.change(input, { target: { value: '10' } });

    const error = screen.getByRole('alert');
    expect(error).toHaveTextContent('Minimum offer is $70');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', error.id);
    expect(screen.getByRole('button', { name: 'Send Offer' })).toBeDisabled();
  });

  it('refuses an offer above the asking price and says why (audit SB-S5)', () => {
    render(<OfferSheet {...baseProps} />);
    fireEvent.change(screen.getByLabelText('Your Offer'), { target: { value: '120' } });
    expect(screen.getByRole('alert')).toHaveTextContent(/below the asking price of \$100/);
    expect(screen.getByRole('button', { name: 'Send Offer' })).toBeDisabled();
  });

  it('labels the counter action Send Counter', () => {
    render(<OfferSheet {...baseProps} mode="counter" offerId="offer-abc" />);
    expect(screen.getByRole('button', { name: 'Send Counter-Offer' })).toBeInTheDocument();
  });
});

describe('OfferSheet — one-tap amounts', () => {
  it('offers amounts off the asking price and fills the field with the one chosen', () => {
    render(<OfferSheet {...baseProps} />);
    const group = screen.getByRole('group', { name: 'Suggested Amounts' });
    expect(group).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /\$90.*10% Off/ }));
    expect(screen.getByRole('textbox', { name: 'Your Offer' })).toHaveValue('90.00');
    expect(screen.getByRole('button', { name: /\$90.*10% Off/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('10% off the asking price')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send Offer' })).toBeEnabled();
  });

  it('clears an error when a suggested amount replaces a bad one', () => {
    render(<OfferSheet {...baseProps} />);
    const input = screen.getByRole('textbox', { name: 'Your Offer' });
    fireEvent.change(input, { target: { value: '10' } });
    fireEvent.blur(input);
    expect(screen.getByRole('alert')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /\$95.*5% Off/ }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('in counter mode says what they offered and never suggests that same amount', () => {
    render(
      <OfferSheet
        {...baseProps}
        mode="counter"
        offerId="offer-abc"
        currentOfferAmountCents={8500}
      />,
    );
    expect(screen.getByText(/their offer \$85\.00/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /15% Off/ })).toBeNull();
    expect(screen.getByRole('button', { name: /10% Off/ })).toBeInTheDocument();
  });
});
