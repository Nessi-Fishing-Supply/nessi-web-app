import { describe, expect, it } from 'vitest';
import { formatMessageTime } from '../format-message-time';

describe('formatMessageTime (audit SB-P2)', () => {
  it('never pads the hour, morning or afternoon', () => {
    const morning = formatMessageTime(new Date(2026, 11, 2, 11, 9).toISOString());
    const afternoon = formatMessageTime(new Date(2026, 11, 2, 15, 16).toISOString());
    expect(morning).toBe('11:09 AM');
    expect(afternoon).toBe('3:16 PM');
  });

  it('pads minutes', () => {
    expect(formatMessageTime(new Date(2026, 11, 2, 9, 5).toISOString())).toBe('9:05 AM');
  });
});
