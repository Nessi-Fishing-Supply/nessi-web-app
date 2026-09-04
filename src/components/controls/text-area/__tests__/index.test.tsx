/// <reference types="@testing-library/jest-dom" />
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { useForm, useFormContext, FormProvider } from 'react-hook-form';

import Textarea from '../index';
import styles from '../text-area.module.scss';

/**
 * Reads form state back out through the DOM and lets a test push a validation
 * error in, so the harness never has to hoist the form API out of render.
 */
function FormProbe({ name, errorMessage }: { name: string; errorMessage: string }) {
  const { watch, setError } = useFormContext();

  return (
    <>
      <span data-testid="form-value">{String(watch(name) ?? '')}</span>
      <button type="button" onClick={() => setError(name, { message: errorMessage })}>
        force error
      </button>
    </>
  );
}

function Harness({
  children,
  defaultValues = {},
  probe,
}: {
  children: React.ReactNode;
  defaultValues?: Record<string, unknown>;
  probe?: { name: string; errorMessage: string };
}) {
  const methods = useForm({ defaultValues });

  return (
    <FormProvider {...methods}>
      {children}
      {probe && <FormProbe name={probe.name} errorMessage={probe.errorMessage} />}
    </FormProvider>
  );
}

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

  it('honors a custom row count', () => {
    render(
      <Harness>
        <Textarea name="description" label="Description" rows={9} />
      </Harness>,
    );
    expect(screen.getByLabelText('Description')).toHaveAttribute('rows', '9');
  });
});
