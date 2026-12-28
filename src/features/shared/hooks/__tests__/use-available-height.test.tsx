/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, act, waitFor, cleanup } from '@testing-library/react';
import { useAvailableHeight } from '../use-available-height';
import { SHELL_BOTTOM_PROBE_ID } from '@/features/shared/constants/dom-ids';

function Shell() {
  const { ref, height } = useAvailableHeight();
  return <div ref={ref} data-testid="shell" style={{ height }} />;
}

let probe: HTMLDivElement | null = null;

function mountProbe(offsetHeight: number) {
  probe = document.createElement('div');
  probe.id = SHELL_BOTTOM_PROBE_ID;
  Object.defineProperty(probe, 'offsetHeight', { value: offsetHeight, configurable: true });
  document.body.appendChild(probe);
}

function setInnerHeight(value: number) {
  Object.defineProperty(window, 'innerHeight', { value, configurable: true, writable: true });
}

beforeEach(() => {
  cleanup();
  setInnerHeight(800);
  document.body.className = '';
});

afterEach(() => {
  probe?.remove();
  probe = null;
});

describe('useAvailableHeight', () => {
  it('measures innerHeight minus the element top when no probe exists', () => {
    render(<Shell />);
    expect(screen.getByTestId('shell').style.height).toBe('800px');
  });

  it('subtracts the shell bottom probe height', () => {
    mountProbe(88);
    render(<Shell />);
    expect(screen.getByTestId('shell').style.height).toBe('712px');
  });

  it('re-measures on window resize', () => {
    render(<Shell />);
    act(() => {
      setInnerHeight(600);
      window.dispatchEvent(new Event('resize'));
    });
    expect(screen.getByTestId('shell').style.height).toBe('600px');
  });

  it('re-measures when body classes change', async () => {
    mountProbe(0);
    render(<Shell />);
    expect(screen.getByTestId('shell').style.height).toBe('800px');
    Object.defineProperty(probe, 'offsetHeight', { value: 88, configurable: true });
    act(() => {
      document.body.classList.add('hasBottomBar');
    });
    await waitFor(() => expect(screen.getByTestId('shell').style.height).toBe('712px'));
  });
});
