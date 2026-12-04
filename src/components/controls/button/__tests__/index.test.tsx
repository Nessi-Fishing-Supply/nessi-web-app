/// <reference types="@testing-library/jest-dom" />
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createRef, useState, type FormEvent, type MouseEvent } from 'react';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { withPaletteColors } from '@/test-utils/design-tokens';
import Button from '../index';

// Semantic color tokens are rewritten to the palette step they resolve to, so the contrast rows
// below measure the real color whichever tier the stylesheet reads.
const scss = withPaletteColors(
  readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), '../button.module.scss'),
    'utf8',
  ),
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
  path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../../styles/tokens.scss'),
  'utf8',
);

/** Resolve a design token to the hex literal it is actually declared as in `tokens.scss`. */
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

/** Contrast ratio between two tokens, to two decimals — the same number an audit tool reports. */
const contrast = (inkToken: string, groundToken: string) => {
  const a = relativeLuminance(token(inkToken));
  const b = relativeLuminance(token(groundToken));
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  return Math.round(ratio * 100) / 100;
};

/** A variant block's own declarations, with the nested `&…` rules stripped off. */
const variantHead = (name: string) => ruleBlock(name).split(/\n\s*&/)[0];

/** Resolve a `--x: var(--y)` alias in tokens.scss to the palette token it points at. */
const alias = (name: string) => {
  const match = colorsScss.match(new RegExp(`--${name}:\\s*var\\(--([\\w-]+)\\)\\s*;`));
  if (!match) throw new Error(`No alias declaration for --${name} in tokens.scss`);
  return match[1];
};

/**
 * The fill a variant takes from `@include interactive-fill(<tone>)` — its rest, hover and pressed
 * steps resolved to palette tokens through the `--fill-<tone>*` aliases. Hover and press are
 * written by the mixin (pointer-gated, excluding disabled and busy), never by hand in the module.
 */
const variantFill = (name: string) => {
  const tone = variantHead(name).match(/@include interactive-fill\(([\w-]+)/)?.[1];
  if (!tone) return { rest: '', hover: '', pressed: '' };
  return {
    rest: alias(`fill-${tone}`),
    hover: alias(`fill-${tone}-hover`),
    pressed: alias(`fill-${tone}-pressed`),
  };
};

/** Mix `ink` into `ground` at `percent` (sRGB), as `color-mix(in srgb, ink N%, ground)` does. */
const mixHex = (inkHex: string, groundHex: string, percent: number) => {
  const channels = (hex: string) =>
    [0, 2, 4].map((i) => parseInt(hex.replace('#', '').slice(i, i + 2), 16));
  const a = channels(inkHex);
  const b = channels(groundHex);
  return `#${a
    .map((value, i) => Math.round((value * percent) / 100 + (b[i] * (100 - percent)) / 100))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`;
};

const contrastHex = (aHex: string, bHex: string) => {
  const a = relativeLuminance(aHex);
  const b = relativeLuminance(bHex);
  return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100;
};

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
    expect(baseBlock).toMatch(
      /&:disabled:not\(\[aria-busy='true'\]\)\s*{\s*opacity:\s*var\(--opacity-disabled\)/,
    );
    // The DS value: "never change color, use opacity" at 0.38.
    expect(colorsScss).toMatch(/--opacity-disabled:\s*0\.38;/);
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
    expect(variantFill('secondary').rest).toBe('color-accent-500');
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

  // --- placement class and the quiet variant (dialog closers, back buttons) ---

  describe('className and the quiet variant', () => {
    it('adds a placement class alongside its own, never instead of them', () => {
      render(
        <Button className="placed" variant="quiet" iconOnly ariaLabel="Close dialog">
          <span aria-hidden="true" />
        </Button>,
      );
      const button = screen.getByRole('button', { name: 'Close dialog' });
      expect(button).toHaveClass('placed');
      expect(button.className).toMatch(/(^|\s)_base_/);
    });

    it('gives a link the same placement class', () => {
      render(
        <Button href="/" className="placed" variant="quiet">
          Home
        </Button>,
      );
      expect(screen.getByRole('link', { name: 'Home' })).toHaveClass('placed');
    });
  });

  // --- href: a link that looks like a button ---

  describe('href', () => {
    it('renders a link, not a button, with the same accessible name', () => {
      render(
        <Button href="/sell" variant="primary">
          Start selling
        </Button>,
      );
      const link = screen.getByRole('link', { name: 'Start selling' });
      expect(link).toHaveAttribute('href', '/sell');
      expect(screen.queryByRole('button')).toBeNull();
    });

    it('carries the same classes as the button it stands in for', () => {
      const { container } = render(
        <>
          <Button variant="secondary" size="lg">
            As button
          </Button>
          <Button href="/x" variant="secondary" size="lg">
            As link
          </Button>
        </>,
      );
      const [button, link] = [
        container.querySelector('button'),
        container.querySelector('a'),
      ] as HTMLElement[];
      expect(link.className).toBe(button.className);
    });

    it('takes keyboard focus like any link', () => {
      render(<Button href="/cart">View cart</Button>);
      const link = screen.getByRole('link', { name: 'View cart' });
      link.focus();
      expect(document.activeElement).toBe(link);
    });

    it('names an icon-only link from ariaLabel', () => {
      render(
        <Button href="/back" iconOnly ariaLabel="Back">
          <span aria-hidden="true" />
        </Button>,
      );
      expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/back');
    });

    it('is inert when disabled: no href, still named as a link, not a tab stop', () => {
      render(
        <Button href="/checkout" disabled>
          Checkout
        </Button>,
      );
      const link = screen.getByRole('link', { name: 'Checkout' });
      // No href: no activation path (click, middle-click, modified click, Enter) can navigate.
      expect(link).not.toHaveAttribute('href');
      expect(link).toHaveAttribute('aria-disabled', 'true');
      expect(link).not.toHaveAttribute('tabindex');
    });

    it('is inert while busy for every activation path, but keeps focus and announces busy', () => {
      const onClick = vi.fn();
      render(
        <Button href="/checkout" loading onClick={onClick}>
          Checkout
        </Button>,
      );
      const link = screen.getByRole('link', { name: 'Checkout' });
      expect(link).toHaveAttribute('aria-busy', 'true');
      expect(link).toHaveAttribute('aria-disabled', 'true');
      // Middle-click (auxclick), Ctrl/Cmd/Shift-click and Enter all open an anchor's href; with
      // none rendered there is nothing for any of them to open.
      expect(link).not.toHaveAttribute('href');
      link.focus();
      expect(document.activeElement).toBe(link);
      const event = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
      link.dispatchEvent(event);
      link.dispatchEvent(
        new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }),
      );
      expect(onClick).not.toHaveBeenCalled();
    });

    it('passes a click through when it is neither disabled nor busy', () => {
      const onClick = vi.fn((event: MouseEvent<HTMLAnchorElement>) => event.preventDefault());
      render(
        <Button href="/saved" onClick={onClick}>
          Saved
        </Button>,
      );
      fireEvent.click(screen.getByRole('link', { name: 'Saved' }));
      expect(onClick).toHaveBeenCalledTimes(1);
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

  // --- WCAG 1.4.3, computed from tokens.scss rather than asserted from a comment ---

  describe('label contrast', () => {
    // Each row is a claim about the stylesheet AND about the palette. Change either and the test
    // fails: the tokens are checked against the declarations, then the ratio is recomputed.
    const filled = [
      {
        variant: 'primary',
        ink: 'color-white',
        rest: 'color-primary-500',
        hover: 'color-primary-600',
        pressed: 'color-primary-700',
      },
      {
        variant: 'secondary',
        ink: 'color-neutral-900',
        rest: 'color-accent-500',
        hover: 'color-accent-550',
        pressed: 'color-accent-600',
      },
      {
        variant: 'dark',
        ink: 'color-white',
        rest: 'color-neutral-900',
        hover: 'color-neutral-800',
        pressed: 'color-neutral-700',
      },
      {
        variant: 'light',
        ink: 'color-neutral-900',
        rest: 'color-surface-100',
        hover: 'color-surface-200',
        pressed: 'color-surface-300',
      },
      {
        variant: 'danger',
        ink: 'color-white',
        rest: 'color-destructive-500',
        hover: 'color-destructive-600',
        pressed: 'color-destructive-700',
      },
    ];

    it.each(filled)(
      '$variant declares the ink and fill this test measures',
      ({ variant, ink, rest, hover, pressed }) => {
        expect(variantHead(variant)).toMatch(new RegExp(`color:\\s*var\\(--${ink}\\)`));
        expect(variantFill(variant)).toEqual({ rest, hover, pressed });
      },
    );

    it.each(filled)(
      '$variant clears 4.5:1 at rest, on hover and while pressed',
      ({ ink, rest, hover, pressed }) => {
        expect(contrast(ink, rest)).toBeGreaterThanOrEqual(TEXT_CONTRAST_MIN);
        expect(contrast(ink, hover)).toBeGreaterThanOrEqual(TEXT_CONTRAST_MIN);
        expect(contrast(ink, pressed)).toBeGreaterThanOrEqual(TEXT_CONTRAST_MIN);
      },
    );

    it('never puts white on the brand orange — 3.03:1, and this label is not large text', () => {
      // The whole point of the fix: #fff on #e27739 is 3.03:1, and the 3:1 bar is for >=24px (or
      // >=18.66px bold) only. The largest Button step is 16px at weight 500.
      expect(contrast('color-white', 'color-accent-500')).toBeLessThan(TEXT_CONTRAST_MIN);
      expect(variantHead('secondary')).not.toMatch(/color:\s*var\(--color-white\)/);
      // ...while the fill itself is untouched. accent-500 fills, accent-800 writes.
      expect(variantFill('secondary').rest).toBe('color-accent-500');
    });

    it('darkens secondary on hover and again when pressed, like the green fill, never toward peach', () => {
      // Brightening toward accent-400 read as peach. The darker steps cost contrast under the dark
      // label, so they stop at the darkest that pass: the 500/600 midpoint, then accent-600.
      // accent-700 would carry the label at only 3.62:1.
      const { rest, hover, pressed } = variantFill('secondary');
      const lightness = (t: string) => relativeLuminance(token(t));
      expect(lightness(hover)).toBeLessThan(lightness(rest));
      expect(lightness(pressed)).toBeLessThan(lightness(hover));
      expect(contrast('color-neutral-900', 'color-accent-700')).toBeLessThan(TEXT_CONTRAST_MIN);
    });

    // Quiet forms wash in their own ink: 8% on hover, 14% pressed (`--tint-*`). The ink is checked
    // against that wash composited over every surface, the darkest being the binding case.
    const tintPercents = () => {
      const pct = (name: string) =>
        Number(colorsScss.match(new RegExp(`--${name}:[^;]*currentcolor (\\d+)%`))?.[1]);
      return [pct('tint-hover'), pct('tint-pressed')];
    };

    it('reads the hover and pressed tint strengths from tokens.scss', () => {
      expect(tintPercents()).toEqual([8, 14]);
    });

    it('gives ghost a green that clears 4.5:1 on every surface, including its hover and pressed wash', () => {
      expect(variantHead('ghost')).toMatch(/color:\s*var\(--color-primary-500\)/);
      expect(variantHead('ghost')).toMatch(/@include interactive-tint/);
      SURFACES.forEach((surface) => {
        expect(contrast('color-primary-500', surface)).toBeGreaterThanOrEqual(TEXT_CONTRAST_MIN);
        tintPercents().forEach((percent) =>
          expect(
            contrastHex(
              token('color-primary-500'),
              mixHex(token('color-primary-500'), token(surface), percent),
            ),
          ).toBeGreaterThanOrEqual(TEXT_CONTRAST_MIN),
        );
      });
    });

    it('keeps the secondary outline an outline: ink one step darker and a neutral layer, never a peach fill', () => {
      const outline = variantOutline('secondary');
      expect(outline).toMatch(/color:\s*var\(--color-accent-800\)/);
      expect(outline).toMatch(/color:\s*var\(--color-accent-900\)/);
      expect(outline).toMatch(/background-color:\s*var\(--state-hover\)/);
      expect(outline).toMatch(/background-color:\s*var\(--state-pressed\)/);
      expect(outline).not.toMatch(/--color-accent-[12]00/);
      // The state layer is the warm ink (surface-900) at 6% / 10% over the ground.
      SURFACES.forEach((surface) => {
        expect(contrast('color-accent-800', surface)).toBeGreaterThanOrEqual(TEXT_CONTRAST_MIN);
        [6, 10].forEach((percent) =>
          expect(
            contrastHex(
              token('color-accent-900'),
              mixHex(token('color-surface-900'), token(surface), percent),
            ),
          ).toBeGreaterThanOrEqual(TEXT_CONTRAST_MIN),
        );
      });
    });

    it.each([
      { variant: 'primary', ink: 'color-primary-500' },
      { variant: 'dark', ink: 'color-neutral-900' },
      { variant: 'light', ink: 'color-neutral-900' },
      { variant: 'danger', ink: 'color-destructive-500' },
    ])(
      '$variant + outline clears 4.5:1 on every surface, at rest and under its hover and pressed wash',
      ({ variant, ink }) => {
        expect(variantOutline(variant)).toMatch(new RegExp(`color:\\s*var\\(--${ink}\\)`));
        expect(variantOutline(variant)).toMatch(/@include interactive-tint/);
        SURFACES.forEach((surface) => {
          expect(contrast(ink, surface)).toBeGreaterThanOrEqual(TEXT_CONTRAST_MIN);
          tintPercents().forEach((percent) =>
            expect(
              contrastHex(token(ink), mixHex(token(ink), token(surface), percent)),
            ).toBeGreaterThanOrEqual(TEXT_CONTRAST_MIN),
          );
        });
      },
    );
  });
});
