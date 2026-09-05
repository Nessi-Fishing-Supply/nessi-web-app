/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import LocationChip from '../index';

beforeEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('LocationChip', () => {
  it('leads the pickup variant with the design system lead-in', () => {
    render(<LocationChip location="Nashville, TN" variant="pickup" />);
    expect(screen.getByText('Local pickup — Nashville, TN')).toBeInTheDocument();
  });

  it('adds no lead-in to the inline variant', () => {
    render(<LocationChip location="Ships from Tennessee" />);
    expect(screen.getByText('Ships from Tennessee')).toBeInTheDocument();
    expect(screen.queryByText(/Local pickup/)).not.toBeInTheDocument();
  });

  it('lets a caller supply its own prefix', () => {
    render(<LocationChip location="Tennessee" prefix="Ships from " />);
    expect(screen.getByText('Ships from Tennessee')).toBeInTheDocument();
  });

  it('lets an explicit empty prefix suppress the pickup lead-in', () => {
    render(<LocationChip location="Nashville, TN" variant="pickup" prefix="" />);
    expect(screen.getByText('Nashville, TN')).toBeInTheDocument();
    expect(screen.queryByText(/Local pickup/)).not.toBeInTheDocument();
  });

  it('hides the decorative map pin from assistive technology', () => {
    const { container } = render(<LocationChip location="Bozeman, MT" />);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
