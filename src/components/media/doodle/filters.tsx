import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** Three sliders: the filters ruled everything out. */
export function FiltersDoodle() {
  return (
    <Plate>
      <Ticks x={94} y={30} turn={35} />
      <path d="M20 46h14M52 46h48" />
      <circle cx="43" cy="46" r="9" />
      <path d="M20 70h46M84 70h16" />
      <circle className={styles.accent} cx="75" cy="70" r="9" />
      <path d="M20 94h10M48 94h52" />
      <circle className={styles.ink} cx="39" cy="94" r="9" />
    </Plate>
  );
}
