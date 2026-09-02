/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import Avatar from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Avatar', () => {
  it('renders initials for a name with no imageUrl', () => {
    render(<Avatar name="Alex Holloway" />);
    const avatar = screen.getByLabelText('Alex Holloway');
    expect(avatar).toBeInTheDocument();
    expect(avatar.textContent).toContain('AH');
  });

  it('renders single-word name as first two characters', () => {
    render(<Avatar name="Alex" />);
    expect(screen.getByLabelText('Alex').textContent).toContain('AL');
  });

  it('renders an img element when imageUrl is provided', () => {
    render(<Avatar name="Alex Holloway" imageUrl="https://example.com/avatar.webp" />);
    const img = screen.getByAltText('Alex Holloway');
    expect(img).toBeInTheDocument();
    expect(img.tagName).toBe('IMG');
  });

  it('applies shop ring class when isShop is true', () => {
    render(<Avatar name="My Shop" isShop />);
    const avatar = screen.getByLabelText('My Shop');
    expect(avatar.className).toMatch(/shop/);
  });

  it('does not apply shop ring class when isShop is false', () => {
    render(<Avatar name="Regular User" />);
    const avatar = screen.getByLabelText('Regular User');
    expect(avatar.className).not.toMatch(/shop/);
  });

  it('sets width and height inline style according to size prop', () => {
    const { rerender } = render(<Avatar name="Test" size="xs" />);
    expect(screen.getByLabelText('Test')).toHaveStyle({ width: '24px', height: '24px' });

    rerender(<Avatar name="Test" size="lg" />);
    expect(screen.getByLabelText('Test')).toHaveStyle({ width: '48px', height: '48px' });
  });

  it('renders a decorative presence dot when hasDot is set', () => {
    const { container } = render(<Avatar name="Alex" hasDot />);
    const dot = container.querySelector('[class*="dot"]');
    expect(dot).toBeInTheDocument();
    expect(dot).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders no dot by default', () => {
    const { container } = render(<Avatar name="Alex" />);
    expect(container.querySelector('[class*="dot"]')).toBeNull();
  });

  it('folds dotLabel into the accessible name while hasDot', () => {
    render(<Avatar name="Alex" hasDot dotLabel="new notifications" />);
    expect(screen.getByRole('img', { name: 'Alex, new notifications' })).toBeInTheDocument();
  });

  it('ignores dotLabel without hasDot', () => {
    render(<Avatar name="Alex" dotLabel="new notifications" />);
    expect(screen.getByRole('img', { name: 'Alex' })).toBeInTheDocument();
  });

  it('is hidden from assistive tech when decorative', () => {
    const { container } = render(
      <Avatar name="Alex" decorative hasDot dotLabel="x" imageUrl="https://example.com/a.webp" />,
    );
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    const root = container.firstElementChild!;
    expect(root).toHaveAttribute('aria-hidden', 'true');
    expect(root).not.toHaveAttribute('aria-label');
    expect(root).not.toHaveAttribute('role');
    expect(container.querySelector('img')).toHaveAttribute('alt', '');
  });
});
