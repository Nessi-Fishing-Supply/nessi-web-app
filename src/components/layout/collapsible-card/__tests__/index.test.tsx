/// <reference types="@testing-library/jest-dom" />
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import CollapsibleCard from '../index';
import { withPaletteColors } from '@/test-utils/design-tokens';

// Semantic tokens resolved to the primitives these assertions name.
const scss = withPaletteColors(
  readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), '../collapsible-card.module.scss'),
    'utf8',
  ),
);

beforeEach(() => {
  cleanup();
});

describe('CollapsibleCard', () => {
  it('renders the title inside a real button, collapsed by default', () => {
    render(<CollapsibleCard title="Fishing Identity">body</CollapsibleCard>);
    const header = screen.getByRole('button', { name: 'Fishing Identity' });
    expect(header).toHaveAttribute('type', 'button');
    expect(header).toHaveAttribute('aria-expanded', 'false');
  });

  it('toggles aria-expanded on click', () => {
    render(<CollapsibleCard title="Notifications">body</CollapsibleCard>);
    const header = screen.getByRole('button', { name: 'Notifications' });
    fireEvent.click(header);
    expect(header).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(header);
    expect(header).toHaveAttribute('aria-expanded', 'false');
  });

  it('honors defaultExpanded', () => {
    render(
      <CollapsibleCard title="Seller Settings" defaultExpanded>
        body
      </CollapsibleCard>,
    );
    expect(screen.getByRole('button', { name: 'Seller Settings' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('points aria-controls at the panel and names the panel with the header', () => {
    const { container } = render(<CollapsibleCard title="Linked Accounts">body</CollapsibleCard>);
    const header = screen.getByRole('button', { name: 'Linked Accounts' });
    const panelId = header.getAttribute('aria-controls');
    expect(panelId).toBeTruthy();

    const panel = container.querySelector(`#${CSS.escape(panelId as string)}`);
    expect(panel).not.toBeNull();
    expect(panel).toHaveAttribute('role', 'region');
    expect(panel).toHaveAttribute('aria-labelledby', header.id);
  });

  it('hides the chevron from assistive technology', () => {
    const { container } = render(
      <CollapsibleCard title="Shipping Addresses">body</CollapsibleCard>,
    );
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('gives the header a 44px tap floor', () => {
    const headerBlock = scss.match(/^\.header\s*{[\s\S]*?\n}/m)?.[0] ?? '';
    expect(headerBlock).toMatch(/min-height:\s*var\(--min-touch-target\)/);
  });

  it('takes the collapsed panel out of the tab order rather than only clipping it', () => {
    const innerBlock = scss.match(/^\.contentInner\s*{[\s\S]*?\n}/m)?.[0] ?? '';
    expect(innerBlock).toMatch(/visibility:\s*hidden/);
    expect(scss).toMatch(/\.contentExpanded\s+\.contentInner\s*{[\s\S]*?visibility:\s*visible/);
  });

  it('does not paint the chevron in the accent, which fails 3:1 as a state indicator', () => {
    const chevronBlock = scss.match(/^\.chevron\s*{[\s\S]*?\n}/m)?.[0] ?? '';
    expect(chevronBlock).toMatch(/color:\s*var\(--color-surface-800\)/);
    expect(chevronBlock).not.toMatch(/--color-accent-/);
  });

  it('stops the chevron and the panel animating under prefers-reduced-motion', () => {
    const reduced = scss.match(/@media \(prefers-reduced-motion: reduce\)\s*{[\s\S]*?\n}/)?.[0];
    expect(reduced).toBeDefined();
    expect(reduced).toMatch(/\.chevron/);
    expect(reduced).toMatch(/\.content/);
  });
});
