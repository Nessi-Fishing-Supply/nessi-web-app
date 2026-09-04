/// <reference types="@testing-library/jest-dom" />
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import CollapsibleCard from '../index';

const scss = readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), '../collapsible-card.module.scss'),
  'utf8',
);

// Declarations only. The file's own comments quote the values they replaced, so a whole-file
// substring assertion would otherwise match the explanation instead of the CSS.
const declarations = scss.replace(/^[ \t]*\/\/.*$/gm, '');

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

  it('renders its children', () => {
    render(
      <CollapsibleCard title="What box should I use?">
        <p>Use at least 2 inches of padding.</p>
      </CollapsibleCard>,
    );
    expect(screen.getByText('Use at least 2 inches of padding.')).toBeInTheDocument();
  });

  it('defaults to the boxed card treatment and takes the flat variant on request', () => {
    const { container, rerender } = render(<CollapsibleCard title="A">body</CollapsibleCard>);
    expect((container.firstChild as HTMLElement).className).toContain('card');

    rerender(
      <CollapsibleCard title="A" variant="flat">
        body
      </CollapsibleCard>,
    );
    expect((container.firstChild as HTMLElement).className).toContain('flat');
  });

  it('merges an extra className onto the root', () => {
    const { container } = render(
      <CollapsibleCard title="A" className="extra">
        body
      </CollapsibleCard>,
    );
    expect(container.firstChild).toHaveClass('extra');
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

  it('fills the card with a surface one step above the page rather than the page value itself', () => {
    const cardBlock = scss.match(/^\.card\s*{[\s\S]*?\n}/m)?.[0] ?? '';
    expect(cardBlock).toMatch(/background:\s*var\(--surface-raised\)/);
    expect(cardBlock).not.toMatch(/background:\s*var\(--surface-overlay\)/);
  });

  it('closes the flat row with the design system hairline', () => {
    const flatBlock = scss.match(/^\.flat\s*{[\s\S]*?\n}/m)?.[0] ?? '';
    expect(flatBlock).toMatch(/border-bottom:\s*1px solid var\(--color-surface-500\)/);
  });

  it('does not rest the hover cue on a fill wash alone — both variants move the title', () => {
    const headerBlock = scss.match(/^\.header\s*{[\s\S]*?\n\n\.card/m)?.[0] ?? scss;
    expect(headerBlock).toMatch(/&:hover \.title\s*{\s*color:\s*var\(--color-primary-500\)/);
    expect(headerBlock).toMatch(/&:hover \.chevron\s*{\s*color:\s*var\(--color-surface-900\)/);
  });

  it('uses only defined tokens — no hardcoded shadow or duration literals', () => {
    expect(declarations).not.toMatch(/box-shadow:\s*0 /);
    expect(declarations).not.toMatch(/transition:[^;]*\d+(\.\d+)?s\s+ease/);
  });
});
