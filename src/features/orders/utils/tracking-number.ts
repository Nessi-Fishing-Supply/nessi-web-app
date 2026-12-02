/**
 * A loose check on a tracking number before the seller marks an order shipped. It catches typing
 * slips ("ABC", a pasted sentence) without refusing a real number: carriers change formats, so it
 * checks only the character set, a plausible length and that a named carrier's number carries
 * digits. Spaces and dashes are ignored, as every carrier prints them.
 */

type CarrierRule = { min: number; max: number; minDigits: number; hint: string };

const RULES: Record<string, CarrierRule> = {
  USPS: {
    min: 10,
    max: 35,
    minDigits: 6,
    hint: 'Usually 20 to 22 digits starting with 9, or 13 characters like EC123456789US.',
  },
  UPS: {
    min: 8,
    max: 35,
    minDigits: 6,
    hint: 'Usually 18 characters starting with 1Z.',
  },
  FedEx: { min: 10, max: 34, minDigits: 6, hint: 'Usually 12 or 15 digits.' },
  DHL: { min: 9, max: 35, minDigits: 6, hint: 'Usually 10 digits.' },
  Other: { min: 6, max: 40, minDigits: 1, hint: 'Letters and numbers, as the carrier gave it.' },
};

export function normalizeTrackingNumber(value: string): string {
  return value.replace(/[\s-]/g, '').toUpperCase();
}

export function trackingHint(carrier: string): string | null {
  return RULES[carrier]?.hint ?? null;
}

export function checkTrackingNumber(
  value: string,
  carrier: string,
): { ok: true; message: null } | { ok: false; message: string } {
  const rule = RULES[carrier] ?? RULES.Other;
  const number = normalizeTrackingNumber(value);
  const name = carrier && carrier !== 'Other' ? carrier : 'the carrier';

  if (number.length === 0) return { ok: false, message: 'Enter the tracking number.' };
  if (!/^[A-Z0-9]+$/.test(number)) {
    return { ok: false, message: 'Use only the letters and numbers on the label.' };
  }
  if (number.length < rule.min) {
    return {
      ok: false,
      message: `That looks too short for a ${name} tracking number. ${rule.hint}`,
    };
  }
  if (number.length > rule.max) {
    return { ok: false, message: `That looks too long for a ${name} tracking number.` };
  }
  const digits = number.replace(/[^0-9]/g, '').length;
  if (digits < rule.minDigits) {
    return {
      ok: false,
      message: `${name} tracking numbers are mostly digits. ${rule.hint}`,
    };
  }
  return { ok: true, message: null };
}
