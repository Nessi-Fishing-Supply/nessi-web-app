/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

import { Harness } from '../../__tests__/form-harness';

import Textarea from '../index';
import styles from '../text-area.module.scss';

beforeEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('Textarea', () => {
  it('applies its own CSS module class, not a bare global string', () => {
    render(
      <Harness>
        <Textarea name="description" label="Description" />
      </Harness>,
    );
    const textarea = screen.getByLabelText('Description');
    expect(textarea).toHaveClass(styles.textarea);
    expect(textarea.className).not.toBe('textarea');
  });

  it('binds the label to the textarea with htmlFor/id', () => {
    render(
      <Harness>
        <Textarea name="description" label="Description" />
      </Harness>,
    );
    const textarea = screen.getByLabelText('Description');
    expect(textarea.tagName).toBe('TEXTAREA');
    expect(textarea).toHaveAttribute('id', 'description');
  });

  it('renders the value already in form state', () => {
    render(
      <Harness defaultValues={{ description: 'A used Shimano reel' }}>
        <Textarea name="description" label="Description" />
      </Harness>,
    );
    expect(screen.getByLabelText('Description')).toHaveValue('A used Shimano reel');
  });

  it('writes typed text back into form state and calls onChange', () => {
    const onChange = vi.fn();
    render(
      <Harness
        defaultValues={{ description: '' }}
        probe={{ name: 'description', errorMessage: 'unused' }}
      >
        <Textarea name="description" label="Description" onChange={onChange} />
      </Harness>,
    );
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Barely used' } });
    expect(screen.getByTestId('form-value')).toHaveTextContent('Barely used');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('marks required fields for assistive tech', () => {
    render(
      <Harness>
        <Textarea name="description" label="Description" isRequired />
      </Harness>,
    );
    expect(screen.getByLabelText(/Description/)).toHaveAttribute('aria-required', 'true');
    expect(screen.getByText('(required)')).toBeInTheDocument();
  });

  it('is not marked required by default', () => {
    render(
      <Harness>
        <Textarea name="description" label="Description" />
      </Harness>,
    );
    expect(screen.getByLabelText('Description')).toHaveAttribute('aria-required', 'false');
  });

  it('links helper text with aria-describedby', () => {
    render(
      <Harness>
        <Textarea name="description" label="Description" helperText="Up to 2000 characters" />
      </Harness>,
    );
    expect(screen.getByLabelText('Description')).toHaveAttribute(
      'aria-describedby',
      'description-helper',
    );
    expect(screen.getByText('Up to 2000 characters')).toHaveAttribute('id', 'description-helper');
  });

  it('exposes the error with aria-invalid, aria-describedby and role=alert', () => {
    render(
      <Harness probe={{ name: 'description', errorMessage: 'Description is required' }}>
        <Textarea name="description" label="Description" helperText="Up to 2000 characters" />
      </Harness>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'force error' }));

    const textarea = screen.getByLabelText('Description');
    expect(textarea).toHaveAttribute('aria-invalid', 'true');
    expect(textarea).toHaveAttribute('aria-describedby', 'description-error');
    expect(textarea).toHaveClass(styles.error);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Description is required');
    expect(alert).toHaveAttribute('id', 'description-error');

    expect(screen.queryByText('Up to 2000 characters')).not.toBeInTheDocument();
  });

  it('omits aria-describedby when there is nothing to describe', () => {
    render(
      <Harness>
        <Textarea name="description" label="Description" />
      </Harness>,
    );
    expect(screen.getByLabelText('Description')).not.toHaveAttribute('aria-describedby');
  });
});

describe('Textarea with no form context', () => {
  it('renders instead of returning null on the missing provider', () => {
    render(<Textarea name="description" label="Description" />);
    expect(screen.getByLabelText('Description')).toBeInTheDocument();
  });

  it('manages its own state from defaultValue', () => {
    const onChange = vi.fn();
    render(
      <Textarea
        name="description"
        label="Description"
        defaultValue="A used Shimano reel"
        onChange={onChange}
      />,
    );

    const textarea = screen.getByLabelText('Description');
    expect(textarea).toHaveValue('A used Shimano reel');

    fireEvent.change(textarea, { target: { value: 'Barely used' } });

    expect(textarea).toHaveValue('Barely used');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('stays pinned to a supplied value prop', () => {
    const onChange = vi.fn();
    render(<Textarea name="description" label="Description" value="Pinned" onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Ignored' } });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Description')).toHaveValue('Pinned');
  });

  it('keeps every a11y attribute off the form path', () => {
    render(
      <Textarea
        name="description"
        label="Description"
        isRequired
        error="Description is required"
      />,
    );
    const textarea = screen.getByLabelText(/Description/);
    expect(textarea).toHaveAttribute('aria-required', 'true');
    expect(textarea).toHaveAttribute('aria-invalid', 'true');
    expect(textarea).toHaveAttribute('aria-describedby', 'description-error');
    expect(screen.getByRole('alert')).toHaveTextContent('Description is required');
  });

  it('honors a distinct id when two fields share a name', () => {
    render(
      <>
        <Textarea name="notes" id="notes-a" label="Buyer notes" />
        <Textarea name="notes" id="notes-b" label="Seller notes" />
      </>,
    );
    expect(screen.getByLabelText('Buyer notes')).toHaveAttribute('id', 'notes-a');
    expect(screen.getByLabelText('Seller notes')).toHaveAttribute('id', 'notes-b');
  });
});
