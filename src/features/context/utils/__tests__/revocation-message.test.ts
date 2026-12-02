import { describe, expect, it } from 'vitest';
import { revocationMessage } from '../revocation-message';

describe('revocationMessage', () => {
  // Audit SS-P2: "You no longer have access to Kyle's Creek Co.." had two periods.
  it('does not double the period when the shop name ends with one', () => {
    expect(revocationMessage("Kyle's Creek Co.")).toBe(
      "You no longer have access to Kyle's Creek Co.",
    );
  });

  it('ends a plain name with a period', () => {
    expect(revocationMessage('Osprey Tackle')).toBe('You no longer have access to Osprey Tackle.');
  });
});
