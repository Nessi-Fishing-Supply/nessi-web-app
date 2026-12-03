/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import MetaLine from '../index';

afterEach(() => cleanup());

describe('MetaLine', () => {
  it('joins the parts with a middot between them, never before the first or after the last', () => {
    const { container } = render(<MetaLine parts={['Bo Buyer', 'You receive $45.12']} />);
    expect(container.textContent).toBe('Bo Buyer ·You receive $45.12');
    expect(container.querySelectorAll('[data-meta-separator]')).toHaveLength(1);
  });

  it('leaves out empty parts and their separators', () => {
    const { container } = render(<MetaLine parts={['Bo Buyer', '', null, undefined, false]} />);
    expect(container.textContent).toBe('Bo Buyer');
  });

  it('keeps each separator inside the part it introduces, hidden from assistive tech', () => {
    const { container } = render(<MetaLine parts={['0 views', '0 watching', 'Listed today']} />);
    const parts = [...container.querySelectorAll('[data-meta-part]')];
    expect(parts.map((el) => el.textContent)).toEqual([
      '0 views',
      ' ·0 watching',
      ' ·Listed today',
    ]);
    // A part is one wrapping unit, so the dot moves with it; the dot is never its own text run
    // that a line could end on.
    for (const part of parts.slice(1)) {
      const dot = part.querySelector('[data-meta-separator]')!;
      expect(dot.getAttribute('aria-hidden')).toBe('true');
    }
    expect(parts[0].querySelector('[data-meta-separator]')).toBeNull();
    // Nothing sits between the parts: every child of the row is a part.
    const row = parts[0].parentElement!;
    expect([...row.childNodes].every((n) => (n as Element).hasAttribute?.('data-meta-part'))).toBe(
      true,
    );
  });

  it('renders nothing when every part is empty', () => {
    const { container } = render(<MetaLine parts={['', null]} />);
    expect(container.firstChild).toBeNull();
  });
});
