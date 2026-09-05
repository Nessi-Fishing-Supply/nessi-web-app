/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { createRef } from 'react';
import Pagination from '../index';

type ObserverCallback = (entries: { isIntersecting: boolean }[]) => void;

const observers: { callback: ObserverCallback; options: IntersectionObserverInit }[] = [];
const disconnect = vi.fn();

beforeEach(() => {
  observers.length = 0;
  disconnect.mockClear();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: ObserverCallback, options: IntersectionObserverInit = {}) {
        observers.push({ callback, options });
      }
      observe() {}
      disconnect = disconnect;
      unobserve() {}
      takeRecords() {
        return [];
      }
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** The observer only ever fires from the browser, so tests drive it directly. */
function scrollToSentinel() {
  observers.forEach(({ callback }) => callback([{ isIntersecting: true }]));
}

describe('Pagination — the manual Load more button', () => {
  it('loads the next page when the button is pressed', () => {
    const onLoadMore = vi.fn();
    render(<Pagination onLoadMore={onLoadMore} hasMore isLoading={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('calls the handler with no arguments, so a react-query fetchNextPage is not handed a click event', () => {
    const onLoadMore = vi.fn();
    render(<Pagination onLoadMore={onLoadMore} hasMore isLoading={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(onLoadMore.mock.calls[0]).toHaveLength(0);
  });

  it('marks the button busy while a page is in flight', () => {
    render(<Pagination onLoadMore={vi.fn()} hasMore isLoading />);
    expect(screen.getByRole('button', { name: 'Load more' })).toHaveAttribute('aria-busy', 'true');
  });

  it('drops the button once everything is loaded', () => {
    render(<Pagination onLoadMore={vi.fn()} hasMore={false} isLoading={false} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('Pagination — the results counter', () => {
  it('announces politely rather than interrupting on every fetch', () => {
    render(<Pagination onLoadMore={vi.fn()} hasMore isLoading={false} total={284} loaded={24} />);
    expect(screen.getByText('Showing 24 of 284')).toHaveAttribute('aria-live', 'polite');
  });

  it('stays silent when the caller has no total to show', () => {
    render(<Pagination onLoadMore={vi.fn()} hasMore isLoading={false} />);
    expect(screen.queryByText(/Showing/)).not.toBeInTheDocument();
  });

  it('hides the progress bar from screen readers, because the counter already says it', () => {
    const { container } = render(
      <Pagination onLoadMore={vi.fn()} hasMore isLoading={false} total={100} loaded={40} />,
    );
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(container.querySelector('[aria-hidden="true"] [role="progressbar"]')).not.toBeNull();
  });
});

describe('Pagination — the loading slot', () => {
  it('renders whatever placeholder the caller supplies', () => {
    render(
      <Pagination
        onLoadMore={vi.fn()}
        hasMore
        isLoading
        renderLoading={() => <p>Loading more gear</p>}
      />,
    );
    expect(screen.getByText('Loading more gear')).toBeInTheDocument();
  });

  it('renders nothing extra when no slot is given', () => {
    render(<Pagination onLoadMore={vi.fn()} hasMore isLoading />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('keeps the placeholder out of the way when nothing is in flight', () => {
    render(
      <Pagination
        onLoadMore={vi.fn()}
        hasMore
        isLoading={false}
        renderLoading={() => <p>Loading more gear</p>}
      />,
    );
    expect(screen.queryByText('Loading more gear')).not.toBeInTheDocument();
  });
});

describe('Pagination — the end of the results', () => {
  it('says so once, when asked to', () => {
    render(
      <Pagination
        onLoadMore={vi.fn()}
        hasMore={false}
        isLoading={false}
        endMessage="You've seen everything"
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent("You've seen everything");
  });

  it('says nothing while a page is still arriving', () => {
    render(
      <Pagination
        onLoadMore={vi.fn()}
        hasMore={false}
        isLoading
        endMessage="You've seen everything"
      />,
    );
    expect(screen.queryByText("You've seen everything")).not.toBeInTheDocument();
  });
});

describe('Pagination — auto-load', () => {
  it('loads the next page when the sentinel comes into view', () => {
    const onLoadMore = vi.fn();
    render(<Pagination onLoadMore={onLoadMore} hasMore isLoading={false} />);
    scrollToSentinel();
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('does not stack requests while one is already in flight', () => {
    const onLoadMore = vi.fn();
    render(<Pagination onLoadMore={onLoadMore} hasMore isLoading />);
    scrollToSentinel();
    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it('does not fetch past the end of the results', () => {
    const onLoadMore = vi.fn();
    render(<Pagination onLoadMore={onLoadMore} hasMore={false} isLoading={false} />);
    scrollToSentinel();
    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it('can be turned off, leaving the button as the only way forward', () => {
    const onLoadMore = vi.fn();
    render(<Pagination onLoadMore={onLoadMore} hasMore isLoading={false} autoLoad={false} />);
    expect(observers).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('watches ahead of the bottom edge when paginating down', () => {
    render(<Pagination onLoadMore={vi.fn()} hasMore isLoading={false} />);
    expect(observers[0].options.rootMargin).toBe('0px 0px 25% 0px');
  });

  it('watches ahead of the top edge when paginating up', () => {
    render(<Pagination onLoadMore={vi.fn()} hasMore isLoading={false} direction="up" />);
    expect(observers[0].options.rootMargin).toBe('25% 0px 0px 0px');
  });

  it('observes inside the scroll root it is given, not the viewport', () => {
    const root = createRef<HTMLDivElement>();
    render(
      <div ref={root}>
        <Pagination onLoadMore={vi.fn()} hasMore isLoading={false} scrollRoot={root} />
      </div>,
    );
    expect(observers[0].options.root).toBe(root.current);
  });

  it('stops observing when it unmounts', () => {
    const { unmount } = render(<Pagination onLoadMore={vi.fn()} hasMore isLoading={false} />);
    unmount();
    expect(disconnect).toHaveBeenCalled();
  });
});

describe('Pagination — ordering', () => {
  it('puts the results before the controls when paginating down', () => {
    render(
      <Pagination onLoadMore={vi.fn()} hasMore isLoading={false}>
        <p>Result one</p>
      </Pagination>,
    );
    const results = screen.getByText('Result one');
    const button = screen.getByRole('button', { name: 'Load more' });
    expect(results.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('puts the controls before the results when paginating up', () => {
    render(
      <Pagination onLoadMore={vi.fn()} hasMore isLoading={false} direction="up">
        <p>Result one</p>
      </Pagination>,
    );
    const results = screen.getByText('Result one');
    const button = screen.getByRole('button', { name: 'Load more' });
    expect(results.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });
});
