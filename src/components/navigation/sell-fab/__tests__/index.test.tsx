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
    expect(button.className).toContain('fab');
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
    const button = screen.getByRole('button', { name: 'Sell' });
    expect(button.className).toContain('pill');
    expect(button.className).not.toContain('fab');
  });

  it('appends a custom className', () => {
    render(<SellFab onClick={vi.fn()} className="extra" />);
    expect(screen.getByRole('button', { name: /sell your gear/i })).toHaveClass('extra');
  });
});
