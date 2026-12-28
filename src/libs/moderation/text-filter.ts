import type { ModerationContext, RedactedKind, TextScanResult } from './types';
import { isOffensive } from './offensive';

// PII patterns — compiled once at module level
const PHONE_RE = /\b(?:\+?1[-\s.]?)?\(?\d{3}\)?[-\s.]?\d{3}[-\s.]?\d{4}\b/g;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
/**
 * A house number, a street name of up to four words, a street type. The name may not hold a word
 * no street has: "300 Spinning Reel is on its way" and "a 2 inch drive" are not addresses.
 */
const NOT_IN_A_STREET_NAME =
  '(?!(?:is|are|was|on|its|it|the|a|an|and|or|in|to|my|your|our|his|her|their|this|that|one|any|each|for|with|per|inch|inches|ft|foot|lb|lbs|oz|mm|cm|piece|pack|speed)\\b)';
const ADDRESS_RE = new RegExp(
  `\\b\\d{1,5}(?:\\s+${NOT_IN_A_STREET_NAME}[A-Za-z]+){1,4}\\s+` +
    '(?:St|Street|Ave|Avenue|Blvd|Boulevard|Dr|Drive|Ln|Lane|Rd|Road|Way|Ct|Court|Pl|Place)\\b',
  'gi',
);
const CREDIT_CARD_RE = /\b(?:\d{4}[-\s]?){3}\d{4}\b/g;

const PII_PATTERNS: [RegExp, RedactedKind][] = [
  [PHONE_RE, 'phone'],
  [EMAIL_RE, 'email'],
  [ADDRESS_RE, 'address'],
  [CREDIT_CARD_RE, 'card'],
];

// Off-platform detection patterns — compiled once at module level
const OFF_PLATFORM_PATTERNS: RegExp[] = [
  /text me/i,
  /call me/i,
  /email me/i,
  /dm me on/i,
  /hit me up at/i,
  /paypal/i,
  /venmo/i,
  /cashapp/i,
  /cash app/i,
  /zelle/i,
  /meet up/i,
  /meet in person/i,
  /\bpick\s+(?:it\s+)?up\b/i,
  /come get it/i,
  /my number is/i,
  /my email is/i,
  /reach me at/i,
];

// Price negotiation detection patterns — compiled once at module level
const NEGOTIATION_PATTERNS: RegExp[] = [
  /would you take/i,
  /will you take/i,
  /would you accept/i,
  /i'll give you/i,
  /i can do \$\d+/i,
  /how about \$\d+/i,
  /lowest you'll go/i,
  /lowest price/i,
  /best price/i,
  /bottom dollar/i,
];

/** Luhn algorithm — validates credit card numbers to reduce false positives on tracking numbers */
function passesLuhn(digits: string): boolean {
  let sum = 0;
  let alternate = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = parseInt(digits[i], 10);
    if (alternate) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alternate = !alternate;
  }
  return sum % 10 === 0;
}

export function scanText(content: string, context: ModerationContext): TextScanResult {
  // 1. Offensive language, in any spelling
  if (isOffensive(content, context)) {
    return {
      action: 'block',
      filteredContent: null,
      originalContent: content,
      isFiltered: true,
      context,
    };
  }

  // 2. PII detection — redact all instances of all PII types
  let redacted = content;
  const redactedKinds: RedactedKind[] = [];

  for (const [pattern, kind] of PII_PATTERNS) {
    pattern.lastIndex = 0;
    const before = redacted;
    if (pattern === CREDIT_CARD_RE) {
      // Luhn-validate credit card matches to avoid false positives on tracking numbers
      redacted = redacted.replace(pattern, (match) => {
        const digits = match.replace(/[-\s]/g, '');
        return passesLuhn(digits) ? '[removed]' : match;
      });
    } else {
      redacted = redacted.replace(pattern, '[removed]');
    }
    if (redacted !== before) redactedKinds.push(kind);
  }

  if (redacted !== content) {
    return {
      action: 'redact',
      filteredContent: redacted,
      redactedKinds,
      originalContent: content,
      isFiltered: true,
      context,
    };
  }

  // 3. Off-platform dealing detection
  for (const pattern of OFF_PLATFORM_PATTERNS) {
    if (pattern.test(content)) {
      return {
        action: 'nudge_off_platform',
        filteredContent: content,
        originalContent: content,
        isFiltered: false,
        nudgeType: 'off_platform',
        context,
      };
    }
  }

  // 4. Price negotiation detection
  for (const pattern of NEGOTIATION_PATTERNS) {
    if (pattern.test(content)) {
      return {
        action: 'nudge_negotiation',
        filteredContent: content,
        originalContent: content,
        isFiltered: false,
        nudgeType: 'negotiation',
        context,
      };
    }
  }

  // 5. No match — pass
  return {
    action: 'pass',
    filteredContent: content,
    originalContent: content,
    isFiltered: false,
    context,
  };
}
