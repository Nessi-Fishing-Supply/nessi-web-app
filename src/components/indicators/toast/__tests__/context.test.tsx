/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { ToastProvider, useToast } from '../context';

interface TriggerProps {
  label: string;
  message: string;
  duration?: number;
}

function Trigger({ label, message, duration }: TriggerProps) {
  const { showToast } = useToast();
  return (
    <button
      type="button"
      onClick={() =>
        showToast({ type: 'success', message, description: `${message} description`, duration })
      }
    >
      {label}
    </button>
  );
}

function renderHarness() {
  return render(
    <ToastProvider>
      <Trigger label="show first" message="First" duration={3000} />
      <Trigger label="show second" message="Second" duration={8000} />
      <Trigger label="show third" message="Third" duration={8000} />
      <Trigger label="show fourth" message="Fourth" duration={8000} />
    </ToastProvider>,
  );
}

const click = (label: string) => fireEvent.click(screen.getByRole('button', { name: label }));

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('ToastProvider', () => {
  it('renders nothing until a toast is shown', () => {
    const { container } = render(
      <ToastProvider>
        <Trigger label="show first" message="First" />
      </ToastProvider>,
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(container.querySelectorAll('p')).toHaveLength(0);
  });

  it('keeps two toasts in flight instead of the second destroying the first', () => {
    renderHarness();

    click('show first');
    expect(screen.getByText('First')).toBeInTheDocument();

    click('show second');
    expect(screen.getByText('First')).toBeInTheDocument();
    expect(screen.getByText('Second')).toBeInTheDocument();
    expect(screen.getAllByRole('status')).toHaveLength(2);
  });

  it('stacks the newest toast last, below the ones already on screen', () => {
    renderHarness();

    click('show first');
    click('show second');

    const shown = screen.getAllByRole('status').map((node) => node.textContent);
    expect(shown[0]).toContain('First');
    expect(shown[1]).toContain('Second');
  });

  it('expires each toast on its own duration', () => {
    vi.useFakeTimers();
    renderHarness();

    click('show first');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    click('show second');

    // The first toast reaches its 3000ms; the second has only been up for 2000ms.
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.queryByText('First')).not.toBeInTheDocument();
    expect(screen.getByText('Second')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.queryByText('Second')).not.toBeInTheDocument();
  });

  it('dismisses only the toast whose close button was pressed', () => {
    renderHarness();

    click('show first');
    click('show second');

    const closeButtons = screen.getAllByRole('button', { name: 'Dismiss notification' });
    expect(closeButtons).toHaveLength(2);
    fireEvent.click(closeButtons[0]);

    expect(screen.queryByText('First')).not.toBeInTheDocument();
    expect(screen.getByText('Second')).toBeInTheDocument();
  });

  it('retires the oldest toast once the stack is full', () => {
    renderHarness();

    click('show first');
    click('show second');
    click('show third');
    click('show fourth');

    expect(screen.queryByText('First')).not.toBeInTheDocument();
    expect(screen.getByText('Second')).toBeInTheDocument();
    expect(screen.getByText('Third')).toBeInTheDocument();
    expect(screen.getByText('Fourth')).toBeInTheDocument();
  });

  it('announces an error toast assertively alongside a polite one', () => {
    function ErrorTrigger() {
      const { showToast } = useToast();
      return (
        <button
          type="button"
          onClick={() =>
            showToast({ type: 'error', message: 'Upload failed', description: 'Try again.' })
          }
        >
          show error
        </button>
      );
    }

    render(
      <ToastProvider>
        <Trigger label="show first" message="First" />
        <ErrorTrigger />
      </ToastProvider>,
    );

    click('show first');
    click('show error');

    expect(screen.getByRole('alert')).toHaveAttribute('aria-live', 'assertive');
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
  });

  it('throws when useToast is called outside a provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Trigger label="orphan" message="Orphan" />)).toThrow(
      'useToast must be used within a ToastProvider',
    );
    spy.mockRestore();
  });
});
