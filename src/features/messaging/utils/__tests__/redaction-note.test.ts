import { describe, expect, it } from 'vitest';
import { scanText } from '@/libs/moderation';
import { redactionNote } from '../redaction-note';

describe('redactionNote (audit SB-S13)', () => {
  it('names what was removed and why', () => {
    const note = redactionNote(['phone']);
    expect(note).toMatch(/phone number/);
    expect(note).toMatch(/buyer protection/i);
  });

  it('lists several kinds in plain English', () => {
    expect(redactionNote(['phone', 'email'])).toMatch(/a phone number and an email address/);
    expect(redactionNote(['phone', 'email', 'address'])).toMatch(
      /a phone number, an email address and a street address/,
    );
  });

  it('falls back to contact details when the kinds are unknown', () => {
    expect(redactionNote([])).toMatch(/contact details/);
  });

  it('is fed by the safety filter, which reports what it redacted', () => {
    const scan = scanText('Text me at 555-867-5309 or bob@example.com', 'message');
    expect(scan.action).toBe('redact');
    expect(scan.redactedKinds).toEqual(['phone', 'email']);
  });
});
