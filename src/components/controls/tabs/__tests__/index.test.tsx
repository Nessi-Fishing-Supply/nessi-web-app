/// <reference types="@testing-library/jest-dom" />
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import Tabs, { type TabItem } from '../index';
import { withPaletteColors } from '@/test-utils/design-tokens';

const here = path.dirname(fileURLToPath(import.meta.url));
// Semantic tokens resolved to the primitives these assertions name.
const scss = withPaletteColors(readFileSync(path.join(here, '../tabs.module.scss'), 'utf8'));
const colorsScss = readFileSync(path.join(here, '../../../../styles/tokens.scss'), 'utf8');

/** Any top-level rule block by class name, stopping at the first column-0 closing brace. */
const ruleBlock = (name: string) =>
  scss.match(new RegExp(`^\\.${name}\\s*{[\\s\\S]*?^}`, 'm'))?.[0] ?? '';

/** A rule's own declarations, with the nested `&…` rules stripped off. */
const head = (name: string) => ruleBlock(name).split(/\n\s*&/)[0];

const token = (name: string) => {
  const match = colorsScss.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,8})\\s*;`));
  if (!match) throw new Error(`No hex declaration for --${name} in tokens.scss`);
  return match[1];
};

const relativeLuminance = (hex: string) => {
  const raw = hex.replace('#', '');
  const full = raw.length === 3 ? [...raw].map((c) => c + c).join('') : raw;
  const [r, g, b] = [0, 2, 4]
    .map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
    .map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (inkToken: string, groundToken: string) => {
  const a = relativeLuminance(token(inkToken));
  const b = relativeLuminance(token(groundToken));
  return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100;
};

/**
 * Every ground a tab row is drawn on. The rail token is the darkest of them, so a color chosen
 * against it clears the rest by construction — which is why it is included rather than assumed.
 */
const GROUNDS = [
  'color-surface-500', // the 2px rail the active underline shares
  'color-surface-400', // --surface-sunken
  'color-surface-300', // --surface-page
  'color-surface-200', // --surface-raised
  'color-surface-100', // --surface-overlay
];

// Tab labels are font-size-600 at font-weight-500 — 14px, normal weight. WCAG large text is
// >=24px, or >=18.66px AND bold, so a tab label is never large text and the bar is 4.5:1, not 3:1.
const TEXT_CONTRAST_MIN = 4.5;

const items: TabItem[] = [
  { label: 'Listings', count: 5 },
  { label: 'Reviews' },
  { label: 'About' },
];

beforeEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('Tabs', () => {
  it('marks the active tab with aria-selected="true"', () => {
    render(<Tabs items={items} activeIndex={1} onChange={vi.fn()} />);
    expect(screen.getByRole('tab', { name: /reviews/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /listings/i })).toHaveAttribute(
      'aria-selected',
      'false',
    );
  });

  it('calls onChange with the correct index when a tab is clicked', () => {
    const onChange = vi.fn();
    render(<Tabs items={items} activeIndex={0} onChange={onChange} />);
    fireEvent.click(screen.getByRole('tab', { name: /about/i }));
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('renders count in parentheses when provided', () => {
    render(<Tabs items={items} activeIndex={0} onChange={vi.fn()} />);
    expect(screen.getByRole('tab', { name: /listings/i })).toHaveTextContent('(5)');
    expect(screen.getByRole('tab', { name: /reviews/i }).textContent).not.toContain('(');
  });

  it('navigates right with ArrowRight key', () => {
    const onChange = vi.fn();
    render(<Tabs items={items} activeIndex={0} onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole('tab', { name: /listings/i }), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it('navigates left with ArrowLeft key and wraps around', () => {
    const onChange = vi.fn();
    render(<Tabs items={items} activeIndex={0} onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole('tab', { name: /listings/i }), { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('names the tablist, defaulting to "Tabs"', () => {
    const { rerender } = render(<Tabs items={items} activeIndex={0} onChange={vi.fn()} />);
    expect(screen.getByRole('tablist')).toHaveAccessibleName('Tabs');

    rerender(<Tabs items={items} activeIndex={0} onChange={vi.fn()} ariaLabel="Message folders" />);
    expect(screen.getByRole('tablist')).toHaveAccessibleName('Message folders');
  });

  it('speaks the count rather than its parentheses, and singularizes it', () => {
    render(<Tabs items={[{ label: 'Offers', count: 1 }]} activeIndex={0} onChange={vi.fn()} />);
    const tab = screen.getByRole('tab', { name: /offers/i });
    expect(tab).toHaveAccessibleName('Offers 1 item');
    expect(tab).toHaveTextContent('(1)');
  });

  it('keeps only the selected tab in the tab order', () => {
    render(<Tabs items={items} activeIndex={1} onChange={vi.fn()} />);
    expect(screen.getByRole('tab', { name: /reviews/i })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tab', { name: /listings/i })).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('tab', { name: /about/i })).toHaveAttribute('tabindex', '-1');
  });

  it('moves DOM focus onto the newly selected tab', () => {
    const onChange = vi.fn();
    render(<Tabs items={items} activeIndex={0} onChange={onChange} />);
    const first = screen.getByRole('tab', { name: /listings/i });
    first.focus();

    fireEvent.keyDown(first, { key: 'ArrowRight' });

    expect(document.activeElement).toBe(screen.getByRole('tab', { name: /reviews/i }));
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it('jumps to the first and last tab with Home and End', () => {
    const onChange = vi.fn();
    render(<Tabs items={items} activeIndex={1} onChange={onChange} />);
    const active = screen.getByRole('tab', { name: /reviews/i });

    fireEvent.keyDown(active, { key: 'End' });
    expect(onChange).toHaveBeenCalledWith(2);
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: /about/i }));

    fireEvent.keyDown(active, { key: 'Home' });
    expect(onChange).toHaveBeenCalledWith(0);
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: /listings/i }));
  });

  it('ignores keys the tabs pattern does not own, leaving Tab to exit the tablist', () => {
    const onChange = vi.fn();
    render(<Tabs items={items} activeIndex={0} onChange={onChange} />);
    const first = screen.getByRole('tab', { name: /listings/i });

    fireEvent.keyDown(first, { key: 'Tab' });
    fireEvent.keyDown(first, { key: 'ArrowDown' });

    expect(onChange).not.toHaveBeenCalled();
  });

  it('does not fire onChange when arrowing within a single tab', () => {
    const onChange = vi.fn();
    render(<Tabs items={[{ label: 'Only' }]} activeIndex={0} onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole('tab', { name: /only/i }), { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('reserves the SemiBold width so selecting a tab cannot reflow the scrolling strip', () => {
    render(<Tabs items={items} activeIndex={0} onChange={vi.fn()} />);
    const tab = screen.getByRole('tab', { name: /listings/i });
    const ghosts = Array.from(tab.querySelectorAll('[data-ghost]'));

    // Label and count both reserve, because the active tab bolds both of them.
    expect(ghosts.map((el) => el.getAttribute('data-ghost'))).toEqual(['Listings', '(5)']);

    // The reserved copy has to mirror the visible text exactly or it reserves the wrong width.
    ghosts.forEach((el) => expect(el.getAttribute('data-ghost')).toBe(el.textContent?.trim()));
  });

  it('does not let the reserved copy leak into the accessible name', () => {
    render(<Tabs items={[{ label: 'Offers', count: 2 }]} activeIndex={0} onChange={vi.fn()} />);
    expect(screen.getByRole('tab', { name: /offers/i })).toHaveAccessibleName('Offers 2 items');
  });

  // --- WCAG 1.4.3, computed from tokens.scss rather than asserted from a comment ---

  describe('label contrast', () => {
    it('clears 4.5:1 at rest on every ground a tab row is drawn on, the rail included', () => {
      expect(head('tab')).toMatch(/color:\s*var\(--color-neutral-700\)/);
      GROUNDS.forEach((ground) =>
        expect(contrast('color-neutral-700', ground)).toBeGreaterThanOrEqual(TEXT_CONTRAST_MIN),
      );
    });

    it('no longer uses surface-800, which failed against the rail and the page alike', () => {
      // 3.14:1 on the rail sand, 3.81 on the page. It passed only against the two lightest
      // surfaces, which is not where most of the app's tab rows sit.
      expect(contrast('color-surface-800', 'color-surface-500')).toBeLessThan(TEXT_CONTRAST_MIN);
      expect(contrast('color-surface-800', 'color-surface-300')).toBeLessThan(TEXT_CONTRAST_MIN);
      expect(scss).not.toMatch(/color:\s*var\(--color-surface-800\)/);
    });

    it('clears 4.5:1 on hover and while active, on every ground', () => {
      // Hover steps the ink to --text-primary (neutral-900) through the one tab mixin (it also
      // lays the warm state layer under it, as the chip tabs on Listings and Sales do); the
      // active tab absorbs it.
      expect(ruleBlock('tab')).toMatch(
        /@include interactive-tab\(\$not: '\.active'(, \$shape: underline)?\)/,
      );
      expect(head('active')).toMatch(/color:\s*var\(--color-primary-500\)/);
      GROUNDS.forEach((ground) => {
        expect(contrast('color-neutral-900', ground)).toBeGreaterThanOrEqual(TEXT_CONTRAST_MIN);
        expect(contrast('color-primary-500', ground)).toBeGreaterThanOrEqual(TEXT_CONTRAST_MIN);
      });
    });

    it('backs the color cue with weight and an underline, so color is never the only signal', () => {
      expect(head('active')).toMatch(/font-weight:\s*var\(--font-weight-600\)/);
      expect(head('active')).toMatch(/border-bottom-color:\s*var\(--color-primary-500\)/);
    });
  });
});

describe('Tabs — linked panels', () => {
  it('gives each tab an id and points it at its panel when idPrefix is set', () => {
    render(
      <Tabs
        items={[{ label: 'Owner' }, { label: 'Manager' }]}
        activeIndex={1}
        onChange={() => {}}
        ariaLabel="Shop roles"
        idPrefix="role"
      />,
    );
    const manager = screen.getByRole('tab', { name: 'Manager' });
    expect(manager).toHaveAttribute('id', 'role-tab-1');
    expect(manager).toHaveAttribute('aria-controls', 'role-panel-1');
  });
});
