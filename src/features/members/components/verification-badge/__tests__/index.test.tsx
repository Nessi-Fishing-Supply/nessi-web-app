/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { HiShieldCheck } from 'react-icons/hi';
import VerificationBadge from '../index';

beforeEach(() => {
  cleanup();
});

describe('VerificationBadge', () => {
  it('renders the label text', () => {
    render(<VerificationBadge type="seller" label="Trusted Seller" variant="success" />);
    expect(screen.getByText('Trusted Seller')).toBeInTheDocument();
  });

  it('hides the decorative icon from screen readers while keeping the label', () => {
    render(
      <VerificationBadge
        type="maker"
        label="Verified Maker"
        variant="orange"
        icon={<HiShieldCheck data-testid="badge-icon" />}
      />,
    );
    const icon = screen.getByTestId('badge-icon');
    expect(icon.closest('[aria-hidden="true"]')).toBeInTheDocument();
    // The meaning must survive in text, not in the glyph.
    expect(screen.getByText('Verified Maker')).toBeInTheDocument();
  });
});
