/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { SnapTrack, SnapSlide, useSnapCarousel } from '../index';

// happy-dom has no layout: every slide is "400px" wide here, and `scrollTo` is recorded rather
// than performed, so these tests drive the hook the way a browser would and read what it asked for.
const WIDTH = 400;
let scrollCalls: ScrollToOptions[];
const nativeScrollTo = HTMLElement.prototype.scrollTo;
let frames: FrameRequestCallback[];

/** A scroll as the browser reports it: the offset moves, a scroll event fires, a frame runs. */
function scrollTrack(track: HTMLElement, left: number) {
  track.scrollLeft = left;
  fireEvent.scroll(track);
  const pending = frames;
  frames = [];
  pending.forEach((callback) => callback(0));
}

beforeEach(() => {
  scrollCalls = [];
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(WIDTH);
  HTMLElement.prototype.scrollTo = function scrollTo(options?: ScrollToOptions | number) {
    if (typeof options === 'object') scrollCalls.push(options);
  } as HTMLElement['scrollTo'];
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
  frames = [];
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
});

afterEach(() => {
  cleanup();
  HTMLElement.prototype.scrollTo = nativeScrollTo;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const onSlideClick = vi.fn();

function Harness({ count = 4, loop = false, initialIndex = 0 }) {
  const { setTrack, onKeyDown, index, prev, next } = useSnapCarousel({ count, loop, initialIndex });
  return (
    <div>
      <SnapTrack ref={setTrack} data-testid="track" tabIndex={0} onKeyDown={onKeyDown}>
        {Array.from({ length: count }, (_, i) => (
          <SnapSlide key={i}>
            <button type="button" onClick={() => onSlideClick(i)}>
              slide {i}
            </button>
          </SnapSlide>
        ))}
      </SnapTrack>
      <output>{index}</output>
      <button type="button" onClick={prev}>
        prev
      </button>
      <button type="button" onClick={next}>
        next
      </button>
    </div>
  );
}

const shown = () => screen.getByRole('status').textContent;

describe('useSnapCarousel', () => {
  it('starts on the initial index and scrolls there instantly on mount', () => {
    render(<Harness initialIndex={2} />);
    expect(shown()).toBe('2');
    expect(screen.getByTestId('track').scrollLeft).toBe(2 * WIDTH);
  });

  it('pages with next and prev, smoothly, and stops at the ends', () => {
    render(<Harness count={2} />);
    fireEvent.click(screen.getByText('next'));
    expect(shown()).toBe('1');
    expect(scrollCalls.at(-1)).toEqual({ left: WIDTH, behavior: 'smooth' });

    fireEvent.click(screen.getByText('next'));
    expect(shown()).toBe('1');

    fireEvent.click(screen.getByText('prev'));
    expect(shown()).toBe('0');
    expect(scrollCalls.at(-1)).toEqual({ left: 0, behavior: 'smooth' });
  });

  it('wraps when looping, jumping without a fly-through', () => {
    render(<Harness count={3} loop />);
    fireEvent.click(screen.getByText('prev'));
    expect(shown()).toBe('2');
    expect(scrollCalls.at(-1)).toEqual({ left: 2 * WIDTH, behavior: 'auto' });
  });

  it('honors prefers-reduced-motion', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({ matches: query.includes('reduce') })),
    );
    render(<Harness />);
    fireEvent.click(screen.getByText('next'));
    expect(scrollCalls.at(-1)).toEqual({ left: WIDTH, behavior: 'auto' });
  });

  it('moves with the arrow keys, Home and End on the track', () => {
    render(<Harness count={5} />);
    const track = screen.getByTestId('track');
    fireEvent.keyDown(track, { key: 'ArrowRight' });
    expect(shown()).toBe('1');
    fireEvent.keyDown(track, { key: 'End' });
    expect(shown()).toBe('4');
    fireEvent.keyDown(track, { key: 'Home' });
    expect(shown()).toBe('0');
  });

  it('derives the index from a user scroll', () => {
    render(<Harness count={5} />);
    const track = screen.getByTestId('track');
    act(() => {
      scrollTrack(track, 3 * WIDTH);
    });
    expect(shown()).toBe('3');
  });

  it('ignores the slides a smooth programmatic scroll passes on its way', () => {
    render(<Harness count={5} />);
    const track = screen.getByTestId('track');
    fireEvent.keyDown(track, { key: 'End' });
    act(() => {
      scrollTrack(track, 2 * WIDTH);
    });
    expect(shown()).toBe('4');

    // A touch hands control back to the person: their scroll is read again.
    act(() => {
      fireEvent.touchStart(track);
      scrollTrack(track, 2 * WIDTH);
    });
    expect(shown()).toBe('2');
  });

  it('does not re-render on a scroll frame that stays on the same slide', () => {
    const onRender = vi.fn();
    function Counting() {
      onRender();
      const { setTrack } = useSnapCarousel({ count: 3 });
      return (
        <SnapTrack ref={setTrack} data-testid="track">
          <SnapSlide>a</SnapSlide>
        </SnapTrack>
      );
    }
    render(<Counting />);
    const before = onRender.mock.calls.length;
    const track = screen.getByTestId('track');
    act(() => {
      scrollTrack(track, 50);
      scrollTrack(track, 120);
    });
    expect(onRender).toHaveBeenCalledTimes(before);
  });

  describe('mouse drag', () => {
    const mouse = { pointerType: 'mouse', pointerId: 1, button: 0 };

    beforeEach(() => onSlideClick.mockReset());

    it('scrolls the track with the pointer and settles on the next slide past a short throw', () => {
      render(<Harness count={4} />);
      const track = screen.getByTestId('track');
      const slide = screen.getByText('slide 0');

      fireEvent.pointerDown(slide, { ...mouse, clientX: 300 });
      fireEvent.pointerMove(slide, { ...mouse, clientX: 200 });
      expect(track.scrollLeft).toBe(100);
      fireEvent.pointerUp(slide, { ...mouse, clientX: 200 });

      expect(shown()).toBe('1');
      expect(scrollCalls.at(-1)).toEqual({ left: WIDTH, behavior: 'smooth' });
    });

    it('settles back on the same slide after a drag too short to count', () => {
      render(<Harness count={4} initialIndex={1} />);
      const slide = screen.getByText('slide 1');
      fireEvent.pointerDown(slide, { ...mouse, clientX: 300 });
      fireEvent.pointerMove(slide, { ...mouse, clientX: 280 });
      fireEvent.pointerUp(slide, { ...mouse, clientX: 280 });
      expect(shown()).toBe('1');
      expect(scrollCalls.at(-1)).toEqual({ left: WIDTH, behavior: 'smooth' });
    });

    it('swallows the click that ends a drag', () => {
      render(<Harness />);
      const slide = screen.getByText('slide 0');
      fireEvent.pointerDown(slide, { ...mouse, clientX: 300 });
      fireEvent.pointerMove(slide, { ...mouse, clientX: 200 });
      fireEvent.pointerUp(slide, { ...mouse, clientX: 200 });
      fireEvent.click(slide);
      expect(onSlideClick).not.toHaveBeenCalled();

      // Only that one click: the next is a click again.
      fireEvent.click(slide);
      expect(onSlideClick).toHaveBeenCalledWith(0);
    });

    it('keeps a wobble under the threshold a plain click', () => {
      render(<Harness />);
      const track = screen.getByTestId('track');
      const slide = screen.getByText('slide 0');
      fireEvent.pointerDown(slide, { ...mouse, clientX: 300 });
      fireEvent.pointerMove(slide, { ...mouse, clientX: 297 });
      fireEvent.pointerUp(slide, { ...mouse, clientX: 297 });
      fireEvent.click(slide);
      expect(track.scrollLeft).toBe(0);
      expect(onSlideClick).toHaveBeenCalledWith(0);
    });

    it('leaves touch to the browser', () => {
      render(<Harness />);
      const track = screen.getByTestId('track');
      const slide = screen.getByText('slide 0');
      const touch = { pointerType: 'touch', pointerId: 2, button: 0 };
      fireEvent.pointerDown(slide, { ...touch, clientX: 300 });
      fireEvent.pointerMove(slide, { ...touch, clientX: 100 });
      expect(track.scrollLeft).toBe(0);
    });

    it('does not drag from inside an element that opts out', () => {
      function OptOut() {
        const { setTrack } = useSnapCarousel({ count: 2 });
        return (
          <SnapTrack ref={setTrack} data-testid="track">
            <SnapSlide data-snap-nodrag>
              <span>zoomed</span>
            </SnapSlide>
          </SnapTrack>
        );
      }
      render(<OptOut />);
      const inner = screen.getByText('zoomed');
      fireEvent.pointerDown(inner, { ...mouse, clientX: 300 });
      fireEvent.pointerMove(inner, { ...mouse, clientX: 100 });
      expect(screen.getByTestId('track').scrollLeft).toBe(0);
    });
  });
});
