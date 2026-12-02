/// <reference types="@testing-library/jest-dom" />
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import ExpandableSection from '../index';

const scss = readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), '../expandable-section.module.scss'),
  'utf8',
);

// Declarations only. The file's own comments quote the values they replaced, and a substring
// assertion would otherwise match the explanation instead of the CSS.
const declarations = scss.replace(/^[ \t]*\/\/.*$/gm, '');

// happy-dom does no layout, so overflow is stubbed: the copy measures 200px inside a 100px clamp.
// Individual tests restore a flat measurement to cover copy that fits.
function stubMeasure(scrollHeight: number, clientHeight: number) {
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(scrollHeight);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(clientHeight);
}

beforeEach(() => {
  cleanup();
  stubMeasure(200, 100);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ExpandableSection', () => {
  it('renders its children and a Read more toggle while collapsed', () => {
    render(
      <ExpandableSection>
        <p>A long description of a fishing rod.</p>
      </ExpandableSection>,
    );
    expect(screen.getByText('A long description of a fishing rod.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /read more/i })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('offers no toggle when the copy fits inside the clamp', () => {
    vi.restoreAllMocks();
    stubMeasure(60, 60);
    render(<ExpandableSection>Two short lines.</ExpandableSection>);
    expect(screen.queryByRole('button', { name: /read more/i })).not.toBeInTheDocument();
  });

  it('swaps the label and aria-expanded on toggle', () => {
    render(<ExpandableSection>copy</ExpandableSection>);
    fireEvent.click(screen.getByRole('button', { name: /read more/i }));

    const toggle = screen.getByRole('button', { name: /show less/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: /read more/i })).toBeInTheDocument();
  });

  it('points aria-controls at the clamped block', () => {
    const { container } = render(<ExpandableSection>copy</ExpandableSection>);
    const toggle = screen.getByRole('button', { name: /read more/i });
    const id = toggle.getAttribute('aria-controls');
    expect(id).toBeTruthy();
    expect(container.querySelector(`#${CSS.escape(id as string)}`)).not.toBeNull();
  });

  it('sets the line clamp while collapsed and drops it once expanded', () => {
    const { container } = render(<ExpandableSection maxCollapsedLines={3}>copy</ExpandableSection>);
    const block = container.querySelector('[id]') as HTMLElement;
    expect(block.style.getPropertyValue('--max-collapsed-lines')).toBe('3');

    fireEvent.click(screen.getByRole('button', { name: /read more/i }));
    expect(block.style.getPropertyValue('--max-collapsed-lines')).toBe('');
  });

  it('accepts custom labels', () => {
    render(
      <ExpandableSection moreLabel="See full description" lessLabel="Collapse description">
        copy
      </ExpandableSection>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'See full description' }));
    expect(screen.getByRole('button', { name: 'Collapse description' })).toBeInTheDocument();
  });

  it('honors defaultExpanded', () => {
    render(<ExpandableSection defaultExpanded>copy</ExpandableSection>);
    expect(screen.getByRole('button', { name: /show less/i })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('holds the 44px tap floor at every width', () => {
    const toggleBlock = scss.match(/^\.toggle\s*{[\s\S]*?\n}/m)?.[0] ?? '';
    expect(toggleBlock).toMatch(/min-height:\s*var\(--min-touch-target\)/);
    expect(declarations).not.toMatch(/min-height:\s*unset/);
  });

  it('stops the chevron animating under prefers-reduced-motion', () => {
    const reduced = scss.match(/@media \(prefers-reduced-motion: reduce\)\s*{[\s\S]*?\n}/)?.[0];
    expect(reduced).toBeDefined();
    expect(reduced).toMatch(/\.chevron/);
  });
});
