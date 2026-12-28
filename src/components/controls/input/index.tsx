import React, { useState } from 'react';
import { Controller, useFormContext, type Control } from 'react-hook-form';
import styles from './input.module.scss';
import { HiEye, HiEyeOff } from 'react-icons/hi';
import { FaCheckCircle } from 'react-icons/fa';

export interface InputProps {
  name: string;
  /** Defaults to `name`. Pass one when two fields share a name on the same page. */
  id?: string;
  label?: string;
  /** Pins the field's value. Works on both the form-context and standalone paths. */
  value?: string;
  /** Standalone starting value. Ignored once `value` is supplied. */
  defaultValue?: string;
  helperText?: string;
  /**
   * Standalone validation message. Inside a form context react-hook-form's own
   * error wins, so a call site never has to choose which one applies.
   */
  error?: string;
  icon?: React.ReactNode;
  type?: string;
  placeholder?: string;
  isRequired?: boolean;
  disabled?: boolean;
  showPasswordStrength?: boolean;
  autoComplete?: string;
  /**
   * A unit set inside the field, before or after the value: "$", "lb", "oz". Decorative (the
   * label or `ariaLabel` names the unit), so every money and measure field is this one control.
   */
  prefix?: string;
  suffix?: string;
  /** `lg` is the figure a page is about (a listing's price): taller, with a larger value. */
  size?: 'md' | 'lg';
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  min?: number;
  max?: number;
  /** The accessible name of a field with no visible label of its own (one of a labeled pair). */
  ariaLabel?: string;
  /** The id of an element elsewhere that describes the field (a live result it drives). */
  describedBy?: string;
  /** Standalone path only: the input element, for a dialog's initial focus. */
  inputRef?: React.Ref<HTMLInputElement>;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
}

/** What the presentational field needs, whichever path supplied it. */
interface InputFieldProps extends Omit<
  InputProps,
  'value' | 'defaultValue' | 'error' | 'onChange' | 'onBlur'
> {
  value: string;
  errorMessage?: string;
  isSuccess?: boolean;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBlur: (e: React.FocusEvent<HTMLInputElement>) => void;
}

/**
 * The field itself — markup, local UI state and every a11y attribute. It is
 * deliberately unaware of react-hook-form so that both paths below render
 * pixel-for-pixel the same control.
 */
const InputField: React.FC<InputFieldProps> = ({
  name,
  id,
  label,
  helperText,
  icon,
  type = 'text',
  placeholder,
  isRequired = false,
  disabled = false,
  showPasswordStrength = false,
  autoComplete,
  prefix,
  suffix,
  size = 'md',
  inputMode,
  min,
  max,
  ariaLabel,
  describedBy: describedByExtra,
  value,
  errorMessage,
  isSuccess = false,
  inputRef,
  onChange,
  onBlur,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(0);
  const [showProgressBar, setShowProgressBar] = useState(false);
  const [passwordRequirements, setPasswordRequirements] = useState({
    length: false,
    uppercase: false,
    lowercase: false,
    number: false,
    specialChar: false,
  });

  const fieldId = id ?? name;
  const errorId = `${fieldId}-error`;
  const helperId = `${fieldId}-helper`;
  const requirementsId = `${fieldId}-requirements`;

  const togglePasswordVisibility = () => {
    setIsPasswordVisible((prevState) => !prevState);
  };

  const checkPasswordStrength = (password: string) => {
    let strength = 0;
    const requirements = {
      length: password.length >= 8,
      uppercase: /[A-Z]/.test(password),
      lowercase: /[a-z]/.test(password),
      number: /\d/.test(password),
      specialChar: /[!@#$%^&*(),.?":{}|<>]/.test(password),
    };

    setPasswordRequirements(requirements);

    if (requirements.length) strength += 1;
    if (requirements.uppercase) strength += 1;
    if (requirements.lowercase) strength += 1;
    if (requirements.number) strength += 1;
    if (requirements.specialChar) strength += 1;

    if (strength > 4) strength = 4;
    setPasswordStrength(strength);
  };

  const getStrengthClass = () => {
    switch (passwordStrength) {
      case 0:
      case 1:
        return styles.weak;
      case 2:
        return styles.fair;
      case 3:
        return styles.good;
      case 4:
        return styles.strong;
      default:
        return '';
    }
  };

  const getStrengthLabel = () => {
    switch (passwordStrength) {
      case 0:
      case 1:
        return 'Weak';
      case 2:
        return 'Fair';
      case 3:
        return 'Good';
      case 4:
        return 'Strong';
      default:
        return '';
    }
  };

  const describedBy = [
    errorMessage ? errorId : undefined,
    helperText && !errorMessage ? helperId : undefined,
    describedByExtra,
    showPasswordStrength ? requirementsId : undefined,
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
      <div
        className={`${styles.container}
              ${errorMessage ? styles.error : ''}
              ${isSuccess ? styles.success : ''}
              ${isFocused ? styles.focused : ''}
              ${disabled ? styles.disabled : ''}`}
        data-size={size}
      >
        {prefix && (
          <span className={styles.affix} aria-hidden="true">
            {prefix}
          </span>
        )}
        <input
          id={fieldId}
          name={name}
          ref={inputRef}
          type={type === 'password' && isPasswordVisible ? 'text' : type}
          placeholder={placeholder}
          value={value}
          className={styles.input}
          required={isRequired}
          disabled={disabled}
          aria-required={isRequired}
          aria-invalid={errorMessage ? 'true' : 'false'}
          aria-describedby={describedBy || undefined}
          aria-label={ariaLabel}
          autoComplete={autoComplete}
          inputMode={inputMode}
          min={min}
          max={max}
          onFocus={() => setIsFocused(true)}
          onBlur={(e) => {
            setIsFocused(false);
            if (!e.target.value) {
              setShowProgressBar(false);
            }
            onBlur(e);
          }}
          onChange={(e) => {
            onChange(e);
            if (type === 'password' && showPasswordStrength) {
              checkPasswordStrength(e.target.value);
              setShowProgressBar(!!e.target.value);
            }
          }}
        />
        {suffix && (
          <span className={styles.affix} aria-hidden="true">
            {suffix}
          </span>
        )}
        {icon && <span className={styles.icon}>{icon}</span>}

        {type === 'password' && (
          <button
            type="button"
            className={styles.toggleButton}
            onClick={togglePasswordVisibility}
            aria-label={
              isPasswordVisible
                ? `Hide password for ${label || name}`
                : `Show password for ${label || name}`
            }
            aria-controls={fieldId}
          >
            {isPasswordVisible ? <HiEyeOff aria-hidden="true" /> : <HiEye aria-hidden="true" />}
          </button>
        )}
      </div>

      {showPasswordStrength && showProgressBar && (
        <>
          <div
            className={styles.passwordStrengthBar}
            role="progressbar"
            aria-valuenow={passwordStrength}
            aria-valuemin={0}
            aria-valuemax={4}
            aria-label={`Password strength: ${getStrengthLabel()}`}
          >
            <div
              className={`${styles.passwordStrengthProgress} ${getStrengthClass()}`}
              style={{ width: `${(passwordStrength / 4) * 100}%` }}
            />
            <small className={styles.passwordStrengthText}>{getStrengthLabel()}</small>
          </div>
          <ul className={styles.passwordRequirements} id={requirementsId}>
            <li>
              At least 8 characters{' '}
              {passwordRequirements.length && (
                <FaCheckCircle className={styles.checkIcon} aria-hidden="true" />
              )}
              {passwordRequirements.length && <span className="sr-only">(met)</span>}
            </li>
            <li>
              At least one uppercase letter{' '}
              {passwordRequirements.uppercase && (
                <FaCheckCircle className={styles.checkIcon} aria-hidden="true" />
              )}
              {passwordRequirements.uppercase && <span className="sr-only">(met)</span>}
            </li>
            <li>
              At least one lowercase letter{' '}
              {passwordRequirements.lowercase && (
                <FaCheckCircle className={styles.checkIcon} aria-hidden="true" />
              )}
              {passwordRequirements.lowercase && <span className="sr-only">(met)</span>}
            </li>
            <li>
              At least one number{' '}
              {passwordRequirements.number && (
                <FaCheckCircle className={styles.checkIcon} aria-hidden="true" />
              )}
              {passwordRequirements.number && <span className="sr-only">(met)</span>}
            </li>
            <li>
              At least one special character{' '}
              {passwordRequirements.specialChar && (
                <FaCheckCircle className={styles.checkIcon} aria-hidden="true" />
              )}
              {passwordRequirements.specialChar && <span className="sr-only">(met)</span>}
            </li>
          </ul>
        </>
      )}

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
const ControlledInput: React.FC<InputProps & { control: Control<any> }> = ({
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
    render={({ field, fieldState: { error: fieldError, isTouched, isDirty } }) => (
      <InputField
        {...rest}
        value={value ?? (field.value as string) ?? ''}
        inputRef={field.ref}
        errorMessage={fieldError?.message ?? error}
        isSuccess={isTouched && !fieldError && isDirty}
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
 * supplied, self-managing from `defaultValue` otherwise. This is what lets the
 * shared field be adopted outside react-hook-form at all.
 */
const StandaloneInput: React.FC<InputProps> = ({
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
    <InputField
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

const Input: React.FC<InputProps> = (props) => {
  const formContext = useFormContext();

  if (!formContext) {
    return <StandaloneInput {...props} />;
  }

  return <ControlledInput {...props} control={formContext.control} />;
};

export default Input;
