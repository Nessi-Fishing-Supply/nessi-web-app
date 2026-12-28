/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

import { Harness } from '../../__tests__/form-harness';

import Input from '../index';
import styles from '../input.module.scss';

beforeEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('Input inside a form context', () => {
  it('applies its own CSS module class, not a bare global string', () => {
    render(
      <Harness>
        <Input name="email" label="Email" />
      </Harness>,
    );
    const input = screen.getByLabelText('Email');
    expect(input).toHaveClass(styles.input);
    expect(input.className).not.toBe('input');
  });

  it('binds the label to the input with htmlFor/id', () => {
    render(
      <Harness>
        <Input name="email" label="Email" />
      </Harness>,
    );
    const input = screen.getByLabelText('Email');
    expect(input.tagName).toBe('INPUT');
    expect(input).toHaveAttribute('id', 'email');
  });

  it('renders the value already in form state', () => {
    render(
      <Harness defaultValues={{ email: 'angler@example.com' }}>
        <Input name="email" label="Email" />
      </Harness>,
    );
    expect(screen.getByLabelText('Email')).toHaveValue('angler@example.com');
  });

  it('writes typed text back into form state and calls onChange', () => {
    const onChange = vi.fn();
    render(
      <Harness defaultValues={{ email: '' }} probe={{ name: 'email', errorMessage: 'unused' }}>
        <Input name="email" label="Email" onChange={onChange} />
      </Harness>,
    );
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.com' } });
    expect(screen.getByTestId('form-value')).toHaveTextContent('a@b.com');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('marks required fields and forwards autoComplete', () => {
    render(
      <Harness>
        <Input name="email" label="Email" isRequired autoComplete="email" />
      </Harness>,
    );
    const input = screen.getByLabelText(/Email/);
    expect(input).toHaveAttribute('aria-required', 'true');
    expect(input).toHaveAttribute('autocomplete', 'email');
    expect(screen.getByText('(required)')).toBeInTheDocument();
  });

  it('links helper text with aria-describedby', () => {
    render(
      <Harness>
        <Input name="email" label="Email" helperText="We never share it" />
      </Harness>,
    );
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-describedby', 'email-helper');
    expect(screen.getByText('We never share it')).toHaveAttribute('id', 'email-helper');
  });

  it('exposes the error with aria-invalid, aria-describedby and role=alert', () => {
    render(
      <Harness probe={{ name: 'email', errorMessage: 'Email is required' }}>
        <Input name="email" label="Email" helperText="We never share it" />
      </Harness>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'force error' }));

    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'email-error');

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Email is required');
    expect(alert).toHaveAttribute('id', 'email-error');

    expect(screen.queryByText('We never share it')).not.toBeInTheDocument();
  });

  it('omits aria-describedby when there is nothing to describe', () => {
    render(
      <Harness>
        <Input name="email" label="Email" />
      </Harness>,
    );
    expect(screen.getByLabelText('Email')).not.toHaveAttribute('aria-describedby');
  });
});

describe('Input password affordances', () => {
  it('gives the visibility toggle an accessible name and flips the input type', () => {
    render(
      <Harness>
        <Input name="password" label="Password" type="password" />
      </Harness>,
    );

    const toggle = screen.getByRole('button', { name: 'Show password for Password' });
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');

    fireEvent.click(toggle);

    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password for Password' })).toBeInTheDocument();
  });

  it('announces password strength through a labeled progressbar', () => {
    render(
      <Harness defaultValues={{ password: '' }}>
        <Input name="password" label="Password" type="password" showPasswordStrength />
      </Harness>,
    );

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Abcdef1!' } });

    const bar = screen.getByRole('progressbar', { name: /Password strength/ });
    expect(bar).toHaveAttribute('aria-valuemax', '4');
    expect(bar).toHaveAttribute('aria-valuenow', '4');
  });

  it('points aria-describedby at the requirements list while it is shown', () => {
    render(
      <Harness>
        <Input name="password" label="Password" type="password" showPasswordStrength />
      </Harness>,
    );
    expect(screen.getByLabelText('Password')).toHaveAttribute(
      'aria-describedby',
      'password-requirements',
    );
  });
});

describe('Input with no form context', () => {
  it('renders instead of crashing on the missing provider', () => {
    render(<Input name="email" label="Email" />);
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
  });

  it('manages its own state from defaultValue', () => {
    const onChange = vi.fn();
    render(
      <Input name="email" label="Email" defaultValue="seed@example.com" onChange={onChange} />,
    );

    const input = screen.getByLabelText('Email');
    expect(input).toHaveValue('seed@example.com');

    fireEvent.change(input, { target: { value: 'typed@example.com' } });

    expect(input).toHaveValue('typed@example.com');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('stays pinned to a supplied value prop', () => {
    const onChange = vi.fn();
    render(<Input name="email" label="Email" value="pinned@example.com" onChange={onChange} />);

    const input = screen.getByLabelText('Email');
    fireEvent.change(input, { target: { value: 'ignored@example.com' } });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(input).toHaveValue('pinned@example.com');
  });

  it('keeps every a11y attribute off the form path', () => {
    render(
      <Input
        name="email"
        label="Email"
        isRequired
        autoComplete="email"
        error="Email is required"
      />,
    );
    const input = screen.getByLabelText(/Email/);
    expect(input).toHaveAttribute('aria-required', 'true');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'email-error');
    expect(input).toHaveAttribute('autocomplete', 'email');
    expect(screen.getByRole('alert')).toHaveTextContent('Email is required');
  });

  it('honors a distinct id when two fields share a name', () => {
    render(
      <>
        <Input name="qty" id="qty-a" label="Quantity A" />
        <Input name="qty" id="qty-b" label="Quantity B" />
      </>,
    );
    expect(screen.getByLabelText('Quantity A')).toHaveAttribute('id', 'qty-a');
    expect(screen.getByLabelText('Quantity B')).toHaveAttribute('id', 'qty-b');
  });

  it('disables the control when asked', () => {
    render(<Input name="email" label="Email" disabled />);
    expect(screen.getByLabelText('Email')).toBeDisabled();
  });
});

describe('Input units and outside descriptions', () => {
  it('keeps a unit out of the accessible name and the value', () => {
    render(<Input name="price" label="Price" prefix="$" value="145.00" onChange={() => {}} />);
    const field = screen.getByRole('textbox', { name: 'Price' });
    expect(field).toHaveValue('145.00');
    expect(screen.getByText('$')).toHaveAttribute('aria-hidden', 'true');
  });

  it('names an unlabeled field of a pair from ariaLabel', () => {
    render(<Input name="oz" type="number" suffix="oz" ariaLabel="Weight in Ounces" />);
    expect(screen.getByRole('spinbutton', { name: 'Weight in Ounces' })).toBeInTheDocument();
  });

  it('adds an outside description to its own', () => {
    render(<Input name="price" label="Price" helperText="In dollars" describedBy="payout" />);
    expect(screen.getByRole('textbox', { name: 'Price' })).toHaveAttribute(
      'aria-describedby',
      'price-helper payout',
    );
  });
});
