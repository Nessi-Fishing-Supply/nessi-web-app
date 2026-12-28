/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import OfferBubble from '../index';

const FUTURE_DATE = new Date(Date.now() + 1000 * 60 * 60 * 24); // 24 hours from now

const baseProps = {
  amount: 4500,
  originalPrice: 6000,
  expiresAt: FUTURE_DATE,
  status: 'pending' as const,
};

beforeEach(() => {
  vi.useFakeTimers();
  cleanup();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('OfferBubble', () => {
  it('displays the formatted offer amount', () => {
    render(<OfferBubble {...baseProps} />);
    expect(screen.getByText('$45.00')).toBeInTheDocument();
  });

  it('shows Accept, Counter, and Decline buttons when status is pending', () => {
    const onAccept = vi.fn();
    const onCounter = vi.fn();
    const onDecline = vi.fn();
    render(
      <OfferBubble
        {...baseProps}
        onAccept={onAccept}
        onCounter={onCounter}
        onDecline={onDecline}
      />,
    );
    expect(screen.getByRole('button', { name: /accept/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /counter/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /decline/i })).toBeInTheDocument();
  });

  it('hides action buttons when status is accepted', () => {
    render(
      <OfferBubble
        {...baseProps}
        status="accepted"
        onAccept={vi.fn()}
        onCounter={vi.fn()}
        onDecline={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: /accept/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /counter/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /decline/i })).not.toBeInTheDocument();
  });

  it('shows Accepted badge when status is accepted', () => {
    render(<OfferBubble {...baseProps} status="accepted" />);
    expect(screen.getByText('Accepted')).toBeInTheDocument();
  });

  it('shows Expired badge when status is expired', () => {
    render(<OfferBubble {...baseProps} status="expired" />);
    expect(screen.getByText('Expired')).toBeInTheDocument();
  });

  it('calls onAccept when Accept button is clicked', () => {
    const onAccept = vi.fn();
    render(<OfferBubble {...baseProps} onAccept={onAccept} />);
    fireEvent.click(screen.getByRole('button', { name: /accept/i }));
    expect(onAccept).toHaveBeenCalledTimes(1);
  });

  it('calls onCounter when Counter button is clicked', () => {
    const onCounter = vi.fn();
    render(<OfferBubble {...baseProps} onCounter={onCounter} />);
    fireEvent.click(screen.getByRole('button', { name: /counter/i }));
    expect(onCounter).toHaveBeenCalledTimes(1);
  });

  it('shows a discount note when offer is below original price', () => {
    render(<OfferBubble {...baseProps} />);
    // 4500 is 25% off 6000
    expect(screen.getByText(/25% Off/)).toBeInTheDocument();
  });

  it('shows an expiry countdown when status is pending', () => {
    render(<OfferBubble {...baseProps} />);
    expect(screen.getByText(/expires in/i)).toBeInTheDocument();
  });

  it('does not show expiry countdown when status is not pending', () => {
    render(<OfferBubble {...baseProps} status="accepted" />);
    expect(screen.queryByText(/expires in/i)).not.toBeInTheDocument();
  });
});

describe('OfferBubble aria-busy propagation', () => {
  const busyProps = {
    amount: 5000,
    originalPrice: 10000,
    expiresAt: new Date(Date.now() + 86400000),
    status: 'pending' as const,
  };

  it('sets aria-busy="true" on all action buttons when isPending is true', () => {
    render(
      <OfferBubble
        {...busyProps}
        onAccept={vi.fn()}
        onCounter={vi.fn()}
        onDecline={vi.fn()}
        isPending={true}
      />,
    );
    expect(screen.getByRole('button', { name: 'Accept' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Counter' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Decline Offer' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });

  it('sets aria-busy="false" on all action buttons when isPending is false', () => {
    render(
      <OfferBubble
        {...busyProps}
        onAccept={vi.fn()}
        onCounter={vi.fn()}
        onDecline={vi.fn()}
        isPending={false}
      />,
    );
    expect(screen.getByRole('button', { name: 'Accept' })).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByRole('button', { name: 'Counter' })).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByRole('button', { name: 'Decline Offer' })).toHaveAttribute(
      'aria-busy',
      'false',
    );
  });

  it('does not render action buttons when callbacks are not provided', () => {
    render(<OfferBubble {...busyProps} />);
    expect(screen.queryByRole('button', { name: 'Accept' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Counter' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Decline Offer' })).not.toBeInTheDocument();
  });

  it('shows the new hold time at once when an offer it shows is accepted', () => {
    // The bubble mounted while the offer was pending (24h). Accepting sets the row's expiry to
    // the checkout window; the bubble must say that window, not the 24h it had counted down.
    const now = Date.now();
    const pending = new Date(now + 24 * 3_600_000 - 60_000);
    const held = new Date(now + 4 * 3_600_000 - 60_000);
    const { rerender } = render(
      <OfferBubble {...baseProps} expiresAt={pending} onCheckout={vi.fn()} />,
    );
    expect(screen.getByText('Expires in 23h 59m')).toBeInTheDocument();
    rerender(
      <OfferBubble {...baseProps} status="accepted" expiresAt={held} onCheckout={vi.fn()} />,
    );
    expect(screen.getByText('Price held for 3h 59m')).toBeInTheDocument();
    expect(screen.queryByText(/23h/)).not.toBeInTheDocument();
  });

  it('a used offer reads as bought, links to the order, and offers no countdown or checkout', () => {
    const onCheckout = vi.fn();
    render(
      <OfferBubble
        {...baseProps}
        status="accepted"
        onCheckout={onCheckout}
        resolution={{
          kind: 'bought',
          title: 'Bought at $45',
          link: { href: '/dashboard/orders?orderId=o1', label: 'View Your Order' },
        }}
      />,
    );
    expect(screen.getByText('Bought at $45')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View Your Order' })).toHaveAttribute(
      'href',
      '/dashboard/orders?orderId=o1',
    );
    expect(screen.queryByText(/Price held/)).not.toBeInTheDocument();
    expect(screen.queryByText('Accepted')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('an expired accepted offer lets the buyer make another', () => {
    const onOfferAgain = vi.fn();
    render(
      <OfferBubble
        {...baseProps}
        status="accepted"
        resolution={{ kind: 'checkout_expired', title: 'Offer Expired', canOfferAgain: true }}
        onOfferAgain={onOfferAgain}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Make Another Offer' }));
    expect(onOfferAgain).toHaveBeenCalled();
  });

  it('a checkout that cannot proceed says why next to the button', () => {
    render(
      <OfferBubble
        {...baseProps}
        status="accepted"
        onCheckout={vi.fn()}
        checkoutProblem="This item is no longer available."
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('This item is no longer available.');
  });

  it('after Accept removes the buttons, focus lands on the new status and it is announced', () => {
    const { rerender } = render(<OfferBubble {...baseProps} onAccept={() => {}} />);
    const accept = screen.getByRole('button', { name: 'Accept' });
    accept.focus();
    // This user acted in the bubble (recorded without running the button's own handler).
    fireEvent.click(accept.parentElement!);
    rerender(<OfferBubble {...baseProps} status="accepted" onAccept={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull();
    act(() => {
      vi.advanceTimersByTime(100);
    });
    // The status is a chip inside the focusable line: focus lands on the line that holds it.
    expect(document.activeElement).toHaveTextContent('Accepted');
    expect(document.activeElement).toBe(screen.getByText('Accepted').parentElement);
    expect(document.getElementById('nessi-live-announcer')).toHaveTextContent('Offer accepted');
  });
});

describe('OfferBubble — one card, four parts', () => {
  it('states the discount and the asking price beside the amount', () => {
    render(<OfferBubble {...baseProps} amount={4500} originalPrice={6000} />);
    expect(screen.getByText('$45.00')).toBeInTheDocument();
    expect(screen.getByText('25% Off')).toBeInTheDocument();
    expect(screen.getByText('Listed at $60')).toBeInTheDocument();
  });

  it('answers with the shared buttons, each one named', () => {
    render(
      <OfferBubble {...baseProps} onAccept={() => {}} onCounter={() => {}} onDecline={() => {}} />,
    );
    expect(screen.getByRole('button', { name: 'Accept' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Counter' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Decline Offer' })).toBeEnabled();
  });

  it('a settled offer shows its status and no clock', () => {
    render(<OfferBubble {...baseProps} status="declined" />);
    expect(screen.getByText('Declined')).toBeInTheDocument();
    expect(screen.queryByText(/Expires in/)).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
