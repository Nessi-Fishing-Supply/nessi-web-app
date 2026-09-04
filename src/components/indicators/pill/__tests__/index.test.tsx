/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import Pill, { type PillColor } from '../index';

beforeEach(() => {
  cleanup();
});

describe('Pill', () => {
  it('renders its children', () => {
    render(<Pill>Active</Pill>);
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('renders an inline span, not a block element wrapping a paragraph', () => {
    const { container } = render(<Pill>Bass</Pill>);
    const root = container.firstElementChild as HTMLElement;
    expect(root.tagName).toBe('SPAN');
    expect(root.querySelector('p')).toBeNull();
  });

  it('falls back to the default variant when no color is given', () => {
    const { container } = render(<Pill>System</Pill>);
    expect((container.firstElementChild as HTMLElement).className).toMatch(/default/);
  });

  const colors: PillColor[] = [
    'new',
    'verygood',
    'good',
    'fair',
    'shop',
    'tag',
    'active',
    'primary',
    'secondary',
    'error',
    'success',
    'warning',
    'default',
  ];

  it.each(colors)('applies the %s variant class', (color) => {
    const { container } = render(<Pill color={color}>Label</Pill>);
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toMatch(new RegExp(color));
    expect(root.className).toMatch(/pill/);
  });

  it('forwards className to the root element', () => {
    const { container } = render(<Pill className="extra">Cover</Pill>);
    expect((container.firstElementChild as HTMLElement).className).toContain('extra');
  });

  it('does not leak an "undefined" class when className is omitted', () => {
    const { container } = render(<Pill color="shop">Shop</Pill>);
    expect((container.firstElementChild as HTMLElement).className).not.toMatch(/undefined/);
  });
});
