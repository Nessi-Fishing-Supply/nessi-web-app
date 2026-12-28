/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

import useEditWizardStore from '@/features/listings/stores/edit-wizard-store';
import { WizardStoreProvider } from '@/features/listings/components/create-wizard/wizard-store-context';
import ShippingStep from '../shipping-step';

beforeEach(() => {
  useEditWizardStore.getState().reset();
});
afterEach(() => cleanup());

function renderStep() {
  render(
    <WizardStoreProvider store={useEditWizardStore}>
      <ShippingStep />
    </WizardStoreProvider>,
  );
}

describe('offering local pickup', () => {
  it('is a switch that starts off, with the pickup area hidden', () => {
    renderStep();
    const toggle = screen.getByRole('switch', { name: 'Also Offer Local Pickup' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(toggle).toHaveAccessibleDescription(/buyers nearby can collect it/i);
    expect(screen.queryByRole('group', { name: 'Pickup Area' })).not.toBeInTheDocument();
  });

  it('stores the choice and asks where the buyer collects once it is on', () => {
    renderStep();
    fireEvent.click(screen.getByRole('switch', { name: 'Also Offer Local Pickup' }));

    expect(useEditWizardStore.getState().localPickup).toBe(true);
    expect(screen.getByRole('switch', { name: 'Also Offer Local Pickup' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByRole('group', { name: 'Pickup Area' })).toBeInTheDocument();
  });

  it('turns back off, and the pickup area goes with it', () => {
    useEditWizardStore.setState({ localPickup: true });
    renderStep();
    fireEvent.click(screen.getByRole('switch', { name: 'Also Offer Local Pickup' }));

    expect(useEditWizardStore.getState().localPickup).toBe(false);
    expect(screen.queryByRole('group', { name: 'Pickup Area' })).not.toBeInTheDocument();
  });

  it('says why pickup suits a boat', () => {
    useEditWizardStore.setState({ category: 'watercraft' });
    renderStep();
    expect(
      screen.getByRole('switch', { name: 'Also Offer Local Pickup' }),
    ).toHaveAccessibleDescription(/recommended for watercraft/i);
  });
});

describe('who pays for shipping', () => {
  it('starts with the buyer paying: the switch is off and the price is asked for', () => {
    renderStep();
    expect(screen.getByRole('switch', { name: 'Offer Free Shipping' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
    expect(screen.getByRole('textbox', { name: /^Shipping Price/ })).toBeRequired();
  });

  it('free shipping makes the seller the payer and takes the price field away', () => {
    renderStep();
    fireEvent.click(screen.getByRole('switch', { name: 'Offer Free Shipping' }));

    expect(useEditWizardStore.getState().shippingPaidBy).toBe('seller');
    expect(screen.queryByRole('textbox', { name: /^Shipping Price/ })).not.toBeInTheDocument();
  });

  it('turning it back off hands the cost back to the buyer', () => {
    useEditWizardStore.setState({ shippingPaidBy: 'seller' });
    renderStep();
    fireEvent.click(screen.getByRole('switch', { name: 'Offer Free Shipping' }));

    expect(useEditWizardStore.getState().shippingPaidBy).toBe('buyer');
    expect(screen.getByRole('textbox', { name: /^Shipping Price/ })).toBeInTheDocument();
  });

  it('stores a typed price in cents', () => {
    renderStep();
    fireEvent.change(screen.getByRole('textbox', { name: /^Shipping Price/ }), {
      target: { value: '8.95' },
    });
    expect(useEditWizardStore.getState().shippingPriceCents).toBe(895);
  });
});

describe('package weight', () => {
  it('shows a stored weight as pounds and ounces', () => {
    useEditWizardStore.setState({ weightOz: 20 });
    renderStep();
    expect(screen.getByRole('spinbutton', { name: 'Weight in Pounds' })).toHaveValue(1);
    expect(screen.getByRole('spinbutton', { name: 'Weight in Ounces' })).toHaveValue(4);
  });

  it('stores pounds and ounces as one number of ounces', () => {
    renderStep();
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Weight in Pounds' }), {
      target: { value: '2' },
    });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Weight in Ounces' }), {
      target: { value: '3' },
    });
    expect(useEditWizardStore.getState().weightOz).toBe(35);
  });
});
