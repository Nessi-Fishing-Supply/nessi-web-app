/// <reference types="@testing-library/jest-dom" />
import { useRef, useState } from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRecoverFocus } from '../use-recover-focus';

function Panel() {
  const [status, setStatus] = useState<'paid' | 'shipped'>('paid');
  const panelRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useRecoverFocus(panelRef, headingRef, status, (s) => `Order ${String(s)}`);
  return (
    <>
      <button type="button">Elsewhere</button>
      <button type="button" onClick={() => setStatus('shipped')}>
        Remote update
      </button>
      <div ref={panelRef}>
        <h2 ref={headingRef}>{status === 'paid' ? 'Ship it' : 'On its way'}</h2>
        {status === 'paid' && (
          <button type="button" onClick={() => setStatus('shipped')}>
            Ship
          </button>
        )}
      </div>
    </>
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

describe('useRecoverFocus', () => {
  it('moves focus to the status heading and announces when the pressed control is gone', async () => {
    render(<Panel />);
    const ship = screen.getByRole('button', { name: 'Ship' });
    ship.focus();
    fireEvent.click(ship);
    await flushFrame();
    expect(screen.getByRole('heading', { name: 'On its way' })).toHaveFocus();
    expect(document.getElementById('nessi-live-announcer')).toHaveTextContent('Order shipped');
  });

  it('leaves focus alone when it was outside the panel', async () => {
    render(<Panel />);
    const remote = screen.getByRole('button', { name: 'Remote update' });
    remote.focus();
    fireEvent.click(remote);
    await flushFrame();
    expect(remote).toHaveFocus();
  });
});
