import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** A padlock: not part of your role. */
export function LockDoodle() {
  return (
    <Plate>
      <Ticks x={94} y={36} turn={40} />
      <path d="M40 54V42a16 16 0 0 1 32 0V54" />
      <rect x="26" y="54" width="60" height="46" rx="9" />
      <circle className={styles.accent} cx="56" cy="73" r="6.5" />
      <path d="M56 79.5V88" />
    </Plate>
  );
}
