import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** A payment card with a cross on it: the payment did not go through. */
export function DeclinedDoodle() {
  return (
    <Plate>
      <Ticks x={98} y={26} turn={40} />
      <g transform="rotate(-8 54 58)">
        <rect x="14" y="32" width="80" height="54" rx="8" />
        <rect className={styles.ink} x="14" y="45" width="80" height="11" stroke="none" />
        <path d="M26 71h20" />
      </g>
      <circle className={styles.accent} cx="90" cy="86" r="15" />
      <path d="M84 80l12 12M96 80L84 92" />
    </Plate>
  );
}
