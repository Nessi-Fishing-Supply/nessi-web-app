import React, { useState } from 'react';
import { Controller, useFormContext, type Control } from 'react-hook-form';

import styles from './radio-button.module.scss';

interface RadioOption {
  value: string;
  label: string;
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
  value,
  errorMessage,
  firstRadioRef,
  onChange,
  onBlur,
}) => {
  const fieldId = id ?? name;
  const errorId = `${fieldId}-error`;
  const helperId = `${fieldId}-helper`;

  const describedBy = [
    errorMessage ? errorId : undefined,
    helperText && !errorMessage ? helperId : undefined,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <fieldset
      className={styles.wrapper}
      role="radiogroup"
      aria-required={isRequired}
      aria-invalid={errorMessage ? 'true' : 'false'}
      aria-describedby={describedBy || undefined}
      disabled={disabled}
    >
      {label && (
        <legend className={styles.label}>
          {label}
          {isRequired && (
            <>
              <span aria-hidden="true">*</span>
              <span className="sr-only"> (required)</span>
            </>
          )}
        </legend>
      )}
      <div className={styles.options}>
        {options.map((option, index) => {
          const optionId = `${fieldId}-${option.value}`;

          return (
            <div key={option.value} className={styles.option}>
              <input
                type="radio"
                id={optionId}
                name={name}
                value={option.value}
                checked={value === option.value}
                className={styles.radio}
                required={isRequired}
                onBlur={onBlur}
                onChange={() => onChange(option.value)}
                ref={index === 0 ? firstRadioRef : undefined}
              />
              <label htmlFor={optionId} className={styles.optionLabel}>
                {option.label}
              </label>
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
