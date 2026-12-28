/// <reference types="@testing-library/jest-dom" />
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import AppLink from '../index';
import { withPaletteColors } from '@/test-utils/design-tokens';

// Semantic tokens resolved to the primitives these assertions name.
const scss = withPaletteColors(
  readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), '../app-link.module.scss'),
    'utf8',
  ),
);

/**
 * jsdom/happy-dom does not resolve custom properties or apply CSS Modules, so a link's COLOR is
 * unobservable from a rendered tree. The variant blocks are asserted against the stylesheet
 * source instead — the same approach Button's tests take.
 */
const variantBlock = (name: string) =>
  scss.match(new RegExp(`&\\.${name}\\s*{[\\s\\S]*?\\n  }`, 'm'))?.[0] ?? '';

beforeEach(() => {
  cleanup();
});

describe('AppLink', () => {
  it('renders an internal link with its href', () => {
    render(<AppLink href="/browse">Browse Gear</AppLink>);
    expect(screen.getByRole('link', { name: 'Browse Gear' })).toHaveAttribute('href', '/browse');
  });

  it('opens an external link safely in a new tab', () => {
    render(<AppLink href="https://example.com">Terms</AppLink>);
    const link = screen.getByRole('link', { name: 'Terms' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('renders an icon as decorative so it does not pollute the accessible name', () => {
    render(
      <AppLink href="/sell" icon={<svg data-testid="glyph" />}>
        Sell an item
      </AppLink>,
    );
    expect(screen.getByRole('link', { name: 'Sell an item' })).toBeInTheDocument();
    expect(screen.getByTestId('glyph').parentElement).toHaveAttribute('aria-hidden', 'true');
  });

  describe('variants', () => {
    it('draws secondary in accent-800, never the 2.33:1 accent-500', () => {
      expect(variantBlock('secondary')).toContain('color: var(--color-accent-800)');
      expect(scss).not.toContain('--color-accent-500');
    });

    it('draws muted in neutral-700 — neutral-500/600 fail 4.5:1 on every sand surface', () => {
      const block = variantBlock('muted');
      expect(block).toContain('color: var(--color-neutral-700)');
      expect(scss).not.toContain('--color-neutral-500');
      expect(scss).not.toContain('--color-neutral-600');
    });

    it('draws destructive in error-700, which clears 4.5:1 on page, raised and overlay', () => {
      expect(variantBlock('destructive')).toContain('color: var(--color-error-700)');
    });

    it('lets inline links inherit body copy color and keep a permanent underline', () => {
      const block = variantBlock('inline');
      expect(block).toContain('color: inherit');
      // The prose underline: always drawn, firming to full ink on hover; never a color change.
      expect(block).toContain('@include link-underline(prose)');
    });
  });
  describe('disabled', () => {
    it('is announced as a disabled link', () => {
      render(
        <AppLink href="/checkout" disabled>
          Continue to checkout
        </AppLink>,
      );
      expect(screen.getByRole('link', { name: 'Continue to checkout' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
    });

    it('cannot navigate — it renders no href, so Enter does nothing', () => {
      render(
        <AppLink href="/checkout" disabled>
          Continue to checkout
        </AppLink>,
      );
      const link = screen.getByRole('link', { name: 'Continue to checkout' });
      expect(link).not.toHaveAttribute('href');
      expect(link.tagName).toBe('SPAN');
    });
    it('is not disabled by default', () => {
      render(<AppLink href="/checkout">Continue to checkout</AppLink>);
      expect(screen.getByRole('link', { name: 'Continue to checkout' })).not.toHaveAttribute(
        'aria-disabled',
      );
    });
  });

  describe('native attribute pass-through', () => {
    it('applies a real inline style, which the old `style` variant prop made impossible', () => {
      render(
        <AppLink href="/browse" style={{ marginTop: '8px' }}>
          Browse Gear
        </AppLink>,
      );
      expect(screen.getByRole('link', { name: 'Browse Gear' })).toHaveStyle({ marginTop: '8px' });
    });
  });

  it('declares an explicit focus-visible ring rather than leaning on the global rule', () => {
    expect(scss).toContain('outline: var(--focus-ring-width) solid var(--app-link-focus-outline)');
    expect(scss).toContain('box-shadow: var(--app-link-focus-ring)');
  });
});
