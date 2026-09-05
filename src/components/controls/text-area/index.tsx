import React, { useState } from 'react';
import { Controller, useFormContext, type Control } from 'react-hook-form';

import styles from './text-area.module.scss';

export interface TextareaProps {
  name: string;
  /** Defaults to `name`. Pass one when two fields share a name on the same page. */
  id?: string;
  label?: string;
  /** Pins the field's value. Works on both the form-context and standalone paths. */
  value?: string;
  /** Standalone starting value. Ignored once `value` is supplied. */
  defaultValue?: string;
  placeholder?: string;
  helperText?: string;
  /**
   * Standalone validation message. Inside a form context react-hook-form's own
   * error wins, so a call site never has to choose which one applies.
   */
  error?: string;
  rows?: number;
  maxLength?: number;
  isRequired?: boolean;
  disabled?: boolean;
  onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLTextAreaElement>) => void;
}

interface TextareaFieldProps extends Omit<
  TextareaProps,
  'value' | 'defaultValue' | 'error' | 'onChange' | 'onBlur'
> {
  value: string;
  errorMessage?: string;
  textareaRef?: React.Ref<HTMLTextAreaElement>;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onBlur: (e: React.FocusEvent<HTMLTextAreaElement>) => void;
}

/**
 * The control itself — markup and every a11y attribute. It is deliberately
 * unaware of react-hook-form so that both paths below render the same textarea.
 */
const TextareaField: React.FC<TextareaFieldProps> = ({
  name,
  id,
  label,
  placeholder,
  helperText,
  rows = 5,
  maxLength,
  isRequired = false,
  disabled = false,
  value,
  errorMessage,
  textareaRef,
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
    <div className={styles.wrapper}>
      {label && (
        <label className={styles.label} htmlFor={fieldId}>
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
        id={fieldId}
        name={name}
        ref={textareaRef}
        value={value}
        rows={rows}
        maxLength={maxLength}
        placeholder={placeholder}
        className={`${styles.textarea} ${errorMessage ? styles.error : ''}`}
        required={isRequired}
        disabled={disabled}
        aria-required={isRequired}
        aria-invalid={errorMessage ? 'true' : 'false'}
        aria-describedby={describedBy || undefined}
        onChange={onChange}
        onBlur={onBlur}
      />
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
    </div>
  );
};

/** react-hook-form path: unchanged behavior for every existing call site. */
const ControlledTextarea: React.FC<TextareaProps & { control: Control<any> }> = ({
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
      <TextareaField
        {...rest}
        value={value ?? (field.value as string) ?? ''}
        textareaRef={field.ref}
        errorMessage={fieldError?.message ?? error}
        onChange={(e) => {
          field.onChange(e);
          onChange?.(e);
        }}
        onBlur={(e) => {
          field.onBlur();
          onBlur?.(e);
        }}
      />
    )}
  />
);

/**
 * Standalone path — no FormProvider anywhere above. Controlled when `value` is
 * supplied, self-managing from `defaultValue` otherwise.
 */
const StandaloneTextarea: React.FC<TextareaProps> = ({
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
    <TextareaField
      {...rest}
      value={isControlled ? value : internalValue}
      errorMessage={error}
      onChange={(e) => {
        if (!isControlled) setInternalValue(e.target.value);
        onChange?.(e);
      }}
      onBlur={(e) => onBlur?.(e)}
    />
  );
};

const Textarea: React.FC<TextareaProps> = (props) => {
  const formContext = useFormContext();

  if (!formContext) {
    return <StandaloneTextarea {...props} />;
  }

  return <ControlledTextarea {...props} control={formContext.control} />;
};

export default Textarea;
