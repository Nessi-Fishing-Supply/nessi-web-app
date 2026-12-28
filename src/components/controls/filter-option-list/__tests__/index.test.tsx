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
        legend="Filter by Condition"
        options={OPTIONS}
        selected={[]}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByRole('group', { name: 'Filter by Condition' })).toBeInTheDocument();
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

  it('shows a count beside an option when one is known, and the name still starts with the label', () => {
    render(
      <FilterOptionList
        legend="Condition"
        options={OPTIONS}
        selected={[]}
        onChange={vi.fn()}
        counts={{ new: 1234 }}
      />,
    );
    expect(screen.getByText('1,234')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /^New.*1,234 listed$/ })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Used' })).toBeInTheDocument();
  });

  describe('a long list', () => {
    const MANY = ['a', 'b', 'c', 'd', 'e', 'f'].map((value) => ({
      value,
      label: value.toUpperCase(),
    }));

    it('shows the first few options and puts the rest behind a control that says how many', () => {
      render(
        <FilterOptionList
          legend="Letters"
          options={MANY}
          selected={[]}
          onChange={vi.fn()}
          collapseAfter={3}
        />,
      );
      expect(screen.getAllByRole('checkbox')).toHaveLength(3);
      const more = screen.getByRole('button', { name: 'Show 3 More' });
      expect(more).toHaveAttribute('aria-expanded', 'false');

      fireEvent.click(more);
      expect(screen.getAllByRole('checkbox')).toHaveLength(6);
      expect(screen.getByRole('button', { name: 'Show Fewer' })).toHaveAttribute(
        'aria-expanded',
        'true',
      );
    });

    it('opens whole when a chosen option would otherwise be hidden', () => {
      render(
        <FilterOptionList
          legend="Letters"
          options={MANY}
          selected={['f']}
          onChange={vi.fn()}
          collapseAfter={3}
        />,
      );
      expect(screen.getByRole('checkbox', { name: 'F' })).toBeChecked();
    });

    it('does not hide one or two options behind a control', () => {
      render(
        <FilterOptionList
          legend="Letters"
          options={MANY}
          selected={[]}
          onChange={vi.fn()}
          collapseAfter={4}
        />,
      );
      expect(screen.getAllByRole('checkbox')).toHaveLength(6);
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });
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
