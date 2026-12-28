/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import Modal from '@/components/layout/modal';
import { MODAL_ROOT_ID } from '@/features/shared/constants/dom-ids';
import { ToastProvider, useToast } from '../context';
import { TOAST_DURATIONS } from '../index';

let mockPathname = '/listing/abc';
vi.mock('next/navigation', () => ({ usePathname: () => mockPathname }));

interface TriggerProps {
  label: string;
  message: string;
  duration?: number;
  type?: 'success' | 'error' | 'info';
  persist?: boolean;
}

function Trigger({ label, message, duration, type = 'success', persist }: TriggerProps) {
  const { showToast } = useToast();
  return (
    <button
      type="button"
      onClick={() =>
        showToast({ type, message, description: `${message} description`, duration, persist })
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
  mockPathname = '/listing/abc';
  document.getElementById(MODAL_ROOT_ID)?.remove();
  const modalRoot = document.createElement('div');
  modalRoot.id = MODAL_ROOT_ID;
  document.body.appendChild(modalRoot);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('ToastProvider', () => {
  it('keeps an empty live region mounted before any toast, so the first one is announced', () => {
    const { container } = render(
      <ToastProvider>
        <Trigger label="show first" message="First" />
      </ToastProvider>,
    );
    const region = container.querySelector('[aria-live="polite"]');
    expect(region).not.toBeNull();
    expect(region).toBeEmptyDOMElement();

    click('show first');
    expect(region).toHaveTextContent('First');
  });

  it('jumps to the newest toast with Alt+T and back with Escape (A-S4)', () => {
    function ActionTrigger() {
      const { showToast } = useToast();
      return (
        <button
          type="button"
          onClick={() =>
            showToast({
              type: 'success',
              message: 'Added to cart',
              description: 'Reel',
              action: { label: 'View Cart', href: '/cart' },
            })
          }
        >
          add
        </button>
      );
    }
    render(
      <ToastProvider>
        <ActionTrigger />
      </ToastProvider>,
    );
    const add = screen.getByRole('button', { name: 'add' });
    add.focus();
    fireEvent.click(add);
    expect(screen.getByText(/Alt\+T/)).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 't', code: 'KeyT', altKey: true });
    expect(screen.getByRole('link', { name: 'View Cart' })).toHaveFocus();

    fireEvent.keyDown(screen.getByRole('link', { name: 'View Cart' }), { key: 'Escape' });
    expect(screen.queryByText('Added to cart')).not.toBeInTheDocument();
    expect(add).toHaveFocus();
  });

  it('keeps two toasts in flight instead of the second destroying the first', () => {
    renderHarness();

    click('show first');
    expect(screen.getByText('First')).toBeInTheDocument();

    click('show second');
    expect(screen.getByText('First')).toBeInTheDocument();
    expect(screen.getByText('Second')).toBeInTheDocument();
  });

  it('stacks the newest toast last, below the ones already on screen', () => {
    renderHarness();

    click('show first');
    click('show second');

    const shown = [...document.querySelectorAll('[data-toast]')].map((node) => node.textContent);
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

    const closeButtons = screen.getAllByRole('button', { name: 'Dismiss Notification' });
    expect(closeButtons).toHaveLength(2);
    fireEvent.click(closeButtons[0]);

    expect(screen.queryByText('First')).not.toBeInTheDocument();
    expect(screen.getByText('Second')).toBeInTheDocument();
  });

  it('shows at most two toasts, the newest replacing the oldest', () => {
    renderHarness();

    click('show first');
    click('show second');
    click('show third');

    expect(screen.queryByText('First')).not.toBeInTheDocument();
    expect(screen.getByText('Second')).toBeInTheDocument();
    expect(screen.getByText('Third')).toBeInTheDocument();
    expect(document.querySelectorAll('[data-toast]')).toHaveLength(2);
  });

  describe('route changes', () => {
    function renderOnRoute() {
      const view = render(
        <ToastProvider>
          <Trigger label="show" message="Added to cart" />
          <Trigger label="show kept" message="Kept" persist />
        </ToastProvider>,
      );
      const navigateTo = (path: string) => {
        mockPathname = path;
        view.rerender(
          <ToastProvider>
            <Trigger label="show" message="Added to cart" />
            <Trigger label="show kept" message="Kept" persist />
          </ToastProvider>,
        );
      };
      return navigateTo;
    }

    it('dismisses a toast the person has moved on from when the page changes', () => {
      const navigateTo = renderOnRoute();
      click('show');
      // The person taps something else on the page (the cart icon) after the toast appeared.
      fireEvent.pointerDown(document.body, { pointerType: 'touch' });
      navigateTo('/cart');
      expect(screen.queryByText('Added to cart')).not.toBeInTheDocument();
    });

    it('carries a toast raised by the action that navigated ("Saved", then the next page)', () => {
      const navigateTo = renderOnRoute();
      click('show');
      navigateTo('/checkout');
      expect(screen.getByText('Added to cart')).toBeInTheDocument();
      // ...but only that once: on the next page it belongs to that page.
      fireEvent.pointerDown(document.body, { pointerType: 'mouse' });
      navigateTo('/checkout/review');
      expect(screen.queryByText('Added to cart')).not.toBeInTheDocument();
    });

    it('keeps a toast flagged to persist', () => {
      const navigateTo = renderOnRoute();
      click('show kept');
      fireEvent.pointerDown(document.body, { pointerType: 'touch' });
      navigateTo('/cart');
      expect(screen.getByText('Kept')).toBeInTheDocument();
    });
  });

  describe('with a dialog open', () => {
    function DialogHarness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            open dialog
          </button>
          <Trigger label="add to cart" message="Added to cart" />
          <Modal isOpen={open} onClose={() => setOpen(false)} ariaLabel="Sign In to Check Out">
            <Trigger label="fail" message="Sign-in failed" type="error" />
            <Trigger label="note" message="Address added" />
            <button type="button" onClick={() => setOpen(false)}>
              done
            </button>
          </Modal>
        </>
      );
    }

    it('pressing a toast close button does not count as a press outside the dialog', () => {
      render(
        <ToastProvider>
          <DialogHarness />
        </ToastProvider>,
      );
      click('open dialog');
      click('fail');
      const close = screen.getByRole('button', { name: 'Dismiss Notification' });
      fireEvent.pointerDown(close, { pointerType: 'touch' });
      fireEvent.mouseDown(close);
      fireEvent.mouseUp(close);
      fireEvent.click(close);

      expect(screen.queryByText('Sign-in failed')).not.toBeInTheDocument();
      expect(screen.getByRole('dialog', { name: 'Sign In to Check Out' })).toBeInTheDocument();
    });

    it('a press on the page behind still closes the dialog (the exemption is only the toast)', () => {
      render(
        <ToastProvider>
          <DialogHarness />
        </ToastProvider>,
      );
      click('open dialog');
      fireEvent.mouseDown(document.body);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('holds a toast that was already up until the dialog opened over it closes', () => {
      vi.useFakeTimers();
      render(
        <ToastProvider>
          <DialogHarness />
        </ToastProvider>,
      );
      click('add to cart');
      click('open dialog');
      // Still announced (in the live region), but not on screen and not counting down.
      expect(screen.getByText('Added to cart').closest('[aria-live="polite"]')).not.toBeNull();
      act(() => vi.advanceTimersByTime(60000));
      expect(screen.getByText('Added to cart')).toBeInTheDocument();
      // Alt+T does not reach a held toast: it would pull focus out of the dialog.
      fireEvent.keyDown(document, { key: 't', code: 'KeyT', altKey: true });
      expect(screen.queryByRole('button', { name: 'Dismiss Notification' })).not.toHaveFocus();

      click('done');
      act(() => vi.advanceTimersByTime(TOAST_DURATIONS.success - 1));
      expect(screen.getByText('Added to cart')).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(1));
      expect(screen.queryByText('Added to cart')).not.toBeInTheDocument();
    });

    it('shows a toast raised inside the open dialog at once: it confirms what was done there', () => {
      vi.useFakeTimers();
      render(
        <ToastProvider>
          <DialogHarness />
        </ToastProvider>,
      );
      click('open dialog');
      click('note');
      // Reachable (not held) and counting down while the dialog stays open.
      fireEvent.keyDown(document, { key: 't', code: 'KeyT', altKey: true });
      expect(screen.getByRole('button', { name: 'Dismiss Notification' })).toHaveFocus();
      fireEvent.blur(screen.getByRole('button', { name: 'Dismiss Notification' }));
      act(() => screen.getByRole('button', { name: 'done' }).focus());
      act(() => vi.advanceTimersByTime(TOAST_DURATIONS.success));
      expect(screen.queryByText('Address added')).not.toBeInTheDocument();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('holds only the toast from before the dialog when both are up', () => {
      vi.useFakeTimers();
      render(
        <ToastProvider>
          <DialogHarness />
        </ToastProvider>,
      );
      click('add to cart');
      click('open dialog');
      click('note');
      act(() => vi.advanceTimersByTime(TOAST_DURATIONS.success));
      expect(screen.queryByText('Address added')).not.toBeInTheDocument();
      expect(screen.getByText('Added to cart')).toBeInTheDocument();
    });

    it('shows an error at once, even with a dialog open', () => {
      vi.useFakeTimers();
      render(
        <ToastProvider>
          <DialogHarness />
        </ToastProvider>,
      );
      click('open dialog');
      click('fail');
      act(() => vi.advanceTimersByTime(TOAST_DURATIONS.error));
      expect(screen.queryByText('Sign-in failed')).not.toBeInTheDocument();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
  });

  it('announces an error toast assertively alongside a polite one', () => {
    function ErrorTrigger() {
      const { showToast } = useToast();
      return (
        <button
          type="button"
          onClick={() =>
            showToast({
              type: 'error',
              message: 'Couldn’t upload the photo',
              description: 'Try again.',
            })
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
    // The polite one is announced by the provider's persistent region it was inserted into.
    expect(screen.getByText('First').closest('[aria-live="polite"]')).not.toBeNull();
  });

  it('throws when useToast is called outside a provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Trigger label="orphan" message="Orphan" />)).toThrow(
      'useToast must be used within a ToastProvider',
    );
    spy.mockRestore();
  });
});

describe('page-top banners', () => {
  it('the stack drops below a banner that sits under the top bar, so its action stays reachable', () => {
    function Page() {
      const { showToast } = useToast();
      return (
        <>
          <div data-page-top-banner="">
            Finish Setting Up Your Profile <button type="button">Continue Setup</button>
          </div>
          <button
            type="button"
            onClick={() => showToast({ type: 'success', message: 'Saved', description: '' })}
          >
            save
          </button>
        </>
      );
    }
    const { container } = render(
      <ToastProvider>
        <Page />
      </ToastProvider>,
    );
    const banner = container.querySelector<HTMLElement>('[data-page-top-banner]')!;
    banner.getBoundingClientRect = () =>
      ({ top: 56, bottom: 148, left: 0, right: 390, width: 390, height: 92 }) as DOMRect;
    fireEvent.click(screen.getByRole('button', { name: 'save' }));
    const stack = screen.getByText('Saved').closest('[aria-live="polite"]') as HTMLElement;
    expect(stack.style.getPropertyValue('--toast-banner-clearance')).toBe('148px');
  });

  it('a banner scrolled out of view no longer pushes the stack down', () => {
    function Page() {
      const { showToast } = useToast();
      return (
        <>
          <div data-page-top-banner="">Draft for Review</div>
          <button
            type="button"
            onClick={() => showToast({ type: 'success', message: 'Saved', description: '' })}
          >
            save
          </button>
        </>
      );
    }
    const { container } = render(
      <ToastProvider>
        <Page />
      </ToastProvider>,
    );
    const banner = container.querySelector<HTMLElement>('[data-page-top-banner]')!;
    banner.getBoundingClientRect = () =>
      ({ top: -200, bottom: -100, left: 0, right: 390, width: 390, height: 100 }) as DOMRect;
    fireEvent.click(screen.getByRole('button', { name: 'save' }));
    const stack = screen.getByText('Saved').closest('[aria-live="polite"]') as HTMLElement;
    expect(stack.style.getPropertyValue('--toast-banner-clearance')).toBe('0px');
  });
});
