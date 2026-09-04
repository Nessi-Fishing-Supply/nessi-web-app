/// <reference types="@testing-library/jest-dom" />
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createRef, type MouseEvent } from 'react';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import Button from '../index';

const scss = readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), '../button.module.scss'),
  'utf8',
);

/** The `.base { ... }` block, stopping before the first top-level rule that follows it. */
const baseBlock = scss.match(/^\.base\s*{[\s\S]*?^}/m)?.[0] ?? '';

/** Any top-level rule block by class name, stopping at the first column-0 closing brace. */
const ruleBlock = (name: string) =>
  scss.match(new RegExp(`^\\.${name}\\s*{[\\s\\S]*?^}`, 'm'))?.[0] ?? '';

const sizeBlock = ruleBlock;

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Button', () => {
  it('forwards ref to the native button element', () => {
    const ref = createRef<HTMLButtonElement>();
    render(<Button ref={ref}>Continue</Button>);
    const button = screen.getByRole('button', { name: 'Continue' });
    expect(ref.current).toBe(button);
    ref.current?.focus();
    expect(document.activeElement).toBe(button);
  });

  it('passes the click event to onClick', () => {
    const targets: (EventTarget | null)[] = [];
    const onClick = vi.fn((event: MouseEvent<HTMLButtonElement>) => {
      targets.push(event.currentTarget);
    });
    render(<Button onClick={onClick}>Continue</Button>);
    const button = screen.getByRole('button', { name: 'Continue' });
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(targets).toEqual([button]);
  });

  it('still accepts a zero-argument onClick', () => {
    const onClick = vi.fn(() => {});
    render(<Button onClick={onClick}>Continue</Button>);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('applies the base class, which the old template literal never did', () => {
    render(<Button>Continue</Button>);
    expect(screen.getByRole('button', { name: 'Continue' }).className).toMatch(/(^|\s)_base_/);
  });

  it('emits a class attribute with no leading, trailing or doubled whitespace', () => {
    render(<Button>Continue</Button>);
    const className = screen.getByRole('button', { name: 'Continue' }).getAttribute('class') ?? '';
    expect(className).toBe(className.trim());
    expect(className).not.toMatch(/\s{2,}|\n/);
  });

  it('defaults to the primary variant at the md size', () => {
    render(<Button>Continue</Button>);
    const className = screen.getByRole('button', { name: 'Continue' }).className;
    expect(className).toMatch(/_primary_/);
    expect(className).toMatch(/_md_/);
  });

  it('renders the requested size class and only that one', () => {
    render(<Button size="sm">Small</Button>);
    render(<Button size="lg">Large</Button>);
    const small = screen.getByRole('button', { name: 'Small' }).className;
    const large = screen.getByRole('button', { name: 'Large' }).className;
    expect(small).toMatch(/_sm_/);
    expect(small).not.toMatch(/_md_|_lg_/);
    expect(large).toMatch(/_lg_/);
    expect(large).not.toMatch(/_md_|_sm_/);
  });

  it('supports ghost as a first-class variant', () => {
    render(<Button style="ghost">Ghost</Button>);
    expect(screen.getByRole('button', { name: 'Ghost' }).className).toMatch(/_ghost_/);
  });

  it('keeps outline composable with a variant, as the 16 existing call sites expect', () => {
    render(
      <Button style="secondary" outline>
        Outlined
      </Button>,
    );
    const className = screen.getByRole('button', { name: 'Outlined' }).className;
    expect(className).toMatch(/_secondary_/);
    expect(className).toMatch(/_outline_/);
  });

  it('still accepts the legacy round, fullWidth and marginBottom modifiers', () => {
    render(
      <Button round fullWidth marginBottom>
        Modified
      </Button>,
    );
    const className = screen.getByRole('button', { name: 'Modified' }).className;
    expect(className).toMatch(/_round_/);
    expect(className).toMatch(/_fullWidth_/);
    expect(className).toMatch(/_marginBottom_/);
  });

  it('marks a loading button busy and disabled, and renders the loader', () => {
    const { container } = render(<Button loading>Saving</Button>);
    const button = screen.getByRole('button', { name: 'Saving' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeDisabled();
    expect(container.querySelector('[class*="_loader_"]')).not.toBeNull();
  });

  it('renders an icon in the requested position without a loader', () => {
    render(
      <Button icon={<span data-testid="icon" />} iconPosition="left">
        With icon
      </Button>,
    );
    expect(screen.getByTestId('icon')).toBeInTheDocument();
  });

  it('is a pill by default — the DS shape, not an opt-in behind round', () => {
    expect(baseBlock).toMatch(/border-radius:\s*var\(--radius-800\)/);
  });

  it('re-asserts the pill radius on :focus-visible so the global 2px rule cannot square it off', () => {
    const focusRule = baseBlock.match(/&:focus-visible\s*{[^}]*}/)?.[0] ?? '';
    expect(focusRule).toMatch(/border-radius:\s*var\(--radius-800\)/);
  });

  it('drops the heavy 2px border from filled variants', () => {
    expect(baseBlock).toMatch(/border:\s*none/);
    expect(scss).not.toMatch(/border-width:\s*2px/);
  });

  it('sizes every step from a height token, never a raw pixel value', () => {
    expect(sizeBlock('sm')).toMatch(/min-height:\s*var\(--min-touch-target\)/);
    expect(sizeBlock('md')).toMatch(/min-height:\s*var\(--height-btn-md\)/);
    expect(sizeBlock('lg')).toMatch(/min-height:\s*var\(--height-btn-lg\)/);
  });

  it('keeps sm at a full tap target until the md breakpoint', () => {
    const sm = sizeBlock('sm');
    // The 36px step is reachable only inside the breakpoint, never at base width.
    expect(sm.indexOf('--height-btn-sm')).toBeGreaterThan(sm.indexOf('@include breakpoint(md)'));
    expect(sm.indexOf('@include breakpoint(md)')).toBeGreaterThan(-1);
  });

  it('dims a disabled button but never the loading spinner', () => {
    expect(baseBlock).toMatch(/&:disabled:not\(\[aria-busy='true'\]\)\s*{\s*opacity:\s*0\.38/);
  });

  // --- regressions caught in review ---

  it('keeps pointer events on a busy button so cursor: wait can actually paint', () => {
    // `pointer-events: none` must sit with the opacity in the :not([aria-busy]) rule. Hoisting it
    // back onto the bare &:disabled would silently kill the `cursor: wait` declaration below it,
    // because a loading button is always also disabled.
    const bare = baseBlock.match(/&:disabled\s*{[^}]*}/)?.[0] ?? '';
    expect(bare).not.toMatch(/pointer-events/);
    expect(baseBlock).toMatch(
      /&:disabled:not\(\[aria-busy='true'\]\)\s*{[^}]*pointer-events:\s*none/,
    );
    expect(baseBlock).toMatch(/&\[aria-busy='true'\]\s*{\s*cursor:\s*wait/);
  });

  it('shrinks sm below the tap target only for a fine pointer, never on a 768px tablet', () => {
    const sm = ruleBlock('sm');
    // The md breakpoint alone would catch an iPad in portrait, which is a touch device.
    expect(sm).toMatch(
      /@include breakpoint\(md\)\s*{\s*@media \(hover: hover\) and \(pointer: fine\)/,
    );
    expect(sm.indexOf('--height-btn-sm')).toBeGreaterThan(sm.indexOf('pointer: fine'));
  });

  it('gives light + outline a legible color — it is live on the offer-ui Decline button', () => {
    const light = ruleBlock('light');
    const outline = light.match(/&\.outline\s*{[\s\S]*?\n  }/)?.[0] ?? '';
    expect(outline).not.toBe('');
    // --color-surface-100 as the text color measured 1.07:1 on offer-ui's white card.
    expect(outline).not.toMatch(/color:\s*var\(--color-surface-100\)/);
    expect(outline).toMatch(/color:\s*var\(--color-neutral-900\)/);
    expect(outline).toMatch(/border-color:\s*var\(--color-neutral-600\)/);
  });
});
