import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/**
 * A payment card with a red cross on it: the payment did not go through. Red takes the place of
 * the orange part here alone, because this state reports a failure.
 */
export function DeclinedDoodle() {
  return (
    <Plate>
      <Ticks x={98} y={26} turn={40} />
      <g transform="rotate(-8 54 58)">
        <rect x="14" y="32" width="80" height="54" rx="8" />
        <rect className={styles.ink} x="14" y="45" width="80" height="11" stroke="none" />
        <path d="M26 71h20" />
      </g>
      <circle className={styles.alert} cx="90" cy="84" r="18" />
      <path className={styles.cut} d="M83 77l14 14M97 77L83 91" />
    </Plate>
  );
}
