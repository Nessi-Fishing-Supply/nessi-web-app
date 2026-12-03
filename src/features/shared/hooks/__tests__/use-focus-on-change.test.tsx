/// <reference types="@testing-library/jest-dom" />
import { useRef } from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { useFocusOnChange } from '../use-focus-on-change';

function Steps({ step }: { step: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useFocusOnChange(ref, step, (s) => `Now on ${String(s)}`);
  return (
    <div>
      <button type="button">Continue</button>
      <h2 ref={ref}>{step}</h2>
    </div>
  );
}

async function flushFrame() {
  await act(async () => {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await new Promise<void>((resolve) => setTimeout(resolve, 60));
  });
}

beforeEach(() => {
  cleanup();
  document.getElementById('nessi-live-announcer')?.remove();
});

describe('useFocusOnChange', () => {
  it('leaves focus alone on the first render', async () => {
    render(<Steps step="Address" />);
    screen.getByRole('button', { name: 'Continue' }).focus();
    await flushFrame();
    expect(screen.getByRole('button', { name: 'Continue' })).toHaveFocus();
  });

  it('focuses the heading and announces when the key changes', async () => {
    const { rerender } = render(<Steps step="Address" />);
    screen.getByRole('button', { name: 'Continue' }).focus();
    rerender(<Steps step="Review" />);
    await flushFrame();
    expect(screen.getByRole('heading', { name: 'Review' })).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('Now on Review');
  });
});
