/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

import { Harness } from '../../__tests__/form-harness';

import Select from '../index';
import styles from '../select.module.scss';

const OPTIONS = [
  { value: 'CA', label: 'California' },
  { value: 'NY', label: 'New York' },
];

beforeEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('Select', () => {
  it('applies its own CSS module class, not a bare global string', () => {
    render(
      <Harness>
        <Select name="state" label="State" options={OPTIONS} />
      </Harness>,
    );
    const select = screen.getByLabelText('State');
    expect(select).toHaveClass(styles.select);
    expect(select.className).not.toBe('select');
  });

  it('binds the label to the select with htmlFor/id', () => {
    render(
      <Harness>
        <Select name="state" label="State" options={OPTIONS} />
      </Harness>,
    );
    const select = screen.getByLabelText('State');
    expect(select.tagName).toBe('SELECT');
    expect(select).toHaveAttribute('id', 'state');
  });

  it('renders the placeholder ahead of every option', () => {
    render(
      <Harness>
        <Select name="state" label="State" options={OPTIONS} placeholder="Select state" />
      </Harness>,
    );
    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(3);
    expect(options[0]).toHaveTextContent('Select state');
    expect(options[0]).toHaveValue('');
    expect(options[1]).toHaveTextContent('California');
  });

  it('falls back to a generic placeholder when none is given', () => {
    render(
      <Harness>
        <Select name="state" label="State" options={OPTIONS} />
      </Harness>,
    );
    expect(screen.getAllByRole('option')[0]).toHaveTextContent('Select an Option');
  });

  it('dims the control while nothing is chosen and clears that once it is', () => {
    render(
      <Harness defaultValues={{ state: '' }}>
        <Select name="state" label="State" options={OPTIONS} />
      </Harness>,
    );
    const select = screen.getByLabelText('State');
    expect(select).toHaveClass(styles.unselected);

    fireEvent.change(select, { target: { value: 'NY' } });
    expect(select).not.toHaveClass(styles.unselected);
  });

  it('writes the chosen option back into form state', () => {
    render(
      <Harness defaultValues={{ state: '' }} probe={{ name: 'state', errorMessage: 'unused' }}>
        <Select name="state" label="State" options={OPTIONS} />
      </Harness>,
    );
    fireEvent.change(screen.getByLabelText('State'), { target: { value: 'CA' } });
    expect(screen.getByTestId('form-value')).toHaveTextContent('CA');
  });

  it('renders the value already in form state', () => {
    render(
      <Harness defaultValues={{ state: 'NY' }}>
        <Select name="state" label="State" options={OPTIONS} />
      </Harness>,
    );
    expect(screen.getByLabelText('State')).toHaveValue('NY');
  });

  it('marks required fields and forwards autoComplete', () => {
    render(
      <Harness>
        <Select
          name="state"
          label="State"
          options={OPTIONS}
          isRequired
          autoComplete="address-level1"
        />
      </Harness>,
    );
    const select = screen.getByLabelText(/State/);
    expect(select).toHaveAttribute('aria-required', 'true');
    expect(select).toHaveAttribute('autocomplete', 'address-level1');
    expect(screen.getByText('(required)')).toBeInTheDocument();
  });

  it('links helper text with aria-describedby', () => {
    render(
      <Harness>
        <Select name="state" label="State" options={OPTIONS} helperText="Where it ships from" />
      </Harness>,
    );
    expect(screen.getByLabelText('State')).toHaveAttribute('aria-describedby', 'state-helper');
  });

  it('exposes the error with aria-invalid, aria-describedby and role=alert', () => {
    render(
      <Harness probe={{ name: 'state', errorMessage: 'State is required' }}>
        <Select name="state" label="State" options={OPTIONS} helperText="Where it ships from" />
      </Harness>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'force error' }));

    const select = screen.getByLabelText('State');
    expect(select).toHaveAttribute('aria-invalid', 'true');
    expect(select).toHaveAttribute('aria-describedby', 'state-error');
    expect(select).toHaveClass(styles.error);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('State is required');
    expect(alert).toHaveAttribute('id', 'state-error');

    expect(screen.queryByText('Where it ships from')).not.toBeInTheDocument();
  });
});

describe('Select with no form context', () => {
  it('renders instead of returning null on the missing provider', () => {
    render(<Select name="state" label="State" options={OPTIONS} />);
    expect(screen.getByLabelText('State')).toBeInTheDocument();
  });

  it('manages its own state from defaultValue', () => {
    const onChange = vi.fn();
    render(
      <Select name="state" label="State" options={OPTIONS} defaultValue="NY" onChange={onChange} />,
    );

    const select = screen.getByLabelText('State');
    expect(select).toHaveValue('NY');

    fireEvent.change(select, { target: { value: 'CA' } });

    expect(select).toHaveValue('CA');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('stays pinned to a supplied value prop', () => {
    const onChange = vi.fn();
    render(<Select name="state" label="State" options={OPTIONS} value="NY" onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('State'), { target: { value: 'CA' } });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('State')).toHaveValue('NY');
  });

  it('keeps every a11y attribute off the form path', () => {
    render(
      <Select
        name="state"
        label="State"
        options={OPTIONS}
        isRequired
        autoComplete="address-level1"
        error="State is required"
      />,
    );
    const select = screen.getByLabelText(/State/);
    expect(select).toHaveAttribute('aria-required', 'true');
    expect(select).toHaveAttribute('aria-invalid', 'true');
    expect(select).toHaveAttribute('aria-describedby', 'state-error');
    expect(select).toHaveAttribute('autocomplete', 'address-level1');
    expect(screen.getByRole('alert')).toHaveTextContent('State is required');
  });

  it('honors a distinct id when two fields share a name', () => {
    render(
      <>
        <Select name="state" id="state-a" label="Ships from" options={OPTIONS} />
        <Select name="state" id="state-b" label="Ships to" options={OPTIONS} />
      </>,
    );
    expect(screen.getByLabelText('Ships from')).toHaveAttribute('id', 'state-a');
    expect(screen.getByLabelText('Ships to')).toHaveAttribute('id', 'state-b');
  });
});
