import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** A member and a plus: not following anyone yet. */
export function FollowingDoodle() {
  return (
    <Plate>
      <Ticks x={22} y={36} turn={-35} />
      <circle cx="52" cy="42" r="16" />
      <path d="M20 100c0-21 14-34 32-34s32 13 32 34Z" />
      <circle className={styles.accent} cx="91" cy="46" r="13" />
      <path d="M91 40v12M85 46h12" />
    </Plate>
  );
}
