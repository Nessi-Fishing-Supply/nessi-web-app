'use client';

import { useCallback, useEffect, useRef, type KeyboardEvent, type RefObject } from 'react';
import { OVERLAY_FOCUSABLE_SELECTOR } from '@/features/shared/hooks/use-overlay';

/**
 * The menu-button pattern (WAI-ARIA APG), shared by every `role="menu"` in the app: the message
 * composer's "+" menu, the shop member ⋮ menu and the conversation header's ⋮ menu (audit A-S7,
 * A-M5). Each of those has its own markup and positioning, so this is a hook rather than a
 * component; it owns only the behavior a `menu` role promises:
 *
 * - opening moves focus to the first item (or the last, when opened with ArrowUp);
 * - ArrowDown / ArrowUp move between items and wrap, Home / End jump to the ends, and a printable
 *   character moves to the next item starting with it (typeahead);
 * - Escape closes and returns focus to the trigger;
 * - Tab closes and moves on from the trigger, so a portaled menu never sends focus to `<body>`;
 * - a pointer press outside, or focus leaving for somewhere else, closes it.
 *
 * Items are `[role="menuitem"]` elements inside `menuRef`; disabled ones are skipped. They are
 * taken out of the Tab order here, so a consumer only has to render them.
 */
export interface UseMenuOptions {
  isOpen: boolean;
  /** Open or close the menu. Called with `false` on Escape, Tab, an outside press or blur. */
  onOpenChange: (open: boolean) => void;
}

export interface UseMenuResult<TTrigger extends HTMLElement, TMenu extends HTMLElement> {
  triggerRef: RefObject<TTrigger | null>;
  menuRef: RefObject<TMenu | null>;
  /** Spread on the trigger: ArrowDown / ArrowUp open the menu from the keyboard. */
  onTriggerKeyDown: (event: KeyboardEvent<TTrigger>) => void;
  /** Spread on the `role="menu"` element. */
  onMenuKeyDown: (event: KeyboardEvent<TMenu>) => void;
  /** Close and return focus to the trigger — call after an item's action when it keeps the page. */
  closeAndFocusTrigger: () => void;
}

const ITEM_SELECTOR = '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]';

function enabledItems(menu: HTMLElement | null): HTMLElement[] {
  if (!menu) return [];
  return [...menu.querySelectorAll<HTMLElement>(ITEM_SELECTOR)].filter(
    (item) => !item.hasAttribute('disabled') && item.getAttribute('aria-disabled') !== 'true',
  );
}

/**
 * Focus the first element after `from` in document order (outside `exclude`) that actually takes
 * focus. Candidates that are hidden refuse focus, so the loop keeps going; returns false when
 * nothing after `from` took it.
 */
function focusNextTabbable(from: HTMLElement, exclude: HTMLElement | null): boolean {
  const all = [...document.querySelectorAll<HTMLElement>(OVERLAY_FOCUSABLE_SELECTOR)].filter(
    (el) => !exclude?.contains(el),
  );
  for (const candidate of all.slice(all.indexOf(from) + 1)) {
    candidate.focus();
    if (document.activeElement === candidate) return true;
  }
  return false;
}

export function useMenu<
  TTrigger extends HTMLElement = HTMLButtonElement,
  TMenu extends HTMLElement = HTMLDivElement,
>({ isOpen, onOpenChange }: UseMenuOptions): UseMenuResult<TTrigger, TMenu> {
  const triggerRef = useRef<TTrigger | null>(null);
  const menuRef = useRef<TMenu | null>(null);
  const openWith = useRef<'first' | 'last'>('first');
  const onOpenChangeRef = useRef(onOpenChange);
  const typeahead = useRef({ text: '', at: 0 });

  useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  }, [onOpenChange]);

  const closeAndFocusTrigger = useCallback(() => {
    onOpenChangeRef.current(false);
    triggerRef.current?.focus();
  }, []);

  // Move focus in on open. A frame later, so a portaled menu has mounted and been positioned.
  useEffect(() => {
    if (!isOpen) return;
    const frame = requestAnimationFrame(() => {
      const items = enabledItems(menuRef.current);
      items.forEach((item) => item.setAttribute('tabindex', '-1'));
      const target = openWith.current === 'last' ? items[items.length - 1] : items[0];
      openWith.current = 'first';
      target?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  // Close on a press outside the menu and its trigger, or on focus moving somewhere else.
  useEffect(() => {
    if (!isOpen) return;
    const inside = (node: Node | null) =>
      !!node && (!!menuRef.current?.contains(node) || !!triggerRef.current?.contains(node));
    function onPointerDown(event: MouseEvent) {
      if (!inside(event.target as Node)) onOpenChangeRef.current(false);
    }
    function onFocusIn(event: FocusEvent) {
      if (!inside(event.target as Node)) onOpenChangeRef.current(false);
    }
    // Escape from anywhere while open (focus still on the trigger, say). Escape inside the menu is
    // handled by onMenuKeyDown, which stops it before it gets here.
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key !== 'Escape') return;
      onOpenChangeRef.current(false);
      triggerRef.current?.focus();
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const onTriggerKeyDown = useCallback(
    (event: KeyboardEvent<TTrigger>) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      openWith.current = event.key === 'ArrowUp' ? 'last' : 'first';
      if (!isOpen) {
        onOpenChangeRef.current(true);
      } else {
        const items = enabledItems(menuRef.current);
        (event.key === 'ArrowUp' ? items[items.length - 1] : items[0])?.focus();
      }
    },
    [isOpen],
  );

  const onMenuKeyDown = useCallback(
    (event: KeyboardEvent<TMenu>) => {
      const items = enabledItems(menuRef.current);
      const current = items.indexOf(document.activeElement as HTMLElement);
      const focusAt = (index: number) => {
        if (items.length === 0) return;
        items[(index + items.length) % items.length].focus();
      };

      switch (event.key) {
        case 'ArrowDown':
          event.preventDefault();
          focusAt(current + 1);
          return;
        case 'ArrowUp':
          event.preventDefault();
          focusAt(current === -1 ? items.length - 1 : current - 1);
          return;
        case 'Home':
          event.preventDefault();
          focusAt(0);
          return;
        case 'End':
          event.preventDefault();
          focusAt(items.length - 1);
          return;
        case 'Escape':
          event.preventDefault();
          event.stopPropagation();
          closeAndFocusTrigger();
          return;
        case 'Tab': {
          // Close, and carry on from the trigger rather than from wherever the menu is portaled.
          const trigger = triggerRef.current;
          if (!trigger) {
            onOpenChangeRef.current(false);
            return;
          }
          event.preventDefault();
          onOpenChangeRef.current(false);
          if (event.shiftKey || !focusNextTabbable(trigger, menuRef.current)) trigger.focus();
          return;
        }
        default:
          break;
      }

      // Typeahead: a printable character moves to the next item whose label starts with what has
      // been typed in the last half second.
      if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const now = Date.now();
        const state = typeahead.current;
        state.text =
          now - state.at > 500 ? event.key.toLowerCase() : state.text + event.key.toLowerCase();
        state.at = now;
        const ordered = [...items.slice(current + 1), ...items.slice(0, current + 1)];
        const match = ordered.find((item) =>
          (item.textContent ?? '').trim().toLowerCase().startsWith(state.text),
        );
        if (match) {
          event.preventDefault();
          match.focus();
        }
      }
    },
    [closeAndFocusTrigger],
  );

  return { triggerRef, menuRef, onTriggerKeyDown, onMenuKeyDown, closeAndFocusTrigger };
}
