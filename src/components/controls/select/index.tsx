import React from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { HiChevronDown } from 'react-icons/hi';

import styles from './select.module.scss';

interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  name: string;
  label?: string;
  options: SelectOption[];
  placeholder?: string;
  helperText?: string;
  isRequired?: boolean;
  autoComplete?: string;
}

const Select: React.FC<SelectProps> = ({
  name,
  label,
  options,
  placeholder,
  helperText,
  isRequired = false,
  autoComplete,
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
          <div className={styles.wrapper}>
            {label && (
              <label className={styles.label} htmlFor={name}>
                {label}
                {isRequired && (
                  <>
                    <span aria-hidden="true">*</span>
                    <span className="sr-only"> (required)</span>
                  </>
                )}
              </label>
            )}
            <div className={styles.container}>
              <select
                {...field}
                id={name}
                className={`${styles.select} ${error ? styles.error : ''} ${
                  field.value ? '' : styles.unselected
                }`}
                required={isRequired}
                aria-required={isRequired}
                aria-invalid={error ? 'true' : 'false'}
                aria-describedby={describedBy || undefined}
                autoComplete={autoComplete}
              >
                <option value="">{placeholder ?? 'Select an option'}</option>
                {options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <HiChevronDown className={styles.chevron} aria-hidden="true" />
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
          </div>
        );
      }}
    />
  );
};

export default Select;
