import { describe, expect, it, vi } from 'vitest';
import { deliverEmail } from '../deliver-email';

// Audit SS-S10: the invite toast said the email was sent when Resend had refused it.
describe('deliverEmail', () => {
  it('is true only when the provider accepted the message', async () => {
    expect(await deliverEmail(async () => ({ data: { id: 'e1' }, error: null }))).toBe(true);
  });

  it('is false when the provider answers with an error instead of throwing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await deliverEmail(async () => ({ data: null, error: { message: 'bad key' } }))).toBe(
      false,
    );
  });

  it('is false when sending throws (no provider key)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(
      await deliverEmail(async () => {
        throw new Error('Missing RESEND_API_KEY environment variable');
      }),
    ).toBe(false);
  });
});
