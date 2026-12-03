/// <reference types="@testing-library/jest-dom" />
import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { render, screen } from '@testing-library/react';
import { useIsMounted as useHydrated } from '@/features/shared/hooks/use-is-mounted';
import ReadyGate from '../index';

function Probe() {
  return <span>{useHydrated() ? 'ready' : 'server'}</span>;
}

describe('ReadyGate', () => {
  it('is false in the server render and true once mounted', () => {
    expect(renderToString(<Probe />)).toContain('server');
    render(<Probe />);
    expect(screen.getByText('ready')).toBeInTheDocument();
  });

  it('keeps actions inert until the page can handle a tap, never natively disabled', () => {
    const html = renderToString(
      <ReadyGate className="row">
        <button type="button">Add to cart</button>
      </ReadyGate>,
    );
    expect(html).toMatch(/<div class="[^"]*\brow" inert=""/);
    expect(html).not.toContain('disabled');

    render(
      <ReadyGate className="row">
        <button type="button">Add to cart</button>
      </ReadyGate>,
    );
    expect(screen.getByRole('button', { name: 'Add to cart' }).closest('div')).not.toHaveAttribute(
      'inert',
    );
  });

  it('marks the server paint as not ready, and clears it once the page can handle a tap', () => {
    // The delayed "not ready" look keys off this state, so on a slow connection the actions stop
    // looking ready; hydration removes it before a fast connection ever shows it.
    const html = renderToString(
      <ReadyGate>
        <button type="button">Add to cart</button>
      </ReadyGate>,
    );
    expect(html).toContain('data-ready="false"');

    render(
      <ReadyGate>
        <button type="button">Make an offer</button>
      </ReadyGate>,
    );
    expect(
      screen.getByRole('button', { name: 'Make an offer' }).closest('div'),
    ).not.toHaveAttribute('data-ready');
  });
});
