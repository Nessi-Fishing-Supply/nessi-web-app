/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

const seen = vi.hoisted(() => ({ prefetch: [] as unknown[] }));
vi.mock('next/link', () => ({
  default: ({ prefetch, href, children, ...rest }: Record<string, any>) => {
    seen.prefetch.push(prefetch);
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    );
  },
}));

import IntentLink from '../index';

beforeEach(() => {
  cleanup();
  seen.prefetch = [];
});

describe('IntentLink', () => {
  it('does not prefetch on sight', () => {
    render(<IntentLink href="/listing/1">Reel</IntentLink>);
    expect(seen.prefetch.at(-1)).toBe(false);
  });

  it.each([
    ['pointer enter', (el: HTMLElement) => fireEvent.mouseEnter(el)],
    ['focus', (el: HTMLElement) => fireEvent.focus(el)],
    ['touch', (el: HTMLElement) => fireEvent.touchStart(el)],
  ])('restores the default prefetch on %s', (_, act) => {
    render(<IntentLink href="/listing/1">Reel</IntentLink>);
    act(screen.getByRole('link', { name: 'Reel' }));
    expect(seen.prefetch.at(-1)).toBeNull();
  });

  it('still runs the caller’s own handlers and keeps the markup', () => {
    const onFocus = vi.fn();
    render(
      <IntentLink href="/listing/1" onFocus={onFocus}>
        Reel
      </IntentLink>,
    );
    const link = screen.getByRole('link', { name: 'Reel' });
    fireEvent.focus(link);
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(link).toHaveAttribute('href', '/listing/1');
  });
});
