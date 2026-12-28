import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** Two identities and the arrows between them: switch to a shop first. */
export function SwitchDoodle() {
  return (
    <Plate>
      <Ticks x={102} y={38} turn={40} />
      <circle cx="30" cy="62" r="14" />
      <circle className={styles.accent} cx="90" cy="62" r="14" />
      <path d="M36 42C44 22 76 22 84 42M74.3 36.8L84 42L87.4 31.5" />
      <path d="M84 82C76 102 44 102 36 82M45.7 87.2L36 82L32.6 92.5" />
    </Plate>
  );
}
