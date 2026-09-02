/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import RecentSearches from '../index';

const searches = ['trout rod', 'shimano'];

function renderList(overrides: Partial<React.ComponentProps<typeof RecentSearches>> = {}) {
  const props = {
    searches,
    onSelect: vi.fn(),
    onRemove: vi.fn(),
    onClearAll: vi.fn(),
    ...overrides,
  };
  const utils = render(<RecentSearches {...props} />);
  return { ...utils, props };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('RecentSearches', () => {
  it('renders nothing when there are no searches', () => {
    const { container } = renderList({ searches: [] });
    expect(container).toBeEmptyDOMElement();
  });

  it('renders one button per term plus a named remove button', () => {
    renderList();
    expect(screen.getByRole('button', { name: 'trout rod' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'shimano' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Remove trout rod from recent searches' }),
    ).toBeInTheDocument();
  });

  it('selects a term on click (the path Enter/Space take)', () => {
    const { props } = renderList();
    fireEvent.click(screen.getByRole('button', { name: 'trout rod' }));
    expect(props.onSelect).toHaveBeenCalledTimes(1);
    expect(props.onSelect).toHaveBeenCalledWith('trout rod');
  });

  it('prevents the mousedown default (keeps a focused input focused) without selecting', () => {
    const { props } = renderList();
    // fireEvent returns false when preventDefault() was called
    const notCancelled = fireEvent.mouseDown(screen.getByRole('button', { name: 'trout rod' }));
    expect(notCancelled).toBe(false);
    expect(props.onSelect).not.toHaveBeenCalled();
  });

  it('removes a term on click and prevents its mousedown default', () => {
    const { props } = renderList();
    const remove = screen.getByRole('button', { name: 'Remove shimano from recent searches' });
    expect(fireEvent.mouseDown(remove)).toBe(false);
    expect(props.onRemove).not.toHaveBeenCalled();
    fireEvent.click(remove);
    expect(props.onRemove).toHaveBeenCalledWith('shimano');
  });

  it('clears all on click', () => {
    const { props } = renderList();
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(props.onClearAll).toHaveBeenCalledTimes(1);
  });
});
