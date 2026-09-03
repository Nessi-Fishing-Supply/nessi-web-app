import styles from './hub-skeleton.module.scss';

export default function HubSkeleton() {
  return (
    <section aria-busy="true" className={styles.root}>
      <p role="status" className="sr-only">
        Loading your dashboard
      </p>
      <div className={styles.headerRow} aria-hidden="true">
        <span className={`${styles.block} ${styles.avatar}`} />
        <span className={styles.lines}>
          <span className={`${styles.block} ${styles.lineLg}`} />
          <span className={`${styles.block} ${styles.lineSm}`} />
        </span>
      </div>
      <div className={styles.grid} aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`${styles.block} ${styles.tile}`} />
        ))}
      </div>
      <div className={styles.rows} aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className={`${styles.block} ${styles.row}`} />
        ))}
      </div>
    </section>
  );
}
