import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** A shield with a check: nobody blocked. */
export function ShieldDoodle() {
  return (
    <Plate>
      <Ticks x={100} y={28} turn={40} />
      <path d="M56 22C67 29 78 33 90 33V58C90 78 77 93 56 102C35 93 22 78 22 58V33C34 33 45 29 56 22Z" />
      <circle className={styles.accent} cx="56" cy="60" r="17" />
      <path d="M47.5 60.5l6 6.5l11.5-13" />
    </Plate>
  );
}
