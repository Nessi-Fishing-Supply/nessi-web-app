import { FishHook } from '@/features/editorial/components/line-art';
import styles from './rod-rule.module.scss';

/** Where the guides sit along the blank, as a share of its length: closer together to the tip. */
const GUIDES = [14, 32, 48, 62, 74, 84, 92];

/**
 * A fishing rod laid across the column as a rule: cork grip and reel seat at the left, the blank
 * tapering to the tip at the right, its guides under it, and the line dropping from the tip to a
 * hook. It marks the turn from the shelves to the maker's own words.
 *
 * Decoration only: it is drawn in CSS so it is one rod at any width (an image would stretch its
 * rings), it carries no meaning the page does not state in words, and it is hidden from assistive
 * technology.
 */
export default function RodRule() {
  return (
    <div className={styles.rod} aria-hidden="true">
      <span className={styles.butt} />
      <span className={styles.grip} />
      <span className={styles.seat} />
      <span className={styles.blank}>
        <svg className={styles.taper} viewBox="0 0 100 3" preserveAspectRatio="none">
          <polygon points="0,0 100,1 100,2 0,3" />
        </svg>
        {GUIDES.map((at) => (
          <span key={at} className={styles.guide} style={{ left: `${at}%` }} />
        ))}
      </span>
      <span className={styles.drop}>
        <FishHook className={styles.hook} />
      </span>
    </div>
  );
}
