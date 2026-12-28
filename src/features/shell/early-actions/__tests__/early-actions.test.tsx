/// <reference types="@testing-library/jest-dom" />
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { EARLY_ACTION_MAX_AGE_MS, EARLY_ACTION_SCRIPT } from '../capture-script';
import { takeEarlyAction, useEarlyAction } from '../use-early-action';

/*
 * The capture script runs in the document head, before any of the app's JavaScript. These tests
 * run the exact string the server inlines, against server-rendered markup, then mount the island
 * that should replay the tap.
 */

type EarlyWindow = Window & { __nessiEarly?: unknown };

function installScript() {
  delete (window as EarlyWindow).__nessiEarly;
  // The same text the root document inlines.
  new Function(EARLY_ACTION_SCRIPT)();
}

function serverButton(key: string, label: string) {
  const host = document.createElement('div');
  host.innerHTML = `<button type="button" data-early-action="${key}">${label}</button>`;
  document.body.appendChild(host);
  return host.querySelector('button') as HTMLButtonElement;
}

function Island({ actionKey, onReplay }: { actionKey: string; onReplay: () => void }) {
  const { earlyActionProps } = useEarlyAction(actionKey, onReplay);
  return (
    <button type="button" {...earlyActionProps}>
      Make an Offer
    </button>
  );
}

describe('early actions: taps made before the page is interactive', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));
    window.history.replaceState(null, '', '/listing/abc');
    installScript();
  });
  afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  it('marks the tapped control pressed at once', () => {
    const button = serverButton('make-offer:abc', 'Make an Offer');
    button.click();
    expect(button).toHaveAttribute('data-early-pressed', 'true');
  });

  it('replays the tap exactly once when the island mounts', () => {
    serverButton('make-offer:abc', 'Make an Offer').click();
    const replay = vi.fn();
    render(<Island actionKey="make-offer:abc" onReplay={replay} />);
    expect(replay).toHaveBeenCalledTimes(1);

    // A second island with the same key (a remount) finds nothing left to replay.
    cleanup();
    render(<Island actionKey="make-offer:abc" onReplay={replay} />);
    expect(replay).toHaveBeenCalledTimes(1);
  });

  it('does not replay for a different control', () => {
    serverButton('add-to-cart:abc', 'Add to cart').click();
    const replay = vi.fn();
    render(<Island actionKey="make-offer:abc" onReplay={replay} />);
    expect(replay).not.toHaveBeenCalled();
  });

  it('never replays a tap older than the limit, and drops its pressed look', () => {
    const button = serverButton('make-offer:abc', 'Make an Offer');
    button.click();
    act(() => {
      vi.advanceTimersByTime(EARLY_ACTION_MAX_AGE_MS + 1);
    });
    expect(button).not.toHaveAttribute('data-early-pressed');
    const replay = vi.fn();
    render(<Island actionKey="make-offer:abc" onReplay={replay} />);
    expect(replay).not.toHaveBeenCalled();
  });

  it('is superseded when the shopper taps something else afterwards', () => {
    const offer = serverButton('make-offer:abc', 'Make an Offer');
    offer.click();
    const other = document.createElement('a');
    other.href = '#';
    other.textContent = 'Home';
    document.body.appendChild(other);
    other.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

    expect(offer).not.toHaveAttribute('data-early-pressed');
    const replay = vi.fn();
    render(<Island actionKey="make-offer:abc" onReplay={replay} />);
    expect(replay).not.toHaveBeenCalled();
  });

  it('keeps only the latest early tap', () => {
    serverButton('make-offer:abc', 'Make an Offer').click();
    serverButton('add-to-cart:abc', 'Add to cart').click();
    expect(takeEarlyAction('make-offer:abc')).toBe(false);
  });

  it('adds to cart once when the shopper taps twice before the page is ready', () => {
    const button = serverButton('add-to-cart:abc', 'Add to cart');
    button.click();
    button.click();
    const replay = vi.fn();
    render(<Island actionKey="add-to-cart:abc" onReplay={replay} />);
    expect(replay).toHaveBeenCalledTimes(1);
  });

  it('is not replayed on another page', () => {
    serverButton('make-offer:abc', 'Make an Offer').click();
    window.history.replaceState(null, '', '/listing/other');
    const replay = vi.fn();
    render(<Island actionKey="make-offer:abc" onReplay={replay} />);
    expect(replay).not.toHaveBeenCalled();
  });

  it('is cleared when the page is left, and when it comes back from the back-forward cache', () => {
    const button = serverButton('make-offer:abc', 'Make an Offer');
    button.click();
    window.dispatchEvent(new Event('pagehide'));
    expect(takeEarlyAction('make-offer:abc')).toBe(false);

    button.click();
    const restored = new Event('pageshow') as Event & { persisted?: boolean };
    Object.defineProperty(restored, 'persisted', { value: true });
    window.dispatchEvent(restored);
    expect(button).not.toHaveAttribute('data-early-pressed');
    expect(takeEarlyAction('make-offer:abc')).toBe(false);
  });

  it('captures keyboard activation (Enter or Space on the focused control) the same way', () => {
    const button = serverButton('make-offer:abc', 'Make an Offer');
    button.focus();
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(button).toHaveAttribute('data-early-pressed', 'true');
    const replay = vi.fn();
    render(<Island actionKey="make-offer:abc" onReplay={replay} />);
    expect(replay).toHaveBeenCalledTimes(1);
  });

  it('ignores names outside the allowed list', () => {
    const button = serverButton('delete-listing:abc', 'Delete');
    button.click();
    expect(button).not.toHaveAttribute('data-early-pressed');
    expect(takeEarlyAction('delete-listing:abc')).toBe(false);
  });

  it('marks the control only in the server paint, never once the island is interactive', () => {
    const html = renderToString(<Island actionKey="make-offer:abc" onReplay={() => {}} />);
    expect(html).toContain('data-early-action="make-offer:abc"');
    const { getByRole } = render(<Island actionKey="make-offer:abc" onReplay={() => {}} />);
    expect(getByRole('button')).not.toHaveAttribute('data-early-action');
  });

  it('does nothing without the capture script', () => {
    delete (window as EarlyWindow).__nessiEarly;
    const replay = vi.fn();
    render(<Island actionKey="make-offer:abc" onReplay={replay} />);
    expect(replay).not.toHaveBeenCalled();
  });
});
