/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

import { Harness } from '../../__tests__/form-harness';

import RadioButton from '../index';
import styles from '../radio-button.module.scss';

const OPTIONS = [
  { value: 'pickup', label: 'Local pickup' },
  { value: 'shipping', label: 'Shipping' },
];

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
    // aria-required announces it; the legend, and so the group's name, stays the label alone.
    expect(screen.getByRole('radiogroup', { name: 'Delivery' })).toBeInTheDocument();
  });

  describe('options with a description', () => {
    const DESCRIBED = [
      { value: 'new', label: 'New', description: 'Never used, in the box.' },
      { value: 'used', label: 'Used', description: 'Fished, with honest wear.' },
    ];

    it('associates each description with its own option through aria-describedby', () => {
      render(<RadioButton name="condition" label="Condition" options={DESCRIBED} />);

      const radio = screen.getByRole('radio', { name: 'New' });
      expect(radio).toHaveAccessibleDescription('Never used, in the box.');
      expect(screen.getByRole('radio', { name: 'Used' })).toHaveAccessibleDescription(
        'Fished, with honest wear.',
      );
    });

    it('keeps the option name to its label, not label plus description', () => {
      render(<RadioButton name="condition" label="Condition" options={DESCRIBED} />);
      expect(screen.getByRole('radio', { name: 'Used' })).toBeInTheDocument();
    });

    it('renders the card variant as the same radios, checked by value', () => {
      render(
        <RadioButton
          name="condition"
          label="Condition"
          variant="cards"
          options={DESCRIBED}
          value="used"
        />,
      );
      expect(screen.getByRole('radio', { name: 'Used' })).toBeChecked();
      expect(screen.getByRole('radio', { name: 'New' })).not.toBeChecked();
    });
  });

  it('marks the first option as where focus goes on an error, only while errorFocus', () => {
    const { rerender } = render(
      <RadioButton name="delivery" label="Delivery" options={OPTIONS} errorFocus />,
    );
    const [first, second] = screen.getAllByRole('radio');
    expect(first).toHaveAttribute('data-error-focus');
    expect(second).not.toHaveAttribute('data-error-focus');

    rerender(<RadioButton name="delivery" label="Delivery" options={OPTIONS} />);
    expect(screen.getAllByRole('radio')[0]).not.toHaveAttribute('data-error-focus');
  });

  it('can hide its legend visually and still name the group', () => {
    render(<RadioButton name="delivery" label="Delivery" options={OPTIONS} hideLabel />);
    expect(screen.getByRole('radiogroup', { name: 'Delivery' })).toBeInTheDocument();
  });

  it('adds a caller message to the group description', () => {
    render(
      <>
        <p id="delivery-problem">Pick one to continue.</p>
        <RadioButton
          name="delivery"
          label="Delivery"
          options={OPTIONS}
          describedBy="delivery-problem"
        />
      </>,
    );
    expect(screen.getByRole('radiogroup')).toHaveAccessibleDescription('Pick one to continue.');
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

describe('RadioButton with no form context', () => {
  it('renders instead of returning null on the missing provider', () => {
    render(<RadioButton name="delivery" label="Delivery" options={OPTIONS} />);
    expect(screen.getByRole('radiogroup', { name: /Delivery/ })).toBeInTheDocument();
  });

  it('manages its own state from defaultValue', () => {
    const onChange = vi.fn();
    render(
      <RadioButton
        name="delivery"
        label="Delivery"
        options={OPTIONS}
        defaultValue="pickup"
        onChange={onChange}
      />,
    );

    expect(screen.getByLabelText('Local pickup')).toBeChecked();

    fireEvent.click(screen.getByLabelText('Shipping'));

    expect(screen.getByLabelText('Shipping')).toBeChecked();
    expect(onChange).toHaveBeenCalledWith('shipping');
  });

  it('stays pinned to a supplied value prop', () => {
    const onChange = vi.fn();
    render(
      <RadioButton
        name="delivery"
        label="Delivery"
        options={OPTIONS}
        value="pickup"
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByLabelText('Shipping'));

    expect(onChange).toHaveBeenCalledWith('shipping');
    expect(screen.getByLabelText('Local pickup')).toBeChecked();
  });

  it('keeps every a11y attribute off the form path', () => {
    render(
      <RadioButton
        name="delivery"
        label="Delivery"
        options={OPTIONS}
        isRequired
        error="Pick a delivery method"
      />,
    );
    const group = screen.getByRole('radiogroup');
    expect(group).toHaveAttribute('aria-required', 'true');
    expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(group).toHaveAttribute('aria-describedby', 'delivery-error');
    expect(screen.getByRole('alert')).toHaveTextContent('Pick a delivery method');
  });

  it('honors a distinct id when two groups share a name', () => {
    render(<RadioButton name="delivery" id="delivery-b" label="Delivery" options={OPTIONS} />);
    expect(screen.getByLabelText('Local pickup')).toHaveAttribute('id', 'delivery-b-pickup');
  });

  it('disables every radio in the group when asked', () => {
    render(<RadioButton name="delivery" label="Delivery" options={OPTIONS} disabled />);
    screen.getAllByRole('radio').forEach((radio) => {
      expect(radio).toBeDisabled();
    });
  });
});
