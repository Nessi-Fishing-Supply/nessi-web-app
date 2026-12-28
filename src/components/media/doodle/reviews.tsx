import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** A star in a speech bubble: no reviews yet. */
export function ReviewsDoodle() {
  return (
    <Plate>
      <Ticks x={98} y={28} turn={40} />
      <path d="M32 30h44a14 14 0 0 1 14 14v28a14 14 0 0 1-14 14H52l-16 14V86h-4a14 14 0 0 1-14-14V44a14 14 0 0 1 14-14Z" />
      <path
        className={styles.accent}
        d="M54 40.5l4.6 11.2 12 .9-9.2 7.8 2.9 11.7L54 65.7l-10.3 6.4 2.9-11.7-9.2-7.8 12-.9Z"
      />
    </Plate>
  );
}
