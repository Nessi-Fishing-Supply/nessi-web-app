/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import ShipModal from '../index';

const { mutate, showToast } = vi.hoisted(() => ({ mutate: vi.fn(), showToast: vi.fn() }));
vi.mock('@/features/orders/hooks/use-ship-order', () => ({
  useShipOrder: () => ({ mutate, isPending: false }),
}));
vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }));
// The sheet itself (portal, focus trap, motion) has its own suite; here it is its role and name.
vi.mock('@/components/layout/bottom-sheet', () => ({
  default: ({ children, title }: { children: React.ReactNode; title: string }) => (
    <div role="dialog" aria-label={title}>
      {children}
    </div>
  ),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function open(onClose = vi.fn()) {
  render(
    <ShipModal
      isOpen
      onClose={onClose}
      orderId="order-1"
      addressLines={['Dana Rivers', '14 Lakeview Dr', 'Duluth, MN 55802']}
      buyerName="Dana"
    />,
  );
  const dialog = screen.getByRole('dialog', { name: 'Mark as Shipped' });
  return {
    dialog,
    carrier: within(dialog).getByRole('combobox', { name: /Carrier/ }),
    tracking: within(dialog).getByRole('textbox', { name: /Tracking Number/ }),
    submit: () => fireEvent.click(within(dialog).getByRole('button', { name: 'Mark as Shipped' })),
  };
}

describe('ShipModal', () => {
  it('repeats the address the parcel is going to', () => {
    const { dialog } = open();
    expect(within(dialog).getByText('14 Lakeview Dr')).toBeInTheDocument();
    expect(within(dialog).getByText('Duluth, MN 55802')).toBeInTheDocument();
  });

  it('asks for the carrier on the carrier field, and ships nothing', () => {
    const { carrier, tracking, submit } = open();
    submit();
    expect(mutate).not.toHaveBeenCalled();
    expect(carrier).toHaveAccessibleDescription('Choose the carrier.');
    expect(carrier).toHaveAttribute('aria-invalid', 'true');
    expect(tracking).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('puts a tracking number that is too short on the tracking field', () => {
    const { carrier, tracking, submit } = open();
    fireEvent.change(carrier, { target: { value: 'UPS' } });
    fireEvent.change(tracking, { target: { value: '12' } });
    submit();
    expect(mutate).not.toHaveBeenCalled();
    expect(tracking).toHaveAttribute('aria-invalid', 'true');
    expect(carrier).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('clears a field’s error as soon as the seller corrects it', () => {
    const { carrier, submit } = open();
    submit();
    expect(carrier).toHaveAttribute('aria-invalid', 'true');
    fireEvent.change(carrier, { target: { value: 'USPS' } });
    expect(carrier).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('sends the trimmed number and the carrier for the sale it was opened on', () => {
    const { carrier, tracking, submit } = open();
    fireEvent.change(carrier, { target: { value: 'UPS' } });
    fireEvent.change(tracking, { target: { value: ' 1Z999AA10123456784 ' } });
    submit();
    expect(mutate).toHaveBeenCalledWith({
      orderId: 'order-1',
      trackingNumber: '1Z999AA10123456784',
      carrier: 'UPS',
    });
  });

  it('closes from Cancel without shipping', () => {
    const onClose = vi.fn();
    const { dialog } = open(onClose);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mutate).not.toHaveBeenCalled();
  });
});
