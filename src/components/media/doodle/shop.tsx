import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** A storefront under a striped awning: no shops yet, or open one of your own. */
export function ShopDoodle() {
  return (
    <Plate>
      <Ticks x={100} y={28} turn={40} />
      <path d="M32 34H88L100 54a10 10 0 0 1-20 0a10 10 0 0 1-20 0a10 10 0 0 1-20 0a10 10 0 0 1-20 0Z" />
      <path className={styles.ink} d="M32 34H46L40 54a10 10 0 0 1-20 0Z" />
      <path className={styles.ink} d="M60 34H74L80 54a10 10 0 0 1-20 0Z" />
      <path d="M28 64V100M92 64V100M16 100h88" />
      <rect x="37" y="74" width="16" height="14" rx="2" />
      <path className={styles.accent} d="M63 100V76a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v24Z" />
    </Plate>
  );
}
