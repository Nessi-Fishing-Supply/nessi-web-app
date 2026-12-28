import { useCallback, useEffect, useRef, useState } from 'react';

interface AutosaveOptions<T> {
  /** Writes the value. Called with the newest value only, and never while a write is in flight. */
  save: (value: T) => Promise<unknown>;
  /** Once, when everything the member changed has been written. */
  onSaved?: () => void;
  /** Once, when a write fails. The field goes back to the stored value. */
  onError?: () => void;
}

/**
 * A field that saves as the member changes it, with no Save button.
 *
 * Returns the value to show and a setter. The setter shows the new value at once and writes it;
 * a change made while a write is in flight waits, and only the newest waiting value is written.
 *
 * Two things this exists to prevent, both of which lost selections on the account page:
 *
 * 1. Building the next value from the stored one. The stored value changes only when the save and
 *    its refetch come back, so a second tap before then started from the old list and its save
 *    replaced the first tap's. The value returned here already includes every tap.
 * 2. Two writes of one field in flight together. They can arrive in either order, and the last to
 *    arrive wins, not the last one made.
 */
export function useAutosaveField<T>(
  stored: T,
  { save, onSaved, onError }: AutosaveOptions<T>,
): [T, (next: T) => void] {
  const [draft, setDraft] = useState<{ value: T } | null>(null);
  const waiting = useRef<{ value: T } | null>(null);
  const writing = useRef(false);

  const handlers = useRef({ save, onSaved, onError });
  useEffect(() => {
    handlers.current = { save, onSaved, onError };
  });

  const set = useCallback((next: T) => {
    setDraft({ value: next });
    waiting.current = { value: next };
    if (writing.current) return;

    writing.current = true;
    void (async () => {
      let failed = false;
      try {
        while (waiting.current) {
          const { value } = waiting.current;
          waiting.current = null;
          await handlers.current.save(value);
        }
      } catch {
        failed = true;
        waiting.current = null;
      }
      writing.current = false;
      // The stored value now holds what was written (or, after a failure, what was there before).
      setDraft(null);
      if (failed) handlers.current.onError?.();
      else handlers.current.onSaved?.();
    })();
  }, []);

  return [draft ? draft.value : stored, set];
}
