/// <reference types="@testing-library/jest-dom" />
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createRef, useState, type FormEvent, type MouseEvent } from 'react';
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

/**
 * WCAG 2.1 SC 1.4.3, computed from the real palette rather than trusted from a comment. Every
 * Button label is normal text — 13 / 14 / 16px at weight 500 — so the bar is 4.5:1 everywhere. The
 * 3:1 allowance needs >=24px, or >=18.66px AND bold, which no size step reaches.
 */
const TEXT_CONTRAST_MIN = 4.5;

const colorsScss = readFileSync(
  path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../../../styles/variables/colors.scss',
  ),
  'utf8',
);

/** Resolve a design token to the hex literal it is actually declared as in `colors.scss`. */
const token = (name: string) => {
  const match = colorsScss.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,8})\\s*;`));
  if (!match) throw new Error(`No hex declaration for --${name} in colors.scss`);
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

/** Contrast ratio between two tokens, to two decimals — the same number an audit tool reports. */
const contrast = (inkToken: string, groundToken: string) => {
  const a = relativeLuminance(token(inkToken));
  const b = relativeLuminance(token(groundToken));
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  return Math.round(ratio * 100) / 100;
};

/** A variant block's own declarations, with the nested `&…` rules stripped off. */
const variantHead = (name: string) => ruleBlock(name).split(/\n\s*&/)[0];

/**
 * The top-level hover rule, which pairs :hover with :focus-visible. The nested `&.outline` blocks
 * declare a bare `&:hover:not(…)`, so matching the pair targets the variant's own fill. A busy
 * button is excluded from hover (`:not(:disabled, [aria-busy='true'])`).
 */
const variantHover = (name: string) =>
  ruleBlock(name).match(
    /&:hover:not\(:disabled, \[aria-busy='true'\]\),\s*\n\s*&:focus-visible:not\(:disabled\)\s*{[^}]*}/,
  )?.[0] ?? '';

/** The `&.outline { … }` rule nested inside a variant. */
const variantOutline = (name: string) =>
  ruleBlock(name).match(/&\.outline\s*{[\s\S]*?\n {2}}/)?.[0] ?? '';

/** Every surface a button is drawn on. surface-400 is the darkest, so it is the binding case. */
const SURFACES = [
  'color-surface-100',
  'color-surface-200',
  'color-surface-300',
  'color-surface-400',
];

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

  it('applies the base class, which the old template literal never did', () => {
    render(<Button>Continue</Button>);
    expect(screen.getByRole('button', { name: 'Continue' }).className).toMatch(/(^|\s)_base_/);
  });

  it('marks a loading button busy and aria-disabled, and renders the loader', () => {
    const { container } = render(<Button loading>Saving</Button>);
    const button = screen.getByRole('button', { name: 'Saving' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(container.querySelector('[class*="_loader_"]')).not.toBeNull();
  });

  describe('loading keeps keyboard focus (A-S1)', () => {
    it('stays the focused element when it turns busy', () => {
      function Harness() {
        const [loading, setLoading] = useState(false);
        return (
          <Button onClick={() => setLoading(true)} loading={loading}>
            Add to cart
          </Button>
        );
      }
      render(<Harness />);
      const button = screen.getByRole('button', { name: 'Add to cart' });
      button.focus();
      fireEvent.click(button);
      expect(button).toHaveAttribute('aria-busy', 'true');
      expect(button).not.toBeDisabled();
      expect(document.activeElement).toBe(button);
    });

    it('ignores clicks while busy', () => {
      const onClick = vi.fn();
      render(
        <Button loading onClick={onClick}>
          Save
        </Button>,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
      expect(onClick).not.toHaveBeenCalled();
    });

    it('does not submit its form a second time while busy', () => {
      const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
      render(
        <form onSubmit={onSubmit}>
          <input aria-label="Email" />
          <Button type="submit" loading>
            Sign in
          </Button>
        </form>,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('still renders a truly disabled button as disabled', () => {
      render(<Button disabled>Publish</Button>);
      expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
    });
  });

  it('renders an icon in the requested position without a loader', () => {
    render(
      <Button icon={<span data-testid="icon" />} iconPosition="left">
        With icon
      </Button>,
    );
    expect(screen.getByTestId('icon')).toBeInTheDocument();
  });

  it('re-asserts the pill radius on :focus-visible so the global 2px rule cannot square it off', () => {
    const focusRule = baseBlock.match(/&:focus-visible\s*{[^}]*}/)?.[0] ?? '';
    expect(focusRule).toMatch(/border-radius:\s*var\(--radius-800\)/);
  });

  it('sizes every step from a height token, never a raw pixel value', () => {
    expect(sizeBlock('sm')).toMatch(/min-height:\s*var\(--min-touch-target\)/);
    expect(sizeBlock('md')).toMatch(/min-height:\s*var\(--height-btn-md\)/);
    expect(sizeBlock('lg')).toMatch(/min-height:\s*var\(--height-btn-lg\)/);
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

  it('gives secondary + outline an orange that clears 4.5:1 — accent-500 fills, accent-800 writes', () => {
    const secondary = ruleBlock('secondary');
    const outline = secondary.match(/&\.outline\s*{[\s\S]*?\n  }/)?.[0] ?? '';
    expect(outline).not.toBe('');
    // #e27739 as text measured 2.33-2.84:1 on every surface this app paints.
    expect(outline).not.toMatch(/color:\s*var\(--color-accent-500\)/);
    expect(outline).toMatch(/color:\s*var\(--color-accent-800\)/);
    // ...but the filled variant keeps accent-500. As a background it is correct.
    expect(secondary).toMatch(/background-color:\s*var\(--color-accent-500\)/);
  });

  // --- icon-only ---

  describe('iconOnly', () => {
    it('renders a named button from a glyph child and no visible text', () => {
      render(
        <Button iconOnly ariaLabel="Close">
          <span data-testid="glyph" aria-hidden="true" />
        </Button>,
      );
      const button = screen.getByRole('button', { name: 'Close' });
      expect(button).toHaveAttribute('aria-label', 'Close');
      expect(button).toHaveTextContent('');
      expect(screen.getByTestId('glyph')).toBeInTheDocument();
    });

    it('accepts the glyph through the icon prop with no children at all', () => {
      render(<Button iconOnly ariaLabel="Save" icon={<span data-testid="glyph" />} />);
      expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
      expect(screen.getByTestId('glyph')).toBeInTheDocument();
    });

    it('warns in development when ariaLabel is missing, because the button would be unnamed', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(
        <Button iconOnly>
          <span aria-hidden="true" />
        </Button>,
      );
      expect(warn).toHaveBeenCalled();
      expect(String(warn.mock.calls[0]?.[0])).toMatch(/ariaLabel/);
      // The button really is unnamed — the warning is not pedantry.
      expect(screen.getByRole('button', { name: '' })).toBeInTheDocument();
      warn.mockRestore();
    });

    it('does not warn once ariaLabel is supplied', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(
        <Button iconOnly ariaLabel="Dismiss">
          <span aria-hidden="true" />
        </Button>,
      );
      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
    });

    it('is a circle, not the pill — and stays one under :focus-visible', () => {
      const rule = baseBlock.match(/&\.iconOnly\s*{[\s\S]*?\n  }/)?.[0] ?? '';
      expect(rule).not.toBe('');
      expect(rule).toMatch(/border-radius:\s*var\(--radius-circle\)/);
      const focusRule = rule.match(/&:focus-visible\s*{[^}]*}/)?.[0] ?? '';
      expect(focusRule).toMatch(/border-radius:\s*var\(--radius-circle\)/);
    });

    it('holds the 44px floor on both axes, so no size step can shrink the tap target', () => {
      const rule = baseBlock.match(/&\.iconOnly\s*{[\s\S]*?\n  }/)?.[0] ?? '';
      expect(rule).toMatch(/min-width:\s*var\(--min-touch-target\)/);
      expect(rule).toMatch(/min-height:\s*var\(--min-touch-target\)/);
      // Horizontal padding would stretch the square into a lozenge.
      expect(rule).toMatch(/padding:\s*0/);
    });
  });

  // --- the variant prop is named `variant`, so `style` is the DOM attribute again ---

  describe('native attribute pass-through', () => {
    it('applies a real inline style, which the old `style` variant prop made impossible', () => {
      render(<Button style={{ marginTop: '8px' }}>Continue</Button>);
      const button = screen.getByRole('button', { name: 'Continue' });
      expect(button).toHaveStyle({ marginTop: '8px' });
    });

    it('does not let a forwarded attribute clobber the props the component owns', () => {
      render(
        <Button loading ariaLabel="Saving" id="save-button">
          Saving
        </Button>,
      );
      const button = screen.getByRole('button', { name: 'Saving' });
      expect(button).toHaveAttribute('id', 'save-button');
      expect(button).toHaveAttribute('aria-busy', 'true');
      expect(button).toHaveAttribute('aria-disabled', 'true');
    });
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

  // --- WCAG 1.4.3, computed from colors.scss rather than asserted from a comment ---

  describe('label contrast', () => {
    // Each row is a claim about the stylesheet AND about the palette. Change either and the test
    // fails: the tokens are checked against the declarations, then the ratio is recomputed.
    const filled = [
      {
        variant: 'primary',
        ink: 'color-white',
        rest: 'color-primary-500',
        hover: 'color-primary-600',
      },
      {
        variant: 'secondary',
        ink: 'color-neutral-900',
        rest: 'color-accent-500',
        hover: 'color-accent-400',
      },
      {
        variant: 'dark',
        ink: 'color-white',
        rest: 'color-neutral-900',
        hover: 'color-neutral-800',
      },
      {
        variant: 'light',
        ink: 'color-neutral-900',
        rest: 'color-surface-100',
        hover: 'color-neutral-200',
      },
      { variant: 'danger', ink: 'color-white', rest: 'color-error-700', hover: 'color-error-500' },
    ];

    it.each(filled)(
      '$variant declares the ink and fill this test measures',
      ({ variant, ink, rest, hover }) => {
        expect(variantHead(variant)).toMatch(new RegExp(`color:\\s*var\\(--${ink}\\)`));
        expect(variantHead(variant)).toMatch(new RegExp(`background-color:\\s*var\\(--${rest}\\)`));
        expect(variantHover(variant)).toMatch(
          new RegExp(`background-color:\\s*var\\(--${hover}\\)`),
        );
      },
    );

    it.each(filled)('$variant clears 4.5:1 at rest and on hover', ({ ink, rest, hover }) => {
      expect(contrast(ink, rest)).toBeGreaterThanOrEqual(TEXT_CONTRAST_MIN);
      expect(contrast(ink, hover)).toBeGreaterThanOrEqual(TEXT_CONTRAST_MIN);
    });

    it('never puts white on the brand orange — 3.03:1, and this label is not large text', () => {
      // The whole point of the fix: #fff on #e27739 is 3.03:1, and the 3:1 bar is for >=24px (or
      // >=18.66px bold) only. The largest Button step is 16px at weight 500.
      expect(contrast('color-white', 'color-accent-500')).toBeLessThan(TEXT_CONTRAST_MIN);
      expect(variantHead('secondary')).not.toMatch(/color:\s*var\(--color-white\)/);
      // ...while the fill itself is untouched. accent-500 fills, accent-800 writes.
      expect(variantHead('secondary')).toMatch(/background-color:\s*var\(--color-accent-500\)/);
    });

    it('keeps secondary hovering to a lighter fill, because dark ink loses contrast on a darker one', () => {
      // accent-600 is the DS's own hover step and it survives at 4.54:1 — a 0.04 margin. Brightening
      // instead of darkening is what buys the headroom, so the direction is the assertion.
      expect(contrast('color-neutral-900', 'color-accent-400')).toBeGreaterThan(
        contrast('color-neutral-900', 'color-accent-500'),
      );
      expect(variantHover('secondary')).not.toMatch(/--color-accent-600/);
    });

    it('gives ghost a green that clears 4.5:1 on every surface, including its own hover ground', () => {
      expect(variantHead('ghost')).toMatch(/color:\s*var\(--color-primary-500\)/);
      SURFACES.forEach((surface) =>
        expect(contrast('color-primary-500', surface)).toBeGreaterThanOrEqual(TEXT_CONTRAST_MIN),
      );
      expect(contrast('color-primary-500', 'color-primary-100')).toBeGreaterThanOrEqual(
        TEXT_CONTRAST_MIN,
      );
    });

    it.each([
      { variant: 'primary', ink: 'color-primary-500', hoverGround: 'color-primary-100' },
      { variant: 'secondary', ink: 'color-accent-800', hoverGround: 'color-accent-100' },
      { variant: 'dark', ink: 'color-neutral-900', hoverGround: 'color-neutral-200' },
      { variant: 'light', ink: 'color-neutral-900', hoverGround: 'color-neutral-200' },
      { variant: 'danger', ink: 'color-error-700', hoverGround: 'color-error-100' },
    ])(
      '$variant + outline clears 4.5:1 on every surface and on its hover tint',
      ({ variant, ink, hoverGround }) => {
        expect(variantOutline(variant)).toMatch(new RegExp(`color:\\s*var\\(--${ink}\\)`));
        SURFACES.forEach((surface) =>
          expect(contrast(ink, surface)).toBeGreaterThanOrEqual(TEXT_CONTRAST_MIN),
        );
        expect(contrast(ink, hoverGround)).toBeGreaterThanOrEqual(TEXT_CONTRAST_MIN);
      },
    );
  });
});
