import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** A clock: payment received, the orders are taking their time. */
export function WaitingDoodle() {
  return (
    <Plate>
      <Ticks x={94} y={30} turn={40} />
      <circle cx="56" cy="66" r="32" />
      <path d="M56 44V66L71 75" />
      <circle className={styles.accent} cx="56" cy="66" r="5" />
      <path d="M56 22v12M48 22h16" />
    </Plate>
  );
}
