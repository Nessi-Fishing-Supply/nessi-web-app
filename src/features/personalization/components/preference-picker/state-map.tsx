'use client';

import { useId, useState, type CSSProperties, type KeyboardEvent } from 'react';
import Button from '@/components/controls/button';
import type { LatLng } from '@/features/personalization/config/state-geo';
import {
  US_MAP_HEIGHT,
  US_MAP_STATES,
  US_MAP_WIDTH,
  type MapState,
} from '@/features/personalization/config/us-map-data';
import { projectAlbersUsa } from '@/features/personalization/utils/albers-usa';
import styles from './state-map.module.scss';

/**
 * States too small to press comfortably at the whole-map view. Each gets a chip in the Atlantic
 * beside the coast (the usual answer on a printed map), north to south. Zooming in is the other
 * answer: choosing any state frames it with its neighbors, where these are no longer small.
 */
const CALLOUT_STATES = ['MA', 'RI', 'CT', 'NJ', 'DE', 'MD', 'DC'];

/** The chips start just below Cape Cod: a position on the map, so it is set here, not in CSS. */
const CALLOUTS_AT: CSSProperties = { top: `${(200 / US_MAP_HEIGHT) * 100}%` };

/** How far the view may zoom, and the margin kept around the framed states (map units). */
const MAX_ZOOM = 4.5;
const FRAME_MARGIN = 14;

const BY_POSTAL = new Map(US_MAP_STATES.map((state) => [state.postal, state]));

type View = { scale: number; x: number; y: number };

const WHOLE_MAP: View = { scale: 1, x: 0, y: 0 };

/** The view that frames a state together with the states it borders. */
export function viewFor(state: MapState): View {
  const framed = [state, ...state.neighbors.flatMap((code) => BY_POSTAL.get(code) ?? [])];
  const left = Math.min(...framed.map((item) => item.box[0])) - FRAME_MARGIN;
  const top = Math.min(...framed.map((item) => item.box[1])) - FRAME_MARGIN;
  const right = Math.max(...framed.map((item) => item.box[2])) + FRAME_MARGIN;
  const bottom = Math.max(...framed.map((item) => item.box[3])) + FRAME_MARGIN;

  const scale = Math.max(
    1,
    Math.min(MAX_ZOOM, US_MAP_WIDTH / (right - left), US_MAP_HEIGHT / (bottom - top)),
  );
  // Center the framed box, then keep the view inside the map so no edge shows empty space.
  const clamp = (value: number, size: number) => Math.min(0, Math.max(size - size * scale, value));
  return {
    scale,
    x: clamp(US_MAP_WIDTH / 2 - (scale * (left + right)) / 2, US_MAP_WIDTH),
    y: clamp(US_MAP_HEIGHT / 2 - (scale * (top + bottom)) / 2, US_MAP_HEIGHT),
  };
}

/** How much a state has for sale, in four steps: 0 is nothing, 3 is the most of any state. */
export function stockLevel(count: number, most: number): 0 | 1 | 2 | 3 {
  if (count <= 0 || most <= 0) return 0;
  return Math.min(3, Math.ceil((count / most) * 3)) as 1 | 2 | 3;
}

const listingsText = (count: number, suffix = ''): string =>
  count === 0 ? 'nothing listed yet' : `${count} ${count === 1 ? 'listing' : 'listings'}${suffix}`;

/** Where a map point sits in the frame for a view, as CSS percentages, kept off the very edge. */
function framePosition([x, y]: readonly [number, number], view: View): CSSProperties {
  const percent = (value: number, size: number, edge: number) =>
    `${Math.min(100 - edge, Math.max(edge, (value / size) * 100))}%`;
  return {
    left: percent(x * view.scale + view.x, US_MAP_WIDTH, 14),
    top: percent(y * view.scale + view.y, US_MAP_HEIGHT, 14),
  };
}

interface StateMapProps {
  value: string | null;
  onChange: (state: string | null) => void;
  /** Active listings per state: the shading, the labels and each state's accessible name. */
  counts: Record<string, number>;
  /** The visitor's rough position once they have shared it: a "you are here" mark. */
  marker?: LatLng | null;
  /** The map's accessible name. Its own, not the question's: the map outlives the first step. */
  label: string;
}

/**
 * The United States, to choose a state from: real outlines (Albers USA, Alaska and Hawaii as
 * insets) drawn as plain SVG from `config/us-map-data.ts`. No map library and no tiles, so the
 * page asks no outside service for anything.
 *
 * - **Shading** is how much is for sale in each state right now, in three steps over an unshaded
 *   base, with the legend under the map.
 * - **Choosing** a state presses it (one at a time; pressing it again clears it), outlines it
 *   heavily, keeps its name and count on the map, and eases the view in to frame it with its
 *   neighbors. "Whole Map" zooms back out. The view is a transform on the drawing, so reduced
 *   motion makes it instant like every other transition.
 * - **Pointing** at or focusing a state outlines it and shows the same label.
 * - **Small states** in the Northeast also have a chip in the ocean beside them (from `md`).
 *
 * Keyboard: the map is one tab stop. Arrow keys move through the states by name (Home and End
 * jump to the ends), Enter or Space chooses. Every state is a button whose name includes its
 * listing count, so nothing is learned only from the hover label, and the State menu beside the
 * map always does the same job.
 */
export default function StateMap({ value, onChange, counts, marker, label }: StateMapProps) {
  const hintId = useId();
  const [active, setActive] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  // "Whole Map" holds the overview only until the choice changes again.
  const [overviewOf, setOverviewOf] = useState<string | null>(null);

  const selected = value ? BY_POSTAL.get(value) : undefined;
  const zoomed = !!selected && overviewOf !== selected.postal;
  const view = selected && zoomed ? viewFor(selected) : WHOLE_MAP;
  const most = Math.max(0, ...Object.values(counts));
  const tabStop = cursor ?? selected?.postal ?? US_MAP_STATES[0].postal;
  const markerPoint = marker ? projectAlbersUsa(marker) : null;

  const choose = (postal: string) => {
    setCursor(postal);
    onChange(postal === value ? null : postal);
  };

  const onKeyDown = (event: KeyboardEvent<SVGPathElement>, index: number) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      choose(US_MAP_STATES[index].postal);
      return;
    }
    const last = US_MAP_STATES.length - 1;
    const forward = index === last ? 0 : index + 1;
    const back = index === 0 ? last : index - 1;
    const moves: Record<string, number | undefined> = {
      ArrowRight: forward,
      ArrowDown: forward,
      ArrowLeft: back,
      ArrowUp: back,
      Home: 0,
      End: last,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setCursor(US_MAP_STATES[next].postal);
    event.currentTarget.parentElement?.querySelectorAll<SVGPathElement>('path')[next]?.focus();
  };

  // The choice keeps its label; whatever is pointed at or focused shows one too.
  const labeled = [selected, active ? BY_POSTAL.get(active) : undefined].filter(
    (state, index, list): state is MapState => !!state && list.indexOf(state) === index,
  );

  return (
    <div className={styles.map}>
      <div className={styles.frame}>
        <svg
          className={styles.drawing}
          viewBox={`0 0 ${US_MAP_WIDTH} ${US_MAP_HEIGHT}`}
          role="group"
          aria-label={label}
          aria-describedby={hintId}
        >
          <g
            className={styles.view}
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
          >
            <g onMouseLeave={() => setActive(null)}>
              {US_MAP_STATES.map((state, index) => {
                const count = counts[state.postal] ?? 0;
                return (
                  <path
                    key={state.postal}
                    d={state.d}
                    className={styles.state}
                    data-level={stockLevel(count, most)}
                    role="button"
                    tabIndex={state.postal === tabStop ? 0 : -1}
                    aria-pressed={state.postal === value}
                    aria-label={`${state.name}, ${listingsText(count, ' for sale')}`}
                    onClick={() => choose(state.postal)}
                    onKeyDown={(event) => onKeyDown(event, index)}
                    onMouseEnter={() => setActive(state.postal)}
                    onFocus={() => setActive(state.postal)}
                    onBlur={() => setActive(null)}
                  />
                );
              })}
            </g>
            {/* Outlines drawn over the states, so a neighbor's fill never covers half of one. */}
            {active && active !== value && (
              <path d={BY_POSTAL.get(active)?.d} className={styles.outline} aria-hidden="true" />
            )}
            {selected && (
              <path d={selected.d} className={styles.outline} data-selected aria-hidden="true" />
            )}
            {markerPoint &&
              [true, undefined].map((halo) => (
                <path
                  key={halo ? 'halo' : 'dot'}
                  d={`M${markerPoint[0]},${markerPoint[1]}h0.01`}
                  className={styles.marker}
                  data-halo={halo}
                  aria-hidden="true"
                />
              ))}
          </g>
        </svg>

        {labeled.map((state) => (
          <span
            key={state.postal}
            className={styles.label}
            // Above the state's top edge, so it never sits on the "you are here" dot inside it.
            style={framePosition([state.centroid[0], state.box[1]], view)}
            aria-hidden="true"
          >
            {state.name} · {listingsText(counts[state.postal] ?? 0)}
          </span>
        ))}

        {!zoomed && (
          <div className={styles.callouts} style={CALLOUTS_AT} aria-hidden="true">
            {CALLOUT_STATES.map((postal) => (
              <button
                key={postal}
                type="button"
                tabIndex={-1}
                className={styles.callout}
                data-level={stockLevel(counts[postal] ?? 0, most)}
                data-selected={postal === value || undefined}
                onClick={() => choose(postal)}
                onMouseEnter={() => setActive(postal)}
                onMouseLeave={() => setActive(null)}
              >
                {postal}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={styles.caption}>
        <p className={styles.legend}>
          {most > 0 && (
            <>
              <span className={styles.swatches} aria-hidden="true">
                <span data-level="1" />
                <span data-level="2" />
                <span data-level="3" />
              </span>
              Darker = more gear for sale
            </>
          )}
        </p>
        {selected && (
          // One control that stays put: out to the whole map, or back in to the chosen state.
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setOverviewOf(zoomed ? selected.postal : null)}
          >
            {zoomed ? 'Whole Map' : `Zoom to ${selected.name}`}
          </Button>
        )}
      </div>

      <p id={hintId} className="sr-only">
        A map of the United States. Each state is a button. Use the arrow keys to move through the
        states by name, then Enter to choose one. Darker states have more gear for sale.
        {markerPoint && ' A dot marks your rough location.'}
      </p>
    </div>
  );
}
