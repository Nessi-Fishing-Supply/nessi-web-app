/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import AddressStep from '../index';
import type { Address } from '@/features/addresses/types/address';

const address = (id: string, line1: string): Address =>
  ({
    id,
    line1,
    line2: null,
    city: 'Springfield',
    state: 'MO',
    zip: '65801',
    label: null,
    is_default: false,
    recipient_name: 'Dana Ruiz',
  }) as unknown as Address;

describe('AddressStep — focus after adding an address (A-M15c)', () => {
  it('focuses the new address radio once it renders, then reports it', () => {
    const onFocused = vi.fn();
    const props = {
      isLoading: false,
      selectedId: 'a2',
      onSelect: vi.fn(),
      onAdd: vi.fn(),
      recipientName: 'Dana Ruiz',
      focusId: 'a2',
      onFocused,
    };
    const { rerender } = render(
      <AddressStep {...props} addresses={[address('a1', '1 Main St')]} />,
    );
    // The list has not refetched yet: nothing to focus, nothing reported.
    expect(onFocused).not.toHaveBeenCalled();

    rerender(
      <AddressStep
        {...props}
        addresses={[address('a1', '1 Main St'), address('a2', '2 Lake Rd')]}
      />,
    );
    const radios = screen.getAllByRole('radio');
    expect(radios[1]).toHaveFocus();
    expect(radios[1]).toBeChecked();
    expect(onFocused).toHaveBeenCalledTimes(1);
  });
});
