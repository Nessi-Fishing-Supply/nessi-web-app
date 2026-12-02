'use client';

import { useId, useState } from 'react';
import { HiInformationCircle } from 'react-icons/hi';
import Divider from '@/components/layout/divider';
import { calculateFee, formatPriceExact } from '@/features/shared/utils/format';
import styles from './fee-calculator.module.scss';

/*
 * The DS fee breakdown (docs/design/v1/components/extraction.md:189: "White surface,
 * border, 20px padding. Rows: listing price, fee, divider, net payout (success green,
 * 20px bold). Info banner about shop discount.").
 *
 * This is now the only fee calculator in the app. It used to be two: this one, whose
 * only consumer was `/dev/components`, and a separate hand-roll at `(frontend)/sell/`
 * that every seller actually saw. The seller's version carried two features this one
 * lacked — a currency-prefixed price field and a platform fee comparison table — so both
 * were folded in here as opt-in props (`editable`, `comparison`) rather than dropped.
 *
 * Three deliberate notes:
 *
 * - The surface is `--surface-overlay`, not white, per the "never white" ruling recorded in
 *   `docs/design/v1/components/exceptions.md`.
 * - `feeRate` is optional. Omitted, the fee comes from `calculateFee` — Nessi's real
 *   tiered fee, which floors at $0.99 under $15. Passing a flat rate is for illustrative
 *   surfaces (the showcase) where a single percentage is the point.
 * - The field carries a visible `<label>` and no `aria-label`, so its accessible name
 *   matches its visible one (WCAG 2.5.3). The "$" prefix is decorative.
 */

/** One row of the platform fee comparison table. */
export interface FeeComparisonRow {
  name: string;
  /** Shown in place of a figure until the seller has entered a price — "~13.25%". */
  rateLabel: string;
  rate: number;
}

/**
 * The platforms Nessi's fee is compared with, everywhere a comparison appears (`/sell` and the
 * listing wizard's pricing step). One list, so the two never name different competitors. Rates
 * are approximate all-in seller fees: eBay's final value fee for most categories, and Etsy's
 * transaction fee plus payment processing.
 */
export const FEE_COMPETITORS: FeeComparisonRow[] = [
  { name: 'eBay', rateLabel: '~13.25%', rate: 0.1325 },
  { name: 'Etsy', rateLabel: '~9.5%', rate: 0.095 },
];

const DEFAULT_COMPARISON = FEE_COMPETITORS;

interface FeeCalculatorProps {
  /** Listing price in cents. With `editable`, this only seeds the field. */
  price?: number;
  /** Flat fee rate (0.06 = 6%). Omit to use Nessi's real tiered fee. */
  feeRate?: number;
  /** Show the reduced-fee note shops get. */
  isShop?: boolean;
  /** Render a price field the seller drives, instead of taking `price` as fixed. */
  editable?: boolean;
  /** Section heading above the breakdown. Set in DM Serif Display, per the DS. */
  title?: string;
  /** One line under the heading. */
  description?: string;
  /** Render the platform fee comparison table under the breakdown. */
  comparison?: boolean;
  /** Overrides the platforms compared against. Only read when `comparison` is set. */
  competitors?: FeeComparisonRow[];
  className?: string;
}

/** "6%", "4.5%" — one decimal at most, and never a trailing ".0". */
function formatRate(rate: number): string {
  const percent = Math.round(rate * 1000) / 10;
  return `${percent % 1 === 0 ? percent.toFixed(0) : percent.toFixed(1)}%`;
}

export default function FeeCalculator({
  price,
  feeRate,
  isShop = false,
  editable = false,
  title,
  description,
  comparison = false,
  competitors = DEFAULT_COMPARISON,
  className,
}: FeeCalculatorProps) {
  const fieldId = useId();
  const resultsId = useId();
  const [draft, setDraft] = useState(() => (price && price > 0 ? (price / 100).toFixed(2) : ''));

  const entered = editable ? Math.round(parseFloat(draft) * 100) : (price ?? 0);
  const priceCents = Number.isFinite(entered) && entered > 0 ? entered : 0;
  const hasPrice = priceCents > 0;

  const feeCents = !hasPrice
    ? 0
    : feeRate === undefined
      ? calculateFee(priceCents)
      : Math.round(priceCents * feeRate);
  const netCents = priceCents - feeCents;

  // A flat rate is quoted as given; the tiered fee is quoted as what it actually
  // worked out to, so a $10 listing reads "9.9%" rather than a fee it never charged.
  const shownRate = feeRate ?? (hasPrice ? feeCents / priceCents : undefined);

  // Static mode always renders the breakdown, even at $0. Only the editable mode
  // has a "before you have typed anything" state to fill.
  const showBreakdown = !editable || hasPrice;

  return (
    <section className={`${styles.calculator} ${className ?? ''}`}>
      {(title || description) && (
        <header className={styles.header}>
          {title && <h2 className={styles.title}>{title}</h2>}
          {description && <p className={styles.description}>{description}</p>}
        </header>
      )}

      {editable && (
        <div className={styles.field}>
          <label htmlFor={fieldId} className={styles.fieldLabel}>
            Listing price
          </label>
          <div className={styles.inputWrapper}>
            <span className={styles.currencySymbol} aria-hidden="true">
              $
            </span>
            <input
              id={fieldId}
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className={styles.input}
              aria-describedby={resultsId}
            />
          </div>
        </div>
      )}

      <div id={resultsId} className={styles.card} aria-live={editable ? 'polite' : undefined}>
        {showBreakdown ? (
          <>
            <div className={styles.row}>
              <span className={styles.label}>Listing price</span>
              <span className={styles.value}>{formatPriceExact(priceCents)}</span>
            </div>
            <div className={styles.row}>
              <span className={styles.label}>
                Nessi fee
                {shownRate !== undefined && (
                  <span className={styles.rateHint}>({formatRate(shownRate)})</span>
                )}
              </span>
              <span className={styles.value}>−{formatPriceExact(feeCents)}</span>
            </div>
            <Divider className={styles.divider} />
            <div className={`${styles.row} ${styles.rowNet}`}>
              <span className={styles.labelNet}>You receive</span>
              <span className={styles.valueNet}>{formatPriceExact(netCents)}</span>
            </div>
            {isShop && (
              <div className={styles.shopBanner} role="note">
                <HiInformationCircle className={styles.bannerIcon} aria-hidden="true" />
                <span>Shops receive a reduced fee rate on all sales.</span>
              </div>
            )}
          </>
        ) : (
          <p className={styles.placeholder}>Enter a price above to see your payout.</p>
        )}
      </div>

      {comparison && (
        <div className={styles.comparisonWrapper}>
          <table className={styles.table}>
            <caption className={styles.tableCaption}>Fee comparison with other platforms</caption>
            <thead>
              <tr>
                <th scope="col" className={styles.th}>
                  Platform
                </th>
                <th scope="col" className={`${styles.th} ${styles.thNumeric}`}>
                  Fee
                </th>
                <th scope="col" className={`${styles.th} ${styles.thNumeric}`}>
                  You keep
                </th>
              </tr>
            </thead>
            <tbody>
              {competitors.map((platform) => {
                const rivalFee = hasPrice ? Math.round(priceCents * platform.rate) : null;
                return (
                  <tr key={platform.name} className={styles.trCompetitor}>
                    <td className={styles.td}>{platform.name}</td>
                    <td className={`${styles.td} ${styles.tdNumeric}`}>
                      {rivalFee !== null ? formatPriceExact(rivalFee) : platform.rateLabel}
                    </td>
                    <td className={`${styles.td} ${styles.tdNumeric}`}>
                      {rivalFee !== null ? formatPriceExact(priceCents - rivalFee) : '—'}
                    </td>
                  </tr>
                );
              })}
              <tr className={styles.trNessi}>
                <td className={`${styles.td} ${styles.tdNessi}`}>
                  Nessi
                  <span className={styles.badge}>Best</span>
                </td>
                <td className={`${styles.td} ${styles.tdNumeric} ${styles.tdNessi}`}>
                  {hasPrice ? formatPriceExact(feeCents) : 'as low as 6%'}
                </td>
                <td className={`${styles.td} ${styles.tdNumeric} ${styles.tdNessi}`}>
                  {hasPrice ? formatPriceExact(netCents) : '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
