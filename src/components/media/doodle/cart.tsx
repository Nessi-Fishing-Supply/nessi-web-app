import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** An empty cart: nothing in the cart, nothing to check out. */
export function CartDoodle() {
  return (
    <Plate>
      <Ticks x={96} y={34} turn={35} />
      <path d="M22 32h6q3 0 4 3l9 33h53" />
      <path d="M31.5 44H100q3 0 2.2 3L97 65q-1 3-4 3" />
      <path d="M56 44v24M77 44v24" />
      <path d="M41 68l3 12h48" />
      <rect className={styles.accent} x="10" y="27" width="16" height="10" rx="5" />
      <circle className={styles.ink} cx="51" cy="93" r="6" />
      <circle className={styles.ink} cx="85" cy="93" r="6" />
    </Plate>
  );
}
