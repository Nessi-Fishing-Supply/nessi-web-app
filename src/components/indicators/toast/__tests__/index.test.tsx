/// <reference types="@testing-library/jest-dom" />
import type React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import Toast, { ACTION_TOAST_DURATION, TOAST_DURATIONS } from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Toast', () => {
  it('renders the message and description', () => {
    render(
      <Toast visible type="success" message="Link copied!" description="Paste it anywhere." />,
    );
    expect(screen.getByText('Link copied!')).toBeInTheDocument();
    expect(screen.getByText('Paste it anywhere.')).toBeInTheDocument();
  });

  it('renders the subtitle only when one is provided', () => {
    const { rerender } = render(
      <Toast visible type="success" message="Saved" description="All done." />,
    );
    expect(screen.queryByText('Syncing in the background.')).not.toBeInTheDocument();

    rerender(
      <Toast
        visible
        type="success"
        message="Saved"
        description="All done."
        subtitle="Syncing in the background."
      />,
    );
    expect(screen.getByText('Syncing in the background.')).toBeInTheDocument();
  });

  it('renders nothing when visible is false', () => {
    const { container } = render(
      <Toast visible={false} type="success" message="Hidden" description="Not shown." />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('announces errors assertively and everything else politely', () => {
    const { rerender } = render(
      <Toast visible type="error" message="Upload failed" description="Try again." />,
    );
    expect(screen.getByRole('alert')).toHaveAttribute('aria-live', 'assertive');

    // A polite toast is not its own live region: the provider's persistent region announces it
    // (a region inserted together with its text is not announced reliably).
    rerender(<Toast visible type="success" message="Uploaded" description="Done." />);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('calls onDismiss with its own id when the close button is clicked', () => {
    const onDismiss = vi.fn();
    render(
      <Toast
        visible
        toastId="toast-7"
        type="success"
        message="Saved"
        description="All done."
        onDismiss={onDismiss}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledWith('toast-7');
  });

  it('does not render a close button without onDismiss', () => {
    render(<Toast visible type="success" message="Saved" description="All done." />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('auto-dismisses after the duration elapses', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(
      <Toast
        visible
        type="success"
        message="Saved"
        description="All done."
        duration={5000}
        onDismiss={onDismiss}
      />,
    );

    act(() => {
      vi.advanceTimersByTime(4999);
    });
    expect(onDismiss).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
  it('starts a fresh timer when a different toast takes its place', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    const { rerender } = render(
      <Toast
        visible
        toastId="toast-1"
        type="success"
        message="Saved"
        description="All done."
        duration={5000}
        onDismiss={onDismiss}
      />,
    );

    act(() => {
      vi.advanceTimersByTime(4000);
    });

    rerender(
      <Toast
        visible
        toastId="toast-2"
        type="success"
        message="Also saved"
        description="All done."
        duration={5000}
        onDismiss={onDismiss}
      />,
    );

    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(onDismiss).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(onDismiss).toHaveBeenCalledWith('toast-2');
  });

  it('does not restart the timer when only the dismiss callback identity changes', () => {
    vi.useFakeTimers();
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(
      <Toast
        visible
        toastId="toast-1"
        type="success"
        message="Saved"
        description="All done."
        duration={5000}
        onDismiss={first}
      />,
    );

    act(() => {
      vi.advanceTimersByTime(4000);
    });

    rerender(
      <Toast
        visible
        toastId="toast-1"
        type="success"
        message="Saved"
        description="All done."
        duration={5000}
        onDismiss={second}
      />,
    );

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  describe('timing the user can control (A-S4)', () => {
    const renderTimed = (extra: Partial<React.ComponentProps<typeof Toast>> = {}) => {
      const onDismiss = vi.fn();
      render(
        <Toast
          visible
          toastId="t"
          type="success"
          message="Saved"
          description="All done."
          duration={5000}
          onDismiss={onDismiss}
          {...extra}
        />,
      );
      return onDismiss;
    };

    const toastRoot = () => screen.getByText('Saved').closest('[data-toast]')!;

    it('holds the timer while a mouse is over the toast, and resumes where it left off', () => {
      vi.useFakeTimers();
      const onDismiss = renderTimed();
      act(() => vi.advanceTimersByTime(3000));
      fireEvent.pointerEnter(toastRoot(), { pointerType: 'mouse' });
      act(() => vi.advanceTimersByTime(20000));
      expect(onDismiss).not.toHaveBeenCalled();

      fireEvent.pointerLeave(toastRoot(), { pointerType: 'mouse' });
      act(() => vi.advanceTimersByTime(1999));
      expect(onDismiss).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(1));
      expect(onDismiss).toHaveBeenCalledWith('t');
    });

    it('does not pause when a finger taps the toast', () => {
      vi.useFakeTimers();
      const onDismiss = renderTimed();
      const close = screen.getByRole('button', { name: 'Dismiss notification' });
      // What a phone sends for a tap that misses the close button's handler (or lands beside it):
      // pointer events typed "touch", the compatibility mouse events, and focus on the button.
      fireEvent.pointerEnter(toastRoot(), { pointerType: 'touch' });
      fireEvent.pointerDown(close, { pointerType: 'touch' });
      fireEvent.mouseEnter(toastRoot());
      fireEvent.mouseDown(close);
      act(() => close.focus());
      fireEvent.pointerUp(close, { pointerType: 'touch' });

      act(() => vi.advanceTimersByTime(5000));
      expect(onDismiss).toHaveBeenCalledWith('t');
    });

    it('holds the timer while keyboard focus is inside the toast', () => {
      vi.useFakeTimers();
      const onDismiss = renderTimed();
      const close = screen.getByRole('button', { name: 'Dismiss notification' });
      act(() => close.focus());
      act(() => vi.advanceTimersByTime(20000));
      expect(onDismiss).not.toHaveBeenCalled();
      act(() => close.blur());
      act(() => vi.advanceTimersByTime(5000));
      expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it('does not count down while held behind an open dialog', () => {
      vi.useFakeTimers();
      const onDismiss = renderTimed({ held: true });
      act(() => vi.advanceTimersByTime(60000));
      expect(onDismiss).not.toHaveBeenCalled();
    });

    it('gives a toast with an action the long timeout instead of keeping it forever', () => {
      vi.useFakeTimers();
      const onDismiss = vi.fn();
      render(
        <Toast
          visible
          toastId="t"
          type="success"
          message="Added to cart"
          description="Reel"
          action={{ label: 'View cart', href: '/cart' }}
          onDismiss={onDismiss}
        />,
      );
      act(() => vi.advanceTimersByTime(ACTION_TOAST_DURATION - 1));
      expect(onDismiss).not.toHaveBeenCalled();
      expect(screen.getByRole('link', { name: 'View cart' })).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(1));
      expect(onDismiss).toHaveBeenCalledWith('t');
    });

    it('times a plain toast at the short default and an error for longer', () => {
      vi.useFakeTimers();
      const onSuccess = vi.fn();
      const onError = vi.fn();
      render(
        <>
          <Toast
            visible
            toastId="s"
            type="success"
            message="Saved"
            description="x"
            onDismiss={onSuccess}
          />
          <Toast
            visible
            toastId="e"
            type="error"
            message="Failed"
            description="y"
            onDismiss={onError}
          />
        </>,
      );
      act(() => vi.advanceTimersByTime(TOAST_DURATIONS.success));
      expect(onSuccess).toHaveBeenCalledWith('s');
      expect(onError).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(TOAST_DURATIONS.error - TOAST_DURATIONS.success));
      expect(onError).toHaveBeenCalledWith('e');
      expect(TOAST_DURATIONS.error).toBeGreaterThan(TOAST_DURATIONS.success);
      expect(ACTION_TOAST_DURATION).toBeGreaterThanOrEqual(20000);
    });

    it('dismisses on Escape from inside the toast', () => {
      const onDismiss = renderTimed();
      const close = screen.getByRole('button', { name: 'Dismiss notification' });
      close.focus();
      fireEvent.keyDown(close, { key: 'Escape' });
      expect(onDismiss).toHaveBeenCalledWith('t');
    });
  });
});
