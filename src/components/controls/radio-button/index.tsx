import React from 'react';
import { Controller, useFormContext } from 'react-hook-form';

import styles from './radio-button.module.scss';

interface RadioOption {
  value: string;
  label: string;
}

interface RadioButtonProps {
  name: string;
  label?: string;
  options: RadioOption[];
  helperText?: string;
  isRequired?: boolean;
}

const RadioButton: React.FC<RadioButtonProps> = ({
  name,
  label,
  options,
  helperText,
  isRequired = false,
}) => {
  const formContext = useFormContext();

  if (!formContext) {
    return null;
  }

  const { control } = formContext;

  const errorId = `${name}-error`;
  const helperId = `${name}-helper`;

  return (
    <Controller
      name={name}
      control={control}
      defaultValue=""
      render={({ field, fieldState: { error } }) => {
        const describedBy = [
          error ? errorId : undefined,
          helperText && !error ? helperId : undefined,
        ]
          .filter(Boolean)
          .join(' ');

        return (
          <fieldset
            className={styles.wrapper}
            role="radiogroup"
            aria-required={isRequired}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={describedBy || undefined}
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
                const optionId = `${name}-${option.value}`;

                return (
                  <div key={option.value} className={styles.option}>
                    <input
                      type="radio"
                      id={optionId}
                      name={field.name}
                      value={option.value}
                      checked={field.value === option.value}
                      className={styles.radio}
                      required={isRequired}
                      onBlur={field.onBlur}
                      onChange={() => field.onChange(option.value)}
                      ref={index === 0 ? field.ref : undefined}
                    />
                    <label htmlFor={optionId} className={styles.optionLabel}>
                      {option.label}
                    </label>
                  </div>
                );
              })}
            </div>
            {helperText && !error && (
              <small id={helperId} className={styles.helperText}>
                {helperText}
              </small>
            )}
            {error && (
              <small id={errorId} className={styles.errorText} role="alert">
                {error.message}
              </small>
            )}
          </fieldset>
        );
      }}
    />
  );
};

export default RadioButton;
