'use client';

import { Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react';
import Button from '@/components/controls/button';
import Skeleton from '@/components/indicators/skeleton';
import Container from '@/components/layout/container';
import Panel from '@/components/layout/panel';
import type { Preferences } from '@/features/personalization/types';
import styles from './just-for-you.module.scss';

// Split out: a returning visitor sees the feed and never needs the picker's code, or the map's
// outlines, unless they press Edit. On a first visit it is still server-rendered, so the questions
// and the map are in the HTML. `lazy` with our own Suspense rather than `next/dynamic`, so the
// placeholder can carry the section's heading: the section is never without its name.
const PreferencePicker = lazy(
  () => import('@/features/personalization/components/preference-picker'),
);

export const JUST_FOR_YOU_HEADING_ID = 'home-for-you';

interface JustForYouProps {
  /** The visitor's saved preferences, read and validated on the server. Null on a first visit. */
  preferences: Preferences | null;
  /** A signed-in member's onboarding answers, to open the picker with on a first visit. */
  prefill: Preferences | null;
  brands: string[];
  stateCounts: Record<string, number>;
  /** The line under the heading: what the picks are based on, and how well stock answered. */
  summary: string;
  /** The server-rendered card cells (`styles.cell`). Null when there is nothing to show. */
  children: ReactNode;
}

/**
 * Home's "Just for You" section: one contained panel (`Container` > `Panel tone="band"`), in two
 * states. It sets no outer margin and no width of its own; the page spaces its sections.
 *
 * - **No preferences**: the picker fills the panel, questions on the left and the state map on
 *   the right.
 * - **Preferences**: a shelf. An intro cell (what this is, what it is based on, Edit) and one row
 *   of cards beside it; on a phone the intro sits above a 2 x 2. Edit swaps the picker in, in
 *   place, prefilled.
 *
 * Which state it starts in is decided on the server from the cookie, so the first paint is already
 * the right one. The only client state is "editing". Saving or clearing refreshes the route; the
 * picker calls `onDone` inside that transition, so leaving edit mode commits together with the
 * refreshed section, and focus then moves to the section heading rather than being dropped with
 * the button that was pressed.
 */
export default function JustForYou({
  preferences,
  prefill,
  brands,
  stateCounts,
  summary,
  children,
}: JustForYouProps) {
  const [editing, setEditing] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusHeading = useRef(false);
  const hasPreferences = preferences !== null;
  const showPicker = !hasPreferences || editing;

  useEffect(() => {
    if (!focusHeading.current) return;
    focusHeading.current = false;
    headingRef.current?.focus();
  }, [hasPreferences, editing]);

  const leavePicker = () => {
    focusHeading.current = true;
    setEditing(false);
  };

  const heading = (eyebrow: string, title: string, lede: string) => (
    <div>
      <span className={styles.eyebrow}>{eyebrow}</span>
      <h2 id={JUST_FOR_YOU_HEADING_ID} ref={headingRef} tabIndex={-1} className={styles.title}>
        {title}
      </h2>
      <p className={styles.lede}>{lede}</p>
    </div>
  );

  const intro = editing
    ? heading(
        'Just for You',
        'Tune Your Picks',
        'Change any answer and your picks follow. Every question is still optional.',
      )
    : heading(
        'Just for You',
        'Gear Picked for the Way You Fish',
        'Three quick questions, all optional. Tell us where you fish, how you fish and what you are after, and this spot fills with listings that fit.',
      );

  return (
    <Container>
      <Panel as="section" tone="band" aria-labelledby={JUST_FOR_YOU_HEADING_ID}>
        {showPicker ? (
          <Suspense
            fallback={
              <>
                {intro}
                <Skeleton height="dimension-2xl" />
              </>
            }
          >
            <PreferencePicker
              // Clearing saved picks brings back the first-visit picker; a new key starts it clean.
              key={hasPreferences ? 'edit' : 'first'}
              intro={intro}
              initial={preferences ?? prefill}
              brands={brands}
              stateCounts={stateCounts}
              editing={editing}
              onCancel={leavePicker}
              onDone={leavePicker}
            />
          </Suspense>
        ) : (
          <div className={styles.shelf}>
            <div className={styles.intro}>
              {heading('Picked for How You Fish', 'Just for You', summary)}
              <Button
                variant="ghost"
                size="sm"
                ariaLabel="Edit What Your Picks Are Based On"
                onClick={() => setEditing(true)}
              >
                Edit
              </Button>
            </div>
            {children}
          </div>
        )}
      </Panel>
    </Container>
  );
}
