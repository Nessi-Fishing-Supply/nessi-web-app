/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import AddressCard from '../index';
import type { Address } from '@/features/addresses/types/address';

const address = {
  id: 'a1',
  user_id: 'u1',
  label: 'Cabin',
  recipient_name: 'Dana Rivers',
  phone: null,
  line1: '12 Lake St',
  line2: null,
  city: 'Duluth',
  state: 'MN',
  zip: '55812',
  is_default: false,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
} as unknown as Address;

const noop = () => {};

async function flushFrame() {
  await act(async () => {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await new Promise<void>((resolve) => setTimeout(resolve, 60));
  });
}

beforeEach(() => {
  cleanup();
  document.getElementById('nessi-live-announcer')?.remove();
});

describe('AddressCard focus', () => {
  it('Delete swaps for the confirmation with focus on "Keep it", and Keep it hands focus back', async () => {
    render(<AddressCard address={address} onEdit={noop} onDelete={noop} onSetDefault={noop} />);
    const del = screen.getByRole('button', { name: /^Delete/ });
    del.focus();
    fireEvent.click(del);
    await flushFrame();
    expect(screen.getByRole('button', { name: 'Keep it' })).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Keep it' }));
    await flushFrame();
    expect(screen.getByRole('button', { name: /^Delete/ })).toHaveFocus();
  });

  it('once it becomes the default, focus lands on its title and the change is announced', async () => {
    const { rerender } = render(
      <AddressCard address={address} onEdit={noop} onDelete={noop} onSetDefault={noop} />,
    );
    const makeDefault = screen.getByRole('button', { name: /your default address/ });
    makeDefault.focus();
    // This user acted in the card (recorded without running the button's own handler).
    fireEvent.click(makeDefault.parentElement!);
    rerender(
      <AddressCard
        address={{ ...address, is_default: true }}
        onEdit={noop}
        onDelete={noop}
        onSetDefault={noop}
      />,
    );
    await flushFrame();
    expect(screen.getByRole('heading', { level: 3 })).toHaveFocus();
    expect(document.getElementById('nessi-live-announcer')).toHaveTextContent(
      /now your default address/,
    );
  });
});
