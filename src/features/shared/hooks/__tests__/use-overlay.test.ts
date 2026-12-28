/// <reference types="@testing-library/jest-dom" />
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, cleanup, fireEvent } from '@testing-library/react';
import { MAIN_CONTENT_ID, MODAL_ROOT_ID } from '@/features/shared/constants/dom-ids';
import { useOverlay, type UseOverlayOptions } from '../use-overlay';

// A stand-in dialog surface. The hook is rendered exactly as a real overlay renders it: the
// container carries the ref and tabIndex={-1}, and holds two tabbable children for the trap.
function Overlay(props: UseOverlayOptions) {
  const { containerRef, portalTarget, mounted } = useOverlay<HTMLDivElement>(props);
  return React.createElement(
    'div',
    {
      ref: containerRef,
      tabIndex: -1,
      role: 'dialog',
      'aria-label': 'Overlay',
      'data-portal': portalTarget ? portalTarget.id : 'none',
      'data-mounted': String(mounted),
    },
    React.createElement('button', { key: 'first' }, 'First'),
    React.createElement('button', { key: 'last' }, 'Last'),
  );
}

function renderOverlay(props: Partial<UseOverlayOptions> = {}) {
  const onClose = props.onClose ?? vi.fn();
  const merged: UseOverlayOptions = { isOpen: true, ...props, onClose };
  const view = render(React.createElement(Overlay, merged));
  return {
    ...view,
    onClose,
    setProps: (next: Partial<UseOverlayOptions>) =>
      view.rerender(React.createElement(Overlay, { ...merged, ...next })),
  };
}

/** Let the hook's requestAnimationFrame focus callback run. */
async function flushFrame() {
  await act(async () => {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  });
}

function addModalRoot() {
  if (!document.getElementById(MODAL_ROOT_ID)) {
    const el = document.createElement('div');
    el.id = MODAL_ROOT_ID;
    document.body.appendChild(el);
  }
}

/** Whether the page behind is frozen: the lock lives on the root element (see `lockPageScroll`). */
function pageScrollLocked() {
  return document.documentElement.style.overflowY === 'hidden';
}

/**
 * Give the test document a classic scrollbar `width` px wide: the root is that much narrower
 * while the page can scroll and gets the room back when its overflow is hidden.
 */
function mockClassicScrollbar(width: number) {
  const root = document.documentElement;
  Object.defineProperty(root, 'clientWidth', {
    configurable: true,
    get: () => (root.style.overflowY === 'hidden' ? 1440 : 1440 - width),
  });
  return () => {
    delete (root as unknown as { clientWidth?: number }).clientWidth;
  };
}

let opener: HTMLButtonElement;

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  document.body.style.overflow = '';
  document.documentElement.style.overflowY = '';
  document.documentElement.style.paddingRight = '';
  window.scrollTo(0, 0);
  document.getElementById(MODAL_ROOT_ID)?.remove();
  addModalRoot();
  opener = document.createElement('button');
  opener.textContent = 'Open';
  document.body.appendChild(opener);
});

afterEach(() => {
  opener.remove();
  document.getElementById(MODAL_ROOT_ID)?.remove();
});

describe('useOverlay — portal target', () => {
  it('resolves #modal-root once mounted', () => {
    renderOverlay();
    const dialog = screen.getByRole('dialog', { name: 'Overlay' });
    expect(dialog).toHaveAttribute('data-mounted', 'true');
    expect(dialog).toHaveAttribute('data-portal', MODAL_ROOT_ID);
  });

  it('returns null instead of throwing when #modal-root is absent', () => {
    document.getElementById(MODAL_ROOT_ID)?.remove();
    renderOverlay();
    expect(screen.getByRole('dialog', { name: 'Overlay' })).toHaveAttribute('data-portal', 'none');
  });
});

describe('useOverlay — focus management', () => {
  it('moves focus to the container when it opens', async () => {
    opener.focus();
    const { setProps } = renderOverlay({ isOpen: false });
    expect(opener).toHaveFocus();

    act(() => setProps({ isOpen: true }));
    await flushFrame();

    expect(screen.getByRole('dialog', { name: 'Overlay' })).toHaveFocus();
  });

  it('restores focus to the element that was focused when it opened', () => {
    opener.focus();
    const { setProps } = renderOverlay({ isOpen: true });
    act(() => setProps({ isOpen: false }));
    expect(opener).toHaveFocus();
  });

  it('prefers an explicit returnFocusTo over the captured opener', () => {
    const target = document.createElement('button');
    document.body.appendChild(target);
    opener.focus();

    const { setProps } = renderOverlay({ isOpen: true, returnFocusTo: target });
    act(() => setProps({ isOpen: false, returnFocusTo: target }));

    expect(target).toHaveFocus();
    target.remove();
  });

  it('keeps the snapshotted returnFocusTo when the caller nulls it in the closing commit', () => {
    const target = document.createElement('button');
    document.body.appendChild(target);
    opener.focus();

    const { setProps } = renderOverlay({ isOpen: true, returnFocusTo: target });
    act(() => setProps({ isOpen: false, returnFocusTo: null }));

    expect(target).toHaveFocus();
    target.remove();
  });

  it('restores focus to the opener when the parent unmounts it while open (A-S5)', async () => {
    opener.focus();
    const view = renderOverlay({ isOpen: true });
    await flushFrame();
    expect(screen.getByRole('dialog', { name: 'Overlay' })).toHaveFocus();

    act(() => view.unmount());

    expect(opener).toHaveFocus();
  });

  it('falls back to the page heading when the opener is gone after an unmount', async () => {
    const main = document.createElement('div');
    main.id = MAIN_CONTENT_ID;
    main.tabIndex = -1;
    const heading = document.createElement('h1');
    heading.textContent = 'Listings';
    main.appendChild(heading);
    document.body.appendChild(main);

    opener.focus();
    const view = renderOverlay({ isOpen: true });
    await flushFrame();
    opener.remove(); // the row that held the trigger was deleted

    act(() => view.unmount());

    expect(heading).toHaveFocus();
    main.remove();
  });

  it('falls back to the main landmark when there is no heading', () => {
    const main = document.createElement('div');
    main.id = MAIN_CONTENT_ID;
    main.tabIndex = -1;
    document.body.appendChild(main);

    opener.focus();
    const { setProps } = renderOverlay({ isOpen: true });
    opener.remove();
    act(() => setProps({ isOpen: false }));

    expect(main).toHaveFocus();
    main.remove();
  });

  it('does not take focus back on unmount when the page already moved it elsewhere', async () => {
    const elsewhere = document.createElement('input');
    document.body.appendChild(elsewhere);
    opener.focus();
    const view = renderOverlay({ isOpen: true });
    await flushFrame();
    elsewhere.focus();

    act(() => view.unmount());

    expect(elsewhere).toHaveFocus();
    elsewhere.remove();
  });

  it('does nothing on unmount when it was never open', () => {
    opener.focus();
    const view = renderOverlay({ isOpen: false });
    const other = document.createElement('button');
    document.body.appendChild(other);
    other.focus();
    act(() => view.unmount());
    expect(other).toHaveFocus();
    other.remove();
  });

  it('does not steal focus when it was never opened', () => {
    opener.focus();
    renderOverlay({ isOpen: false });
    expect(opener).toHaveFocus();
  });
});

describe('useOverlay — keyboard', () => {
  it('closes on Escape', () => {
    const { onClose } = renderOverlay({ isOpen: true });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ignores Escape when closeOnEscape is false', () => {
    const { onClose } = renderOverlay({ isOpen: true, closeOnEscape: false });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('ignores Escape while closed', () => {
    const { onClose } = renderOverlay({ isOpen: false });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('wraps Tab from the last focusable back to the first', () => {
    renderOverlay({ isOpen: true });
    const last = screen.getByRole('button', { name: 'Last' });
    const first = screen.getByRole('button', { name: 'First' });
    act(() => last.focus());

    fireEvent.keyDown(document, { key: 'Tab' });
    expect(first).toHaveFocus();
  });

  it('wraps Shift+Tab from the first focusable back to the last', () => {
    renderOverlay({ isOpen: true });
    const last = screen.getByRole('button', { name: 'Last' });
    const first = screen.getByRole('button', { name: 'First' });
    act(() => first.focus());

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
  });

  it('traps Tab even when Escape dismissal is disabled', () => {
    renderOverlay({ isOpen: true, closeOnEscape: false });
    const last = screen.getByRole('button', { name: 'Last' });
    const first = screen.getByRole('button', { name: 'First' });
    act(() => last.focus());

    fireEvent.keyDown(document, { key: 'Tab' });
    expect(first).toHaveFocus();
  });

  it('leaves Tab alone in the middle of the sequence', () => {
    renderOverlay({ isOpen: true });
    const first = screen.getByRole('button', { name: 'First' });
    act(() => first.focus());

    fireEvent.keyDown(document, { key: 'Tab' });
    expect(first).toHaveFocus();
  });
});

describe('useOverlay — scrim dismissal', () => {
  it('closes on a mousedown outside the container', () => {
    const { onClose } = renderOverlay({ isOpen: true });
    fireEvent.mouseDown(opener);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ignores a mousedown inside the container', () => {
    const { onClose } = renderOverlay({ isOpen: true });
    fireEvent.mouseDown(screen.getByRole('button', { name: 'First' }));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('ignores outside mousedown when dismissOnScrim is false', () => {
    const { onClose } = renderOverlay({ isOpen: true, dismissOnScrim: false });
    fireEvent.mouseDown(opener);
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('useOverlay — page scroll lock', () => {
  it('freezes the page while open and releases it on close', () => {
    const { setProps } = renderOverlay({ isOpen: true });
    expect(pageScrollLocked()).toBe(true);
    act(() => setProps({ isOpen: false }));
    expect(pageScrollLocked()).toBe(false);
    expect(document.documentElement.style.overflowY).toBe('');
  });

  it('releases the page when unmounted while open', () => {
    const { unmount } = renderOverlay({ isOpen: true });
    expect(pageScrollLocked()).toBe(true);
    unmount();
    expect(pageScrollLocked()).toBe(false);
  });

  it('leaves the page alone when lockScroll is false', () => {
    renderOverlay({ isOpen: true, lockScroll: false });
    expect(pageScrollLocked()).toBe(false);
  });

  it('never makes body a scroll container of its own', () => {
    // `html` is `overflow-x: clip`, so an overflow on body stays on body: the page keeps
    // scrolling and the sticky TopBar and SideNav stick to the body's box and leave the screen.
    const { setProps } = renderOverlay({ isOpen: true });
    expect(document.body.style.overflow).toBe('');
    expect(document.body.style.overflowY).toBe('');
    act(() => setProps({ isOpen: false }));
    expect(document.body.style.overflow).toBe('');
  });

  it('leaves the horizontal clip on the root untouched', () => {
    renderOverlay({ isOpen: true });
    expect(document.documentElement.style.overflow).not.toBe('hidden');
    expect(document.documentElement.style.overflowX).toBe('');
  });

  it('gives the room a classic scrollbar took back as padding, and removes it on close', () => {
    const restore = mockClassicScrollbar(15);
    try {
      const { setProps } = renderOverlay({ isOpen: true });
      expect(document.documentElement.style.paddingRight).toBe('15px');
      act(() => setProps({ isOpen: false }));
      expect(document.documentElement.style.paddingRight).toBe('');
    } finally {
      restore();
    }
  });

  it('adds no padding when hiding the scrollbar frees no room', () => {
    // Overlay scrollbars (phones, default macOS) and pages too short to scroll.
    const restore = mockClassicScrollbar(0);
    try {
      renderOverlay({ isOpen: true });
      expect(pageScrollLocked()).toBe(true);
      expect(document.documentElement.style.paddingRight).toBe('');
    } finally {
      restore();
    }
  });
});

describe('useOverlay — closing does not move the page', () => {
  /** Stand in for the browser scrolling the document to "reveal" a control it just focused. */
  function scrollOnFocus(element: HTMLElement, to: number) {
    const focus = element.focus.bind(element);
    vi.spyOn(element, 'focus').mockImplementation((options?: FocusOptions) => {
      focus(options);
      window.scrollTo(0, to);
    });
  }

  function placeAt(element: HTMLElement, top: number) {
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, top, 44, 44));
  }

  it('keeps the scroll position when focus returns to an opener that is on screen', () => {
    // A control in the sticky TopBar: the root's scroll-padding-top makes the browser scroll the
    // page when script focuses it (measured: 600px became 150px on closing the sign-in dialog).
    placeAt(opener, 14);
    opener.focus();
    window.scrollTo(0, 600);
    const { setProps } = renderOverlay({ isOpen: true });
    scrollOnFocus(opener, 150);

    act(() => setProps({ isOpen: false }));

    expect(opener).toHaveFocus();
    expect(window.scrollY).toBe(600);
  });

  it('still lets the browser scroll to an opener that is off screen', () => {
    placeAt(opener, -900);
    opener.focus();
    window.scrollTo(0, 600);
    const { setProps } = renderOverlay({ isOpen: true });
    scrollOnFocus(opener, 0);

    act(() => setProps({ isOpen: false }));

    expect(opener).toHaveFocus();
    expect(window.scrollY).toBe(0);
  });

  it('lets the page scroll to the heading it falls back to when the opener is gone', () => {
    const heading = document.createElement('h1');
    heading.textContent = 'Your Listings';
    document.body.appendChild(heading);
    placeAt(opener, 300);
    opener.focus();
    window.scrollTo(0, 600);
    const { setProps } = renderOverlay({ isOpen: true });
    opener.remove();
    scrollOnFocus(heading, 0);

    act(() => setProps({ isOpen: false }));

    expect(heading).toHaveFocus();
    expect(window.scrollY).toBe(0);
    heading.remove();
  });
});

describe('useOverlay — late callback identity', () => {
  it('uses the latest onClose without re-subscribing listeners', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { setProps } = renderOverlay({ isOpen: true, onClose: first });

    act(() => setProps({ onClose: second }));
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});

// A dialog whose LAST tabbable child is disabled — the shape that let Tab escape ship-modal,
// whose submit button renders `disabled` until both fields are filled.
function OverlayWithDisabledLast(props: UseOverlayOptions) {
  const { containerRef } = useOverlay<HTMLDivElement>(props);
  return React.createElement(
    'div',
    { ref: containerRef, tabIndex: -1, role: 'dialog', 'aria-label': 'Disabled-last' },
    React.createElement('button', { key: 'a' }, 'Alpha'),
    React.createElement('button', { key: 'b' }, 'Beta'),
    React.createElement('button', { key: 'c', disabled: true }, 'Submit'),
  );
}

/** Two overlays nested the way OrderDetailPanel opens a ConfirmationDialog inside a SlidePanel. */
function NestedOverlays({
  innerOpen,
  onOuterClose,
  onInnerClose,
  lockScroll = true,
}: {
  innerOpen: boolean;
  onOuterClose: () => void;
  onInnerClose: () => void;
  lockScroll?: boolean;
}) {
  const outer = useOverlay<HTMLDivElement>({ isOpen: true, onClose: onOuterClose, lockScroll });
  const inner = useOverlay<HTMLDivElement>({
    isOpen: innerOpen,
    onClose: onInnerClose,
    lockScroll,
  });
  return React.createElement(
    React.Fragment,
    null,
    React.createElement(
      'div',
      { ref: outer.containerRef, tabIndex: -1, role: 'dialog', 'aria-label': 'Panel' },
      React.createElement('button', null, 'Panel button'),
    ),
    innerOpen
      ? React.createElement(
          'div',
          { ref: inner.containerRef, tabIndex: -1, role: 'dialog', 'aria-label': 'Dialog' },
          React.createElement('button', null, 'Confirm & release funds'),
        )
      : null,
  );
}

function renderNested(lockScroll = true) {
  const onOuterClose = vi.fn();
  const onInnerClose = vi.fn();
  const view = render(
    React.createElement(NestedOverlays, {
      innerOpen: false,
      onOuterClose,
      onInnerClose,
      lockScroll,
    }),
  );
  const setInner = (innerOpen: boolean) =>
    act(() =>
      view.rerender(
        React.createElement(NestedOverlays, { innerOpen, onOuterClose, onInnerClose, lockScroll }),
      ),
    );
  return { ...view, onOuterClose, onInnerClose, setInner };
}

describe('useOverlay — nested overlays answer as a stack', () => {
  it('does not dismiss the outer panel when a nested dialog is clicked', () => {
    // The escrow regression: mousedown on "Confirm & release funds" is outside the PANEL's
    // container, so before the stack existed the panel closed and tore the dialog down mid-decision.
    const { onOuterClose, onInnerClose, setInner } = renderNested();
    setInner(true);

    fireEvent.mouseDown(screen.getByRole('button', { name: 'Confirm & release funds' }));

    expect(onOuterClose).not.toHaveBeenCalled();
    expect(onInnerClose).not.toHaveBeenCalled();
  });

  it('routes an outside mousedown to the innermost overlay only', () => {
    const { onOuterClose, onInnerClose, setInner } = renderNested();
    setInner(true);

    fireEvent.mouseDown(opener);

    expect(onInnerClose).toHaveBeenCalledTimes(1);
    expect(onOuterClose).not.toHaveBeenCalled();
  });

  it('closes one layer per Escape rather than every layer at once', () => {
    const { onOuterClose, onInnerClose, setInner } = renderNested();
    setInner(true);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onInnerClose).toHaveBeenCalledTimes(1);
    expect(onOuterClose).not.toHaveBeenCalled();
  });

  it('hands topmost back to the outer overlay once the inner one closes', () => {
    const { onOuterClose, setInner } = renderNested();
    setInner(true);
    setInner(false);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onOuterClose).toHaveBeenCalledTimes(1);
  });

  it('keeps the page frozen when an inner overlay closes under an open outer one', () => {
    const { setInner } = renderNested();
    expect(pageScrollLocked()).toBe(true);
    setInner(true);
    setInner(false);
    // A naive set/unset released the page here, leaving the panel open over a scrolling page.
    expect(pageScrollLocked()).toBe(true);
  });

  it('releases the page only when the last overlay closes', () => {
    const { setInner, unmount } = renderNested();
    setInner(true);
    expect(pageScrollLocked()).toBe(true);
    setInner(false);
    expect(pageScrollLocked()).toBe(true);
    unmount();
    expect(pageScrollLocked()).toBe(false);
  });

  it('measures the scrollbar once, so a nested overlay does not double the padding', () => {
    const restore = mockClassicScrollbar(15);
    try {
      const { setInner, unmount } = renderNested();
      setInner(true);
      expect(document.documentElement.style.paddingRight).toBe('15px');
      setInner(false);
      expect(document.documentElement.style.paddingRight).toBe('15px');
      unmount();
      expect(document.documentElement.style.paddingRight).toBe('');
    } finally {
      restore();
    }
  });
});

describe('useOverlay — the focus trap skips unfocusable controls', () => {
  it('wraps from the last ENABLED control when the final control is disabled', () => {
    render(React.createElement(OverlayWithDisabledLast, { isOpen: true, onClose: vi.fn() }));
    const alpha = screen.getByRole('button', { name: 'Alpha' });
    const beta = screen.getByRole('button', { name: 'Beta' });
    act(() => beta.focus());

    fireEvent.keyDown(document, { key: 'Tab' });

    // Before the fix `lastElement` was the disabled Submit, which activeElement can never equal,
    // so the wrap never fired and Tab left the dialog entirely.
    expect(alpha).toHaveFocus();
  });

  it('wraps Shift+Tab back to the last ENABLED control, never the disabled one', () => {
    render(React.createElement(OverlayWithDisabledLast, { isOpen: true, onClose: vi.fn() }));
    const alpha = screen.getByRole('button', { name: 'Alpha' });
    const beta = screen.getByRole('button', { name: 'Beta' });
    act(() => alpha.focus());

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(beta).toHaveFocus();
  });
});
