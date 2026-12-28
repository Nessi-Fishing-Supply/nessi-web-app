import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** A bare hook and a fish swimming off: the one that got away. */
export function HookDoodle() {
  return (
    <Plate>
      <Ticks x={100} y={56} turn={30} />
      <path d="M46 4V30" />
      <circle cx="46" cy="36" r="6" />
      <path d="M46 42V78a16 16 0 0 1-32 0V64l8 8" />
      <path className={styles.accent} d="M68 76c7-11 23-11 32 0c-9 11-25 11-32 0Z" />
      <path className={styles.accent} d="M68 76l-10-8v16Z" />
      <circle className={styles.ink} cx="91" cy="74" r="1.5" />
    </Plate>
  );
}
