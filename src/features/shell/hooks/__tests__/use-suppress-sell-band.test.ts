import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import useShellStore from '@/features/shell/stores/shell-store';
import { useSuppressSellBand } from '../use-suppress-sell-band';

describe('useSuppressSellBand', () => {
  beforeEach(() => {
    useShellStore.getState().reset();
  });

  it('suppresses the band while asked to, and releases it on unmount', () => {
    const { unmount } = renderHook(() => useSuppressSellBand(true));
    expect(useShellStore.getState().sellBandSuppressed).toBe(true);
    unmount();
    expect(useShellStore.getState().sellBandSuppressed).toBe(false);
  });

  it('does nothing while suppress is false, and follows it when it changes', () => {
    const { rerender } = renderHook(({ on }) => useSuppressSellBand(on), {
      initialProps: { on: false },
    });
    expect(useShellStore.getState().sellBandSuppressed).toBe(false);
    rerender({ on: true });
    expect(useShellStore.getState().sellBandSuppressed).toBe(true);
    rerender({ on: false });
    expect(useShellStore.getState().sellBandSuppressed).toBe(false);
  });
});
