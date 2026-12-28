'use client';

import { useEffect, useRef, useState } from 'react';

import type { ListingAttributes } from '@/features/listings/config/attributes';
import { loadGear, type GearLibrary } from '@/features/listings/config/gear-library';
import { useDebouncedValue } from '@/features/listings/hooks/use-debounced-value';
import { adviseTitle } from '@/features/listings/utils/title-advice';

import styles from './title-suggestions.module.scss';

/** How long the seller pauses before the suggestions follow: none of them flash by mid-word. */
const PAUSE_MS = 250;

interface TitleSuggestionsProps {
  title: string;
  category: string | null;
  attributes: ListingAttributes;
  onPick: (title: string) => void;
}

/**
 * Help under the title field: "Did you mean?" for a misspelled or half-typed name, the brand's
 * models, or the title with its details added. Each button writes a whole title into the field, and
 * the help moves on to what is missing next. It never blocks: Next works whatever is here.
 */
export default function TitleSuggestions({
  title,
  category,
  attributes,
  onPick,
}: TitleSuggestionsProps) {
  const [gear, setGear] = useState<{ category: string | null; library: GearLibrary } | null>(null);
  const settled = useDebouncedValue(title, PAUSE_MS);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let current = true;
    // Without the library there is simply no help: the field works as before.
    loadGear(category).then(
      (library) => current && setGear({ category, library }),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [category]);

  const advice =
    gear?.category === category
      ? adviseTitle({ title: settled, category, attributes, library: gear.library })
      : null;

  return (
    // Always here, so focus has somewhere to stay when a tapped suggestion goes away.
    <div ref={rootRef} tabIndex={-1} role="group" aria-label="Title Suggestions">
      <div role="status">
        {advice && (
          <div className={styles.help}>
            <p className={styles.heading}>{advice.heading}</p>
            {advice.message && <p className={styles.message}>{advice.message}</p>}
          </div>
        )}
      </div>
      {advice && advice.options.length > 0 && (
        <ul className={styles.options}>
          {advice.options.map((option) => (
            <li key={option.title}>
              <button
                type="button"
                className={styles.option}
                onClick={() => {
                  rootRef.current?.focus({ preventScroll: true });
                  onPick(option.title);
                }}
              >
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
