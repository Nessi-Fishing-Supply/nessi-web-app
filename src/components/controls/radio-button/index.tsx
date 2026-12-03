import React, { useState } from 'react';
import { Controller, useFormContext, type Control } from 'react-hook-form';

import styles from './radio-button.module.scss';

interface RadioOption {
  value: string;
  label: string;
  /** A line under the label, read as the option's description (`aria-describedby`). */
  description?: string;
}

export interface RadioButtonProps {
  name: string;
  /** Defaults to `name`. Pass one when two groups share a name on the same page. */
  id?: string;
  label?: string;
  options: RadioOption[];
  helperText?: string;
  /**
   * Standalone validation message. Inside a form context react-hook-form's own
   * error wins, so a call site never has to choose which one applies.
   */
  error?: string;
  /** Pins the selected value. Works on both the form-context and standalone paths. */
  value?: string;
  /** Standalone starting value. Ignored once `value` is supplied. */
  defaultValue?: string;
  isRequired?: boolean;
  disabled?: boolean;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  /**
   * `list` (default): bare radios with their labels. `cards`: a bordered list of rows, each a
   * whole-row target with the label and description, the chosen row edged and washed in green.
   */
  variant?: 'list' | 'cards';
  /** Keep the legend for assistive tech only, when a visible heading already names the group. */
  hideLabel?: boolean;
  /** Marks the first radio as where a wizard sends focus on a validation error. */
  errorFocus?: boolean;
  /** Another element that describes the group (a step's own error message). */
  describedBy?: string;
  /** Placement on the fieldset only, never the radios' look. */
  className?: string;
}

interface RadioGroupFieldProps extends Omit<
  RadioButtonProps,
  'value' | 'defaultValue' | 'error' | 'onChange' | 'onBlur'
> {
  value: string;
  errorMessage?: string;
  firstRadioRef?: React.Ref<HTMLInputElement>;
  onChange: (value: string) => void;
  onBlur: () => void;
}

/**
 * The group itself — markup and every a11y attribute. It is deliberately
 * unaware of react-hook-form so that both paths below render the same group.
 */
const RadioGroupField: React.FC<RadioGroupFieldProps> = ({
  name,
  id,
  label,
  options,
  helperText,
  isRequired = false,
  disabled = false,
  variant = 'list',
  hideLabel = false,
  errorFocus = false,
  describedBy: callerDescribedBy,
  className,
  value,
  errorMessage,
  firstRadioRef,
  onChange,
  onBlur,
}) => {
  const fieldId = id ?? name;
  const errorId = `${fieldId}-error`;
  const helperId = `${fieldId}-helper`;
  const isCards = variant === 'cards';

  const describedBy = [
    callerDescribedBy,
    errorMessage ? errorId : undefined,
    helperText && !errorMessage ? helperId : undefined,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <fieldset
      className={[styles.wrapper, className].filter(Boolean).join(' ')}
      data-variant={variant}
      role="radiogroup"
      aria-required={isRequired}
      aria-invalid={errorMessage ? 'true' : 'false'}
      aria-describedby={describedBy || undefined}
      disabled={disabled}
    >
      {label && (
        <legend className={hideLabel ? 'sr-only' : styles.label}>
          {label}
          {/* Visual only: aria-required announces it, and text here would join the group's name. */}
          {isRequired && !hideLabel && <span aria-hidden="true">*</span>}
        </legend>
      )}
      <div className={isCards ? styles.cards : styles.options}>
        {options.map((option, index) => {
          const optionId = `${fieldId}-${option.value}`;
          const descriptionId = option.description ? `${optionId}-description` : undefined;
          const isChecked = value === option.value;

          return (
            <div
              key={option.value}
              className={
                isCards
                  ? [styles.card, isChecked && styles.cardSelected].filter(Boolean).join(' ')
                  : styles.option
              }
            >
              <input
                type="radio"
                id={optionId}
                name={name}
                value={option.value}
                checked={isChecked}
                className={styles.radio}
                required={isRequired}
                aria-describedby={descriptionId}
                data-error-focus={errorFocus && index === 0 ? true : undefined}
                onBlur={onBlur}
                onChange={() => onChange(option.value)}
                ref={index === 0 ? firstRadioRef : undefined}
              />
              {/* The label names the option; the description sits beside it, outside the label,
                  so it is the option's description rather than part of its name. In a card the
                  label stretches over the whole row, so the row is still one tap target. */}
              <span className={styles.optionText}>
                <label htmlFor={optionId} className={styles.optionLabel}>
                  {option.label}
                </label>
                {option.description && (
                  <span id={descriptionId} className={styles.optionDescription}>
                    {option.description}
                  </span>
                )}
              </span>
            </div>
          );
        })}
      </div>
      {helperText && !errorMessage && (
        <small id={helperId} className={styles.helperText}>
          {helperText}
        </small>
      )}
      {errorMessage && (
        <small id={errorId} className={styles.errorText} role="alert">
          {errorMessage}
        </small>
      )}
    </fieldset>
  );
};

/** react-hook-form path: unchanged behavior for every existing call site. */
const ControlledRadioButton: React.FC<RadioButtonProps & { control: Control<any> }> = ({
  control,
  value,
  defaultValue,
  error,
  onChange,
  onBlur,
  ...rest
}) => (
  <Controller
    name={rest.name}
    control={control}
    defaultValue={defaultValue ?? ''}
    render={({ field, fieldState: { error: fieldError } }) => (
      <RadioGroupField
        {...rest}
        value={value ?? (field.value as string) ?? ''}
        firstRadioRef={field.ref}
        errorMessage={fieldError?.message ?? error}
        onChange={(next) => {
          field.onChange(next);
          onChange?.(next);
        }}
        onBlur={() => {
          field.onBlur();
          onBlur?.();
        }}
      />
    )}
  />
);

/**
 * Standalone path — no FormProvider anywhere above. Controlled when `value` is
 * supplied, self-managing from `defaultValue` otherwise.
 */
const StandaloneRadioButton: React.FC<RadioButtonProps> = ({
  value,
  defaultValue,
  error,
  onChange,
  onBlur,
  ...rest
}) => {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue ?? '');

  return (
    <RadioGroupField
      {...rest}
      value={isControlled ? value : internalValue}
      errorMessage={error}
      onChange={(next) => {
        if (!isControlled) setInternalValue(next);
        onChange?.(next);
      }}
      onBlur={() => onBlur?.()}
    />
  );
};

const RadioButton: React.FC<RadioButtonProps> = (props) => {
  const formContext = useFormContext();

  if (!formContext) {
    return <StandaloneRadioButton {...props} />;
  }

  return <ControlledRadioButton {...props} control={formContext.control} />;
};

export default RadioButton;
