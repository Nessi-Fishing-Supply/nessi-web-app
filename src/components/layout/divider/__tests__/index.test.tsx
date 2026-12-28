/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import Divider from '../index';

beforeEach(() => {
  cleanup();
});

describe('Divider', () => {
  it('renders a plain rule when no label is given', () => {
    const { container } = render(<Divider />);
    const rules = container.querySelectorAll('hr');
    expect(rules).toHaveLength(1);
    expect(screen.getByRole('separator')).toBe(rules[0]);
  });

  it('exposes exactly one separator for the labeled variant', () => {
    render(<Divider label="Or continue with" />);
    expect(screen.getAllByRole('separator')).toHaveLength(1);
  });

  it('names the labeled separator with its label', () => {
    render(<Divider label="Or continue with" />);
    expect(screen.getByRole('separator')).toHaveAccessibleName('Or continue with');
  });

  it('renders the label text visibly', () => {
    render(<Divider label="Shipping" />);
    expect(screen.getByText('Shipping')).toBeInTheDocument();
  });

  it('hides the flanking rules of the labeled variant from assistive tech', () => {
    const { container } = render(<Divider label="Shipping" />);
    const hidden = container.querySelectorAll('[aria-hidden="true"]');
    expect(hidden).toHaveLength(2);
    expect(container.querySelectorAll('hr')).toHaveLength(0);
  });

  it('renders the vertical variant as decorative, with no separator role', () => {
    const { container } = render(<Divider orientation="vertical" />);
    expect(screen.queryByRole('separator')).not.toBeInTheDocument();
    expect(container.querySelector('[aria-hidden="true"]')).toBeInTheDocument();
  });

  it('ignores a label on the vertical variant', () => {
    render(<Divider orientation="vertical" label="Sold" />);
    expect(screen.queryByText('Sold')).not.toBeInTheDocument();
  });
});
