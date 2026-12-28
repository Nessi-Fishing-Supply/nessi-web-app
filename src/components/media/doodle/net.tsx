import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** An empty landing net: no gear listed here right now. */
export function NetDoodle() {
  return (
    <Plate>
      <Ticks x={26} y={32} turn={-35} />
      <ellipse cx="48" cy="52" rx="30" ry="11" transform="rotate(-5 48 52)" />
      <path d="M18.5 56C21 82 34 104 48 104S74 82 77.5 51" />
      <path d="M25 74q23 9 47-2M33 91q15 6 30-1" />
      <path d="M38 63C39 73 41 83 44 93M58 62C57 72 55 83 52 93" />
      <path d="M78 49L101 21" />
      <rect
        className={styles.accent}
        x="-4"
        y="-4"
        width="8"
        height="18"
        rx="4"
        transform="translate(104 17) rotate(39.4)"
      />
    </Plate>
  );
}
