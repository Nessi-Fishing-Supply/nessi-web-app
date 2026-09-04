import React from 'react';
import { Controller, useFormContext } from 'react-hook-form';

import styles from './text-area.module.scss';

interface TextareaProps {
  name: string;
  label?: string;
  value?: string;
  placeholder?: string;
  helperText?: string;
  rows?: number;
  onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  isRequired?: boolean;
}

const Textarea: React.FC<TextareaProps> = ({
  name,
  label,
  value,
  placeholder,
  helperText,
  rows = 5,
  onChange,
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
            <textarea
              {...field}
              id={name}
              value={value ?? field.value}
              rows={rows}
              placeholder={placeholder}
              className={`${styles.textarea} ${error ? styles.error : ''}`}
              required={isRequired}
              aria-required={isRequired}
              aria-invalid={error ? 'true' : 'false'}
              aria-describedby={describedBy || undefined}
              onChange={(e) => {
                field.onChange(e);
                if (onChange) onChange(e);
              }}
            />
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

export default Textarea;
