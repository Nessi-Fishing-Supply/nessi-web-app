import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** A snapped line, the bobber adrift: something broke on our end. */
export function SnappedDoodle() {
  return (
    <Plate>
      <Ticks x={78} y={36} turn={75} />
      <path d="M62 4V24" />
      <path d="M14 100h16M86 100h20" />
      <g transform="translate(58 82) rotate(-10)">
        <path d="M0-30c1-6-5-8-3-14" />
        <rect x="-3.5" y="-30" width="7" height="10" rx="2" />
        <circle cx="0" cy="0" r="20" />
        <path className={styles.accent} d="M-19.4-5A20 20 0 0 1 19.4-5Q0 1.5-19.4-5Z" />
        <rect className={styles.ink} x="-3" y="20" width="6" height="8" rx="2" />
      </g>
    </Plate>
  );
}
