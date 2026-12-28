/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import ToggleField from '../toggle-field';

afterEach(cleanup);

describe('ToggleField', () => {
  it('names the switch from its visible label and describes it with the help', () => {
    render(
      <ToggleField
        id="pickup"
        label="Also Offer Local Pickup"
        helperText="Buyers nearby can collect it instead."
        checked={false}
        onChange={vi.fn()}
      />,
    );
    const toggle = screen.getByRole('switch', { name: 'Also Offer Local Pickup' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(toggle).toHaveAccessibleDescription('Buyers nearby can collect it instead.');
  });

  it('ties the visible text to the switch as its label, so the text is part of the target', () => {
    render(<ToggleField id="pickup" label="Also Offer Local Pickup" checked onChange={vi.fn()} />);
    const toggle = screen.getByRole('switch');
    const label = screen.getByText('Also Offer Local Pickup').closest('label');
    expect(label).toHaveAttribute('for', toggle.id);
    expect(toggle).not.toHaveAttribute('aria-describedby');
  });

  it('reports the new state when the switch is flipped', () => {
    const onChange = vi.fn();
    render(<ToggleField id="pickup" label="Also Offer Local Pickup" checked onChange={onChange} />);
    fireEvent.click(screen.getByRole('switch'));
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it('does nothing while disabled', () => {
    const onChange = vi.fn();
    render(
      <ToggleField
        id="pickup"
        label="Also Offer Local Pickup"
        checked={false}
        onChange={onChange}
        disabled
      />,
    );
    const toggle = screen.getByRole('switch');
    expect(toggle).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(toggle);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('lets a caller give a fuller name than the visible label', () => {
    render(
      <ToggleField
        id="orders"
        label="Orders"
        helperText="When an order is shipped."
        checked
        onChange={vi.fn()}
        ariaLabel="Orders emails"
      />,
    );
    const toggle = screen.getByRole('switch', { name: 'Orders emails' });
    expect(toggle).not.toHaveAttribute('aria-labelledby');
    expect(toggle).toHaveAccessibleDescription('When an order is shipped.');
  });
});
