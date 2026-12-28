import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** A heart, and a small one beside it: nothing saved yet. */
export function SavedDoodle() {
  return (
    <Plate>
      <Ticks x={98} y={28} turn={40} />
      <path d="M56 98C33 82 18 68 18 50C18 36 28 28 39 28C47 28 53 32 56 39C59 32 65 28 73 28C84 28 94 36 94 50C94 68 79 82 56 98Z" />
      <path d="M30 48c0-6 4-9 9-9" />
      <path
        className={styles.accent}
        d="M90 101C83 96 78.5 91.5 78.5 86C78.5 82 81.5 79.5 85 79.5C87.3 79.5 89 80.6 90 82.6C91 80.6 92.7 79.5 95 79.5C98.5 79.5 101.5 82 101.5 86C101.5 91.5 97 96 90 101Z"
      />
    </Plate>
  );
}
