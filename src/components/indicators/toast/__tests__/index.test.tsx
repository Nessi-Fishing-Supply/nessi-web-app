/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import Toast from '../index';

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

    rerender(<Toast visible type="success" message="Uploaded" description="Done." />);
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');

    rerender(<Toast visible type="info" message="Heads up" description="Prices refresh hourly." />);
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
  });

  it('renders the info variant', () => {
    render(<Toast visible type="info" message="Heads up" description="Prices refresh hourly." />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText('Heads up')).toBeInTheDocument();
  });

  it('calls onDismiss when the close button is clicked', () => {
    const onDismiss = vi.fn();
    render(
      <Toast
        visible
        type="success"
        message="Saved"
        description="All done."
        onDismiss={onDismiss}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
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
});
