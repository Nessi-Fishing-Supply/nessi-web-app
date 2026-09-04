/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import Toggle from '../index';

beforeEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('Toggle', () => {
  it('exposes the switch role with aria-checked reflecting the off state', () => {
    render(<Toggle id="t" checked={false} onChange={vi.fn()} ariaLabel="Allow offers" />);
    const toggle = screen.getByRole('switch', { name: 'Allow offers' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
  });

  it('exposes aria-checked true when on', () => {
    render(<Toggle id="t" checked onChange={vi.fn()} ariaLabel="Allow offers" />);
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  });

  it('is a native button, so Enter and Space activate it without extra handlers', () => {
    render(<Toggle id="t" checked={false} onChange={vi.fn()} ariaLabel="Allow offers" />);
    const toggle = screen.getByRole('switch');
    expect(toggle.tagName).toBe('BUTTON');
    expect(toggle).toHaveAttribute('type', 'button');
  });

  it('calls onChange with the inverted value', () => {
    const onChange = vi.fn();
    render(<Toggle id="t" checked={false} onChange={onChange} ariaLabel="Allow offers" />);
    fireEvent.click(screen.getByRole('switch'));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('stays focusable but inert when disabled', () => {
    const onChange = vi.fn();
    render(<Toggle id="t" checked onChange={onChange} disabled ariaLabel="Allow offers" />);
    const toggle = screen.getByRole('switch');
    expect(toggle).toHaveAttribute('aria-disabled', 'true');
    expect(toggle).not.toBeDisabled();
    fireEvent.click(toggle);
    expect(onChange).not.toHaveBeenCalled();
  });
});
