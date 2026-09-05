/// <reference types="@testing-library/jest-dom" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import ShopHighlight from '../index';

// Repo-relative: vitest's root is the directory holding vitest.config.mts.
const COLORS_SCSS = resolve(process.cwd(), 'src/styles/variables/colors.scss');
const MODULE_SCSS = resolve(
  process.cwd(),
  'src/features/editorial/components/shop-highlight/shop-highlight.module.scss',
);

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

function readColorTokens(): Record<string, string> {
  const source = readFileSync(COLORS_SCSS, 'utf8');
  const tokens: Record<string, string> = {};
  for (const [, name, hex] of source.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,8})\s*;/g)) {
    tokens[name] = hex;
  }
  return tokens;
}

/** Pull one declaration out of a class block in the component's own stylesheet. */
function readDeclaration(selector: string, property: string): string {
  const source = readFileSync(MODULE_SCSS, 'utf8');
  const block = new RegExp(`\\.${selector}\\s*\\{([^}]*)\\}`).exec(source);
  if (!block) throw new Error(`no .${selector} block in shop-highlight.module.scss`);
  // `(?<![\w-])` keeps `color` from matching inside `background-color`.
  const declaration = new RegExp(`(?<![\\w-])${property}:\\s*var\\(--([\\w-]+)\\)`).exec(block[1]);
  if (!declaration) throw new Error(`no ${property} token on .${selector}`);
  return declaration[1];
}

const baseProps = {
  shopName: 'Reel Masters',
  location: 'Portland, OR',
  heroImage: '/hero.webp',
  quote: 'Fishing is life.',
  identityTags: ['Fly Fishing', 'Saltwater'],
  previewItems: [
    { image: '/item1.webp', price: 4999 },
    { image: '/item2.webp', price: 8999 },
    { image: '/item3.webp', price: 1999 },
  ],
  rating: 4.8,
  salesCount: 312,
  shopUrl: '/shops/reel-masters',
};

beforeEach(() => {
  cleanup();
});

describe('ShopHighlight', () => {
  it('renders the shop name', () => {
    render(<ShopHighlight {...baseProps} />);
    expect(screen.getByText('Reel Masters')).toBeInTheDocument();
  });

  it('renders a "Visit Shop" link that points to shopUrl', () => {
    render(<ShopHighlight {...baseProps} />);
    const cta = screen.getByRole('link', { name: /visit shop/i });
    expect(cta).toHaveAttribute('href', '/shops/reel-masters');
  });

  it('renders the sales count and rating', () => {
    render(<ShopHighlight {...baseProps} />);
    expect(screen.getByText('312 sales')).toBeInTheDocument();
    expect(screen.getByText('4.8')).toBeInTheDocument();
  });
});

/**
 * WCAG 1.4.3 on the shop avatar initial.
 *
 * The initial is 14px/700. Large text starts at 18.66px bold (or 24px at any weight), so this
 * is normal text and the bar is 4.5:1 — treating 14px bold as large is exactly how a 4.03:1
 * fill shipped here.
 */
describe('ShopHighlight avatar fallback contrast (WCAG 1.4.3)', () => {
  const NORMAL_TEXT_MINIMUM = 4.5;

  it('clears 4.5:1 for its ink on its fill', () => {
    const tokens = readColorTokens();
    const ink = tokens[readDeclaration('avatarFallback', 'color')];
    const fill = tokens[readDeclaration('avatarFallback', 'background-color')];

    expect(ink).toBeDefined();
    expect(fill).toBeDefined();
    expect(
      contrastRatio(ink, fill),
      `${ink} on ${fill} is below ${NORMAL_TEXT_MINIMUM}:1`,
    ).toBeGreaterThanOrEqual(NORMAL_TEXT_MINIMUM);
  });
});
