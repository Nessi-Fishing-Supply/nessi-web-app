/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import SellFab from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('SellFab', () => {
  it('renders the FAB as a named icon-only button', () => {
    render(<SellFab onClick={vi.fn()} />);
    const button = screen.getByRole('button', { name: /sell your gear/i });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).not.toHaveAttribute('aria-busy');
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('calls onClick with the click event', () => {
    const onClick = vi.fn();
    render(<SellFab onClick={onClick} />);
    fireEvent.click(screen.getByRole('button', { name: /sell your gear/i }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick.mock.calls[0][0]).toHaveProperty('type', 'click');
  });

  it('exposes aria-busy while the sell decision is loading', () => {
    render(<SellFab onClick={vi.fn()} busy />);
    expect(screen.getByRole('button', { name: /sell your gear/i })).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });

  it('renders the pill variant with a visible "Sell" label', () => {
    render(<SellFab onClick={vi.fn()} variant="pill" />);
    // The two variants earn their accessible name differently: the pill from visible text,
    // the FAB from an aria-label over a bare icon.
    const button = screen.getByRole('button', { name: 'Sell' });
    expect(button).toHaveTextContent('Sell');
    expect(button).not.toHaveAttribute('aria-label');
  });
});
