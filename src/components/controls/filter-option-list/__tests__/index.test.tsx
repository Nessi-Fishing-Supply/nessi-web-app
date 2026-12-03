/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

import FilterOptionList from '../index';

afterEach(cleanup);

const OPTIONS = [
  { value: 'new', label: 'New' },
  { value: 'used', label: 'Used' },
];

describe('FilterOptionList', () => {
  it('is a group named by its legend, with one checkbox per option', () => {
    render(
      <FilterOptionList
        legend="Filter by condition"
        options={OPTIONS}
        selected={[]}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByRole('group', { name: 'Filter by condition' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'New' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Used' })).not.toBeChecked();
  });

  it('adds an option to the selection when it is checked', () => {
    const onChange = vi.fn();
    render(
      <FilterOptionList
        legend="Condition"
        options={OPTIONS}
        selected={['new']}
        onChange={onChange}
      />,
    );
    expect(screen.getByRole('checkbox', { name: 'New' })).toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Used' }));
    expect(onChange).toHaveBeenCalledWith(['new', 'used']);
  });

  it('removes an option from the selection when it is unchecked', () => {
    const onChange = vi.fn();
    render(
      <FilterOptionList
        legend="Condition"
        options={OPTIONS}
        selected={['new', 'used']}
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole('checkbox', { name: 'New' }));
    expect(onChange).toHaveBeenCalledWith(['used']);
  });

  it('shows a count beside an option when one is known, without changing its name', () => {
    render(
      <FilterOptionList
        legend="Condition"
        options={OPTIONS}
        selected={[]}
        onChange={vi.fn()}
        counts={{ new: 4 }}
      />,
    );
    expect(screen.getByText('(4)')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /^New/ })).toBeInTheDocument();
  });

  it('gives each instance its own input ids, so two lists on one page never collide', () => {
    render(
      <>
        <FilterOptionList legend="A" options={OPTIONS} selected={[]} onChange={vi.fn()} />
        <FilterOptionList legend="B" options={OPTIONS} selected={[]} onChange={vi.fn()} />
      </>,
    );
    const ids = screen.getAllByRole('checkbox').map((box) => box.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
