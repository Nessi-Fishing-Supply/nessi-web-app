'use client';

import { useId, useSyncExternalStore } from 'react';
import {
  BANDS,
  GROUNDS,
  chooseBand,
  chooseGround,
  getServerStudy,
  getStudy,
  studyQuery,
  subscribe,
} from './color-study';
import styles from './color-switcher.module.scss';

interface SwatchGroupProps<Id extends string> {
  label: string;
  options: ReadonlyArray<{ id: Id; label: string }>;
  value: Id;
  /** The token a swatch paints itself with: the same one the page reads once it is chosen. */
  color: (id: Id) => string;
  onChoose: (id: Id) => void;
}

function SwatchGroup<Id extends string>({
  label,
  options,
  value,
  color,
  onChoose,
}: SwatchGroupProps<Id>) {
  const labelId = useId();
  return (
    <div role="group" aria-labelledby={labelId} className={styles.group}>
      <span id={labelId} className={styles.groupLabel}>
        {label}
      </span>
      <div className={styles.swatches}>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className={styles.swatch}
            aria-pressed={option.id === value}
            onClick={() => onChoose(option.id)}
          >
            <span
              className={styles.color}
              style={{ background: color(option.id) }}
              aria-hidden="true"
            />
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The open panel of the color study's switcher: two rows of swatches and what is chosen. */
export default function ColorSwitcherPanel({ id }: { id: string }) {
  const study = useSyncExternalStore(subscribe, getStudy, getServerStudy);
  const ground = GROUNDS.find((option) => option.id === study.ground) ?? GROUNDS[0];
  const band = BANDS.find((option) => option.id === study.band) ?? BANDS[0];
  const bandLabel =
    study.band === 'paired' && study.pairedLabel
      ? `${band.label} (${study.pairedLabel})`
      : band.label;

  return (
    <div id={id} className={styles.panel}>
      <p className={styles.heading}>
        Color Study
        <span className={styles.note}>A test tool. Your choice stays in this tab.</span>
      </p>
      <SwatchGroup
        label="Page"
        options={GROUNDS}
        value={study.ground}
        color={(option) => `var(--ground-${option})`}
        onChoose={chooseGround}
      />
      <SwatchGroup
        label="Bands"
        options={BANDS}
        value={study.band}
        color={(option) => `var(--band-${option})`}
        onChoose={chooseBand}
      />
      <dl className={styles.readout}>
        <div className={styles.row}>
          <dt className={styles.term}>Page</dt>
          <dd className={styles.value}>
            {ground.label} <span className={styles.code}>{study.pageHex}</span>
          </dd>
        </div>
        <div className={styles.row}>
          <dt className={styles.term}>Bands</dt>
          <dd className={styles.value}>
            {bandLabel} <span className={styles.code}>{study.bandHex}</span>
          </dd>
        </div>
        <div className={styles.row}>
          <dt className={styles.term}>Link</dt>
          <dd className={styles.value}>
            <span className={styles.code}>{studyQuery(study)}</span>
          </dd>
        </div>
      </dl>
    </div>
  );
}
