/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import BooleanFilter from '../index';

describe('BooleanFilter', () => {
  it('names its switch by the visible label, so assistive tech (and axe) can tell what it toggles', () => {
    const onChange = vi.fn();
    render(<BooleanFilter label="Free shipping" checked={false} onChange={onChange} />);
    const toggle = screen.getByRole('switch', { name: 'Free shipping' });
    // Named by reference, not only by <label for>: a <label> naming a <button> is not honored by
    // every accessibility tree, and axe reported the switch nameless.
    expect(toggle).toHaveAttribute('aria-labelledby');
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
