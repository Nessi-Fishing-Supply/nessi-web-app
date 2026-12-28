import type { CSSProperties, ReactNode } from 'react';
import styles from './category-art.module.scss';

/**
 * The ten category illustrations: one drawing per listing category, in one hand.
 *
 * The rules every drawing keeps (change one, change all ten):
 *
 * - One plate. A square of 120 units, drawn from y = -4 so the waterline lands three quarters
 *   of the way down it. The subject is centered on x = 60, as tall or as wide as about 80 units,
 *   and stays 14 units clear of the plate's sides (a fishing line may run off the top).
 * - One line. Forest green ink in a doodle's weight: bold, round caps and joins, no dashes, no
 *   shading. The weight is the tile's to set (`--art-line`), in screen pixels, so a small plate
 *   is not drawn in a hairline and a large one is not drawn in rope. Nothing is detailed finer
 *   than that line can say: no two strokes run closer than about five units.
 * - Three fills, never more. `mass` is the object's body, the same color as the tile it sits on
 *   (`--art-ground`), so the drawing is line on paper; `ink` is a part filled solid with the
 *   line's own green (a spool, a pocket, a seabed), with `cut` for a line drawn across it in the
 *   paper's color; `accent` is the one small orange part a drawing is allowed (a bobber's cap,
 *   a lure's eye, a handle knob).
 * - One mark of attention. `Ticks`: three short strokes fanning from a point in the open corner
 *   of the plate, the way a doodle says "look". The point sits at y = 29 or lower: the strokes
 *   reach 13 units above it, and Browse's short tile cuts the plate off at y = 12.
 * - One water. The waterline crosses every plate at y = 86 in a lighter green and runs on past
 *   both edges, so a row of tiles shares a horizon. A thing floats on it, stands in it or hangs a
 *   line into it; short ripple strokes at y = 93 mark where it touches. Nothing essential is
 *   drawn under the line: Browse's short tile shows only what is above it.
 * - One motion each, small and slow, and only while the tile is under the pointer, has keyboard
 *   focus or is held down (the stylesheet); the ticks blink with it. A moving part states its pose and its pivot here
 *   (`pose`). At rest every drawing is still and complete: nothing animates in.
 *
 * Decoration only: the tile's label names the category, so every plate is hidden from assistive
 * technology. Server-rendered; no client JavaScript and no image request.
 */

const WATER_Y = 86;

/** The waterline, run far past the plate so a wide tile has it edge to edge. */
function Water() {
  return <path className={styles.water} d={`M-240 ${WATER_Y}H360`} />;
}

/** Ripple strokes under the waterline, each `[x, length]`. */
function Ripples({ at, moving = false }: { at: [number, number][]; moving?: boolean }) {
  return (
    <path
      className={moving ? `${styles.water} ${styles.move}` : styles.water}
      style={moving ? pose('scaleX(1.5)', { speed: 1.5 }) : undefined}
      d={at.map(([x, length]) => `M${x} 93h${length}`).join('')}
    />
  );
}

interface PoseOptions {
  /** The pose on the way back, for a motion that swings both ways. */
  back?: string;
  /** Where the part pivots, within its own box. */
  origin?: string;
  /** A multiple of the base period: above 1 is slower. */
  speed?: number;
}

/** The inline values a moving part hands the stylesheet: the pose it moves to, and its pivot. */
function pose(to: string, { back, origin, speed }: PoseOptions = {}): CSSProperties {
  return {
    '--art-pose': to,
    ...(back && { '--art-back': back }),
    ...(speed && { '--art-speed': speed }),
    ...(origin && { transformOrigin: origin }),
  } as CSSProperties;
}

/**
 * Three short strokes fanning up from a point; `turn` leans the fan (degrees, clockwise). The
 * group carries the placement so the strokes themselves are free to animate.
 */
function Ticks({ x, y, turn = 0 }: { x: number; y: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <path className={styles.ping} d="M0-6v-6M5.5-3.5l5-5M-5.5-3.5l-5-5" />
    </g>
  );
}

function Plate({ children }: { children: ReactNode }) {
  return (
    <svg className={styles.art} viewBox="0 -4 120 120" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

/** Rods: a rod bent to a fish, its line straight down into the water. The rod flexes. */
export function RodsArt() {
  return (
    <Plate>
      <Water />
      <Ripples at={[[97, 13]]} />
      <Ticks x={104} y={30} turn={40} />
      <g
        className={styles.move}
        style={pose('rotate(2.5deg)', { back: 'rotate(-1.5deg)', origin: '5% 97%', speed: 1.5 })}
      >
        <path d="M98.6 43.5L103 86" />
        <path
          className={styles.mass}
          d="M22.5 83.6C34.5 39.6 77.5 1.2 98 42C78.5 2.8 37.5 40.4 25.5 84.4Z"
        />
        <circle className={styles.ink} cx="51.6" cy="40.8" r="1.6" />
        <circle className={styles.ink} cx="66.2" cy="30.3" r="1.6" />
        <circle className={styles.ink} cx="78.3" cy="28.4" r="1.6" />
        <circle className={styles.ink} cx="87.9" cy="33" r="1.6" />
        <circle className={styles.mass} cx="98.4" cy="42.6" r="1.6" />
        <circle className={styles.mass} cx="39.6" cy="61.8" r="4.5" />
        <g transform="translate(24 84) rotate(15.3)">
          <rect className={styles.accent} x="-3.5" y="-24" width="7" height="6" rx="1.5" />
          <rect className={styles.mass} x="-3.5" y="-20" width="7" height="20" rx="3.5" />
        </g>
      </g>
    </Plate>
  );
}

/** Reels: a spinning reel in profile. The handle turns. */
export function ReelsArt() {
  return (
    <Plate>
      <Water />
      <rect className={styles.mass} x="32" y="18" width="44" height="6" rx="3" />
      <path className={styles.mass} d="M49 24l3 17h6l3-17Z" />
      <path className={styles.mass} d="M67 46l8-6v30l-8-6Z" />
      <rect className={styles.ink} x="75" y="41" width="14" height="28" rx="1" />
      <path className={styles.cut} d="M79.7 45v20M84.3 45v20" />
      <Ticks x={100} y={29} turn={35} />
      <rect className={styles.mass} x="89" y="38" width="4" height="34" rx="2" />
      <rect className={styles.mass} x="93" y="49" width="5" height="12" rx="2" />
      <path d="M76 38C96 21 113 60 85 77" />
      <circle className={styles.mass} cx="55" cy="54" r="14" />
      <g className={styles.turn}>
        <circle cx="55" cy="54" r="27" stroke="none" />
        <path d="M55 54L39 72" />
        <circle className={styles.mass} cx="55" cy="54" r="3.5" />
        <circle className={styles.accent} cx="37.5" cy="73.5" r="5" />
      </g>
    </Plate>
  );
}

/** Lures: a crankbait on the line, two trebles under it. It wobbles from the knot. */
export function LuresArt() {
  return (
    <Plate>
      <Water />
      <path d="M29 51C23 40 17 26 13 10" />
      <Ticks x={92} y={30} turn={30} />
      <g
        className={styles.move}
        style={pose('rotate(5deg)', { back: 'rotate(-4deg)', origin: '10% 30%' })}
      >
        <path className={styles.ink} d="M35 56L22 66l16-6Z" />
        <path className={styles.mass} d="M30 52C40 35 70 33 88 46C74 61 44 66 30 52Z" />
        <path d="M53 39q-5 10 1 21M62 47h14" />
        <circle className={styles.accent} cx="44" cy="48" r="3.2" />
        <circle className={styles.mass} cx="29" cy="51" r="2" />
        <path d="M58 63v10M58 73c0 5-7 5-7-1M58 73c0 5 7 5 7-1" />
        <g transform="translate(89 46) rotate(-60)">
          <path d="M0 0v10M0 10c0 5-7 5-7-1M0 10c0 5 7 5 7-1" />
        </g>
      </g>
    </Plate>
  );
}

/** Flies: a dry fly standing on the water on its hackle, the hook bend under. The hackle flutters. */
export function FliesArt() {
  return (
    <Plate>
      <Ticks x={30} y={34} turn={-35} />
      <path d="M93 68H46C30 68 28 94 44 95c6 0 10-4 11-10" />
      <path d="M46 68L20 56M46 68L18 64M46 68L22 72" />
      <path className={styles.mass} d="M70 64C58 54 54 38 58 26C68 34 74 50 70 64Z" />
      <path className={styles.mass} d="M72 64C70 50 74 34 84 26C86 40 82 54 72 64Z" />
      <path className={styles.accent} d="M46 68C54 61 66 61 72 66C66 73 54 73 46 68Z" />
      <g
        className={styles.move}
        style={pose('rotate(7deg)', { back: 'rotate(-7deg)', speed: 0.5 })}
      >
        <circle cx="78" cy="67" r="19" stroke="none" />
        <path d="M78 67L95.9 73.5M78 67L88.4 82.9M78 67L74.5 85.7M78 67L62.4 77.9M78 67L89.2 59.6" />
      </g>
      <circle className={styles.mass} cx="95" cy="68" r="2" />
      <Water />
      <Ripples
        at={[
          [64, 7],
          [88, 9],
        ]}
      />
    </Plate>
  );
}

/** Tackle: a bobber riding the water, its line running up to the rod. It dips. */
export function TackleArt() {
  return (
    <Plate>
      <Ticks x={30} y={48} turn={-35} />
      <g className={styles.move} style={pose('translateY(6px) rotate(-3deg)', { speed: 1.5 })}>
        <path d="M60 48C60 32 80 28 104 12" />
        <rect className={styles.mass} x="57" y="48" width="6" height="10" rx="2" />
        <rect className={styles.ink} x="57.5" y="90" width="5" height="7" rx="1.5" />
        <circle className={styles.mass} cx="60" cy="74" r="17" />
        <path className={styles.accent} d="M43.5 70A17 17 0 0 1 76.5 70Q60 75 43.5 70Z" />
      </g>
      <Water />
      <Ripples
        at={[
          [28, 9],
          [83, 11],
        ]}
      />
    </Plate>
  );
}

/** Line: a filler spool, the tag end hanging off it. The tag end pays out toward the water. */
export function LineArt() {
  return (
    <Plate>
      <Water />
      <ellipse className={styles.mass} cx="57" cy="64" rx="33" ry="11" />
      <path className={styles.mass} d="M33 38v24a24 8 0 0 0 48 0V38Z" />
      <path d="M33 46.5a24 8 0 0 0 48 0M33 54.5a24 8 0 0 0 48 0" />
      <Ticks x={100} y={30} turn={35} />
      <ellipse className={styles.mass} cx="57" cy="36" rx="33" ry="11" />
      <ellipse className={styles.accent} cx="57" cy="36" rx="15" ry="5" />
      <ellipse className={styles.mass} cx="57" cy="36" rx="5.5" ry="1.9" />
      <path
        className={styles.move}
        style={pose('scaleY(1.25)', { origin: '50% 0%', speed: 1.5 })}
        d="M81 52C94 50 103 57 99 65S89 73 93 82"
      />
    </Plate>
  );
}

/** Apparel: chest waders standing in the water. The rings around the legs spread. */
export function ApparelArt() {
  return (
    <Plate>
      <path d="M50 32l5-14q5-4 10 0l5 14" />
      <path
        className={styles.mass}
        d="M48 32H72L77 56L79.5 96q7 1 7.5 6H66L61.5 64h-3L54 102H33q.5-5 7.5-6L43 56Z"
      />
      <path className={styles.accent} d="M44.2 50H75.8L76.8 55H43.2Z" />
      <path className={styles.ink} d="M53 37h14v8H53Z" />
      <Ticks x={92} y={30} turn={35} />
      <Water />
      <Ripples
        at={[
          [22, 9],
          [89, 9],
        ]}
        moving
      />
    </Plate>
  );
}

/** Electronics: a fish finder on its mount. The sonar arcs ping and the fish drifts. */
export function ElectronicsArt() {
  return (
    <Plate>
      <Water />
      <path d="M55 80V70M65 80V70" />
      <rect className={styles.mass} x="46" y="80" width="28" height="6" rx="2" />
      <rect className={styles.mass} x="26" y="24" width="68" height="46" rx="7" />
      <rect x="32" y="30" width="46" height="34" rx="3" />
      <circle className={styles.ink} cx="86" cy="36" r="1.5" />
      <circle className={styles.ink} cx="86" cy="47" r="1.5" />
      <circle className={styles.ink} cx="86" cy="58" r="1.5" />
      <path
        className={styles.ink}
        d="M32 57c8-5 14 3 23 0s14-6 23-1v6a3 3 0 0 1-3 3H35a3 3 0 0 1-3-3Z"
      />
      <Ticks x={103} y={29} turn={40} />
      <path className={styles.ping} d="M38 45q5-6 10 0" />
      <path className={`${styles.ping} ${styles.late}`} d="M51 40q5-6 10 0" />
      <path
        className={`${styles.accent} ${styles.move}`}
        style={pose('translateX(-5px)', { speed: 2 })}
        d="M63 48c3-3.5 8-3.5 11 0c-3 3.5-8 3.5-11 0Zm0 0l-4-3v6Z"
      />
    </Plate>
  );
}

/** Watercraft: a kayak on the water, its paddle leaning on it. It rocks. */
export function WatercraftArt() {
  return (
    <Plate>
      <Ticks x={88} y={48} turn={30} />
      <g
        className={styles.move}
        style={pose('rotate(2.5deg)', { back: 'rotate(-2.5deg)', origin: '50% 85%', speed: 2 })}
      >
        <path d="M36 40L63 79" />
        <ellipse
          className={styles.accent}
          rx="10"
          ry="5"
          transform="translate(30.9 32.6) rotate(55.6)"
        />
        <path className={styles.mass} d="M12 72C30 79 90 79 108 72C97 94 23 94 12 72Z" />
        <path className={styles.ink} d="M46 77q14-8 28 0Z" />
      </g>
      <Water />
      <Ripples
        at={[
          [16, 10],
          [96, 8],
        ]}
      />
    </Plate>
  );
}

/** Other: a landing net dipped in the water. It swings from the grip. */
export function OtherArt() {
  return (
    <Plate>
      <Ticks x={34} y={34} turn={-35} />
      <g
        className={styles.move}
        style={pose('rotate(3deg)', { back: 'rotate(-3deg)', origin: '96% 2%', speed: 1.5 })}
      >
        <path className={styles.mass} d="M23 60C24 82 34 99 45 99S66 84 70 62" />
        <path d="M34 68C36 82 40 92 45 99M57 69C55 82 51 92 45 99M26 74q20 8 41 0M31 86q14 6 29 0" />
        <ellipse
          className={styles.mass}
          cx="46.5"
          cy="61"
          rx="24"
          ry="9"
          transform="rotate(-4 46.5 61)"
        />
        <path d="M96 22L70.5 59" />
        <rect
          className={styles.accent}
          x="-3"
          y="-2"
          width="6"
          height="15"
          rx="3"
          transform="translate(96 22) rotate(34.6)"
        />
      </g>
      <Water />
      <Ripples at={[[76, 10]]} />
    </Plate>
  );
}

const ART: Record<string, () => ReactNode> = {
  rods: RodsArt,
  reels: ReelsArt,
  lures: LuresArt,
  flies: FliesArt,
  tackle: TackleArt,
  line: LineArt,
  apparel: ApparelArt,
  electronics: ElectronicsArt,
  watercraft: WatercraftArt,
  other: OtherArt,
};

/**
 * The drawing for a category. A value with no drawing of its own (a category added before its
 * art) gets the landing net, the catch-all's drawing, so its tile is never empty.
 */
export default function CategoryArt({ category }: { category: string }) {
  const Drawing = ART[category] ?? OtherArt;
  return <Drawing />;
}
