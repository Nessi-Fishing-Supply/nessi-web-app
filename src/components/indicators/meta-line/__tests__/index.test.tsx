/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import MetaLine from '../index';

afterEach(() => cleanup());

describe('MetaLine', () => {
  it('joins the parts with a middot between them, never before the first or after the last', () => {
    const { container } = render(<MetaLine parts={['Bo Buyer', 'You receive $45.12']} />);
    expect(container.textContent).toBe('Bo Buyer ·\u00a0You receive $45.12');
  });

  it('leaves out empty parts and their separators', () => {
    const { container } = render(<MetaLine parts={['Bo Buyer', '', null, undefined, false]} />);
    expect(container.textContent).toBe('Bo Buyer');
  });

  it('keeps each separator with the part it introduces, so a wrap never strands a dot', () => {
    const { container } = render(<MetaLine parts={['0 views', '0 watching', 'Listed today']} />);
    const parts = [...container.querySelectorAll('[data-meta-part]')].map((el) => el.textContent);
    // The only break opportunity is the ordinary space before each dot; after it, a no-break space.
    expect(parts).toEqual(['0 views', ' ·\u00a00 watching', ' ·\u00a0Listed today']);
  });

  it('renders nothing when every part is empty', () => {
    const { container } = render(<MetaLine parts={['', null]} />);
    expect(container.firstChild).toBeNull();
  });
});
