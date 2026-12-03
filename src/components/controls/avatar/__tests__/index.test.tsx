/// <reference types="@testing-library/jest-dom" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { TOKENS_SCSS } from '@/test-utils/design-tokens';
import Avatar, { GRADIENTS, SIZE_PX } from '../index';

// Repo-relative: vitest's root is the directory holding vitest.config.mts.
const COLORS_SCSS = resolve(process.cwd(), 'src/styles/tokens.scss');

/** `--color-foo: #abc;` -> { 'color-foo': '#abc' }, read from the real token file. */
function readColorTokens(): Record<string, string> {
  const source = readFileSync(COLORS_SCSS, 'utf8');
  const tokens: Record<string, string> = {};
  for (const [, name, hex] of source.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,8})\s*;/g)) {
    tokens[name] = hex;
  }
  return tokens;
}

/** WCAG 2.1 relative luminance of an sRGB hex. */
function luminance(hex: string): number {
  const raw = hex.replace('#', '');
  const full = raw.length === 3 ? [...raw].map((c) => c + c).join('') : raw;
  const [r, g, b] = [0, 2, 4]
    .map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.1 contrast ratio between two sRGB hex colors. */
function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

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

  it.each(['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl'] as const)(
    'sizes the %s circle from its --size-avatar token',
    (size) => {
      render(<Avatar name="Test" size={size} />);
      const avatar = screen.getByLabelText('Test');
      expect(avatar.style.width).toBe(`var(--size-avatar-${size})`);
      expect(avatar.style.height).toBe(`var(--size-avatar-${size})`);
    },
  );

  it('asks next/image for the same pixel size the token draws, so the srcset is not oversized', () => {
    for (const [size, px] of Object.entries(SIZE_PX)) {
      const declared = TOKENS_SCSS.match(new RegExp(`--size-avatar-${size}:\\s*(\\d+)px`))?.[1];
      expect(Number(declared), `--size-avatar-${size}`).toBe(px);
    }
    expect(Object.keys(SIZE_PX)).toEqual(['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl']);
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

/**
 * WCAG 1.4.3 on the initials gradients.
 *
 * Avatar initials render at 9-17px, so they are never large text (>=24px, or >=18.66px bold)
 * and the bar is 4.5:1, never 3:1. A CSS gradient interpolates componentwise in sRGB and
 * sRGB -> linear-light is convex, so no interpolated pixel is lighter than the lighter of the
 * two stops — checking both endpoints checks the whole circle.
 */
describe('Avatar initials contrast (WCAG 1.4.3)', () => {
  const WHITE = '#ffffff';
  const NORMAL_TEXT_MINIMUM = 4.5;
  const tokens = readColorTokens();

  it.each(GRADIENTS)('clears 4.5:1 at both stops of %s', (gradient) => {
    const stops = [...gradient.matchAll(/var\(--([\w-]+)\)/g)].map(([, name]) => name);
    expect(stops).toHaveLength(2);

    for (const stop of stops) {
      const hex = tokens[stop];
      expect(hex, `${stop} is not defined in tokens.scss`).toBeDefined();
      expect(
        contrastRatio(WHITE, hex),
        `white on --${stop} (${hex}) is below ${NORMAL_TEXT_MINIMUM}:1`,
      ).toBeGreaterThanOrEqual(NORMAL_TEXT_MINIMUM);
    }
  });
});
