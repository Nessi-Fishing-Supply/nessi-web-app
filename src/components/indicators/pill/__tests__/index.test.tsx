/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import Pill from '../index';

beforeEach(() => {
  cleanup();
});

describe('Pill', () => {
  it('renders an inline span, not a block element wrapping a paragraph', () => {
    const { container } = render(<Pill>Bass</Pill>);
    const root = container.firstElementChild as HTMLElement;
    expect(root.tagName).toBe('SPAN');
    expect(root.querySelector('p')).toBeNull();
    expect(root).toHaveTextContent('Bass');
  });
});
