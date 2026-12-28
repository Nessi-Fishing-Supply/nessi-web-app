/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import FilterChips from '..';

afterEach(cleanup);

describe('FilterChips', () => {
  it('renders nothing when no filter is on', () => {
    const { container } = render(
      <FilterChips filters={{ q: 'reel' }} onRemoveFilter={vi.fn()} onClearAll={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('is one named group: a chip per filter, then a single Clear All', () => {
    const onClearAll = vi.fn();
    render(
      <FilterChips
        filters={{ category: ['rods', 'reels'], condition: ['good'], free_shipping: true }}
        onRemoveFilter={vi.fn()}
        onClearAll={onClearAll}
      />,
    );
    const group = screen.getByRole('group', { name: 'Active Filters' });
    expect(within(group).getAllByRole('button', { name: /^Remove .* Filter$/ })).toHaveLength(4);

    const clear = within(group).getAllByRole('button', { name: 'Clear All Filters' });
    expect(clear).toHaveLength(1);
    fireEvent.click(clear[0]);
    expect(onClearAll).toHaveBeenCalledTimes(1);
  });

  it('removes one value of a multi-select filter', () => {
    const onRemoveFilter = vi.fn();
    render(
      <FilterChips
        filters={{ category: ['rods', 'reels'] }}
        onRemoveFilter={onRemoveFilter}
        onClearAll={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove Reels Filter' }));
    expect(onRemoveFilter).toHaveBeenCalledWith('category', 'reels');
  });

  it('shows a price range as one chip and removes it in one call', () => {
    const onRemoveFilter = vi.fn();
    render(
      <FilterChips
        filters={{ price_min: 2_500, price_max: 40_000 }}
        onRemoveFilter={onRemoveFilter}
        onClearAll={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove $25 – $400 Filter' }));
    expect(onRemoveFilter).toHaveBeenCalledTimes(1);
    expect(onRemoveFilter).toHaveBeenCalledWith('price', undefined);
  });

  it.each([
    [{ price_min: 2_500 }, '$25+'],
    [{ price_max: 40_000 }, 'Up to $400'],
  ])('words an open-ended price range', (filters, label) => {
    render(<FilterChips filters={filters} onRemoveFilter={vi.fn()} onClearAll={vi.fn()} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it('leaves Clear All out when something else in view already offers it', () => {
    render(
      <FilterChips
        filters={{ condition: ['good'] }}
        onRemoveFilter={vi.fn()}
        onClearAll={vi.fn()}
        showClearAll={false}
      />,
    );
    expect(screen.getByRole('button', { name: 'Remove Good Filter' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /clear/i })).not.toBeInTheDocument();
  });
});
