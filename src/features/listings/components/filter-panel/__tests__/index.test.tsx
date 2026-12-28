/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import FilterPanel from '..';

function renderPanel(overrides: Partial<React.ComponentProps<typeof FilterPanel>> = {}) {
  return render(
    <FilterPanel
      filters={{}}
      onFilterChange={vi.fn()}
      onClearAll={vi.fn()}
      activeFilterCount={0}
      resultCount={undefined}
      isOpen
      isMobileOpen={false}
      onMobileClose={vi.fn()}
      {...overrides}
    />,
  );
}

describe('FilterPanel', () => {
  beforeEach(() => {
    const root = document.createElement('div');
    root.id = 'modal-root';
    document.body.appendChild(root);
  });

  afterEach(() => {
    cleanup();
    document.getElementById('modal-root')?.remove();
  });

  it('offers only the filters the search route applies', () => {
    renderPanel();
    for (const group of ['Category', 'Condition', 'Price', 'Location']) {
      expect(screen.getByText(group, { selector: 'summary' })).toBeInTheDocument();
    }
    expect(screen.getByText('Free Shipping')).toBeInTheDocument();
    // Species and Listing Type are accepted by the route and ignored: no column backs them yet.
    expect(screen.queryByText('Species')).not.toBeInTheDocument();
    expect(screen.queryByText('Listing Type')).not.toBeInTheDocument();
  });

  it('leaves out the Category group when the page already is a category', () => {
    renderPanel({ hideCategory: true });
    expect(screen.queryByText('Category', { selector: 'summary' })).not.toBeInTheDocument();
    expect(screen.getByText('Condition', { selector: 'summary' })).toBeInTheDocument();
  });

  it.each([
    [1, 'Show 1 Result'],
    [67, 'Show 67 Results'],
    [0, 'Show 0 Results'],
  ])('reads the apply button correctly for %i', (count, label) => {
    renderPanel({ isOpen: false, isMobileOpen: true, resultCount: count });
    expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
  });

  describe('the rail', () => {
    it('is a region named Filters with no visible heading and no Clear All of its own', () => {
      renderPanel({ filters: { category: ['rods'] }, activeFilterCount: 1 });
      const rail = screen.getByRole('region', { name: 'Filters' });
      // The one "Clear all" is beside the active-filter chips, which this component does not render.
      expect(within(rail).queryByRole('button', { name: /clear/i })).not.toBeInTheDocument();
      expect(within(rail).getByRole('heading', { level: 2, name: 'Filters' })).toBeInTheDocument();
    });

    it('says on a group header how many of its options are chosen', () => {
      renderPanel({ filters: { condition: ['good', 'fair'] }, activeFilterCount: 2 });
      const header = screen.getByText('Condition', { selector: 'summary' });
      expect(header).toHaveTextContent('2 selected');
      expect(screen.getByText('Category', { selector: 'summary' })).not.toHaveTextContent(
        'selected',
      );
    });

    it('caps the category list and offers the rest', () => {
      renderPanel();
      const categories = screen.getByRole('group', { name: 'Filter by Category' });
      expect(within(categories).getAllByRole('checkbox')).toHaveLength(6);
      expect(
        within(categories).getByRole('button', { name: /^Show \d+ More$/ }),
      ).toBeInTheDocument();
    });

    it('keeps the on/off filters together as switches', () => {
      renderPanel({ filters: { free_shipping: true }, activeFilterCount: 1 });
      const set = screen.getByRole('group', { name: 'More Filters' });
      expect(within(set).getByRole('switch', { name: 'Free Shipping' })).toBeChecked();
    });
  });

  describe('what it writes', () => {
    it('sends each change as one patch of URL params', () => {
      const onFilterChange = vi.fn();
      renderPanel({ onFilterChange, filters: { condition: ['good'] } });

      fireEvent.click(screen.getByRole('checkbox', { name: /^Rods/ }));
      expect(onFilterChange).toHaveBeenLastCalledWith({ category: ['rods'] });

      fireEvent.click(screen.getByRole('checkbox', { name: /^Fair/ }));
      expect(onFilterChange).toHaveBeenLastCalledWith({ condition: ['good', 'fair'] });

      fireEvent.click(screen.getByRole('switch', { name: 'Free Shipping' }));
      expect(onFilterChange).toHaveBeenLastCalledWith({ free_shipping: true });

      fireEvent.change(screen.getByRole('slider', { name: 'Maximum Price' }), {
        target: { value: '8' },
      });
      expect(onFilterChange).toHaveBeenLastCalledWith({ price_max: 10_000 });
    });
  });

  describe('the sheet', () => {
    it('is a dialog named Filters with a close button', () => {
      const onMobileClose = vi.fn();
      renderPanel({ isOpen: false, isMobileOpen: true, onMobileClose });
      const sheet = screen.getByRole('dialog', { name: 'Filters' });
      fireEvent.click(within(sheet).getByRole('button', { name: 'Close Filters' }));
      expect(onMobileClose).toHaveBeenCalledTimes(1);
    });

    it('carries exactly one Clear All, in its footer, and keeps focus inside after clearing', () => {
      const onClearAll = vi.fn();
      renderPanel({
        isOpen: false,
        isMobileOpen: true,
        onClearAll,
        filters: { condition: ['good'] },
        activeFilterCount: 1,
        resultCount: 12,
      });
      const sheet = screen.getByRole('dialog', { name: 'Filters' });
      const clears = within(sheet).getAllByRole('button', { name: /^(clear|reset)/i });
      expect(clears).toHaveLength(1);

      fireEvent.click(clears[0]);
      expect(onClearAll).toHaveBeenCalledTimes(1);
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Show 12 Results' }));
    });

    it('has nothing to clear when no filter is on', () => {
      renderPanel({ isOpen: false, isMobileOpen: true });
      expect(screen.getByRole('button', { name: 'Clear All' })).toBeDisabled();
    });
  });
});
