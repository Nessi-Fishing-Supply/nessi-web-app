/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import ConditionBadge from '../index';
import { CONDITION_TIERS } from '@/features/listings/constants/condition';

beforeEach(() => {
  cleanup();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const toRect = ({ left, top, width, height }: Box) =>
  ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
  }) as DOMRect;

/**
 * happy-dom lays nothing out: every rect is zero. Say where the badge is and how large the panel
 * came out. Returns the badge's box, which a test may move before firing a scroll.
 */
function layout(badge: Box, panel: { width: number; height: number }) {
  const box = { ...badge };
  const isPanel = (element: HTMLElement) => element.getAttribute('role') === 'tooltip';
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    return toRect(this.tagName === 'BUTTON' ? box : { left: 0, top: 0, width: 0, height: 0 });
  });
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return isPanel(this) ? panel.height : 0;
  });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return isPanel(this) ? panel.width : 0;
  });
  return box;
}

describe('ConditionBadge', () => {
  it('names the tier and says the button explains it', () => {
    render(<ConditionBadge condition="like_new" />);
    expect(screen.getByRole('button', { name: 'Like New, what this means' })).toBeInTheDocument();
  });

  it('uses the long label in its name where the chip shows a short one', () => {
    render(<ConditionBadge condition="poor" />);
    const badge = screen.getByRole('button', { name: 'Poor / For Parts, what this means' });
    expect(badge).toHaveTextContent('For Parts');
  });

  it('says whether the explanation is showing', () => {
    render(<ConditionBadge condition="good" />);
    const badge = screen.getByRole('button');
    expect(badge).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(badge);
    expect(badge).toHaveAttribute('aria-expanded', 'true');

    fireEvent.keyDown(badge, { key: 'Escape' });
    expect(badge).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens the tooltip on click and wires aria-describedby to it', () => {
    render(<ConditionBadge condition="poor" />);
    const badge = screen.getByRole('button');
    expect(badge).not.toHaveAttribute('aria-describedby');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    fireEvent.click(badge);

    const tooltip = screen.getByRole('tooltip');
    expect(tooltip).toBeInTheDocument();
    expect(badge.getAttribute('aria-describedby')).toBe(tooltip.getAttribute('id'));
  });

  it('closes the tooltip on a second click', () => {
    render(<ConditionBadge condition="poor" />);
    const badge = screen.getByRole('button');

    fireEvent.click(badge);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    fireEvent.click(badge);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('opens the tooltip on hover and closes it shortly after the pointer leaves', () => {
    vi.useFakeTimers();
    render(<ConditionBadge condition="new_with_tags" />);
    const badge = screen.getByRole('button');

    fireEvent.mouseEnter(badge);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    fireEvent.mouseLeave(badge);
    act(() => vi.advanceTimersByTime(300));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it('stays open while the pointer moves from the badge onto the tooltip (A-M6, 1.4.13)', () => {
    vi.useFakeTimers();
    render(<ConditionBadge condition="good" />);
    const badge = screen.getByRole('button');

    fireEvent.mouseEnter(badge);
    fireEvent.mouseLeave(badge);
    fireEvent.mouseEnter(screen.getByRole('tooltip'));
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('closes on Escape and keeps focus on the badge (A-M6)', () => {
    render(<ConditionBadge condition="fair" />);
    const badge = screen.getByRole('button');
    badge.focus();
    fireEvent.click(badge);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    fireEvent.keyDown(badge, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    expect(badge).toHaveFocus();
  });

  it('closes on a press anywhere else, but not on a press on the description itself', () => {
    render(
      <div>
        <ConditionBadge condition="good" />
        <p>Elsewhere</p>
      </div>,
    );
    fireEvent.click(screen.getByRole('button'));

    fireEvent.mouseDown(screen.getByRole('tooltip'));
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole('button'));
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByText('Elsewhere'));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('closes on Escape wherever focus is, when it was opened by hover', () => {
    render(
      <div>
        <ConditionBadge condition="good" />
        <input aria-label="Search" />
      </div>,
    );
    const field = screen.getByRole('textbox');
    field.focus();
    fireEvent.mouseEnter(screen.getByRole('button'));
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    fireEvent.keyDown(field, { key: 'Escape' });

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    // Dismissing a hover description does not take focus from where the person was typing.
    expect(field).toHaveFocus();
  });

  // The panel used to be an absolutely positioned child of the badge, so the listing card's photo
  // well (overflow: hidden) and a phone's scroll rows cut it off.
  describe('the description panel escapes whatever clips the badge', () => {
    it('renders on the body, not inside the badge or any ancestor of it', () => {
      const { container } = render(
        <div data-clips style={{ overflow: 'hidden' }}>
          <ConditionBadge condition="new_with_tags" />
        </div>,
      );
      fireEvent.mouseEnter(screen.getByRole('button'));

      const panel = screen.getByRole('tooltip');
      expect(panel.parentElement).toBe(document.body);
      expect(container.contains(panel)).toBe(false);
      expect(panel.closest('[data-clips]')).toBeNull();
      // Still the badge's description, across the portal.
      expect(screen.getByRole('button').getAttribute('aria-describedby')).toBe(panel.id);
    });

    it('is removed from the body when it closes and when the badge unmounts', () => {
      const { unmount } = render(<ConditionBadge condition="good" />);
      const badge = screen.getByRole('button');

      fireEvent.click(badge);
      fireEvent.click(badge);
      expect(document.body.querySelector('[role="tooltip"]')).toBeNull();

      fireEvent.click(badge);
      unmount();
      expect(document.body.querySelector('[role="tooltip"]')).toBeNull();
    });

    it('sits above the badge, centered on it, when there is room', () => {
      layout({ left: 300, top: 400, width: 60, height: 22 }, { width: 200, height: 80 });
      render(<ConditionBadge condition="good" />);
      fireEvent.click(screen.getByRole('button'));

      const panel = screen.getByRole('tooltip');
      expect(panel.dataset.side).toBe('top');
      // The badge's center; the stylesheet centers the panel on it.
      expect(panel.style.left).toBe('330px');
      // 400 (badge top) - 8 (gap) - 80 (panel height).
      expect(panel.style.top).toBe('312px');
      expect(panel.style.getPropertyValue('--popover-shift')).toBe('0px');
    });

    it('drops below the badge near the top of the viewport', () => {
      layout({ left: 300, top: 40, width: 60, height: 22 }, { width: 200, height: 80 });
      render(<ConditionBadge condition="good" />);
      fireEvent.click(screen.getByRole('button'));

      const panel = screen.getByRole('tooltip');
      expect(panel.dataset.side).toBe('bottom');
      // 62 (badge bottom) + 8 (gap).
      expect(panel.style.top).toBe('70px');
    });

    it('nudges itself back inside the viewport when the badge is near an edge', () => {
      // A badge 8px from the left edge: the centered panel would start 62px off-screen.
      layout({ left: 8, top: 400, width: 60, height: 22 }, { width: 200, height: 80 });
      const { unmount } = render(<ConditionBadge condition="good" />);
      fireEvent.click(screen.getByRole('button'));
      // 8 (margin) - (-62).
      expect(screen.getByRole('tooltip').style.getPropertyValue('--popover-shift')).toBe('70px');
      unmount();
      vi.restoreAllMocks();

      // And off the right edge: the panel's right edge would be 30px past the 8px margin.
      const right = window.innerWidth + 22;
      layout({ left: right - 130, top: 400, width: 60, height: 22 }, { width: 200, height: 80 });
      render(<ConditionBadge condition="good" />);
      fireEvent.click(screen.getByRole('button'));
      expect(screen.getByRole('tooltip').style.getPropertyValue('--popover-shift')).toBe('-30px');
    });

    it('follows the badge when something scrolls, and when the window resizes', () => {
      const box = layout(
        { left: 300, top: 400, width: 60, height: 22 },
        { width: 200, height: 80 },
      );
      render(<ConditionBadge condition="good" />);
      fireEvent.click(screen.getByRole('button'));
      const panel = screen.getByRole('tooltip');

      box.top = 250;
      fireEvent.scroll(document);
      expect(panel.style.top).toBe('162px');

      box.left = 500;
      fireEvent(window, new Event('resize'));
      expect(panel.style.left).toBe('530px');
    });

    it('closes once the badge has scrolled out of the viewport', () => {
      const box = layout(
        { left: 300, top: 400, width: 60, height: 22 },
        { width: 200, height: 80 },
      );
      render(<ConditionBadge condition="good" />);
      fireEvent.click(screen.getByRole('button'));

      box.top = -200;
      fireEvent.scroll(document);

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('closes once its card is scrolled out of the row it sits in', () => {
      const box = layout(
        { left: 300, top: 400, width: 60, height: 22 },
        { width: 200, height: 80 },
      );
      const { container } = render(
        <div data-row>
          <ConditionBadge condition="good" />
        </div>,
      );
      const row = container.querySelector<HTMLElement>('[data-row]')!;
      row.getBoundingClientRect = () => toRect({ left: 16, top: 300, width: 358, height: 300 });
      fireEvent.click(screen.getByRole('button'));

      // Still inside the row: it follows.
      box.left = 200;
      fireEvent.scroll(row);
      expect(screen.getByRole('tooltip').style.left).toBe('230px');

      // Past the row's left edge, though still inside the viewport: the row clips it away.
      box.left = -40;
      fireEvent.scroll(row);
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });
  });

  // Every dialog in the app (`useOverlay`) closes on Escape and on a press outside itself, both
  // heard on the document. The panel is on the body, outside the dialog in the document, so
  // without care each of those would close the dialog the badge sits in.
  describe('inside a dialog', () => {
    function renderInDialog() {
      const closeDialog = vi.fn();
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') closeDialog('escape');
      };
      const onMouseDown = (event: MouseEvent) => {
        const dialog = document.querySelector('[role="dialog"]');
        if (dialog && !dialog.contains(event.target as Node)) closeDialog('outside press');
      };
      document.addEventListener('keydown', onKeyDown);
      document.addEventListener('mousedown', onMouseDown);
      const view = render(
        <div role="dialog" aria-modal="true" aria-label="Offer">
          <ConditionBadge condition="like_new" />
          <button type="button">Send offer</button>
        </div>,
      );
      return {
        closeDialog,
        stop() {
          document.removeEventListener('keydown', onKeyDown);
          document.removeEventListener('mousedown', onMouseDown);
          view.unmount();
        },
      };
    }

    it('Escape closes the description and leaves the dialog open', () => {
      const { closeDialog, stop } = renderInDialog();
      const badge = screen.getByRole('button', { name: 'Like New, what this means' });
      badge.focus();
      fireEvent.click(badge);

      fireEvent.keyDown(badge, { key: 'Escape' });

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
      expect(closeDialog).not.toHaveBeenCalled();
      expect(badge).toHaveFocus();

      // With the description closed, Escape is the dialog's again.
      fireEvent.keyDown(badge, { key: 'Escape' });
      expect(closeDialog).toHaveBeenCalledWith('escape');
      stop();
    });

    it('a press on the description is not a press outside the dialog', () => {
      const { closeDialog, stop } = renderInDialog();
      fireEvent.click(screen.getByRole('button', { name: 'Like New, what this means' }));

      fireEvent.mouseDown(screen.getByRole('tooltip'));

      expect(closeDialog).not.toHaveBeenCalled();
      expect(screen.getByRole('tooltip')).toBeInTheDocument();
      stop();
    });

    it('adds nothing focusable, so a focus trap has nothing new to walk into', () => {
      const { stop } = renderInDialog();
      fireEvent.click(screen.getByRole('button', { name: 'Like New, what this means' }));

      const panel = screen.getByRole('tooltip');
      expect(panel.querySelectorAll('a, button, input, select, textarea, [tabindex]')).toHaveLength(
        0,
      );
      stop();
    });
  });

  it('renders nothing for a condition with no tier', () => {
    const { container } = render(
      <ConditionBadge condition={'not_a_condition' as (typeof CONDITION_TIERS)[number]['value']} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
