/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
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
    expect(screen.getByText('Free shipping')).toBeInTheDocument();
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
    [1, 'Show 1 result'],
    [67, 'Show 67 results'],
    [0, 'Show 0 results'],
  ])('reads the apply button correctly for %i', (count, label) => {
    renderPanel({ isOpen: false, isMobileOpen: true, resultCount: count });
    expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
  });
});
