import React, { useState } from 'react';
import { Controller, useFormContext, type Control } from 'react-hook-form';
import { HiChevronDown } from 'react-icons/hi';

import styles from './select.module.scss';

interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  name: string;
  /** Defaults to `name`. Pass one when two fields share a name on the same page. */
  id?: string;
  label?: string;
  options: SelectOption[];
  placeholder?: string;
  helperText?: string;
  /**
   * Standalone validation message. Inside a form context react-hook-form's own
   * error wins, so a call site never has to choose which one applies.
   */
  error?: string;
  /** Pins the field's value. Works on both the form-context and standalone paths. */
  value?: string;
  /** Standalone starting value. Ignored once `value` is supplied. */
  defaultValue?: string;
  isRequired?: boolean;
  disabled?: boolean;
  autoComplete?: string;
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLSelectElement>) => void;
}

interface SelectFieldProps extends Omit<
  SelectProps,
  'value' | 'defaultValue' | 'error' | 'onChange' | 'onBlur'
> {
  value: string;
  errorMessage?: string;
  selectRef?: React.Ref<HTMLSelectElement>;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  onBlur: (e: React.FocusEvent<HTMLSelectElement>) => void;
}

/**
 * The control itself — markup and every a11y attribute. It is deliberately
 * unaware of react-hook-form so that both paths below render the same select.
 */
const SelectField: React.FC<SelectFieldProps> = ({
  name,
  id,
  label,
  options,
  placeholder,
  helperText,
  isRequired = false,
  disabled = false,
  autoComplete,
  value,
  errorMessage,
  selectRef,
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
      <div className={styles.container}>
        <select
          id={fieldId}
          name={name}
          ref={selectRef}
          value={value}
          className={`${styles.select} ${errorMessage ? styles.error : ''} ${
            value ? '' : styles.unselected
          }`}
          required={isRequired}
          disabled={disabled}
          aria-required={isRequired}
          aria-invalid={errorMessage ? 'true' : 'false'}
          aria-describedby={describedBy || undefined}
          autoComplete={autoComplete}
          onChange={onChange}
          onBlur={onBlur}
        >
          <option value="">{placeholder ?? 'Select an Option'}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <HiChevronDown className={styles.chevron} aria-hidden="true" />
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
    </div>
  );
};

/** react-hook-form path: unchanged behavior for every existing call site. */
const ControlledSelect: React.FC<SelectProps & { control: Control<any> }> = ({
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
      <SelectField
        {...rest}
        value={value ?? (field.value as string) ?? ''}
        selectRef={field.ref}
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
const StandaloneSelect: React.FC<SelectProps> = ({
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
    <SelectField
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

const Select: React.FC<SelectProps> = (props) => {
  const formContext = useFormContext();

  if (!formContext) {
    return <StandaloneSelect {...props} />;
  }

  return <ControlledSelect {...props} control={formContext.control} />;
};

export default Select;
