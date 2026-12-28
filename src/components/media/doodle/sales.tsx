import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** A price tag: no sales yet. */
export function SalesDoodle() {
  return (
    <Plate>
      <Ticks x={30} y={32} turn={-30} />
      <g transform="translate(56 56) rotate(-30)">
        <path d="M-34-21H10L34 0L10 21H-34a6 6 0 0 1-6-6V-15a6 6 0 0 1 6-6Z" />
        <circle cx="14" cy="0" r="5" />
        <path d="M-8.5-6C-9.8-9-12-10-14.5-10C-18-10-20.5-7.8-20.5-5C-20.5-1.8-17.5-.8-14 0C-10.5.8-7.5 1.8-7.5 5C-7.5 7.8-10 10-13.5 10C-16 10-18.5 9-19.5 6M-14-10v-3.5M-14 10v3.5" />
        <path d="M17.5-3.5C24-18 42-19 47-7" />
        <circle className={styles.accent} cx="48" cy="-2" r="6" />
      </g>
    </Plate>
  );
}
