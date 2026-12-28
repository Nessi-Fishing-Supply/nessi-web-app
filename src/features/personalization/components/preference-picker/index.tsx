'use client';

import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { HiCheck, HiOutlineLocationMarker } from 'react-icons/hi';
import Button from '@/components/controls/button';
import PillSelector from '@/components/controls/pill-selector';
import Select from '@/components/controls/select';
import InlineBanner from '@/components/indicators/inline-banner';
import Stepper from '@/components/layout/stepper';
import { US_STATES } from '@/features/listings/config/us-states';
import { getCategoryIcon, getCategoryLabel } from '@/features/listings/constants/category';
import { FISHING_STYLES } from '@/features/personalization/config/fishing-styles';
import { POPULAR_STYLES_BY_STATE } from '@/features/personalization/config/regional-styles';
import { useLocateMe } from '@/features/personalization/hooks/use-locate-me';
import { isWithinStateBounds } from '@/features/personalization/utils/geo';
import {
  MAX_BRANDS,
  PICKER_CATEGORIES,
  isEmptyPreferences,
} from '@/features/personalization/utils/preferences';
import { stateName } from '@/features/personalization/utils/summary';
import type { Preferences } from '@/features/personalization/types';
import { del, post } from '@/libs/fetch';
import { getQueryClient } from '@/libs/query-client';
import StateMap from './state-map';
import styles from './preference-picker.module.scss';

export const PREFERENCES_ENDPOINT = '/api/personalization/preferences';

const STEPS = [
  { label: 'Where', title: 'Where do you fish?' },
  { label: 'How', title: 'How do you fish?' },
  { label: 'What', title: 'What are you shopping for?' },
] as const;

const LAST_STEP = STEPS.length - 1;
const NOTHING_CHOSEN = 'Pick at least one thing so we have something to go on.';
const STATE_OPTIONS = US_STATES.map((state) => ({ value: state.value, label: state.label }));
const EMPTY: Preferences = { state: null, near: null, styles: [], categories: [], brands: [] };

interface PreferencePickerProps {
  /** The section's eyebrow, heading and pitch, shown above the questions. */
  intro: ReactNode;
  /** What to open with: saved preferences when editing, a member's onboarding answers, or null. */
  initial: Preferences | null;
  /** Brands with the most active stock, offered in the last step. */
  brands: string[];
  /** Active listings per state, for the map. */
  stateCounts: Record<string, number>;
  /** Editing saved picks: adds Cancel and "Forget My Picks", and takes focus when it opens. */
  editing?: boolean;
  onCancel?: () => void;
  /** Called inside the refresh transition once a save or a clear has been accepted. */
  onDone?: () => void;
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

/** A press-to-choose tile: a fishing style or a gear type. */
function OptionTile({
  selected,
  onToggle,
  icon,
  label,
  hint,
}: {
  selected: boolean;
  onToggle: () => void;
  icon?: ReactNode;
  label: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      className={`${styles.tile} ${styles.option}`}
      aria-pressed={selected}
      onClick={onToggle}
    >
      {icon}
      <span>
        <span className={styles.optionLabel}>{label}</span>
        {hint && <span className={styles.optionHint}>{hint}</span>}
      </span>
      {selected && <HiCheck className={styles.check} aria-hidden="true" />}
    </button>
  );
}

/**
 * The three questions behind "Just for You": where, how, what.
 *
 * It fills the section's panel: the questions and the actions on the left, the state map on the
 * right from `lg` (below the first question on smaller screens, where the State menu is the main
 * way to answer and the map shows the answer).
 *
 * **Where** leads with "Use My Location". We ask first, with the reason beside the button; the
 * browser's own prompt appears only because of that press, never on load, and never again on its
 * own. Whatever happens (allowed, refused, no signal, too slow, an insecure page, somewhere
 * outside the country) ends in one calm line and the map and menu, which never needed it.
 *
 * **How** lists the styles common in the chosen state first, under "Popular in <state>". That is
 * an ordering the visitor can see, nothing more: no style is ever pre-selected.
 *
 * Every step is optional and any step can be reached from the stepper; the only rule is that
 * "Show My Picks" needs one answer somewhere. Nothing is stored until that button: it POSTs the
 * answers, the server validates them and sets the cookie, and the route is refreshed so the
 * section comes back from the server as the feed. The button stays busy through the refresh.
 *
 * Moving between steps puts focus on the new question (and a polite live region says which step
 * it is), so a keyboard or screen reader user is never left on a button that just changed meaning.
 */
export default function PreferencePicker({
  intro,
  initial,
  brands,
  stateCounts,
  editing = false,
  onCancel,
  onDone,
}: PreferencePickerProps) {
  const router = useRouter();
  const titleId = useId();
  const gearId = useId();
  const popularId = useId();
  const otherId = useId();
  const questionRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(editing);

  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Preferences>(initial ?? EMPTY);
  const [action, setAction] = useState<'save' | 'forget'>('save');
  const [requesting, setRequesting] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, startRefresh] = useTransition();
  // Busy from the press until the refreshed section has arrived, not just until the request ends.
  const working = requesting || isRefreshing;

  const locator = useLocateMe({
    onFound: (found) => setDraft((current) => ({ ...current, ...found })),
  });

  // A state chosen by hand. The shared position is kept only while it could be in that state.
  const chooseState = (state: string | null) => {
    locator.reset();
    setDraft((current) => ({
      ...current,
      state,
      near: state && current.near && isWithinStateBounds(state, current.near) ? current.near : null,
    }));
  };

  // Not on first paint: a module that takes focus as the page loads is a hijack. Only once the
  // visitor has moved between steps, or opened the picker themselves with Edit.
  useEffect(() => {
    if (moved.current) questionRef.current?.focus();
  }, [step]);

  const goTo = (next: number) => {
    moved.current = true;
    setError(null);
    setStep(next);
  };

  const send = async (kind: 'save' | 'forget') => {
    if (working) return;
    if (kind === 'save' && isEmptyPreferences(draft)) {
      setError(NOTHING_CHOSEN);
      return;
    }
    setAction(kind);
    setRequesting(true);
    setError(null);
    try {
      if (kind === 'save') await post(PREFERENCES_ENDPOINT, draft);
      else await del(PREFERENCES_ENDPOINT);
      setSaved(kind === 'save');
      // Browse orders its results by these picks ("For you") and its cache key does not carry
      // them: whatever is cached was ordered by the old ones.
      void getQueryClient().invalidateQueries({ queryKey: ['listings', 'search'] });
      startRefresh(() => {
        router.refresh();
        onDone?.();
      });
    } catch {
      setError(
        kind === 'save'
          ? 'We couldn’t save your picks. Check your connection and try again.'
          : 'We couldn’t clear your picks. Check your connection and try again.',
      );
    } finally {
      setRequesting(false);
    }
  };

  // A brand the visitor chose earlier stays offered even after it leaves the top of the list.
  const offered = new Set(brands.map((brand) => brand.toLowerCase()));
  const brandOptions = [
    ...brands,
    ...draft.brands.filter((brand) => !offered.has(brand.toLowerCase())),
  ].map((brand) => ({ value: brand, label: brand }));

  const stateCount = draft.state ? (stateCounts[draft.state] ?? 0) : 0;

  // Styles common where the visitor fishes go first, under their own label. Order only.
  const popularIds = (draft.state && POPULAR_STYLES_BY_STATE[draft.state]) || [];
  const popular = popularIds.flatMap((id) => FISHING_STYLES.find((style) => style.id === id) ?? []);
  const others = FISHING_STYLES.filter((style) => !popular.includes(style));
  const chosenStyles = draft.styles;
  const styleTiles = (list: typeof others) =>
    list.map((style) => (
      <OptionTile
        key={style.id}
        label={style.label}
        hint={style.hint}
        selected={chosenStyles.includes(style.id)}
        onToggle={() => setDraft({ ...draft, styles: toggle(draft.styles, style.id) })}
      />
    ));

  return (
    <div className={styles.picker}>
      {/* The section's own heading runs the width of the panel; the questions and the map share
          the row under it. */}
      <div className={styles.intro}>{intro}</div>

      <div className={styles.lead}>
        <Stepper
          steps={STEPS.map(({ label }) => ({ label }))}
          current={step + 1}
          onStepClick={(number) => goTo(number - 1)}
          ariaLabel="Questions"
        />
        <p className="sr-only" role="status">
          Step {step + 1} of {STEPS.length}
        </p>

        <div>
          <h3 id={titleId} ref={questionRef} tabIndex={-1} className={styles.question}>
            {STEPS[step].title}
          </h3>
          <p className={styles.hint}>
            {step === 0 &&
              (draft.state
                ? `${stateName(draft.state)}: ${
                    stateCount === 0
                      ? 'nothing listed there yet, but we will watch for it.'
                      : `${stateCount} ${stateCount === 1 ? 'listing' : 'listings'} for sale right now.`
                  }`
                : 'Share your location or pick a state, and we will favor gear nearby.')}
            {step === 1 && 'Choose as many as you like.'}
            {step === 2 && 'Gear types and the makers you trust. Skip either one.'}
          </p>
        </div>

        {step === 0 && (
          <>
            {/* The two ways to answer, side by side from md: share a location, or name a state. */}
            <div className={styles.where}>
              <Button
                className={styles.locateButton}
                variant={draft.state ? 'secondary' : 'primary'}
                icon={<HiOutlineLocationMarker aria-hidden="true" />}
                onClick={locator.locate}
                loading={locator.isLocating}
              >
                Use My Location
              </Button>
              <Select
                name="preferred-state"
                label="Or Choose Your State"
                placeholder="Choose a State"
                options={STATE_OPTIONS}
                value={draft.state ?? ''}
                onChange={(event) => chooseState(event.target.value || null)}
              />
            </div>
            <div className={styles.locate}>
              <p className={styles.hint}>
                We keep only your state and a rough area, never your exact spot.
              </p>
              <p className={styles.status} role="status">
                {locator.message}
              </p>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            {popular.length > 0 && (
              <div>
                <p id={popularId} className={styles.groupLabel}>
                  Popular in {stateName(draft.state ?? '')}
                </p>
                <div role="group" aria-labelledby={popularId} className={styles.options}>
                  {styleTiles(popular)}
                </div>
              </div>
            )}
            <div>
              {popular.length > 0 && (
                <p id={otherId} className={styles.groupLabel}>
                  More Ways to Fish
                </p>
              )}
              <div
                role="group"
                aria-labelledby={popular.length > 0 ? otherId : titleId}
                className={styles.options}
              >
                {styleTiles(others)}
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div>
              <p id={gearId} className={styles.groupLabel}>
                Gear
              </p>
              <div role="group" aria-labelledby={gearId} className={styles.options}>
                {PICKER_CATEGORIES.map((category) => {
                  const Icon = getCategoryIcon(category);
                  return (
                    <OptionTile
                      key={category}
                      icon={<Icon className={styles.optionIcon} aria-hidden="true" />}
                      label={getCategoryLabel(category)}
                      selected={draft.categories.includes(category)}
                      onToggle={() =>
                        setDraft({ ...draft, categories: toggle(draft.categories, category) })
                      }
                    />
                  );
                })}
              </div>
            </div>
            {brandOptions.length > 0 && (
              <div>
                <p className={styles.groupLabel}>Brands</p>
                <PillSelector
                  label="Brands"
                  layout="wrap"
                  options={brandOptions}
                  selected={draft.brands}
                  onChange={(next) => setDraft({ ...draft, brands: next.slice(0, MAX_BRANDS) })}
                />
              </div>
            )}
          </>
        )}

        {error && <InlineBanner variant="error" title={error} />}
        {/* A save the server accepted normally replaces this picker with the feed. Still being
            here once the refresh has landed means the browser refused the cookie. */}
        {saved && !working && !error && (
          <InlineBanner
            variant="warning"
            title="Your browser did not keep the cookie"
            description="We remember your picks with a cookie. Allow cookies for this site, then try again."
          />
        )}
      </div>

      {/* The map is the answer to the first question and the picture beside the other two. Below
          lg there is no "beside", so it shows with the first question only. */}
      <div className={styles.mapCell} data-quiet={step > 0 || undefined}>
        <StateMap
          value={draft.state}
          onChange={chooseState}
          counts={stateCounts}
          marker={draft.near}
          label="Choose Your State on the Map"
        />
      </div>

      <div className={styles.actions}>
        <div className={styles.buttons}>
          {editing && (
            <Button variant="ghost" className={styles.cancel} onClick={onCancel}>
              Cancel
            </Button>
          )}
          {step > 0 && (
            <Button variant="ghost" onClick={() => goTo(step - 1)}>
              Back
            </Button>
          )}
          {step < LAST_STEP ? (
            // On the first question the leading action is "Use My Location" until a state is
            // chosen, so there is one primary button at a time.
            <Button
              variant={step === 0 && !draft.state ? 'ghost' : 'primary'}
              onClick={() => goTo(step + 1)}
            >
              {step === 0 && !draft.state ? 'Skip' : 'Next'}
            </Button>
          ) : (
            <Button onClick={() => send('save')} loading={working && action === 'save'}>
              Show My Picks
            </Button>
          )}
        </div>

        {editing && (
          <p className={styles.hint}>
            Your answers are kept in a cookie on this device.{' '}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => send('forget')}
              loading={working && action === 'forget'}
            >
              Forget My Picks
            </Button>
          </p>
        )}
      </div>
    </div>
  );
}
