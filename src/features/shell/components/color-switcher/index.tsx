'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import dynamic from 'next/dynamic';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import { restoreColorStudy } from './color-study';
import styles from './color-switcher.module.scss';

// The panel is only code once someone opens it: the chip and the restore are all a page pays for.
const ColorSwitcherPanel = dynamic(() => import('./panel'), { ssr: false });

/**
 * A TEST TOOL (test/home-wide-1800), not product UI: a floating "Colors" chip, bottom-left on
 * every route, that opens the page-ground and band-tint choices of the color study.
 *
 * It renders nothing on the server and restores the tab's choice in an effect, so server HTML is
 * identical for every choice and no page becomes dynamic; a reload shows the chosen Paper for a
 * moment before the choice lands. See `color-study.ts` for the storage and URL rules.
 */
export default function ColorSwitcher() {
  const mounted = useIsMounted();
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    restoreColorStudy();
  }, []);

  if (!mounted) return null;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || !open) return;
    event.stopPropagation();
    setOpen(false);
    toggleRef.current?.focus();
  };

  return (
    <aside aria-label="Color Study (Test Tool)" className={styles.root} onKeyDown={onKeyDown}>
      <button
        ref={toggleRef}
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <span className={styles.sample} aria-hidden="true">
          <span className={styles.samplePage} />
          <span className={styles.sampleBand} />
        </span>
        Colors
      </button>
      {open ? <ColorSwitcherPanel id={panelId} /> : null}
    </aside>
  );
}
