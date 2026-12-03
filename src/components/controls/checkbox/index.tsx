import React, { forwardRef, useState } from 'react';
import { Controller, useFormContext, type Control } from 'react-hook-form';
import styles from './checkbox.module.scss';
import { HiOutlineCheck } from 'react-icons/hi';

export interface CheckboxProps {
  name: string;
  /** Defaults to `name`. Pass one when two checkboxes share a name on the same page. */
  id?: string;
  /** Text, or inline content such as links ("I agree to the <a>terms</a>"). */
  label: React.ReactNode;
  helperText?: string;
  /**
   * Standalone validation message. Inside a form context react-hook-form's own
   * error wins, so a call site never has to choose which one applies.
   */
  error?: string;
  /** Pins the checked state. Works on both the form-context and standalone paths. */
  checked?: boolean;
  /** Standalone starting state. Ignored once `checked` is supplied. */
  defaultChecked?: boolean;
  isRequired?: boolean;
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
  onBlur?: () => void;
}

interface CheckboxFieldProps extends Omit<
  CheckboxProps,
  'checked' | 'defaultChecked' | 'error' | 'onChange' | 'onBlur'
> {
  checked: boolean;
  errorMessage?: string;
  inputRef?: React.Ref<HTMLInputElement>;
  onChange: (checked: boolean) => void;
  onBlur: () => void;
}

/**
 * The control itself — markup and every a11y attribute. It is deliberately
 * unaware of react-hook-form so that both paths below render the same checkbox.
 *
 * The real `<input>` stays in the DOM and stays focusable; `checkbox.module.scss`
 * hides it visually and paints the focus ring on the custom box next to it.
 */
const CheckboxField: React.FC<CheckboxFieldProps> = ({
  name,
  id,
  label,
  helperText,
  isRequired = false,
  disabled = false,
  checked,
  errorMessage,
  inputRef,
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
    <div className={styles.checkboxWrapper}>
      <input
        type="checkbox"
        id={fieldId}
        name={name}
        ref={inputRef}
        checked={checked}
        required={isRequired}
        disabled={disabled}
        aria-required={isRequired}
        aria-invalid={errorMessage ? 'true' : 'false'}
        aria-describedby={describedBy || undefined}
        className={styles.checkboxInput}
        onBlur={onBlur}
        onChange={(e) => onChange(e.target.checked)}
      />

      <label htmlFor={fieldId} className={styles.checkboxLabel}>
        <span className={`${styles.customCheckbox} ${checked ? styles.checked : ''}`}>
          {checked && <HiOutlineCheck className={styles.checkIcon} aria-hidden="true" />}
        </span>
        <span className={styles.labelText}>
          {label}
          {/* The asterisk is visual only: `aria-required` announces "required", and spoken text
              here would become part of the checkbox's NAME as well. */}
          {isRequired && (
            <span className={styles.requiredIndicator} aria-hidden="true">
              *
            </span>
          )}
        </span>
      </label>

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
const ControlledCheckbox: React.FC<
  CheckboxProps & { control: Control<any>; forwardedRef?: React.Ref<HTMLInputElement> }
> = ({ control, forwardedRef, checked, defaultChecked, error, onChange, onBlur, ...rest }) => (
  <Controller
    name={rest.name}
    control={control}
    defaultValue={defaultChecked ?? false}
    render={({ field, fieldState: { error: fieldError } }) => (
      <CheckboxField
        {...rest}
        checked={checked ?? Boolean(field.value)}
        inputRef={forwardedRef ?? field.ref}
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
 * Standalone path — no FormProvider anywhere above. Controlled when `checked`
 * is supplied, self-managing from `defaultChecked` otherwise.
 */
const StandaloneCheckbox: React.FC<
  CheckboxProps & { forwardedRef?: React.Ref<HTMLInputElement> }
> = ({ forwardedRef, checked, defaultChecked, error, onChange, onBlur, ...rest }) => {
  const isControlled = checked !== undefined;
  const [internalChecked, setInternalChecked] = useState(defaultChecked ?? false);

  return (
    <CheckboxField
      {...rest}
      checked={isControlled ? checked : internalChecked}
      inputRef={forwardedRef}
      errorMessage={error}
      onChange={(next) => {
        if (!isControlled) setInternalChecked(next);
        onChange?.(next);
      }}
      onBlur={() => onBlur?.()}
    />
  );
};

const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>((props, ref) => {
  const formContext = useFormContext();

  if (!formContext) {
    return <StandaloneCheckbox {...props} forwardedRef={ref ?? undefined} />;
  }

  return (
    <ControlledCheckbox {...props} control={formContext.control} forwardedRef={ref ?? undefined} />
  );
});

Checkbox.displayName = 'Checkbox';

export default Checkbox;
