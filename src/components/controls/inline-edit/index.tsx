'use client';

import { useEffect, useRef, useState } from 'react';
import { HiCheck, HiPencil, HiX } from 'react-icons/hi';
import styles from './inline-edit.module.scss';

interface InlineEditProps {
  value: string;
  onSave: (value: string) => Promise<void>;
  onChange?: (value: string) => void;
  maxLength?: number;
  multiline?: boolean;
  placeholder?: string;
  validating?: boolean;
  ariaLabel?: string;
  compact?: boolean;
  /** The keyboard a phone shows for the compact field (`numeric` for a count of years). */
  inputMode?: 'text' | 'numeric';
  readOnly?: boolean;
  /** Returns a message when the trimmed draft cannot be saved; the edit stays open and says so. */
  validate?: (value: string) => string | null;
}

export default function InlineEdit({
  value,
  onSave,
  onChange,
  maxLength,
  multiline = false,
  placeholder,
  validating = false,
  ariaLabel,
  compact = false,
  inputMode,
  readOnly = false,
  validate,
}: InlineEditProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  // Set when an edit ends (Escape, Cancel, Save): the field unmounts, and focus would otherwise
  // fall to <body>. It goes back to the button that opened the edit.
  const returnFocus = useRef(false);

  // While not editing, the draft follows the value. Adjusted during render (compare with the
  // previous inputs) rather than in an effect, so there is no extra committed render.
  const [prevInputs, setPrevInputs] = useState({ value, isEditing });
  if (prevInputs.value !== value || prevInputs.isEditing !== isEditing) {
    setPrevInputs({ value, isEditing });
    if (!isEditing) setDraft(value);
  }

  useEffect(() => {
    if (!isEditing) {
      if (returnFocus.current) {
        returnFocus.current = false;
        triggerRef.current?.focus();
      }
      return;
    }
    if (multiline) {
      textareaRef.current?.focus();
    } else {
      inputRef.current?.focus();
    }
  }, [isEditing, multiline]);

  const handleActivate = () => {
    setDraft(value);
    onChange?.(value);
    setIsEditing(true);
  };

  const finishEditing = () => {
    returnFocus.current = true;
    setIsEditing(false);
  };

  const handleCancel = () => {
    setError(null);
    setDraft(value);
    onChange?.('');
    finishEditing();
  };

  const handleSave = async () => {
    const trimmed = draft.trim();
    const invalid = validate?.(trimmed) ?? null;
    if (invalid) {
      setError(invalid);
      return;
    }
    setError(null);
    if (trimmed === value) {
      // The compact field is never "editing"; leaving it must not pull focus anywhere.
      if (isEditing) finishEditing();
      return;
    }
    setSaving(true);
    try {
      await onSave(trimmed);
      if (isEditing) finishEditing();
    } finally {
      setSaving(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      handleCancel();
      return;
    }
    if (multiline) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSave();
      }
    } else {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSave();
      }
    }
  };

  const errorId = `inline-edit-error-${(ariaLabel ?? 'value').replace(/\s+/g, '-')}`;
  const charCount = draft.length;
  const isOverLimit = maxLength !== undefined && charCount > maxLength;
  const showCounter = multiline && maxLength !== undefined;
  const isDisabled = saving || validating;

  if (readOnly) {
    return (
      <span className={styles.displayText}>
        {value || <span className={styles.placeholder}>{placeholder}</span>}
      </span>
    );
  }

  if (compact) {
    return (
      <div className={styles.compactContainer}>
        <input
          type="text"
          inputMode={inputMode}
          className={styles.compactInput}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            onChange?.(e.target.value);
          }}
          onKeyDown={handleKeyDown}
          onBlur={handleSave}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-label={ariaLabel ?? 'Edit Value'}
          disabled={saving}
        />
      </div>
    );
  }

  if (!isEditing) {
    return (
      <button
        ref={triggerRef}
        type="button"
        className={styles.displayValue}
        onClick={handleActivate}
        aria-label={`Edit ${ariaLabel ?? 'Value'}`}
      >
        <span className={styles.displayText}>
          {value || <span className={styles.placeholder}>{placeholder}</span>}
        </span>
        <span className={styles.editIcon} aria-hidden="true">
          <HiPencil />
        </span>
      </button>
    );
  }

  return (
    <div className={styles.editContainer}>
      {multiline ? (
        <textarea
          ref={textareaRef}
          className={`${styles.input} ${styles.textarea}`}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
            onChange?.(e.target.value);
          }}
          onKeyDown={handleKeyDown}
          maxLength={maxLength !== undefined ? maxLength + 1 : undefined}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? errorId : undefined}
          placeholder={placeholder}
          aria-label={ariaLabel ?? 'Edit Value'}
          aria-multiline="true"
          disabled={isDisabled}
          rows={3}
        />
      ) : (
        <input
          ref={inputRef}
          type="text"
          className={styles.input}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
            onChange?.(e.target.value);
          }}
          onKeyDown={handleKeyDown}
          maxLength={maxLength}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? errorId : undefined}
          placeholder={placeholder}
          aria-label={ariaLabel ?? 'Edit Value'}
          disabled={isDisabled}
        />
      )}

      {showCounter && (
        <span
          className={`${styles.charCounter} ${isOverLimit ? styles.charCounterOver : ''}`}
          aria-live="polite"
        >
          {charCount} / {maxLength}
        </span>
      )}

      {error && (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      )}

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.actionBtn}
          onClick={handleSave}
          disabled={isDisabled || isOverLimit}
          aria-label="Save"
          aria-busy={saving}
        >
          {saving ? (
            <span className={styles.spinner} aria-hidden="true" />
          ) : (
            <HiCheck aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          className={`${styles.actionBtn} ${styles.cancelBtn}`}
          onClick={handleCancel}
          disabled={isDisabled}
          aria-label="Cancel"
        >
          <HiX aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
