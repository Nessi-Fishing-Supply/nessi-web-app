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

  it('keeps actions inert until the page can handle a tap, with nothing drawn differently', () => {
    const html = renderToString(
      <ReadyGate className="row">
        <button type="button">Add to cart</button>
      </ReadyGate>,
    );
    expect(html).toMatch(/<div class="row" inert=""/);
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
});
