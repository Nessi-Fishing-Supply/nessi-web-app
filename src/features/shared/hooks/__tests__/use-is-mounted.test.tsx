/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { useIsMounted } from '../use-is-mounted';

function Probe() {
  const mounted = useIsMounted();
  return <span>{mounted ? 'mounted' : 'server'}</span>;
}

describe('useIsMounted', () => {
  it('returns true once rendered on the client', () => {
    const { result } = renderHook(() => useIsMounted());
    expect(result.current).toBe(true);
  });

  it('returns false for the server snapshot', () => {
    expect(renderToString(<Probe />)).toContain('server');
  });
});
