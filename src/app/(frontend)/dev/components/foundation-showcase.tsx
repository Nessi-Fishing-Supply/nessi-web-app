'use client';

import { useMemo } from 'react';

import Pill from '@/components/indicators/pill';
import {
  BANDS,
  DEFAULT_GROUND,
  GROUNDS,
} from '@/features/shell/components/color-switcher/color-study';

import { SectionHead, useRootValues } from './specimen';
import shared from './components.module.scss';
import styles from './foundation-showcase.module.scss';

/**
 * 01, Foundation: the colors, the type, the spacing and the page measures everything else on this
 * page is built from. Every fill is `var(--token)` and every printed value is read from the live
 * stylesheet, so nothing here is a copy that can fall behind `src/styles/tokens.scss`.
 */

// The band Paper brings with it (the `paper` block at the foot of tokens.scss pairs it with Oat).
const CHOSEN_BAND = 'oat';

const chosenFirst = <T extends { id: string }>(items: readonly T[], chosen: string): T[] => [
  ...items.filter((item) => item.id === chosen),
  ...items.filter((item) => item.id !== chosen),
];

const GROUND_SWATCHES = chosenFirst(GROUNDS, DEFAULT_GROUND).map((ground) => ({
  token: `--ground-${ground.id}`,
  name: ground.id === 'sand' ? 'Sand' : ground.label,
  note: ground.id === 'sand' ? 'The ground before Paper' : undefined,
  chosen: ground.id === DEFAULT_GROUND,
}));

const BAND_SWATCHES = chosenFirst(
  BANDS.filter((band) => band.id !== 'paired'),
  CHOSEN_BAND,
).map((band) => ({
  token: `--band-${band.id}`,
  name: band.label,
  note: undefined,
  chosen: band.id === CHOSEN_BAND,
}));

const ROLES = [
  { token: '--surface-page', name: 'Page', note: 'Paper, under everything' },
  { token: '--surface-raised', name: 'Cards', note: 'White, on a hairline' },
  { token: '--surface-overlay', name: 'Menus and Dialogs', note: 'White, on a shadow' },
  { token: '--surface-sunken', name: 'Wells', note: 'Photo frames, inset rows' },
  { token: '--surface-band', name: 'The Band', note: 'Oat: Nessi talking, not selling' },
  { token: '--surface-nav', name: 'Top Bar', note: 'Forest green' },
];

const PAPER = [
  { token: '--color-paper-300', name: 'paper-300', note: 'the page' },
  { token: '--color-paper-100', name: 'paper-100', note: 'cards, menus' },
  { token: '--color-paper-400', name: 'paper-400', note: 'wells' },
  { token: '--color-paper-500', name: 'paper-500', note: 'hairlines' },
  { token: '--color-paper-600', name: 'paper-600', note: 'firmer hairlines' },
];

const GREEN = ['100', '300', '500', '600', '700'].map((step) => ({
  token: `--color-primary-${step}`,
  name: `primary-${step}`,
  note: step === '500' ? 'the top bar, primary buttons' : undefined,
}));

const ORANGE = [
  { token: '--color-accent-100', name: 'accent-100' },
  { token: '--color-accent-300', name: 'accent-300' },
  { token: '--color-accent-500', name: 'accent-500', note: 'fills only' },
  { token: '--color-accent-700', name: 'accent-700' },
  { token: '--color-accent-800', name: 'accent-800', note: 'orange text' },
];

const SAND = [
  { token: '--color-surface-100', name: 'surface-100', note: 'ink on green' },
  { token: '--color-surface-300', name: 'surface-300', note: 'quiet ink on green' },
  { token: '--color-surface-500', name: 'surface-500', note: 'quietest ink on green' },
  { token: '--color-surface-800', name: 'surface-800', note: 'field edges' },
  { token: '--color-surface-900', name: 'surface-900', note: 'warm ink' },
];

const TYPE_ROWS = [
  {
    mixin: 'display-title',
    use: 'The headline of a hero band',
    sample: 'Sell the gear you fished',
    className: styles.typeDisplay,
  },
  {
    mixin: 'page-title',
    use: 'The headline that names a page',
    sample: 'Your Listings',
    className: styles.typePage,
  },
  {
    mixin: 'band-title',
    use: 'The heading of a Home band',
    sample: 'Just Listed',
    className: styles.typeBand,
  },
  {
    mixin: 'section-title',
    use: 'The heading of a block in a page',
    sample: 'Shop by Category',
    className: styles.typeSection,
  },
  {
    mixin: 'dialog-title',
    use: 'A dialog or sheet title',
    sample: 'Make an Offer',
    className: styles.typeDialog,
  },
  {
    mixin: 'card-title',
    use: 'A heading inside a card',
    sample: 'Buyer Protection',
    className: styles.typeCard,
  },
  {
    mixin: 'body',
    use: 'Running text, --font-size-600',
    sample: 'Ships from Nashville, TN. Usually goes out in one business day.',
    className: styles.typeBody,
  },
  {
    mixin: 'micro-label',
    use: 'An eyebrow or a small label',
    sample: 'Order Summary',
    className: styles.typeMicro,
  },
  {
    mixin: 'chip-label',
    use: 'The text inside a chip',
    sample: 'Like New',
    className: styles.typeChip,
  },
];

const SPACING = ['100', '200', '300', '400', '500', '600', '700', '800', '900', '1000', '1100'].map(
  (step) => `--spacing-${step}`,
);

const RADIUS_ROLES = [
  { token: '--radius-control', use: 'Fields: inputs, selects, text areas' },
  { token: '--radius-card', use: 'Cards, tiles, menus' },
  { token: '--radius-panel', use: 'A page panel or band (larger from tablet up)' },
  { token: '--radius-pill', use: 'Buttons, chips, the search field' },
];

const SHADOWS = [
  { token: '--shadow-100', use: 'A row or card that lifts a hair' },
  { token: '--shadow-200', use: 'A listing card under the pointer' },
  { token: '--shadow-300', use: 'The tab bar, a dropdown' },
  { token: '--shadow-400', use: 'A menu, the purchase bar' },
  { token: '--shadow-500', use: 'A dialog or a sheet' },
  { token: '--shadow-sell', use: 'The Sell button only' },
];

const MEASURES = [{ token: '--width-page-max', name: 'Page', use: 'Every route' }];

const GUTTERS = [
  { token: '--gutter-page-sm', use: 'Page gutter on a phone' },
  { token: '--gutter-page-md', use: 'From 768px' },
  { token: '--gutter-page-lg', use: 'From 1024px' },
];

interface SwatchItem {
  token: string;
  name: string;
  note?: string;
  chosen?: boolean;
}

function Swatches({ items, values }: { items: SwatchItem[]; values: Record<string, string> }) {
  return (
    <ul className={styles.swatches}>
      {items.map((item) => (
        <li key={item.token} className={styles.swatch}>
          <div className={styles.swatchFill} style={{ background: `var(${item.token})` }}>
            {item.chosen ? <Pill color="success">Chosen</Pill> : null}
          </div>
          <div className={styles.swatchInfo}>
            <div className={styles.swatchName}>{item.name}</div>
            <div className={styles.swatchValue}>{values[item.token] || '\u00a0'}</div>
            {item.note ? <div className={styles.swatchNote}>{item.note}</div> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function FoundationShowcase() {
  const names = useMemo(
    () => [
      ...[GROUND_SWATCHES, BAND_SWATCHES, ROLES, PAPER, GREEN, ORANGE, SAND].flatMap((group) =>
        group.map((item) => item.token),
      ),
      ...SPACING,
      ...RADIUS_ROLES.map((item) => item.token),
      ...MEASURES.map((item) => item.token),
      ...GUTTERS.map((item) => item.token),
    ],
    [],
  );
  const values = useRootValues(names);
  const widest = Math.max(...MEASURES.map((m) => parseFloat(values[m.token] ?? '') || 0), 1);

  return (
    <>
      {/* ── Color ─────────────────────────────────────────────── */}
      <section id="foundation" className={shared.section} aria-labelledby="foundation-color">
        <SectionHead number="01" group="Foundation" title="Color" id="foundation-color">
          The site sits on <strong>Paper</strong>, a soft off-white, with white cards on it and one
          warm band, <strong>Oat</strong>, for the places where Nessi is talking instead of selling.
          Forest green is the brand and the top bar; burnt orange is the accent. Two rules travel
          with the palette: <strong>accent-500 fills, accent-800 writes</strong> (the brand orange
          is too pale to read as text), and secondary text never drops below 4.5:1 on any ground.
        </SectionHead>

        <div className={styles.block}>
          <h3 className={styles.blockTitle}>How the Grounds Sit Together</h3>
          <div className={styles.stage}>
            <div className={styles.stageCard}>
              <span className={styles.stageLabel}>A Card: White on a Hairline</span>
              <div className={styles.stageWell}>A Well: A Photo Frame, an Inset Row</div>
            </div>
            <div className={styles.stageBand}>
              <span className={styles.stageLabel}>The Band: Oat</span>
              <p className={styles.stageText}>
                How Buying Works, Just for You, a shop&apos;s story. One band color, used wherever
                the page explains instead of lists.
              </p>
            </div>
          </div>
          <p className={shared.specimenNote}>
            The frame is the page ground itself. A card separates from it with a hairline, never
            with a tinted fill. A listing card has no box at rest: under the pointer it lifts onto
            white with a soft shadow.
          </p>
        </div>

        <div className={styles.block}>
          <h3 className={styles.blockTitle}>Surface Roles: What a Component Asks For</h3>
          <Swatches items={ROLES} values={values} />
        </div>

        <div className={styles.block}>
          <h3 className={styles.blockTitle}>Page Grounds</h3>
          <Swatches items={GROUND_SWATCHES} values={values} />
          <p className={shared.specimenNote}>
            Every ground the color study offers. Paper is the one the site wears; the others stay in
            the token file so the color switcher (bottom left of the screen) can still show them.
          </p>
        </div>

        <div className={styles.block}>
          <h3 className={styles.blockTitle}>Bands</h3>
          <Swatches items={BAND_SWATCHES} values={values} />
        </div>

        <div className={styles.block}>
          <h3 className={styles.blockTitle}>Paper: The Neutral Ramp Under the Roles</h3>
          <Swatches items={PAPER} values={values} />
        </div>

        <div className={styles.block}>
          <h3 className={styles.blockTitle}>Forest Green: Brand</h3>
          <Swatches items={GREEN} values={values} />
        </div>

        <div className={styles.block}>
          <h3 className={styles.blockTitle}>Burnt Orange: Accent</h3>
          <Swatches items={ORANGE} values={values} />
        </div>

        <div className={styles.block}>
          <h3 className={styles.blockTitle}>Sand: The Warm Ink on Green and Dark Grounds</h3>
          <Swatches items={SAND} values={values} />
          <p className={shared.specimenNote}>
            Sand was the page ground until Paper. It stays as the lettering on the green top bar and
            footer, the edge of a form field, and the warm ink of a neutral chip.
          </p>
        </div>
      </section>

      {/* ── Typography ────────────────────────────────────────── */}
      <section className={shared.section} aria-labelledby="foundation-type">
        <SectionHead number="01" group="Foundation" title="Typography" id="foundation-type">
          Two faces. DM Serif Display names things: a page, a hero. DM Sans does everything else.
          Each treatment below is one shared recipe that every page uses, so the same kind of
          heading is the same size everywhere; no page sets its own.
        </SectionHead>

        <ul className={styles.typeList}>
          {TYPE_ROWS.map((row) => (
            <li key={row.mixin} className={styles.typeRow}>
              <div className={styles.typeMeta}>
                <code className={styles.typeName}>{row.mixin}</code>
                <span className={styles.typeUse}>{row.use}</span>
              </div>
              <div className={`${styles.typeSample} ${row.className}`}>{row.sample}</div>
            </li>
          ))}
        </ul>
      </section>

      {/* ── Spacing, radius, shadow, page measure ─────────────── */}
      <section className={shared.section} aria-labelledby="foundation-measure">
        <SectionHead
          number="01"
          group="Foundation"
          title="Spacing, Shape, Depth and the Page"
          id="foundation-measure"
        >
          A base-4 spacing scale. Four corner shapes, one per kind of thing. Shadows that say how
          far something floats, never decoration. And one page width for every route:{' '}
          <strong>{values['--width-page-max'] || '1440px'}</strong>.
        </SectionHead>

        <div className={styles.columns}>
          <div className={styles.block}>
            <h3 className={styles.blockTitle}>Spacing Scale</h3>
            <ul className={styles.rows}>
              {SPACING.map((token) => (
                <li key={token} className={styles.row}>
                  <span className={styles.spaceTrack}>
                    <span className={styles.spaceBar} style={{ width: `var(${token})` }} />
                  </span>
                  <code className={styles.rowName}>{token}</code>
                  <span className={styles.rowValue}>{values[token]}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className={styles.block}>
            <h3 className={styles.blockTitle}>Corner Shapes</h3>
            <ul className={styles.rows}>
              {RADIUS_ROLES.map((role) => (
                <li key={role.token} className={styles.row}>
                  <span
                    className={styles.radiusBox}
                    style={{ borderRadius: `var(${role.token})` }}
                  />
                  <span className={styles.rowText}>
                    <code className={styles.rowName}>{role.token}</code>
                    <span className={styles.rowUse}>{role.use}</span>
                  </span>
                  <span className={styles.rowValue}>{values[role.token]}</span>
                </li>
              ))}
            </ul>

            <h3 className={`${styles.blockTitle} ${styles.blockTitleSpaced}`}>Depth</h3>
            <ul className={styles.shadows}>
              {SHADOWS.map((shadow) => (
                <li key={shadow.token} className={styles.shadow}>
                  <span
                    className={styles.shadowBox}
                    style={{ boxShadow: `var(${shadow.token})` }}
                  />
                  <code className={styles.rowName}>{shadow.token}</code>
                  <span className={styles.rowUse}>{shadow.use}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className={styles.block}>
          <h3 className={styles.blockTitle}>Page Widths</h3>
          <ul className={styles.measures}>
            {MEASURES.map((measure) => {
              const px = parseFloat(values[measure.token] ?? '') || widest;
              return (
                <li key={measure.token} className={styles.measure}>
                  <div className={styles.measureBar} style={{ width: `${(px / widest) * 100}%` }}>
                    <span className={styles.measureName}>{measure.name}</span>
                    <span className={styles.measureValue}>{values[measure.token]}</span>
                  </div>
                  <span className={styles.rowUse}>
                    <code className={styles.rowName}>{measure.token}</code> · {measure.use}
                  </span>
                </li>
              );
            })}
          </ul>
          <ul className={`${styles.rows} ${styles.rowsInline}`}>
            {GUTTERS.map((gutter) => (
              <li key={gutter.token} className={styles.row}>
                <span className={styles.rowText}>
                  <code className={styles.rowName}>{gutter.token}</code>
                  <span className={styles.rowUse}>{gutter.use}</span>
                </span>
                <span className={styles.rowValue}>{values[gutter.token]}</span>
              </li>
            ))}
          </ul>
          <p className={shared.specimenNote}>
            The top bar and the footer read the same width as the page between them, so the logo,
            the content and the footer columns share one left edge on every route.
          </p>
        </div>
      </section>
    </>
  );
}
