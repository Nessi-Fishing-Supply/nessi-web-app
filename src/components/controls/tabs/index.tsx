'use client';

import { useRef, type KeyboardEvent } from 'react';
import styles from './tabs.module.scss';

export interface TabItem {
  label: string;
  count?: number;
}

interface TabsProps {
  items: TabItem[];
  activeIndex: number;
  onChange: (index: number) => void;
  /** Accessible name for the tab list. Name it after what the tabs switch between. */
  ariaLabel?: string;
  /**
   * Share a narrow column's width between the tabs instead of scrolling: the tabs split the row
   * and pad at the phone step at every width. The inbox's 288px list column clipped its last tab
   * ("Pe…") with the md padding. A row that still cannot fit keeps scrolling.
   */
  fit?: boolean;
  /**
   * Link each tab to a panel: tab `i` gets id `{idPrefix}-tab-{i}` and `aria-controls`
   * `{idPrefix}-panel-{i}`. The caller renders the `role="tabpanel"` with the matching id and
   * `aria-labelledby`.
   */
  idPrefix?: string;
}

export default function Tabs({
  items,
  activeIndex,
  onChange,
  ariaLabel = 'Tabs',
  fit = false,
  idPrefix,
}: TabsProps) {
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = items.length - 1;
    let next: number;

    switch (event.key) {
      case 'ArrowRight':
        next = index === last ? 0 : index + 1;
        break;
      case 'ArrowLeft':
        next = index === 0 ? last : index - 1;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = last;
        break;
      default:
        return;
    }

    // The row is a horizontal scroller, so without this the arrow keys would scroll it rather
    // than move the selection, and Home/End would jump the page.
    event.preventDefault();

    // Automatic activation (WAI-ARIA tabs pattern): focus and selection move together. focus() is
    // called on the button node directly instead of waiting for the parent to re-render with the
    // new activeIndex, so the ring never lags a keystroke behind the selection.
    tabRefs.current[next]?.focus();

    if (next !== index) onChange(next);
  };

  return (
    <div className={`${styles.tabs}${fit ? ` ${styles.fit}` : ''}`}>
      <ul role="tablist" aria-label={ariaLabel} className={styles.list}>
        {items.map((item, index) => {
          const isActive = index === activeIndex;
          return (
            <li key={index} role="presentation" className={styles.item}>
              <button
                type="button"
                role="tab"
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                aria-selected={isActive}
                id={idPrefix ? `${idPrefix}-tab-${index}` : undefined}
                aria-controls={idPrefix ? `${idPrefix}-panel-${index}` : undefined}
                tabIndex={isActive ? 0 : -1}
                className={`${styles.tab} ${isActive ? styles.active : ''}`}
                onClick={() => onChange(index)}
                onKeyDown={(event) => handleKeyDown(event, index)}
              >
                {/*
                  `data-ghost` carries a copy of the text that the stylesheet renders hidden and
                  zero-height underneath, so the tab is always as wide as its SemiBold active
                  state needs. Without it, selecting a tab re-measures it and slides the whole
                  horizontally-scrolling strip sideways.
                */}
                <span className={styles.label} data-ghost={item.label}>
                  {item.label}
                </span>
                {item.count !== undefined && (
                  <>
                    {/*
                      ARIA 1.2 prohibits naming a `generic` element, so an aria-label on a bare
                      span is dropped by Chrome and Firefox and the count reads out as the literal
                      "open paren five close paren". The visible glyphs are hidden from the
                      accessibility tree and the spoken form is supplied alongside them instead.
                    */}
                    <span
                      className={styles.count}
                      data-ghost={`(${item.count})`}
                      aria-hidden="true"
                    >
                      ({item.count})
                    </span>
                    <span className="sr-only">
                      {item.count === 1 ? '1 item' : `${item.count} items`}
                    </span>
                  </>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
