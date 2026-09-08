/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import Reveal from '../index';

function mockObserver(behavior: 'never-fires' | 'fires') {
  // A real constructor: the component calls `new IntersectionObserver(...)`, which an arrow
  // function cannot satisfy.
  class FakeObserver {
    private cb: IntersectionObserverCallback;
    constructor(cb: IntersectionObserverCallback) {
      this.cb = cb;
    }
    observe() {
      if (behavior === 'fires') {
        this.cb([{ isIntersecting: true } as IntersectionObserverEntry], this as never);
      }
    }
    disconnect() {}
    unobserve() {}
  }
  vi.stubGlobal('IntersectionObserver', FakeObserver);
}

beforeEach(() => {
  cleanup();
  // Place the element below the fold so it is a genuine reveal candidate.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    top: 5000,
    bottom: 5200,
    left: 0,
    right: 0,
    width: 0,
    height: 200,
    x: 0,
    y: 5000,
    toJSON: () => ({}),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Reveal', () => {
  it('renders its children visible when there is no IntersectionObserver at all', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    render(
      <Reveal>
        <p>Below the fold</p>
      </Reveal>,
    );
    // 'shown', never 'ready' — content must not be left hidden when the API is missing.
    expect(screen.getByText('Below the fold').closest('[data-reveal]')).toHaveAttribute(
      'data-reveal',
      'shown',
    );
  });

  it('hides below-fold content only while the observer has not fired', () => {
    mockObserver('never-fires');
    render(
      <Reveal>
        <p>Pending</p>
      </Reveal>,
    );
    // Hidden only because script is present and the element is genuinely off screen.
    expect(screen.getByText('Pending').closest('[data-reveal]')).toHaveAttribute(
      'data-reveal',
      'ready',
    );
  });

  it('reveals below-fold content once the observer reports it intersecting', () => {
    mockObserver('fires');
    render(
      <Reveal>
        <p>Arrived</p>
      </Reveal>,
    );
    expect(screen.getByText('Arrived').closest('[data-reveal]')).toHaveAttribute(
      'data-reveal',
      'shown',
    );
  });

  it('does not hide content that is already on screen', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 10,
      bottom: 210,
      left: 0,
      right: 0,
      width: 0,
      height: 200,
      x: 0,
      y: 10,
      toJSON: () => ({}),
    });
    mockObserver('never-fires');
    render(
      <Reveal>
        <p>Above the fold</p>
      </Reveal>,
    );
    // Measured before paint, so it is never hidden and cannot flash.
    expect(screen.getByText('Above the fold').closest('[data-reveal]')).toHaveAttribute(
      'data-reveal',
      'shown',
    );
  });

  it('asks whether the element is below the fold, not whether it is on screen', () => {
    // The regression this guards: an observer fires on threshold crossings, so jumping to the end
    // of a page takes an element from below the viewport to above it without ever intersecting,
    // and the content stays hidden permanently. Extending the root upward makes "already scrolled
    // past" count as revealed.
    const seen: IntersectionObserverInit[] = [];
    class CapturingObserver {
      constructor(_cb: IntersectionObserverCallback, init?: IntersectionObserverInit) {
        seen.push(init ?? {});
      }
      observe() {}
      disconnect() {}
      unobserve() {}
    }
    vi.stubGlobal('IntersectionObserver', CapturingObserver);

    render(
      <Reveal>
        <p>Below</p>
      </Reveal>,
    );

    expect(seen).toHaveLength(1);
    const top = String(seen[0].rootMargin).split(' ')[0];
    expect(parseInt(top, 10)).toBeGreaterThan(1000);
  });

  it('caps the stagger so a long list does not crawl', () => {
    mockObserver('fires');
    render(
      <Reveal index={40}>
        <p>Late item</p>
      </Reveal>,
    );
    const el = screen.getByText('Late item').closest('[data-reveal]') as HTMLElement;
    expect(el.style.getPropertyValue('--reveal-index')).toBe('6');
  });
});
