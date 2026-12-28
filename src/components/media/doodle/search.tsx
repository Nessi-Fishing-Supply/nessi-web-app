import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** A magnifier: a search that found nothing. */
export function SearchDoodle() {
  return (
    <Plate>
      <Ticks x={94} y={34} turn={40} />
      <circle cx="52" cy="54" r="28" />
      <path d="M35 49a18 18 0 0 1 12-12" />
      <rect
        className={styles.accent}
        x="-5.5"
        y="0"
        width="11"
        height="30"
        rx="5.5"
        transform="translate(74.5 76.5) rotate(-45)"
      />
    </Plate>
  );
}
