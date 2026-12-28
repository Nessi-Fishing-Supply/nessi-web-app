/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

import { Harness } from '../../__tests__/form-harness';

import Checkbox from '../index';

beforeEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('Checkbox inside a form context', () => {
  it('exposes a real checkbox bound to its label', () => {
    render(
      <Harness>
        <Checkbox name="terms" label="I accept the terms" />
      </Harness>,
    );
    const box = screen.getByRole('checkbox', { name: 'I accept the terms' });
    expect(box).toHaveAttribute('id', 'terms');
  });

  it('toggles with the keyboard and writes back into form state', () => {
    render(
      <Harness defaultValues={{ terms: false }} probe={{ name: 'terms', errorMessage: 'unused' }}>
        <Checkbox name="terms" label="I accept the terms" />
      </Harness>,
    );
    const box = screen.getByRole('checkbox');
    expect(box).not.toBeChecked();

    fireEvent.click(box);

    expect(box).toBeChecked();
    expect(screen.getByTestId('form-value')).toHaveTextContent('true');
  });

  it('reflects the value already in form state', () => {
    render(
      <Harness defaultValues={{ terms: true }}>
        <Checkbox name="terms" label="I accept the terms" />
      </Harness>,
    );
    expect(screen.getByRole('checkbox')).toBeChecked();
  });

  it('marks required fields for assistive tech', () => {
    render(
      <Harness>
        <Checkbox name="terms" label="I accept the terms" isRequired />
      </Harness>,
    );
    const box = screen.getByRole('checkbox', { name: /I accept the terms/ });
    expect(box).toHaveAttribute('aria-required', 'true');
    expect(box).toBeRequired();
  });

  // aria-required already announces "required"; a "(required)" in the label text would put it in
  // the NAME too, so a call site's label ("I agree to the seller terms") would stop matching.
  it('keeps the accessible name exactly the label when required', () => {
    render(
      <Harness>
        <Checkbox name="terms" label="I agree to the seller terms" isRequired />
      </Harness>,
    );
    expect(screen.getByRole('checkbox', { name: 'I agree to the seller terms' })).toBeRequired();
  });

  it('exposes the error with aria-invalid, aria-describedby and role=alert', () => {
    render(
      <Harness probe={{ name: 'terms', errorMessage: 'You must accept the terms' }}>
        <Checkbox name="terms" label="I accept the terms" />
      </Harness>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'force error' }));

    const box = screen.getByRole('checkbox');
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(box).toHaveAttribute('aria-describedby', 'terms-error');

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('You must accept the terms');
    expect(alert).toHaveAttribute('id', 'terms-error');
  });

  it('omits aria-describedby when there is nothing to describe', () => {
    render(
      <Harness>
        <Checkbox name="terms" label="I accept the terms" />
      </Harness>,
    );
    expect(screen.getByRole('checkbox')).not.toHaveAttribute('aria-describedby');
  });
});

describe('Checkbox with no form context', () => {
  it('renders instead of crashing on the missing provider', () => {
    render(<Checkbox name="terms" label="I accept the terms" />);
    expect(screen.getByRole('checkbox', { name: 'I accept the terms' })).toBeInTheDocument();
  });

  it('manages its own state from defaultChecked', () => {
    const onChange = vi.fn();
    render(<Checkbox name="terms" label="I accept the terms" defaultChecked onChange={onChange} />);

    const box = screen.getByRole('checkbox');
    expect(box).toBeChecked();

    fireEvent.click(box);

    expect(box).not.toBeChecked();
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it('stays pinned to a supplied checked prop', () => {
    const onChange = vi.fn();
    render(
      <Checkbox name="terms" label="I accept the terms" checked={false} onChange={onChange} />,
    );

    const box = screen.getByRole('checkbox');
    fireEvent.click(box);

    expect(onChange).toHaveBeenCalledWith(true);
    expect(box).not.toBeChecked();
  });

  it('keeps every a11y attribute off the form path', () => {
    render(
      <Checkbox
        name="terms"
        label="I accept the terms"
        isRequired
        error="You must accept the terms"
      />,
    );
    const box = screen.getByRole('checkbox', { name: /I accept the terms/ });
    expect(box).toHaveAttribute('aria-required', 'true');
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(box).toHaveAttribute('aria-describedby', 'terms-error');
    expect(screen.getByRole('alert')).toHaveTextContent('You must accept the terms');
  });

  it('links helper text with aria-describedby', () => {
    render(<Checkbox name="terms" label="I accept the terms" helperText="Required to sign up" />);
    expect(screen.getByRole('checkbox')).toHaveAttribute('aria-describedby', 'terms-helper');
    expect(screen.getByText('Required to sign up')).toHaveAttribute('id', 'terms-helper');
  });

  it('honors a distinct id when two checkboxes share a name', () => {
    render(
      <>
        <Checkbox name="terms" id="terms-a" label="Accept A" />
        <Checkbox name="terms" id="terms-b" label="Accept B" />
      </>,
    );
    expect(screen.getByRole('checkbox', { name: 'Accept A' })).toHaveAttribute('id', 'terms-a');
    expect(screen.getByRole('checkbox', { name: 'Accept B' })).toHaveAttribute('id', 'terms-b');
  });
});
