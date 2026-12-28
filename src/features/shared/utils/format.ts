/**
 * Money formatting for the whole app.
 *
 * The design system writes a round price without cents — "$140", "Was $160 → now $140"
 * (docs/design/v1/extraction.md:284) — but writes the cents wherever the exact figure is
 * the point: "$131.60" for the fee-calculator net payout and the offer amount
 * (docs/design/v1/extraction.md:285).
 *
 * So there are two formatters, and the difference is the trailing zeros, never the value:
 *
 * - `formatPrice` is the DISPLAY formatter. It drops cents only when they are zero, so a
 *   $140.00 listing reads "$140" as the DS shows it and a $29.99 listing still reads
 *   "$29.99". It never rounds a price to a figure the buyer would not pay.
 * - `formatPriceExact` is the LEDGER formatter. It always pads to two decimals so fees,
 *   payouts, balances, offers, cart totals and emails line up in a column.
 *
 * Both take CENTS, never dollars.
 */

const wholeDollarFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const exactFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export interface FormatPriceOptions {
  /** Always pad to two decimals, even when the cents are zero. Defaults to false. */
  showCents?: boolean;
}

/**
 * Formats a value in cents as US dollars, with thousands separators.
 *
 * Trailing zero cents are dropped (14000 → "$140", 140000 → "$1,400"), real cents are
 * kept (2999 → "$29.99"). Pass `{ showCents: true }`, or call `formatPriceExact`, to pad
 * whole amounts to two decimals on a ledger surface.
 */
export function formatPrice(cents: number, opts?: FormatPriceOptions): string {
  const safeCents = Number.isFinite(cents) ? cents : 0;
  // Quantize to whole cents first, so a fractional value that rounds away to nothing
  // prints "$0" rather than a signed "-$0".
  const quantized = Math.round(safeCents);
  const dollars = quantized === 0 ? 0 : quantized / 100;
  // Either two decimals or none — "$29.5" is not how money is written.
  const dropCents = !opts?.showCents && quantized % 100 === 0;
  return dropCents ? wholeDollarFormatter.format(dollars) : exactFormatter.format(dollars);
}

/** Formats a value in cents with two decimals always shown — 500 → "$5.00". */
export function formatPriceExact(cents: number): string {
  return formatPrice(cents, { showCents: true });
}

export function calculateFee(priceCents: number): number {
  if (priceCents <= 0) return 0;
  if (priceCents < 1500) return 99;
  return Math.round(priceCents * 0.06);
}

export function calculateNet(priceCents: number): number {
  if (priceCents <= 0) return 0;
  return priceCents - calculateFee(priceCents);
}

const countFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/**
 * "2,858": a count as the site writes it, thousands separated. Every count and stat the app shows
 * (hub tiles, profile stats, followers, reviews, results) goes through this or `countLabel`.
 */
export function formatCount(count: number): string {
  return countFormatter.format(Number.isFinite(count) ? count : 0);
}

/**
 * "1 listing", "0 listings", "1,234 sales": a count with its noun in the right number and its
 * thousands separated. Every pluralized count in the app goes through this.
 */
export function countLabel(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatCount(count)} ${count === 1 ? singular : plural}`;
}

/**
 * Cents as the plain dollar figure a price INPUT holds — 14000 → "140.00" — or an empty field for
 * no price. Not a display formatter: no currency sign, no separators, because the person edits it.
 * Five price fields each had their own copy of this before.
 */
export function centsToInputValue(cents: number | null | undefined): string {
  if (!cents || cents <= 0) return '';
  return (cents / 100).toFixed(2);
}
