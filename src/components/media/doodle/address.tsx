import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** A map pin: no address to send it to yet. */
export function AddressDoodle() {
  return (
    <Plate>
      <Ticks x={96} y={30} turn={40} />
      <path d="M56 98C40 79 28 66 28 49a28 28 0 0 1 56 0C84 66 72 79 56 98Z" />
      <circle className={styles.accent} cx="56" cy="49" r="10" />
      <path d="M20 100h18M74 100h18" />
    </Plate>
  );
}
