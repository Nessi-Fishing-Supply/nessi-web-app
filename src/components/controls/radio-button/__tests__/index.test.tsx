/// <reference types="@testing-library/jest-dom" />
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { useForm, useFormContext, FormProvider } from 'react-hook-form';

import RadioButton from '../index';
import styles from '../radio-button.module.scss';

const OPTIONS = [
  { value: 'pickup', label: 'Local pickup' },
  { value: 'shipping', label: 'Shipping' },
];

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

describe('RadioButton', () => {
  it('applies its own CSS module class, not a bare global string', () => {
    render(
      <Harness>
        <RadioButton name="delivery" label="Delivery" options={OPTIONS} />
      </Harness>,
    );
    const radio = screen.getByLabelText('Local pickup');
    expect(radio).toHaveClass(styles.radio);
    expect(radio.className).not.toBe('radio');
  });

  it('exposes a radiogroup named by the legend', () => {
    render(
      <Harness>
        <RadioButton name="delivery" label="Delivery" options={OPTIONS} />
      </Harness>,
    );
    expect(screen.getByRole('radiogroup', { name: /Delivery/ })).toBeInTheDocument();
  });

  it('binds every option label to its own input', () => {
    render(
      <Harness>
        <RadioButton name="delivery" label="Delivery" options={OPTIONS} />
      </Harness>,
    );
    expect(screen.getByLabelText('Local pickup')).toHaveAttribute('id', 'delivery-pickup');
    expect(screen.getByLabelText('Shipping')).toHaveAttribute('id', 'delivery-shipping');
  });

  it('shares one name across the group so arrow keys move within it', () => {
    render(
      <Harness>
        <RadioButton name="delivery" label="Delivery" options={OPTIONS} />
      </Harness>,
    );
    screen.getAllByRole('radio').forEach((radio) => {
      expect(radio).toHaveAttribute('name', 'delivery');
    });
  });

  it('selects an option and writes it back into form state', () => {
    render(
      <Harness
        defaultValues={{ delivery: '' }}
        probe={{ name: 'delivery', errorMessage: 'unused' }}
      >
        <RadioButton name="delivery" label="Delivery" options={OPTIONS} />
      </Harness>,
    );
    fireEvent.click(screen.getByLabelText('Shipping'));
    expect(screen.getByTestId('form-value')).toHaveTextContent('shipping');
    expect(screen.getByLabelText('Shipping')).toBeChecked();
    expect(screen.getByLabelText('Local pickup')).not.toBeChecked();
  });

  it('reflects the value already in form state', () => {
    render(
      <Harness defaultValues={{ delivery: 'pickup' }}>
        <RadioButton name="delivery" label="Delivery" options={OPTIONS} />
      </Harness>,
    );
    expect(screen.getByLabelText('Local pickup')).toBeChecked();
  });

  it('marks the group required, since ARIA puts aria-required on radiogroup not radio', () => {
    render(
      <Harness>
        <RadioButton name="delivery" label="Delivery" options={OPTIONS} isRequired />
      </Harness>,
    );
    expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-required', 'true');
    screen.getAllByRole('radio').forEach((radio) => {
      expect(radio).toBeRequired();
    });
    expect(screen.getByText('(required)')).toBeInTheDocument();
  });

  it('links helper text with aria-describedby', () => {
    render(
      <Harness>
        <RadioButton
          name="delivery"
          label="Delivery"
          options={OPTIONS}
          helperText="Buyers see this at checkout"
        />
      </Harness>,
    );
    expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-describedby', 'delivery-helper');
  });

  it('exposes the error with aria-invalid, aria-describedby and role=alert', () => {
    render(
      <Harness probe={{ name: 'delivery', errorMessage: 'Pick a delivery method' }}>
        <RadioButton
          name="delivery"
          label="Delivery"
          options={OPTIONS}
          helperText="Buyers see this at checkout"
        />
      </Harness>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'force error' }));

    const group = screen.getByRole('radiogroup');
    expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(group).toHaveAttribute('aria-describedby', 'delivery-error');

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Pick a delivery method');
    expect(alert).toHaveAttribute('id', 'delivery-error');

    expect(screen.queryByText('Buyers see this at checkout')).not.toBeInTheDocument();
  });
});
